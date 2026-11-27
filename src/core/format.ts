/**
 * Texto das expressões no estilo Portugol Studio, para mostrar nos blocos do
 * fluxograma (e, na Fase 4, no gerador de Portugol).
 */
import type { Expr } from './ast';
import type { VarLookup } from './typecheck';

/** Real sem casas decimais mantém o ".0" (7.0), para continuar parecendo real. */
export function formatNumber(value: number, real: boolean): string {
  return real && Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export function quoteText(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/** Nome mostrado quando a variável foi apagada. */
export const MISSING_VAR_NAME = '???';

export function formatExpr(expr: Expr, vars: VarLookup): string {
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
      return vars.get(expr.varId)?.name ?? MISSING_VAR_NAME;
    case 'group':
      return `(${formatExpr(expr.inner, vars)})`;
    case 'unary':
      return expr.op === 'neg' ? `-${formatExpr(expr.operand, vars)}` : `nao ${formatExpr(expr.operand, vars)}`;
    case 'binary':
      return `${formatExpr(expr.left, vars)} ${expr.op} ${formatExpr(expr.right, vars)}`;
  }
}
