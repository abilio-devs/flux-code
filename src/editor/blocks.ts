/**
 * Informações dos tipos de bloco e o "rascunho" usado enquanto o aluno edita
 * um bloco (campos podem estar vazios até ele terminar).
 */
import type { DataType, Expr, Statement, StatementKind, SwitchCase, Variable } from '../core/ast';
import type { ShapeKind } from '../flow/layout';

export interface BlockInfo {
  name: string;
  description: string;
  shape: ShapeKind;
}

export const BLOCK_INFO: Record<StatementKind, BlockInfo> = {
  read: { name: 'Leia', description: 'O usuário digita um valor', shape: 'io' },
  write: { name: 'Escreva', description: 'Mostra uma mensagem na tela', shape: 'io' },
  assign: { name: 'Atribuição', description: 'Calcula e guarda numa variável', shape: 'process' },
  if: { name: 'Se / Senão', description: 'Escolhe entre dois caminhos', shape: 'decision' },
  while: { name: 'Enquanto', description: 'Repete enquanto a condição for verdadeira', shape: 'loop' },
  for: { name: 'Para', description: 'Repete um número certo de vezes', shape: 'loop' },
  dowhile: { name: 'Faça-enquanto', description: 'Faz uma vez e repete enquanto for verdadeiro', shape: 'loop' },
  switch: { name: 'Escolha', description: 'Um caminho para cada valor (menu de opções)', shape: 'decision' },
  break: { name: 'Pare', description: 'Sai da repetição na hora', shape: 'stop' },
  comment: { name: 'Comentário', description: 'Uma anotação que não executa', shape: 'note' },
  call: { name: 'Chamar função', description: 'Roda uma função que você criou', shape: 'process' },
  return: { name: 'Retorne', description: 'Sai da função devolvendo um valor', shape: 'terminal' },
};

export const BLOCK_ORDER: readonly StatementKind[] = ['read', 'write', 'assign', 'if', 'switch', 'while', 'for', 'dowhile', 'break', 'call', 'return', 'comment'];

export interface TypeInfo {
  label: string;
  description: string;
  examples: string;
}

export const TYPE_INFO: Record<DataType, TypeInfo> = {
  inteiro: { label: 'inteiro', description: 'Números sem vírgula', examples: 'idade, quantidade, ano' },
  real: { label: 'real', description: 'Números com casas decimais', examples: 'nota, preço, altura' },
  cadeia: { label: 'cadeia', description: 'Textos', examples: 'nome, cidade, frase' },
  caracter: { label: 'caracter', description: 'Uma letra ou símbolo só', examples: 'opção (S/N), turma' },
  logico: { label: 'logico', description: 'Verdadeiro ou falso', examples: 'aprovado, ligado' },
};

export interface Draft {
  kind: StatementKind;
  varId: string | null;
  prompt: string;
  parts: Expr[];
  /** Escreva: pular linha depois de mostrar. */
  newline: boolean;
  value: Expr | null;
  cond: Expr | null;
  from: Expr | null;
  to: Expr | null;
  step: number;
  /** Escolha: os casos (os blocos de dentro vêm junto, para não se perderem ao editar). */
  cases: SwitchCase[];
  /** Comentário. */
  text: string;
  /** Leia/Atribuição em vetor: a posição (uma por dimensão). */
  indices: (Expr | null)[];
  /** Chamar função: qual função e os valores de cada parâmetro. */
  fnId: string | null;
  args: (Expr | null)[];
}

export function emptyDraft(kind: StatementKind, variables: readonly Variable[]): Draft {
  return {
    kind,
    // Contador do Para: um inteiro simples (vetor e constante não podem contar).
    varId: kind === 'for' ? (variables.find((v) => v.type === 'inteiro' && !v.dims && !v.constValue)?.id ?? null) : null,
    prompt: '',
    parts: [],
    newline: true,
    value: null,
    cond: null,
    from: { kind: 'int', value: 1 },
    to: { kind: 'int', value: 10 },
    step: 1,
    cases: kind === 'switch' ? [{ values: [], body: [] }] : [],
    text: '',
    indices: [],
    fnId: null,
    args: [],
  };
}

export function draftFromStatement(stmt: Statement): Draft {
  const d: Draft = { ...emptyDraft(stmt.kind, []), from: null, to: null };
  switch (stmt.kind) {
    case 'read':
      return { ...d, varId: stmt.varId, prompt: stmt.prompt ?? '', indices: stmt.indices ?? [] };
    case 'write':
      return { ...d, parts: stmt.parts, newline: !stmt.sameLine };
    case 'assign':
      return { ...d, varId: stmt.varId, value: stmt.value, indices: stmt.indices ?? [] };
    case 'if':
    case 'while':
      return { ...d, cond: stmt.cond };
    case 'for':
      return { ...d, varId: stmt.varId, from: stmt.from, to: stmt.to, step: stmt.step };
    case 'dowhile':
      return { ...d, cond: stmt.cond };
    case 'switch':
      return { ...d, varId: stmt.varId, cases: stmt.cases };
    case 'comment':
      return { ...d, text: stmt.text };
    case 'call':
      return { ...d, fnId: stmt.fnId, args: stmt.args };
    case 'return':
      return { ...d, value: stmt.value ?? null };
    case 'break':
      return d;
  }
}

export type DraftResult = { ok: true; stmt: Statement } | { ok: false; missing: string };

/**
 * Transforma o rascunho num bloco de verdade. `base` é o bloco que está sendo
 * editado: os blocos de dentro dele (corpo do laço, caminhos do Se) são mantidos.
 */
export function draftToStatement(d: Draft, id: string, base?: Statement): DraftResult {
  const missing = (msg: string): DraftResult => ({ ok: false, missing: msg });
  switch (d.kind) {
    case 'read': {
      if (!d.varId) return missing('Escolha em qual variável guardar o valor digitado.');
      if (d.indices.some((i) => !i)) return missing('Escolha a posição do vetor.');
      const stmt: Statement = { kind: 'read', id, varId: d.varId };
      if (d.prompt.trim() !== '') stmt.prompt = d.prompt;
      if (d.indices.length > 0) stmt.indices = d.indices as Expr[];
      return { ok: true, stmt };
    }
    case 'write':
      if (d.parts.length === 0) return missing('Adicione pelo menos um valor para mostrar na tela.');
      return { ok: true, stmt: d.newline ? { kind: 'write', id, parts: d.parts } : { kind: 'write', id, parts: d.parts, sameLine: true } };
    case 'assign':
      if (!d.varId) return missing('Escolha a variável que vai guardar o resultado.');
      if (d.indices.some((i) => !i)) return missing('Escolha a posição do vetor.');
      if (!d.value) return missing('Monte o valor (o cálculo) que vai ser guardado.');
      return {
        ok: true,
        stmt: d.indices.length > 0 ? { kind: 'assign', id, varId: d.varId, indices: d.indices as Expr[], value: d.value } : { kind: 'assign', id, varId: d.varId, value: d.value },
      };
    case 'if':
      if (!d.cond) return missing('Monte a condição do Se.');
      return {
        ok: true,
        stmt: { kind: 'if', id, cond: d.cond, then: base?.kind === 'if' ? base.then : [], else: base?.kind === 'if' ? base.else : [] },
      };
    case 'while':
      if (!d.cond) return missing('Monte a condição do Enquanto.');
      return { ok: true, stmt: { kind: 'while', id, cond: d.cond, body: base?.kind === 'while' ? base.body : [] } };
    case 'for':
      if (!d.varId) return missing('Escolha a variável que vai contar as repetições (tipo inteiro).');
      if (!d.from) return missing('Escolha onde a contagem começa.');
      if (!d.to) return missing('Escolha onde a contagem termina.');
      if (!Number.isInteger(d.step) || d.step === 0) return missing('O passo precisa ser diferente de zero.');
      return {
        ok: true,
        stmt: { kind: 'for', id, varId: d.varId, from: d.from, to: d.to, step: d.step, body: base?.kind === 'for' ? base.body : [] },
      };
    case 'dowhile':
      if (!d.cond) return missing('Monte a condição do Faça-enquanto.');
      return { ok: true, stmt: { kind: 'dowhile', id, cond: d.cond, body: base?.kind === 'dowhile' ? base.body : [] } };
    case 'switch':
      if (!d.varId) return missing('Escolha a variável (inteiro ou caracter) que decide o caminho.');
      if (d.cases.length === 0) return missing('Adicione pelo menos um caso.');
      if (d.cases.some((c) => c.values.length === 0)) return missing('Todo caso precisa de pelo menos um valor.');
      return { ok: true, stmt: { kind: 'switch', id, varId: d.varId, cases: d.cases, default: base?.kind === 'switch' ? base.default : [] } };
    case 'break':
      return { ok: true, stmt: { kind: 'break', id } };
    case 'call':
      if (!d.fnId) return missing('Escolha a função que vai ser chamada.');
      if (d.args.some((a) => !a)) return missing('Preencha o valor de cada parâmetro da função.');
      return { ok: true, stmt: { kind: 'call', id, fnId: d.fnId, args: d.args as Expr[] } };
    case 'return':
      return { ok: true, stmt: d.value ? { kind: 'return', id, value: d.value } : { kind: 'return', id } };
    case 'comment':
      if (d.text.trim() === '') return missing('Escreva o comentário.');
      return { ok: true, stmt: { kind: 'comment', id, text: d.text.trim() } };
  }
}
