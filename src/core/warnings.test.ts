import { describe, expect, it } from 'vitest';
import type { Expr, Program, Statement, Variable } from './ast';
import { EXAMPLES } from './examples';
import { runProgram } from './interpreter';
import { programWarnings } from './warnings';

const v = (varId: string): Expr => ({ kind: 'var', varId });
const int = (value: number): Expr => ({ kind: 'int', value });
const plus = (left: Expr, right: Expr): Expr => ({ kind: 'binary', op: '+', left, right });
const num = (id: string): Variable => ({ id, name: id, type: 'inteiro' });
const prog = (variables: Variable[], body: Statement[]): Program => ({ version: 1, name: 't', variables, body });

describe('avisos: variável usada antes de ter valor', () => {
  it('soma = soma + 1 sem começar em 0 avisa no bloco', () => {
    const p = prog([num('soma')], [{ kind: 'assign', id: 'a', varId: 'soma', value: plus(v('soma'), int(1)) }]);
    const w = programWarnings(p);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ blockId: 'a' });
    expect(w[0]!.message).toContain('“soma” ainda não tem valor');
  });

  it('com soma = 0 antes, não avisa', () => {
    const p = prog([num('soma')], [
      { kind: 'assign', id: 'a0', varId: 'soma', value: int(0) },
      { kind: 'assign', id: 'a', varId: 'soma', value: plus(v('soma'), int(1)) },
    ]);
    expect(programWarnings(p)).toEqual([]);
  });

  it('Leia dá valor; Escreva antes do Leia avisa', () => {
    const p = prog([num('x')], [
      { kind: 'write', id: 'w1', parts: [v('x')] },
      { kind: 'read', id: 'r', varId: 'x' },
      { kind: 'write', id: 'w2', parts: [v('x')] },
    ]);
    expect(programWarnings(p).map((w) => w.blockId)).toEqual(['w1']);
  });

  it('o contador do Para tem valor dentro do laço; parâmetro e constante também', () => {
    const p: Program = {
      version: 2,
      name: 't',
      variables: [num('i'), { id: 'K', name: 'K', type: 'inteiro', constValue: int(3) }],
      body: [{ kind: 'for', id: 'f', varId: 'i', from: int(0), to: v('K'), step: 1, body: [{ kind: 'write', id: 'w', parts: [v('i')] }] }],
      functions: [{ id: 'fn', name: 'f', returnType: 'inteiro', params: [num('p')], locals: [], body: [{ kind: 'return', id: 'r', value: v('p') }] }],
    };
    expect(programWarnings(p)).toEqual([]);
  });

  it('vetor passado inteiro para uma função pode ser preenchido por ela', () => {
    const p: Program = {
      version: 2,
      name: 't',
      variables: [{ id: 'vet', name: 'vet', type: 'inteiro', dims: [3] }],
      body: [
        { kind: 'call', id: 'c', fnId: 'preenche', args: [v('vet')] },
        { kind: 'write', id: 'w', parts: [{ kind: 'index', varId: 'vet', indices: [int(0)] }] },
      ],
      functions: [{ id: 'preenche', name: 'preenche', returnType: null, params: [{ id: 'q', name: 'q', type: 'inteiro', dims: [0] }], locals: [], body: [] }],
    };
    expect(programWarnings(p)).toEqual([]);
  });

  it('nenhum exemplo pronto gera aviso', () => {
    for (const e of EXAMPLES) expect(programWarnings(e.program), e.program.name).toEqual([]);
  });
});

describe('erro de variável sem valor cita o bloco', () => {
  it('"soma = soma + 1" sem começar em 0', () => {
    const p = prog([num('soma')], [{ kind: 'assign', id: 'a', varId: 'soma', value: plus(v('soma'), int(1)) }]);
    const { exec } = runProgram(p, []);
    expect(exec.error?.message).toContain('ainda não tem valor no bloco “soma = soma + 1”');
  });
});
