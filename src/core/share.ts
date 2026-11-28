/**
 * Programa ↔ texto curto para links e QR Codes.
 *
 * 1. "Empacota" a árvore num formato compacto de listas (sem ids: variáveis
 *    viram números de posição e os blocos ganham ids novos ao abrir).
 * 2. Compacta (deflate) e codifica em base64url.
 *
 * O link vai depois do "#" (`.../#p=...`): nunca passa por um servidor.
 * Tudo o que chega por link é tratado como dado não confiável: o leitor
 * confere cada pedaço e devolve null se algo não bater.
 */
import { isBuiltinName, type BuiltinName } from './builtins';
import { DATA_TYPES, MAIN, MAX_MATRIX_SIDE, MAX_VECTOR, allVariables, newId, type BinaryOp, type DataType, type Expr, type Program, type Statement, type Variable } from './ast';

export const SHARE_PARAM = 'p';

const TYPE_CODE: Record<DataType, string> = { inteiro: 'i', real: 'r', caracter: 'c', cadeia: 's', logico: 'l' };
const CODE_TYPE = new Map(DATA_TYPES.map((t) => [TYPE_CODE[t], t]));
const BINARY_OPS: readonly BinaryOp[] = ['+', '-', '*', '/', '%', '==', '!=', '<', '<=', '>', '>=', 'e', 'ou'];

/** Id dado a uma referência pendurada (variável ou função apagada) ao abrir um link. */
const DELETED_REF = 'apagada';

/** Limites contra links gigantes ou malfeitos. */
const LIMITS = { name: 60, vars: 100, nodes: 5000, depth: 60, text: 500, decoded: 200_000 } as const;

// ---------------------------------------------------------------------------
// Empacotar
// ---------------------------------------------------------------------------

type Packed = unknown;

export function packProgram(p: Program): Packed {
  // Variáveis numeradas em ordem: as do programa principal e, depois, as de cada função.
  const index = new Map(allVariables(p).map((v, i) => [v.id, i]));
  const vi = (id: string) => index.get(id) ?? -1;
  const fnIndex = new Map((p.functions ?? []).map((f, i) => [f.id, i]));
  const fi = (id: string) => fnIndex.get(id) ?? -1;
  const ex = (e: Expr): Packed => {
    switch (e.kind) {
      case 'int':
        return e.value;
      case 'real':
        return ['f', e.value];
      case 'text':
        return e.value;
      case 'char':
        return ['c', e.value];
      case 'bool':
        return e.value;
      case 'var':
        return ['v', vi(e.varId)];
      case 'index':
        return ['x', vi(e.varId), e.indices.map(ex)];
      case 'call':
        return ['k', fi(e.fnId), e.args.map(ex)];
      case 'builtin':
        return ['b', e.name, e.args.map(ex)];
      case 'group':
        return ['g', ex(e.inner)];
      case 'unary':
        return [e.op === 'neg' ? 'n' : '!', ex(e.operand)];
      case 'binary':
        return [e.op, ex(e.left), ex(e.right)];
    }
  };
  const st = (s: Statement): Packed => {
    switch (s.kind) {
      case 'read':
        if (s.indices) return ['r', vi(s.varId), s.prompt ?? '', s.indices.map(ex)];
        return s.prompt ? ['r', vi(s.varId), s.prompt] : ['r', vi(s.varId)];
      case 'write':
        return s.sameLine ? ['w', s.parts.map(ex), 1] : ['w', s.parts.map(ex)];
      case 'assign':
        return s.indices ? ['a', vi(s.varId), ex(s.value), s.indices.map(ex)] : ['a', vi(s.varId), ex(s.value)];
      case 'if':
        return ['i', ex(s.cond), s.then.map(st), s.else.map(st)];
      case 'while':
        return ['e', ex(s.cond), s.body.map(st)];
      case 'for':
        return ['p', vi(s.varId), ex(s.from), ex(s.to), s.step, s.body.map(st)];
      case 'dowhile':
        return ['d', ex(s.cond), s.body.map(st)];
      case 'switch':
        return ['s', vi(s.varId), s.cases.map((c) => [c.values.map(ex), c.body.map(st)]), s.default.map(st)];
      case 'break':
        return ['b'];
      case 'comment':
        return ['c', s.text];
      case 'call':
        return ['k', fi(s.fnId), s.args.map(ex)];
      case 'return':
        return s.value ? ['t', ex(s.value)] : ['t'];
    }
  };
  const packVar = (v: Program['variables'][number]): Packed => {
    if (v.dims) return [v.name, TYPE_CODE[v.type], null, v.dims];
    return v.constValue ? [v.name, TYPE_CODE[v.type], ex(v.constValue)] : [v.name, TYPE_CODE[v.type]];
  };
  const functions = p.functions ?? [];
  // Sem funções nem cartões arrumados: formato 1 (mais curto, e abre em versões antigas do app).
  if (functions.length === 0 && !p.cards) return [1, p.name, p.variables.map(packVar), p.body.map(st)];
  const packedFns = functions.map((f) => [f.name, f.returnType ? TYPE_CODE[f.returnType] : null, f.params.map(packVar), f.locals.map(packVar), f.body.map(st)]);
  const cards = Object.entries(p.cards ?? {}).filter(([key]) => key === MAIN || fnIndex.has(key)).map(([key, pos]) => [key === MAIN ? 'm' : fi(key), pos.x, pos.y]);
  return [2, p.name, p.variables.map(packVar), p.body.map(st), packedFns, cards];
}

// ---------------------------------------------------------------------------
// Desempacotar (com conferência de tudo)
// ---------------------------------------------------------------------------

class Bad extends Error {}
const bad = (): never => {
  throw new Bad();
};
const isArr = (x: unknown): x is unknown[] => Array.isArray(x);
/**
 * Texto vindo do link. Quebra de linha e outros caracteres de controle viram
 * espaço: um comentário com quebra de linha viraria código de verdade no Python.
 */
const str = (x: unknown, max: number = LIMITS.text): string =>
  // eslint-disable-next-line no-control-regex
  typeof x === 'string' && x.length <= max ? x.replace(/[\u0000-\u001f\u007f]/g, ' ') : bad();
const finite = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : bad());

export function unpackProgram(data: unknown): Program | null {
  try {
    if (!isArr(data) || !((data[0] === 1 && data.length === 4) || (data[0] === 2 && data.length === 6))) bad();
    const [, rawName, rawVars, rawBody, rawFns = [], rawCards = []] = data as unknown[];
    const name = str(rawName, LIMITS.name).trim() || 'Programa recebido';
    if (!isArr(rawVars) || rawVars.length > LIMITS.vars || !isArr(rawFns) || rawFns.length > 50 || !isArr(rawCards)) bad();
    /** Parâmetro vetor tem tamanho 0 ("qualquer tamanho"). */
    const parseVar = (rv: unknown, param = false): Variable => {
      if (!isArr(rv) || rv.length < 2 || rv.length > 4) bad();
      const [n, t, , d] = rv as unknown[];
      const v: Variable = { id: newId(), name: str(n, 30), type: CODE_TYPE.get(str(t, 1)) ?? bad() };
      if (d !== undefined) {
        if (!isArr(d) || d.length < 1 || d.length > 2) bad();
        const min = param ? 0 : 1;
        const dims = (d as unknown[]).map((x) => (typeof x === 'number' && Number.isInteger(x) && x >= min && x <= MAX_VECTOR ? x : bad()));
        if (dims.length === 2 && dims.some((x) => x > MAX_MATRIX_SIDE)) bad();
        v.dims = dims;
      }
      return v;
    };
    const mainVars = (rawVars as unknown[]).map((rv) => parseVar(rv));
    // Cabeçalho das funções primeiro: uma chamada pode citar uma função que vem depois.
    const fnHeads = (rawFns as unknown[]).map((rf) => {
      if (!isArr(rf) || rf.length !== 5 || !isArr(rf[2]) || !isArr(rf[3])) bad();
      const [fname, ret, params, locals] = rf as unknown[];
      return {
        id: newId(),
        name: str(fname, 30),
        returnType: ret === null ? null : (CODE_TYPE.get(str(ret, 1)) ?? bad()),
        params: (params as unknown[]).map((p) => parseVar(p, true)),
        locals: (locals as unknown[]).map((l) => parseVar(l)),
      };
    });
    const variables: Variable[] = [...mainVars, ...fnHeads.flatMap((f) => [...f.params, ...f.locals])];
    if (variables.length > LIMITS.vars * 3) bad();
    // -1 = referência a algo que foi apagado. O programa abre assim mesmo: o
    // editor mostra "???" e a validação pede para escolher outra.
    const fnId = (x: unknown): string => {
      if (typeof x !== 'number' || !Number.isInteger(x)) bad();
      if (x === -1) return DELETED_REF;
      return fnHeads[x as number]?.id ?? bad();
    };
    let nodes = 0;
    const count = () => {
      if (++nodes > LIMITS.nodes) bad();
    };
    const varId = (x: unknown): string => {
      if (typeof x !== 'number' || !Number.isInteger(x)) bad();
      if (x === -1) return DELETED_REF;
      return variables[x as number]?.id ?? bad();
    };
    const ex = (x: unknown, depth: number): Expr => {
      count();
      if (depth > LIMITS.depth) bad();
      if (typeof x === 'number') return Number.isInteger(x) && Number.isFinite(x) ? { kind: 'int', value: x } : bad();
      if (typeof x === 'string') return { kind: 'text', value: str(x) };
      if (typeof x === 'boolean') return { kind: 'bool', value: x };
      if (!isArr(x) || x.length < 2) return bad();
      const [tag, a, b] = x as unknown[];
      switch (tag) {
        case 'f':
          return { kind: 'real', value: finite(a) };
        case 'c': {
          const c = str(a, 4);
          return Array.from(c).length === 1 ? { kind: 'char', value: c } : bad();
        }
        case 'v':
          return { kind: 'var', varId: varId(a) };
        case 'k': {
          if (!isArr(b) || b.length > 20) bad();
          return { kind: 'call', fnId: fnId(a), args: (b as unknown[]).map((x) => ex(x, depth + 1)) };
        }
        case 'b': {
          const bn = str(a, 40);
          if (!isBuiltinName(bn) || !isArr(b) || b.length > 5) bad();
          return { kind: 'builtin', name: bn as BuiltinName, args: (b as unknown[]).map((x) => ex(x, depth + 1)) };
        }
        case 'x': {
          if (!isArr(b) || b.length < 1 || b.length > 2) bad();
          return { kind: 'index', varId: varId(a), indices: (b as unknown[]).map((i) => ex(i, depth + 1)) };
        }
        case 'g':
          return { kind: 'group', inner: ex(a, depth + 1) };
        case 'n':
          return { kind: 'unary', op: 'neg', operand: ex(a, depth + 1) };
        case '!':
          return { kind: 'unary', op: 'nao', operand: ex(a, depth + 1) };
        default:
          if (x.length !== 3 || !BINARY_OPS.includes(tag as BinaryOp)) bad();
          return { kind: 'binary', op: tag as BinaryOp, left: ex(a, depth + 1), right: ex(b, depth + 1) };
      }
    };
    const list = (x: unknown, depth: number): Statement[] => {
      if (!isArr(x) || depth > LIMITS.depth) bad();
      return (x as unknown[]).map((s) => st(s, depth));
    };
    const st = (x: unknown, depth: number): Statement => {
      count();
      if (!isArr(x)) bad();
      const [tag, a, b, c, d, e] = x as unknown[];
      const id = newId();
      switch (tag) {
        case 'r': {
          const stmt: Statement = { kind: 'read', id, varId: varId(a) };
          if (b !== undefined && str(b) !== '') stmt.prompt = str(b);
          if (c !== undefined) {
            if (!isArr(c) || c.length < 1 || c.length > 2) bad();
            stmt.indices = (c as unknown[]).map((i) => ex(i, depth + 1));
          }
          return stmt;
        }
        case 'w': {
          if (!isArr(a)) bad();
          const stmt: Statement = { kind: 'write', id, parts: (a as unknown[]).map((p) => ex(p, depth + 1)) };
          if (b === 1) stmt.sameLine = true;
          return stmt;
        }
        case 'a': {
          const stmt: Statement = { kind: 'assign', id, varId: varId(a), value: ex(b, depth + 1) };
          if (c !== undefined) {
            if (!isArr(c) || c.length < 1 || c.length > 2) bad();
            stmt.indices = (c as unknown[]).map((i) => ex(i, depth + 1));
          }
          return stmt;
        }
        case 'i':
          return { kind: 'if', id, cond: ex(a, depth + 1), then: list(b, depth + 1), else: list(c, depth + 1) };
        case 'e':
          return { kind: 'while', id, cond: ex(a, depth + 1), body: list(b, depth + 1) };
        case 'd':
          return { kind: 'dowhile', id, cond: ex(a, depth + 1), body: list(b, depth + 1) };
        case 's': {
          if (!isArr(b) || (b as unknown[]).length > 100) bad();
          const cases = (b as unknown[]).map((rc) => {
            if (!isArr(rc) || rc.length !== 2 || !isArr(rc[0])) bad();
            const [vals, body] = rc as unknown[];
            return { values: (vals as unknown[]).map((x) => ex(x, depth + 1)), body: list(body, depth + 1) };
          });
          return { kind: 'switch', id, varId: varId(a), cases, default: list(c, depth + 1) };
        }
        case 'b':
          return { kind: 'break', id };
        case 'k': {
          if (!isArr(b) || b.length > 20) bad();
          return { kind: 'call', id, fnId: fnId(a), args: (b as unknown[]).map((x) => ex(x, depth + 1)) };
        }
        case 't': {
          const stmt: Statement = { kind: 'return', id };
          if (a !== undefined) stmt.value = ex(a, depth + 1);
          return stmt;
        }
        case 'c':
          return { kind: 'comment', id, text: str(a) };
        case 'p': {
          const step = finite(d);
          if (!Number.isInteger(step) || step === 0 || Math.abs(step) > 1_000_000) bad();
          return { kind: 'for', id, varId: varId(a), from: ex(b, depth + 1), to: ex(c, depth + 1), step, body: list(e, depth + 1) };
        }
        default:
          return bad();
      }
    };
    (rawVars as unknown[][]).forEach((rv, i) => {
      if (rv.length === 3 && rv[2] !== null) mainVars[i]!.constValue = ex(rv[2], 1);
    });
    const program: Program = { version: (data as unknown[])[0] === 2 ? 2 : 1, name, variables: mainVars, body: list(rawBody, 0) };
    if (fnHeads.length > 0) {
      program.functions = fnHeads.map((h, i) => ({ ...h, body: list((rawFns as unknown[][])[i]![4], 0) }));
    }
    if ((rawCards as unknown[]).length > 0) {
      const cards: Record<string, { x: number; y: number }> = {};
      for (const rc of rawCards as unknown[]) {
        if (!isArr(rc) || rc.length !== 3) bad();
        const [k, x, y] = rc as unknown[];
        const key = k === 'm' ? MAIN : fnId(k);
        if (key === DELETED_REF) continue;
        cards[key] = { x: Math.max(0, Math.min(20_000, finite(x))), y: Math.max(0, Math.min(20_000, finite(y))) };
      }
      program.cards = cards;
    }
    return program;
  } catch (e) {
    if (e instanceof Bad || e instanceof RangeError) return null;
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Texto do link
// ---------------------------------------------------------------------------

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Descompacta, parando se passar do limite (proteção contra "bomba" de compactação). */
async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > LIMITS.decoded) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Programa → texto do link. "z" = compactado; "j" = sem compactar (navegador antigo). */
export async function encodeProgram(p: Program): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(packProgram(p)));
  if (canCompress()) return `z${toBase64Url(await deflate(json))}`;
  return `j${toBase64Url(json)}`;
}

/** Texto do link → programa (null se o link estiver quebrado). */
export async function decodeProgram(code: string): Promise<Program | null> {
  const kind = code[0];
  const bytes = fromBase64Url(code.slice(1));
  if (!bytes) return null;
  let json: Uint8Array | null;
  if (kind === 'z') json = canCompress() ? await inflate(bytes) : null;
  else if (kind === 'j') json = bytes.length <= LIMITS.decoded ? bytes : null;
  else return null;
  if (!json) return null;
  try {
    return unpackProgram(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)));
  } catch {
    return null;
  }
}

/** Link completo para compartilhar. */
export function shareUrl(base: string, code: string): string {
  return `${base}#${SHARE_PARAM}=${code}`;
}

/** Pega o código do programa de um "#p=..." (ou null). */
export function readShareHash(hash: string): string | null {
  const m = /^#p=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1]! : null;
}

// ---------------------------------------------------------------------------
// Backup: todos os programas num arquivo .json
// ---------------------------------------------------------------------------

const BACKUP_APP = 'flux-code';
const MAX_BACKUP_PROGRAMS = 1000;

/** Programas → texto do arquivo de backup (mesmo formato compacto do link). */
export function encodeBackup(programs: Program[], now = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, format: 1, exportedAt: now.toISOString(), programs: programs.map(packProgram) });
}

/**
 * Texto do arquivo → programas. Programas com defeito são pulados (e contados).
 * null se o arquivo não é um backup do Flux Code.
 */
export function decodeBackup(text: string): { programs: Program[]; skipped: number } | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { app, format, programs } = data as { app?: unknown; format?: unknown; programs?: unknown };
  if (app !== BACKUP_APP || format !== 1 || !Array.isArray(programs) || programs.length > MAX_BACKUP_PROGRAMS) return null;
  const ok: Program[] = [];
  for (const packed of programs) {
    const p = unpackProgram(packed);
    if (p) ok.push(p);
  }
  return { programs: ok, skipped: programs.length - ok.length };
}
