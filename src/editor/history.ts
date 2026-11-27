/**
 * Histórico de desfazer/refazer do programa.
 * As funções de `update` precisam ser puras: o React (StrictMode) pode chamá-las
 * duas vezes. Crie ids e objetos novos ANTES de despachar a ação.
 */
import type { Program } from '../core/ast';

export const HISTORY_LIMIT = 100;

export interface HistoryState {
  past: Program[];
  present: Program;
  future: Program[];
}

export type HistoryAction =
  | { type: 'apply'; update: (program: Program) => Program }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; program: Program };

export function initHistory(program: Program): HistoryState {
  return { past: [], present: program, future: [] };
}

export function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  switch (action.type) {
    case 'apply': {
      const next = action.update(state.present);
      if (next === state.present) return state;
      return { past: [...state.past, state.present].slice(-HISTORY_LIMIT), present: next, future: [] };
    }
    case 'undo': {
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      return { past: state.past.slice(0, -1), present: prev, future: [state.present, ...state.future] };
    }
    case 'redo': {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return { past: [...state.past, state.present], present: next, future: rest };
    }
    case 'reset':
      return initHistory(action.program);
  }
}
