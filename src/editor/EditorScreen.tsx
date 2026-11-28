import { useMemo, useState, type Dispatch } from 'react';
import { newId, type DataType, type Expr, type Program, type StatementKind, type Variable } from '../core/ast';
import {
  addVariable,
  deleteStatement,
  deleteVariable,
  findStatement,
  insertStatement,
  isInside,
  moveStatement,
  moveStatementTo,
  replaceStatement,
  updateVariable,
  variableUsage,
  type InsertAt,
} from '../core/edit';
import { validateProgram } from '../core/validate';
import { blockLabel } from '../core/format';
import { varLookup } from '../core/typecheck';
import { FlowChart } from '../flow/FlowChart';
import { layoutProgram } from '../flow/layout';
import { BlockEditor } from './BlockEditor';
import { BlockPicker } from './BlockPicker';
import type { HistoryAction, HistoryState } from './history';
import { VariableSheet } from './VariableSheet';
import { ProgramsButton } from '../programs/ProgramsButton';
import { RenameSheet } from '../programs/RenameSheet';
import './editor.css';

type Panel =
  | { kind: 'none' }
  | { kind: 'picker'; at: InsertAt }
  | { kind: 'new-block'; at: InsertAt; stmtKind: StatementKind; key: string }
  | { kind: 'edit-block'; id: string }
  | { kind: 'variable'; varId: string | null }
  | { kind: 'rename' }
  /** Escolhendo o "+" para onde o bloco vai. */
  | { kind: 'moving'; id: string };

export type SaveState = 'saved' | 'saving' | 'memory';

const SAVE_TEXT: Record<SaveState, string> = {
  saved: 'Salvo no celular',
  saving: 'Salvando…',
  memory: 'Não está salvando',
};

interface Props {
  history: HistoryState;
  dispatch: Dispatch<HistoryAction>;
  saveState: SaveState;
  /** Programa novo: já abre pedindo o nome. */
  askName?: boolean;
  onOpenList(): void;
  onShare(): void;
}

/** Tela "Montar": fluxograma editável + variáveis. */
export function EditorScreen({ history, dispatch, saveState, askName = false, onOpenList, onShare }: Props) {
  const program = history.present;
  const [panel, setPanel] = useState<Panel>(() => (askName ? { kind: 'rename' } : { kind: 'none' }));
  const apply = (update: (p: Program) => Program) => dispatch({ type: 'apply', update });
  const close = () => setPanel({ kind: 'none' });

  const layout = useMemo(() => layoutProgram(program), [program]);
  const issues = useMemo(() => validateProgram(program), [program]);
  const errorIds = useMemo(() => new Set(issues.flatMap((i) => (i.blockId ? [i.blockId] : []))), [issues]);
  const badVars = useMemo(() => new Set(issues.flatMap((i) => (i.varId ? [i.varId] : []))), [issues]);

  const createVariable = (name: string, type: DataType, constValue?: Expr, dims?: number[]): string => {
    const v: Variable = dims ? { id: newId(), name, type, dims } : constValue ? { id: newId(), name, type, constValue } : { id: newId(), name, type };
    apply((p) => addVariable(p, v));
    return v.id;
  };

  const openFirstIssue = () => {
    const first = issues[0];
    if (first?.blockId) setPanel({ kind: 'edit-block', id: first.blockId });
    else if (first?.varId) setPanel({ kind: 'variable', varId: first.varId });
  };

  const editing = panel.kind === 'edit-block' ? findStatement(program.body, panel.id) : null;
  const selectedId = panel.kind === 'edit-block' || panel.kind === 'moving' ? panel.id : null;
  const moving = panel.kind === 'moving' ? findStatement(program.body, panel.id) : null;
  const editingVar = panel.kind === 'variable' && panel.varId ? program.variables.find((v) => v.id === panel.varId) ?? null : null;

  return (
    <div className="editor">
      <header className="topbar">
        <ProgramsButton onClick={onOpenList} />
        <h1 className="sr-only">{program.name}</h1>
        <button type="button" className="topbar__title topbar__title-btn" aria-label={`Nome do programa: ${program.name}. Toque para renomear.`} onClick={() => setPanel({ kind: 'rename' })}>
          <span className="topbar__name">
            <span>{program.name}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
              <path d="M4 20h4L19 9l-4-4L4 16v4z" />
            </svg>
          </span>
          <span className={`save-state save-state--${saveState}`}>{SAVE_TEXT[saveState]}</span>
        </button>
        <button type="button" className="icon-btn" aria-label="Compartilhar o programa" onClick={onShare}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <circle cx="18" cy="5" r="2.5" />
            <circle cx="6" cy="12" r="2.5" />
            <circle cx="18" cy="19" r="2.5" />
            <path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />
          </svg>
        </button>
        <button type="button" className="icon-btn" aria-label="Desfazer" disabled={history.past.length === 0} onClick={() => dispatch({ type: 'undo' })}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10.5a5.5 5.5 0 010 11H11" />
          </svg>
        </button>
        <button type="button" className="icon-btn" aria-label="Refazer" disabled={history.future.length === 0} onClick={() => dispatch({ type: 'redo' })}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M15 14l5-5-5-5" />
            <path d="M20 9H9.5a5.5 5.5 0 000 11H13" />
          </svg>
        </button>
      </header>

      <section className="vars-strip" aria-label="Variáveis">
        <span className="vars-strip__label">VARIÁVEIS</span>
        <div className="chips chips--scroll">
          {program.variables.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`chip chip--var${badVars.has(v.id) ? ' has-error' : ''}`}
              aria-label={`${v.constValue ? 'Constante' : 'Variável'} ${v.name}, tipo ${v.type}. Toque para editar.`}
              onClick={() => setPanel({ kind: 'variable', varId: v.id })}
            >
              <code>{v.name}</code>
              <span className="chip__type">{v.constValue ? `const ${v.type}` : `${v.type}${(v.dims ?? []).map((d) => `[${d}]`).join('')}`}</span>
            </button>
          ))}
          <button type="button" className="chip chip--new" onClick={() => setPanel({ kind: 'variable', varId: null })}>
            <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true" className="stroke-icon">
              <path d="M6 1.5v9M1.5 6h9" />
            </svg>
            Nova
          </button>
        </div>
      </section>

      <div className="editor__flow">
        <FlowChart
          layout={layout}
          selectedId={selectedId}
          errorIds={errorIds}
          onSelectBlock={moving ? undefined : (id) => setPanel({ kind: 'edit-block', id })}
          onInsert={(at) => {
            if (!moving) {
              setPanel({ kind: 'picker', at });
              return;
            }
            const id = moving.stmt.id;
            apply((p) => moveStatementTo(p, id, at));
            close();
          }}
          moving={moving !== null}
          insertFilter={
            moving
              ? (at) => {
                  // Só os "+" que mudam algo: fora do próprio bloco e não colados nele.
                  if (isInside(program, moving.stmt.id, at)) return false;
                  const same = at.parentId === moving.ref.parentId && at.branch === moving.ref.branch;
                  return !(same && (at.index === moving.index || at.index === moving.index + 1));
                }
              : undefined
          }
        />
        {moving && (
          <div className="move-banner" role="status">
            <p>
              Toque no <b>+</b> para onde vai o bloco “{blockLabel(moving.stmt, varLookup(program.variables), 28)}”.
            </p>
            <button type="button" className="btn btn--small" onClick={close}>
              Cancelar
            </button>
          </div>
        )}
        {issues.length > 0 && !moving && (
          <button type="button" className="issues-pill" onClick={openFirstIssue}>
            <span aria-hidden="true" className="issues-pill__icon">!</span>
            {issues.length === 1 ? '1 problema' : `${issues.length} problemas`}
          </button>
        )}
      </div>

      {panel.kind === 'picker' && (
        <BlockPicker onClose={close} onPick={(stmtKind) => setPanel({ kind: 'new-block', at: panel.at, stmtKind, key: newId() })} />
      )}

      {panel.kind === 'new-block' && (
        <BlockEditor
          key={panel.key}
          program={program}
          mode={{ kind: 'new', stmtKind: panel.stmtKind }}
          canMoveUp={false}
          canMoveDown={false}
          onSave={(stmt) => {
            apply((p) => insertStatement(p, panel.at, stmt));
            close();
          }}
          onDelete={close}
          onMove={() => {}}
          onCreateVariable={createVariable}
          onClose={close}
        />
      )}

      {panel.kind === 'edit-block' && editing && (
        <BlockEditor
          key={panel.id}
          program={program}
          mode={{ kind: 'edit', stmt: editing.stmt }}
          canMoveUp={editing.index > 0}
          canMoveDown={editing.index < editing.listLength - 1}
          onSave={(stmt) => {
            apply((p) => replaceStatement(p, stmt));
            close();
          }}
          onDelete={() => {
            apply((p) => deleteStatement(p, panel.id));
            close();
          }}
          onMove={(delta) => apply((p) => moveStatement(p, panel.id, delta))}
          onStartMove={(stmt) => {
            if (stmt) apply((p) => replaceStatement(p, stmt));
            setPanel({ kind: 'moving', id: panel.id });
          }}
          onCreateVariable={createVariable}
          onClose={close}
        />
      )}

      {panel.kind === 'rename' && (
        <RenameSheet
          initial={program.name}
          onClose={close}
          onSave={(name) => {
            if (name !== program.name) apply((p) => ({ ...p, name }));
            close();
          }}
        />
      )}

      {panel.kind === 'variable' && (
        <VariableSheet
          key={panel.varId ?? 'nova'}
          variables={program.variables}
          editing={editingVar}
          usage={editingVar ? variableUsage(program, editingVar.id) : 0}
          onSave={(name, type, constValue, dims) => {
            if (editingVar) apply((p) => updateVariable(p, editingVar.id, { name, type, constValue, dims }));
            else createVariable(name, type, constValue, dims);
            close();
          }}
          onDelete={() => {
            if (editingVar) apply((p) => deleteVariable(p, editingVar.id));
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
