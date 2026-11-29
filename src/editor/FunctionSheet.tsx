import { useId, useState } from 'react';
import { DATA_TYPES, allVariables, newId, type DataType, type FunctionDef, type Program, type Variable } from '../core/ast';
import { checkVariableName } from '../core/names';
import { variableUsage } from '../core/edit';
import { PanelFooter, PanelHeader, Sheet } from './Sheet';

interface Props {
  program: Program;
  /** Função sendo editada (null = criar nova). */
  editing: FunctionDef | null;
  /** Quantas chamadas existem para ela (para impedir apagar). */
  usage: number;
  onSave(name: string, returnType: DataType | null, params: Variable[]): void;
  onDelete?(): void;
  onClose(): void;
  /** Problemas da função que a validação achou (ex.: falta o Retorne). */
  problems?: string[];
}

/**
 * Criar ou editar função: nome, o que ela devolve e os parâmetros (nome, tipo,
 * vetor). Os blocos ficam no cartão da função, na área de trabalho.
 */
export function FunctionSheet({ program, editing, usage, onSave, onDelete, onClose, problems = [] }: Props) {
  const [name, setName] = useState(editing?.name ?? '');
  const [returnType, setReturnType] = useState<DataType | null>(editing ? editing.returnType : 'inteiro');
  const [initialParams] = useState<Variable[]>(() => editing?.params ?? []);
  const [params, setParams] = useState<Variable[]>(initialParams);
  const nameId = useId();

  const others: Variable[] = [
    ...(program.functions ?? []).filter((f) => f.id !== editing?.id).map((f) => ({ id: f.id, name: f.name, type: 'inteiro' as const })),
    ...allVariables(program).filter((v) => !editing || ![...editing.params, ...editing.locals].some((p) => p.id === v.id)),
  ];
  const nameIssue = name === '' ? null : checkVariableName(name, others, editing?.id);
  const paramIssues = params.map((p) => (p.name === '' ? 'Dê um nome ao parâmetro.' : checkVariableName(p.name, [...params, ...(editing?.locals ?? [])], p.id)?.message ?? null));
  const blocked = name === '' || nameIssue !== null || paramIssues.some((m) => m !== null);

  // Parâmetro já usado nos blocos da função não pode sair (o bloco ficaria citando nada).
  const paramUsage = (id: string) => (editing?.params.some((p) => p.id === id) ? variableUsage(program, id) : 0);

  const setParam = (i: number, patch: Partial<Variable>) => setParams((ps) => ps.map((p, k) => (k === i ? { ...p, ...patch } : p)));

  const save = () => {
    if (!blocked) onSave(name, returnType, params);
  };

  return (
    <Sheet
      label={editing ? `Editar função ${editing.name}` : 'Nova função'}
      onClose={onClose}
      dirty={name !== (editing?.name ?? '') || returnType !== (editing ? editing.returnType : 'inteiro') || params !== (editing?.params ?? initialParams)}
    >
      <PanelHeader title={editing ? 'Editar função' : 'Nova função'} onClose={onClose} onDone={save} doneDisabled={blocked} />
      <div className="panel__body">
        {problems.map((msg) => (
          <p key={msg} className="status status--err" role="alert">
            {msg}
          </p>
        ))}
        <div className="field">
          <label className="field__label" htmlFor={nameId}>
            Nome da função
          </label>
          <input
            id={nameId}
            className={`input input--code${nameIssue ? ' has-error' : ''}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex.: media"
            data-autofocus={editing ? undefined : true}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
          <p className={`field__hint${nameIssue ? ' is-error' : ''}`}>{nameIssue ? nameIssue.message : 'Um verbo ou o que ela calcula: media, maior, mostrarLinha.'}</p>
        </div>

        <fieldset className="field">
          <legend className="field__label">Devolve</legend>
          <div className="chips" role="radiogroup" aria-label="O que a função devolve">
            {[null, ...DATA_TYPES].map((t) => (
              <button key={t ?? 'vazio'} type="button" role="radio" aria-checked={returnType === t} className={`chip chip--var${returnType === t ? ' is-on' : ''}`} onClick={() => setReturnType(t)}>
                <code>{t ?? 'vazio'}</code>
              </button>
            ))}
          </div>
          <p className="field__hint">
            {returnType ? `Ela calcula e devolve um ${returnType} com o bloco Retorne.` : '“vazio”: ela faz alguma coisa (ex.: escreve), mas não devolve valor.'}
          </p>
        </fieldset>

        <fieldset className="field">
          <legend className="field__label">Parâmetros (valores que a função recebe)</legend>
          {params.map((p, i) => (
            <div key={p.id} className="param-row">
              <input
                className={`input input--code${paramIssues[i] ? ' has-error' : ''}`}
                value={p.name}
                onChange={(e) => setParam(i, { name: e.target.value })}
                placeholder="nome"
                aria-label={`Nome do parâmetro ${i + 1}`}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
              />
              <select className="input param-row__type" value={p.type} aria-label={`Tipo do parâmetro ${i + 1}`} onChange={(e) => setParam(i, { type: e.target.value as DataType })}>
                {DATA_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`chip chip--var param-row__vec${p.dims ? ' is-on' : ''}`}
                aria-pressed={!!p.dims}
                aria-label="Recebe um vetor"
                onClick={() => setParam(i, p.dims ? { dims: undefined } : { dims: [0] })}
              >
                [ ]
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Tirar o parâmetro ${p.name || i + 1}`}
                disabled={paramUsage(p.id) > 0}
                onClick={() => setParams((ps) => ps.filter((_, k) => k !== i))}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
              {paramIssues[i] && <p className="field__hint is-error param-row__msg">{paramIssues[i]}</p>}
              {!paramIssues[i] && paramUsage(p.id) > 0 && (
                <p className="field__hint param-row__msg">
                  {p.name} é usado em {paramUsage(p.id)} {paramUsage(p.id) === 1 ? 'bloco' : 'blocos'} da função. Para tirar, apague esses usos primeiro.
                </p>
              )}
            </div>
          ))}
          <button type="button" className="btn btn--soft" onClick={() => setParams((ps) => [...ps, { id: newId(), name: '', type: 'inteiro' }])}>
            + Parâmetro
          </button>
          <p className="field__hint">“[ ]” = recebe um vetor inteiro. A função mexe no mesmo vetor de quem chamou, e não numa cópia.</p>
        </fieldset>

        {editing && onDelete && (
          <div className="field">
            {usage > 0 ? (
              <p className="field__hint">
                {editing.name} é chamada em {usage} {usage === 1 ? 'lugar' : 'lugares'}. Para apagar, tire as chamadas primeiro.
              </p>
            ) : (
              <button type="button" className="btn btn--danger btn--block" onClick={onDelete}>
                Apagar função
              </button>
            )}
          </div>
        )}
      </div>
      <PanelFooter onDone={save} disabled={blocked} />
    </Sheet>
  );
}
