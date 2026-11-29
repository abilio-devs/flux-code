import { useEffect, useId, useRef, useState } from 'react';
import type { Expr } from '../core/ast';
import { parseInput } from '../core/values';
import { NumberPad } from '../run/InputPanel';
import { PanelHeader, Sheet } from './Sheet';

interface Props {
  type: 'inteiro' | 'caracter';
  onAdd(value: Expr): void;
  onClose(): void;
}

/**
 * Valor de um caso do Escolha. Inteiro: teclado numérico do app.
 * Caracter: o teclado do celular, com uma letra só (justificado: é texto livre).
 */
export function CaseValueSheet({ type, onAdd, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [char, setChar] = useState('');
  const charId = useId();
  const charRef = useRef<HTMLInputElement>(null);
  useEffect(() => charRef.current?.focus(), []);

  const sendInt = (text: string) => {
    const r = parseInput(text, 'inteiro', 'o caso');
    if (r.ok && r.value.type === 'inteiro') onAdd({ kind: 'int', value: r.value.v });
    else setError(r.ok ? 'Digite um número inteiro.' : r.message);
  };
  const sendChar = () => {
    if (Array.from(char).length === 1) onAdd({ kind: 'char', value: char });
    else setError('Digite uma letra, número ou símbolo só.');
  };

  return (
    <Sheet label="Valor do caso" onClose={onClose}>
      <PanelHeader title="Valor do caso" onClose={onClose} onDone={type === 'caracter' ? sendChar : undefined} doneLabel="Adicionar" />
      <div className="panel__body case-sheet">
        {type === 'inteiro' ? (
          <NumberPad decimal={false} onSend={sendInt} onChange={() => setError(null)} sendLabel="Pôr" />
        ) : (
          <div className="field">
            <label className="field__label" htmlFor={charId}>
              Um caractere
            </label>
            <input
              id={charId}
              ref={charRef}
              className="input input--code"
              value={char}
              maxLength={2}
              onChange={(e) => {
                setChar(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  sendChar();
                }
              }}
              placeholder="ex.: S"
              autoCapitalize="off"
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
        )}
        {error && (
          <p className="status status--err" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
