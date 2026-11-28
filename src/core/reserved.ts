/**
 * Palavras que NÃO podem ser nome de variável, porque quebrariam o programa em
 * alguma das linguagens que o app mostra (Portugol, C++ ou Python).
 * Inclui também nomes que o próprio código gerado usa (ex.: `cout`, `input`).
 */

export type Language = 'Portugol' | 'C++' | 'Python';

const PORTUGOL = [
  'programa', 'funcao', 'inicio', 'inteiro', 'real', 'caracter', 'cadeia', 'logico', 'vazio',
  'verdadeiro', 'falso', 'se', 'senao', 'enquanto', 'faca', 'para', 'escolha', 'caso', 'pare',
  'contrario', 'retorne', 'const', 'inclua', 'biblioteca', 'e', 'ou', 'nao', 'leia', 'escreva', 'limpa',
  // Funções prontas e as bibliotecas (Fase 11)
  'mat', 'u', 'tx', 'tp', 'potencia', 'raiz', 'arredondar', 'valor_absoluto', 'sorteia', 'numero_caracteres', 'caixa_alta',
  'caixa_baixa', 'extrair_subtexto', 'cadeia_para_inteiro', 'cadeia_para_real', 'inteiro_para_cadeia',
];

const CPP = [
  // Palavras-chave do C++
  'alignas', 'alignof', 'and', 'and_eq', 'asm', 'auto', 'bitand', 'bitor', 'bool', 'break', 'case',
  'catch', 'char', 'char8_t', 'char16_t', 'char32_t', 'class', 'compl', 'concept', 'const',
  'consteval', 'constexpr', 'constinit', 'const_cast', 'continue', 'co_await', 'co_return',
  'co_yield', 'decltype', 'default', 'delete', 'do', 'double', 'dynamic_cast', 'else', 'enum',
  'explicit', 'export', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'if', 'inline', 'int',
  'long', 'mutable', 'namespace', 'new', 'noexcept', 'not', 'not_eq', 'nullptr', 'operator', 'or',
  'or_eq', 'private', 'protected', 'public', 'register', 'reinterpret_cast', 'requires', 'return',
  'short', 'signed', 'sizeof', 'static', 'static_assert', 'static_cast', 'struct', 'switch',
  'template', 'this', 'thread_local', 'throw', 'true', 'try', 'typedef', 'typeid', 'typename',
  'union', 'unsigned', 'using', 'virtual', 'void', 'volatile', 'wchar_t', 'while', 'xor', 'xor_eq',
  // Nomes usados pelo código C++ gerado
  'std', 'cin', 'cout', 'endl', 'main', 'string', 'include', 'iostream', 'NULL', 'getline', 'ws', 'to_string',
  // Funções prontas e o que elas viram no C++ (Fase 11)
  'pow', 'sqrt', 'fabs', 'rand', 'srand', 'time', 'stoi', 'stod', 'toupper', 'tolower', 'round',
];

const PYTHON = [
  // Palavras-chave do Python
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
  'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in',
  'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  // Funções que o código Python gerado usa (uma variável com esse nome as esconderia)
  'print', 'input', 'int', 'float', 'str', 'bool', 'range', 'len', 'round', 'abs', 'math', 'random', 'upper', 'lower',
];

const TABLE = new Map<string, Language[]>();
for (const [lang, words] of [['Portugol', PORTUGOL], ['C++', CPP], ['Python', PYTHON]] as const) {
  for (const w of words) {
    const langs = TABLE.get(w) ?? [];
    if (!langs.includes(lang)) langs.push(lang);
    TABLE.set(w, langs);
  }
}

/** Em quais linguagens a palavra é reservada (lista vazia = pode usar). Diferencia maiúsculas. */
export function reservedIn(word: string): Language[] {
  return TABLE.get(word) ?? [];
}
