/**
 * Texto das expressões no estilo Portugol Studio, para mostrar nos blocos do
 * fluxograma (e, na Fase 4, no gerador de Portugol).
 */
import type { Expr, Statement } from './ast';
import { BUILTINS } from './builtins';
import type { VarLookup } from './typecheck';

/** Real sem casas decimais mantém o ".0" (7.0), para continuar parecendo real. */
export function formatNumber(value: number, real: boolean): string {
  return real && Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export function quoteText(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Sinal de menos na frente; --x viraria outro operador, então vira -(-x). */
export function negate(operand: string): string {
  return operand.startsWith('-') ? `-(${operand})` : `-${operand}`;
}

/** Nome mostrado quando a variável foi apagada. */
export const MISSING_VAR_NAME = '???';

/**
 * `varText`: troca o nome da variável por outro texto (o interpretador usa para
 * mostrar os valores, ex.: `(7.0 + 8.0) / 2`).
 */
export function formatExpr(
  expr: Expr,
  vars: VarLookup,
  varText?: (varId: string) => string,
  /** Troca uma posição de vetor (`notas[i]`) por outro texto (o valor dela). */
  indexText?: (e: Extract<Expr, { kind: 'index' }>) => string,
  /** Código Portugol: função pronta com a biblioteca (`mat.potencia`). */
  libs = false,
): string {
  const fx = (e: Expr) => formatExpr(e, vars, varText, indexText, libs);
  switch (expr.kind) {
    case 'int':
      return formatNumber(expr.value, false);
    case 'real':
      return formatNumber(expr.value, true);
    case 'text':
      return quoteText(expr.value);
    case 'char':
      return `'${expr.value}'`;
    case 'bool':
      return expr.value ? 'verdadeiro' : 'falso';
    case 'var':
      return varText ? varText(expr.varId) : (vars.get(expr.varId)?.name ?? MISSING_VAR_NAME);
    case 'call':
      return `${vars.fns?.get(expr.fnId)?.name ?? MISSING_VAR_NAME}(${expr.args.map(fx).join(', ')})`;
    case 'builtin':
      return libs ? BUILTINS[expr.name].portugol(expr.args.map(fx)) : `${expr.name}(${expr.args.map(fx).join(', ')})`;
    case 'index':
      if (indexText) return indexText(expr);
      return `${vars.get(expr.varId)?.name ?? MISSING_VAR_NAME}${expr.indices.map((i) => `[${fx(i)}]`).join('')}`;
    case 'group':
      return `(${fx(expr.inner)})`;
    case 'unary':
      if (expr.op === 'nao') return `nao ${fx(expr.operand)}`;
      return negate(fx(expr.operand));
    case 'binary':
      return `${fx(expr.left)} ${expr.op} ${fx(expr.right)}`;
  }
}


/** Nome curto de um bloco para mensagens e para o teste de mesa (ex.: "Leia n1"). */
export function blockLabel(stmt: Statement, vars: VarLookup, max = 40): string {
  const name = (id: string) => vars.get(id)?.name ?? MISSING_VAR_NAME;
  const fx = (e: Expr) => formatExpr(e, vars);
  let s: string;
  switch (stmt.kind) {
    case 'read':
      s = `Leia ${name(stmt.varId)}${(stmt.indices ?? []).map((i) => `[${fx(i)}]`).join('')}`;
      break;
    case 'write':
      s = `Escreva ${stmt.parts.map(fx).join(', ')}`;
      break;
    case 'assign':
      s = `${name(stmt.varId)}${(stmt.indices ?? []).map((i) => `[${fx(i)}]`).join('')} = ${fx(stmt.value)}`;
      break;
    case 'if':
      s = `Se ${fx(stmt.cond)}`;
      break;
    case 'while':
      s = `Enquanto ${fx(stmt.cond)}`;
      break;
    case 'for':
      s = `Para ${name(stmt.varId)} de ${fx(stmt.from)} até ${fx(stmt.to)}`;
      break;
    case 'dowhile':
      s = `Faça… enquanto ${fx(stmt.cond)}`;
      break;
    case 'switch':
      s = `Escolha ${name(stmt.varId)}`;
      break;
    case 'break':
      s = 'Pare';
      break;
    case 'comment':
      s = `// ${stmt.text}`;
      break;
    case 'call':
      s = `${vars.fns?.get(stmt.fnId)?.name ?? MISSING_VAR_NAME}(${stmt.args.map(fx).join(', ')})`;
      break;
    case 'return':
      s = stmt.value ? `retorne ${fx(stmt.value)}` : 'retorne';
      break;
  }
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
