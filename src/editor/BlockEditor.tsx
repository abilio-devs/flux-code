import { useId, useMemo, useState } from 'react';
import { newId, scopeVariables, type DataType, type Expr, type Program, type Statement, type StatementKind } from '../core/ast';
import { countInside } from '../core/edit';
import { formatExpr } from '../core/format';
import { TYPE_LABEL, varLookup } from '../core/typecheck';
import { checkStatement } from '../core/validate';
import { Shape } from '../flow/Shape';
import { BLOCK_INFO, draftFromStatement, draftToStatement, emptyDraft, type Draft } from './blocks';
import { ExpressionKeyboard, type Expectation } from './ExpressionKeyboard';
import { PanelFooter, PanelHeader, Sheet } from './Sheet';
import { VariableSheet } from './VariableSheet';
import { VarPicker } from './VarPicker';
import { CaseValueSheet } from './CaseValueSheet';

export type BlockEditorMode = { kind: 'new'; stmtKind: StatementKind } | { kind: 'edit'; stmt: Statement };

interface Props {
  program: Program;
  /** Cartão onde o bloco está: `main` ou o id da função (define as variáveis que ele enxerga). */
  owner: string;
  mode: BlockEditorMode;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSave(stmt: Statement): void;
  onDelete(): void;
  onMove(delta: -1 | 1): void;
  /** Mover para outro lugar (dentro/fora de Se e laços). Recebe o bloco já com as mudanças do rascunho. */
  onStartMove?(stmt: Statement | null): void;
  /** Cria a variável no programa e devolve o id dela. */
  onCreateVariable(name: string, type: DataType, constValue?: Expr, dims?: number[]): string;
  onClose(): void;
  /** Problemas que a validação achou neste bloco (o "!" do fluxograma). */
  problems?: string[];
  /** Avisos (não impedem de executar), em amarelo. */
  notices?: string[];
}

type ExprField = 'value' | 'cond' | 'from' | 'to';
type ExprTarget = { field: ExprField } | { field: 'part'; index: number } | { field: 'index'; index: number } | { field: 'arg'; index: number };

const HINTS: Partial<Record<StatementKind, string>> = {
  if: 'Se a condição for verdadeira, o programa segue pelo caminho Sim. Se não, pelo Não.',
  while: 'Os blocos de dentro repetem enquanto a condição for verdadeira.',
  for: 'A variável contadora começa no “De”, aumenta o “Passo” a cada volta e para depois do “Até”.',
  write: 'Use “+ Texto” para uma frase e “+ Variável” para mostrar um valor. Contas vão em “+ Conta”.',
  dowhile: 'Os blocos de dentro rodam uma vez e repetem enquanto a condição for verdadeira.',
  switch: 'O programa segue pelo caso que tem o valor da variável. Se nenhum tiver, vai pelo “outro”. Cada caso termina sozinho.',
  break: 'Coloque dentro de um Enquanto, Para ou Faça-enquanto (normalmente dentro de um Se): o programa sai da repetição na hora.',
  comment: 'O comentário não executa: serve para explicar o seu raciocínio. Ele aparece no código gerado.',
};

export function BlockEditor({ program, owner, mode, canMoveUp, canMoveDown, onSave, onDelete, onMove, onStartMove, onCreateVariable, onClose, problems = [], notices = [] }: Props) {
  const scopeVars = useMemo(() => scopeVariables(program, owner), [program, owner]);
  const functions = useMemo(() => program.functions ?? [], [program.functions]);
  const fn = functions.find((f) => f.id === owner) ?? null;
  const kind = mode.kind === 'new' ? mode.stmtKind : mode.stmt.kind;
  const info = BLOCK_INFO[kind];
  const [initialDraft] = useState<Draft>(() => (mode.kind === 'new' ? emptyDraft(kind, scopeVars) : draftFromStatement(mode.stmt)));
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [editing, setEditing] = useState<ExprTarget | null>(null);
  const [newVar, setNewVar] = useState<{ presetType?: DataType } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** Escreva: atalho aberto ("+ Texto" com o campo, ou "+ Variável" com as fichas). */
  const [quickAdd, setQuickAdd] = useState<{ kind: 'text'; text: string } | { kind: 'var' } | null>(null);
  const quickTextId = useId();
  /** Escolha: em qual caso está sendo adicionado um valor. */
  const [addingValue, setAddingValue] = useState<number | null>(null);
  const commentId = useId();
  const promptId = useId();

  const vars = useMemo(() => varLookup(scopeVars, functions), [scopeVars, functions]);
  const id = mode.kind === 'edit' ? mode.stmt.id : 'novo';
  // Texto digitado no "+ Texto" que ainda não foi tocado em "Pôr": o Pronto também vale (o aluno não perde a frase).
  const pendingText = kind === 'write' && quickAdd?.kind === 'text' && quickAdd.text !== '' ? quickAdd.text : null;
  const effectiveDraft: Draft = pendingText === null ? draft : { ...draft, parts: [...draft.parts, { kind: 'text', value: pendingText }] };
  const result = draftToStatement(effectiveDraft, id, mode.kind === 'edit' ? mode.stmt : undefined);
  const warnings = result.ok ? checkStatement(result.stmt, vars, fn) : [];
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
      } else if (editing.field === 'arg') {
        const args = draft.args.slice();
        args[editing.index] = expr;
        update({ args });
      } else if (editing.field === 'index') {
        const indices = draft.indices.slice();
        indices[editing.index] = expr;
        update({ indices });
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
      case 'arg': {
        const callee = draft.fnId ? vars.fns?.get(draft.fnId) : undefined;
        const p = callee?.params[editing.index];
        initial = draft.args[editing.index] ?? null;
        title = p ? `Valor de “${p.name}”` : 'Valor';
        prefix = p ? `${p.name} =` : undefined;
        expect = p ? { mode: 'assign', type: p.type, name: p.name } : undefined;
        break;
      }
      case 'index':
        initial = draft.indices[editing.index] ?? null;
        title = target?.dims?.length === 2 ? (editing.index === 0 ? 'Linha' : 'Coluna') : 'Posição no vetor';
        prefix = target ? `${target.name}[` : undefined;
        expect = { mode: 'exact', type: 'inteiro', message: 'A posição precisa ser um número inteiro' };
        break;
      case 'value':
        initial = draft.value;
        if (kind === 'return') {
          title = 'Valor que a função devolve';
          prefix = 'retorne';
          expect = fn?.returnType ? { mode: 'assign', type: fn.returnType, name: fn.name } : undefined;
          break;
        }
        title = 'Valor da atribuição';
        prefix = target ? `${target.name}${draft.indices.map((i) => `[${i ? formatExpr(i, vars) : '?'}]`).join('')} =` : undefined;
        expect = target ? { mode: 'assign', type: target.type, name: target.name } : undefined;
        break;
      case 'cond':
        initial = draft.cond;
        title = kind === 'if' ? 'Condição do Se' : kind === 'while' ? 'Condição do Enquanto' : 'Condição do Faça-enquanto';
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
        variables={scopeVars}
        functions={functions}
        initial={initial}
        expect={expect}
        onDone={done}
        onCancel={() => setEditing(null)}
      />
    );
  })();

  const varSheet = newVar && (
    <VariableSheet
      variables={scopeVars}
      editing={null}
      usage={0}
      presetType={newVar.presetType}
      onSave={(name, type, constValue, dims) => {
        const varId = onCreateVariable(name, type, constValue, dims);
        update({ varId, indices: new Array(dims?.length ?? 0).fill(null) });
        setNewVar(null);
      }}
      onClose={() => setNewVar(null)}
    />
  );

  const inside = mode.kind === 'edit' ? countInside(mode.stmt) : 0;

  return (
    <>
      <Sheet label={`Bloco ${info.name}`} onClose={onClose} dirty={draft !== initialDraft || pendingText !== null}>
        <PanelHeader
          title={info.name}
          icon={<Shape shape={info.shape} w={30} h={18} className="shape--mini" />}
          onClose={onClose}
          onDone={save}
          doneDisabled={!result.ok}
        />
        <div className="panel__body">
          {problems.map((msg) => (
            <p key={msg} className="status status--err" role="alert">
              {msg}
            </p>
          ))}
          {notices.map((msg) => (
            <p key={msg} className="status status--warn" role="status">
              {msg}
            </p>
          ))}
          {(kind === 'read' || kind === 'assign') && (
            <VarPicker
              label={kind === 'read' ? 'Guardar o valor digitado em' : 'Guardar o resultado em'}
              variables={scopeVars}
              value={draft.varId}
              onChange={(varId) => update({ varId, indices: new Array(vars.get(varId)?.dims?.length ?? 0).fill(null) })}
              onCreate={() => setNewVar({})}
              filter={(v) => !v.constValue}
              emptyHint="Crie uma variável para guardar o valor."
            />
          )}

          {(kind === 'read' || kind === 'assign') && target?.dims && (
            <div className="field-row">
              {target.dims.map((size, k) => {
                const label = target.dims!.length === 2 ? (k === 0 ? 'Linha' : 'Coluna') : 'Posição';
                const expr = draft.indices[k] ?? null;
                return (
                  <div key={k} className="field">
                    <span className="field__label">
                      {label} (0 a {size - 1})
                    </span>
                    <button type="button" className={`expr-field${expr ? '' : ' is-empty'}`} onClick={() => setEditing({ field: 'index', index: k })}>
                      {expr ? <code>{formatExpr(expr, vars)}</code> : <span>ex.: i</span>}
                      <EditIcon />
                    </button>
                  </div>
                );
              })}
            </div>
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
              {/* Sem pergunta, o console fica só com um cursor piscando e o aluno não sabe o que digitar. */}
              {draft.prompt.trim() === '' && target && (
                <>
                  <button type="button" className="btn btn--soft btn--small" onClick={() => update({ prompt: `Digite ${target.name}: ` })}>
                    Usar: “Digite {target.name}: ”
                  </button>
                  <p className="field__hint">Sem pergunta, o console só mostra um cursor piscando.</p>
                </>
              )}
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
              {quickAdd?.kind === 'text' && (
                <div className="quick-add">
                  <label htmlFor={quickTextId} className="field__label">
                    Texto que aparece na tela
                  </label>
                  <div className="quick-add__row">
                    <input
                      id={quickTextId}
                      className="input"
                      value={quickAdd.text}
                      autoFocus
                      placeholder="ex.: Soma: "
                      onChange={(e) => setQuickAdd({ kind: 'text', text: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          update({ parts: [...draft.parts, { kind: 'text', value: quickAdd.text }] });
                          setQuickAdd(null);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() => {
                        update({ parts: [...draft.parts, { kind: 'text', value: quickAdd.text }] });
                        setQuickAdd(null);
                      }}
                    >
                      Pôr
                    </button>
                  </div>
                </div>
              )}
              {quickAdd?.kind === 'var' && (
                <div className="quick-add">
                  <span className="field__label">Qual valor mostrar?</span>
                  <div className="chips">
                    {scopeVars
                      .filter((v) => !v.dims)
                      .map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className="chip chip--var"
                          onClick={() => {
                            update({ parts: [...draft.parts, { kind: 'var', varId: v.id }] });
                            setQuickAdd(null);
                          }}
                        >
                          <code>{v.name}</code>
                          <span className="chip__type">{v.type}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
              {/* Atalhos: frase e variável em 1 ou 2 toques; contas (e posições de vetor) no teclado de fichas. */}
              <div className="quick-add__buttons">
                <button type="button" className="btn btn--soft" onClick={() => setQuickAdd({ kind: 'text', text: '' })}>
                  + Texto
                </button>
                {scopeVars.some((v) => !v.dims) && (
                  <button type="button" className="btn btn--soft" onClick={() => setQuickAdd({ kind: 'var' })}>
                    + Variável
                  </button>
                )}
                <button type="button" className="btn btn--soft" onClick={() => setEditing({ field: 'part', index: draft.parts.length })}>
                  + Conta
                </button>
              </div>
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
          {(kind === 'if' || kind === 'while' || kind === 'dowhile') &&
            exprButton('cond', kind === 'dowhile' ? 'Repete enquanto' : 'Condição', 'Toque para montar a condição')}

          {kind === 'switch' && (
            <>
              <VarPicker
                label="Escolher pelo valor de"
                variables={scopeVars}
                value={draft.varId}
                onChange={(varId) => update({ varId, cases: draft.cases.map((c) => ({ ...c, values: [] })) })}
                onCreate={() => setNewVar({ presetType: 'inteiro' })}
                filter={(v) => v.type === 'inteiro' || v.type === 'caracter'}
                emptyHint="O Escolha precisa de uma variável inteiro ou caracter (ex.: opcao)."
              />
              <div className="field">
                <span className="field__label">Casos</span>
                {draft.cases.map((c, i) => (
                  <div key={i} className="case-row">
                    <span className="case-row__label">Caso {i + 1}</span>
                    <div className="case-row__values">
                      {c.values.map((v, j) => (
                        <button
                          key={j}
                          type="button"
                          className="chip chip--var"
                          aria-label={`Tirar o valor ${formatExpr(v, vars)}`}
                          onClick={() =>
                            update({ cases: draft.cases.map((cc, k) => (k === i ? { ...cc, values: cc.values.filter((_, m) => m !== j) } : cc)) })
                          }
                        >
                          <code>{formatExpr(v, vars)}</code> ×
                        </button>
                      ))}
                      <button type="button" className="chip chip--new" disabled={!target} onClick={() => setAddingValue(i)}>
                        + valor
                      </button>
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Apagar o caso ${i + 1}`}
                      disabled={c.body.length > 0 || draft.cases.length === 1}
                      title={c.body.length > 0 ? 'Tire os blocos de dentro deste caso antes' : undefined}
                      onClick={() => update({ cases: draft.cases.filter((_, k) => k !== i) })}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                ))}
                <button type="button" className="btn btn--soft" onClick={() => update({ cases: [...draft.cases, { values: [], body: [] }] })}>
                  + Adicionar caso
                </button>
                <p className="field__hint">Os blocos de cada caso você coloca no fluxograma, pelo “+” da coluna do caso.</p>
              </div>
            </>
          )}

          {kind === 'call' && (
            <>
              <div className="field">
                <span className="field__label">Função</span>
                {functions.length === 0 && <p className="field__hint">Ainda não há funções. Crie uma pelo botão “ƒ Função”, na faixa de variáveis.</p>}
                <div className="chips">
                  {functions.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip chip--var${draft.fnId === f.id ? ' is-on' : ''}`}
                      aria-pressed={draft.fnId === f.id}
                      onClick={() => update({ fnId: f.id, args: new Array(f.params.length).fill(null) })}
                    >
                      <code>
                        {f.name}({f.params.map((p) => p.name).join(', ')})
                      </code>
                    </button>
                  ))}
                </div>
              </div>
              {(() => {
                const callee = draft.fnId ? vars.fns?.get(draft.fnId) : undefined;
                if (!callee) return null;
                return callee.params.map((p, i) => {
                  const arg = draft.args[i] ?? null;
                  if (p.dims) {
                    const options = scopeVars.filter((v) => v.dims && v.dims.length === p.dims!.length && v.type === p.type);
                    return (
                      <div key={p.id} className="field">
                        <span className="field__label">
                          {p.name} (vetor de {p.type})
                        </span>
                        <div className="chips">
                          {options.length === 0 && <span className="field__hint">Nenhum vetor de {p.type} neste cartão.</span>}
                          {options.map((v) => {
                            const on = arg?.kind === 'var' && arg.varId === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                className={`chip chip--var${on ? ' is-on' : ''}`}
                                aria-pressed={on}
                                onClick={() => {
                                  const args = draft.args.slice();
                                  args[i] = { kind: 'var', varId: v.id };
                                  update({ args });
                                }}
                              >
                                <code>{v.name}</code>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={p.id} className="field">
                      <span className="field__label">
                        {p.name} ({p.type})
                      </span>
                      <button type="button" className={`expr-field${arg ? '' : ' is-empty'}`} onClick={() => setEditing({ field: 'arg', index: i })}>
                        {arg ? <code>{formatExpr(arg, vars)}</code> : <span>Toque para montar o valor</span>}
                        <EditIcon />
                      </button>
                    </div>
                  );
                });
              })()}
            </>
          )}

          {kind === 'return' &&
            (fn?.returnType ? (
              exprButton('value', `Devolve (${TYPE_LABEL[fn.returnType]})`, 'Toque para montar o valor')
            ) : (
              <p className="field__hint">
                {fn ? `A função ${fn.name} é “vazio”: o Retorne só sai dela, sem devolver valor.` : 'O Retorne só funciona dentro de uma função.'}
              </p>
            ))}

          {kind === 'comment' && (
            <div className="field">
              <label className="field__label" htmlFor={commentId}>
                Comentário
              </label>
              <input
                id={commentId}
                className="input"
                value={draft.text}
                maxLength={120}
                onChange={(e) => update({ text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    save();
                  }
                }}
                placeholder="ex.: calcula a média das duas notas"
                data-autofocus
                enterKeyHint="done"
              />
            </div>
          )}

          {kind === 'for' && (
            <>
              <VarPicker
                label="Variável contadora"
                variables={scopeVars}
                value={draft.varId}
                onChange={(varId) => update({ varId })}
                onCreate={() => setNewVar({ presetType: 'inteiro' })}
                filter={(v) => v.type === 'inteiro' && !v.constValue && !v.dims}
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

          {/* Sempre uma linha de estado: o painel não encolhe (e o Pronto não foge do dedo) quando o bloco fica completo. */}
          {!result.ok ? (
            <p className="status status--neutral">{result.missing}</p>
          ) : (
            warnings.length === 0 && <p className="status status--ok">Tudo certo: toque em Pronto.</p>
          )}
          {warnings.map((w, i) => (
            <p key={i} className="status status--warn" role="status">
              {w}
            </p>
          ))}

          {mode.kind === 'edit' && onStartMove && <p className="field__hint">Dica: no fluxograma, segure um bloco para arrastar até outro “+”.</p>}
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
                  <button
                    type="button"
                    className="btn btn--danger-soft block-actions__delete"
                    aria-label="Apagar este bloco"
                    title="Apagar"
                    onClick={() => (inside > 0 ? setConfirmDelete(true) : onDelete())}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <PanelFooter onDone={save} disabled={!result.ok} />
      </Sheet>
      {keyboard}
      {varSheet}
      {addingValue !== null && target && (target.type === 'inteiro' || target.type === 'caracter') && (
        <CaseValueSheet
          type={target.type}
          onClose={() => setAddingValue(null)}
          onAdd={(value) => {
            update({ cases: draft.cases.map((c, k) => (k === addingValue ? { ...c, values: [...c.values, value] } : c)) });
            setAddingValue(null);
          }}
        />
      )}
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
