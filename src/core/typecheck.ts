/**
 * Verificação de tipos das expressões, com a semântica do Portugol Studio
 * (ver CLAUDE.md §5). Mensagens escritas para o aluno.
 */
import type { BinaryOp, DataType, Expr, Variable } from './ast';

export type TypeResult = { ok: true; type: DataType } | { ok: false; message: string };

/** Como o tipo aparece nas mensagens para o aluno. */
export const TYPE_LABEL: Record<DataType, string> = {
  inteiro: 'número inteiro',
  real: 'número real',
  cadeia: 'texto (cadeia)',
  caracter: 'caractere',
  logico: 'verdadeiro/falso (logico)',
};

/** Como o operador aparece nas mensagens. */
export function opSymbol(op: BinaryOp | 'neg' | 'nao'): string {
  return op === 'neg' ? '-' : op;
}

const ok = (type: DataType): TypeResult => ({ ok: true, type });
const fail = (message: string): TypeResult => ({ ok: false, message });

const isNumeric = (t: DataType) => t === 'inteiro' || t === 'real';
const isTextual = (t: DataType) => t === 'cadeia' || t === 'caracter';

export type VarLookup = ReadonlyMap<string, Variable>;

export function varLookup(vars: readonly Variable[]): VarLookup {
  return new Map(vars.map((v) => [v.id, v]));
}

export function inferType(expr: Expr, vars: VarLookup): TypeResult {
  switch (expr.kind) {
    case 'int':
      return ok('inteiro');
    case 'real':
      return ok('real');
    case 'text':
      return ok('cadeia');
    case 'char':
      return ok('caracter');
    case 'bool':
      return ok('logico');
    case 'var': {
      const v = vars.get(expr.varId);
      if (!v) return fail('Esta expressão usa uma variável que foi apagada.');
      if (v.dims) return fail(`“${v.name}” é ${v.dims.length === 1 ? 'um vetor' : 'uma matriz'}: escolha a posição, ex.: ${v.name}${v.dims.map(() => '[0]').join('')}.`);
      return ok(v.type);
    }
    case 'index': {
      const v = vars.get(expr.varId);
      if (!v) return fail('Esta expressão usa uma variável que foi apagada.');
      if (!v.dims) return fail(`“${v.name}” não é um vetor: tire os colchetes [ ].`);
      if (expr.indices.length !== v.dims.length) {
        return fail(v.dims.length === 1 ? `“${v.name}” é um vetor: use uma posição só, ex.: ${v.name}[0].` : `“${v.name}” é uma matriz: use linha e coluna, ex.: ${v.name}[0][0].`);
      }
      for (const i of expr.indices) {
        const r = inferType(i, vars);
        if (!r.ok) return r;
        if (r.type !== 'inteiro') return fail('A posição dentro dos colchetes [ ] precisa ser um número inteiro.');
      }
      return ok(v.type);
    }
    case 'group':
      return inferType(expr.inner, vars);
    case 'unary': {
      const r = inferType(expr.operand, vars);
      if (!r.ok) return r;
      if (expr.op === 'neg') {
        return isNumeric(r.type) ? r : fail('O sinal de menos só funciona com números.');
      }
      return r.type === 'logico' ? r : fail('O “nao” só funciona com verdadeiro ou falso (logico).');
    }
    case 'binary': {
      const l = inferType(expr.left, vars);
      if (!l.ok) return l;
      const r = inferType(expr.right, vars);
      if (!r.ok) return r;
      return binaryType(expr.op, l.type, r.type);
    }
  }
}

function binaryType(op: BinaryOp, a: DataType, b: DataType): TypeResult {
  switch (op) {
    case '+':
      if (isNumeric(a) && isNumeric(b)) return ok(a === 'inteiro' && b === 'inteiro' ? 'inteiro' : 'real');
      // Concatenação: texto + qualquer coisa vira texto.
      // ATENÇÃO para o gerador C++: string + número não compila (precisa de to_string).
      if (a === 'cadeia' || b === 'cadeia') return ok('cadeia');
      if (isTextual(a) && isTextual(b)) return fail('Para juntar textos, pelo menos um deles precisa ser cadeia.');
      return fail(`Não dá para somar ${TYPE_LABEL[a]} com ${TYPE_LABEL[b]}.`);
    case '-':
    case '*':
    case '/':
      if (isNumeric(a) && isNumeric(b)) {
        // Regra do Portugol Studio e do C++: inteiro / inteiro = inteiro (7 / 2 = 3).
        return ok(a === 'inteiro' && b === 'inteiro' ? 'inteiro' : 'real');
      }
      return fail(`O “${op}” só funciona com números.`);
    case '%':
      if (a === 'inteiro' && b === 'inteiro') return ok('inteiro');
      return fail('O % (resto da divisão) só funciona com números inteiros.');
    case '<':
    case '<=':
    case '>':
    case '>=':
      if (isNumeric(a) && isNumeric(b)) return ok('logico');
      return fail(`O “${op}” só compara números.`);
    case '==':
    case '!=':
      if ((isNumeric(a) && isNumeric(b)) || a === b) return ok('logico');
      return fail(`Não dá para comparar ${TYPE_LABEL[a]} com ${TYPE_LABEL[b]}.`);
    case 'e':
    case 'ou':
      if (a === 'logico' && b === 'logico') return ok('logico');
      return fail(`O “${op}” junta condições: os dois lados precisam dar verdadeiro ou falso.`);
  }
}

/**
 * Um valor do tipo `value` pode ser guardado numa variável do tipo `target`?
 * Aceita: mesmo tipo, inteiro → real e caracter → cadeia.
 */
export function canAssign(target: DataType, value: DataType): boolean {
  return target === value || (target === 'real' && value === 'inteiro') || (target === 'cadeia' && value === 'caracter');
}

export function assignMessage(varName: string, target: DataType, value: DataType): string {
  if (target === 'inteiro' && value === 'real') {
    return `“${varName}” é inteiro, mas o resultado é um número real (com casas decimais). Mude o tipo de “${varName}” para real ou faça uma conta só com inteiros.`;
  }
  return `“${varName}” guarda ${TYPE_LABEL[target]} e não pode receber ${TYPE_LABEL[value]}.`;
}
