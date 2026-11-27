import { useEffect, useRef } from 'react';
import type { Execution } from '../core/interpreter';

/** O console: o que o programa escreveu (Escreva) e o que o aluno digitou (Leia). */
export function ConsoleView({ exec, version }: { exec: Execution; version: number }) {
  const ref = useRef<HTMLDivElement>(null);

  // Sempre mostra a última linha.
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [version, exec]);

  const lines = exec.console;
  const empty = lines.length === 1 && lines[0]!.length === 0;
  // A última linha vazia só aparece se o programa ainda pode escrever nela.
  const shown = lines.length > 1 && lines[lines.length - 1]!.length === 0 && exec.status !== 'input' ? lines.slice(0, -1) : lines;

  return (
    <div className="console" ref={ref} role="log" aria-label="Console">
      {exec.droppedLines > 0 && <p className="console__note">As {exec.droppedLines} primeiras linhas foram escondidas.</p>}
      {empty && exec.status === 'ready' && <p className="console__note">O que o programa escrever aparece aqui.</p>}
      {!empty &&
        shown.map((line, i) => (
          <div key={i + exec.droppedLines} className="console__line">
            {line.map((seg, j) => (
              <span key={j} className={seg.kind === 'in' ? 'console__in' : undefined}>
                {seg.text}
              </span>
            ))}
            {i === shown.length - 1 && exec.status === 'input' && <span className="console__cursor" aria-hidden="true" />}
            {line.length === 0 && ' '}
          </div>
        ))}
      {empty && exec.status === 'input' && (
        <div className="console__line">
          <span className="console__cursor" aria-hidden="true" />
        </div>
      )}
      {exec.status === 'done' && <p className="console__end">fim do programa</p>}
      {exec.status === 'error' && <p className="console__error">O programa parou por causa de um erro.</p>}
    </div>
  );
}
