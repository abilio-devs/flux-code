/**
 * Fichas (tokens) que o aluno toca no teclado do app para montar uma expressão,
 * e a conversão fichas ↔ árvore de expressão.
 *
 * Precedência (igual ao Portugol Studio / C), da mais fraca para a mais forte:
 *   ou  <  e  <  == !=  <  < <= > >=  <  + -  <  * / %  <  unários (- e nao)
 * ATENÇÃO para o gerador Python: lá o `not` é mais fraco que as comparações,
 * então o gerador precisa pôr parênteses (ex.: `nao a == b` → `(not a) == b`).
 */
import type { BinaryOp, Expr } from './ast';
import type { BuiltinName } from './builtins';
import { formatNumber } from './format';

export type Token =
  | { kind: 'var'; varId: string }
  /** Número como o aluno digitou: "7", "7.5". Com ponto vira real. */
  | { kind: 'number'; text: string }
  | { kind: 'text'; value: string }
  | { kind: 'char'; value: string }
  | { kind: 'bool'; value: boolean }
  /** `-` pode ser binário (a - b) ou unário (-a): o parser decide pela posição. */
  | { kind: 'op'; op: BinaryOp | 'nao' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  /** Posição de vetor: `notas` `[` `i` `]`. */
  | { kind: 'lbracket' }
  | { kind: 'rbracket' }
  /** Chamada de função: `media` `(` `a` `,` `b` `)`. */
  | { kind: 'call'; fnId: string }
  /** Função pronta: `potencia` `(` `2` `,` `3` `)`. */
  | { kind: 'builtin'; name: BuiltinName }
  | { kind: 'comma' };

export type ParseResult = { ok: true; expr: Expr } | { ok: false; message: string; empty?: boolean };

const LEVELS: readonly (readonly BinaryOp[])[] = [
  ['ou'],
  ['e'],
  ['==', '!='],
  ['<', '<=', '>', '>='],
  ['+', '-'],
  ['*', '/', '%'],
];

class ParseError extends Error {}

function tokenSymbol(t: Token | undefined): string {
  if (!t) return '';
  switch (t.kind) {
    case 'op':
      return t.op;
    case 'lparen':
      return '(';
    case 'rparen':
      return ')';
    case 'lbracket':
      return '[';
    case 'rbracket':
      return ']';
    case 'comma':
      return ',';
    case 'number':
      return t.text;
    default:
      return '';
  }
}

const NUMBER = /^[0-9]+(\.[0-9]+)?$/;

class Parser {
  private pos = 0;
  constructor(private readonly tokens: readonly Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private take(): Token | undefined {
    return this.tokens[this.pos++];
  }

  parseAll(): Expr {
    const expr = this.parseLevel(0);
    const rest = this.peek();
    if (rest) {
      if (rest.kind === 'rparen') throw new ParseError('Tem um “)” sem o “(” correspondente.');
      if (rest.kind === 'rbracket') throw new ParseError('Tem um “]” sem o “[” correspondente.');
      if (rest.kind === 'comma') throw new ParseError('A vírgula só separa os valores dentro dos parênteses de uma função.');
      // Todo operador binário é consumido pelos níveis; só sobra o `nao` fora de lugar.
      if (rest.kind === 'op') throw new ParseError('O “nao” vai antes de uma condição, por exemplo: nao (a > b).');
      throw new ParseError('Falta um operador entre dois valores.');
    }
    return expr;
  }

  private parseLevel(level: number): Expr {
    const ops = LEVELS[level];
    if (!ops) return this.parseUnary();
    let left = this.parseLevel(level + 1);
    for (;;) {
      const t = this.peek();
      if (!t || t.kind !== 'op' || t.op === 'nao' || !ops.includes(t.op)) return left;
      this.take();
      const right = this.parseLevel(level + 1);
      left = { kind: 'binary', op: t.op, left, right };
    }
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t?.kind === 'op' && (t.op === '-' || t.op === 'nao')) {
      this.take();
      const operand = this.parseUnary();
      return { kind: 'unary', op: t.op === '-' ? 'neg' : 'nao', operand };
    }
    return this.parsePrimary();
  }

  /** `( a , b )` depois do nome de uma função. */
  private parseArgs(): Expr[] {
    if (this.take()?.kind !== 'lparen') throw new ParseError('Depois do nome da função vem o “(”.');
    const args: Expr[] = [];
    if (this.peek()?.kind === 'rparen') {
      this.take();
      return args;
    }
    for (;;) {
      if (this.peek()?.kind === 'comma' || this.peek()?.kind === 'rparen') throw new ParseError('Falta um valor entre as vírgulas da função.');
      args.push(this.parseLevel(0));
      const sep = this.take();
      if (!sep) throw new ParseError('Falta fechar o parêntese da função.');
      if (sep.kind === 'rparen') return args;
      if (sep.kind !== 'comma') throw new ParseError('Falta uma vírgula ou um operador entre os valores.');
    }
  }

  private parsePrimary(): Expr {
    const prev = this.tokens[this.pos - 1];
    const t = this.take();
    if (!t) {
      throw new ParseError(prev ? `Falta um valor depois do “${tokenSymbol(prev)}”.` : 'A expressão está vazia.');
    }
    switch (t.kind) {
      case 'var': {
        const indices: Expr[] = [];
        while (this.peek()?.kind === 'lbracket') {
          this.take();
          if (this.peek()?.kind === 'rbracket') throw new ParseError('Os colchetes estão vazios: coloque a posição, ex.: [0] ou [i].');
          const index = this.parseLevel(0);
          const close = this.take();
          if (!close) throw new ParseError('Falta fechar o colchete “]”.');
          if (close.kind !== 'rbracket') throw new ParseError(close.kind === 'rparen' ? 'Tem um “)” dentro do colchete sem o “(” correspondente.' : 'Falta um operador entre dois valores.');
          indices.push(index);
        }
        return indices.length > 0 ? { kind: 'index', varId: t.varId, indices } : { kind: 'var', varId: t.varId };
      }
      case 'call':
      case 'builtin': {
        const args = this.parseArgs();
        return t.kind === 'call' ? { kind: 'call', fnId: t.fnId, args } : { kind: 'builtin', name: t.name, args };
      }
      case 'comma':
        throw new ParseError('A vírgula só separa os valores dentro dos parênteses de uma função.');
      case 'lbracket':
        throw new ParseError('O “[” vem logo depois do nome de um vetor, ex.: notas[i].');
      case 'rbracket':
        throw new ParseError('Falta a posição antes do “]”.');
      case 'number': {
        if (!NUMBER.test(t.text)) throw new ParseError(`O número “${t.text}” está incompleto.`);
        const value = Number(t.text);
        return t.text.includes('.') ? { kind: 'real', value } : { kind: 'int', value };
      }
      case 'text':
        return { kind: 'text', value: t.value };
      case 'char':
        return { kind: 'char', value: t.value };
      case 'bool':
        return { kind: 'bool', value: t.value };
      case 'lparen': {
        if (this.peek()?.kind === 'rparen') throw new ParseError('Tem um parêntese vazio.');
        const inner = this.parseLevel(0);
        const close = this.take();
        if (!close) throw new ParseError('Falta fechar um parêntese.');
        if (close.kind === 'rbracket') throw new ParseError('Falta fechar o parêntese antes do “]”.');
        if (close.kind === 'comma') throw new ParseError('A vírgula só separa os valores dentro dos parênteses de uma função.');
        if (close.kind !== 'rparen') throw new ParseError('Falta um operador entre dois valores.');
        return { kind: 'group', inner };
      }
      case 'rparen':
        throw new ParseError(prev ? `Falta um valor antes do “)”.` : 'A expressão não pode começar com “)”.');
      case 'op':
        if (!prev || prev.kind === 'lparen') {
          throw new ParseError(`Não dá para começar com “${t.op}”: falta um valor antes dele.`);
        }
        throw new ParseError(`Dois operadores seguidos: falta um valor entre “${tokenSymbol(prev)}” e “${t.op}”.`);
    }
  }
}

/** Converte as fichas que o aluno montou numa árvore de expressão. */
export function parseTokens(tokens: readonly Token[]): ParseResult {
  if (tokens.length === 0) {
    return { ok: false, empty: true, message: 'Toque nas fichas para montar a expressão.' };
  }
  try {
    return { ok: true, expr: new Parser(tokens).parseAll() };
  } catch (e) {
    if (e instanceof ParseError) return { ok: false, message: e.message };
    throw e;
  }
}

/**
 * Converte uma expressão de volta em fichas (para o aluno editar).
 * `parseTokens(exprToTokens(e))` devolve `e` quando `e` veio do parser.
 */
export function exprToTokens(expr: Expr, out: Token[] = []): Token[] {
  switch (expr.kind) {
    case 'int':
      out.push({ kind: 'number', text: formatNumber(expr.value, false) });
      break;
    case 'real':
      out.push({ kind: 'number', text: formatNumber(expr.value, true) });
      break;
    case 'text':
      out.push({ kind: 'text', value: expr.value });
      break;
    case 'char':
      out.push({ kind: 'char', value: expr.value });
      break;
    case 'bool':
      out.push({ kind: 'bool', value: expr.value });
      break;
    case 'var':
      out.push({ kind: 'var', varId: expr.varId });
      break;
    case 'builtin':
    case 'call':
      out.push(expr.kind === 'call' ? { kind: 'call', fnId: expr.fnId } : { kind: 'builtin', name: expr.name }, { kind: 'lparen' });
      expr.args.forEach((a, i) => {
        if (i > 0) out.push({ kind: 'comma' });
        exprToTokens(a, out);
      });
      out.push({ kind: 'rparen' });
      break;
    case 'index':
      out.push({ kind: 'var', varId: expr.varId });
      for (const i of expr.indices) {
        out.push({ kind: 'lbracket' });
        exprToTokens(i, out);
        out.push({ kind: 'rbracket' });
      }
      break;
    case 'group':
      out.push({ kind: 'lparen' });
      exprToTokens(expr.inner, out);
      out.push({ kind: 'rparen' });
      break;
    case 'unary':
      out.push({ kind: 'op', op: expr.op === 'neg' ? '-' : 'nao' });
      exprToTokens(expr.operand, out);
      break;
    case 'binary':
      exprToTokens(expr.left, out);
      out.push({ kind: 'op', op: expr.op });
      exprToTokens(expr.right, out);
      break;
  }
  return out;
}
