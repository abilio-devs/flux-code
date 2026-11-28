import { useEffect, useMemo, useRef, useState } from 'react';
import type { Program } from '../core/ast';
import { Execution, isArrayCell } from '../core/interpreter';
import { literalValue } from '../core/values';
import { validateProgram } from '../core/validate';
import { FlowChart, type ActiveTone } from '../flow/FlowChart';
import { layoutWorkspace } from '../flow/layout';
import { ConsoleView } from './ConsoleView';
import { InputPanel } from './InputPanel';
import { TraceTable } from './TraceTable';
import { ProgramsButton } from '../programs/ProgramsButton';
import './run.css';

const SPEEDS = [
  { label: 'Devagar', ms: 1500 },
  { label: 'Normal', ms: 700 },
  { label: 'Rápido', ms: 200 },
  /** Sem animação: roda até o fim (ou até um Leia). */
  { label: 'Na hora', ms: 0 },
] as const;

type View = 'console' | 'mesa';

interface Props {
  program: Program;
  /** A execução mora no App: trocar de aba (ver o Código) não perde onde o programa parou. */
  exec: Execution;
  onExec(exec: Execution): void;
  speed: number;
  onSpeed(speed: number): void;
  onGoToEditor(): void;
  onOpenList(): void;
}


/** Tela "Executar": fluxograma com o bloco atual, explicação do passo, console e teste de mesa. */
export function RunScreen({ program, exec, onExec: setExec, speed, onSpeed: setSpeed, onGoToEditor, onOpenList }: Props) {
  const issues = useMemo(() => validateProgram(program), [program]);
  const workspace = useMemo(() => layoutWorkspace(program), [program]);
  // A Execution muda por dentro; `version` só serve para redesenhar a tela.
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  // Sair da aba pausa (o timer some junto com a tela); a execução continua guardada no App.
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>('console');

  // Execução automática: um passo a cada `ms`; "Na hora" roda vários passos por vez.
  useEffect(() => {
    if (!playing) return;
    if (exec.finished) {
      setPlaying(false);
      return;
    }
    if (exec.status === 'input') return;
    const ms = SPEEDS[speed]!.ms;
    const timer = setTimeout(() => {
      if (ms === 0) {
        const until = performance.now() + 30;
        while (!exec.finished && exec.status !== 'input' && performance.now() < until) exec.step();
      } else {
        exec.step();
      }
      bump();
    }, ms);
    return () => clearTimeout(timer);
  }, [playing, exec, speed, version]);

  // O Leia precisa do console aberto para o aluno ver a pergunta. Depois do Leia,
  // volta para a aba que o aluno tinha escolhido (ex.: o teste de mesa).
  const waiting = exec.status === 'input';
  const viewBeforeInput = useRef<View | null>(null);
  useEffect(() => {
    if (waiting) {
      setView((v) => {
        viewBeforeInput.current = v;
        return 'console';
      });
    } else if (viewBeforeInput.current) {
      setView(viewBeforeInput.current);
      viewBeforeInput.current = null;
    }
  }, [waiting]);

  const restart = () => {
    setExec(new Execution(program));
    setPlaying(false);
  };

  const play = () => {
    if (exec.finished) {
      const fresh = new Execution(program);
      fresh.step();
      setExec(fresh);
      setPlaying(true);
      return;
    }
    if (exec.status === 'ready') {
      exec.step();
      bump();
    }
    setPlaying(true);
  };

  const stepOnce = () => {
    setPlaying(false);
    exec.step();
    bump();
  };

  const submit = (text: string) => {
    const err = exec.submitInput(text);
    bump();
    return err;
  };

  if (issues.length > 0) {
    return (
      <div className="run">
        <TopBar title={program.name} onOpenList={onOpenList} />
        <div className="run__blocked">
          <p className="status status--err">
            {issues.length === 1
              ? 'O programa tem 1 problema. Arrume antes de executar.'
              : `O programa tem ${issues.length} problemas. Arrume antes de executar.`}
          </p>
          <p className="field__hint">{issues[0]!.message}</p>
          <button type="button" className="btn btn--primary" onClick={onGoToEditor}>
            Arrumar no Montar
          </button>
        </div>
      </div>
    );
  }

  const tone: ActiveTone = exec.status === 'error' ? 'error' : exec.status === 'done' ? 'done' : 'run';
  const lines = exec.current?.lines ?? ['Toque em Executar para rodar o programa, ou em Passo para ir um bloco de cada vez.'];
  // Mensagens (começo, fim, erro, esperando o Leia) em texto normal; o resto é código.
  const kind = exec.current?.kind;
  const plainText = exec.status === 'error' || exec.status === 'ready' || exec.status === 'input' || kind === 'start' || kind === 'end';
  const speedInfo = SPEEDS[speed]!;
  const isRunning = playing && !exec.finished;

  return (
    <div className="run">
      <TopBar title={program.name} onOpenList={onOpenList} />

      <div className="run__flow">
        <FlowChart workspace={workspace} activeKey={exec.current?.nodeKey ?? null} activeTone={tone} activeBranch={exec.status === 'error' ? undefined : exec.current?.branch} activeCase={exec.status === 'error' ? undefined : exec.current?.caseIndex} />
      </div>

      <section className={`run__explain run__explain--${exec.status}`} aria-live="polite" aria-label="O que aconteceu neste passo">
        <span className="run__explain-step">
          {exec.status === 'error' ? 'Erro' : exec.status === 'done' ? 'Fim' : exec.stepCount > 0 ? `Passo ${exec.stepCount}` : 'Pronto'}
        </span>
        <div className="run__explain-lines">
          {lines.map((l, i) => (
            <span key={i} className={plainText ? 'run__explain-text' : 'run__explain-code'}>
              {i > 0 && <span className="run__arrow" aria-hidden="true">→ </span>}
              {l}
            </span>
          ))}
        </div>
      </section>

      {exec.callStack.length > 1 && !exec.finished && (
        <div className="run__stack" aria-label="Pilha de chamadas">
          <span>Dentro de:</span>
          {exec.callStack.map((name, i) => (
            <span key={i}>
              {i > 0 && '→ '}
              <code>{name}</code>
            </span>
          ))}
        </div>
      )}

      <section className={`run__bottom${waiting ? ' is-input' : ''}`}>
        <div className="run__tabs" role="tablist" aria-label="Resultado">
          <button type="button" role="tab" aria-selected={view === 'console'} className={view === 'console' ? 'is-on' : ''} onClick={() => setView('console')}>
            Console
          </button>
          <button type="button" role="tab" aria-selected={view === 'mesa'} className={view === 'mesa' ? 'is-on' : ''} onClick={() => setView('mesa')}>
            Teste de mesa
          </button>
        </div>
        {view === 'console' && <LastValues exec={exec} />}
        {view === 'console' ? <ConsoleView exec={exec} version={version} /> : <TraceTable exec={exec} version={version} />}
        {waiting && exec.input && view === 'console' && <InputPanel key={`${exec.stepCount}-${exec.input.blockId}`} request={exec.input} onSubmit={submit} />}
      </section>
      {/* Controles sempre no pé da tela: o Passo não foge do dedo quando o Leia abre o teclado. */}
      <div className="run__controls" role="toolbar" aria-label="Controles da execução">
        <button type="button" className="icon-btn run__ctl" aria-label="Recomeçar do início" onClick={restart} disabled={exec.status === 'ready'}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8.5" />
            <path d="M4 4v4.5h4.5" />
          </svg>
        </button>
        <button type="button" className="btn btn--soft run__step" onClick={stepOnce} disabled={exec.finished || waiting}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <path d="M6 5l9 7-9 7z" />
            <path d="M18 5v14" />
          </svg>
          Passo
        </button>
        <button type="button" className="btn btn--primary run__play" onClick={isRunning ? () => setPlaying(false) : play} disabled={waiting && !isRunning}>
          {isRunning ? (
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="fill-icon">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="fill-icon">
              <path d="M7 5l12 7-12 7z" />
            </svg>
          )}
          {isRunning ? 'Pausar' : exec.finished ? 'De novo' : exec.status === 'ready' ? 'Executar' : 'Continuar'}
        </button>
        <button
          type="button"
          className="run__speed"
          aria-label={`Velocidade: ${speedInfo.label}. Toque para mudar.`}
          onClick={() => setSpeed((speed + 1) % SPEEDS.length)}
        >
          <span className="run__speed-label">velocidade</span>
          <span className="run__speed-value">{speedInfo.label}</span>
        </button>
      </div>

    </div>
  );
}

function TopBar({ title, onOpenList }: { title: string; onOpenList(): void }) {
  return (
    <header className="topbar">
      <ProgramsButton onClick={onOpenList} />
      <div className="topbar__title">
        <h1>{title}</h1>
        <span>Executar o programa</span>
      </div>
    </header>
  );
}

/**
 * Faixa com o valor atual de cada variável (a última linha do teste de mesa),
 * para ver "digitei 8" e "n1 = 8" juntos sem trocar de aba. A que acabou de mudar fica destacada.
 */
function LastValues({ exec }: { exec: Execution }) {
  const row = exec.rows[exec.rows.length - 1];
  if (!row) return null;
  return (
    <p className="run__values" aria-label="Valores das variáveis agora">
      {row.values.map((val, i) => {
        if (!val || isArrayCell(val)) return null;
        const col = exec.columns[i]!;
        return (
          <span key={col.variable.id} className={i === row.changedIndex ? 'is-changed' : undefined}>
            <code>{col.variable.name}</code> = {literalValue(val)}
          </span>
        );
      })}
    </p>
  );
}
