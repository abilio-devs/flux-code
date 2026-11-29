/**
 * Gerador de Python 3. Cuidados (ver CLAUDE.md §6):
 * - inteiro / inteiro vira `//`;
 * - `not` é mais fraco que as comparações no Python: ganha parênteses;
 * - comparações em sequência (`a < b == c`) encadeiam no Python: ganham parênteses;
 * - texto + número precisa de `str()`;
 * - `para` vira `range`, ou `while` quando o `range` daria resultado diferente.
 */
import { allVariables, childLists, exprVarIds, someExpr, programBodies, walkStatements, type DataType, type Variable, type Expr, type ForStmt, type Program, type Statement } from '../ast';
import { formatNumber, negate, quoteText } from '../format';
import { varLookup, type VarLookup } from '../typecheck';
import { BUILTINS } from '../builtins';
import { COMPARISON, Writer, allStatements, argNeedsParens, exprsOf, usedBuiltins, isConcat, readsType, typeOf, usesIntOp, type GeneratedCode } from './common';

type Ctx = 'top' | 'logic' | 'compare' | 'arith' | 'unary';

const boolText = (code: string) => `"verdadeiro" if ${code} else "falso"`;

/**
 * Valor que vai para um lugar do tipo `target` (parâmetro, variável, retorno,
 * constante). Real recebendo inteiro: no Python continuaria inteiro e mostraria
 * `7` em vez de `7.0`, então vira `7.0` ou `float(...)`.
 */
function pyAs(e: Expr, target: Pick<Variable, 'type' | 'dims'> | undefined, vars: VarLookup): string {
  if (target?.type !== 'real' || target.dims || typeOf(e, vars) !== 'inteiro') return pyExpr(e, vars);
  if (e.kind === 'int') return formatNumber(e.value, true);
  return `float(${pyExpr(e, vars)})`;
}

export function pyExpr(e: Expr, vars: VarLookup, ctx: Ctx = 'top'): string {
  const py = (x: Expr, c: Ctx) => pyExpr(x, vars, c);
  switch (e.kind) {
    case 'int':
      return String(e.value);
    case 'real':
      return formatNumber(e.value, true);
    case 'text':
    case 'char':
      return quoteText(e.value);
    case 'bool':
      return e.value ? 'True' : 'False';
    case 'var':
      return vars.get(e.varId)?.name ?? '???';
    case 'call': {
      const fn = vars.fns?.get(e.fnId);
      return `${fn?.name ?? '???'}(${e.args.map((a, i) => pyAs(a, fn?.params[i], vars)).join(', ')})`;
    }
    case 'builtin':
      return BUILTINS[e.name].python(e.args.map((a) => (argNeedsParens(a) ? `(${py(a, 'top')})` : py(a, 'top'))));
    case 'index':
      return `${vars.get(e.varId)?.name ?? '???'}${e.indices.map((i) => `[${py(i, 'top')}]`).join('')}`;
    case 'group':
      return `(${py(e.inner, 'top')})`;
    case 'unary': {
      if (e.op === 'neg') return negate(py(e.operand, 'unary'));
      const s = `not ${py(e.operand, 'unary')}`;
      return ctx === 'top' || ctx === 'logic' ? s : `(${s})`;
    }
    case 'binary': {
      if (e.op === 'e' || e.op === 'ou') {
        const s = `${py(e.left, 'logic')} ${e.op === 'e' ? 'and' : 'or'} ${py(e.right, 'logic')}`;
        return ctx === 'top' || ctx === 'logic' ? s : `(${s})`;
      }
      if (COMPARISON.includes(e.op)) {
        const s = `${py(e.left, 'compare')} ${e.op} ${py(e.right, 'compare')}`;
        return ctx === 'top' || ctx === 'logic' ? s : `(${s})`;
      }
      if (isConcat(e, vars)) return `${toStr(e.left, vars)} + ${toStr(e.right, vars)}`;
      const ints = typeOf(e.left, vars) === 'inteiro' && typeOf(e.right, vars) === 'inteiro';
      const op = e.op === '/' && ints ? '//' : e.op;
      return `${py(e.left, 'arith')} ${op} ${py(e.right, 'arith')}`;
    }
  }
}

/** Uma parte de uma junção de textos, convertida para texto se precisar. */
function toStr(e: Expr, vars: VarLookup): string {
  const t = typeOf(e, vars);
  if (t === 'cadeia' || t === 'caracter') return pyExpr(e, vars, 'arith');
  if (t === 'logico') return `(${boolText(pyExpr(e, vars))})`;
  return `str(${pyExpr(e, vars)})`;
}

function readCall(type: DataType, prompt: string | undefined): string {
  const call = `input(${prompt ? quoteText(prompt) : ''})`;
  switch (type) {
    case 'inteiro':
      return `int(${call})`;
    case 'real':
      return `float(${call})`;
    case 'logico':
      return `${call} == "verdadeiro"`;
    default:
      return call;
  }
}

/**
 * O `range` só equivale ao `para` do Portugol quando ninguém mexe no contador
 * nem no "até" dentro do laço, e o contador não é lido depois do laço.
 */
function forNeedsWhile(program: Program, loop: ForStmt): boolean {
  // Uma chamada no "até" pode escrever na tela ou mudar um vetor a cada volta:
  // o `range` chamaria uma vez só.
  if (someExpr(loop.to, (e) => e.kind === 'call')) return true;
  const watched = new Set([loop.varId, ...exprVarIds(loop.to)]);
  const vectorInTo = someExpr(loop.to, (e) => e.kind === 'index');
  for (const s of walkStatements(loop.body)) {
    if ((s.kind === 'assign' || s.kind === 'read' || s.kind === 'for') && watched.has(s.varId)) return true;
    // Uma função chamada no corpo pode mudar o vetor (ele vai por referência).
    if (vectorInTo && (s.kind === 'call' || exprsOf(s).some((e) => someExpr(e, (x) => x.kind === 'call')))) return true;
    // Um Pare dentro do Para: o range e o while dão o mesmo resultado, nada a fazer.
  }
  return programBodies(program).some(({ body }) => readsOutside(body, loop));
}

/** O contador é lido em algum lugar fora deste laço (em qualquer parte de uma expressão)? */
function readsOutside(list: Statement[], loop: ForStmt): boolean {
  const mentions = (e: Expr): boolean => exprVarIds(e).includes(loop.varId);
  for (const s of list) {
    if (s === loop) continue;
    if (exprsOf(s).some(mentions)) return true;
    // Outro Para com o mesmo contador dá um valor novo a ele antes de qualquer leitura de dentro:
    // o que o corpo dele lê não é o valor que este laço deixou (ex.: vários "para i" seguidos).
    if (s.kind === 'for' && s.varId === loop.varId) continue;
    if (childLists(s).some((c) => readsOutside(c, loop))) return true;
  }
  return false;
}

export function generatePython(program: Program): GeneratedCode {
  const vars = varLookup(allVariables(program), program.functions ?? []);
  const out = new Writer();
  const px = (e: Expr) => pyExpr(e, vars);
  const name = (id: string) => vars.get(id)?.name ?? '???';
  const target = (id: string, indices?: Expr[]) => `${name(id)}${(indices ?? []).map((i) => `[${px(i)}]`).join('')}`;

  const block = (list: Statement[], owner: string) => {
    out.indented(() => {
      if (list.length === 0) out.line('pass', owner);
      else list.forEach(statement);
    });
  };

  const statement = (s: Statement): void => {
    switch (s.kind) {
      case 'read': {
        const v = vars.get(s.varId);
        out.line(`${target(s.varId, s.indices)} = ${readCall(v?.type ?? 'cadeia', s.prompt)}`, s.id);
        break;
      }
      case 'write': {
        const args = s.parts.map((p) => (typeOf(p, vars) === 'logico' ? boolText(px(p)) : px(p)));
        if (args.length > 1) args.push('sep=""');
        if (s.sameLine) args.push('end=""');
        out.line(`print(${args.join(', ')})`, s.id);
        break;
      }
      case 'assign': {
        const v = vars.get(s.varId);
        // Variável real recebendo inteiro: no Python continuaria inteiro (mostraria 7 e não 7.0).
        const value = pyAs(s.value, v && { type: v.type }, vars);
        out.line(`${target(s.varId, s.indices)} = ${value}`, s.id);
        break;
      }
      case 'if':
        out.line(`if ${px(s.cond)}:`, s.id);
        block(s.then, s.id);
        if (s.else.length > 0) {
          out.line('else:', s.id);
          block(s.else, s.id);
        }
        break;
      case 'while':
        out.line(`while ${px(s.cond)}:`, s.id);
        block(s.body, s.id);
        break;
      case 'for': {
        const i = name(s.varId);
        if (forNeedsWhile(program, s)) {
          out.line(`${i} = ${px(s.from)}`, s.id);
          out.line(`while ${i} ${s.step > 0 ? '<=' : '>='} ${pyExpr(s.to, vars, 'compare')}:`, s.id);
          out.indented(() => {
            s.body.forEach(statement);
            out.line(s.step > 0 ? `${i} += ${s.step}` : `${i} -= ${-s.step}`, s.id);
          });
          break;
        }
        // O "até" é inclusivo: range(1, 11) conta de 1 a 10.
        const delta = s.step > 0 ? 1 : -1;
        const end = rangeEnd(s.to, delta, vars);
        const step = s.step === 1 ? '' : `, ${s.step}`;
        out.line(`for ${i} in range(${px(s.from)}, ${end}${step}):`, s.id);
        block(s.body, s.id);
        break;
      }
      case 'dowhile':
        // Python não tem faça-enquanto: repete "para sempre" e sai quando a condição fica falsa.
        out.line('while True:', s.id);
        out.indented(() => {
          s.body.forEach(statement);
          out.line(`if ${pyNot(s.cond, vars)}:`, s.id);
          out.indented(() => out.line('break', s.id));
        });
        break;
      case 'switch': {
        // match/case do Python 3.10+: cada caso termina sozinho (sem break), vários valores com "|".
        out.line(`match ${name(s.varId)}:`, s.id);
        out.indented(() => {
          for (const c of s.cases) {
            out.line(`case ${c.values.map((x) => px(x)).join(' | ')}:`, s.id);
            block(c.body, s.id);
          }
          // "case _" é o caso contrário. Sem nenhum caso, ele precisa existir (match vazio não compila).
          if (s.default.length > 0 || s.cases.length === 0) {
            out.line('case _:', s.id);
            block(s.default, s.id);
          }
        });
        break;
      }
      case 'break':
        out.line('break', s.id);
        break;
      case 'comment':
        out.line(`# ${s.text}`, s.id);
        break;
      case 'call':
        out.line(`${vars.fns?.get(s.fnId)?.name ?? '???'}(${s.args.map((a, i) => pyAs(a, vars.fns?.get(s.fnId)?.params[i], vars)).join(', ')})`, s.id);
        break;
      case 'return': {
        const fn = owner;
        if (!s.value) {
          out.line('return', s.id);
          break;
        }
        out.line(`return ${pyAs(s.value, fn?.returnType ? { type: fn.returnType } : undefined, vars)}`, s.id);
        break;
      }
    }
  };
  /** Função que está sendo escrita agora (para o Retorne saber o tipo). */
  let owner: (typeof program.functions & object)[number] | null = null;
  const createArrays = (list: Variable[]) => {
    for (const v of list) if (v.dims) out.line(`${v.name} = ${pyArray(v.type, v.dims)}`);
  };

  const used = usedBuiltins(program);
  const imports = new Set([...used].flatMap((n) => BUILTINS[n].pyImports ?? []));
  for (const m of [...imports].sort()) out.line(`import ${m}`, null, true);
  if (imports.size > 0) out.line('');
  // Constantes: no Python é só um nome em MAIÚSCULAS por costume (aqui, o nome que o aluno deu).
  const consts = program.variables.filter((v) => v.constValue);
  for (const v of consts) {
    const value = v.constValue!;
    const text = pyAs(value, { type: v.type }, vars);
    out.line(`${v.name} = ${text}`);
  }
  // Vetores e matrizes precisam ser criados com o tamanho (o Python não tem vetor de tamanho fixo).
  const arrays = program.variables.filter((v) => v.dims);
  for (const v of arrays) out.line(`${v.name} = ${pyArray(v.type, v.dims!)}`);
  if (consts.length + arrays.length > 0) out.line('');
  // Funções antes do código principal (o Python precisa conhecer a função antes de chamar).
  for (const fn of program.functions ?? []) {
    owner = fn;
    out.line(`def ${fn.name}(${fn.params.map((p) => p.name).join(', ')}):`);
    out.indented(() => {
      createArrays(fn.locals);
      if (fn.body.length === 0 && !fn.locals.some((v) => v.dims)) out.line('pass');
      fn.body.forEach(statement);
    });
    out.line('');
    owner = null;
  }
  if (program.body.length === 0 && consts.length === 0 && arrays.length === 0 && !program.functions?.length) out.line('# (programa vazio)', null, true);
  program.body.forEach(statement);
  while (out.lines.length > 0 && out.lines[out.lines.length - 1]!.text === '') out.lines.pop();

  const notes: string[] = [];
  if (usesIntOp(program, vars, ['/', '%'])) {
    notes.push('Com números negativos, o // e o % do Python dão resultados diferentes do Portugol e do C++ (ex.: -7 // 2 dá -4, e não -3).');
  }
  if (readsType(program, vars, 'real')) notes.push('No Python, digite os números reais com ponto (7.5), e não com vírgula.');
  if ([...allStatements(program)].some((st) => st.kind === 'switch')) notes.push('O match/case (o Escolha) só existe a partir do Python 3.10. Num Python mais antigo, troque por if/elif/else.');
  if (used.has('arredondar')) notes.push('O round do Python arredonda o "meio" para o número par (round(2.5) dá 2): pode dar diferente do Portugol em números terminados em 5.');
  return { language: 'python', lines: out.lines, notes };
}

/**
 * Fim do `range` (o "até" é inclusivo): soma 1 (ou tira 1, com passo negativo).
 * `n - 1` vira só `n`, e `n - 3` vira `n - 2`: nada de `quantidade - 1 + 1`.
 */
function rangeEnd(to: Expr, delta: 1 | -1, vars: VarLookup): string {
  if (to.kind === 'int') return String(to.value + delta);
  if (to.kind === 'binary' && (to.op === '-' || to.op === '+') && to.right.kind === 'int') {
    const k = (to.op === '-' ? -to.right.value : to.right.value) + delta;
    const left = pyExpr(to.left, vars, 'arith');
    if (k === 0) return left;
    return `${left} ${k > 0 ? '+' : '-'} ${Math.abs(k)}`;
  }
  return `${pyExpr(to, vars, 'arith')} ${delta > 0 ? '+' : '-'} 1`;
}

const INVERSE: Partial<Record<string, string>> = { '==': '!=', '!=': '==', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };

/** Condição negada para o "sai do laço" do faça-enquanto: `opcao != 0` vira `opcao == 0` (e não `not (opcao != 0)`). */
function pyNot(cond: Expr, vars: VarLookup): string {
  const c = cond.kind === 'group' ? cond.inner : cond;
  if (c.kind === 'binary' && INVERSE[c.op]) return pyExpr({ ...c, op: INVERSE[c.op] as typeof c.op }, vars);
  if (c.kind === 'unary' && c.op === 'nao') return pyExpr(c.operand, vars);
  return `not (${pyExpr(cond, vars)})`;
}

const PY_ZERO: Record<DataType, string> = { inteiro: '0', real: '0.0', cadeia: '""', caracter: '" "', logico: 'False' };

/** `[0.0] * 5` ou, para matriz, `[[0] * 4 for _ in range(3)]` (cada linha é uma lista nova). */
function pyArray(type: DataType, dims: number[]): string {
  const row = `[${PY_ZERO[type]}] * ${dims[dims.length - 1]}`;
  return dims.length === 2 ? `[${row} for _ in range(${dims[0]})]` : row;
}
