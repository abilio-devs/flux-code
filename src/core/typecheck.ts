/**
 * Verificação de tipos das expressões, com a semântica do Portugol Studio
 * (ver CLAUDE.md §5). Mensagens escritas para o aluno.
 */
import type { BinaryOp, DataType, Expr, FunctionDef, Variable } from './ast';
import { BUILTINS } from './builtins';
import { INT_MAX, INT_MIN } from './values';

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

/** Variáveis que um trecho do programa enxerga (e as funções que ele pode chamar). */
export type VarLookup = ReadonlyMap<string, Variable> & { readonly fns?: ReadonlyMap<string, FunctionDef> };

export function varLookup(vars: readonly Variable[], fns: readonly FunctionDef[] = []): VarLookup {
  return Object.assign(new Map(vars.map((v) => [v.id, v])), { fns: new Map(fns.map((f) => [f.id, f])) });
}

/** Mensagem do argumento que não combina com o parâmetro (null = combina). */
export function argIssue(fn: FunctionDef, index: number, arg: Expr, vars: VarLookup): string | null {
  const p = fn.params[index];
  if (!p) return null;
  if (p.dims) {
    const v = arg.kind === 'var' ? vars.get(arg.varId) : undefined;
    if (!v?.dims || v.dims.length !== p.dims.length || v.type !== p.type) {
      return `O parâmetro “${p.name}” de ${fn.name} espera um ${p.dims.length === 1 ? 'vetor' : 'matriz'} de ${p.type} (só o nome, sem posição).`;
    }
    return null;
  }
  const r = inferType(arg, vars);
  if (!r.ok) return r.message;
  if (!canAssign(p.type, r.type)) return `O parâmetro “${p.name}” de ${fn.name} espera ${TYPE_LABEL[p.type]}, mas recebeu ${TYPE_LABEL[r.type]}.`;
  return null;
}

export function inferType(expr: Expr, vars: VarLookup): TypeResult {
  switch (expr.kind) {
    case 'int':
      // O inteiro tem 32 bits (como no Portugol Studio, no C++ e no ESP-32).
      if (expr.value > INT_MAX || expr.value < INT_MIN) return fail(`O número ${expr.value} não cabe num inteiro (vai até 2147483647). Para números grandes, use real: ${expr.value}.0`);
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
    case 'call': {
      const fn = vars.fns?.get(expr.fnId);
      if (!fn) return fail('Esta expressão chama uma função que foi apagada.');
      if (!fn.returnType) return fail(`A função ${fn.name} é “vazio”: ela não devolve valor, então não dá para usar numa conta. Use o bloco Chamar função.`);
      if (expr.args.length !== fn.params.length) {
        return fail(`A função ${fn.name} precisa de ${fn.params.length} ${fn.params.length === 1 ? 'valor' : 'valores'} entre os parênteses, mas recebeu ${expr.args.length}.`);
      }
      for (const [i, a] of expr.args.entries()) {
        const issue = argIssue(fn, i, a, vars);
        if (issue) return fail(issue);
      }
      return ok(fn.returnType);
    }
    case 'builtin': {
      const b = BUILTINS[expr.name];
      if (expr.args.length !== b.params.length) {
        return fail(`A função ${b.name} precisa de ${b.params.length} ${b.params.length === 1 ? 'valor' : 'valores'} entre os parênteses, mas recebeu ${expr.args.length}.`);
      }
      for (const [i, a] of expr.args.entries()) {
        const r = inferType(a, vars);
        if (!r.ok) return r;
        const p = b.params[i]!;
        if (!canAssign(p.type, r.type)) return fail(`O ${p.name} de ${b.name} precisa ser ${TYPE_LABEL[p.type]}, mas é ${TYPE_LABEL[r.type]}.`);
      }
      return ok(b.returns);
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
