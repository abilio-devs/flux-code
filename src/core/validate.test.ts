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
