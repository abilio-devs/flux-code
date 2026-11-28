/**
 * Funções prontas (Fase 11): as mais usadas das bibliotecas do Portugol Studio
 * (Matematica, Util, Texto, Tipos). Uma tabela só diz, para cada uma: os tipos,
 * a explicação para o aluno, o cálculo no interpretador e a tradução para
 * Portugol, Python e C++.
 */
import type { DataType } from './ast';
import { INT_MAX, INT_MIN, type Value } from './values';

export type BuiltinName =
  | 'potencia'
  | 'raiz'
  | 'arredondar'
  | 'valor_absoluto'
  | 'sorteia'
  | 'numero_caracteres'
  | 'caixa_alta'
  | 'caixa_baixa'
  | 'extrair_subtexto'
  | 'cadeia_para_inteiro'
  | 'cadeia_para_real'
  | 'inteiro_para_cadeia';

export type BuiltinGroup = 'Matemática' | 'Sorteio' | 'Texto' | 'Conversão';

/** Biblioteca do Portugol Studio: `inclua biblioteca Matematica --> mat`. */
export interface PortugolLib {
  name: 'Matematica' | 'Util' | 'Texto' | 'Tipos';
  alias: 'mat' | 'u' | 'tx' | 'tp';
}

/** Erro de uso (ex.: raiz de número negativo): vira mensagem para o aluno. */
export class BuiltinError extends Error {}

export interface Builtin {
  name: BuiltinName;
  group: BuiltinGroup;
  params: { name: string; type: DataType }[];
  returns: DataType;
  /** Explicação curta que aparece no teclado. */
  help: string;
  lib: PortugolLib;
  /** Nome no Portugol Studio (às vezes com argumentos extras, ex.: raiz(x, 2.0)). */
  portugol(args: string[]): string;
  python(args: string[]): string;
  /** Módulos do Python que a tradução precisa. */
  pyImports?: ('math' | 'random')[];
  cpp(args: string[]): string;
  /** Cabeçalhos e funções auxiliares do C++. */
  cppIncludes?: string[];
  cppHelper?: string;
  /** Cálculo no interpretador (os argumentos já vêm no tipo do parâmetro). */
  run(args: Value[]): Value;
  /** Resultado muda a cada execução (não entra nos testes de equivalência). */
  random?: boolean;
}

const MAT: PortugolLib = { name: 'Matematica', alias: 'mat' };
const UTIL: PortugolLib = { name: 'Util', alias: 'u' };
const TEXTO: PortugolLib = { name: 'Texto', alias: 'tx' };
const TIPOS: PortugolLib = { name: 'Tipos', alias: 'tp' };

const num = (v: Value | undefined) => (v?.v as number) ?? 0;
const txt = (v: Value | undefined) => String(v?.v ?? '');
const real = (v: number): Value => {
  if (!Number.isFinite(v)) throw new BuiltinError('O resultado ficou grande demais (ou não é um número).');
  return { type: 'real', v: v || 0 };
};
const int = (v: number): Value => {
  if (v > INT_MAX || v < INT_MIN) throw new BuiltinError('O resultado ficou grande demais para um inteiro.');
  return { type: 'inteiro', v };
};
const cadeia = (v: string): Value => ({ type: 'cadeia', v });

/** Arredonda "meio para longe do zero" (igual a Portugol Studio e C++; o round do Python é diferente). */
function roundHalfAway(x: number, places: number): number {
  const p = 10 ** places;
  return (Math.sign(x) * Math.round(Math.abs(x) * p + 1e-9)) / p;
}

export const BUILTINS: Record<BuiltinName, Builtin> = {
  potencia: {
    name: 'potencia',
    group: 'Matemática',
    params: [
      { name: 'base', type: 'real' },
      { name: 'expoente', type: 'real' },
    ],
    returns: 'real',
    help: 'potencia(2, 3) = 2 elevado a 3 = 8.0',
    lib: MAT,
    portugol: (a) => `mat.potencia(${a.join(', ')})`,
    python: (a) => `math.pow(${a.join(', ')})`,
    pyImports: ['math'],
    cpp: (a) => `pow(${a.join(', ')})`,
    cppIncludes: ['cmath'],
    run: ([b, e]) => real(Math.pow(num(b), num(e))),
  },
  raiz: {
    name: 'raiz',
    group: 'Matemática',
    params: [{ name: 'numero', type: 'real' }],
    returns: 'real',
    help: 'raiz(16) = raiz quadrada de 16 = 4.0',
    lib: MAT,
    portugol: (a) => `mat.raiz(${a[0]}, 2.0)`,
    python: (a) => `math.sqrt(${a[0]})`,
    pyImports: ['math'],
    cpp: (a) => `sqrt(${a[0]})`,
    cppIncludes: ['cmath'],
    run: ([x]) => {
      if (num(x) < 0) throw new BuiltinError('Não existe raiz quadrada de número negativo (nos números reais).');
      return real(Math.sqrt(num(x)));
    },
  },
  arredondar: {
    name: 'arredondar',
    group: 'Matemática',
    params: [
      { name: 'numero', type: 'real' },
      { name: 'casas', type: 'inteiro' },
    ],
    returns: 'real',
    help: 'arredondar(3.14159, 2) = 3.14',
    lib: MAT,
    portugol: (a) => `mat.arredondar(${a.join(', ')})`,
    // float(): com um inteiro, o round do Python devolveria inteiro (7 e não 7.0).
    python: (a) => `round(float(${a[0]}), ${a[1]})`,
    cpp: (a) => `arredondar(${a.join(', ')})`,
    cppIncludes: ['cmath'],
    cppHelper: 'double arredondar(double x, int casas) {\n    double p = pow(10, casas);\n    return round(x * p) / p;\n}',
    run: ([x, c]) => {
      if (num(c) < 0 || num(c) > 15) throw new BuiltinError('O número de casas do arredondar vai de 0 a 15.');
      return real(roundHalfAway(num(x), num(c)));
    },
  },
  valor_absoluto: {
    name: 'valor_absoluto',
    group: 'Matemática',
    params: [{ name: 'numero', type: 'real' }],
    returns: 'real',
    help: 'valor_absoluto(-7.5) = 7.5 (tira o sinal de menos)',
    lib: MAT,
    portugol: (a) => `mat.valor_absoluto(${a[0]})`,
    python: (a) => `float(abs(${a[0]}))`,
    cpp: (a) => `fabs(${a[0]})`,
    cppIncludes: ['cmath'],
    run: ([x]) => real(Math.abs(num(x))),
  },
  sorteia: {
    name: 'sorteia',
    group: 'Sorteio',
    params: [
      { name: 'menor', type: 'inteiro' },
      { name: 'maior', type: 'inteiro' },
    ],
    returns: 'inteiro',
    help: 'sorteia(1, 6) = um número de 1 a 6, como um dado',
    lib: UTIL,
    portugol: (a) => `u.sorteia(${a.join(', ')})`,
    python: (a) => `random.randint(${a.join(', ')})`,
    pyImports: ['random'],
    cpp: (a) => `sorteia(${a.join(', ')})`,
    cppIncludes: ['cstdlib', 'ctime'],
    cppHelper: 'int sorteia(int menor, int maior) {\n    return menor + rand() % (maior - menor + 1);\n}',
    random: true,
    run: ([a, b]) => {
      if (num(a) > num(b)) throw new BuiltinError('No sorteia, o primeiro número precisa ser menor ou igual ao segundo.');
      return int(num(a) + Math.floor(Math.random() * (num(b) - num(a) + 1)));
    },
  },
  numero_caracteres: {
    name: 'numero_caracteres',
    group: 'Texto',
    params: [{ name: 'texto', type: 'cadeia' }],
    returns: 'inteiro',
    help: 'numero_caracteres("Ana") = 3 (quantas letras e símbolos)',
    lib: TEXTO,
    portugol: (a) => `tx.numero_caracteres(${a[0]})`,
    python: (a) => `len(${a[0]})`,
    cpp: (a) => `(int) string(${a[0]}).length()`,
    run: ([s]) => int(Array.from(txt(s)).length),
  },
  caixa_alta: {
    name: 'caixa_alta',
    group: 'Texto',
    params: [{ name: 'texto', type: 'cadeia' }],
    returns: 'cadeia',
    help: 'caixa_alta("Ana") = "ANA"',
    lib: TEXTO,
    portugol: (a) => `tx.caixa_alta(${a[0]})`,
    python: (a) => `${a[0]}.upper()`,
    cpp: (a) => `caixa_alta(${a[0]})`,
    cppIncludes: ['cctype'],
    cppHelper: 'string caixa_alta(string s) {\n    for (char &c : s) c = toupper((unsigned char) c);\n    return s;\n}',
    run: ([s]) => cadeia(txt(s).toUpperCase()),
  },
  caixa_baixa: {
    name: 'caixa_baixa',
    group: 'Texto',
    params: [{ name: 'texto', type: 'cadeia' }],
    returns: 'cadeia',
    help: 'caixa_baixa("Ana") = "ana"',
    lib: TEXTO,
    portugol: (a) => `tx.caixa_baixa(${a[0]})`,
    python: (a) => `${a[0]}.lower()`,
    cpp: (a) => `caixa_baixa(${a[0]})`,
    cppIncludes: ['cctype'],
    cppHelper: 'string caixa_baixa(string s) {\n    for (char &c : s) c = tolower((unsigned char) c);\n    return s;\n}',
    run: ([s]) => cadeia(txt(s).toLowerCase()),
  },
  extrair_subtexto: {
    name: 'extrair_subtexto',
    group: 'Texto',
    params: [
      { name: 'texto', type: 'cadeia' },
      { name: 'inicio', type: 'inteiro' },
      { name: 'fim', type: 'inteiro' },
    ],
    returns: 'cadeia',
    help: 'extrair_subtexto("Brasil", 0, 3) = "Bra" (do início até antes do fim)',
    lib: TEXTO,
    portugol: (a) => `tx.extrair_subtexto(${a.join(', ')})`,
    python: (a) => `${a[0]}[${a[1]}:${a[2]}]`,
    cpp: (a) => `string(${a[0]}).substr(${a[1]}, (${a[2]}) - (${a[1]}))`,
    run: ([s, i, f]) => {
      const chars = Array.from(txt(s));
      const a = num(i);
      const b = num(f);
      if (a < 0 || b > chars.length || a > b) {
        throw new BuiltinError(`No extrair_subtexto, as posições precisam ficar entre 0 e ${chars.length} (o tamanho do texto), com o início antes do fim.`);
      }
      return cadeia(chars.slice(a, b).join(''));
    },
  },
  cadeia_para_inteiro: {
    name: 'cadeia_para_inteiro',
    group: 'Conversão',
    params: [{ name: 'texto', type: 'cadeia' }],
    returns: 'inteiro',
    help: 'cadeia_para_inteiro("42") = 42',
    lib: TIPOS,
    portugol: (a) => `tp.cadeia_para_inteiro(${a[0]}, 10)`,
    python: (a) => `int(${a[0]})`,
    cpp: (a) => `stoi(${a[0]})`,
    run: ([s]) => {
      const t = txt(s).trim();
      if (!/^[+-]?\d+$/.test(t)) throw new BuiltinError(`“${txt(s)}” não é um número inteiro, então não dá para converter.`);
      return int(Number(t));
    },
  },
  cadeia_para_real: {
    name: 'cadeia_para_real',
    group: 'Conversão',
    params: [{ name: 'texto', type: 'cadeia' }],
    returns: 'real',
    help: 'cadeia_para_real("7.5") = 7.5',
    lib: TIPOS,
    portugol: (a) => `tp.cadeia_para_real(${a[0]})`,
    python: (a) => `float(${a[0]})`,
    cpp: (a) => `stod(${a[0]})`,
    run: ([s]) => {
      const t = txt(s).trim();
      if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) throw new BuiltinError(`“${txt(s)}” não é um número, então não dá para converter (use ponto: 7.5).`);
      return real(Number(t));
    },
  },
  inteiro_para_cadeia: {
    name: 'inteiro_para_cadeia',
    group: 'Conversão',
    params: [{ name: 'numero', type: 'inteiro' }],
    returns: 'cadeia',
    help: 'inteiro_para_cadeia(42) = "42"',
    lib: TIPOS,
    portugol: (a) => `tp.inteiro_para_cadeia(${a[0]}, 10)`,
    python: (a) => `str(${a[0]})`,
    cpp: (a) => `to_string(${a[0]})`,
    run: ([n]) => cadeia(String(num(n))),
  },
};

export const BUILTIN_LIST: readonly Builtin[] = Object.values(BUILTINS);
export const isBuiltinName = (s: string): s is BuiltinName => s in BUILTINS;
