import { useId, useState } from 'react';
import { PanelHeader, Sheet } from '../editor/Sheet';

export const MAX_PROGRAM_NAME = 40;

interface Props {
  title?: string;
  initial: string;
  onSave(name: string): void;
  onClose(): void;
}

/** Dar ou trocar o nome de um programa. */
export function RenameSheet({ title = 'Nome do programa', initial, onSave, onClose }: Props) {
  const [name, setName] = useState(initial);
  const id = useId();
  const clean = name.trim();
  const error = clean === '' ? 'Dê um nome ao programa.' : null;

  const save = () => {
    if (!error) onSave(clean);
  };

  return (
    <Sheet label={title} onClose={onClose}>
      <PanelHeader title={title} onClose={onClose} onDone={save} doneDisabled={error !== null} />
      <div className="panel__body">
        <div className="field">
          <label className="field__label" htmlFor={id}>
            Nome
          </label>
          <input
            id={id}
            className={`input${error ? ' has-error' : ''}`}
            value={name}
            maxLength={MAX_PROGRAM_NAME}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              // preventDefault: sem ele, o mesmo Enter "clica" no botão que recebe o foco ao fechar.
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
            }}
            data-autofocus
            enterKeyHint="done"
            autoComplete="off"
          />
          <p className={`field__hint${error ? ' is-error' : ''}`}>{error ?? `Até ${MAX_PROGRAM_NAME} letras. Ex.: Tabuada do 7`}</p>
        </div>
      </div>
    </Sheet>
  );
}
