import type { Variable } from '../core/ast';

interface Props {
  label: string;
  variables: readonly Variable[];
  value: string | null;
  onChange(varId: string): void;
  onCreate(): void;
  /** Mostra só as variáveis que passam no filtro (ex.: só inteiro no Para). */
  filter?: (v: Variable) => boolean;
  emptyHint?: string;
}

/** Escolha de variável por fichas (sem digitar). */
export function VarPicker({ label, variables, value, onChange, onCreate, filter, emptyHint }: Props) {
  const options = filter ? variables.filter(filter) : variables;
  return (
    <fieldset className="field">
      <legend className="field__label">{label}</legend>
      <div className="chips" role="radiogroup" aria-label={label}>
        {options.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={v.id === value}
            className={`chip chip--var${v.id === value ? ' is-on' : ''}`}
            onClick={() => onChange(v.id)}
          >
            <code>{v.name}</code>
            <span className="chip__type">{v.type}{(v.dims ?? []).map((d) => `[${d}]`).join('')}</span>
          </button>
        ))}
        <button type="button" className="chip chip--new" onClick={onCreate}>
          <svg width="14" height="14" viewBox="0 0 12 12" aria-hidden="true" className="stroke-icon">
            <path d="M6 1.5v9M1.5 6h9" />
          </svg>
          Nova
        </button>
      </div>
      {options.length === 0 && emptyHint && <p className="field__hint">{emptyHint}</p>}
    </fieldset>
  );
}
