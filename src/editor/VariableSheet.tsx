import { useId, useState } from 'react';
import { DATA_TYPES, type DataType, type Variable } from '../core/ast';
import { checkVariableName } from '../core/names';
import { TYPE_INFO } from './blocks';
import { PanelHeader, Sheet } from './Sheet';

interface Props {
  variables: readonly Variable[];
  /** Variável sendo editada (null = criar nova). */
  editing: Variable | null;
  /** Em quantos blocos a variável é usada (para impedir apagar). */
  usage: number;
  presetType?: DataType;
  onSave(name: string, type: DataType): void;
  onDelete?(): void;
  onClose(): void;
}

/** Criar ou editar variável: nome (único lugar com teclado do celular) e tipo. */
export function VariableSheet({ variables, editing, usage, presetType, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<DataType>(editing?.type ?? presetType ?? 'inteiro');
  const [touched, setTouched] = useState(editing !== null);
  const nameId = useId();
  const issue = checkVariableName(name, variables, editing?.id);
  const showIssue = issue && (touched || name !== '');

  const save = () => {
    setTouched(true);
    if (!issue) onSave(name, type);
  };

  return (
    <Sheet label={editing ? `Editar variável ${editing.name}` : 'Nova variável'} onClose={onClose}>
      <PanelHeader title={editing ? 'Editar variável' : 'Nova variável'} onClose={onClose} onDone={save} doneDisabled={issue !== null} />
      <div className="panel__body">
        <div className="field">
          <label className="field__label" htmlFor={nameId}>
            Nome
          </label>
          <input
            id={nameId}
            className={`input input--code${showIssue ? ' has-error' : ''}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setTouched(true)}
            onKeyDown={(e) => {
              // preventDefault: sem ele, o mesmo Enter "clica" no botão que recebe o foco ao fechar.
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
            }}
            placeholder="ex.: idade"
            data-autofocus={editing ? undefined : true}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-invalid={showIssue ? true : undefined}
            aria-describedby={`${nameId}-msg`}
          />
          <p id={`${nameId}-msg`} className={`field__hint${showIssue ? ' is-error' : ''}`} role={showIssue ? 'alert' : undefined}>
            {showIssue ? issue.message : 'Letras sem acento, números e _. Comece com uma letra.'}
          </p>
          {showIssue && issue.suggestion && (
            <button type="button" className="btn btn--soft btn--small" onClick={() => setName(issue.suggestion!)}>
              Usar “{issue.suggestion}”
            </button>
          )}
        </div>

        <fieldset className="field">
          <legend className="field__label">Tipo</legend>
          <div className="types" role="radiogroup" aria-label="Tipo">
            {DATA_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={t === type}
                className={`type-card${t === type ? ' is-on' : ''}`}
                onClick={() => setType(t)}
              >
                <code>{TYPE_INFO[t].label}</code>
                <span className="type-card__desc">{TYPE_INFO[t].description}</span>
                <span className="type-card__ex">ex.: {TYPE_INFO[t].examples}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {editing && onDelete && (
          <div className="field">
            {usage > 0 ? (
              <p className="field__hint">
                “{editing.name}” é usada em {usage} {usage === 1 ? 'bloco' : 'blocos'}. Para apagar, tire ela dos blocos primeiro.
              </p>
            ) : (
              <button type="button" className="btn btn--danger btn--block" onClick={onDelete}>
                Apagar variável
              </button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
