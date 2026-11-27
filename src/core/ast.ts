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

/** Tipos de dados do Portugol Studio. */
export type DataType = 'inteiro' | 'real' | 'caracter' | 'cadeia' | 'logico';

export const DATA_TYPES: readonly DataType[] = ['inteiro', 'real', 'caracter', 'cadeia', 'logico'];

export interface Variable {
  id: string;
  name: string;
  type: DataType;
}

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

export type Statement = ReadStmt | WriteStmt | AssignStmt | IfStmt | WhileStmt | ForStmt;
export type StatementKind = Statement['kind'];

export interface Program {
  /** Versão do formato, para migrar programas salvos/compartilhados no futuro. */
  version: 1;
  name: string;
  variables: Variable[];
  body: Statement[];
}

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
  return { version: 1, name, variables: [], body: [] };
}

/** Os blocos filhos de um bloco, em ordem (vazio para blocos simples). */
export function childLists(stmt: Statement): Statement[][] {
  switch (stmt.kind) {
    case 'if':
      return [stmt.then, stmt.else];
    case 'while':
    case 'for':
      return [stmt.body];
    default:
      return [];
  }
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
    case 'read':
      return [];
    case 'write':
      return stmt.parts;
    case 'assign':
      return [stmt.value];
    case 'if':
    case 'while':
      return [stmt.cond];
    case 'for':
      return [stmt.from, stmt.to];
  }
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
    default:
      break;
  }
  return out;
}
