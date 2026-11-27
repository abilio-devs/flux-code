import { useEffect, useMemo, useRef, useState } from 'react';
import type { Program } from '../core/ast';
import { LANGUAGE_LABEL, codeText, generateCode, type CodeLanguage } from '../core/codegen';
import { validateProgram } from '../core/validate';
import { FlowChart } from '../flow/FlowChart';
import { layoutProgram } from '../flow/layout';
import { ProgramsButton } from '../programs/ProgramsButton';
import './code.css';

const LANGUAGES: CodeLanguage[] = ['portugol', 'python', 'cpp'];

interface Props {
  program: Program;
  language: CodeLanguage;
  onLanguage(language: CodeLanguage): void;
  onGoToEditor(): void;
  onOpenList(): void;
}

type CopyState = 'idle' | 'ok' | 'fail';

/**
 * Tela "Código": o mesmo programa em Portugol, Python e C++. Tocar num bloco
 * destaca as linhas dele; tocar numa linha destaca o bloco.
 */
export function CodeScreen({ program, language, onLanguage, onGoToEditor, onOpenList }: Props) {
  const layout = useMemo(() => layoutProgram(program), [program]);
  const issues = useMemo(() => validateProgram(program), [program]);
  const code = useMemo(() => generateCode(language, program), [language, program]);
  const [selected, setSelected] = useState<string | null>(null);
  const [copy, setCopy] = useState<CopyState>('idle');
  const codeRef = useRef<HTMLDivElement>(null);
  /** Quem mudou a seleção: o código só rola sozinho quando foi o fluxograma. */
  const fromFlow = useRef(false);

  // Rola o código até a primeira linha do bloco escolhido no fluxograma.
  useEffect(() => {
    const box = codeRef.current;
    if (!box || !selected || !fromFlow.current) return;
    const first = box.querySelector<HTMLElement>('.code__line.is-on');
    if (!first) return;
    const top = first.offsetTop;
    if (top < box.scrollTop || top + first.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTo({ top: Math.max(0, top - 24), behavior: 'smooth' });
    }
  }, [selected, language]);

  useEffect(() => {
    if (copy === 'idle') return;
    const t = setTimeout(() => setCopy('idle'), 2500);
    return () => clearTimeout(t);
  }, [copy]);

  const select = (id: string, origin: 'flow' | 'code') => {
    fromFlow.current = origin === 'flow';
    setSelected((cur) => (cur === id ? null : id));
  };

  const copyCode = async () => {
    const text = codeText(code);
    try {
      await navigator.clipboard.writeText(text);
      setCopy('ok');
    } catch {
      // Sem a API da área de transferência (celular antigo, página sem https): jeito antigo.
      setCopy(copyWithTextarea(text) ? 'ok' : 'fail');
    }
  };

  const digits = String(code.lines.length).length;

  return (
    <div className="code-screen">
      <header className="topbar">
        <ProgramsButton onClick={onOpenList} />
        <div className="topbar__title">
          <h1>{program.name}</h1>
          <span>Código gerado</span>
        </div>
        <button type="button" className="btn btn--soft code-screen__copy" onClick={copyCode}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V6a2 2 0 012-2h9" />
          </svg>
          Copiar
        </button>
      </header>

      <div className="code-screen__flow">
        <FlowChart layout={layout} activeKey={selected} actionLabel="Ver no código" onSelectBlock={(id) => select(id, 'flow')} />
      </div>

      <section className="code-screen__panel" aria-label={`Código em ${LANGUAGE_LABEL[language]}`}>
        <div className="code-screen__tabs" role="tablist" aria-label="Linguagem">
          {LANGUAGES.map((l) => (
            <button key={l} type="button" role="tab" aria-selected={l === language} className={l === language ? 'is-on' : ''} onClick={() => onLanguage(l)}>
              {LANGUAGE_LABEL[l]}
            </button>
          ))}
        </div>

        {issues.length > 0 && (
          <div className="code-screen__issues">
            <p className="status status--warn">
              O programa tem {issues.length === 1 ? '1 problema' : `${issues.length} problemas`}: este código não vai funcionar até você arrumar.
            </p>
            <button type="button" className="btn btn--small btn--soft" onClick={onGoToEditor}>
              Arrumar no Montar
            </button>
          </div>
        )}

        <div className="code" ref={codeRef}>
          <div className="code__lines">
            {code.lines.map((line, i) => {
              const on = line.blockId !== null && line.blockId === selected;
              const cls = `code__line${line.dim ? ' is-dim' : ''}${on ? ' is-on' : ''}`;
              const content = (
                <>
                  <span className="code__n" aria-hidden="true">
                    {String(i + 1).padStart(digits, ' ')}
                  </span>
                  <span className="code__text">{line.text || ' '}</span>
                </>
              );
              const blockId = line.blockId;
              return blockId ? (
                <button key={i} type="button" className={cls} onClick={() => select(blockId, 'code')} aria-pressed={on}>
                  {content}
                </button>
              ) : (
                <div key={i} className={cls}>
                  {content}
                </div>
              );
            })}
          </div>
          {code.notes.length > 0 && (
            <ul className="code__notes" aria-label="Atenção">
              {code.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          {!selected && <p className="code__hint">Toque num bloco ou numa linha para ver a ligação entre eles.</p>}
        </div>
      </section>

      {copy !== 'idle' && (
        <p className={`toast${copy === 'fail' ? ' toast--err' : ''}`} role="status">
          {copy === 'ok' ? `Código em ${LANGUAGE_LABEL[language]} copiado!` : 'Não deu para copiar. Toque e segure no código para selecionar.'}
        </p>
      )}
    </div>
  );
}

function copyWithTextarea(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}
