/**
 * Operações de edição da árvore de blocos. Todas são IMUTÁVEIS: devolvem um
 * novo Program e nunca alteram o recebido (é isso que permite desfazer/refazer).
 */
import {
  MAIN,
  forEachExpr,
  isLoop,
  programBodies,
  type Expr,
  type FunctionDef,
  childLists,
  exprVarIds,
  statementExprs,
  walkStatements,
  type Program,
  type Statement,
  type Variable,
} from './ast';

/**
 * Qual lista de blocos dentro de um bloco: corpo de laço, caminho Sim/Não do Se,
 * ou um caso do Escolha (`case:0`, `case:1`... e `default` = caso contrário).
 */
export type Branch = 'body' | 'then' | 'else' | 'default' | 'fn' | `case:${number}`;

const caseIndex = (branch: Branch): number => (branch.startsWith('case:') ? Number(branch.slice(5)) : -1);

/** Uma lista de blocos: a principal (parentId null) ou a de dentro de um bloco. */
export interface ListRef {
  parentId: string | null;
  branch: Branch;
}

/** Posição de inserção: antes do bloco de número `index` da lista. */
export interface InsertAt extends ListRef {
  index: number;
}

export interface Located {
  stmt: Statement;
  ref: ListRef;
  index: number;
  /** Tamanho da lista onde o bloco está. */
  listLength: number;
}

export const ROOT: ListRef = { parentId: null, branch: 'body' };

export function branchesOf(stmt: Statement): Branch[] {
  switch (stmt.kind) {
    case 'if':
      return ['then', 'else'];
    case 'while':
    case 'for':
    case 'dowhile':
      return ['body'];
    case 'switch':
      return [...stmt.cases.map((_, i): Branch => `case:${i}`), 'default'];
    default:
      return [];
  }
}

export function getList(stmt: Statement, branch: Branch): Statement[] | undefined {
  switch (stmt.kind) {
    case 'if':
      return branch === 'then' ? stmt.then : branch === 'else' ? stmt.else : undefined;
    case 'while':
    case 'for':
    case 'dowhile':
      return branch === 'body' ? stmt.body : undefined;
    case 'switch':
      return branch === 'default' ? stmt.default : stmt.cases[caseIndex(branch)]?.body;
    default:
      return undefined;
  }
}

function withList(stmt: Statement, branch: Branch, list: Statement[]): Statement {
  if (stmt.kind === 'if' && branch === 'then') return { ...stmt, then: list };
  if (stmt.kind === 'if' && branch === 'else') return { ...stmt, else: list };
  if ((stmt.kind === 'while' || stmt.kind === 'for' || stmt.kind === 'dowhile') && branch === 'body') return { ...stmt, body: list };
  if (stmt.kind === 'switch' && branch === 'default') return { ...stmt, default: list };
  if (stmt.kind === 'switch' && stmt.cases[caseIndex(branch)]) {
    return { ...stmt, cases: stmt.cases.map((c, i) => (i === caseIndex(branch) ? { ...c, body: list } : c)) };
  }
  throw new Error(`O bloco ${stmt.id} (${stmt.kind}) não tem a lista "${branch}"`);
}

/** Troca o bloco `id` pelos blocos que `fn` devolver (0 = apagar). `null` se não achou. */
function replaceById(list: Statement[], id: string, fn: (s: Statement) => Statement[]): Statement[] | null {
  for (let i = 0; i < list.length; i++) {
    const s = list[i]!;
    if (s.id === id) return [...list.slice(0, i), ...fn(s), ...list.slice(i + 1)];
    for (const br of branchesOf(s)) {
      const replaced = replaceById(getList(s, br)!, id, fn);
      if (replaced) {
        const copy = list.slice();
        copy[i] = withList(s, br, replaced);
        return copy;
      }
    }
  }
  return null;
}

/** Troca a lista de topo de um cartão (programa principal ou função). */
function withOwnerBody(program: Program, owner: string, f: (body: Statement[]) => Statement[]): Program {
  if (owner === MAIN) return { ...program, body: f(program.body) };
  return { ...program, functions: (program.functions ?? []).map((fn) => (fn.id === owner ? { ...fn, body: f(fn.body) } : fn)) };
}

/** Troca o bloco `id` em qualquer cartão. `null` se não achou. */
function replaceInProgram(program: Program, id: string, f: (s: Statement) => Statement[]): Program | null {
  for (const { owner, body } of programBodies(program)) {
    const r = replaceById(body, id, f);
    if (r) return withOwnerBody(program, owner, () => r);
  }
  return null;
}

function updateList(program: Program, ref: ListRef, f: (list: Statement[]) => Statement[]): Program {
  if (ref.parentId === null) return withOwnerBody(program, MAIN, f);
  if (ref.branch === 'fn') return withOwnerBody(program, ref.parentId, f);
  const result = replaceInProgram(program, ref.parentId, (parent) => {
    const list = getList(parent, ref.branch);
    if (!list) throw new Error(`O bloco ${parent.id} não tem a lista "${ref.branch}"`);
    return [withList(parent, ref.branch, f(list))];
  });
  if (!result) throw new Error(`Bloco ${ref.parentId} não encontrado`);
  return result;
}

export function findStatement(body: Statement[], id: string, ref: ListRef = ROOT): Located | null {
  for (let i = 0; i < body.length; i++) {
    const s = body[i]!;
    if (s.id === id) return { stmt: s, ref, index: i, listLength: body.length };
    for (const br of branchesOf(s)) {
      const found = findStatement(getList(s, br)!, id, { parentId: s.id, branch: br });
      if (found) return found;
    }
  }
  return null;
}

/** Acha o bloco em qualquer cartão; `owner` = `main` ou o id da função. */
export function locate(program: Program, id: string): (Located & { owner: string }) | null {
  for (const { owner, body } of programBodies(program)) {
    const found = findStatement(body, id, owner === MAIN ? ROOT : { parentId: owner, branch: 'fn' });
    if (found) return { ...found, owner };
  }
  return null;
}

/** De qual cartão é este ponto de inserção (ou lista). */
export function ownerOf(program: Program, ref: ListRef): string | null {
  if (ref.parentId === null) return MAIN;
  if (ref.branch === 'fn') return ref.parentId;
  return locate(program, ref.parentId)?.owner ?? null;
}

/**
 * Um Pare colocado nesta lista funcionaria? Só dentro de uma repetição, e não
 * direto num caso do Escolha (lá cada caso já termina sozinho). Mesma regra do
 * `checkBreaks` da validação: o seletor de blocos usa isto para nem oferecer o Pare.
 */
export function breakAllowedAt(program: Program, ref: ListRef): boolean {
  let at: ListRef = ref;
  for (;;) {
    if (at.parentId === null || at.branch === 'fn') return false;
    const parent = locate(program, at.parentId);
    if (!parent) return false;
    if (isLoop(parent.stmt)) return true;
    if (parent.stmt.kind === 'switch') return false;
    at = parent.ref;
  }
}

export function insertStatement(program: Program, at: InsertAt, stmt: Statement): Program {
  return updateList(program, at, (list) => {
    const index = Math.max(0, Math.min(at.index, list.length));
    return [...list.slice(0, index), stmt, ...list.slice(index)];
  });
}

/** Substitui o bloco de mesmo `id` (inclusive os blocos de dentro dele, se `stmt` os trouxer). */
export function replaceStatement(program: Program, stmt: Statement): Program {
  return replaceInProgram(program, stmt.id, () => [stmt]) ?? program;
}

/** Apaga o bloco e tudo o que estiver dentro dele. */
export function deleteStatement(program: Program, id: string): Program {
  return replaceInProgram(program, id, () => []) ?? program;
}

/** Sobe (-1) ou desce (+1) o bloco dentro da mesma lista. Fora dos limites, não faz nada. */
export function moveStatement(program: Program, id: string, delta: -1 | 1): Program {
  const loc = locate(program, id);
  if (!loc) return program;
  const target = loc.index + delta;
  if (target < 0 || target >= loc.listLength) return program;
  return updateList(program, loc.ref, (list) => {
    const copy = list.slice();
    [copy[loc.index], copy[target]] = [copy[target]!, copy[loc.index]!];
    return copy;
  });
}

/** O ponto de inserção fica dentro do bloco `id` (ou de algum bloco de dentro dele)? */
export function isInside(program: Program, id: string, at: ListRef): boolean {
  if (at.parentId === null || at.branch === 'fn') return false;
  if (at.parentId === id) return true;
  const moved = locate(program, id);
  if (!moved) return false;
  for (const s of walkStatements(childLists(moved.stmt).flat())) if (s.id === at.parentId) return true;
  return false;
}

/** O bloco pode ir para este "+"? (mesmo cartão, fora dele mesmo e não colado onde já está) */
export function canMoveTo(program: Program, id: string, at: InsertAt): boolean {
  const loc = locate(program, id);
  if (!loc || isInside(program, id, at) || ownerOf(program, at) !== loc.owner) return false;
  const same = at.parentId === loc.ref.parentId && at.branch === loc.ref.branch;
  return !(same && (at.index === loc.index || at.index === loc.index + 1));
}

/**
 * Leva o bloco (com tudo o que tem dentro) para outro ponto do mesmo cartão, inclusive
 * para dentro ou para fora de um Se ou laço. `at` é contado ANTES de tirar o bloco
 * (é o "+" que o aluno tocou). Não deixa colocar um bloco dentro dele mesmo.
 */
export function moveStatementTo(program: Program, id: string, at: InsertAt): Program {
  if (!canMoveTo(program, id, at)) return program;
  const loc = locate(program, id)!;
  const sameList = loc.ref.parentId === at.parentId && loc.ref.branch === at.branch;
  const without = replaceInProgram(program, id, () => [])!;
  const index = sameList && at.index > loc.index ? at.index - 1 : at.index;
  return insertStatement(without, { ...at, index }, loc.stmt);
}
/** Quantos blocos existem DENTRO deste (para confirmar antes de apagar). */
export function countInside(stmt: Statement): number {
  return [...walkStatements(childLists(stmt).flat())].length;
}

// ---------------------------------------------------------------------------
// Variáveis (de qualquer cartão)
// ---------------------------------------------------------------------------

/** Cria a variável no cartão `owner` (programa principal ou função). Constantes vão sempre no programa. */
export function addVariable(program: Program, variable: Variable, owner: string = MAIN): Program {
  if (owner === MAIN || variable.constValue) return { ...program, variables: [...program.variables, variable] };
  return { ...program, functions: (program.functions ?? []).map((f) => (f.id === owner ? { ...f, locals: [...f.locals, variable] } : f)) };
}

const patchList = (list: Variable[], id: string, patch: Partial<Omit<Variable, 'id'>>) => list.map((v) => (v.id === id ? { ...v, ...patch } : v));

export function updateVariable(program: Program, id: string, patch: Partial<Omit<Variable, 'id'>>): Program {
  return {
    ...program,
    variables: patchList(program.variables, id, patch),
    functions: program.functions?.map((f) => ({ ...f, params: patchList(f.params, id, patch), locals: patchList(f.locals, id, patch) })),
  };
}

export function deleteVariable(program: Program, id: string): Program {
  return {
    ...program,
    variables: program.variables.filter((v) => v.id !== id),
    functions: program.functions?.map((f) => ({ ...f, locals: f.locals.filter((v) => v.id !== id) })),
  };
}

export function statementUsesVar(stmt: Statement, varId: string): boolean {
  if ((stmt.kind === 'read' || stmt.kind === 'assign' || stmt.kind === 'for' || stmt.kind === 'switch') && stmt.varId === varId) return true;
  return statementExprs(stmt).some((e) => exprVarIds(e).includes(varId));
}

/** Em quantos blocos a variável aparece (em todos os cartões). */
export function variableUsage(program: Program, varId: string): number {
  let count = 0;
  for (const { body } of programBodies(program)) {
    for (const stmt of walkStatements(body)) if (statementUsesVar(stmt, varId)) count++;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Funções
// ---------------------------------------------------------------------------

export function addFunction(program: Program, fn: FunctionDef): Program {
  return { ...program, version: 2, functions: [...(program.functions ?? []), fn] };
}

/** Troca nome, tipo de retorno e parâmetros (o corpo e as variáveis da função ficam). */
export function updateFunction(program: Program, id: string, patch: Partial<Pick<FunctionDef, 'name' | 'returnType' | 'params'>>): Program {
  return { ...program, functions: program.functions?.map((f) => (f.id === id ? { ...f, ...patch } : f)) };
}

export function deleteFunction(program: Program, id: string): Program {
  const cards = program.cards ? Object.fromEntries(Object.entries(program.cards).filter(([k]) => k !== id)) : undefined;
  return { ...program, functions: program.functions?.filter((f) => f.id !== id), cards };
}

/** Quantas chamadas existem para esta função (para impedir apagar). */
export function functionUsage(program: Program, fnId: string): number {
  let count = 0;
  const visit = (e: Expr) => forEachExpr(e, (x) => {
    if (x.kind === 'call' && x.fnId === fnId) count++;
  });
  // As chamadas que a função faz a ela mesma (recursão) não contam: senão nunca daria para apagá-la.
  for (const { owner, body } of programBodies(program)) {
    if (owner === fnId) continue;
    for (const s of walkStatements(body)) {
      if (s.kind === 'call' && s.fnId === fnId) count++;
      statementExprs(s).forEach(visit);
    }
  }
  return count;
}
