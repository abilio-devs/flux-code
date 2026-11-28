import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { InsertAt } from '../core/edit';
import { Shape } from './Shape';
import type { FlowLayout, FlowNode } from './layout';
import './flow.css';

const MIN_SCALE = 0.4;
const MAX_SCALE = 2;
const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

export type ActiveTone = 'run' | 'error' | 'done';

interface Props {
  layout: FlowLayout;
  selectedId?: string | null;
  /** Blocos com problema (borda vermelha). */
  errorIds?: ReadonlySet<string>;
  /** Sem esta função os blocos não são tocáveis (tela Executar). */
  onSelectBlock?(stmtId: string): void;
  /** Sem esta função os botões "+" não aparecem. */
  onInsert?(at: InsertAt): void;
  /** Mostra só os "+" aceitos (modo mover bloco). */
  insertFilter?(at: InsertAt): boolean;
  /** Modo mover bloco: os "+" ficam destacados. */
  moving?: boolean;
  /** Bloco em execução (chave do nó: id do bloco, `inicio` ou `fim`). A tela rola até ele. */
  activeKey?: string | null;
  activeTone?: ActiveTone;
  /** Resultado da condição do bloco ativo: destaca o rótulo Sim ou Não do caminho seguido. */
  activeBranch?: boolean;
  /** Escolha: número do caso seguido (-1 = outro). */
  activeCase?: number;
  /** Começo do nome do bloco para leitores de tela (o que tocar faz). */
  actionLabel?: string;
}

const NO_ERRORS: ReadonlySet<string> = new Set();

/**
 * Fluxograma com rolagem nativa (arrastar com um dedo) e zoom com pinça,
 * Ctrl+roda do mouse ou os botões −/+.
 */
export function FlowChart({ layout, selectedId = null, errorIds = NO_ERRORS, onSelectBlock, onInsert, activeKey = null, activeTone = 'run', activeBranch, activeCase, actionLabel = 'Editar bloco', insertFilter, moving = false }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(scale);
  const widthRef = useRef(layout.width);
  widthRef.current = layout.width;
  /** Ponto do conteúdo que deve ficar parado sob o dedo/centro durante o zoom. */
  const anchor = useRef<{ cx: number; cy: number; px: number; py: number } | null>(null);

  // Quando o conteúdo é mais estreito que a tela, ele fica centralizado (margem dos lados).
  const sideMargin = (s: number) => {
    const vp = viewportRef.current;
    return vp ? Math.max(0, (vp.clientWidth - widthRef.current * s) / 2) : 0;
  };

  const zoomTo = useRef((next: number, px?: number, py?: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const s = scaleRef.current;
    const target = clampScale(next);
    if (target === s) return;
    const x = px ?? vp.clientWidth / 2;
    const y = py ?? vp.clientHeight / 2;
    anchor.current = { cx: (vp.scrollLeft + x - sideMargin(s)) / s, cy: (vp.scrollTop + y) / s, px: x, py: y };
    scaleRef.current = target;
    setScale(target);
  }).current;

  // Ao abrir: se o fluxograma for mais largo que a tela, já começa ajustado à largura.
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp || widthRef.current <= vp.clientWidth) return;
    const fit = Math.max(0.7, clampScale(vp.clientWidth / widthRef.current));
    scaleRef.current = fit;
    setScale(fit);
  }, []);

  useLayoutEffect(() => {
    const vp = viewportRef.current;
    const a = anchor.current;
    if (!vp || !a) return;
    vp.scrollLeft = a.cx * scale + sideMargin(scale) - a.px;
    vp.scrollTop = a.cy * scale - a.py;
    anchor.current = null;
  }, [scale]);

  // Rola até o bloco em execução quando ele sai da parte visível.
  useEffect(() => {
    const vp = viewportRef.current;
    const n = activeKey ? layout.nodes.find((node) => node.key === activeKey) : undefined;
    if (!vp || !n) return;
    const s = scaleRef.current;
    const left = n.x * s + sideMargin(s);
    const top = n.y * s;
    const w = n.w * s;
    const h = n.h * s;
    const pad = 16;
    let x = vp.scrollLeft;
    let y = vp.scrollTop;
    if (top < y + pad || top + h > y + vp.clientHeight - pad) y = top - (vp.clientHeight - h) / 2;
    if (left < x + pad || left + w > x + vp.clientWidth - pad) x = left - (vp.clientWidth - w) / 2;
    if (x === vp.scrollLeft && y === vp.scrollTop) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    vp.scrollTo({ left: x, top: y, behavior: reduce ? 'auto' : 'smooth' });
    // sideMargin lê refs: não precisa estar nas dependências.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, layout]);

  // Rola até o bloco em execução quando ele sai da parte visível.
  useEffect(() => {
    const vp = viewportRef.current;
    const n = activeKey ? layout.nodes.find((node) => node.key === activeKey) : undefined;
    if (!vp || !n) return;
    const s = scaleRef.current;
    const left = n.x * s + sideMargin(s);
    const top = n.y * s;
    const w = n.w * s;
    const h = n.h * s;
    const pad = 16;
    let x = vp.scrollLeft;
    let y = vp.scrollTop;
    if (top < y + pad || top + h > y + vp.clientHeight - pad) y = top - (vp.clientHeight - h) / 2;
    if (left < x + pad || left + w > x + vp.clientWidth - pad) x = left - (vp.clientWidth - w) / 2;
    x = Math.max(0, x);
    y = Math.max(0, y);
    if (Math.abs(x - vp.scrollLeft) < 1 && Math.abs(y - vp.scrollTop) < 1) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    vp.scrollTo({ left: x, top: y, behavior: reduce ? 'auto' : 'smooth' });
  }, [activeKey, layout]);

  // Pinça (dois dedos) e Ctrl+roda. Listeners nativos porque precisam de preventDefault.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    let pinch: { dist: number; scale: number } | null = null;
    const touchInfo = (e: TouchEvent) => {
      const a = e.touches.item(0);
      const b = e.touches.item(1);
      if (!a || !b) return null;
      const r = vp.getBoundingClientRect();
      return {
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        x: (a.clientX + b.clientX) / 2 - r.left,
        y: (a.clientY + b.clientY) / 2 - r.top,
      };
    };
    const onStart = (e: TouchEvent) => {
      const t = touchInfo(e);
      if (t && e.touches.length === 2) pinch = { dist: t.dist, scale: scaleRef.current };
    };
    const onMove = (e: TouchEvent) => {
      const t = touchInfo(e);
      if (!pinch || !t || e.touches.length !== 2) return;
      e.preventDefault();
      zoomTo((pinch.scale * t.dist) / pinch.dist, t.x, t.y);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomTo(scaleRef.current * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top);
    };
    vp.addEventListener('touchstart', onStart, { passive: true });
    vp.addEventListener('touchmove', onMove, { passive: false });
    vp.addEventListener('touchend', onEnd);
    vp.addEventListener('touchcancel', onEnd);
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      vp.removeEventListener('touchstart', onStart);
      vp.removeEventListener('touchmove', onMove);
      vp.removeEventListener('touchend', onEnd);
      vp.removeEventListener('touchcancel', onEnd);
      vp.removeEventListener('wheel', onWheel);
    };
  }, [zoomTo]);

  /** Rótulo do caminho seguido pelo bloco ativo (Sim/Não ou o caso do Escolha). */
  const isTaken = (l: FlowLayout['labels'][number]) => {
    if (l.owner !== activeKey) return false;
    if (l.caseIndex !== undefined) return activeCase === l.caseIndex;
    return activeBranch !== undefined && (l.tone === 'yes') === activeBranch;
  };

  const sizer: CSSProperties = { width: layout.width * scale, height: layout.height * scale };
  const canvas: CSSProperties = { width: layout.width, height: layout.height, transform: `scale(${scale})` };

  return (
    <div className={`flow${moving ? ' flow--moving' : ''}`}>
      <div className="flow__viewport" ref={viewportRef}>
        <div className="flow__sizer" style={sizer}>
          <div className="flow__canvas" style={canvas}>
            <svg className="flow__edges" width={layout.width} height={layout.height} aria-hidden="true">
              <defs>
                <marker id="flow-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" className="flow__arrowhead" />
                </marker>
              </defs>
              {layout.edges.map((e, i) => (
                <polyline
                  key={i}
                  points={e.points.map(([x, y]) => `${x},${y}`).join(' ')}
                  markerEnd={e.arrow ? 'url(#flow-arrow)' : undefined}
                />
              ))}
            </svg>

            {layout.labels.map((l, i) => (
              <span key={i} className={`flow__label flow__label--${l.tone}${isTaken(l) ? ' is-taken' : ''}`} style={{ left: l.x, top: l.y }}>
                {l.text}
              </span>
            ))}

            {layout.nodes.map((n) => (
              <Node
                key={n.key}
                node={n}
                selected={n.stmtId !== null && n.stmtId === selectedId}
                error={n.stmtId !== null && errorIds.has(n.stmtId)}
                active={n.key === activeKey ? activeTone : null}
                actionLabel={actionLabel}
                onSelect={onSelectBlock}
              />
            ))}

            {onInsert && layout.inserts.filter((ins) => !insertFilter || insertFilter(ins.at)).map((ins) => (
              <button
                key={ins.key}
                type="button"
                className="flow__insert"
                style={{ left: ins.x, top: ins.y }}
                aria-label={moving ? 'Mover o bloco para cá' : 'Inserir bloco aqui'}
                onClick={() => onInsert(ins.at)}
              >
                <span className="flow__insert-dot">
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M6 1.5v9M1.5 6h9" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flow__zoom" role="group" aria-label="Zoom do fluxograma">
        <button type="button" aria-label="Diminuir zoom" onClick={() => zoomTo(scaleRef.current / 1.25)} disabled={scale <= MIN_SCALE}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <button type="button" className="flow__zoom-value" aria-label="Voltar o zoom para 100%" onClick={() => zoomTo(1)}>
          {Math.round(scale * 100)}%
        </button>
        <button type="button" aria-label="Aumentar zoom" onClick={() => zoomTo(scaleRef.current * 1.25)} disabled={scale >= MAX_SCALE}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>
    </div>
  );
}

interface NodeProps {
  node: FlowNode;
  selected: boolean;
  error: boolean;
  active: ActiveTone | null;
  actionLabel: string;
  onSelect?(id: string): void;
}

function Node({ node: n, selected, error, active, actionLabel, onSelect }: NodeProps) {
  const style: CSSProperties = { left: n.x, top: n.y, width: n.w, height: n.h };
  const cls = `flow__node flow__node--${n.shape}${selected ? ' is-selected' : ''}${error ? ' has-error' : ''}${active ? ` is-active is-active--${active}` : ''}`;
  const content = (
    <>
      <Shape shape={n.shape} w={n.w} h={n.h} />
      <span className="flow__text">
        <span className="flow__main">
          {n.title && <b>{n.title}</b>}
          {n.title && n.code && ' '}
          {n.code && <code>{n.code}</code>}
        </span>
        {n.sub && <span className="flow__sub">{n.sub}</span>}
      </span>
      {error && <span className="flow__badge" aria-hidden="true">!</span>}
    </>
  );
  if (n.stmtId === null || !onSelect) {
    return (
      <div className={cls} style={style} aria-current={active ? 'step' : undefined}>
        {content}
      </div>
    );
  }
  const id = n.stmtId;
  const label = [n.title, n.code, n.sub].filter(Boolean).join(' ') + (error ? ' (tem um problema)' : '');
  return (
    <button type="button" className={cls} style={style} aria-label={`${actionLabel}: ${label}`} onClick={() => onSelect(id)}>
      {content}
    </button>
  );
}
