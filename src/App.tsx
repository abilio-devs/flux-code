import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { CodeScreen } from './code/CodeScreen';
import { emptyProgram, newId, type Program } from './core/ast';
import type { CodeLanguage } from './core/codegen';
import type { Example } from './core/examples';
import { Execution } from './core/interpreter';
import { decodeBackup, decodeProgram, encodeBackup, readShareHash } from './core/share';
import { EditorScreen, type SaveState } from './editor/EditorScreen';
import { historyReducer, initHistory } from './editor/history';
import { ProgramsScreen } from './programs/ProgramsScreen';
import { ShareSheet } from './programs/ShareSheet';
import { RunScreen } from './run/RunScreen';
import { getLastOpened, openStore, setLastOpened, type ProgramStore, type StoredProgram } from './storage/programs';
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

interface Current {
  id: string;
  createdAt: number;
  /** Abriu agora como programa novo: a tela Montar já pede o nome. */
  askName: boolean;
}

interface Toast {
  text: string;
  tone: 'ok' | 'err';
  key: number;
}

/** Nome que ainda não existe na lista: "Novo programa", "Novo programa 2"... */
function freeName(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n++) if (!taken.includes(`${base} ${n}`)) return `${base} ${n}`;
}

/**
 * Casca do app: abre o programa (o último usado, um recebido por link ou um
 * escolhido em "Meus programas"), salva sozinho a cada mudança e troca as abas.
 */
export function App() {
  const [store, setStore] = useState<ProgramStore | null>(null);
  const [current, setCurrent] = useState<Current | null>(null);
  const [view, setView] = useState<'loading' | 'list' | 'program'>('loading');
  const [history, dispatch] = useReducer(historyReducer, emptyProgram(), initHistory);
  const [tab, setTab] = useState<Tab>('montar');
  // Fica aqui (e não na tela Código) para a linguagem escolhida não se perder ao trocar de aba.
  const [language, setLanguage] = useState<CodeLanguage>('portugol');
  const [sharing, setSharing] = useState<Program | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  // A execução fica aqui para não se perder ao trocar de aba (ex.: ir ver o Código no meio).
  const [exec, setExec] = useState<Execution | null>(null);
  const [speed, setSpeed] = useState(1);

  const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => setToast({ text, tone, key: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- Abrir programas ----

  /** O que já está gravado (para não regravar à toa). */
  const saved = useRef<Program | null>(null);

  const open = useCallback((rec: StoredProgram, askName = false) => {
    saved.current = rec.program;
    dispatch({ type: 'reset', program: rec.program });
    setCurrent({ id: rec.id, createdAt: rec.createdAt, askName });
    setLastOpened(rec.id);
    setSaveState('saved');
    setTab('montar');
    setView('program');
  }, []);

  /** Guarda um programa novo (criado, exemplo, cópia ou recebido) e abre. */
  const openNew = useCallback(
    async (s: ProgramStore, program: Program, askName = false) => {
      const now = Date.now();
      const rec: StoredProgram = { id: newId(), program, createdAt: now, updatedAt: now };
      await s.put(rec);
      open(rec, askName);
      return rec;
    },
    [open],
  );

  /** Links já recebidos nesta sessão (código → id salvo): o mesmo link não vira duas cópias. */
  const received = useRef(new Map<string, string>());

  /** Programa que chegou por link (#p=...). */
  const receive = useCallback(
    async (s: ProgramStore, code: string) => {
      // Tira o #p=... do endereço: recarregar a página não importa o programa de novo.
      window.history.replaceState(null, '', location.pathname + location.search);
      setSharing(null);
      const known = received.current.get(code);
      const existing = known ? await s.get(known) : undefined;
      if (existing) {
        open(existing);
        return true;
      }
      const program = await decodeProgram(code);
      if (!program) {
        showToast('Este link de programa está quebrado ou incompleto.', 'err');
        return false;
      }
      const names = (await s.list()).map((r) => r.program.name);
      const rec = await openNew(s, { ...program, name: freeName(program.name, names) });
      received.current.set(code, rec.id);
      showToast(`“${rec.program.name}” recebido e salvo em Meus programas.`);
      return true;
    },
    [open, openNew, showToast],
  );

  // Começo: link recebido > último programa aberto > lista.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = await openStore();
      if (cancelled) return;
      setStore(s);
      if (!s.persistent) setSaveState('memory');
      // App instalado: pede para o navegador não apagar os programas quando faltar espaço.
      if (s.persistent && window.matchMedia?.('(display-mode: standalone)').matches) void navigator.storage?.persist?.();
      const code = readShareHash(location.hash);
      if (code && (await receive(s, code))) return;
      const last = getLastOpened();
      const rec = last ? await s.get(last) : undefined;
      if (cancelled) return;
      if (rec) open(rec);
      else setView('list');
    })();
    return () => {
      cancelled = true;
    };
  }, [open, receive]);

  // Link aberto com o app já aberto (ex.: app instalado).
  useEffect(() => {
    if (!store) return;
    const onHash = () => {
      const code = readShareHash(location.hash);
      if (code) void receive(store, code);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [store, receive]);

  // O pedido de nome vale só para a primeira vez que a tela Montar abre.
  useEffect(() => {
    if (current?.askName) setCurrent({ ...current, askName: false });
  }, [current]);

  // ---- Salvar sozinho ----

  const program = history.present;
  const pending = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (!store || !current || program === saved.current) return;
    const write = async () => {
      pending.current = null;
      await store.put({ id: current.id, program, createdAt: current.createdAt, updatedAt: Date.now() });
      saved.current = program;
      setSaveState(store.persistent ? 'saved' : 'memory');
    };
    pending.current = write;
    if (store.persistent) setSaveState('saving');
    const t = setTimeout(() => void write(), 400);
    return () => clearTimeout(t);
  }, [program, store, current]);

  // Saindo do app (trocou de aplicativo, fechou a aba): grava na hora o que faltar.
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') void pending.current?.();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // ---- Ações da lista ----

  const goToList = async () => {
    await pending.current?.();
    setView('list');
  };

  const listNames = async () => (store ? (await store.list()).map((r) => r.program.name) : []);

  /** Criar programa leva um instante: toques rápidos demais criavam vários programas iguais. */
  const creating = useRef(false);
  const once = async (job: () => Promise<void>) => {
    if (creating.current) return;
    creating.current = true;
    try {
      await job();
    } finally {
      creating.current = false;
    }
  };

  const onNew = () =>
    once(async () => {
      if (!store) return;
      await pending.current?.();
      await openNew(store, emptyProgram(freeName('Novo programa', await listNames())), true);
    });

  const onOpenExample = (ex: Example) =>
    once(async () => {
      if (!store) return;
      await pending.current?.();
      await openNew(store, { ...structuredClone(ex.program), name: freeName(ex.program.name, await listNames()) });
    });

  const onOpen = async (rec: StoredProgram) => {
    await pending.current?.();
    if (current?.id === rec.id) {
      setView('program');
      return;
    }
    // Relê do banco: o registro da lista pode estar desatualizado.
    open((await store?.get(rec.id)) ?? rec);
  };

  const onRename = async (rec: StoredProgram, name: string) => {
    if (!store) return;
    if (current?.id === rec.id) {
      dispatch({ type: 'apply', update: (p) => ({ ...p, name }) });
      await store.put({ ...rec, program: { ...program, name }, updatedAt: Date.now() });
      return;
    }
    await store.put({ ...rec, program: { ...rec.program, name }, updatedAt: Date.now() });
  };

  const onDuplicate = async (rec: StoredProgram) => {
    if (!store) return;
    const source = current?.id === rec.id ? program : rec.program;
    const now = Date.now();
    await store.put({ id: newId(), program: { ...structuredClone(source), name: freeName(`${source.name} (cópia)`, await listNames()) }, createdAt: now, updatedAt: now });
    showToast('Cópia criada.');
  };

  const onDelete = async (rec: StoredProgram) => {
    if (!store) return;
    await store.remove(rec.id);
    if (current?.id === rec.id) {
      pending.current = null;
      saved.current = null;
      setCurrent(null);
      setLastOpened(null);
    }
    showToast(`“${rec.program.name}” apagado.`);
  };

  const onBackup = async () => {
    if (!store) return;
    await pending.current?.();
    const list = await store.list();
    const blob = new Blob([encodeBackup(list.map((r) => r.program))], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `flux-code-backup-${new Date().toLocaleDateString('sv-SE')}.json`; // sv-SE = AAAA-MM-DD na data local
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    showToast(`Backup com ${list.length} ${list.length === 1 ? 'programa' : 'programas'} salvo em Downloads.`);
  };

  const onRestore = async (file: File) => {
    if (!store) return;
    const result = file.size <= 5_000_000 ? decodeBackup(await file.text()) : null;
    if (!result) {
      showToast('Esse arquivo não é um backup do Flux Code.', 'err');
      return;
    }
    const names = await listNames();
    const now = Date.now();
    for (const [i, p] of result.programs.entries()) {
      const name = freeName(p.name, names);
      names.push(name);
      await store.put({ id: newId(), program: { ...p, name }, createdAt: now, updatedAt: now - i });
    }
    const n = result.programs.length;
    const extra = result.skipped > 0 ? ` ${result.skipped} com defeito ficaram de fora.` : '';
    showToast(`${n} ${n === 1 ? 'programa restaurado' : 'programas restaurados'}.${extra}`, n === 0 ? 'err' : 'ok');
  };

  // ---- Telas ----

  // Programa mudou (ou nunca rodou): começa uma execução nova.
  let runExec = exec;
  if (view === 'program' && (!exec || exec.program !== program)) {
    runExec = new Execution(program);
    setExec(runExec);
  }
  // Bloco em execução, para a tela Código destacar a linha (só enquanto o programa está rodando).
  const runningKey = runExec && (runExec.status === 'running' || runExec.status === 'input') ? (runExec.current?.nodeKey ?? null) : null;

  let screen: ReactNode = null;
  if (view === 'list' && store) {
    screen = (
      <ProgramsScreen
        store={store}
        currentId={current?.id ?? null}
        onBack={current ? () => setView('program') : null}
        onOpen={onOpen}
        onNew={onNew}
        onOpenExample={onOpenExample}
        onShare={setSharing}
        onRename={onRename}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        onBackup={onBackup}
        onRestore={onRestore}
      />
    );
  } else if (view === 'program' && current) {
    screen = (
      <>
        <div className="shell__screen">
          {tab === 'montar' && (
            <EditorScreen
              key={current.id}
              history={history}
              dispatch={dispatch}
              saveState={saveState}
              askName={current.askName}
              onOpenList={goToList}
              onShare={() => setSharing(program)}
            />
          )}
          {tab === 'executar' && runExec && (
            <RunScreen
              program={program}
              exec={runExec}
              onExec={setExec}
              speed={speed}
              onSpeed={setSpeed}
              onGoToEditor={() => setTab('montar')}
              onOpenList={goToList}
            />
          )}
          {tab === 'codigo' && (
            <CodeScreen
              program={program}
              language={language}
              onLanguage={setLanguage}
              runningKey={runningKey}
              onGoToRun={() => setTab('executar')}
              onGoToEditor={() => setTab('montar')}
              onOpenList={goToList}
            />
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
      </>
    );
  }

  return (
    <div className="shell">
      {screen}
      {sharing && <ShareSheet program={sharing} onClose={() => setSharing(null)} onToast={showToast} />}
      {toast && (
        <p key={toast.key} className={`toast${toast.tone === 'err' ? ' toast--err' : ''}`} role="status">
          {toast.text}
        </p>
      )}
    </div>
  );
}
