import { useReducer, useState, type ReactNode } from 'react';
import { mediaDasNotas } from './core/examples';
import { EditorScreen } from './editor/EditorScreen';
import { historyReducer, initHistory } from './editor/history';
import { RunScreen } from './run/RunScreen';
import { CodeScreen } from './code/CodeScreen';
import type { CodeLanguage } from './core/codegen';
import './App.css';

type Tab = 'montar' | 'executar' | 'codigo';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'montar',
    label: 'Montar',
    icon: (
      <>
        <rect x="3" y="3" width="8" height="6" rx="1.5" />
        <rect x="13" y="15" width="8" height="6" rx="1.5" />
        <path d="M7 9v3h10v3" />
      </>
    ),
  },
  { id: 'executar', label: 'Executar', icon: <path d="M7 5l12 7-12 7z" /> },
  { id: 'codigo', label: 'Código', icon: <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" /> },
];

/**
 * Casca do app: guarda o programa (com desfazer/refazer) e troca entre as abas.
 * Por enquanto abre com o exemplo "Média das notas"; a lista de programas
 * salvos chega na Fase 5.
 */
export function App() {
  const [history, dispatch] = useReducer(historyReducer, mediaDasNotas, initHistory);
  const [tab, setTab] = useState<Tab>('montar');
  // Fica aqui (e não na tela Código) para a linguagem escolhida não se perder ao trocar de aba.
  const [language, setLanguage] = useState<CodeLanguage>('portugol');

  return (
    <div className="shell">
      <div className="shell__screen">
        {tab === 'montar' && <EditorScreen history={history} dispatch={dispatch} />}
        {tab === 'executar' && <RunScreen program={history.present} onGoToEditor={() => setTab('montar')} />}
        {tab === 'codigo' && (
          <CodeScreen program={history.present} language={language} onLanguage={setLanguage} onGoToEditor={() => setTab('montar')} />
        )}
      </div>
      <nav className="tabbar" aria-label="Telas">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tabbar__btn${tab === t.id ? ' is-on' : ''}`}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
              {t.icon}
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
