import { useMemo, useState, type Dispatch } from 'react';
import { newId, type DataType, type Program, type StatementKind } from '../core/ast';
import {
  addVariable,
  deleteStatement,
  deleteVariable,
  findStatement,
  insertStatement,
  moveStatement,
  replaceStatement,
  updateVariable,
  variableUsage,
  type InsertAt,
} from '../core/edit';
import { validateProgram } from '../core/validate';
import { FlowChart } from '../flow/FlowChart';
import { layoutProgram } from '../flow/layout';
import { BlockEditor } from './BlockEditor';
import { BlockPicker } from './BlockPicker';
import type { HistoryAction, HistoryState } from './history';
import { VariableSheet } from './VariableSheet';
import './editor.css';

type Panel =
  | { kind: 'none' }
  | { kind: 'picker'; at: InsertAt }
  | { kind: 'new-block'; at: InsertAt; stmtKind: StatementKind; key: string }
  | { kind: 'edit-block'; id: string }
  | { kind: 'variable'; varId: string | null };

interface Props {
  history: HistoryState;
  dispatch: Dispatch<HistoryAction>;
}

/** Tela "Montar": fluxograma editável + variáveis. */
export function EditorScreen({ history, dispatch }: Props) {
  const program = history.present;
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const apply = (update: (p: Program) => Program) => dispatch({ type: 'apply', update });
  const close = () => setPanel({ kind: 'none' });

  const layout = useMemo(() => layoutProgram(program), [program]);
  const issues = useMemo(() => validateProgram(program), [program]);
  const errorIds = useMemo(() => new Set(issues.flatMap((i) => (i.blockId ? [i.blockId] : []))), [issues]);
  const badVars = useMemo(() => new Set(issues.flatMap((i) => (i.varId ? [i.varId] : []))), [issues]);

  const createVariable = (name: string, type: DataType): string => {
    const v = { id: newId(), name, type };
    apply((p) => addVariable(p, v));
    return v.id;
  };

  const openFirstIssue = () => {
    const first = issues[0];
    if (first?.blockId) setPanel({ kind: 'edit-block', id: first.blockId });
    else if (first?.varId) setPanel({ kind: 'variable', varId: first.varId });
  };

  const editing = panel.kind === 'edit-block' ? findStatement(program.body, panel.id) : null;
  const selectedId = panel.kind === 'edit-block' ? panel.id : null;
  const editingVar = panel.kind === 'variable' && panel.varId ? program.variables.find((v) => v.id === panel.varId) ?? null : null;

  return (
    <div className="editor">
      <header className="topbar">
        <div className="topbar__title">
          <h1>{program.name}</h1>
          <span>Montar o fluxograma</span>
        </div>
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
              aria-label={`Variável ${v.name}, tipo ${v.type}. Toque para editar.`}
              onClick={() => setPanel({ kind: 'variable', varId: v.id })}
            >
              <code>{v.name}</code>
              <span className="chip__type">{v.type}</span>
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
          onSelectBlock={(id) => setPanel({ kind: 'edit-block', id })}
          onInsert={(at) => setPanel({ kind: 'picker', at })}
        />
        {issues.length > 0 && (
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
          onCreateVariable={createVariable}
          onClose={close}
        />
      )}

      {panel.kind === 'variable' && (
        <VariableSheet
          key={panel.varId ?? 'nova'}
          variables={program.variables}
          editing={editingVar}
          usage={editingVar ? variableUsage(program, editingVar.id) : 0}
          onSave={(name, type) => {
            if (editingVar) apply((p) => updateVariable(p, editingVar.id, { name, type }));
            else createVariable(name, type);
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
