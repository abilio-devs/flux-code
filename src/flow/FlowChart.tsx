import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { MAIN, snapToGrid } from '../core/ast';
import type { InsertAt } from '../core/edit';
import { Shape } from './Shape';
import { CARD_HEADER, type FlowLayout, type FlowNode, type Workspace, type WorkspaceCard } from './layout';
import './flow.css';

const MIN_SCALE = 0.4;
const MAX_SCALE = 2;
const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Toque longo para pegar um bloco (mais curto que isso é rolagem ou toque normal). */
const LONG_PRESS_MS = 380;
/** Se o dedo andar mais que isso antes do toque longo, é rolagem. */
const MOVE_TOLERANCE = 8;
/** Distância (px na tela) em que um "+" puxa o bloco como ímã. */
const MAGNET_RADIUS = 64;
/** Perto da borda, a área de trabalho rola sozinha durante o arrasto. */
const EDGE = 48;

export type ActiveTone = 'run' | 'error' | 'done';

interface Props {
  workspace: Workspace;
  selectedId?: string | null;
  /** Blocos com problema (borda vermelha). */
  errorIds?: ReadonlySet<string>;
  /** Blocos com aviso (selo amarelo): não impedem de executar. */
  warnIds?: ReadonlySet<string>;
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
  /** Arrastar bloco com o dedo: solta num "+" aceito. Sem esta função não dá para arrastar. */
  onDropBlock?(stmtId: string, at: InsertAt): void;
  canDrop?(stmtId: string, at: InsertAt): boolean;
  /** Arrastar cartão pelo cabeçalho (posição já encaixada na grade). */
  onMoveCard?(key: string, x: number, y: number): void;
  /** Botão "Organizar" (só aparece com mais de um cartão). */
  onArrange?(): void;
  /** Toque no cabeçalho do cartão (sem arrastar). */
  onCardClick?(key: string): void;
  /** Tocou num atalho do topo: o cartão passa a ser o ativo (as variáveis novas vão para ele). */
  onCardFocus?(key: string): void;
}

const NO_ERRORS: ReadonlySet<string> = new Set();

interface BlockDrag {
  stmtId: string;
  label: string;
  /** Dedo/mouse na tela. */
  x: number;
  y: number;
  target: { key: string; at: InsertAt } | null;
}

interface CardDrag {
  key: string;
  x: number;
  y: number;
}

/**
 * Área de trabalho: cartões com fluxogramas. Rolagem nativa (um dedo), zoom
 * (pinça, Ctrl+roda, botões), arrastar bloco (toque longo; encaixa no "+" mais
 * perto, como ímã) e arrastar cartão pelo cabeçalho (gruda na grade).
 */
export function FlowChart(props: Props) {
  const {
    workspace,
    selectedId = null,
    errorIds = NO_ERRORS,
    warnIds = NO_ERRORS,
    onSelectBlock,
    onInsert,
    activeKey = null,
    activeTone = 'run',
    activeBranch,
    activeCase,
    actionLabel = 'Editar bloco',
    insertFilter,
    moving = false,
    onDropBlock,
    canDrop,
    onArrange,
  } = props;
  const viewportRef = useRef<HTMLDivElement>(null);
  const sizerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(scale);
  const widthRef = useRef(workspace.width);
  widthRef.current = workspace.width;
  /** Ponto do conteúdo que deve ficar parado sob o dedo/centro durante o zoom. */
  const anchor = useRef<{ cx: number; cy: number; px: number; py: number } | null>(null);
  const [drag, setDrag] = useState<BlockDrag | null>(null);
  const [cardDrag, setCardDrag] = useState<CardDrag | null>(null);
  // Os listeners nativos leem sempre as props e o estado mais recentes por aqui.
  const live = useRef({ props, drag, cardDrag });
  live.current = { props, drag, cardDrag };

  /** Rola até o cartão (atalhos no topo: navegar sem pinça). */
  const goToCard = (card: WorkspaceCard) => {
    live.current.props.onCardFocus?.(card.key);
    const vp = viewportRef.current;
    if (!vp) return;
    const s = scaleRef.current;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    vp.scrollTo({ left: Math.max(0, card.x * s + sideMargin(s) - 12), top: Math.max(0, card.y * s), behavior: reduce ? 'auto' : 'smooth' });
  };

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

  // Ao abrir: se o primeiro cartão for mais largo que a tela, já começa ajustado à largura.
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    const first = workspace.cards[0];
    if (!vp || !first || first.w <= vp.clientWidth) return;
    const fit = Math.max(0.9, clampScale(vp.clientWidth / first.w));
    scaleRef.current = fit;
    setScale(fit);
    // Só na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const vp = viewportRef.current;
    const a = anchor.current;
    if (!vp || !a) return;
    vp.scrollLeft = a.cx * scale + sideMargin(scale) - a.px;
    vp.scrollTop = a.cy * scale - a.py;
    anchor.current = null;
  }, [scale]);

  // Quando o quadro muda de tamanho (ex.: o teclado do Leia abre), confere de novo se o bloco atual está à vista.
  const [viewportSize, setViewportSize] = useState(0);
  const lastViewportSize = useRef(0);
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setViewportSize(vp.clientHeight * 10_000 + vp.clientWidth));
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // Rola até o bloco em execução quando ele sai da parte visível.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !activeKey) return;
    let found: { card: WorkspaceCard; node: FlowNode } | null = null;
    for (const card of workspace.cards) {
      const node = card.layout.nodes.find((n) => n.key === activeKey);
      if (node) found = { card, node };
    }
    if (!found) return;
    const { card, node: n } = found;
    const s = scaleRef.current;
    const header = card.framed ? CARD_HEADER : 0;
    const left = (card.x + n.x) * s + sideMargin(s);
    const top = (card.y + header + n.y) * s + (workspace.cards.length > 1 && !moving ? NAV_SPACE : 0);
    const w = n.w * s;
    const h = n.h * s;
    const pad = 16;
    // A pílula do zoom fica no pé do quadro e os atalhos dos cartões no topo: nenhum dos dois pode cobrir o bloco.
    const navH = workspace.cards.length > 1 && !moving ? NAV_SPACE : 0;
    const usableH = Math.max(h, vp.clientHeight - 64 - navH);
    let x = vp.scrollLeft;
    let y = vp.scrollTop;
    if (top < y + navH + pad || top + h > y + navH + usableH - pad) y = top - navH - (usableH - h) / 2;
    if (left < x + pad || left + w > x + vp.clientWidth - pad) x = left - (vp.clientWidth - w) / 2;
    x = Math.max(0, x);
    y = Math.max(0, y);
    if (Math.abs(x - vp.scrollLeft) < 1 && Math.abs(y - vp.scrollTop) < 1) return;
    // Quando o quadro acabou de mudar de tamanho (ex.: o teclado do Leia abriu), pula direto:
    // a rolagem suave pode ser interrompida pela troca de layout e parar no meio.
    const resized = lastViewportSize.current !== viewportSize;
    lastViewportSize.current = viewportSize;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    vp.scrollTo({ left: x, top: y, behavior: reduce || resized ? 'auto' : 'smooth' });
    // sideMargin lê refs: não precisa estar nas dependências.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, workspace, viewportSize]);

  // Gestos: pinça e Ctrl+roda (zoom), arrastar bloco (toque longo ou mouse) e arrastar cartão.
  // Listeners nativos porque precisam de preventDefault (os do React são "passivos").
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    let pinch: { dist: number; scale: number } | null = null;
    /** Bloco pressionado, esperando o toque longo (ou o mouse andar). */
    let pending: { stmtId: string; x: number; y: number; timer: number } | null = null;
    /** Cartão sendo arrastado. */
    let card: { key: string; startX: number; startY: number; origX: number; origY: number } | null = null;
    let pointer = { x: 0, y: 0 };
    let raf = 0;
    let suppressClick = false;

    /** O "+" aceito mais perto do ponto da tela (ou null). */
    const findTarget = (stmtId: string, x: number, y: number): BlockDrag['target'] => {
      const { props: p } = live.current;
      // Medido no próprio conteúdo: já inclui rolagem, centralização e margens.
      const r = sizerRef.current?.getBoundingClientRect();
      if (!r) return null;
      const s = scaleRef.current;
      let best: BlockDrag['target'] = null;
      let bestDist = MAGNET_RADIUS;
      for (const c of p.workspace.cards) {
        const header = c.framed ? CARD_HEADER : 0;
        for (const ins of c.layout.inserts) {
          if (p.canDrop && !p.canDrop(stmtId, ins.at)) continue;
          const ix = r.left + (c.x + ins.x) * s;
          const iy = r.top + (c.y + header + ins.y) * s;
          const d = Math.hypot(ix - x, iy - y);
          if (d < bestDist) {
            bestDist = d;
            best = { key: ins.key, at: ins.at };
          }
        }
      }
      return best;
    };

    const labelOf = (stmtId: string) => {
      for (const c of live.current.props.workspace.cards) {
        const n = c.layout.nodes.find((node) => node.stmtId === stmtId);
        if (n) return [n.title, n.code].filter(Boolean).join(' ') || n.sub;
      }
      return '';
    };

    const autoScroll = () => {
      const d = live.current.drag;
      if (!d) return;
      const r = vp.getBoundingClientRect();
      let moved = false;
      if (pointer.y < r.top + EDGE) (vp.scrollTop -= 10), (moved = true);
      else if (pointer.y > r.bottom - EDGE) (vp.scrollTop += 10), (moved = true);
      if (pointer.x < r.left + EDGE) (vp.scrollLeft -= 10), (moved = true);
      else if (pointer.x > r.right - EDGE) (vp.scrollLeft += 10), (moved = true);
      if (moved) setDrag((cur) => (cur ? { ...cur, target: findTarget(cur.stmtId, pointer.x, pointer.y) } : cur));
      raf = requestAnimationFrame(autoScroll);
    };

    const beginBlockDrag = (stmtId: string, x: number, y: number) => {
      pending = null;
      navigator.vibrate?.(20);
      pointer = { x, y };
      const d: BlockDrag = { stmtId, label: labelOf(stmtId), x, y, target: findTarget(stmtId, x, y) };
      live.current.drag = d;
      setDrag(d);
      raf = requestAnimationFrame(autoScroll);
    };

    const moveBlockDrag = (x: number, y: number) => {
      pointer = { x, y };
      setDrag((cur) => (cur ? { ...cur, x, y, target: findTarget(cur.stmtId, x, y) } : cur));
    };

    const endBlockDrag = () => {
      cancelAnimationFrame(raf);
      const d = live.current.drag;
      live.current.drag = null;
      setDrag(null);
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 400);
      if (d?.target) live.current.props.onDropBlock?.(d.stmtId, d.target.at);
    };

    const beginCardDrag = (key: string, x: number, y: number) => {
      const c = live.current.props.workspace.cards.find((cc) => cc.key === key);
      if (!c) return;
      card = { key, startX: x, startY: y, origX: c.x, origY: c.y };
      setCardDrag({ key, x: c.x, y: c.y });
    };

    const moveCardDrag = (x: number, y: number) => {
      if (!card) return;
      const s = scaleRef.current;
      const nx = snapToGrid(card.origX + (x - card.startX) / s);
      const ny = snapToGrid(card.origY + (y - card.startY) / s);
      const key = card.key;
      setCardDrag((cur) => (cur && cur.x === nx && cur.y === ny ? cur : { key, x: nx, y: ny }));
    };

    const endCardDrag = () => {
      const c = live.current.cardDrag;
      const start = card;
      card = null;
      setCardDrag(null);
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 400);
      if (!c) return;
      // Não saiu do lugar: foi um toque no cabeçalho.
      if (start && c.x === start.origX && c.y === start.origY) live.current.props.onCardClick?.(c.key);
      else live.current.props.onMoveCard?.(c.key, c.x, c.y);
    };

    const blockUnder = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-drag-stmt]')?.dataset.dragStmt : undefined);
    const cardUnder = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-card-handle]')?.dataset.cardHandle : undefined);

    // ---- Toque ----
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
    const onTouchStart = (e: TouchEvent) => {
      const t = touchInfo(e);
      if (t && e.touches.length === 2) {
        pinch = { dist: t.dist, scale: scaleRef.current };
        if (pending) clearTimeout(pending.timer);
        pending = null;
        return;
      }
      const one = e.touches.item(0);
      if (!one || e.touches.length !== 1) return;
      const { props: p } = live.current;
      const cardKey = p.onMoveCard ? cardUnder(e.target) : undefined;
      if (cardKey) {
        beginCardDrag(cardKey, one.clientX, one.clientY);
        return;
      }
      const stmtId = p.onDropBlock ? blockUnder(e.target) : undefined;
      if (stmtId) {
        const x = one.clientX;
        const y = one.clientY;
        pending = { stmtId, x, y, timer: window.setTimeout(() => beginBlockDrag(stmtId, x, y), LONG_PRESS_MS) };
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      const one = e.touches.item(0);
      if (pinch) {
        const t = touchInfo(e);
        if (!t || e.touches.length !== 2) return;
        e.preventDefault();
        zoomTo((pinch.scale * t.dist) / pinch.dist, t.x, t.y);
        return;
      }
      if (!one) return;
      if (live.current.drag) {
        e.preventDefault();
        moveBlockDrag(one.clientX, one.clientY);
      } else if (card) {
        e.preventDefault();
        moveCardDrag(one.clientX, one.clientY);
      } else if (pending && Math.hypot(one.clientX - pending.x, one.clientY - pending.y) > MOVE_TOLERANCE) {
        // O dedo andou: é rolagem, não arrasto.
        clearTimeout(pending.timer);
        pending = null;
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
      if (pending) clearTimeout(pending.timer);
      pending = null;
      if (live.current.drag) {
        e.preventDefault();
        endBlockDrag();
      } else if (card) {
        e.preventDefault();
        endCardDrag();
      }
    };

    // ---- Mouse (computador) ----
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const { props: p } = live.current;
      const cardKey = p.onMoveCard ? cardUnder(e.target) : undefined;
      if (cardKey) {
        e.preventDefault();
        beginCardDrag(cardKey, e.clientX, e.clientY);
        return;
      }
      const stmtId = p.onDropBlock ? blockUnder(e.target) : undefined;
      if (stmtId) pending = { stmtId, x: e.clientX, y: e.clientY, timer: 0 };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (live.current.drag) moveBlockDrag(e.clientX, e.clientY);
      else if (card) moveCardDrag(e.clientX, e.clientY);
      else if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > MOVE_TOLERANCE) beginBlockDrag(pending.stmtId, e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      pending = null;
      if (live.current.drag) endBlockDrag();
      else if (card) endCardDrag();
    };
    // Depois de arrastar, o "clique" que vem junto não abre o bloco.
    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      e.stopPropagation();
      e.preventDefault();
      suppressClick = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      // Toque longo no celular abriria o menu do navegador.
      if (blockUnder(e.target) && live.current.props.onDropBlock) e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomTo(scaleRef.current * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top);
    };

    vp.addEventListener('touchstart', onTouchStart, { passive: true });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', onTouchEnd, { passive: false });
    vp.addEventListener('touchcancel', onTouchEnd, { passive: false });
    vp.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    vp.addEventListener('click', onClickCapture, true);
    vp.addEventListener('contextmenu', onContextMenu);
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      if (pending) clearTimeout(pending.timer);
      cancelAnimationFrame(raf);
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEnd);
      vp.removeEventListener('touchcancel', onTouchEnd);
      vp.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      vp.removeEventListener('click', onClickCapture, true);
      vp.removeEventListener('contextmenu', onContextMenu);
      vp.removeEventListener('wheel', onWheel);
    };
    // sideMargin e findTarget leem refs; zoomTo é estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomTo]);

  /** Rótulo do caminho seguido pelo bloco ativo (Sim/Não ou o caso do Escolha). */
  const isTaken = (l: FlowLayout['labels'][number]) => {
    if (l.owner !== activeKey) return false;
    if (l.caseIndex !== undefined) return activeCase === l.caseIndex;
    return activeBranch !== undefined && (l.tone === 'yes') === activeBranch;
  };

  const sizer: CSSProperties = { width: workspace.width * scale, height: workspace.height * scale };
  const insertScale = scale < 1 ? 1 / scale : 1;
  const canvas: CSSProperties = { width: workspace.width, height: workspace.height, transform: `scale(${scale})` };
  const showInserts = drag !== null || !!onInsert;

  // Atalhos dos cartões: some no modo mover (lá a faixa de cima explica o que fazer).
  const showNav = workspace.cards.length > 1 && !moving;
  return (
    <div className={`flow${moving ? ' flow--moving' : ''}${drag ? ' flow--dragging' : ''}${showNav ? ' flow--nav' : ''}`}>
      <div className="flow__viewport" ref={viewportRef}>
        <div className="flow__sizer" style={sizer} ref={sizerRef}>
          <div className="flow__canvas" style={canvas}>
            {workspace.cards.map((card) => {
              const pos = cardDrag?.key === card.key ? cardDrag : card;
              const header = card.framed ? CARD_HEADER : 0;
              const l = card.layout;
              const inserts = drag
                ? l.inserts.filter((ins) => !canDrop || canDrop(drag.stmtId, ins.at))
                : onInsert
                  ? l.inserts.filter((ins) => !insertFilter || insertFilter(ins.at))
                  : [];
              return (
                <div
                  key={card.key}
                  className={`flow__card${card.framed ? ' is-framed' : ''}${cardDrag?.key === card.key ? ' is-dragging' : ''}`}
                  style={{ left: pos.x, top: pos.y, width: card.w, height: card.h }}
                >
                  {card.framed && (
                    <div className="flow__card-header" data-card-handle={props.onMoveCard ? card.key : undefined}>
                      {props.onMoveCard && (
                        <span className="flow__grip" aria-hidden="true">
                          ⠿
                        </span>
                      )}
                      <b>{card.title}</b>
                    </div>
                  )}
                  <div className="flow__card-body" style={{ top: header, width: l.width, height: l.height }}>
                    <svg className="flow__edges" width={l.width} height={l.height} aria-hidden="true">
                      <defs>
                        <marker id={`flow-arrow-${card.key}`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                          <path d="M0,0 L10,5 L0,10 z" className="flow__arrowhead" />
                        </marker>
                      </defs>
                      {l.edges.map((e, i) => (
                        <polyline key={i} points={e.points.map(([x, y]) => `${x},${y}`).join(' ')} markerEnd={e.arrow ? `url(#flow-arrow-${card.key})` : undefined} />
                      ))}
                    </svg>

                    {l.labels.map((lb, i) => (
                      <span key={i} className={`flow__label flow__label--${lb.tone}${isTaken(lb) ? ' is-taken' : ''}`} style={{ left: lb.x, top: lb.y }}>
                        {lb.text}
                      </span>
                    ))}

                    {l.nodes.map((n) => (
                      <Node
                        key={n.key}
                        node={n}
                        selected={n.stmtId !== null && n.stmtId === selectedId}
                        error={n.stmtId !== null && errorIds.has(n.stmtId)}
                        warn={n.stmtId !== null && !errorIds.has(n.stmtId) && warnIds.has(n.stmtId)}
                        active={n.key === activeKey ? activeTone : null}
                        lifted={drag?.stmtId === n.stmtId}
                        actionLabel={actionLabel}
                        draggable={!!onDropBlock}
                        onSelect={onSelectBlock}
                      />
                    ))}

                    {showInserts &&
                      inserts.map((ins) => (
                        <button
                          key={ins.key}
                          type="button"
                          className={`flow__insert${drag?.target?.key === ins.key ? ' is-magnet' : ''}`}
                          // Compensa o zoom: o "+" continua com 44 px de toque mesmo com o desenho pequeno.
                          style={{ left: ins.x, top: ins.y, transform: insertScale === 1 ? undefined : `scale(${insertScale})` }}
                          aria-label={`${moving ? 'Mover o bloco para cá' : 'Inserir bloco aqui'}${ins.place ? `, ${ins.place}` : ''}`}
                          tabIndex={drag ? -1 : undefined}
                          onClick={() => onInsert?.(ins.at)}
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
              );
            })}
          </div>
        </div>
      </div>

      {drag && (
        <div className={`flow__ghost${drag.target ? ' has-target' : ''}`} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {drag.label}
        </div>
      )}
      {drag && (
        <p className="flow__drag-hint" role="status">
          {drag.target ? 'Solte para encaixar aqui' : 'Leve até um “+” para encaixar (ou solte fora para cancelar)'}
        </p>
      )}

      {showNav && (
        <nav className="flow__nav" aria-label="Ir para um cartão">
          {workspace.cards.map((card) => (
            <button key={card.key} type="button" className="flow__nav-btn" onClick={() => goToCard(card)}>
              {cardShortName(card)}
            </button>
          ))}
        </nav>
      )}

      <div className="flow__zoom" role="group" aria-label="Zoom do fluxograma">
        {onArrange && workspace.cards.length > 1 && (
          <button type="button" className="flow__arrange" onClick={onArrange}>
            Organizar
          </button>
        )}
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
  warn: boolean;
  active: ActiveTone | null;
  /** Bloco que está sendo arrastado (fica apagadinho no lugar de origem). */
  lifted: boolean;
  actionLabel: string;
  draggable: boolean;
  onSelect?(id: string): void;
}

function Node({ node: n, selected, error, warn, active, lifted, actionLabel, draggable, onSelect }: NodeProps) {
  const style: CSSProperties = { left: n.x, top: n.y, width: n.w, height: n.h };
  const cls = `flow__node flow__node--${n.shape}${selected ? ' is-selected' : ''}${error ? ' has-error' : ''}${active ? ` is-active is-active--${active}` : ''}${lifted ? ' is-lifted' : ''}`;
  const dragAttr = draggable && n.stmtId ? { 'data-drag-stmt': n.stmtId } : {};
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
      {warn && <span className="flow__badge flow__badge--warn" aria-hidden="true">?</span>}
    </>
  );
  if (n.stmtId === null || !onSelect) {
    return (
      <div className={cls} style={style} aria-current={active ? 'step' : undefined} {...dragAttr}>
        {content}
      </div>
    );
  }
  const id = n.stmtId;
  const label = [n.title, n.code, n.sub].filter(Boolean).join(' ') + (error ? ' (tem um problema)' : warn ? ' (tem um aviso)' : '');
  return (
    <button type="button" className={cls} style={style} aria-label={`${actionLabel}: ${label}`} onClick={() => onSelect(id)} {...dragAttr}>
      {content}
    </button>
  );
}

/** Nome curto do cartão para os atalhos: "Principal" ou o nome da função. */
function cardShortName(card: WorkspaceCard): string {
  if (card.key === MAIN) return 'Principal';
  return /(\w+)\(/.exec(card.title)?.[1] ?? card.title;
}

/** Espaço em cima do conteúdo para os atalhos dos cartões (igual ao `.flow--nav .flow__sizer` do CSS). */
const NAV_SPACE = 56;
