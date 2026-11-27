import type { Program } from './ast';

/**
 * "Média das notas": o mesmo programa do protótipo.
 * Ids fixos para que testes e exemplos sejam determinísticos.
 */
export const mediaDasNotas: Program = {
  version: 1,
  name: 'Média das notas',
  variables: [
    { id: 'v_n1', name: 'n1', type: 'real' },
    { id: 'v_n2', name: 'n2', type: 'real' },
    { id: 'v_media', name: 'media', type: 'real' },
  ],
  body: [
    { kind: 'read', id: 'b_leia1', varId: 'v_n1', prompt: 'Primeira nota: ' },
    { kind: 'read', id: 'b_leia2', varId: 'v_n2', prompt: 'Segunda nota: ' },
    {
      kind: 'assign',
      id: 'b_media',
      varId: 'v_media',
      value: {
        kind: 'binary',
        op: '/',
        left: {
          kind: 'group',
          inner: { kind: 'binary', op: '+', left: { kind: 'var', varId: 'v_n1' }, right: { kind: 'var', varId: 'v_n2' } },
        },
        right: { kind: 'int', value: 2 },
      },
    },
    {
      kind: 'if',
      id: 'b_se',
      cond: { kind: 'binary', op: '>=', left: { kind: 'var', varId: 'v_media' }, right: { kind: 'int', value: 7 } },
      then: [{ kind: 'write', id: 'b_aprovado', parts: [{ kind: 'text', value: 'Aprovado' }] }],
      else: [{ kind: 'write', id: 'b_reprovado', parts: [{ kind: 'text', value: 'Reprovado' }] }],
    },
  ],
};
