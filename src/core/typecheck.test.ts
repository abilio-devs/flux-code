import { describe, expect, it } from 'vitest';
import { assignMessage, canAssign, inferType, varLookup } from './typecheck';
import type { BinaryOp, Expr, Variable } from './ast';

const vars = varLookup([
  { id: 'i', name: 'i', type: 'inteiro' },
  { id: 'r', name: 'r', type: 'real' },
  { id: 's', name: 's', type: 'cadeia' },
  { id: 'c', name: 'c', type: 'caracter' },
  { id: 'b', name: 'b', type: 'logico' },
] satisfies Variable[]);

const V = (varId: string): Expr => ({ kind: 'var', varId });
const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: 'binary', op, left, right });
const typeOf = (e: Expr) => inferType(e, vars);

describe('inferType', () => {
  it('inteiro / inteiro dá inteiro (regra do Portugol Studio e do C++)', () => {
    expect(typeOf(bin('/', V('i'), { kind: 'int', value: 2 }))).toEqual({ ok: true, type: 'inteiro' });
  });

  it('qualquer real na conta dá real', () => {
    expect(typeOf(bin('/', V('i'), V('r')))).toEqual({ ok: true, type: 'real' });
    expect(typeOf(bin('+', V('r'), { kind: 'int', value: 1 }))).toEqual({ ok: true, type: 'real' });
  });

  it('% só com inteiros', () => {
    expect(typeOf(bin('%', V('i'), { kind: 'int', value: 2 }))).toEqual({ ok: true, type: 'inteiro' });
    expect(typeOf(bin('%', V('r'), { kind: 'int', value: 2 }))).toMatchObject({ ok: false, message: expect.stringContaining('resto') });
  });

  it('cadeia + qualquer coisa junta textos', () => {
    expect(typeOf(bin('+', V('s'), V('r')))).toEqual({ ok: true, type: 'cadeia' });
    expect(typeOf(bin('+', V('c'), V('c'))).ok).toBe(false);
    expect(typeOf(bin('*', V('s'), V('i'))).ok).toBe(false);
  });

  it('comparações dão logico', () => {
    expect(typeOf(bin('>=', V('r'), { kind: 'int', value: 7 }))).toEqual({ ok: true, type: 'logico' });
    expect(typeOf(bin('==', V('s'), { kind: 'text', value: 'oi' }))).toEqual({ ok: true, type: 'logico' });
    expect(typeOf(bin('==', V('s'), V('i'))).ok).toBe(false);
    expect(typeOf(bin('<', V('s'), V('s'))).ok).toBe(false);
  });

  it('e / ou / nao só com logico', () => {
    expect(typeOf(bin('e', V('b'), bin('>', V('i'), { kind: 'int', value: 0 })))).toEqual({ ok: true, type: 'logico' });
    expect(typeOf(bin('ou', V('i'), V('b'))).ok).toBe(false);
    expect(typeOf({ kind: 'unary', op: 'nao', operand: V('i') }).ok).toBe(false);
  });

  it('menos unário só com números', () => {
    expect(typeOf({ kind: 'unary', op: 'neg', operand: V('r') })).toEqual({ ok: true, type: 'real' });
    expect(typeOf({ kind: 'unary', op: 'neg', operand: V('s') }).ok).toBe(false);
  });

  it('avisa quando a variável foi apagada', () => {
    expect(typeOf(V('sumiu'))).toMatchObject({ ok: false, message: expect.stringContaining('apagada') });
  });
});

describe('canAssign', () => {
  it('aceita mesmo tipo, inteiro → real e caracter → cadeia', () => {
    expect(canAssign('real', 'real')).toBe(true);
    expect(canAssign('real', 'inteiro')).toBe(true);
    expect(canAssign('cadeia', 'caracter')).toBe(true);
  });

  it('recusa real → inteiro com explicação', () => {
    expect(canAssign('inteiro', 'real')).toBe(false);
    expect(assignMessage('x', 'inteiro', 'real')).toContain('casas decimais');
  });
});
