import type { Variable } from './ast';
import { reservedIn, type Language } from './reserved';

export const MAX_NAME_LENGTH = 30;

export type NameIssueCode =
  | 'empty'
  | 'space'
  | 'accent'
  | 'starts-with-digit'
  | 'starts-with-other'
  | 'invalid-char'
  | 'too-long'
  | 'reserved'
  | 'duplicate';

export interface NameIssue {
  code: NameIssueCode;
  /** Mensagem para o aluno, em português. */
  message: string;
  /** Nome válido sugerido, quando dá para sugerir um. */
  suggestion?: string;
}

const VALID = /^[A-Za-z][A-Za-z0-9_]*$/;

/** Remove acentos (é → e, ç → c), troca espaços por `_` e tira o que não é letra, número ou `_`. */
export function toSafeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^A-Za-z0-9_]/g, '');
}

function describeLanguages(langs: Language[]): string {
  const names = langs.map((l) => `do ${l}`);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

function suggestionFor(name: string): string | undefined {
  const safe = toSafeName(name);
  return safe && VALID.test(safe) && safe !== name ? safe : undefined;
}

/**
 * Verifica se `name` pode ser nome de variável.
 * @param others variáveis já existentes (para checar nome repetido)
 * @param selfId id da própria variável, quando é uma renomeação
 * @returns o primeiro problema encontrado, ou `null` se o nome está bom
 */
export function checkVariableName(name: string, others: readonly Variable[] = [], selfId?: string): NameIssue | null {
  if (name.trim() === '') {
    return { code: 'empty', message: 'Dê um nome para a variável.' };
  }
  if (/\s/.test(name)) {
    const suggestion = suggestionFor(name);
    return {
      code: 'space',
      message: 'O nome não pode ter espaços.' + (suggestion ? ` Que tal “${suggestion}”?` : ''),
      suggestion,
    };
  }
  if (/[^\x00-\x7F]/.test(name)) {
    const suggestion = suggestionFor(name);
    return {
      code: 'accent',
      message: 'Use letras sem acento e sem “ç”.' + (suggestion ? ` Que tal “${suggestion}”?` : ''),
      suggestion,
    };
  }
  if (/^[0-9]/.test(name)) {
    return { code: 'starts-with-digit', message: 'O nome precisa começar com uma letra, não com um número.' };
  }
  if (!/^[A-Za-z]/.test(name)) {
    return { code: 'starts-with-other', message: 'O nome precisa começar com uma letra.' };
  }
  if (!VALID.test(name)) {
    const suggestion = suggestionFor(name);
    return {
      code: 'invalid-char',
      message: 'Use só letras, números e _ (sublinhado).' + (suggestion ? ` Que tal “${suggestion}”?` : ''),
      suggestion,
    };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { code: 'too-long', message: `Nome muito comprido. Use até ${MAX_NAME_LENGTH} letras.` };
  }
  const langs = reservedIn(name);
  if (langs.length > 0) {
    return {
      code: 'reserved',
      message: `“${name}” é uma palavra reservada ${describeLanguages(langs)}. Escolha outro nome.`,
    };
  }
  const lower = name.toLowerCase();
  const clash = others.find((v) => v.id !== selfId && v.name.toLowerCase() === lower);
  if (clash) {
    return {
      code: 'duplicate',
      message:
        clash.name === name
          ? `Já existe uma variável chamada “${name}”.`
          : `Já existe “${clash.name}”. Nomes que só mudam maiúsculas e minúsculas confundem: escolha outro.`,
    };
  }
  return null;
}
