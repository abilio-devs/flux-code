/**
 * Interpretador: executa a árvore de blocos passo a passo, com a semântica do
 * Portugol Studio. É a única "verdade" de execução do app (CLAUDE.md §4).
 *
 * Um PASSO é o que o aluno vê acontecer de uma vez: um Leia, um Escreva, uma
 * atribuição, o teste de uma condição, o início ou o "+1" de um Para, a
 * entrada e a saída de uma função.
 *
 * A execução é um gerador: cada `yield` é um passo (ou um pedido de entrada
 * do Leia). A classe `Execution` guarda o estado que a tela mostra: valores,
 * console, teste de mesa, passo atual, pilha de chamadas e erro.
 */
import {
  MAIN,
  allVariables,
  childLists,
  programBodies,
  type BinaryOp,
  type DataType,
  type Expr,
  type FunctionDef,
  type Program,
  type Statement,
  type Variable,
} from './ast';
import { BUILTINS, BuiltinError, type BuiltinName } from './builtins';
import { blockLabel, formatExpr } from './format';
import { TYPE_LABEL, varLookup, type VarLookup } from './typecheck';
import { INT_MAX, INT_MIN, convertTo, displayValue, intValue, literalValue, parseInput, realValue, type Value } from './values';

/** Depois de tantos passos, o programa é parado (provável laço infinito). */
export const MAX_STEPS = 100_000;
/** O teste de mesa guarda só as últimas linhas (laços longos geram milhares). */
export const MAX_TABLE_ROWS = 500;
export const MAX_CONSOLE_LINES = 1000;
/** Funções chamando funções (recursão): mais que isso é erro. */
export const MAX_CALL_DEPTH = 200;

export const START_KEY = 'inicio';
export const END_KEY = 'fim';
/** Chaves do Início e do Fim do cartão de uma função. */
export const fnStartKey = (fnId: string) => `${fnId}:inicio`;
export const fnEndKey = (fnId: string) => `${fnId}:fim`;

export type StepKind =
  | 'start'
  | 'read'
  | 'write'
  | 'assign'
  | 'if'
  | 'while'
  | 'for-init'
  | 'for-check'
  | 'for-next'
  | 'dowhile'
  | 'switch'
  | 'break'
  | 'call'
  | 'call-enter'
  | 'call-exit'
  | 'return'
  | 'end';

export interface Step {
  /** Chave do bloco no fluxograma: o id do bloco, `inicio`, `fim` ou `<função>:inicio/fim`. */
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

/** Lançado pelo Retorne; a chamada da função pega o valor. */
class ReturnSignal {
  constructor(readonly value: Value | undefined) {}
}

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

/** Coluna do teste de mesa: uma variável e de qual função ela é (null = programa principal). */
export interface TableColumn {
  variable: Variable;
  scope: string | null;
}

export interface TableRow {
  /** Número do passo. */
  n: number;
  nodeKey: string;
  label: string;
  /** Valores na ordem de `columns` (undefined = sem valor, ou a função não está rodando). */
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
type Gen<T> = Generator<Yielded, T, Value | undefined>;
type Run = Gen<void>;

const step = (s: Step): Yielded => ({ type: 'step', step: s });

/** Junta linhas iguais seguidas (ex.: `i = 1` não precisa aparecer três vezes). */
function dedupe(lines: string[]): string[] {
  return lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
}

/** A expressão chama alguma função? (aí ela precisa ser calculada passo a passo) */
function hasCall(e: Expr): boolean {
  switch (e.kind) {
    case 'call':
      return true;
    case 'binary':
      return hasCall(e.left) || hasCall(e.right);
    case 'unary':
      return hasCall(e.operand);
    case 'group':
      return hasCall(e.inner);
    case 'index':
      return e.indices.some(hasCall);
    case 'builtin':
      return e.args.some(hasCall);
    default:
      return false;
  }
}

/** Uma chamada em andamento (o programa principal é a primeira). */
interface Frame {
  fn: FunctionDef | null;
  values: Map<string, Value>;
  /** Vetores e matrizes: as posições em fila (linha por linha). Parâmetro vetor aponta para o vetor de quem chamou. */
  arrays: Map<string, (Value | undefined)[]>;
  /** Resultado das chamadas já feitas nesta conta (para a explicação mostrar o valor). */
  callResults: Map<Expr, Value>;
}

const newFrame = (fn: FunctionDef | null): Frame => ({ fn, values: new Map(), arrays: new Map(), callResults: new Map() });
const newArray = (dims: number[]) => new Array<Value | undefined>(dims.reduce((a, b) => a * b, 1)).fill(undefined);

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
  /** Colunas do teste de mesa: variáveis do programa principal e de cada função. */
  readonly columns: TableColumn[];

  private readonly vars: VarLookup;
  private readonly fns: Map<string, FunctionDef>;
  /** De qual cartão é cada variável (`main` ou o id da função). */
  private readonly varOwner = new Map<string, string>();
  private readonly consts = new Map<string, Value>();
  private readonly frames: Frame[] = [newFrame(null)];
  private readonly gen: Run;
  /** Laços em andamento (o de dentro por último), para a mensagem de laço infinito. */
  private readonly loops: Statement[] = [];
  private readonly maxSteps: number;

  constructor(
    readonly program: Program,
    options: { maxSteps?: number } = {},
  ) {
    const functions = program.functions ?? [];
    this.vars = varLookup(allVariables(program), functions);
    this.fns = new Map(functions.map((f) => [f.id, f]));
    for (const v of program.variables) this.varOwner.set(v.id, MAIN);
    for (const f of functions) for (const v of [...f.params, ...f.locals]) this.varOwner.set(v.id, f.id);
    this.columns = [
      ...program.variables.map((v) => ({ variable: v, scope: null })),
      ...functions.flatMap((f) => [...f.params, ...f.locals].map((v) => ({ variable: v, scope: f.name }))),
    ];
    this.maxSteps = options.maxSteps ?? MAX_STEPS;
    this.gen = this.run();
  }

  get finished(): boolean {
    return this.status === 'done' || this.status === 'error';
  }

  /** Valor de uma variável na chamada mais recente que a enxerga. */
  value(varId: string): Value | undefined {
    return this.consts.get(varId) ?? this.frameOf(varId)?.values.get(varId);
  }

  /** Posições de um vetor/matriz (undefined = sem valor). */
  arrayItems(varId: string): readonly (Value | undefined)[] | undefined {
    return this.frameOf(varId)?.arrays.get(varId);
  }

  /** Pilha de chamadas, de fora para dentro: ["Programa principal", "media"]. */
  get callStack(): string[] {
    return this.frames.map((f) => f.fn?.name ?? 'Programa principal');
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

  private get frame(): Frame {
    return this.frames[this.frames.length - 1]!;
  }

  /** A chamada mais recente que é dona desta variável. */
  private frameOf(varId: string): Frame | undefined {
    const owner = this.varOwner.get(varId);
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i]!;
      if ((f.fn?.id ?? MAIN) === owner) return f;
    }
    return undefined;
  }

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
    const index = this.columns.findIndex((c) => c.variable.id === s.changed);
    this.rows.push({
      n: this.stepCount,
      nodeKey: s.nodeKey,
      label: this.labelOf(s.nodeKey),
      values: this.columns.map(({ variable: v }): TableValue => {
        if (v.constValue) return this.consts.get(v.id);
        const f = this.frameOf(v.id);
        const items = f?.arrays.get(v.id);
        if (items && v.dims) return { kind: 'array', dims: v.dims.map((d, k) => (d > 0 ? d : k === v.dims!.length - 1 ? items.length : 1)), items: items.slice() };
        return f?.values.get(v.id);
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
    const stmt = this.findStmt(nodeKey);
    if (stmt) return blockLabel(stmt, this.vars, 24);
    const fn = [...this.fns.values()].find((f) => nodeKey === fnStartKey(f.id) || nodeKey === fnEndKey(f.id));
    return fn ? `${fn.name}(…)` : nodeKey;
  }

  private findStmt(id: string): Statement | undefined {
    const search = (list: Statement[]): Statement | undefined => {
      for (const s of list) {
        if (s.id === id) return s;
        for (const l of childLists(s)) {
          const found = search(l);
          if (found) return found;
        }
      }
      return undefined;
    };
    for (const { body } of programBodies(this.program)) {
      const found = search(body);
      if (found) return found;
    }
    return undefined;
  }

  // ---- Console ----

  private write(text: string, kind: ConsoleSegment['kind']): void {
    // Entrada vazia (só Enter) fica registrada: o console sabe que a linha terminou com o que o aluno digitou.
    if (text === '' && kind === 'out') return;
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
      if (v.dims) this.frame.arrays.set(v.id, newArray(v.dims));
    }
    // Constantes já começam com o valor delas.
    for (const v of this.program.variables) {
      if (v.constValue) this.consts.set(v.id, convertTo(v.type, this.evaluate(v.constValue, START_KEY)));
    }
    yield step({ nodeKey: START_KEY, kind: 'start', lines: ['O programa começou.'] });
    yield* this.runList(this.program.body);
    yield step({ nodeKey: END_KEY, kind: 'end', lines: ['O programa terminou.'] });
  }

  private *runList(list: Statement[]): Run {
    for (const s of list) yield* this.runStatement(s);
  }

  /** Corpo de uma repetição. Devolve true se um Pare mandou sair. */
  private *runBody(list: Statement[]): Gen<boolean> {
    try {
      yield* this.runList(list);
      return false;
    } catch (e) {
      if (e instanceof BreakSignal) return true;
      throw e;
    }
  }

  private setValue(v: Variable, value: Value, cell?: { flat: number }): void {
    if (cell) this.frame.arrays.get(v.id)![cell.flat] = value;
    else this.frame.values.set(v.id, value);
  }

  private *runStatement(s: Statement): Run {
    this.frame.callResults.clear();
    switch (s.kind) {
      case 'read': {
        const v = this.variable(s.varId, s.id);
        const cell = s.indices ? yield* this.cell(v.id, s.indices, s.id) : undefined;
        const target = cell ? `${v.name}${cell.text}` : v.name;
        if (s.prompt) this.write(s.prompt, 'out');
        const value = yield { type: 'input', request: { blockId: s.id, varId: v.id, varName: target, type: v.type } };
        if (!value) throw new RunError(s.id, 'O Leia não recebeu nenhum valor.');
        const stored = convertTo(v.type, value);
        this.setValue(v, stored, cell);
        const code = s.indices ? `${v.name}${s.indices.map((i) => `[${formatExpr(i, this.vars)}]`).join('')}` : v.name;
        yield step({ nodeKey: s.id, kind: 'read', lines: [`leia(${code})`, `${target} = ${literalValue(stored)}`], changed: v.id, changedCell: cell?.flat });
        break;
      }
      case 'write': {
        const values: Value[] = [];
        for (const p of s.parts) values.push(yield* this.evalG(p, s.id));
        const text = values.map(displayValue).join('');
        this.write(text, 'out');
        if (!s.sameLine) this.newLine();
        const code = (parts: string[]) => `escreva(${parts.join(', ')})`;
        const lines = dedupe([code(s.parts.map((p) => formatExpr(p, this.vars))), code(s.parts.map((p) => this.substitute(p)))]);
        lines.push(text === '' ? 'Mostrou uma linha vazia na tela.' : `Mostrou na tela: ${text}`);
        yield step({ nodeKey: s.id, kind: 'write', lines });
        break;
      }
      case 'assign': {
        const v = this.variable(s.varId, s.id);
        const cell = s.indices ? yield* this.cell(v.id, s.indices, s.id) : undefined;
        const code = s.indices ? `${v.name}${s.indices.map((i) => `[${formatExpr(i, this.vars)}]`).join('')} = ` : `${v.name} = `;
        const prefix = cell ? `${v.name}${cell.text} = ` : `${v.name} = `;
        const before = prefix + this.substitute(s.value);
        const value = convertTo(v.type, yield* this.evalG(s.value, s.id));
        // Depois das chamadas, a explicação já pode mostrar o valor que cada uma devolveu.
        const lines = dedupe([code + formatExpr(s.value, this.vars), hasCall(s.value) ? prefix + this.substitute(s.value) : before, prefix + literalValue(value)]);
        this.setValue(v, value, cell);
        yield step({ nodeKey: s.id, kind: 'assign', lines, changed: v.id, changedCell: cell?.flat });
        break;
      }
      case 'if': {
        const ok = yield* this.condition(s.cond, s.id);
        yield step({ nodeKey: s.id, kind: 'if', lines: this.explainCond(s.cond, ok, 'segue pelo caminho Sim', 'segue pelo caminho Não'), branch: ok });
        yield* this.runList(ok ? s.then : s.else);
        break;
      }
      case 'while': {
        this.loops.push(s);
        try {
          for (;;) {
            this.frame.callResults.clear();
            const ok = yield* this.condition(s.cond, s.id);
            yield step({ nodeKey: s.id, kind: 'while', lines: this.explainCond(s.cond, ok, 'repete os blocos de dentro', 'sai da repetição'), branch: ok });
            if (!ok) break;
            if (yield* this.runBody(s.body)) break;
          }
        } finally {
          this.loops.pop();
        }
        break;
      }
      case 'dowhile': {
        this.loops.push(s);
        try {
          for (;;) {
            if (yield* this.runBody(s.body)) break;
            this.frame.callResults.clear();
            const ok = yield* this.condition(s.cond, s.id);
            yield step({ nodeKey: s.id, kind: 'dowhile', lines: this.explainCond(s.cond, ok, 'volta e repete', 'sai da repetição'), branch: ok });
            if (!ok) break;
          }
        } finally {
          this.loops.pop();
        }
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
        const before = [`${v.name} = ${formatExpr(s.from, this.vars)}`, `${v.name} = ${this.substitute(s.from)}`];
        const from = yield* this.evalG(s.from, s.id);
        this.frame.values.set(v.id, from);
        yield step({ nodeKey: s.id, kind: 'for-init', lines: dedupe([...before, `${v.name} = ${literalValue(from)}`]), changed: v.id });
        this.loops.push(s);
        const cmp: BinaryOp = s.step > 0 ? '<=' : '>=';
        const test: Expr = { kind: 'binary', op: cmp, left: { kind: 'var', varId: v.id }, right: s.to };
        try {
          for (;;) {
            this.frame.callResults.clear();
            const ok = yield* this.condition(test, s.id);
            yield step({ nodeKey: s.id, kind: 'for-check', lines: this.explainCond(test, ok, 'repete os blocos de dentro', 'sai da repetição'), branch: ok });
            if (!ok) break;
            if (yield* this.runBody(s.body)) break;
            const cur = this.get(v.id, s.id);
            const sign = s.step > 0 ? '+' : '-';
            const amount = Math.abs(s.step);
            const next = this.checkInt((cur.v as number) + s.step, s.id);
            this.frame.values.set(v.id, intValue(next));
            yield step({
              nodeKey: s.id,
              kind: 'for-next',
              lines: [`${v.name} = ${v.name} ${sign} ${amount}`, `${v.name} = ${this.wrapNegative(cur)} ${sign} ${amount}`, `${v.name} = ${next}`],
              changed: v.id,
            });
          }
        } finally {
          this.loops.pop();
        }
        break;
      }
      case 'call': {
        const fn = this.function(s.fnId, s.id);
        yield step({
          nodeKey: s.id,
          kind: 'call',
          lines: dedupe([`${fn.name}(${s.args.map((a) => formatExpr(a, this.vars)).join(', ')})`, `${fn.name}(${s.args.map((a) => this.substitute(a)).join(', ')})`, `Chama a função ${fn.name}.`]),
        });
        yield* this.callFunction(fn, s.args, s.id);
        break;
      }
      case 'return': {
        const fn = this.frame.fn;
        if (!fn) throw new RunError(s.id, 'O Retorne só funciona dentro de uma função.');
        let value: Value | undefined;
        const lines = [s.value ? `retorne ${formatExpr(s.value, this.vars)}` : 'retorne'];
        if (s.value) {
          value = yield* this.evalG(s.value, s.id);
          if (fn.returnType) value = convertTo(fn.returnType, value);
          lines.push(`retorne ${this.substitute(s.value)}`, `${fn.name} devolve ${literalValue(value)}`);
        } else {
          lines.push(`Sai da função ${fn.name}.`);
        }
        yield step({ nodeKey: s.id, kind: 'return', lines: dedupe(lines) });
        throw new ReturnSignal(value);
      }
    }
  }

  /** Chama a função: guarda os parâmetros, roda o corpo e devolve o valor do Retorne. */
  private *callFunction(fn: FunctionDef, argExprs: Expr[], at: string): Gen<Value | undefined> {
    // Os valores são calculados em quem chamou; vetor vai por referência (o mesmo vetor).
    const args: (Value | (Value | undefined)[])[] = [];
    for (const [i, p] of fn.params.entries()) {
      const a = argExprs[i];
      if (!a) throw this.typeError(at);
      if (p.dims) {
        const ref = a.kind === 'var' ? this.frameOf(a.varId)?.arrays.get(a.varId) : undefined;
        if (!ref) throw this.typeError(at);
        args.push(ref);
      } else {
        args.push(convertTo(p.type, yield* this.evalG(a, at)));
      }
    }
    if (this.frames.length >= MAX_CALL_DEPTH) {
      throw new RunError(
        at,
        `A função ${fn.name} foi chamada ${MAX_CALL_DEPTH} vezes, uma dentro da outra, sem terminar. Parece uma recursão sem fim: confira a condição que faz ela parar.`,
      );
    }
    const frame = newFrame(fn);
    fn.params.forEach((p, i) => {
      const a = args[i]!;
      if (Array.isArray(a)) frame.arrays.set(p.id, a);
      else frame.values.set(p.id, a);
    });
    for (const v of fn.locals) if (v.dims) frame.arrays.set(v.id, newArray(v.dims));
    this.frames.push(frame);
    const shown = fn.params.map((p, i) => (Array.isArray(args[i]) ? p.name : literalValue(args[i] as Value)));
    const firstScalar = fn.params.find((p) => !p.dims);
    yield step({
      nodeKey: fnStartKey(fn.id),
      kind: 'call-enter',
      lines: [
        `${fn.name}(${shown.join(', ')})`,
        fn.params.length > 0 ? `Entrou na função ${fn.name}: ${fn.params.map((p, i) => `${p.name} = ${shown[i]}`).join(', ')}` : `Entrou na função ${fn.name}.`,
      ],
      changed: firstScalar?.id,
    });
    let result: Value | undefined;
    try {
      yield* this.runList(fn.body);
    } catch (e) {
      if (!(e instanceof ReturnSignal)) throw e;
      result = e.value;
    }
    if (fn.returnType && result === undefined) {
      throw new RunError(fnEndKey(fn.id), `A função ${fn.name} chegou ao fim sem um Retorne. Ela precisa devolver um ${TYPE_LABEL[fn.returnType]}.`);
    }
    yield step({
      nodeKey: fnEndKey(fn.id),
      kind: 'call-exit',
      lines: [result ? `${fn.name} devolveu ${literalValue(result)}` : `Fim da função ${fn.name}.`, 'Volta para onde ela foi chamada.'],
    });
    this.frames.pop();
    return result;
  }

  // ---- Explicações ----

  /** Expressão com os valores no lugar das variáveis: `(7.0 + 8.0) / 2`. */
  private substitute(expr: Expr): string {
    const callText = (e: Expr): string | undefined => {
      const r = this.frame.callResults.get(e);
      return r ? this.wrapNegative(r) : undefined;
    };
    const fmt = (e: Expr): string => {
      // Chamada que já rodou: mostra o valor que ela devolveu.
      if (e.kind === 'call') return callText(e) ?? formatExpr(e, this.vars, varText, indexText);
      if (e.kind === 'binary') return `${fmt(e.left)} ${e.op} ${fmt(e.right)}`;
      if (e.kind === 'group') return `(${fmt(e.inner)})`;
      if (e.kind === 'unary') return e.op === 'nao' ? `nao ${fmt(e.operand)}` : `-${fmt(e.operand)}`;
      return formatExpr(e, this.vars, varText, indexText);
    };
    const varText = (id: string) => {
      const val = this.value(id);
      return val ? this.wrapNegative(val) : '?';
    };
    const indexText = (ie: Extract<Expr, { kind: 'index' }>) => {
      try {
        return this.wrapNegative(this.evaluate(ie, START_KEY));
      } catch {
        return '?';
      }
    };
    return fmt(expr);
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

  private function(fnId: string, at: string): FunctionDef {
    const fn = this.fns.get(fnId);
    if (!fn) throw new RunError(at, 'Este bloco chama uma função que foi apagada. Arrume no Montar.');
    return fn;
  }

  private get(varId: string, at: string): Value {
    const val = this.value(varId);
    if (val) return val;
    const name = this.variable(varId, at).name;
    throw new RunError(at, `A variável “${name}” ainda não tem valor${this.where(at)}. Antes de usar “${name}”, guarde um valor nela com um Leia ou uma atribuição.`);
  }

  /** Calcula a posição (com conferência dos limites). `text` = "[2]" ou "[1][3]". */
  private *cell(varId: string, indices: Expr[], at: string): Gen<{ flat: number; text: string }> {
    const nums: number[] = [];
    for (const ie of indices) {
      const iv = yield* this.evalG(ie, at);
      if (iv.type !== 'inteiro') throw this.typeError(at);
      nums.push(iv.v);
    }
    return this.cellOf(varId, nums, at);
  }

  private cellOf(varId: string, nums: number[], at: string): { flat: number; text: string } {
    const v = this.variable(varId, at);
    const items = this.frameOf(varId)?.arrays.get(varId);
    if (!v.dims || v.dims.length !== nums.length || !items) throw this.typeError(at);
    // Parâmetro vetor (tamanho 0 = "qualquer"): o tamanho é o do vetor que chegou.
    const dims = v.dims.length === 1 && v.dims[0] === 0 ? [items.length] : v.dims;
    let flat = 0;
    nums.forEach((n, k) => {
      const size = dims[k]!;
      if (n < 0 || n >= size) {
        const what = dims.length === 1 ? 'A posição' : k === 0 ? 'A linha' : 'A coluna';
        throw new RunError(at, `${what} ${n} não existe em “${v.name}”${this.where(at)}: vai de 0 até ${size - 1}.`);
      }
      flat = flat * size + n;
    });
    return { flat, text: nums.map((p) => `[${p}]`).join('') };
  }

  private readCell(varId: string, cell: { flat: number; text: string }, at: string): Value {
    const val = this.frameOf(varId)?.arrays.get(varId)?.[cell.flat];
    if (val) return val;
    const name = this.variable(varId, at).name;
    throw new RunError(at, `A posição ${name}${cell.text} ainda não tem valor${this.where(at)}. Guarde um valor nela antes (com um Leia ou uma atribuição).`);
  }

  private *condition(expr: Expr, at: string): Gen<boolean> {
    const val = yield* this.evalG(expr, at);
    if (val.type !== 'logico') throw new RunError(at, 'A condição precisa dar verdadeiro ou falso.');
    return val.v;
  }

  private where(at: string): string {
    const stmt = this.findStmt(at);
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

  /**
   * Calcula a expressão. Se ela chama funções, as chamadas rodam passo a passo
   * (gerador), na ordem certa e respeitando o "e"/"ou" que para antes.
   */
  private *evalG(expr: Expr, at: string): Gen<Value> {
    if (!hasCall(expr)) return this.evaluate(expr, at);
    switch (expr.kind) {
      case 'call': {
        const fn = this.function(expr.fnId, at);
        const result = yield* this.callFunction(fn, expr.args, at);
        if (!result) throw this.typeError(at);
        this.frame.callResults.set(expr, result);
        return result;
      }
      case 'group':
        return yield* this.evalG(expr.inner, at);
      case 'unary':
        return this.unary(expr.op, yield* this.evalG(expr.operand, at), at);
      case 'index': {
        const cell = yield* this.cell(expr.varId, expr.indices, at);
        return this.readCell(expr.varId, cell, at);
      }
      case 'builtin': {
        const args: Value[] = [];
        for (const a of expr.args) args.push(yield* this.evalG(a, at));
        return this.runBuiltin(expr.name, args, at);
      }
      case 'binary': {
        const l = yield* this.evalG(expr.left, at);
        if (expr.op === 'e' || expr.op === 'ou') {
          if (l.type !== 'logico') throw this.typeError(at);
          if ((expr.op === 'e' && !l.v) || (expr.op === 'ou' && l.v)) return l;
          const r = yield* this.evalG(expr.right, at);
          if (r.type !== 'logico') throw this.typeError(at);
          return r;
        }
        return this.applyBinary(expr.op, l, yield* this.evalG(expr.right, at), at);
      }
      default:
        return this.evaluate(expr, at);
    }
  }

  /** Cálculo sem chamadas de função (as que já rodaram vêm de `callResults`). */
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
      case 'call': {
        const r = this.frame.callResults.get(expr);
        if (!r) throw this.typeError(at);
        return r;
      }
      case 'index': {
        const nums = expr.indices.map((ie) => {
          const iv = this.evaluate(ie, at);
          if (iv.type !== 'inteiro') throw this.typeError(at);
          return iv.v;
        });
        return this.readCell(expr.varId, this.cellOf(expr.varId, nums, at), at);
      }
      case 'builtin':
        return this.runBuiltin(
          expr.name,
          expr.args.map((a) => this.evaluate(a, at)),
          at,
        );
      case 'group':
        return this.evaluate(expr.inner, at);
      case 'unary':
        return this.unary(expr.op, this.evaluate(expr.operand, at), at);
      case 'binary': {
        // "e" e "ou" param assim que sabem a resposta (igual a C++, Java e Python).
        if (expr.op === 'e' || expr.op === 'ou') {
          const l = this.evaluate(expr.left, at);
          if (l.type !== 'logico') throw this.typeError(at);
          if ((expr.op === 'e' && !l.v) || (expr.op === 'ou' && l.v)) return l;
          const r = this.evaluate(expr.right, at);
          if (r.type !== 'logico') throw this.typeError(at);
          return r;
        }
        return this.applyBinary(expr.op, this.evaluate(expr.left, at), this.evaluate(expr.right, at), at);
      }
    }
  }

  /** Função pronta: os valores viram o tipo do parâmetro (ex.: inteiro → real) e o erro vira mensagem para o aluno. */
  private runBuiltin(name: BuiltinName, args: Value[], at: string): Value {
    const b = BUILTINS[name];
    try {
      return b.run(args.map((v, i) => convertTo(b.params[i]?.type ?? v.type, v)));
    } catch (e) {
      if (e instanceof BuiltinError) throw new RunError(at, `${e.message} (${name}${this.where(at)})`);
      throw e;
    }
  }

  private unary(op: 'neg' | 'nao', val: Value, at: string): Value {
    if (op === 'nao') {
      if (val.type !== 'logico') throw this.typeError(at);
      return { type: 'logico', v: !val.v };
    }
    if (val.type === 'inteiro') return intValue(this.checkInt(-val.v, at));
    if (val.type === 'real') return realValue(-val.v);
    throw this.typeError(at);
  }

  private applyBinary(op: BinaryOp, l: Value, r: Value, at: string): Value {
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
      default:
        throw this.typeError(at);
    }
    // "|| 0" troca -0 por 0 no inteiro (ex.: -1 / 2): inteiro não tem "-0".
    if (ints) return intValue(this.checkInt(x, at) || 0);
    if (!Number.isFinite(x)) throw new RunError(at, `O resultado ficou grande demais${this.where(at)}.`);
    // Real guarda o -0.0, como o Python e o Java do Portugol Studio mostram.
    return realValue(x);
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
