import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Props {
  /** Nome do painel para leitores de tela. */
  label: string;
  onClose(): void;
  /** `sheet`: sobe de baixo; `full`: ocupa a tela toda (teclado de fichas). */
  variant?: 'sheet' | 'full';
  children: ReactNode;
  /**
   * O aluno já mexeu no painel? Então tocar fora NÃO fecha (perderia o trabalho
   * sem aviso): o painel balança e lembra de usar o Pronto ou o X.
   */
  dirty?: boolean;
}

/**
 * Painel modal. Fecha com Esc ou tocando fora (no modo `sheet`).
 * Ao abrir, o foco vai para o painel; ao fechar, volta para onde estava.
 */
export function Sheet({ label, onClose, variant = 'sheet', children, dirty = false }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Guardado na renderização, antes de algum campo com autoFocus roubar o foco.
  const [previous] = useState(() => document.activeElement as HTMLElement | null);
  /** Quantas vezes tocou fora com o painel mexido (a `key` do aviso reinicia a animação). */
  const [nudges, setNudges] = useState(0);

  // Foco inicial: o elemento marcado com data-autofocus, ou o próprio painel.
  // (Não usar o autoFocus do React aqui: com StrictMode o efeito roda duas vezes e o perde.)
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const target = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
    target.focus();
    return () => previous?.focus?.();
  }, [previous]);

  return (
    <div
      className={`overlay overlay--${variant}`}
      onClick={(e) => {
        if (variant !== 'sheet' || e.target !== e.currentTarget) return;
        if (dirty) setNudges((n) => n + 1);
        else onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`panel panel--${variant}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          }
        }}
      >
        {variant === 'sheet' && <div className="panel__handle" aria-hidden="true" />}
        {nudges > 0 && (
          <p key={nudges} className="panel__nudge" role="alert">
            Para salvar, toque em <b>Pronto</b>. Para desistir, toque no <b>X</b>.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

/** Cabeçalho padrão dos painéis: fechar, título e botão Pronto. */
export function PanelHeader({
  title,
  icon,
  onClose,
  onDone,
  doneDisabled = false,
  doneLabel = 'Pronto',
}: {
  title: string;
  icon?: ReactNode;
  onClose(): void;
  onDone?(): void;
  doneDisabled?: boolean;
  doneLabel?: string;
}) {
  return (
    <div className="panel__header">
      <button type="button" className="icon-btn" aria-label="Fechar sem salvar" onClick={onClose}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <div className="panel__title">
        {icon}
        <h2>{title}</h2>
      </div>
      {onDone && (
        <button type="button" className="btn btn--primary" onClick={onDone} disabled={doneDisabled}>
          {doneLabel}
        </button>
      )}
    </div>
  );
}

/**
 * Pronto largo no pé do painel, ao alcance do polegar (o do cabeçalho continua
 * lá para quem já está olhando em cima). Fica grudado no fim mesmo com rolagem.
 */
export function PanelFooter({ onDone, disabled = false, label = 'Pronto' }: { onDone(): void; disabled?: boolean; label?: string }) {
  return (
    <div className="panel__footer">
      <button type="button" className="btn btn--primary btn--block" onClick={onDone} disabled={disabled}>
        {label}
      </button>
    </div>
  );
}
