import { mediaDasNotas } from './core/examples';
import { walkStatements } from './core/ast';
import { validateProgram } from './core/validate';
import './App.css';

/**
 * Tela provisória da Fase 1: só prova que o app sobe, funciona como PWA e que o
 * núcleo (árvore de blocos + validação) roda no navegador.
 * O editor de verdade chega na Fase 2.
 */
export function App() {
  const program = mediaDasNotas;
  const issues = validateProgram(program);
  const blockCount = [...walkStatements(program.body)].length;

  return (
    <div className="shell">
      <header className="topbar">
        <img src="/icone.svg" alt="" width={32} height={32} />
        <h1>Lógica em Fluxo</h1>
      </header>

      <main className="content">
        <section className="card">
          <h2>{program.name}</h2>
          <p className="muted">Programa de exemplo carregado na memória</p>
          <ul className="vars" aria-label="Variáveis">
            {program.variables.map((v) => (
              <li key={v.id}>
                <code>{v.name}</code> <span>{v.type}</span>
              </li>
            ))}
          </ul>
          <p>
            {blockCount} blocos ·{' '}
            {issues.length === 0 ? (
              <span className="ok">nenhum problema encontrado</span>
            ) : (
              <span className="err">{issues.length} problema(s)</span>
            )}
          </p>
        </section>

        <p className="muted small">Fase 1 (fundação) · o editor de fluxograma chega na Fase 2.</p>
      </main>
    </div>
  );
}
