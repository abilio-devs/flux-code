import { useEffect, useId, useRef, useState } from 'react';
import type { InputRequest } from '../core/interpreter';

interface Props {
  request: InputRequest;
  /** Devolve a mensagem de erro se o valor não serve, ou null se foi aceito. */
  onSubmit(text: string): string | null;
}

/**
 * Entrada do Leia. Números: teclado numérico do próprio app (sem o teclado do
 * celular). Verdadeiro/falso: dois botões. Só texto usa o teclado do celular.
 */
export function InputPanel({ request, onSubmit }: Props) {
  const [error, setError] = useState<string | null>(null);
  const send = (text: string) => setError(onSubmit(text));
  const title = (
    <p className="input-panel__title">
      Leia <code>{request.varName}</code> <span className="input-panel__type">{request.type}</span>
    </p>
  );

  return (
    <div className="input-panel" role="group" aria-label={`Digite um valor para ${request.varName}`}>
      {title}
      {request.type === 'inteiro' || request.type === 'real' ? (
        <NumberPad decimal={request.type === 'real'} onSend={send} onChange={() => setError(null)} />
      ) : request.type === 'logico' ? (
        <div className="input-panel__bools">
          <button type="button" className="key key--bool" onClick={() => send('verdadeiro')}>
            verdadeiro
          </button>
          <button type="button" className="key key--bool" onClick={() => send('falso')}>
            falso
          </button>
        </div>
      ) : (
        <TextEntry single={request.type === 'caracter'} onSend={send} onChange={() => setError(null)} />
      )}
      {error && (
        <p className="input-panel__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function NumberPad({
  decimal,
  onSend,
  onChange,
  sendLabel = 'Enviar',
}: {
  decimal: boolean;
  onSend(t: string): void;
  onChange(): void;
  /** Texto do botão de confirmar ("Enviar" no Leia; "Pôr" ao montar um caso do Escolha). */
  sendLabel?: string;
}) {
  const [text, setText] = useState('');
  // Ref atualizada na hora: um Enter logo depois de um número precisa ver o número.
  const textRef = useRef(text);

  const edit = (change: (t: string) => string) => {
    const next = change(textRef.current);
    textRef.current = next;
    setText(next);
    onChange();
  };
  const press = (key: string) => {
    switch (key) {
      case 'BK':
        edit((t) => t.slice(0, -1));
        break;
      case 'SIGN':
        edit((t) => (t.startsWith('-') ? t.slice(1) : `-${t}`));
        break;
      case ',':
        edit((t) => (t.includes(',') ? t : `${t === '' || t === '-' ? `${t}0` : t},`));
        break;
      default:
        edit((t) => (t.length >= 15 ? t : t + key));
    }
  };

  // Teclado físico (no computador): números, vírgula/ponto, menos, apagar e Enter.
  const pressRef = useRef(press);
  pressRef.current = press;
  const sendRef = useRef(onSend);
  sendRef.current = onSend;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) pressRef.current(e.key);
      else if ((e.key === ',' || e.key === '.') && decimal) pressRef.current(',');
      else if (e.key === '-') pressRef.current('SIGN');
      else if (e.key === 'Backspace') pressRef.current('BK');
      else if (e.key === 'Enter') sendRef.current(textRef.current);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [decimal]);

  const digit = (d: string) => (
    <button key={d} type="button" className="key key--num" onClick={() => press(d)}>
      {d}
    </button>
  );

  return (
    <>
      <output className={`input-panel__value${text ? '' : ' is-empty'}`} aria-live="polite">
        {text || (decimal ? 'ex.: 7,5' : 'ex.: 7')}
      </output>
      <div className="input-pad">
        {['7', '8', '9'].map(digit)}
        <button type="button" className="key key--alt" aria-label="Apagar" onClick={() => press('BK')}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M21 5H9l-6 7 6 7h12a1 1 0 001-1V6a1 1 0 00-1-1z" />
            <path d="M17 9.5l-5 5M12 9.5l5 5" />
          </svg>
        </button>
        {['4', '5', '6'].map(digit)}
        <button type="button" className="key key--alt" aria-label="Trocar o sinal (positivo ou negativo)" onClick={() => press('SIGN')}>
          + / −
        </button>
        {['1', '2', '3'].map(digit)}
        <button
          type="button"
          className="key key--alt"
          aria-label="vírgula"
          onClick={() => press(',')}
          disabled={!decimal}
          title={decimal ? undefined : 'Inteiro não tem vírgula'}
        >
          ,
        </button>
        <button type="button" className="key key--num input-pad__zero" onClick={() => press('0')}>
          0
        </button>
        <button type="button" className="key key--accent input-pad__send" onClick={() => onSend(text)} disabled={text === '' || text === '-'}>
          {sendLabel}
        </button>
      </div>
    </>
  );
}

function TextEntry({ single, onSend, onChange }: { single: boolean; onSend(t: string): void; onChange(): void }) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="input-panel__text">
      <label htmlFor={id} className="sr-only">
        {single ? 'Um caractere' : 'Texto'}
      </label>
      <input
        id={id}
        ref={ref}
        className="input"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSend(text);
          }
        }}
        placeholder={single ? 'uma letra, ex.: S' : 'ex.: Ana'}
        enterKeyHint="send"
        autoComplete="off"
      />
      <button type="button" className="btn btn--primary" onClick={() => onSend(text)}>
        Enviar
      </button>
    </div>
  );
}
