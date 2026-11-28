/**
 * Gerador de C++ (o mesmo C++ do Arduino e do ESP-32, mas com cin/cout).
 * Cuidados (ver CLAUDE.md §6):
 * - no `cout`, texto + número vira `<<` (string + número não compila);
 * - fora do `cout`, número vira `to_string()`;
 * - logico aparece como verdadeiro/falso (o cout mostraria 1/0);
 * - cadeia é lida com `getline` (para aceitar espaços).
 */
import { allVariables, someExpr, type DataType, type Expr, type FunctionDef, type Program, type Statement, type Variable } from '../ast';
import { formatNumber, negate, quoteTextCpp } from '../format';
import { varLookup, type VarLookup } from '../typecheck';
import { BUILTINS } from '../builtins';
import { Writer, allStatements, argNeedsParens, concatParts, usedBuiltins, exprsOf, isConcat, readsType, typeOf, writesReal, type GeneratedCode } from './common';

const CPP_TYPE: Record<DataType, string> = {
  inteiro: 'int',
  real: 'double',
  caracter: 'char',
  cadeia: 'string',
  logico: 'bool',
};

const unwrap = (e: Expr): Expr => (e.kind === 'group' ? unwrap(e.inner) : e);

function charLiteral(c: string): string {
  return `'${c === "'" ? "\\'" : c === '\\' ? '\\\\' : c}'`;
}

class CppExprs {
  /** Usou to_string com número real (vira aviso para o aluno). */
  realToString = false;

  constructor(private readonly vars: VarLookup) {}

  expr(e: Expr): string {
    switch (e.kind) {
      case 'int':
        return String(e.value);
      case 'real':
        return formatNumber(e.value, true);
      case 'text':
        return quoteTextCpp(e.value);
      case 'char':
        return charLiteral(e.value);
      case 'bool':
        return e.value ? 'true' : 'false';
      case 'var':
        return this.vars.get(e.varId)?.name ?? '???';
      case 'call':
        return `${this.vars.fns?.get(e.fnId)?.name ?? '???'}(${e.args.map((a) => this.expr(a)).join(', ')})`;
      case 'builtin':
        return BUILTINS[e.name].cpp(e.args.map((a) => (argNeedsParens(a) ? `(${this.expr(a)})` : this.expr(a))));
      case 'index':
        return `${this.vars.get(e.varId)?.name ?? '???'}${e.indices.map((i) => `[${this.expr(i)}]`).join('')}`;
      case 'group':
        return `(${this.expr(e.inner)})`;
      case 'unary':
        return e.op === 'neg' ? negate(this.expr(e.operand)) : `!${this.expr(e.operand)}`;
      case 'binary': {
        if (isConcat(e, this.vars)) return this.concat(e.left, e.right);
        const op = e.op === 'e' ? '&&' : e.op === 'ou' ? '||' : e.op;
        return `${this.expr(e.left)} ${op} ${this.expr(e.right)}`;
      }
    }
  }

  /** Junção de textos fora do cout. Pelo menos um lado precisa ser `string` de verdade. */
  private concat(left: Expr, right: Expr): string {
    const l = this.textPart(left);
    const r = this.textPart(right);
    if (!l.std && !r.std) {
      l.code = unwrap(left).kind === 'char' || typeOf(left, this.vars) === 'caracter' ? `string(1, ${l.code})` : `string(${l.code})`;
    }
    return `${l.code} + ${r.code}`;
  }

  private textPart(e: Expr): { code: string; std: boolean } {
    const t = typeOf(e, this.vars);
    switch (t) {
      case 'cadeia':
        // Texto entre aspas é um "const char*", não uma string do C++.
        return { code: this.expr(e), std: unwrap(e).kind !== 'text' };
      case 'caracter':
        return { code: this.expr(e), std: false };
      case 'logico':
        return { code: `string(${this.expr(e)} ? "verdadeiro" : "falso")`, std: true };
      default:
        if (t === 'real') this.realToString = true;
        return { code: `to_string(${this.expr(e)})`, std: true };
    }
  }

  /** Um valor no `cout <<`. */
  coutItem(e: Expr): string {
    if (typeOf(e, this.vars) === 'logico') return `(${this.expr(e)} ? "verdadeiro" : "falso")`;
    return this.expr(e);
  }
}

export function generateCpp(program: Program): GeneratedCode {
  const vars = varLookup(allVariables(program), program.functions ?? []);
  const cx = new CppExprs(vars);
  const out = new Writer();
  const name = (id: string) => vars.get(id)?.name ?? '???';
  // Quem lê texto com getline precisa descartar o "Enter" que o cin >> deixa para trás.
  // (O getline(cin >> ws, ...) pularia também linhas vazias e espaços do começo.)
  const readsText = readsType(program, vars, 'cadeia');
  const skipLine = readsText ? ' cin.ignore(numeric_limits<streamsize>::max(), \'\\n\');' : '';
  /** Contador das variáveis temporárias do Escreva com chamadas de função. */
  let temps = 0;

  const statement = (s: Statement): void => {
    switch (s.kind) {
      case 'read': {
        const v = vars.get(s.varId);
        const n = `${name(s.varId)}${(s.indices ?? []).map((i) => `[${cx.expr(i)}]`).join('')}`;
        if (s.prompt) out.line(`cout << ${quoteTextCpp(s.prompt)};`, s.id);
        if (v?.type === 'cadeia') out.line(`getline(cin, ${n});`, s.id);
        else if (v?.type === 'logico') out.line(`{ string _resposta; cin >> _resposta; ${n} = _resposta == "verdadeiro";${skipLine} }`, s.id);
        else out.line(`cin >> ${n};${skipLine}`, s.id);
        break;
      }
      case 'write': {
        const parts = s.parts.flatMap((p) => concatParts(p, vars));
        // Uma função chamada no meio do cout pode escrever na tela, e o C++ não garante a ordem
        // das contas dentro do cout. O app calcula tudo antes e escreve depois: o C++ faz igual.
        const items = parts.map((p) => {
          if (!someExpr(p, (x) => x.kind === 'call')) return cx.coutItem(p);
          const tmp = `_v${++temps}`;
          out.line(`auto ${tmp} = ${cx.expr(p)};`, s.id);
          return typeOf(p, vars) === 'logico' ? `(${tmp} ? "verdadeiro" : "falso")` : tmp;
        });
        if (!s.sameLine) items.push('endl');
        out.line(`cout << ${items.join(' << ')};`, s.id);
        break;
      }
      case 'assign':
        out.line(`${name(s.varId)}${(s.indices ?? []).map((i) => `[${cx.expr(i)}]`).join('')} = ${cx.expr(s.value)};`, s.id);
        break;
      case 'if':
        out.line(`if (${cx.expr(s.cond)}) {`, s.id);
        out.indented(() => s.then.forEach(statement));
        if (s.else.length > 0) {
          out.line('} else {', s.id);
          out.indented(() => s.else.forEach(statement));
        }
        out.line('}', s.id);
        break;
      case 'while':
        out.line(`while (${cx.expr(s.cond)}) {`, s.id);
        out.indented(() => s.body.forEach(statement));
        out.line('}', s.id);
        break;
      case 'for': {
        const i = name(s.varId);
        const cmp = s.step > 0 ? '<=' : '>=';
        const inc = s.step === 1 ? `${i}++` : s.step === -1 ? `${i}--` : s.step > 0 ? `${i} += ${s.step}` : `${i} -= ${-s.step}`;
        out.line(`for (${i} = ${cx.expr(s.from)}; ${i} ${cmp} ${cx.expr(s.to)}; ${inc}) {`, s.id);
        out.indented(() => s.body.forEach(statement));
        out.line('}', s.id);
        break;
      }
      case 'dowhile':
        out.line('do {', s.id);
        out.indented(() => s.body.forEach(statement));
        out.line(`} while (${cx.expr(s.cond)});`, s.id);
        break;
      case 'switch':
        out.line(`switch (${name(s.varId)}) {`, s.id);
        out.indented(() => {
          for (const c of s.cases) {
            for (const v of c.values) out.line(`case ${cx.expr(v)}:`, s.id);
            out.indented(() => {
              c.body.forEach(statement);
              out.line('break;', s.id);
            });
          }
          if (s.default.length > 0) {
            out.line('default:', s.id);
            out.indented(() => {
              s.default.forEach(statement);
              out.line('break;', s.id);
            });
          }
        });
        out.line('}', s.id);
        break;
      case 'break':
        out.line('break;', s.id);
        break;
      case 'comment':
        out.line(`// ${s.text}`, s.id);
        break;
      case 'call':
        out.line(`${vars.fns?.get(s.fnId)?.name ?? '???'}(${s.args.map((a) => cx.expr(a)).join(', ')});`, s.id);
        break;
      case 'return':
        out.line(s.value ? `return ${cx.expr(s.value)};` : 'return;', s.id);
        break;
    }
  };

  const decl = (v: Variable) => `${CPP_TYPE[v.type]} ${v.name}${(v.dims ?? []).map((d) => `[${d}]`).join('')};`;
  const signature = (fn: FunctionDef) =>
    `${fn.returnType ? CPP_TYPE[fn.returnType] : 'void'} ${fn.name}(${fn.params.map((p) => `${CPP_TYPE[p.type]} ${p.name}${p.dims ? '[]' : ''}`).join(', ')})`;
  const consts = program.variables.filter((v) => v.constValue);
  const functions = program.functions ?? [];

  const used = [...usedBuiltins(program)];
  const includes = [...new Set([...used.flatMap((n) => BUILTINS[n].cppIncludes ?? []), ...(readsText && (readsAnyNonText(program, vars)) ? ['limits'] : [])])].sort();
  out.line('#include <iostream>', null, true);
  out.line('#include <string>', null, true);
  for (const inc of includes) out.line(`#include <${inc}>`, null, true);
  out.line('using namespace std;', null, true);
  out.line('');
  // Funções auxiliares das funções prontas que o C++ não tem igual.
  const helpers = used.map((n) => BUILTINS[n].cppHelper).filter((h): h is string => !!h);
  for (const h of helpers) {
    for (const l of h.split('\n')) out.line(l, null, true);
    out.line('');
  }
  // Constantes fora do main: todas as funções enxergam.
  for (const v of consts) out.line(`const ${CPP_TYPE[v.type]} ${v.name} = ${cx.expr(v.constValue!)};`);
  if (consts.length > 0) out.line('');
  // O C++ precisa conhecer a função antes do main: os "protótipos" vêm aqui.
  for (const fn of functions) out.line(`${signature(fn)};`);
  if (functions.length > 0) out.line('');
  out.line('int main() {', null, true);
  out.indented(() => {
    if (used.includes('sorteia')) out.line('srand(time(0)); // o sorteio muda a cada execução', null, true);
    const locals = program.variables.filter((v) => !v.constValue);
    for (const v of locals) out.line(decl(v));
    if (locals.length > 0) out.line('');
    program.body.forEach(statement);
    if (program.body.length > 0) out.line('');
    out.line('return 0;', null, true);
  });
  out.line('}', null, true);
  for (const fn of functions) {
    out.line('');
    out.line(`${signature(fn)} {`);
    out.indented(() => {
      for (const v of fn.locals) out.line(decl(v));
      if (fn.locals.length > 0 && fn.body.length > 0) out.line('');
      fn.body.forEach(statement);
    });
    out.line('}');
  }

  const notes: string[] = [];
  if (writesReal(program, vars)) {
    notes.push('O cout do C++ mostra os números reais de outro jeito: 7.0 aparece como 7, e 10.0 / 3 aparece como 3.33333.');
  }
  if (cx.realToString) notes.push('O to_string() do C++ escreve 6 casas decimais (7.5 vira 7.500000).');
  if (usesAccentedChar(program) || readsType(program, vars, 'caracter')) {
    notes.push('O char do C++ guarda só uma letra sem acento: ç, á, ã... não cabem nele. Use letras sem acento (ou cadeia).');
  }
  if (used.some((n) => TEXT_BUILTINS.includes(n))) {
    notes.push('O string do C++ conta bytes, e não letras: ç, ã, é... ocupam 2. Com acento, numero_caracteres, caixa_alta e extrair_subtexto dão outro resultado no C++.');
  }
  if (readsType(program, vars, 'real')) notes.push('No C++, digite números reais com ponto (7.5). Com vírgula, o cin para de ler no meio.');
  return { language: 'cpp', lines: out.lines, notes };
}

const TEXT_BUILTINS: readonly string[] = ['numero_caracteres', 'caixa_alta', 'caixa_baixa', 'extrair_subtexto'];

/** Algum Leia de número, caracter ou logico (lidos com cin >>)? */
function readsAnyNonText(program: Program, vars: VarLookup): boolean {
  return (['inteiro', 'real', 'caracter', 'logico'] as const).some((t) => readsType(program, vars, t));
}

/** Algum caractere com acento (fora do ASCII) num valor do tipo caracter? */
function usesAccentedChar(program: Program): boolean {
  const visit = (e: Expr): boolean => someExpr(e, (x) => x.kind === 'char' && x.value.charCodeAt(0) > 127);
  for (const s of allStatements(program)) if (exprsOf(s).some(visit)) return true;
  return false;
}
