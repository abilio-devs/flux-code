/**
 * Layout do fluxograma: transforma a árvore de blocos em posições na tela
 * (blocos, linhas, rótulos Sim/Não e botões "+"). Puro, sem React: testável.
 *
 * Modelo: cada pedaço do fluxograma é uma "caixa" com largura, altura e um
 * ponto de entrada/saída horizontal `cx` (a linha entra por cima e sai por
 * baixo nesse x). Sequências alinham as caixas pelo `cx`.
 */
import { MAIN, scopeVariables, snapToGrid, type CardPos, type FunctionDef, type DoWhileStmt, type Expr, type ForStmt, type IfStmt, type Program, type Statement, type SwitchStmt, type WhileStmt } from '../core/ast';
import type { InsertAt, ListRef } from '../core/edit';
import { blockLabel, formatExpr } from '../core/format';
import { varLookup, type VarLookup } from '../core/typecheck';

export type ShapeKind = 'terminal' | 'io' | 'process' | 'decision' | 'loop' | 'stop' | 'note';

export interface FlowNode {
  key: string;
  /** Bloco do programa (null para Início/Fim). */
  stmtId: string | null;
  shape: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Palavra em destaque: "Leia", "Escreva", "enquanto"... */
  title: string;
  /** Parte em fonte de código: variável, expressão. */
  code: string;
  /** Linha pequena embaixo (ex.: a pergunta do Leia). */
  sub: string;
}

export type Point = readonly [number, number];

export interface FlowEdge {
  points: Point[];
  arrow: boolean;
}

export interface FlowLabel {
  x: number;
  y: number;
  text: string;
  tone: 'yes' | 'no' | 'case';
  /** Bloco (Se, laço ou Escolha) de onde sai o caminho. */
  owner: string;
  /** Escolha: número do caso (-1 = caso contrário). */
  caseIndex?: number;
}

export interface FlowInsert {
  key: string;
  x: number;
  y: number;
  at: InsertAt;
  /** Onde fica, para o leitor de tela: "antes de ‘Leia n1’", "depois de ‘…’". */
  place?: string;
}

export interface FlowLayout {
  width: number;
  height: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
  labels: FlowLabel[];
  inserts: FlowInsert[];
}

interface Box extends FlowLayout {
  /** x de entrada (em cima) e saída (embaixo). */
  cx: number;
}

/** Medidas em px (coordenadas antes do zoom). */
export const SIZE = {
  /** Altura de uma ligação entre blocos (tem um "+" no meio). */
  conn: 40,
  padding: 24,
  terminalW: 120,
  terminalH: 40,
  branchGap: 28,
  /** Linha que sai de baixo do losango até a bifurcação. */
  decisionStub: 14,
  /** Espaço para o rótulo Sim/Não. */
  labelSpace: 32,
  merge: 14,
  loopLane: 26,
  loopBack: 16,
  loopExit: 32,
} as const;

// Estimativa de largura do texto (Inter 14px ~7.8px/letra, JetBrains Mono 14px ~8.4px/letra).
const UI_CHAR = 7.8;
const CODE_CHAR = 8.6;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function textWidth(title: string, code: string): number {
  return title.length * UI_CHAR + (title && code ? 6 : 0) + code.length * CODE_CHAR;
}

interface NodeText {
  shape: ShapeKind;
  title: string;
  code: string;
  sub: string;
}

/** O que aparece escrito em cada bloco. */
export function nodeText(stmt: Statement, vars: VarLookup): NodeText {
  const name = (id: string) => vars.get(id)?.name ?? '???';
  const fx = (e: Parameters<typeof formatExpr>[0]) => formatExpr(e, vars);
  const target = (id: string, indices?: Expr[]) => name(id) + (indices ?? []).map((i) => `[${fx(i)}]`).join('');
  switch (stmt.kind) {
    case 'read':
      return { shape: 'io', title: 'Leia', code: target(stmt.varId, stmt.indices), sub: stmt.prompt ? `pergunta: “${stmt.prompt.trim()}”` : '' };
    case 'write':
      return { shape: 'io', title: 'Escreva', code: stmt.parts.map(fx).join(', '), sub: stmt.sameLine ? 'sem pular linha' : '' };
    case 'assign':
      return { shape: 'process', title: '', code: `${target(stmt.varId, stmt.indices)} = ${fx(stmt.value)}`, sub: '' };
    case 'if':
      return { shape: 'decision', title: '', code: fx(stmt.cond), sub: '' };
    case 'while':
      return { shape: 'loop', title: 'Enquanto', code: fx(stmt.cond), sub: '' };
    case 'for': {
      const step = stmt.step !== 1 ? ` passo ${stmt.step}` : '';
      return { shape: 'loop', title: 'Para', code: `${name(stmt.varId)} de ${fx(stmt.from)} até ${fx(stmt.to)}${step}`, sub: '' };
    }
    case 'dowhile':
      return { shape: 'loop', title: 'Enquanto', code: fx(stmt.cond), sub: 'faça… (repete)' };
    case 'switch':
      return { shape: 'decision', title: 'Escolha', code: name(stmt.varId), sub: '' };
    case 'break':
      return { shape: 'stop', title: 'Pare', code: '', sub: 'sai da repetição' };
    case 'comment':
      return { shape: 'note', title: '', code: '', sub: stmt.text };
    case 'call':
      return { shape: 'process', title: 'Chamar', code: `${vars.fns?.get(stmt.fnId)?.name ?? '???'}(${stmt.args.map(fx).join(', ')})`, sub: '' };
    case 'return':
      return { shape: 'terminal', title: 'Retorne', code: stmt.value ? fx(stmt.value) : '', sub: '' };
  }
}

function nodeSize(t: NodeText): { w: number; h: number } {
  const tw = Math.max(textWidth(t.title, t.code), t.sub.length * 6.4);
  switch (t.shape) {
    case 'terminal':
      return { w: SIZE.terminalW, h: SIZE.terminalH };
    case 'io':
      return { w: clamp(tw + 52, 150, 280), h: t.sub ? 56 : 48 };
    case 'process':
      return { w: clamp(tw + 36, 150, 280), h: 48 };
    case 'decision':
      // No losango o texto só cabe perto do meio: ~1,45x a largura do texto.
      return { w: clamp(tw * 1.45 + 28, 170, 320), h: 68 };
    case 'loop':
      return { w: clamp(tw + 64, 170, 300), h: t.sub ? 56 : 48 };
    case 'stop':
      return { w: 140, h: 48 };
    case 'note':
      return { w: clamp(t.sub.length * 6.6 + 32, 140, 280), h: 40 };
  }
}

function emptyBox(w: number, cx: number): Box {
  return { width: w, height: 0, cx, nodes: [], edges: [], labels: [], inserts: [] };
}

/** Copia `child` para dentro de `into`, deslocado de (dx, dy). */
function place(into: Box, child: Box, dx: number, dy: number): void {
  for (const n of child.nodes) into.nodes.push({ ...n, x: n.x + dx, y: n.y + dy });
  for (const e of child.edges) into.edges.push({ ...e, points: e.points.map(([x, y]) => [x + dx, y + dy] as const) });
  for (const l of child.labels) into.labels.push({ ...l, x: l.x + dx, y: l.y + dy });
  for (const i of child.inserts) into.inserts.push({ ...i, x: i.x + dx, y: i.y + dy });
}

function insertKey(ref: ListRef, index: number): string {
  return `${ref.parentId ?? 'raiz'}:${ref.branch}:${index}`;
}

interface Ctx {
  vars: VarLookup;
}

function statementNode(stmt: Statement, ctx: Ctx): FlowNode {
  const t = nodeText(stmt, ctx.vars);
  const { w, h } = nodeSize(t);
  return { key: stmt.id, stmtId: stmt.id, ...t, x: 0, y: 0, w, h };
}

/** Onde fica o "+" de uma lista vazia (para o leitor de tela). */
function emptyListPlace(ref: ListRef): string | undefined {
  if (ref.parentId === null || ref.branch === 'fn') return undefined;
  if (ref.branch === 'then') return 'no caminho Sim';
  if (ref.branch === 'else') return 'no caminho Não';
  if (ref.branch === 'body') return 'dentro da repetição';
  if (ref.branch === 'default') return 'no caso contrário';
  return `no caso ${Number(ref.branch.slice(5)) + 1}`;
}

/**
 * Lista de blocos com uma ligação "+" antes de cada um e mais uma no fim
 * (n blocos → n+1 pontos de inserção). Lista vazia → um "+" só.
 */
function layoutSequence(list: Statement[], ref: ListRef, ctx: Ctx, arrowLast: boolean): Box {
  const items = list.map((s) => layoutStatement(s, ctx));
  const left = Math.max(22, ...items.map((b) => b.cx));
  const right = Math.max(22, ...items.map((b) => b.width - b.cx));
  const box = emptyBox(left + right, left);
  let y = 0;
  for (let i = 0; i <= items.length; i++) {
    const next = items[i];
    box.edges.push({ points: [[left, y], [left, y + SIZE.conn]], arrow: next !== undefined || arrowLast });
    const prev = list[i - 1];
    const where = list[i] ? `antes de “${blockLabel(list[i]!, ctx.vars, 28)}”` : prev ? `depois de “${blockLabel(prev, ctx.vars, 28)}”` : emptyListPlace(ref);
    box.inserts.push({ key: insertKey(ref, i), x: left, y: y + SIZE.conn / 2, at: { ...ref, index: i }, ...(where ? { place: where } : {}) });
    y += SIZE.conn;
    if (next) {
      place(box, next, left - next.cx, y);
      y += next.height;
    }
  }
  box.height = y;
  return box;
}

function layoutStatement(stmt: Statement, ctx: Ctx): Box {
  switch (stmt.kind) {
    case 'if':
      return layoutIf(stmt, ctx);
    case 'while':
    case 'for':
      return layoutLoop(stmt, ctx);
    case 'dowhile':
      return layoutDoWhile(stmt, ctx);
    case 'switch':
      return layoutSwitch(stmt, ctx);
    default: {
      const node = statementNode(stmt, ctx);
      const box = emptyBox(node.w, node.w / 2);
      box.nodes.push(node);
      box.height = node.h;
      return box;
    }
  }
}

/** Losango; embaixo, caminho Sim à esquerda e Não à direita, que se juntam no fim. */
function layoutIf(stmt: IfStmt, ctx: Ctx): Box {
  const node = statementNode(stmt, ctx);
  const yes = layoutSequence(stmt.then, { parentId: stmt.id, branch: 'then' }, ctx, false);
  const no = layoutSequence(stmt.else, { parentId: stmt.id, branch: 'else' }, ctx, false);

  const lc0 = yes.cx;
  const rc0 = yes.width + SIZE.branchGap + no.cx;
  const mid0 = (lc0 + rc0) / 2;
  const shift = Math.max(0, node.w / 2 - mid0); // empurra para a direita se o losango passar da borda
  const cx = mid0 + shift;
  const lc = lc0 + shift;
  const rc = rc0 + shift;
  const box = emptyBox(Math.max(shift + yes.width + SIZE.branchGap + no.width, cx + node.w / 2), cx);

  box.nodes.push({ ...node, x: cx - node.w / 2, y: 0 });
  const splitY = node.h + SIZE.decisionStub;
  const top = splitY + SIZE.labelSpace;
  box.edges.push(
    { points: [[cx, node.h], [cx, splitY]], arrow: false },
    { points: [[lc, splitY], [rc, splitY]], arrow: false },
    { points: [[lc, splitY], [lc, top]], arrow: false },
    { points: [[rc, splitY], [rc, top]], arrow: false },
  );
  box.labels.push(
    { x: lc, y: splitY + SIZE.labelSpace / 2, text: 'Sim', tone: 'yes', owner: stmt.id },
    { x: rc, y: splitY + SIZE.labelSpace / 2, text: 'Não', tone: 'no', owner: stmt.id },
  );
  place(box, yes, shift, top);
  place(box, no, shift + yes.width + SIZE.branchGap, top);

  const mergeY = top + Math.max(yes.height, no.height) + SIZE.merge;
  box.edges.push(
    { points: [[lc, top + yes.height], [lc, mergeY]], arrow: false },
    { points: [[rc, top + no.height], [rc, mergeY]], arrow: false },
    { points: [[lc, mergeY], [rc, mergeY]], arrow: false },
  );
  box.height = mergeY;
  return box;
}

/**
 * Hexágono; o corpo fica embaixo (caminho Sim). Do fim do corpo uma linha volta
 * pela esquerda até o hexágono. A saída (Não) sai pela direita e desce até o fim.
 */
function layoutLoop(stmt: WhileStmt | ForStmt, ctx: Ctx): Box {
  const node = statementNode(stmt, ctx);
  const body = layoutSequence(stmt.body, { parentId: stmt.id, branch: 'body' }, ctx, false);
  const leftExt = Math.max(node.w / 2, body.cx);
  const rightExt = Math.max(node.w / 2, body.width - body.cx);
  const backX = 14;
  const cx = backX + SIZE.loopLane + leftExt;
  const exitX = cx + rightExt + SIZE.loopLane;
  const box = emptyBox(exitX + 26, cx);
  const midY = node.h / 2;

  box.nodes.push({ ...node, x: cx - node.w / 2, y: 0 });
  box.edges.push({ points: [[cx, node.h], [cx, node.h + SIZE.labelSpace]], arrow: false });
  box.labels.push(
    { x: cx, y: node.h + SIZE.labelSpace / 2, text: 'Sim', tone: 'yes', owner: stmt.id },
    { x: exitX, y: node.h + 18, text: 'Não', tone: 'no', owner: stmt.id },
  );
  const bodyTop = node.h + SIZE.labelSpace;
  place(box, body, cx - body.cx, bodyTop);
  const bodyBottom = bodyTop + body.height;
  box.edges.push(
    {
      points: [[cx, bodyBottom], [cx, bodyBottom + SIZE.loopBack], [backX, bodyBottom + SIZE.loopBack], [backX, midY], [cx - node.w / 2, midY]],
      arrow: true,
    },
    {
      points: [[cx + node.w / 2, midY], [exitX, midY], [exitX, bodyBottom + SIZE.loopExit], [cx, bodyBottom + SIZE.loopExit]],
      arrow: false,
    },
  );
  box.height = bodyBottom + SIZE.loopExit;
  return box;
}

/**
 * Faça-enquanto: o corpo vem primeiro; embaixo, o hexágono com a condição.
 * Sim: a linha sobe pela esquerda e volta ao começo do corpo. Não: segue para baixo.
 */
function layoutDoWhile(stmt: DoWhileStmt, ctx: Ctx): Box {
  const node = statementNode(stmt, ctx);
  const body = layoutSequence(stmt.body, { parentId: stmt.id, branch: 'body' }, ctx, false);
  const leftExt = Math.max(node.w / 2, body.cx);
  const rightExt = Math.max(node.w / 2, body.width - body.cx);
  const backX = 14;
  const cx = backX + SIZE.loopLane + leftExt;
  const box = emptyBox(cx + rightExt + 14, cx);
  const joinY = 14;
  box.edges.push({ points: [[cx, 0], [cx, joinY]], arrow: false });
  place(box, body, cx - body.cx, joinY);
  const nodeY = joinY + body.height;
  box.nodes.push({ ...node, x: cx - node.w / 2, y: nodeY });
  const midY = nodeY + node.h / 2;
  box.edges.push({ points: [[cx - node.w / 2, midY], [backX, midY], [backX, joinY], [cx, joinY]], arrow: true });
  const bottom = nodeY + node.h;
  box.edges.push({ points: [[cx, bottom], [cx, bottom + SIZE.labelSpace]], arrow: false });
  box.labels.push(
    { x: backX, y: (joinY + midY) / 2, text: 'Sim', tone: 'yes', owner: stmt.id },
    { x: cx, y: bottom + SIZE.labelSpace / 2, text: 'Não', tone: 'no', owner: stmt.id },
  );
  box.height = bottom + SIZE.labelSpace;
  return box;
}

/** Texto do rótulo de um caso: os valores separados por vírgula. */
function caseText(values: SwitchStmt['cases'][number]['values'], ctx: Ctx): string {
  return values.map((v) => formatExpr(v, ctx.vars)).join(', ') || '?';
}

/** Escolha: losango e, embaixo, uma coluna por caso (e "outro" no fim), que se juntam. */
function layoutSwitch(stmt: SwitchStmt, ctx: Ctx): Box {
  const node = statementNode(stmt, ctx);
  const columns = [
    ...stmt.cases.map((c, i) => ({ seq: layoutSequence(c.body, { parentId: stmt.id, branch: `case:${i}` }, ctx, false), text: caseText(c.values, ctx), index: i })),
    { seq: layoutSequence(stmt.default, { parentId: stmt.id, branch: 'default' }, ctx, false), text: 'outro', index: -1 },
  ];
  // Rótulos largos ("10, 20, 30") precisam de espaço na coluna.
  const widths = columns.map((col) => Math.max(col.seq.width, col.text.length * 7.5 + 28));
  const offsets: number[] = [];
  let x = 0;
  for (const w of widths) {
    offsets.push(x);
    x += w + SIZE.branchGap;
  }
  const centers0 = columns.map((col, i) => offsets[i]! + (widths[i]! - col.seq.width) / 2 + col.seq.cx);
  const first = centers0[0]!;
  const last = centers0[centers0.length - 1]!;
  const mid0 = (first + last) / 2;
  const shift = Math.max(0, node.w / 2 - mid0);
  const cx = mid0 + shift;
  const total = x - SIZE.branchGap;
  const box = emptyBox(Math.max(shift + total, cx + node.w / 2), cx);
  box.nodes.push({ ...node, x: cx - node.w / 2, y: 0 });
  const splitY = node.h + SIZE.decisionStub;
  const top = splitY + SIZE.labelSpace;
  box.edges.push({ points: [[cx, node.h], [cx, splitY]], arrow: false }, { points: [[first + shift, splitY], [last + shift, splitY]], arrow: false });
  let maxH = 0;
  columns.forEach((col, i) => {
    const c = centers0[i]! + shift;
    box.edges.push({ points: [[c, splitY], [c, top]], arrow: false });
    box.labels.push({ x: c, y: splitY + SIZE.labelSpace / 2, text: col.text, tone: col.index === -1 ? 'no' : 'case', owner: stmt.id, caseIndex: col.index });
    place(box, col.seq, c - col.seq.cx, top);
    maxH = Math.max(maxH, col.seq.height);
  });
  const mergeY = top + maxH + SIZE.merge;
  columns.forEach((col, i) => {
    const c = centers0[i]! + shift;
    box.edges.push({ points: [[c, top + col.seq.height], [c, mergeY]], arrow: false });
  });
  box.edges.push({ points: [[first + shift, mergeY], [last + shift, mergeY]], arrow: false });
  box.height = mergeY;
  return box;
}

interface BodyOptions {
  root: ListRef;
  startKey: string;
  startTitle: string;
  startCode?: string;
  endKey: string;
}

/** Um cartão: Início (ou o nome da função), os blocos e Fim. */
function layoutBody(body: Statement[], vars: VarLookup, o: BodyOptions): FlowLayout {
  const ctx: Ctx = { vars };
  const seq = layoutSequence(body, o.root, ctx, true);
  // O Início de uma função mostra o nome e os parâmetros: fica mais largo.
  const startW = clamp(textWidth(o.startTitle, o.startCode ?? '') + 40, SIZE.terminalW, 300);
  const half = Math.max(SIZE.terminalW, startW) / 2;
  const left = Math.max(half, seq.cx);
  const right = Math.max(half, seq.width - seq.cx);
  const cx = SIZE.padding + left;
  const out = emptyBox(cx + right + SIZE.padding, cx);
  const terminal = (key: string, title: string, code: string, y: number, w: number): FlowNode => ({
    key,
    stmtId: null,
    shape: 'terminal',
    x: cx - w / 2,
    y,
    w,
    h: SIZE.terminalH,
    title,
    code,
    sub: '',
  });
  out.nodes.push(terminal(o.startKey, o.startTitle, o.startCode ?? '', SIZE.padding, startW));
  place(out, seq, cx - seq.cx, SIZE.padding + SIZE.terminalH);
  const fimY = SIZE.padding + SIZE.terminalH + seq.height;
  out.nodes.push(terminal(o.endKey, 'Fim', '', fimY, SIZE.terminalW));
  out.height = fimY + SIZE.terminalH + SIZE.padding;
  return { width: out.width, height: out.height, nodes: out.nodes, edges: out.edges, labels: out.labels, inserts: out.inserts };
}

/** Layout do programa principal: Início, os blocos e Fim. */
export function layoutProgram(program: Program): FlowLayout {
  const vars = varLookup(scopeVariables(program, MAIN), program.functions ?? []);
  return layoutBody(program.body, vars, { root: { parentId: null, branch: 'body' }, startKey: 'inicio', startTitle: 'Início', endKey: 'fim' });
}

/** Assinatura da função: `media(a, b)` e o título do cartão `funcao real media(real a, real b)`. */
export function functionSignature(fn: FunctionDef): { call: string; full: string } {
  const params = fn.params.map((p) => `${p.type} ${p.name}${p.dims ? '[]' : ''}`).join(', ');
  return { call: `${fn.name}(${fn.params.map((p) => p.name).join(', ')})`, full: `funcao ${fn.returnType ?? 'vazio'} ${fn.name}(${params})` };
}

/** Layout do cartão de uma função. */
export function layoutFunction(program: Program, fn: FunctionDef): FlowLayout {
  const vars = varLookup(scopeVariables(program, fn.id), program.functions ?? []);
  return layoutBody(fn.body, vars, {
    root: { parentId: fn.id, branch: 'fn' },
    startKey: `${fn.id}:inicio`,
    startTitle: 'função',
    startCode: functionSignature(fn).call,
    endKey: `${fn.id}:fim`,
  });
}
// ---------------------------------------------------------------------------
// Área de trabalho: cartões (programa principal e, depois, as funções)
// ---------------------------------------------------------------------------

/** Altura do cabeçalho do cartão (onde se pega para arrastar). */
export const CARD_HEADER = 40;
/** Espaço entre cartões quando o app arruma sozinho. */
export const CARD_GAP = 48;

export interface WorkspaceCard {
  /** `main` ou o id da função. */
  key: string;
  title: string;
  /** Canto de cima à esquerda do cartão, na área de trabalho. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Desenho do cartão, em coordenadas do próprio cartão (abaixo do cabeçalho). */
  layout: FlowLayout;
  /** Com moldura e cabeçalho (só quando há mais de um cartão). */
  framed: boolean;
}

export interface Workspace {
  width: number;
  height: number;
  cards: WorkspaceCard[];
}

export interface CardSource {
  key: string;
  title: string;
  layout: FlowLayout;
}

/**
 * Posiciona os cartões. Quem não tem posição salva vai para baixo do anterior
 * (no celular em pé, lado a lado jogaria as funções para fora da tela), alinhado
 * na grade. Sobra espaço à direita e embaixo para arrastar.
 */
export function arrangeCards(sources: CardSource[], saved: Record<string, CardPos> = {}): Workspace {
  const framed = sources.length > 1;
  const header = framed ? CARD_HEADER : 0;
  let nextY = 0;
  const cards = sources.map((s): WorkspaceCard => {
    const pos = saved[s.key] ?? { x: 0, y: nextY };
    const card = { key: s.key, title: s.title, x: snapToGrid(pos.x), y: snapToGrid(pos.y), w: s.layout.width, h: s.layout.height + header, layout: s.layout, framed };
    nextY = snapToGrid(Math.max(nextY, card.y + card.h + CARD_GAP));
    return card;
  });
  const room = framed ? 320 : 0;
  return {
    width: Math.max(...cards.map((c) => c.x + c.w)) + room,
    height: Math.max(...cards.map((c) => c.y + c.h)) + room,
    cards,
  };
}

/** A área de trabalho: o cartão do programa principal e um cartão por função. */
export function layoutWorkspace(program: Program): Workspace {
  return arrangeCards(
    [
      { key: MAIN, title: 'Programa principal', layout: layoutProgram(program) },
      ...(program.functions ?? []).map((fn) => ({ key: fn.id, title: functionSignature(fn).full, layout: layoutFunction(program, fn) })),
    ],
    program.cards,
  );
}
