/**
 * Partes comuns dos geradores de código (Portugol, Python, C++).
 *
 * Cada gerador devolve LINHAS, e cada linha sabe de qual bloco veio
 * (`blockId`). É isso que permite o destaque bloco ↔ linha na tela Código.
 */
import { programBodies, walkStatements, type BinaryOp, type DataType, type Expr, type Program, type Statement } from '../ast';
import type { BuiltinName } from '../builtins';
import { inferType, type VarLookup } from '../typecheck';

export type CodeLanguage = 'portugol' | 'python' | 'cpp';

export interface CodeLine {
  /** Texto com a indentação. */
  text: string;
  /** Bloco que gerou a linha (null: cabeçalho, declarações, chaves de fechamento do programa). */
  blockId: string | null;
  /** "Cerimônia" da linguagem (#include, int main...): aparece esmaecida. */
  dim?: boolean;
}

export interface GeneratedCode {
  language: CodeLanguage;
  lines: CodeLine[];
  /** Avisos para o aluno sobre diferenças entre as linguagens. */
  notes: string[];
}

export const INDENT = '    ';

/** Junta as linhas num texto só (para copiar). */
export function codeText(code: GeneratedCode): string {
  return `${code.lines.map((l) => l.text).join('\n')}\n`;
}

/** Acumula linhas com a indentação atual. */
export class Writer {
  readonly lines: CodeLine[] = [];
  private depth = 0;

  line(text: string, blockId: string | null = null, dim = false): void {
    const line: CodeLine = { text: text === '' ? '' : INDENT.repeat(this.depth) + text, blockId };
    if (dim) line.dim = true;
    this.lines.push(line);
  }

  indented(body: () => void): void {
    this.depth++;
    body();
    this.depth--;
  }
}

export const ARITHMETIC: readonly BinaryOp[] = ['+', '-', '*', '/', '%'];
export const COMPARISON: readonly BinaryOp[] = ['==', '!=', '<', '<=', '>', '>='];

/** Tipo de uma expressão (o programa já foi validado; na dúvida, inteiro). */
export function typeOf(expr: Expr, vars: VarLookup): DataType {
  const r = inferType(expr, vars);
  return r.ok ? r.type : 'inteiro';
}

/** `a + b` que junta textos (resultado cadeia), e não uma soma. */
export function isConcat(expr: Expr, vars: VarLookup): boolean {
  return expr.kind === 'binary' && expr.op === '+' && typeOf(expr, vars) === 'cadeia';
}

/**
 * Separa uma junção de textos nas partes: `"Média: " + media` → ["Média: ", media].
 * Parênteses em volta de outra junção também são abertos.
 */
export function concatParts(expr: Expr, vars: VarLookup): Expr[] {
  if (expr.kind === 'group' && isConcat(expr.inner, vars)) return concatParts(expr.inner, vars);
  if (expr.kind === 'binary' && isConcat(expr, vars)) return [...concatParts(expr.left, vars), ...concatParts(expr.right, vars)];
  return [expr];
}

/** Algum bloco do programa usa este operador entre dois inteiros? (para os avisos) */
export function usesIntOp(program: Program, vars: VarLookup, ops: readonly BinaryOp[]): boolean {
  const visit = (e: Expr): boolean => {
    switch (e.kind) {
      case 'binary':
        if (ops.includes(e.op) && typeOf(e.left, vars) === 'inteiro' && typeOf(e.right, vars) === 'inteiro') return true;
        return visit(e.left) || visit(e.right);
      case 'unary':
        return visit(e.operand);
      case 'group':
        return visit(e.inner);
      default:
        return false;
    }
  };
  for (const s of allStatements(program)) {
    if (exprsOf(s).some(visit)) return true;
  }
  return false;
}

export function exprsOf(s: Statement): Expr[] {
  switch (s.kind) {
    case 'read':
    case 'break':
    case 'comment':
      return [];
    case 'switch':
      return [{ kind: 'var', varId: s.varId }, ...s.cases.flatMap((c) => c.values)];
    case 'dowhile':
      return [s.cond];
    case 'call':
      return s.args;
    case 'return':
      return s.value ? [s.value] : [];
    case 'write':
      return s.parts;
    case 'assign':
      return [s.value];
    case 'if':
    case 'while':
      return [s.cond];
    case 'for':
      return [s.from, s.to];
  }
}

/** Algum Escreva mostra um número real? (o C++ mostra reais de outro jeito) */
export function writesReal(program: Program, vars: VarLookup): boolean {
  for (const s of allStatements(program)) {
    if (s.kind !== 'write') continue;
    for (const part of s.parts) {
      if (concatParts(part, vars).some((p) => typeOf(p, vars) === 'real')) return true;
    }
  }
  return false;
}

export function readsType(program: Program, vars: VarLookup, type: DataType): boolean {
  for (const s of allStatements(program)) {
    if (s.kind === 'read' && vars.get(s.varId)?.type === type) return true;
  }
  return false;
}

/** Todos os blocos do programa: o principal e os das funções. */
export function* allStatements(program: Program): Generator<Statement> {
  for (const { body } of programBodies(program)) yield* walkStatements(body);
}

/** Funções prontas usadas no programa (para as bibliotecas, imports e #includes). */
export function usedBuiltins(program: Program): Set<BuiltinName> {
  const used = new Set<BuiltinName>();
  const visit = (e: Expr): void => {
    switch (e.kind) {
      case 'builtin':
        used.add(e.name);
        e.args.forEach(visit);
        break;
      case 'call':
        e.args.forEach(visit);
        break;
      case 'binary':
        visit(e.left);
        visit(e.right);
        break;
      case 'unary':
        visit(e.operand);
        break;
      case 'group':
        visit(e.inner);
        break;
      case 'index':
        e.indices.forEach(visit);
        break;
      default:
        break;
    }
  };
  for (const s of allStatements(program)) exprsOf(s).forEach(visit);
  return used;
}

/** Argumento de função pronta: conta solta vai entre parênteses (ex.: `(a + b).upper()`). */
export const argNeedsParens = (e: Expr) => e.kind === 'binary' || e.kind === 'unary';
