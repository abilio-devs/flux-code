import { useEffect, useRef } from 'react';
import type { Execution } from '../core/interpreter';
import { literalValue } from '../core/values';

/**
 * Teste de mesa: uma linha por passo que mudou uma variável. A célula que
 * mudou fica destacada; as outras repetem o valor que a variável tinha.
 */
export function TraceTable({ exec, version }: { exec: Execution; version: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const vars = exec.program.variables;

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [version, exec]);

  if (vars.length === 0) {
    return (
      <div className="trace" ref={ref}>
        <p className="console__note">Este programa não tem variáveis.</p>
      </div>
    );
  }

  return (
    <div className="trace" ref={ref}>
      {exec.droppedRows > 0 && <p className="console__note">Mostrando só as últimas {exec.rows.length} linhas.</p>}
      <table className="trace__table">
        <thead>
          <tr>
            <th scope="col" className="trace__n">
              Passo
            </th>
            <th scope="col" className="trace__block">
              Bloco
            </th>
            {vars.map((v) => (
              <th key={v.id} scope="col">
                <code>{v.name}</code>
                <span className="trace__type">{v.type}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {exec.rows.map((row, r) => {
            const last = r === exec.rows.length - 1;
            return (
              <tr key={row.n} className={last ? 'is-last' : undefined}>
                <td className="trace__n">{row.n}</td>
                <td className="trace__block">{row.label}</td>
                {row.values.map((val, i) => (
                  <td key={vars[i]!.id} className={i === row.changedIndex ? 'is-changed' : undefined}>
                    {val ? literalValue(val) : '—'}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {exec.rows.length === 0 && <p className="console__note">Cada vez que uma variável mudar de valor, aparece uma linha aqui.</p>}
    </div>
  );
}
