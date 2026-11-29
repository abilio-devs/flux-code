import { useEffect, useMemo, useState, type Dispatch } from 'react';
import { MAIN, allVariables, newId, programBodies, scopeVariables, walkStatements, type DataType, type Expr, type FunctionDef, type Program, type StatementKind, type Variable } from '../core/ast';
import {
  addVariable,
  deleteStatement,
  deleteVariable,
  addFunction,
  breakAllowedAt,
  deleteFunction,
  functionUsage,
  locate,
  ownerOf,
  updateFunction,
  insertStatement,
  canMoveTo,
  moveStatement,
  moveStatementTo,
  replaceStatement,
  updateVariable,
  variableUsage,
  type InsertAt,
} from '../core/edit';
import { validateProgram } from '../core/validate';
import { programWarnings } from '../core/warnings';
import { blockLabel } from '../core/format';
import { varLookup } from '../core/typecheck';
import { FlowChart } from '../flow/FlowChart';
import { layoutWorkspace } from '../flow/layout';
import { BlockEditor } from './BlockEditor';
import { BlockPicker } from './BlockPicker';
import type { HistoryAction, HistoryState } from './history';
import { VariableSheet } from './VariableSheet';
import { FunctionSheet } from './FunctionSheet';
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
  | { kind: 'moving'; id: string }
  | { kind: 'function'; fnId: string | null };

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

  const workspace = useMemo(() => layoutWorkspace(program), [program]);
  const issues = useMemo(() => validateProgram(program), [program]);

  // Dica do arrastar: aparece uma vez só (no celular), quando o programa chega a 3 blocos.
  const blockCount = useMemo(() => programBodies(program).reduce((n, { body }) => n + [...walkStatements(body)].length, 0), [program]);
  const [dragTip, setDragTip] = useState(false);
  useEffect(() => {
    if (blockCount < 3 || seenDragTip()) return;
    markDragTipSeen();
    setDragTip(true);
  }, [blockCount]);
  // O tempo só corre com a dica à vista (painel aberto esconde a dica).
  const tipVisible = dragTip && panel.kind === 'none';
  useEffect(() => {
    if (!tipVisible) return;
    const timer = setTimeout(() => setDragTip(false), 7000);
    return () => clearTimeout(timer);
  }, [tipVisible]);
  const warnings = useMemo(() => programWarnings(program), [program]);
  const warnIds = useMemo(() => new Set(warnings.map((w) => w.blockId)), [warnings]);
  const errorIds = useMemo(() => new Set(issues.flatMap((i) => (i.blockId ? [i.blockId] : []))), [issues]);
  const badVars = useMemo(() => new Set(issues.flatMap((i) => (i.varId ? [i.varId] : []))), [issues]);

  /** Cartão em foco: as variáveis dele aparecem na faixa e variáveis novas nascem nele. */
  const [activeCard, setActiveCard] = useState<string>(MAIN);
  const functions = program.functions ?? [];
  const activeFn = functions.find((f) => f.id === activeCard) ?? null;
  const card = activeFn ? activeFn.id : MAIN;
  const stripVars = scopeVariables(program, card);

  const createVariable = (name: string, type: DataType, constValue?: Expr, dims?: number[]): string => {
    const v: Variable = dims ? { id: newId(), name, type, dims } : constValue ? { id: newId(), name, type, constValue } : { id: newId(), name, type };
    apply((p) => addVariable(p, v, card));
    return v.id;
  };

  const openFunction = (fnId: string | null) => {
    if (fnId) setActiveCard(fnId);
    setPanel({ kind: 'function', fnId });
  };

  const openFirstIssue = () => {
    const first = issues[0];
    if (first?.blockId) openBlock(first.blockId);
    else if (first?.varId) setPanel({ kind: 'variable', varId: first.varId });
    else if (first?.fnId) openFunction(first.fnId);
  };

  const openBlock = (id: string) => {
    const where = locate(program, id);
    if (where) setActiveCard(where.owner);
    setPanel({ kind: 'edit-block', id });
  };

  const editing = panel.kind === 'edit-block' ? locate(program, panel.id) : null;
  const selectedId = panel.kind === 'edit-block' || panel.kind === 'moving' ? panel.id : null;
  const moving = panel.kind === 'moving' ? locate(program, panel.id) : null;
  const editingVar = panel.kind === 'variable' && panel.varId ? (allVariables(program).find((v) => v.id === panel.varId) ?? null) : null;
  const editingFn = panel.kind === 'function' && panel.fnId ? (functions.find((f) => f.id === panel.fnId) ?? null) : null;
  const newBlockOwner = panel.kind === 'new-block' || panel.kind === 'picker' ? (ownerOf(program, panel.at) ?? MAIN) : MAIN;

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
        <span className="vars-strip__label">
          {activeFn ? (
            <>
              VARIÁVEIS DE <code>{activeFn.name}</code> ·{' '}
              <button type="button" className="vars-strip__back" onClick={() => setActiveCard(MAIN)}>
                ver as do programa
              </button>
            </>
          ) : (
            'VARIÁVEIS'
          )}
        </span>
        <div className="vars-strip__row">
        <div className="chips chips--scroll">
          {stripVars.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`chip chip--var${badVars.has(v.id) ? ' has-error' : ''}`}
              aria-label={`${v.constValue ? 'Constante' : 'Variável'} ${v.name}, tipo ${v.type}. Toque para editar.`}
              onClick={() => (activeFn?.params.some((p) => p.id === v.id) ? openFunction(activeFn.id) : setPanel({ kind: 'variable', varId: v.id }))}
            >
              <code>{v.name}</code>
              <span className="chip__type">{v.constValue ? `const ${v.type}` : `${v.type}${(v.dims ?? []).map((d) => `[${d}]`).join('')}`}</span>
            </button>
          ))}
        </div>
        <div className="chips vars-strip__actions">
          <button type="button" className="chip chip--new" aria-label="Nova variável" onClick={() => setPanel({ kind: 'variable', varId: null })}>
            <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true" className="stroke-icon">
              <path d="M6 1.5v9M1.5 6h9" />
            </svg>
            Nova
          </button>
          <button type="button" className="chip chip--new vars-strip__fn" onClick={() => openFunction(null)}>
            ƒ Função
          </button>
        </div>
        </div>
      </section>

      <div className="editor__flow">
        <FlowChart
          workspace={workspace}
          selectedId={selectedId}
          errorIds={errorIds}
          warnIds={warnIds}
          onSelectBlock={moving ? undefined : openBlock}
          onInsert={(at) => {
            if (!moving) {
              setActiveCard(ownerOf(program, at) ?? MAIN);
              setPanel({ kind: 'picker', at });
              return;
            }
            const id = moving.stmt.id;
            apply((p) => moveStatementTo(p, id, at));
            close();
          }}
          moving={moving !== null}
          insertFilter={moving ? (at) => canMoveTo(program, moving.stmt.id, at) : undefined}
          onDropBlock={moving ? undefined : (id, at) => apply((p) => moveStatementTo(p, id, at))}
          canDrop={(id, at) => canMoveTo(program, id, at)}
          onMoveCard={(key, x, y) => apply((p) => ({ ...p, cards: { ...p.cards, [key]: { x, y } } }))}
          onArrange={() => apply((p) => ({ ...p, cards: undefined }))}
          onCardClick={(key) => (key === MAIN ? setActiveCard(MAIN) : openFunction(key))}
          onCardFocus={setActiveCard}
        />
        {moving && (
          <div className="move-banner" role="status">
            <p>
              Toque no <b>+</b> para onde vai o bloco “{blockLabel(moving.stmt, varLookup(allVariables(program), functions), 28)}”.
            </p>
            <button type="button" className="btn btn--small" onClick={close}>
              Cancelar
            </button>
          </div>
        )}
        {program.body.length === 0 && activeCard === MAIN && panel.kind === 'none' && (
          <p className="empty-hint" role="status">
            Toque no <b>+</b> para colocar o primeiro bloco.
          </p>
        )}
        {dragTip && !moving && panel.kind === 'none' && (
          <div className="drag-tip" role="status">
            <p>
              <b>Dica:</b> segure um bloco e arraste até outro “+” para mudar ele de lugar.
            </p>
            <button type="button" className="btn btn--small btn--soft" onClick={() => setDragTip(false)}>
              Entendi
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
        <BlockPicker
          exclude={[
            ...(newBlockOwner === MAIN ? (['return'] as const) : []),
            ...(breakAllowedAt(program, panel.at) ? [] : (['break'] as const)),
            ...(functions.length === 0 ? (['call'] as const) : []),
          ]}
          onClose={close} onPick={(stmtKind) => setPanel({ kind: 'new-block', at: panel.at, stmtKind, key: newId() })} />
      )}

      {panel.kind === 'new-block' && (
        <BlockEditor
          key={panel.key}
          program={program}
          owner={newBlockOwner}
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
          owner={editing.owner}
          mode={{ kind: 'edit', stmt: editing.stmt }}
          canMoveUp={editing.index > 0}
          canMoveDown={editing.index < editing.listLength - 1}
          problems={issues.filter((i) => i.blockId === editing.stmt.id).map((i) => i.message)}
          notices={warnings.filter((w) => w.blockId === editing.stmt.id).map((w) => w.message)}
          onSave={(stmt) => {
            // "Pronto" sem mudança não gasta um passo do Desfazer.
            if (JSON.stringify(stmt) !== JSON.stringify(editing.stmt)) apply((p) => replaceStatement(p, stmt));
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
          variables={stripVars}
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

      {panel.kind === 'function' && (
        <FunctionSheet
          key={panel.fnId ?? 'nova'}
          program={program}
          editing={editingFn}
          usage={editingFn ? functionUsage(program, editingFn.id) : 0}
          problems={editingFn ? issues.filter((i) => i.fnId === editingFn.id && !i.blockId).map((i) => i.message) : []}
          onSave={(name, returnType, params) => {
            if (editingFn) apply((p) => updateFunction(p, editingFn.id, { name, returnType, params }));
            else {
              const fn: FunctionDef = { id: newId(), name, returnType, params, locals: [], body: [] };
              apply((p) => addFunction(p, fn));
              setActiveCard(fn.id);
            }
            close();
          }}
          onDelete={() => {
            if (editingFn) apply((p) => deleteFunction(p, editingFn.id));
            setActiveCard(MAIN);
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}

const DRAG_TIP_KEY = 'flux-code:dica-arrastar';

/** A dica já apareceu neste celular? (sem armazenamento, ela aparece de novo: tudo bem) */
function seenDragTip(): boolean {
  try {
    return localStorage.getItem(DRAG_TIP_KEY) === '1';
  } catch {
    return false;
  }
}

function markDragTipSeen(): void {
  try {
    localStorage.setItem(DRAG_TIP_KEY, '1');
  } catch {
    // Navegador bloqueou o armazenamento: a dica pode aparecer de novo outro dia.
  }
}
