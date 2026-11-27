import { describe, expect, it } from 'vitest';
import { formatExpr } from './format';
import { mediaDasNotas } from './examples';
import { varLookup } from './typecheck';
import type { AssignStmt, IfStmt } from './ast';

const vars = varLookup(mediaDasNotas.variables);

describe('formatExpr', () => {
  it('escreve as expressões do exemplo como no Portugol', () => {
    expect(formatExpr((mediaDasNotas.body[2] as AssignStmt).value, vars)).toBe('(n1 + n2) / 2');
    expect(formatExpr((mediaDasNotas.body[3] as IfStmt).cond, vars)).toBe('media >= 7');
  });

  it('formata literais, unários e variável apagada', () => {
    expect(formatExpr({ kind: 'real', value: 7 }, vars)).toBe('7.0');
    expect(formatExpr({ kind: 'text', value: 'diz "oi"' }, vars)).toBe('"diz \\"oi\\""');
    expect(formatExpr({ kind: 'bool', value: false }, vars)).toBe('falso');
    expect(formatExpr({ kind: 'unary', op: 'nao', operand: { kind: 'bool', value: true } }, vars)).toBe('nao verdadeiro');
    expect(formatExpr({ kind: 'unary', op: 'neg', operand: { kind: 'var', varId: 'v_n1' } }, vars)).toBe('-n1');
    expect(formatExpr({ kind: 'var', varId: 'sumiu' }, vars)).toBe('???');
  });
});
