import { describe, expect, it } from 'vitest';
import { draftFromStatement, draftToStatement, emptyDraft } from './blocks';
import { mediaDasNotas } from '../core/examples';
import type { IfStmt, Statement } from '../core/ast';

describe('rascunho de bloco', () => {
  it('ida e volta mantém todos os blocos do exemplo', () => {
    for (const stmt of mediaDasNotas.body) {
      const r = draftToStatement(draftFromStatement(stmt), stmt.id, stmt);
      expect(r).toEqual({ ok: true, stmt });
    }
  });

  it('editar um Se mantém os blocos dos caminhos Sim e Não', () => {
    const se = mediaDasNotas.body[3] as IfStmt;
    const d = { ...draftFromStatement(se), cond: { kind: 'bool' as const, value: true } };
    const r = draftToStatement(d, se.id, se);
    expect(r.ok && r.stmt.kind === 'if' && r.stmt.then).toEqual(se.then);
  });

  it('bloco novo incompleto diz o que falta', () => {
    expect(draftToStatement(emptyDraft('read', []), 'x')).toMatchObject({ ok: false, missing: expect.stringContaining('variável') });
    expect(draftToStatement(emptyDraft('write', []), 'x')).toMatchObject({ ok: false });
    expect(draftToStatement(emptyDraft('if', []), 'x')).toMatchObject({ ok: false, missing: expect.stringContaining('condição') });
  });

  it('Para novo já vem de 1 até 10 com a primeira variável inteira', () => {
    const d = emptyDraft('for', [
      { id: 'r', name: 'r', type: 'real' },
      { id: 'i', name: 'i', type: 'inteiro' },
    ]);
    const r = draftToStatement(d, 'p');
    expect(r).toEqual({
      ok: true,
      stmt: { kind: 'for', id: 'p', varId: 'i', from: { kind: 'int', value: 1 }, to: { kind: 'int', value: 10 }, step: 1, body: [] },
    });
  });

  it('Escreva pula linha por padrão e guarda o "mesma linha" só quando pedido', () => {
    const parts = [{ kind: 'text' as const, value: 'a' }];
    const d = { ...emptyDraft('write', []), parts };
    expect(draftToStatement(d, 'w')).toEqual({ ok: true, stmt: { kind: 'write', id: 'w', parts } });
    const same = draftToStatement({ ...d, newline: false }, 'w');
    expect(same).toEqual({ ok: true, stmt: { kind: 'write', id: 'w', parts, sameLine: true } });
    expect(same.ok && draftFromStatement(same.stmt).newline).toBe(false);
  });

  it('pergunta vazia do Leia não é guardada', () => {
    const d = { ...emptyDraft('read', []), varId: 'v', prompt: '   ' };
    expect(draftToStatement(d, 'l')).toEqual({ ok: true, stmt: { kind: 'read', id: 'l', varId: 'v' } satisfies Statement });
  });
});
