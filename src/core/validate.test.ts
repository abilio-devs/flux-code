import { describe, expect, it } from 'vitest';
import { validateProgram } from './validate';
import { EXAMPLES, mediaDasNotas } from './examples';
import type { Program, Statement, Variable } from './ast';

function program(variables: Variable[], body: Statement[]): Program {
  return { version: 1, name: 'teste', variables, body };
}

describe('validateProgram', () => {
  it('o exemplo Média das notas não tem problemas', () => {
    expect(validateProgram(mediaDasNotas)).toEqual([]);
  });

  it.each(EXAMPLES.map((e) => e.program))('o exemplo $name não tem problemas', (p) => {
    expect(validateProgram(p)).toEqual([]);
  });

  it('aponta a variável com nome reservado', () => {
    const issues = validateProgram(program([{ id: 'x', name: 'int', type: 'inteiro' }], []));
    expect(issues).toEqual([{ varId: 'x', message: expect.stringContaining('reservada') }]);
  });

  it('aponta o bloco que guarda real numa variável inteira', () => {
    const issues = validateProgram(
      program(
        [{ id: 'x', name: 'x', type: 'inteiro' }],
        [{ kind: 'assign', id: 'b1', varId: 'x', value: { kind: 'real', value: 2.5 } }],
      ),
    );
    expect(issues).toEqual([{ blockId: 'b1', message: expect.stringContaining('casas decimais') }]);
  });

  it('exige condição verdadeiro/falso no Se, inclusive dentro de outros blocos', () => {
    const inner: Statement = { kind: 'if', id: 'dentro', cond: { kind: 'int', value: 1 }, then: [], else: [] };
    const issues = validateProgram(
      program([], [{ kind: 'while', id: 'fora', cond: { kind: 'bool', value: true }, body: [inner] }]),
    );
    expect(issues).toEqual([{ blockId: 'dentro', message: expect.stringContaining('verdadeiro ou falso') }]);
  });

  it('valida o Para: contador inteiro, limites inteiros e passo diferente de zero', () => {
    const issues = validateProgram(
      program(
        [{ id: 'k', name: 'k', type: 'real' }],
        [{ kind: 'for', id: 'p', varId: 'k', from: { kind: 'int', value: 1 }, to: { kind: 'real', value: 10 }, step: 0, body: [] }],
      ),
    );
    expect(issues.map((i) => i.message)).toEqual([
      expect.stringContaining('precisa ser inteiro'),
      'O fim do Para precisa ser um número inteiro.',
      expect.stringContaining('passo'),
    ]);
  });

  it('avisa blocos que usam variável apagada', () => {
    const issues = validateProgram(program([], [{ kind: 'read', id: 'l', varId: 'sumiu' }]));
    expect(issues).toEqual([{ blockId: 'l', message: expect.stringContaining('apagada') }]);
  });

  it('avisa Escreva vazio', () => {
    const issues = validateProgram(program([], [{ kind: 'write', id: 'w', parts: [] }]));
    expect(issues[0]?.message).toContain('vazio');
  });
});

describe('Fase 7: Pare, Escolha e constantes', () => {
  const brk = (id: string): Statement => ({ kind: 'break', id });

  it('Pare fora de repetição é recusado; dentro de Enquanto vale', () => {
    expect(validateProgram(program([], [brk('p')]))).toEqual([{ blockId: 'p', message: expect.stringContaining('só funciona dentro de uma repetição') }]);
    const ok = program([], [{ kind: 'while', id: 'w', cond: { kind: 'bool', value: true }, body: [brk('p')] }]);
    expect(validateProgram(ok)).toEqual([]);
  });

  it('Pare direto num caso do Escolha é recusado (cada caso já termina sozinho)', () => {
    const p = program([{ id: 'x', name: 'x', type: 'inteiro' }], [
      { kind: 'while', id: 'w', cond: { kind: 'bool', value: true }, body: [
        { kind: 'switch', id: 's', varId: 'x', cases: [{ values: [{ kind: 'int', value: 1 }], body: [brk('p')] }], default: [] },
      ] },
    ]);
    expect(validateProgram(p)).toEqual([{ blockId: 'p', message: expect.stringContaining('já termina sozinho') }]);
  });

  it('Escolha: valor repetido e tipo errado', () => {
    const p = program([{ id: 'x', name: 'x', type: 'inteiro' }], [
      { kind: 'switch', id: 's', varId: 'x', cases: [{ values: [{ kind: 'int', value: 1 }] , body: [] }, { values: [{ kind: 'int', value: 1 }, { kind: 'char', value: 'a' }], body: [] }], default: [] },
    ]);
    const msgs = validateProgram(p).map((i) => i.message);
    expect(msgs).toEqual([expect.stringContaining('mais de um caso'), expect.stringContaining('números inteiros')]);
  });

  it('constante não pode receber valor nem usar variáveis', () => {
    const vars: Variable[] = [
      { id: 'k', name: 'K', type: 'inteiro', constValue: { kind: 'int', value: 3 } },
      { id: 'y', name: 'y', type: 'inteiro' },
      { id: 'z', name: 'Z', type: 'inteiro', constValue: { kind: 'var', varId: 'y' } },
    ];
    const issues = validateProgram(program(vars, [{ kind: 'assign', id: 'a', varId: 'k', value: { kind: 'int', value: 1 } }]));
    expect(issues).toEqual([
      { varId: 'z', message: expect.stringContaining('não pode usar variáveis') },
      { blockId: 'a', message: expect.stringContaining('é uma constante') },
    ]);
  });
});
