import { describe, expect, it } from 'vitest';
import {
  addVariable,
  breakAllowedAt,
  countInside,
  deleteStatement,
  deleteVariable,
  findStatement,
  insertStatement,
  moveStatement,
  moveStatementTo,
  replaceStatement,
  updateVariable,
  variableUsage,
} from './edit';
import { mediaDasNotas } from './examples';
import type { IfStmt, Program, Statement, WhileStmt } from './ast';

const write = (id: string): Statement => ({ kind: 'write', id, parts: [{ kind: 'text', value: id }] });
const ids = (list: Statement[]) => list.map((s) => s.id);

function nested(): Program {
  const loop: WhileStmt = { kind: 'while', id: 'w', cond: { kind: 'bool', value: true }, body: [write('a'), write('b')] };
  const cond: IfStmt = { kind: 'if', id: 'se', cond: { kind: 'bool', value: true }, then: [loop], else: [] };
  return { version: 1, name: 't', variables: [], body: [write('x'), cond] };
}

describe('insertStatement', () => {
  it('insere na lista principal na posição pedida', () => {
    const p = insertStatement(mediaDasNotas, { parentId: null, branch: 'body', index: 1 }, write('novo'));
    expect(ids(p.body)).toEqual(['b_leia1', 'novo', 'b_leia2', 'b_media', 'b_se']);
  });

  it('insere dentro do caminho Não de um Se', () => {
    const p = insertStatement(mediaDasNotas, { parentId: 'b_se', branch: 'else', index: 0 }, write('novo'));
    expect(ids((p.body[3] as IfStmt).else)).toEqual(['novo', 'b_reprovado']);
  });

  it('insere em laço dentro de Se (aninhado)', () => {
    const p = insertStatement(nested(), { parentId: 'w', branch: 'body', index: 2 }, write('c'));
    expect(ids((findStatement(p.body, 'w')!.stmt as WhileStmt).body)).toEqual(['a', 'b', 'c']);
  });

  it('não altera o programa original (imutável)', () => {
    const original = nested();
    const before = JSON.stringify(original);
    insertStatement(original, { parentId: 'w', branch: 'body', index: 0 }, write('c'));
    expect(JSON.stringify(original)).toBe(before);
  });

  it('recusa lista que não existe', () => {
    expect(() => insertStatement(mediaDasNotas, { parentId: 'b_leia1', branch: 'body', index: 0 }, write('z'))).toThrow();
  });
});

describe('findStatement', () => {
  it('acha blocos aninhados e informa onde estão', () => {
    expect(findStatement(nested().body, 'b')).toMatchObject({ ref: { parentId: 'w', branch: 'body' }, index: 1, listLength: 2 });
    expect(findStatement(nested().body, 'nada')).toBeNull();
  });
});

describe('replace, delete e move', () => {
  it('substitui um bloco aninhado', () => {
    const p = replaceStatement(nested(), { kind: 'write', id: 'a', parts: [{ kind: 'int', value: 1 }] });
    expect(findStatement(p.body, 'a')!.stmt).toMatchObject({ parts: [{ kind: 'int', value: 1 }] });
  });

  it('apaga o bloco com tudo o que está dentro', () => {
    const p = deleteStatement(nested(), 'se');
    expect(ids(p.body)).toEqual(['x']);
    expect(findStatement(p.body, 'a')).toBeNull();
  });

  it('sobe e desce dentro da mesma lista, sem passar dos limites', () => {
    const down = moveStatement(nested(), 'a', 1);
    expect(ids((findStatement(down.body, 'w')!.stmt as WhileStmt).body)).toEqual(['b', 'a']);
    const p = nested();
    expect(moveStatement(p, 'a', -1)).toBe(p);
    expect(moveStatement(p, 'b', 1)).toBe(p);
  });

  it('conta os blocos de dentro', () => {
    expect(countInside(nested().body[1]!)).toBe(3);
    expect(countInside(write('q'))).toBe(0);
  });
});

describe('variáveis', () => {
  it('adiciona, renomeia, muda tipo e apaga', () => {
    let p = addVariable(nested(), { id: 'v', name: 'idade', type: 'inteiro' });
    p = updateVariable(p, 'v', { name: 'anos', type: 'real' });
    expect(p.variables).toEqual([{ id: 'v', name: 'anos', type: 'real' }]);
    expect(deleteVariable(p, 'v').variables).toEqual([]);
  });

  it('conta em quantos blocos a variável aparece', () => {
    expect(variableUsage(mediaDasNotas, 'v_n1')).toBe(2); // Leia n1 e a média
    expect(variableUsage(mediaDasNotas, 'v_media')).toBe(2); // a média e o Se
    expect(variableUsage(mediaDasNotas, 'nenhuma')).toBe(0);
  });
});

describe('moveStatementTo (mover para qualquer lugar)', () => {
  it('tira um bloco de dentro do laço e põe na lista principal', () => {
    const p = moveStatementTo(nested(), 'a', { parentId: null, branch: 'body', index: 0 });
    expect(ids(p.body)).toEqual(['a', 'x', 'se']);
    const loop = findStatement(p.body, 'w')!.stmt as WhileStmt;
    expect(ids(loop.body)).toEqual(['b']);
  });

  it('põe um bloco da lista principal dentro do caminho Não do Se', () => {
    const p = moveStatementTo(nested(), 'x', { parentId: 'se', branch: 'else', index: 0 });
    expect(ids(p.body)).toEqual(['se']);
    expect(ids((p.body[0] as IfStmt).else)).toEqual(['x']);
  });

  it('na mesma lista, o "+" de depois conta antes de tirar o bloco', () => {
    const p = { ...mediaDasNotas };
    const moved = moveStatementTo(p, 'b_leia1', { parentId: null, branch: 'body', index: 3 });
    expect(ids(moved.body)).toEqual(['b_leia2', 'b_media', 'b_leia1', 'b_se']);
  });

  it('o "+" logo antes ou depois do próprio bloco não muda nada', () => {
    const p = nested();
    expect(moveStatementTo(p, 'x', { parentId: null, branch: 'body', index: 0 })).toBe(p);
    expect(moveStatementTo(p, 'x', { parentId: null, branch: 'body', index: 1 })).toBe(p);
  });

  it('não deixa colocar um bloco dentro dele mesmo', () => {
    const p = nested();
    expect(moveStatementTo(p, 'se', { parentId: 'se', branch: 'then', index: 0 })).toBe(p);
    expect(moveStatementTo(p, 'se', { parentId: 'w', branch: 'body', index: 1 })).toBe(p);
  });

  it('leva junto tudo o que está dentro', () => {
    const p = moveStatementTo(nested(), 'w', { parentId: null, branch: 'body', index: 0 });
    expect(ids(p.body)).toEqual(['w', 'x', 'se']);
    expect(ids((p.body[0] as WhileStmt).body)).toEqual(['a', 'b']);
    expect((p.body[2] as IfStmt).then).toEqual([]);
  });
});

describe('breakAllowedAt (seletor só oferece o Pare onde ele funciona)', () => {
  const brk = { kind: 'break' as const, id: 'p' };
  const inIf = { kind: 'if' as const, id: 'se', cond: { kind: 'bool' as const, value: true }, then: [brk], else: [] };
  const loop = { kind: 'while' as const, id: 'laco', cond: { kind: 'bool' as const, value: true }, body: [inIf] };
  const sw = { kind: 'switch' as const, id: 'esc', varId: 'x', cases: [{ values: [{ kind: 'int' as const, value: 1 }], body: [] }], default: [] };
  const prog: Program = { version: 1, name: 't', variables: [{ id: 'x', name: 'x', type: 'inteiro' }], body: [loop, sw] };

  it('fora de repetição: não', () => expect(breakAllowedAt(prog, { parentId: null, branch: 'body' })).toBe(false));
  it('no corpo da repetição: sim', () => expect(breakAllowedAt(prog, { parentId: 'laco', branch: 'body' })).toBe(true));
  it('num Se dentro da repetição: sim', () => expect(breakAllowedAt(prog, { parentId: 'se', branch: 'then' })).toBe(true));
  it('direto num caso do Escolha: não', () => expect(breakAllowedAt(prog, { parentId: 'esc', branch: 'case:0' })).toBe(false));
});
