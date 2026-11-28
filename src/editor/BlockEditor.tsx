import { useId, useMemo, useState } from 'react';
import { newId, type DataType, type Expr, type Program, type Statement, type StatementKind } from '../core/ast';
import { countInside } from '../core/edit';
import { formatExpr } from '../core/format';
import { varLookup } from '../core/typecheck';
import { checkStatement } from '../core/validate';
import { Shape } from '../flow/Shape';
import { BLOCK_INFO, draftFromStatement, draftToStatement, emptyDraft, type Draft } from './blocks';
import { ExpressionKeyboard, type Expectation } from './ExpressionKeyboard';
import { PanelHeader, Sheet } from './Sheet';
import { VariableSheet } from './VariableSheet';
import { VarPicker } from './VarPicker';

export type BlockEditorMode = { kind: 'new'; stmtKind: StatementKind } | { kind: 'edit'; stmt: Statement };

interface Props {
  program: Program;
  mode: BlockEditorMode;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSave(stmt: Statement): void;
  onDelete(): void;
  onMove(delta: -1 | 1): void;
  /** Mover para outro lugar (dentro/fora de Se e laços). Recebe o bloco já com as mudanças do rascunho. */
  onStartMove?(stmt: Statement | null): void;
  /** Cria a variável no programa e devolve o id dela. */
  onCreateVariable(name: string, type: DataType): string;
  onClose(): void;
}

type ExprField = 'value' | 'cond' | 'from' | 'to';
type ExprTarget = { field: ExprField } | { field: 'part'; index: number };

const HINTS: Partial<Record<StatementKind, string>> = {
  if: 'Se a condição for verdadeira, o programa segue pelo caminho Sim. Se não, pelo Não.',
  while: 'Os blocos de dentro repetem enquanto a condição for verdadeira.',
  for: 'A variável contadora começa no “De”, aumenta o “Passo” a cada volta e para depois do “Até”.',
  write: 'Para mostrar uma frase, toque em “Texto” no teclado de fichas.',
};

export function BlockEditor({ program, mode, canMoveUp, canMoveDown, onSave, onDelete, onMove, onStartMove, onCreateVariable, onClose }: Props) {
  const kind = mode.kind === 'new' ? mode.stmtKind : mode.stmt.kind;
  const info = BLOCK_INFO[kind];
  const [draft, setDraft] = useState<Draft>(() => (mode.kind === 'new' ? emptyDraft(kind, program.variables) : draftFromStatement(mode.stmt)));
  const [editing, setEditing] = useState<ExprTarget | null>(null);
  const [newVar, setNewVar] = useState<{ presetType?: DataType } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const promptId = useId();

  const vars = useMemo(() => varLookup(program.variables), [program.variables]);
  const id = mode.kind === 'edit' ? mode.stmt.id : 'novo';
  const result = draftToStatement(draft, id, mode.kind === 'edit' ? mode.stmt : undefined);
  const warnings = result.ok ? checkStatement(result.stmt, vars) : [];
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const target = draft.varId ? vars.get(draft.varId) : undefined;

  const save = () => {
    if (!result.ok) return;
    onSave(mode.kind === 'new' ? { ...result.stmt, id: newId() } : result.stmt);
  };

  const exprButton = (field: ExprField, label: string, placeholder: string) => {
    const expr = draft[field];
    return (
      <div className="field">
        <span className="field__label">{label}</span>
        <button type="button" className={`expr-field${expr ? '' : ' is-empty'}`} onClick={() => setEditing({ field })}>
          {expr ? <code>{formatExpr(expr, vars)}</code> : <span>{placeholder}</span>}
          <EditIcon />
        </button>
      </div>
    );
  };

  // ---- Teclado de fichas aberto por cima ----
  const keyboard = (() => {
    if (!editing) return null;
    let initial: Expr | null;
    let title: string;
    let prefix: string | undefined;
    let expect: Expectation | undefined;
    const done = (expr: Expr) => {
      if (editing.field === 'part') {
        const parts = draft.parts.slice();
        parts[editing.index] = expr;
        update({ parts });
      } else {
        update({ [editing.field]: expr });
      }
      setEditing(null);
    };
    switch (editing.field) {
      case 'part':
        initial = draft.parts[editing.index] ?? null;
        title = 'Valor para mostrar';
        break;
      case 'value':
        initial = draft.value;
        title = 'Valor da atribuição';
        prefix = target ? `${target.name} =` : undefined;
        expect = target ? { mode: 'assign', type: target.type, name: target.name } : undefined;
        break;
      case 'cond':
        initial = draft.cond;
        title = kind === 'if' ? 'Condição do Se' : 'Condição do Enquanto';
        expect = { mode: 'exact', type: 'logico', message: 'A condição precisa dar verdadeiro ou falso' };
        break;
      case 'from':
      case 'to':
        initial = draft[editing.field];
        title = editing.field === 'from' ? 'Começa em (De)' : 'Termina em (Até)';
        expect = { mode: 'exact', type: 'inteiro', message: 'O Para conta com números inteiros' };
        break;
    }
    return (
      <ExpressionKeyboard
        title={title}
        prefix={prefix}
        variables={program.variables}
        initial={initial}
        expect={expect}
        onDone={done}
        onCancel={() => setEditing(null)}
      />
    );
  })();

  const varSheet = newVar && (
    <VariableSheet
      variables={program.variables}
      editing={null}
      usage={0}
      presetType={newVar.presetType}
      onSave={(name, type) => {
        const varId = onCreateVariable(name, type);
        update({ varId });
        setNewVar(null);
      }}
      onClose={() => setNewVar(null)}
    />
  );

  const inside = mode.kind === 'edit' ? countInside(mode.stmt) : 0;

  return (
    <>
      <Sheet label={`Bloco ${info.name}`} onClose={onClose}>
        <PanelHeader
          title={info.name}
          icon={<Shape shape={info.shape} w={30} h={18} className="shape--mini" />}
          onClose={onClose}
          onDone={save}
          doneDisabled={!result.ok}
        />
        <div className="panel__body">
          {(kind === 'read' || kind === 'assign') && (
            <VarPicker
              label={kind === 'read' ? 'Guardar o valor digitado em' : 'Guardar o resultado em'}
              variables={program.variables}
              value={draft.varId}
              onChange={(varId) => update({ varId })}
              onCreate={() => setNewVar({})}
              emptyHint="Crie uma variável para guardar o valor."
            />
          )}

          {kind === 'read' && (
            <div className="field">
              <label className="field__label" htmlFor={promptId}>
                Pergunta para o usuário (opcional)
              </label>
              <input
                id={promptId}
                className="input"
                value={draft.prompt}
                onChange={(e) => update({ prompt: e.target.value })}
                placeholder="ex.: Digite sua idade: "
                enterKeyHint="done"
              />
            </div>
          )}

          {kind === 'write' && (
            <div className="field">
              <span className="field__label">Mostrar na tela</span>
              {draft.parts.map((part, index) => (
                <div key={index} className="part-row">
                  <button type="button" className="expr-field" onClick={() => setEditing({ field: 'part', index })}>
                    <code>{formatExpr(part, vars)}</code>
                    <EditIcon />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remover ${formatExpr(part, vars)}`}
                    onClick={() => update({ parts: draft.parts.filter((_, i) => i !== index) })}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn--soft" onClick={() => setEditing({ field: 'part', index: draft.parts.length })}>
                + Adicionar valor
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={draft.newline}
                className="switch-row"
                onClick={() => update({ newline: !draft.newline })}
              >
                <span className="switch-row__text">
                  Pular linha no final
                  <small>{draft.newline ? 'O próximo Escreva começa na linha de baixo.' : 'O próximo Escreva continua na mesma linha.'}</small>
                </span>
                <span className="switch" aria-hidden="true" />
              </button>
            </div>
          )}

          {kind === 'assign' && exprButton('value', 'Valor', 'Toque para montar o cálculo')}
          {(kind === 'if' || kind === 'while') && exprButton('cond', 'Condição', 'Toque para montar a condição')}

          {kind === 'for' && (
            <>
              <VarPicker
                label="Variável contadora"
                variables={program.variables}
                value={draft.varId}
                onChange={(varId) => update({ varId })}
                onCreate={() => setNewVar({ presetType: 'inteiro' })}
                filter={(v) => v.type === 'inteiro'}
                emptyHint="O Para precisa de uma variável do tipo inteiro (ex.: i)."
              />
              <div className="field-row">
                {exprButton('from', 'De', 'início')}
                {exprButton('to', 'Até', 'fim')}
              </div>
              <div className="field">
                <span className="field__label">Passo</span>
                <div className="stepper">
                  <button
                    type="button"
                    className="key key--alt"
                    aria-label="Diminuir o passo"
                    onClick={() => update({ step: draft.step - 1 === 0 ? -1 : draft.step - 1 })}
                  >
                    −
                  </button>
                  <output className="stepper__value" aria-live="polite">
                    {draft.step}
                  </output>
                  <button
                    type="button"
                    className="key key--alt"
                    aria-label="Aumentar o passo"
                    onClick={() => update({ step: draft.step + 1 === 0 ? 1 : draft.step + 1 })}
                  >
                    +
                  </button>
                </div>
              </div>
            </>
          )}

          {HINTS[kind] && <p className="field__hint">{HINTS[kind]}</p>}

          {!result.ok && <p className="status status--neutral">{result.missing}</p>}
          {warnings.map((w, i) => (
            <p key={i} className="status status--warn" role="status">
              {w}
            </p>
          ))}

          {mode.kind === 'edit' && (
            <div className="block-actions">
              {confirmDelete ? (
                <div className="confirm" role="alert">
                  <p>
                    Apagar este bloco e {inside === 1 ? 'o bloco que está dentro dele' : `os ${inside} blocos que estão dentro dele`}?
                  </p>
                  <div className="confirm__buttons">
                    <button type="button" className="btn btn--soft" onClick={() => setConfirmDelete(false)}>
                      Cancelar
                    </button>
                    <button type="button" className="btn btn--danger" onClick={onDelete}>
                      Apagar tudo
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button type="button" className="btn btn--soft" onClick={() => onMove(-1)} disabled={!canMoveUp}>
                    ↑ Subir
                  </button>
                  <button type="button" className="btn btn--soft" onClick={() => onMove(1)} disabled={!canMoveDown}>
                    ↓ Descer
                  </button>
                  {onStartMove && (
                    <button type="button" className="btn btn--soft" onClick={() => onStartMove(result.ok ? result.stmt : null)}>
                      ⇄ Mover
                    </button>
                  )}
                  <button type="button" className="btn btn--danger-soft" onClick={() => (inside > 0 ? setConfirmDelete(true) : onDelete())}>
                    Apagar
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </Sheet>
      {keyboard}
      {varSheet}
    </>
  );
}

function EditIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon expr-field__icon">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    </svg>
  );
}
