/**
 * Operações de edição da árvore de blocos. Todas são IMUTÁVEIS: devolvem um
 * novo Program e nunca alteram o recebido (é isso que permite desfazer/refazer).
 */
import {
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
export type Branch = 'body' | 'then' | 'else' | 'default' | `case:${number}`;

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

function updateList(body: Statement[], ref: ListRef, fn: (list: Statement[]) => Statement[]): Statement[] {
  if (ref.parentId === null) return fn(body);
  const result = replaceById(body, ref.parentId, (parent) => {
    const list = getList(parent, ref.branch);
    if (!list) throw new Error(`O bloco ${parent.id} não tem a lista "${ref.branch}"`);
    return [withList(parent, ref.branch, fn(list))];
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

export function insertStatement(program: Program, at: InsertAt, stmt: Statement): Program {
  const body = updateList(program.body, at, (list) => {
    const index = Math.max(0, Math.min(at.index, list.length));
    return [...list.slice(0, index), stmt, ...list.slice(index)];
  });
  return { ...program, body };
}

/** Substitui o bloco de mesmo `id` (inclusive os blocos de dentro dele, se `stmt` os trouxer). */
export function replaceStatement(program: Program, stmt: Statement): Program {
  const body = replaceById(program.body, stmt.id, () => [stmt]);
  return body ? { ...program, body } : program;
}

/** Apaga o bloco e tudo o que estiver dentro dele. */
export function deleteStatement(program: Program, id: string): Program {
  const body = replaceById(program.body, id, () => []);
  return body ? { ...program, body } : program;
}

/** Sobe (-1) ou desce (+1) o bloco dentro da mesma lista. Fora dos limites, não faz nada. */
export function moveStatement(program: Program, id: string, delta: -1 | 1): Program {
  const loc = findStatement(program.body, id);
  if (!loc) return program;
  const target = loc.index + delta;
  if (target < 0 || target >= loc.listLength) return program;
  const body = updateList(program.body, loc.ref, (list) => {
    const copy = list.slice();
    [copy[loc.index], copy[target]] = [copy[target]!, copy[loc.index]!];
    return copy;
  });
  return { ...program, body };
}

/** O ponto de inserção fica dentro do bloco `id` (ou de algum bloco de dentro dele)? */
export function isInside(program: Program, id: string, at: ListRef): boolean {
  if (at.parentId === null) return false;
  if (at.parentId === id) return true;
  const moved = findStatement(program.body, id);
  if (!moved) return false;
  for (const s of walkStatements(childLists(moved.stmt).flat())) if (s.id === at.parentId) return true;
  return false;
}

/** O bloco pode ir para este "+"? (fora dele mesmo e não colado onde já está) */
export function canMoveTo(program: Program, id: string, at: InsertAt): boolean {
  const loc = findStatement(program.body, id);
  if (!loc || isInside(program, id, at)) return false;
  const same = at.parentId === loc.ref.parentId && at.branch === loc.ref.branch;
  return !(same && (at.index === loc.index || at.index === loc.index + 1));
}

/**
 * Leva o bloco (com tudo o que tem dentro) para outro ponto do programa, inclusive
 * para dentro ou para fora de um Se ou laço. `at` é contado ANTES de tirar o bloco
 * (é o "+" que o aluno tocou). Não deixa colocar um bloco dentro dele mesmo.
 */
export function moveStatementTo(program: Program, id: string, at: InsertAt): Program {
  const loc = findStatement(program.body, id);
  if (!loc || isInside(program, id, at)) return program;
  const sameList = loc.ref.parentId === at.parentId && loc.ref.branch === at.branch;
  // Tocar no "+" logo antes ou logo depois do próprio bloco não muda nada.
  if (sameList && (at.index === loc.index || at.index === loc.index + 1)) return program;
  const without = { ...program, body: replaceById(program.body, id, () => [])! };
  const index = sameList && at.index > loc.index ? at.index - 1 : at.index;
  return insertStatement(without, { ...at, index }, loc.stmt);
}
/** Quantos blocos existem DENTRO deste (para confirmar antes de apagar). */
export function countInside(stmt: Statement): number {
  return [...walkStatements(childLists(stmt).flat())].length;
}

// ---------------------------------------------------------------------------
// Variáveis
// ---------------------------------------------------------------------------

export function addVariable(program: Program, variable: Variable): Program {
  return { ...program, variables: [...program.variables, variable] };
}

export function updateVariable(program: Program, id: string, patch: Partial<Omit<Variable, 'id'>>): Program {
  return { ...program, variables: program.variables.map((v) => (v.id === id ? { ...v, ...patch } : v)) };
}

export function deleteVariable(program: Program, id: string): Program {
  return { ...program, variables: program.variables.filter((v) => v.id !== id) };
}

export function statementUsesVar(stmt: Statement, varId: string): boolean {
  if ((stmt.kind === 'read' || stmt.kind === 'assign' || stmt.kind === 'for' || stmt.kind === 'switch') && stmt.varId === varId) return true;
  return statementExprs(stmt).some((e) => exprVarIds(e).includes(varId));
}

/** Em quantos blocos a variável aparece. */
export function variableUsage(program: Program, varId: string): number {
  let count = 0;
  for (const stmt of walkStatements(program.body)) if (statementUsesVar(stmt, varId)) count++;
  return count;
}
