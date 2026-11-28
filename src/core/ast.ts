/**
 * Árvore de blocos (AST): a FONTE DA VERDADE do programa.
 *
 * Fluxograma, Portugol, Python, C++ e o interpretador são todos gerados a
 * partir desta estrutura (ver CLAUDE.md, §4). Nada aqui depende de React.
 *
 * Convenções:
 * - Todo bloco (Statement) tem `id` estável: é usado no destaque bloco ↔ linha
 *   de código e nas mensagens de erro.
 * - Expressões referenciam variáveis por `varId`, nunca pelo nome. Assim,
 *   renomear uma variável atualiza o programa inteiro automaticamente.
 */

import type { BuiltinName } from './builtins';

/** Tipos de dados do Portugol Studio. */
export type DataType = 'inteiro' | 'real' | 'caracter' | 'cadeia' | 'logico';

export const DATA_TYPES: readonly DataType[] = ['inteiro', 'real', 'caracter', 'cadeia', 'logico'];

export interface Variable {
  id: string;
  name: string;
  type: DataType;
  /** Constante: valor fixo (sem variáveis), que não pode ser mudado pelo programa. */
  constValue?: Expr;
  /** Vetor ([tamanho]) ou matriz ([linhas, colunas]). Ausente = variável simples. */
  dims?: number[];
}

/** Limites de tamanho (celular fraco e teste de mesa legível). */
export const MAX_VECTOR = 100;
export const MAX_MATRIX_SIDE = 20;

// ---------------------------------------------------------------------------
// Expressões
// ---------------------------------------------------------------------------

export type ArithmeticOp = '+' | '-' | '*' | '/' | '%';
export type RelationalOp = '==' | '!=' | '<' | '<=' | '>' | '>=';
export type LogicalOp = 'e' | 'ou';
export type BinaryOp = ArithmeticOp | RelationalOp | LogicalOp;
export type UnaryOp = 'neg' | 'nao';

export type Expr =
  | { kind: 'int'; value: number }
  | { kind: 'real'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'char'; value: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'var'; varId: string }
  /** Posição de vetor (`v[i]`) ou matriz (`m[i][j]`). */
  | { kind: 'index'; varId: string; indices: Expr[] }
  /** Chamada de função que devolve valor: `media(n1, n2)`. */
  | { kind: 'call'; fnId: string; args: Expr[] }
  /** Função pronta (Fase 11): `potencia(2, 3)`, `raiz(x)`... Ver core/builtins.ts. */
  | { kind: 'builtin'; name: BuiltinName; args: Expr[] }
  | { kind: 'unary'; op: UnaryOp; operand: Expr }
  | { kind: 'binary'; op: BinaryOp; left: Expr; right: Expr }
  /** Parênteses que o aluno colocou. Mantidos para o código gerado ficar igual ao que ele montou. */
  | { kind: 'group'; inner: Expr };

// ---------------------------------------------------------------------------
// Blocos (comandos)
// ---------------------------------------------------------------------------

export interface ReadStmt {
  kind: 'read';
  id: string;
  varId: string;
  /** Vetor/matriz: em qual posição guardar. */
  indices?: Expr[];
  /**
   * Pergunta opcional mostrada antes da leitura (proposta do protótipo, a validar).
   * Gera `escreva("pergunta")` + `leia(x)` em Portugol e `input("pergunta")` em Python.
   */
  prompt?: string;
}

export interface WriteStmt {
  kind: 'write';
  id: string;
  /** Valores separados por vírgula, como em `escreva("Média: ", media)`. */
  parts: Expr[];
  /**
   * `true`: NÃO pula linha depois (o próximo escreva continua na mesma linha).
   * Ausente = pula linha, como o `print` do Python. Em Portugol o gerador põe "\n";
   * em C++, `endl`. (Proposta a validar com o professor.)
   */
  sameLine?: boolean;
}

export interface AssignStmt {
  kind: 'assign';
  id: string;
  varId: string;
  /** Vetor/matriz: em qual posição guardar. */
  indices?: Expr[];
  value: Expr;
}

export interface IfStmt {
  kind: 'if';
  id: string;
  cond: Expr;
  then: Statement[];
  else: Statement[];
}

export interface WhileStmt {
  kind: 'while';
  id: string;
  cond: Expr;
  body: Statement[];
}

/**
 * `para (inteiro i = de; i <= ate; i += passo)`. O limite `ate` é INCLUSIVO
 * (o gerador Python soma 1 no range). Com passo negativo a condição vira `>=`.
 */
export interface ForStmt {
  kind: 'for';
  id: string;
  varId: string;
  from: Expr;
  to: Expr;
  /** Inteiro diferente de zero. */
  step: number;
  body: Statement[];
}

/** `faca { ... } enquanto (cond)`: repete pelo menos uma vez. */
export interface DoWhileStmt {
  kind: 'dowhile';
  id: string;
  body: Statement[];
  cond: Expr;
}

/** Um caso do escolha: um ou mais valores (literais inteiros ou caracteres). */
export interface SwitchCase {
  values: Expr[];
  body: Statement[];
}

/**
 * `escolha (variavel)`. Padrão do Python (decisão de 2026-11-27): cada caso
 * termina sozinho (o `pare` é automático e aparece no código gerado).
 */
export interface SwitchStmt {
  kind: 'switch';
  id: string;
  varId: string;
  cases: SwitchCase[];
  /** "caso contrario". */
  default: Statement[];
}

/** `pare`: sai da repetição mais próxima. */
export interface BreakStmt {
  kind: 'break';
  id: string;
}

/** Comentário: só aparece no fluxograma e no código gerado. */
export interface CommentStmt {
  kind: 'comment';
  id: string;
  text: string;
}

/** Chamar uma função (normalmente uma "vazio", que não devolve valor). */
export interface CallStmt {
  kind: 'call';
  id: string;
  fnId: string;
  args: Expr[];
}

/** `retorne` (com valor, nas funções que devolvem; sem valor, nas "vazio"). */
export interface ReturnStmt {
  kind: 'return';
  id: string;
  value?: Expr;
}

export type Statement =
  | ReadStmt
  | WriteStmt
  | AssignStmt
  | IfStmt
  | WhileStmt
  | ForStmt
  | DoWhileStmt
  | SwitchStmt
  | BreakStmt
  | CommentStmt
  | CallStmt
  | ReturnStmt;

/**
 * Função (Fase 10). Cada função só enxerga os parâmetros e as variáveis dela,
 * além das constantes (decisão de 2026-11-27: ensina a passar parâmetros).
 */
export interface FunctionDef {
  id: string;
  name: string;
  /** null = "vazio" (não devolve valor). */
  returnType: DataType | null;
  /** Parâmetros. Vetor como parâmetro: `dims: [0]` (qualquer tamanho; vai por referência). */
  params: Variable[];
  /** Variáveis da função. */
  locals: Variable[];
  body: Statement[];
}
export type StatementKind = Statement['kind'];

/** Posição de um cartão na área de trabalho (em px, já encaixada na grade). */
export interface CardPos {
  x: number;
  y: number;
}

export interface Program {
  /**
   * Versão do formato. 1: só o programa principal. 2: com funções e posição
   * dos cartões. Programas da versão 1 abrem sem mudança (os campos novos são opcionais).
   */
  version: 1 | 2;
  name: string;
  variables: Variable[];
  body: Statement[];
  /** Posição dos cartões na área de trabalho (`main` = programa principal). */
  cards?: Record<string, CardPos>;
  /** Funções do aluno (cada uma é um cartão na área de trabalho). */
  functions?: FunctionDef[];
}

/** Chave do cartão do programa principal. */
export const MAIN = 'main';

/** Todas as listas de blocos de topo: o programa principal e o corpo de cada função. */
export function programBodies(program: Program): { owner: string; body: Statement[] }[] {
  return [{ owner: MAIN, body: program.body }, ...(program.functions ?? []).map((f) => ({ owner: f.id, body: f.body }))];
}

/** Variáveis que um cartão enxerga: as dele e as constantes. */
export function scopeVariables(program: Program, owner: string): Variable[] {
  const consts = program.variables.filter((v) => v.constValue);
  if (owner === MAIN) return program.variables;
  const fn = program.functions?.find((f) => f.id === owner);
  return fn ? [...consts, ...fn.params, ...fn.locals] : consts;
}

/** Todas as variáveis do programa (de todos os cartões). */
export function allVariables(program: Program): Variable[] {
  return [...program.variables, ...(program.functions ?? []).flatMap((f) => [...f.params, ...f.locals])];
}

/** Tamanho da grade da área de trabalho: os cartões "grudam" nela. */
export const GRID = 24;
export const snapToGrid = (n: number) => Math.max(0, Math.round(n / GRID) * GRID);

// ---------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------

/** Id curto e aleatório (curto porque o programa vai codificado em links e QR Codes). */
export function newId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

export function emptyProgram(name = 'Novo programa'): Program {
  return { version: 2, name, variables: [], body: [] };
}

/** Os blocos filhos de um bloco, em ordem (vazio para blocos simples). */
export function childLists(stmt: Statement): Statement[][] {
  switch (stmt.kind) {
    case 'if':
      return [stmt.then, stmt.else];
    case 'while':
    case 'for':
    case 'dowhile':
      return [stmt.body];
    case 'switch':
      return [...stmt.cases.map((c) => c.body), stmt.default];
    default:
      return [];
  }
}

/** É uma repetição (onde o `pare` vale)? */
export function isLoop(stmt: Statement): boolean {
  return stmt.kind === 'while' || stmt.kind === 'for' || stmt.kind === 'dowhile';
}

/** Percorre todos os blocos do programa (profundidade primeiro, na ordem do fluxograma). */
export function* walkStatements(body: Statement[]): Generator<Statement> {
  for (const stmt of body) {
    yield stmt;
    for (const list of childLists(stmt)) yield* walkStatements(list);
  }
}

/** Todas as expressões usadas diretamente por um bloco (sem descer nos filhos). */
export function statementExprs(stmt: Statement): Expr[] {
  switch (stmt.kind) {
    case 'break':
    case 'comment':
    case 'switch':
      return [];
    case 'call':
      return stmt.args;
    case 'return':
      return stmt.value ? [stmt.value] : [];
    case 'read':
      return stmt.indices ?? [];
    case 'write':
      return stmt.parts;
    case 'assign':
      return [...(stmt.indices ?? []), stmt.value];
    case 'if':
    case 'while':
    case 'dowhile':
      return [stmt.cond];
    case 'for':
      return [stmt.from, stmt.to];
  }
}

/** Partes diretas de uma expressão (operandos, posições, argumentos). */
export function subExprs(expr: Expr): Expr[] {
  switch (expr.kind) {
    case 'unary':
      return [expr.operand];
    case 'binary':
      return [expr.left, expr.right];
    case 'group':
      return [expr.inner];
    case 'index':
      return expr.indices;
    case 'call':
    case 'builtin':
      return expr.args;
    default:
      return [];
  }
}

/**
 * Algum pedaço da expressão (ela mesma ou qualquer parte, em qualquer
 * profundidade) satisfaz `test`? Use este percorredor em vez de escrever um
 * `switch` parcial: assim nenhum tipo de nó fica de fora.
 */
export function someExpr(expr: Expr, test: (e: Expr) => boolean): boolean {
  return test(expr) || subExprs(expr).some((e) => someExpr(e, test));
}

/** Visita a expressão e todas as partes dela, em qualquer profundidade. */
export function forEachExpr(expr: Expr, visit: (e: Expr) => void): void {
  visit(expr);
  for (const e of subExprs(expr)) forEachExpr(e, visit);
}

/** Ids de todas as variáveis citadas numa expressão. */
export function exprVarIds(expr: Expr, out: string[] = []): string[] {
  switch (expr.kind) {
    case 'var':
      out.push(expr.varId);
      break;
    case 'unary':
      exprVarIds(expr.operand, out);
      break;
    case 'binary':
      exprVarIds(expr.left, out);
      exprVarIds(expr.right, out);
      break;
    case 'group':
      exprVarIds(expr.inner, out);
      break;
    case 'index':
      out.push(expr.varId);
      for (const i of expr.indices) exprVarIds(i, out);
      break;
    case 'call':
    case 'builtin':
      for (const a of expr.args) exprVarIds(a, out);
      break;
    default:
      break;
  }
  return out;
}
