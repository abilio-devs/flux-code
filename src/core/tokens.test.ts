import { describe, expect, it } from 'vitest';
import { exprToTokens, parseTokens, type Token } from './tokens';
import { mediaDasNotas } from './examples';
import type { AssignStmt, BinaryOp, Expr } from './ast';

const v = (varId: string): Token => ({ kind: 'var', varId });
const n = (text: string): Token => ({ kind: 'number', text });
const op = (o: BinaryOp | 'nao'): Token => ({ kind: 'op', op: o });
const L: Token = { kind: 'lparen' };
const R: Token = { kind: 'rparen' };

function parsed(tokens: Token[]): Expr {
  const r = parseTokens(tokens);
  if (!r.ok) throw new Error(r.message);
  return r.expr;
}

function errorOf(tokens: Token[]): string {
  const r = parseTokens(tokens);
  if (r.ok) throw new Error('era para dar erro');
  return r.message;
}

const mediaExpr = (mediaDasNotas.body[2] as AssignStmt).value;

describe('parseTokens', () => {
  it('monta a expressão da média igual à do exemplo', () => {
    expect(parsed([L, v('v_n1'), op('+'), v('v_n2'), R, op('/'), n('2')])).toEqual(mediaExpr);
  });

  it('respeita a precedência: * antes de +', () => {
    expect(parsed([v('a'), op('+'), v('b'), op('*'), v('c')])).toEqual({
      kind: 'binary',
      op: '+',
      left: { kind: 'var', varId: 'a' },
      right: { kind: 'binary', op: '*', left: { kind: 'var', varId: 'b' }, right: { kind: 'var', varId: 'c' } },
    });
  });

  it('respeita a precedência: comparação antes de e, e antes de ou', () => {
    const e = parsed([v('a'), op('>'), n('1'), op('ou'), v('b'), op('<'), n('2'), op('e'), v('c'), op('=='), n('3')]);
    expect(e).toMatchObject({ kind: 'binary', op: 'ou', right: { kind: 'binary', op: 'e' } });
  });

  it('é associativo à esquerda: 10 - 3 - 2 = (10 - 3) - 2', () => {
    expect(parsed([n('10'), op('-'), n('3'), op('-'), n('2')])).toMatchObject({
      op: '-',
      left: { kind: 'binary', op: '-' },
      right: { kind: 'int', value: 2 },
    });
  });

  it('entende menos unário e nao', () => {
    expect(parsed([op('-'), v('a')])).toEqual({ kind: 'unary', op: 'neg', operand: { kind: 'var', varId: 'a' } });
    expect(parsed([v('a'), op('*'), op('-'), v('b')])).toMatchObject({ op: '*', right: { kind: 'unary', op: 'neg' } });
    expect(parsed([op('nao'), L, v('a'), op('>'), n('1'), R])).toMatchObject({ kind: 'unary', op: 'nao' });
  });

  it('número com ponto é real, sem ponto é inteiro', () => {
    expect(parsed([n('7')])).toEqual({ kind: 'int', value: 7 });
    expect(parsed([n('7.5')])).toEqual({ kind: 'real', value: 7.5 });
  });

  it('dá mensagens de erro para o aluno', () => {
    expect(parseTokens([])).toMatchObject({ ok: false, empty: true });
    expect(errorOf([L, v('a'), op('+'), v('b')])).toBe('Falta fechar um parêntese.');
    expect(errorOf([v('a'), op('+')])).toBe('Falta um valor depois do “+”.');
    expect(errorOf([v('a'), v('b')])).toBe('Falta um operador entre dois valores.');
    expect(errorOf([v('a'), R])).toBe('Tem um “)” sem o “(” correspondente.');
    expect(errorOf([L, R])).toBe('Tem um parêntese vazio.');
    expect(errorOf([op('*'), v('a')])).toContain('Não dá para começar com “*”');
    expect(errorOf([v('a'), op('+'), op('*'), v('b')])).toContain('Dois operadores seguidos');
    expect(errorOf([n('7.')])).toBe('O número “7.” está incompleto.');
    expect(errorOf([v('a'), op('nao'), v('b')])).toContain('O “nao” vai antes de uma condição');
  });
});

describe('exprToTokens', () => {
  it('ida e volta devolve a mesma expressão', () => {
    expect(parsed(exprToTokens(mediaExpr))).toEqual(mediaExpr);
  });

  it('mantém o ponto em real inteiro (7.0 continua real)', () => {
    expect(exprToTokens({ kind: 'real', value: 7 })).toEqual([{ kind: 'number', text: '7.0' }]);
    expect(parsed(exprToTokens({ kind: 'real', value: 7 }))).toEqual({ kind: 'real', value: 7 });
  });
});

describe('fichas de vetor', () => {
  it('notas [ i + 1 ] vira uma posição e volta igual', () => {
    const tokens: Token[] = [{ kind: 'var', varId: 'n' }, { kind: 'lbracket' }, { kind: 'var', varId: 'i' }, { kind: 'op', op: '+' }, { kind: 'number', text: '1' }, { kind: 'rbracket' }];
    const r = parseTokens(tokens);
    expect(r).toEqual({
      ok: true,
      expr: { kind: 'index', varId: 'n', indices: [{ kind: 'binary', op: '+', left: { kind: 'var', varId: 'i' }, right: { kind: 'int', value: 1 } }] },
    });
    expect(r.ok && exprToTokens(r.expr)).toEqual(tokens);
  });

  it('colchete aberto ou vazio dá mensagem para o aluno', () => {
    expect(parseTokens([{ kind: 'var', varId: 'n' }, { kind: 'lbracket' }, { kind: 'number', text: '0' }])).toMatchObject({ ok: false, message: expect.stringContaining('Falta fechar o colchete') });
    expect(parseTokens([{ kind: 'var', varId: 'n' }, { kind: 'lbracket' }, { kind: 'rbracket' }])).toMatchObject({ ok: false, message: expect.stringContaining('vazios') });
  });
});
