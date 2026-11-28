/**
 * Interpretador: executa a árvore de blocos passo a passo, com a semântica do
 * Portugol Studio. É a única "verdade" de execução do app (CLAUDE.md §4).
 *
 * Um PASSO é o que o aluno vê acontecer de uma vez: um Leia, um Escreva, uma
 * atribuição, o teste de uma condição, o início ou o "+1" de um Para.
 *
 * A execução é um gerador: cada `yield` é um passo (ou um pedido de entrada
 * do Leia). A classe `Execution` guarda o estado que a tela mostra: valores,
 * console, teste de mesa, passo atual e erro.
 */
import { childLists, type BinaryOp, type DataType, type Expr, type Program, type Statement, type Variable } from './ast';
import { blockLabel, formatExpr } from './format';
import { varLookup, type VarLookup } from './typecheck';
import { INT_MAX, INT_MIN, convertTo, displayValue, intValue, literalValue, parseInput, realValue, type Value } from './values';

/** Depois de tantos passos, o programa é parado (provável laço infinito). */
export const MAX_STEPS = 100_000;
/** O teste de mesa guarda só as últimas linhas (laços longos geram milhares). */
export const MAX_TABLE_ROWS = 500;
export const MAX_CONSOLE_LINES = 1000;

export const START_KEY = 'inicio';
export const END_KEY = 'fim';

export type StepKind = 'start' | 'read' | 'write' | 'assign' | 'if' | 'while' | 'for-init' | 'for-check' | 'for-next' | 'dowhile' | 'switch' | 'break' | 'end';

export interface Step {
  /** Chave do bloco no fluxograma: o id do bloco, `inicio` ou `fim`. */
  nodeKey: string;
  kind: StepKind;
  /** Explicação, uma linha por etapa: expressão → valores → resultado. */
  lines: string[];
  /** Variável que mudou neste passo. */
  changed?: string;
  /** Resultado da condição (Se, Enquanto, Para, Faça-enquanto). */
  branch?: boolean;
  /** Escolha: caso escolhido (-1 = caso contrário). */
  caseIndex?: number;
  /** Vetor/matriz: posição (na ordem das linhas) que mudou. */
  changedCell?: number;
}

/** Lançado pelo Pare; a repetição mais próxima pega e termina. */
class BreakSignal {}

export interface InputRequest {
  blockId: string;
  varId: string;
  /** Nome para mostrar: `idade` ou `notas[2]`. */
  varName: string;
  type: DataType;
}

/** Vetor ou matriz no teste de mesa. */
export interface ArrayCell {
  kind: 'array';
  dims: number[];
  items: (Value | undefined)[];
}

export type TableValue = Value | ArrayCell | undefined;

export const isArrayCell = (v: TableValue): v is ArrayCell => v !== undefined && 'kind' in v && v.kind === 'array';

export interface ConsoleSegment {
  text: string;
  /** `out`: o programa escreveu; `in`: o aluno digitou. */
  kind: 'out' | 'in';
}
export type ConsoleLine = ConsoleSegment[];

export interface TableRow {
  /** Número do passo. */
  n: number;
  nodeKey: string;
  label: string;
  /** Valores na ordem de `program.variables` (undefined = ainda sem valor). */
  values: TableValue[];
  /** Coluna que mudou nesta linha. */
  changedIndex: number;
  /** Vetor/matriz: posição que mudou. */
  changedCell?: number;
}

export type ExecStatus = 'ready' | 'running' | 'input' | 'done' | 'error';

export interface ExecError {
  nodeKey: string;
  message: string;
}

class RunError extends Error {
  constructor(
    readonly nodeKey: string,
    message: string,
  ) {
    super(message);
  }
}

type Yielded = { type: 'step'; step: Step } | { type: 'input'; request: InputRequest };
type Run = Generator<Yielded, void, Value | undefined>;

const step = (s: Step): Yielded => ({ type: 'step', step: s });

/** Junta linhas iguais seguidas (ex.: `i = 1` não precisa aparecer três vezes). */
function dedupe(lines: string[]): string[] {
  return lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
}

export class Execution {
  status: ExecStatus = 'ready';
  current: Step | null = null;
  input: InputRequest | null = null;
  error: ExecError | null = null;
  readonly console: ConsoleLine[] = [[]];
  droppedLines = 0;
  readonly rows: TableRow[] = [];
  droppedRows = 0;
  stepCount = 0;

  private readonly vars: VarLookup;
  private readonly values = new Map<string, Value>();
  /** Vetores e matrizes: as posições em fila (linha por linha). */
  private readonly arrays = new Map<string, (Value | undefined)[]>();
  private readonly gen: Run;
  /** Laços em andamento (o de dentro por último), para a mensagem de laço infinito. */
  private readonly loops: Statement[] = [];
  private readonly maxSteps: number;

  constructor(
    readonly program: Program,
    options: { maxSteps?: number } = {},
  ) {
    this.vars = varLookup(program.variables);
    this.maxSteps = options.maxSteps ?? MAX_STEPS;
    this.gen = this.run();
  }

  get finished(): boolean {
    return this.status === 'done' || this.status === 'error';
  }

  value(varId: string): Value | undefined {
    return this.values.get(varId);
  }

  /** Posições de um vetor/matriz (undefined = sem valor). */
  arrayItems(varId: string): readonly (Value | undefined)[] | undefined {
    return this.arrays.get(varId);
  }

  /** Dá um passo. Não faz nada se terminou ou se está esperando o Leia. */
  step(): Step | null {
    if (this.finished || this.status === 'input') return null;
    return this.advance(undefined);
  }

  /**
   * Entrega o que o aluno digitou no Leia. Devolve a mensagem de erro se o
   * valor não serve (o Leia continua esperando) ou null se deu certo.
   */
  submitInput(text: string): string | null {
    const req = this.input;
    if (this.status !== 'input' || !req) return null;
    const parsed = parseInput(text, req.type, req.varName);
    if (!parsed.ok) return parsed.message;
    this.write(req.type === 'cadeia' || req.type === 'caracter' ? text : text.trim(), 'in');
    this.newLine();
    this.input = null;
    this.advance(parsed.value);
    return null;
  }

  // ---------------------------------------------------------------------------

  private advance(sent: Value | undefined): Step | null {
    if (this.stepCount >= this.maxSteps) {
      this.stop(this.infiniteLoopError());
      return this.current;
    }
    let r: IteratorResult<Yielded, void>;
    try {
      r = this.gen.next(sent);
    } catch (e) {
      if (e instanceof RunError) {
        this.stop(e);
        return this.current;
      }
      throw e;
    }
    if (r.done) {
      this.status = 'done';
      return null;
    }
    if (r.value.type === 'input') {
      this.status = 'input';
      this.input = r.value.request;
      this.current = {
        nodeKey: r.value.request.blockId,
        kind: 'read',
        lines: [`Esperando você digitar um valor para ${r.value.request.varName} (${r.value.request.type}).`],
      };
      return this.current;
    }
    const s = r.value.step;
    this.stepCount++;
    this.current = s;
    this.status = s.kind === 'end' ? 'done' : 'running';
    if (s.changed) this.addRow(s);
    return s;
  }

  private stop(e: RunError): void {
    this.status = 'error';
    this.input = null;
    this.error = { nodeKey: e.nodeKey, message: e.message };
    this.current = { nodeKey: e.nodeKey, kind: this.current?.kind ?? 'start', lines: [e.message] };
  }

  private infiniteLoopError(): RunError {
    const loop = this.loops[this.loops.length - 1];
    const count = this.maxSteps.toLocaleString('pt-BR');
    if (!loop) return new RunError(this.current?.nodeKey ?? START_KEY, `O programa já deu ${count} passos e não terminou.`);
    return new RunError(
      loop.id,
      `O programa já deu ${count} passos e não terminou. Parece que a repetição “${blockLabel(loop, this.vars)}” nunca para: confira se a condição um dia fica falsa.`,
    );
  }

  private addRow(s: Step): void {
    const index = this.program.variables.findIndex((v) => v.id === s.changed);
    this.rows.push({
      n: this.stepCount,
      nodeKey: s.nodeKey,
      label: this.labelOf(s.nodeKey),
      values: this.program.variables.map((v): TableValue => {
        const items = this.arrays.get(v.id);
        return items && v.dims ? { kind: 'array', dims: v.dims, items: items.slice() } : this.values.get(v.id);
      }),
      changedIndex: index,
      changedCell: s.changedCell,
    });
    if (this.rows.length > MAX_TABLE_ROWS) {
      this.rows.shift();
      this.droppedRows++;
    }
  }

  private labelOf(nodeKey: string): string {
    const stmt = this.findStmt(this.program.body, nodeKey);
    return stmt ? blockLabel(stmt, this.vars, 24) : nodeKey;
  }

  private findStmt(list: Statement[], id: string): Statement | undefined {
    for (const s of list) {
      if (s.id === id) return s;
      for (const l of childLists(s)) {
        const found = this.findStmt(l, id);
        if (found) return found;
      }
    }
    return undefined;
  }

  // ---- Console ----

  private write(text: string, kind: ConsoleSegment['kind']): void {
    if (text === '') return;
    const line = this.console[this.console.length - 1]!;
    const last = line[line.length - 1];
    if (last && last.kind === kind) last.text += text;
    else line.push({ text, kind });
  }

  private newLine(): void {
    this.console.push([]);
    if (this.console.length > MAX_CONSOLE_LINES) {
      this.console.shift();
      this.droppedLines++;
    }
  }

  // ---- Execução dos blocos ----

  private *run(): Run {
    for (const v of this.program.variables) {
      if (v.dims) this.arrays.set(v.id, new Array(v.dims.reduce((a, b) => a * b, 1)).fill(undefined));
    }
    // Constantes já começam com o valor delas.
    for (const v of this.program.variables) {
      if (v.constValue) this.values.set(v.id, convertTo(v.type, this.evaluate(v.constValue, START_KEY)));
    }
    yield step({ nodeKey: START_KEY, kind: 'start', lines: ['O programa começou.'] });
    yield* this.runList(this.program.body);
    yield step({ nodeKey: END_KEY, kind: 'end', lines: ['O programa terminou.'] });
  }

  private *runList(list: Statement[]): Run {
    for (const s of list) yield* this.runStatement(s);
  }

  /** Corpo de uma repetição. Devolve true se um Pare mandou sair. */
  private *runBody(list: Statement[]): Generator<Yielded, boolean, Value | undefined> {
    try {
      yield* this.runList(list);
      return false;
    } catch (e) {
      if (e instanceof BreakSignal) return true;
      throw e;
    }
  }

  private *runStatement(s: Statement): Run {
    switch (s.kind) {
      case 'read': {
        const v = this.variable(s.varId, s.id);
        const cell = s.indices ? this.cell(v.id, s.indices, s.id) : undefined;
        const target = cell ? `${v.name}${cell.text}` : v.name;
        if (s.prompt) this.write(s.prompt, 'out');
        const value = yield { type: 'input', request: { blockId: s.id, varId: v.id, varName: target, type: v.type } };
        if (!value) throw new RunError(s.id, 'O Leia não recebeu nenhum valor.');
        const stored = convertTo(v.type, value);
        if (cell) this.arrays.get(v.id)![cell.flat] = stored;
        else this.values.set(v.id, stored);
        const code = s.indices ? `${v.name}${s.indices.map((i) => `[${formatExpr(i, this.vars)}]`).join('')}` : v.name;
        yield step({ nodeKey: s.id, kind: 'read', lines: [`leia(${code})`, `${target} = ${literalValue(stored)}`], changed: v.id, changedCell: cell?.flat });
        break;
      }
      case 'write': {
        const values = s.parts.map((p) => this.evaluate(p, s.id));
        const text = values.map(displayValue).join('');
        this.write(text, 'out');
        if (!s.sameLine) this.newLine();
        const code = (parts: string[]) => `escreva(${parts.join(', ')})`;
        const lines = dedupe([
          code(s.parts.map((p) => formatExpr(p, this.vars))),
          code(s.parts.map((p) => this.substitute(p))),
        ]);
        lines.push(text === '' ? 'Mostrou uma linha vazia na tela.' : `Mostrou na tela: ${text}`);
        yield step({ nodeKey: s.id, kind: 'write', lines });
        break;
      }
      case 'assign': {
        const v = this.variable(s.varId, s.id);
        const cell = s.indices ? this.cell(v.id, s.indices, s.id) : undefined;
        const code = s.indices ? `${v.name}${s.indices.map((i) => `[${formatExpr(i, this.vars)}]`).join('')} = ` : `${v.name} = `;
        const prefix = cell ? `${v.name}${cell.text} = ` : `${v.name} = `;
        const before = [code + formatExpr(s.value, this.vars), prefix + this.substitute(s.value)];
        const value = convertTo(v.type, this.evaluate(s.value, s.id));
        if (cell) this.arrays.get(v.id)![cell.flat] = value;
        else this.values.set(v.id, value);
        yield step({ nodeKey: s.id, kind: 'assign', lines: dedupe([...before, prefix + literalValue(value)]), changed: v.id, changedCell: cell?.flat });
        break;
      }
      case 'if': {
        const ok = this.condition(s.cond, s.id);
        yield step({ nodeKey: s.id, kind: 'if', lines: this.explainCond(s.cond, ok, 'segue pelo caminho Sim', 'segue pelo caminho Não'), branch: ok });
        yield* this.runList(ok ? s.then : s.else);
        break;
      }
      case 'while': {
        this.loops.push(s);
        for (;;) {
          const ok = this.condition(s.cond, s.id);
          yield step({ nodeKey: s.id, kind: 'while', lines: this.explainCond(s.cond, ok, 'repete os blocos de dentro', 'sai da repetição'), branch: ok });
          if (!ok) break;
          if (yield* this.runBody(s.body)) break;
        }
        this.loops.pop();
        break;
      }
      case 'dowhile': {
        this.loops.push(s);
        for (;;) {
          if (yield* this.runBody(s.body)) break;
          const ok = this.condition(s.cond, s.id);
          yield step({ nodeKey: s.id, kind: 'dowhile', lines: this.explainCond(s.cond, ok, 'volta e repete', 'sai da repetição'), branch: ok });
          if (!ok) break;
        }
        this.loops.pop();
        break;
      }
      case 'switch': {
        const v = this.variable(s.varId, s.id);
        const val = this.get(v.id, s.id);
        const index = s.cases.findIndex((c) => c.values.some((x) => this.evaluate(x, s.id).v === val.v));
        const chosen = index === -1 ? 'caso contrário' : `caso ${s.cases[index]!.values.map((x) => literalValue(this.evaluate(x, s.id))).join(', ')}`;
        yield step({ nodeKey: s.id, kind: 'switch', lines: [`escolha (${v.name})`, `${v.name} vale ${literalValue(val)}`, `segue pelo ${chosen}`], caseIndex: index });
        yield* this.runList(index === -1 ? s.default : s.cases[index]!.body);
        break;
      }
      case 'break':
        yield step({ nodeKey: s.id, kind: 'break', lines: ['pare', 'Sai da repetição agora.'] });
        throw new BreakSignal();
      case 'comment':
        break;
      case 'for': {
        const v = this.variable(s.varId, s.id);
        const from = this.evaluate(s.from, s.id);
        const before = [`${v.name} = ${formatExpr(s.from, this.vars)}`, `${v.name} = ${this.substitute(s.from)}`];
        this.values.set(v.id, from);
        yield step({ nodeKey: s.id, kind: 'for-init', lines: dedupe([...before, `${v.name} = ${literalValue(from)}`]), changed: v.id });
        this.loops.push(s);
        const cmp: BinaryOp = s.step > 0 ? '<=' : '>=';
        const test: Expr = { kind: 'binary', op: cmp, left: { kind: 'var', varId: v.id }, right: s.to };
        for (;;) {
          const ok = this.condition(test, s.id);
          yield step({ nodeKey: s.id, kind: 'for-check', lines: this.explainCond(test, ok, 'repete os blocos de dentro', 'sai da repetição'), branch: ok });
          if (!ok) break;
          if (yield* this.runBody(s.body)) break;
          const cur = this.get(v.id, s.id);
          const sign = s.step > 0 ? '+' : '-';
          const amount = Math.abs(s.step);
          const next = this.checkInt((cur.v as number) + s.step, s.id);
          this.values.set(v.id, intValue(next));
          yield step({
            nodeKey: s.id,
            kind: 'for-next',
            lines: [`${v.name} = ${v.name} ${sign} ${amount}`, `${v.name} = ${this.wrapNegative(cur)} ${sign} ${amount}`, `${v.name} = ${next}`],
            changed: v.id,
          });
        }
        this.loops.pop();
        break;
      }
    }
  }

  // ---- Explicações ----

  /** Expressão com os valores no lugar das variáveis: `(7.0 + 8.0) / 2`. */
  private substitute(expr: Expr): string {
    return formatExpr(
      expr,
      this.vars,
      (id) => {
        const val = this.values.get(id);
        return val ? this.wrapNegative(val) : '?';
      },
      (ie) => {
        try {
          return this.wrapNegative(this.evaluate(ie, START_KEY));
        } catch {
          return '?';
        }
      },
    );
  }

  private wrapNegative(val: Value): string {
    const text = literalValue(val);
    return (val.type === 'inteiro' || val.type === 'real') && val.v < 0 ? `(${text})` : text;
  }

  private explainCond(cond: Expr, ok: boolean, yes: string, no: string): string[] {
    const lines = dedupe([formatExpr(cond, this.vars), this.substitute(cond)]);
    lines.push(`${ok ? 'verdadeiro' : 'falso'} → ${ok ? yes : no}`);
    return lines;
  }

  // ---- Expressões ----

  private variable(varId: string, at: string): Variable {
    const v = this.vars.get(varId);
    if (!v) throw new RunError(at, 'Este bloco usa uma variável que foi apagada. Arrume no Montar.');
    return v;
  }

  private get(varId: string, at: string): Value {
    const val = this.values.get(varId);
    if (val) return val;
    const name = this.variable(varId, at).name;
    throw new RunError(
      at,
      `A variável “${name}” ainda não tem valor. Antes de usar “${name}”, guarde um valor nela com um Leia ou uma atribuição.`,
    );
  }

  /** Calcula a posição (com conferência dos limites). `text` = "[2]" ou "[1][3]". */
  private cell(varId: string, indices: Expr[], at: string): { flat: number; text: string } {
    const v = this.variable(varId, at);
    const dims = v.dims;
    if (!dims || dims.length !== indices.length) throw this.typeError(at);
    let flat = 0;
    const parts: number[] = [];
    indices.forEach((ie, k) => {
      const iv = this.evaluate(ie, at);
      if (iv.type !== 'inteiro') throw this.typeError(at);
      const size = dims[k]!;
      if (iv.v < 0 || iv.v >= size) {
        const what = dims.length === 1 ? 'A posição' : k === 0 ? 'A linha' : 'A coluna';
        throw new RunError(at, `${what} ${iv.v} não existe em “${v.name}”${this.where(at)}: vai de 0 até ${size - 1}.`);
      }
      parts.push(iv.v);
      flat = flat * size + iv.v;
    });
    return { flat, text: parts.map((p) => `[${p}]`).join('') };
  }

  private condition(expr: Expr, at: string): boolean {
    const val = this.evaluate(expr, at);
    if (val.type !== 'logico') throw new RunError(at, 'A condição precisa dar verdadeiro ou falso.');
    return val.v;
  }

  private where(at: string): string {
    const stmt = this.findStmt(this.program.body, at);
    return stmt ? ` no bloco “${blockLabel(stmt, this.vars)}”` : '';
  }

  private checkInt(n: number, at: string): number {
    if (n > INT_MAX || n < INT_MIN) {
      throw new RunError(
        at,
        `O resultado ficou grande demais para um inteiro${this.where(at)}. O inteiro vai só até ${INT_MAX.toLocaleString('pt-BR')}. Para números maiores, use real.`,
      );
    }
    return n;
  }

  private evaluate(expr: Expr, at: string): Value {
    switch (expr.kind) {
      case 'int':
        return intValue(expr.value);
      case 'real':
        return realValue(expr.value);
      case 'text':
        return { type: 'cadeia', v: expr.value };
      case 'char':
        return { type: 'caracter', v: expr.value };
      case 'bool':
        return { type: 'logico', v: expr.value };
      case 'var':
        return this.get(expr.varId, at);
      case 'index': {
        const { flat, text } = this.cell(expr.varId, expr.indices, at);
        const val = this.arrays.get(expr.varId)?.[flat];
        if (val) return val;
        const name = this.variable(expr.varId, at).name;
        throw new RunError(at, `A posição ${name}${text} ainda não tem valor. Guarde um valor nela antes (com um Leia ou uma atribuição).`);
      }
      case 'group':
        return this.evaluate(expr.inner, at);
      case 'unary': {
        const val = this.evaluate(expr.operand, at);
        if (expr.op === 'nao') {
          if (val.type !== 'logico') throw this.typeError(at);
          return { type: 'logico', v: !val.v };
        }
        if (val.type === 'inteiro') return intValue(this.checkInt(-val.v, at));
        if (val.type === 'real') return realValue(-val.v);
        throw this.typeError(at);
      }
      case 'binary':
        return this.binary(expr.op, expr.left, expr.right, at);
    }
  }

  private binary(op: BinaryOp, leftExpr: Expr, rightExpr: Expr, at: string): Value {
    // "e" e "ou" param assim que sabem a resposta (igual a C++, Java e Python).
    if (op === 'e' || op === 'ou') {
      const l = this.evaluate(leftExpr, at);
      if (l.type !== 'logico') throw this.typeError(at);
      if (op === 'e' && !l.v) return l;
      if (op === 'ou' && l.v) return l;
      const r = this.evaluate(rightExpr, at);
      if (r.type !== 'logico') throw this.typeError(at);
      return r;
    }

    const l = this.evaluate(leftExpr, at);
    const r = this.evaluate(rightExpr, at);
    const numeric = (l.type === 'inteiro' || l.type === 'real') && (r.type === 'inteiro' || r.type === 'real');

    if (op === '+' && !numeric) {
      if (l.type === 'cadeia' || r.type === 'cadeia') return { type: 'cadeia', v: displayValue(l) + displayValue(r) };
      throw this.typeError(at);
    }
    if (op === '==' || op === '!=') {
      const same = l.v === r.v && (numeric || l.type === r.type);
      return { type: 'logico', v: op === '==' ? same : !same };
    }
    if (!numeric) throw this.typeError(at);

    const a = l.v as number;
    const b = r.v as number;
    const ints = l.type === 'inteiro' && r.type === 'inteiro';
    let x: number;
    switch (op) {
      case '<':
        return { type: 'logico', v: a < b };
      case '<=':
        return { type: 'logico', v: a <= b };
      case '>':
        return { type: 'logico', v: a > b };
      case '>=':
        return { type: 'logico', v: a >= b };
      case '+':
        x = a + b;
        break;
      case '-':
        x = a - b;
        break;
      case '*':
        x = a * b;
        break;
      case '/':
        if (b === 0) throw new RunError(at, `Você tentou dividir por zero${this.where(at)}. Não existe divisão por zero: confira o número que vem depois do /.`);
        // Inteiro ÷ inteiro = inteiro, cortando as casas decimais (igual a C++ e Portugol Studio: 7 / 2 = 3, -7 / 2 = -3).
        x = ints ? Math.trunc(a / b) : a / b;
        break;
      case '%':
        if (b === 0) throw new RunError(at, `Você tentou calcular o resto de uma divisão por zero${this.where(at)}.`);
        // Sinal do resultado igual ao do número da esquerda (C++/Java): -7 % 2 = -1.
        x = a % b;
        break;
    }
    // "|| 0" troca -0 por 0 (ex.: -1 / 2), para não aparecer "-0" na tela.
    if (ints) return intValue(this.checkInt(x, at) || 0);
    if (!Number.isFinite(x)) throw new RunError(at, `O resultado ficou grande demais${this.where(at)}.`);
    return realValue(x || 0);
  }

  private typeError(at: string): RunError {
    return new RunError(at, `Este bloco tem um problema de tipo${this.where(at)}. Arrume no Montar antes de executar.`);
  }
}

/** Para testes: roda o programa inteiro com as entradas dadas e devolve o que apareceu no console. */
export function runProgram(program: Program, inputs: string[] = [], options: { maxSteps?: number } = {}) {
  const exec = new Execution(program, options);
  const queue = [...inputs];
  const inputErrors: string[] = [];
  while (!exec.finished) {
    if (exec.status === 'input') {
      const next = queue.shift();
      if (next === undefined) break;
      const err = exec.submitInput(next);
      if (err) inputErrors.push(err);
    } else {
      exec.step();
    }
  }
  const output = exec.console.map((line) => line.map((s) => s.text).join('')).join('\n');
  return { exec, output, inputErrors };
}
