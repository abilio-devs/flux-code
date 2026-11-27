import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, historyReducer, initHistory } from './history';
import type { Program } from '../core/ast';

const named = (name: string): Program => ({ version: 1, name, variables: [], body: [] });
const rename = (name: string) => ({ type: 'apply' as const, update: (p: Program) => ({ ...p, name }) });

describe('historyReducer', () => {
  it('desfaz e refaz', () => {
    let s = initHistory(named('a'));
    s = historyReducer(s, rename('b'));
    s = historyReducer(s, rename('c'));
    s = historyReducer(s, { type: 'undo' });
    expect(s.present.name).toBe('b');
    s = historyReducer(s, { type: 'undo' });
    expect(s.present.name).toBe('a');
    s = historyReducer(s, { type: 'redo' });
    expect(s.present.name).toBe('b');
  });

  it('uma edição nova apaga o que dava para refazer', () => {
    let s = historyReducer(initHistory(named('a')), rename('b'));
    s = historyReducer(s, { type: 'undo' });
    s = historyReducer(s, rename('z'));
    expect(s.future).toEqual([]);
  });

  it('ignora edição que não muda nada e desfazer sem histórico', () => {
    const s = initHistory(named('a'));
    expect(historyReducer(s, { type: 'apply', update: (p) => p })).toBe(s);
    expect(historyReducer(s, { type: 'undo' })).toBe(s);
    expect(historyReducer(s, { type: 'redo' })).toBe(s);
  });

  it(`guarda no máximo ${HISTORY_LIMIT} passos`, () => {
    let s = initHistory(named('0'));
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) s = historyReducer(s, rename(String(i)));
    expect(s.past).toHaveLength(HISTORY_LIMIT);
  });
});
