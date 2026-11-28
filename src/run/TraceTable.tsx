import { useEffect, useRef } from 'react';
import { isArrayCell, type ArrayCell, type Execution } from '../core/interpreter';
import { literalValue } from '../core/values';

/**
 * Teste de mesa: uma linha por passo que mudou uma variável. A célula que
 * mudou fica destacada; as outras repetem o valor que a variável tinha.
 */
export function TraceTable({ exec, version }: { exec: Execution; version: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const columns = exec.columns;

  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [version, exec]);

  if (columns.length === 0) {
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
            {columns.map(({ variable: v, scope }) => (
              <th key={v.id} scope="col" className={scope ? 'trace__fn-col' : undefined}>
                <code>{v.name}</code>
                <span className="trace__type">{scope ? `em ${scope}` : v.type}</span>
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
                  <td key={columns[i]!.variable.id} className={i === row.changedIndex && !isArrayCell(val) ? 'is-changed' : undefined}>
                    {isArrayCell(val) ? <ArrayBoxes cell={val} changed={i === row.changedIndex ? row.changedCell : undefined} /> : val ? literalValue(val) : '—'}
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

/** Vetor como uma fileira de casinhas (matriz: uma fileira por linha). A que mudou fica destacada. */
function ArrayBoxes({ cell, changed }: { cell: ArrayCell; changed?: number }) {
  const cols = cell.dims[cell.dims.length - 1]!;
  const rows = cell.dims.length === 2 ? cell.dims[0]! : 1;
  return (
    <span className="trace__arr">
      {Array.from({ length: rows }, (_, r) => (
        <span key={r} className="trace__arr-row">
          {Array.from({ length: cols }, (_, c) => {
            const k = r * cols + c;
            const v = cell.items[k];
            return (
              <span key={c} className={`trace__box${k === changed ? ' is-changed' : ''}`} title={cell.dims.length === 2 ? `[${r}][${c}]` : `[${c}]`}>
                {v ? literalValue(v) : '·'}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
