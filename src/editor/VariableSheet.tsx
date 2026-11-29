import { useId, useMemo, useState } from 'react';
import { DATA_TYPES, MAX_MATRIX_SIDE, MAX_VECTOR, type DataType, type Expr, type Variable } from '../core/ast';
import { formatExpr } from '../core/format';
import { varLookup } from '../core/typecheck';
import { ExpressionKeyboard } from './ExpressionKeyboard';
import { checkVariableName } from '../core/names';
import { TYPE_INFO } from './blocks';
import { PanelFooter, PanelHeader, Sheet } from './Sheet';

interface Props {
  variables: readonly Variable[];
  /** Variável sendo editada (null = criar nova). */
  editing: Variable | null;
  /** Em quantos blocos a variável é usada (para impedir apagar). */
  usage: number;
  presetType?: DataType;
  /** `constValue` só vem quando é uma constante; `dims` quando é vetor ou matriz. */
  onSave(name: string, type: DataType, constValue?: Expr, dims?: number[]): void;
  onDelete?(): void;
  onClose(): void;
}

/** Criar ou editar variável: nome (único lugar com teclado do celular) e tipo. */
export function VariableSheet({ variables, editing, usage, presetType, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<DataType>(editing?.type ?? presetType ?? 'inteiro');
  const [touched, setTouched] = useState(editing !== null);
  const [isConst, setIsConst] = useState(editing?.constValue !== undefined);
  const [constValue, setConstValue] = useState<Expr | null>(editing?.constValue ?? null);
  const [editingValue, setEditingValue] = useState(false);
  const nameId = useId();
  const issue = checkVariableName(name, variables, editing?.id);
  const showIssue = issue && (touched || name !== '');
  const [shape, setShape] = useState<'single' | 'vector' | 'matrix'>(!editing?.dims ? 'single' : editing.dims.length === 1 ? 'vector' : 'matrix');
  const [size, setSize] = useState(editing?.dims?.length === 1 ? editing.dims[0]! : 5);
  const [rows, setRows] = useState(editing?.dims?.length === 2 ? editing.dims[0]! : 3);
  const [cols, setCols] = useState(editing?.dims?.length === 2 ? editing.dims[1]! : 3);
  const missingValue = shape === 'single' && isConst && !constValue;
  const vars = useMemo(() => varLookup(variables), [variables]);

  const save = () => {
    setTouched(true);
    if (issue || missingValue) return;
    if (shape === 'vector') onSave(name, type, undefined, [size]);
    else if (shape === 'matrix') onSave(name, type, undefined, [rows, cols]);
    else onSave(name, type, isConst && constValue ? constValue : undefined);
  };

  const stepper = (label: string, value: number, set: (n: number) => void, max: number) => (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="stepper">
        <button type="button" className="key key--alt" aria-label={`Diminuir ${label}`} disabled={value <= 1} onClick={() => set(value - 1)}>
          −
        </button>
        <output className="stepper__value" aria-live="polite">
          {value}
        </output>
        <button type="button" className="key key--alt" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
    </div>
  );

  return (
    <Sheet
      label={editing ? `Editar variável ${editing.name}` : 'Nova variável'}
      onClose={onClose}
      dirty={name !== (editing?.name ?? '') || type !== (editing?.type ?? presetType ?? 'inteiro') || isConst !== (editing?.constValue !== undefined) || constValue !== (editing?.constValue ?? null) || shape !== (!editing?.dims ? 'single' : editing.dims.length === 1 ? 'vector' : 'matrix')}
    >
      <PanelHeader title={editing ? 'Editar variável' : 'Nova variável'} onClose={onClose} onDone={save} doneDisabled={issue !== null || missingValue} />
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

        <fieldset className="field">
          <legend className="field__label">Guarda</legend>
          <div className="seg seg--3" role="radiogroup" aria-label="Quantos valores a variável guarda">
            {(
              [
                ['single', 'Um valor'],
                ['vector', 'Vetor'],
                ['matrix', 'Matriz'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={shape === k} className={`seg__btn${shape === k ? ' is-on' : ''}`} onClick={() => setShape(k)}>
                {label}
              </button>
            ))}
          </div>
          {shape === 'vector' && (
            <>
              {stepper('Tamanho', size, setSize, MAX_VECTOR)}
              <p className="field__hint">
                Posições de 0 até {size - 1}. No código: <code>{`${name || 'v'}[${size}]`}</code>
              </p>
            </>
          )}
          {shape === 'matrix' && (
            <>
              <div className="field-row">
                {stepper('Linhas', rows, setRows, MAX_MATRIX_SIDE)}
                {stepper('Colunas', cols, setCols, MAX_MATRIX_SIDE)}
              </div>
              <p className="field__hint">
                Linha de 0 até {rows - 1}, coluna de 0 até {cols - 1}. No código: <code>{`${name || 'm'}[${rows}][${cols}]`}</code>
              </p>
            </>
          )}
        </fieldset>

        <div className="field" hidden={shape !== 'single'}>
          <button type="button" role="switch" aria-checked={isConst} className="switch-row" onClick={() => setIsConst((c) => !c)}>
            <span className="switch-row__text">
              Constante
              <small>Um valor fixo que o programa não muda (ex.: PI = 3.14, MEDIA_MINIMA = 7).</small>
            </span>
            <span className="switch" aria-hidden="true" />
          </button>
          {isConst && (
            <>
              <span className="field__label">Valor</span>
              <button type="button" className={`expr-field${constValue ? '' : ' is-empty'}`} onClick={() => setEditingValue(true)}>
                {constValue ? <code>{formatExpr(constValue, vars)}</code> : <span>Toque para escolher o valor</span>}
              </button>
            </>
          )}
        </div>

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
      {editingValue && (
        <ExpressionKeyboard
          title={`Valor da constante ${name || ''}`.trim()}
          prefix={name ? `${name} =` : undefined}
          variables={[]}
          initial={constValue}
          expect={{ mode: 'assign', type, name: name || 'a constante' }}
          onDone={(e) => {
            setConstValue(e);
            setEditingValue(false);
          }}
          onCancel={() => setEditingValue(false)}
        />
      )}
      <PanelFooter onDone={save} disabled={issue !== null || missingValue} />
    </Sheet>
  );
}
