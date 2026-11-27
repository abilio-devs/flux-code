/**
 * Valores durante a execução e a leitura do que o aluno digita no Leia.
 * Semântica do Portugol Studio (ver CLAUDE.md §5).
 */
import type { DataType } from './ast';
import { formatNumber, quoteText } from './format';

export type Value =
  | { type: 'inteiro'; v: number }
  | { type: 'real'; v: number }
  | { type: 'cadeia'; v: string }
  | { type: 'caracter'; v: string }
  | { type: 'logico'; v: boolean };

/** Limites do inteiro de 32 bits (Portugol Studio/Java, C++ no PC e no ESP-32). */
export const INT_MAX = 2147483647;
export const INT_MIN = -2147483648;

export const intValue = (v: number): Value => ({ type: 'inteiro', v });
export const realValue = (v: number): Value => ({ type: 'real', v });

/** Como o valor aparece no console (o que o `escreva` mostra). */
export function displayValue(val: Value): string {
  switch (val.type) {
    case 'inteiro':
      return String(val.v);
    case 'real':
      return formatNumber(val.v, true);
    case 'cadeia':
    case 'caracter':
      return val.v;
    case 'logico':
      return val.v ? 'verdadeiro' : 'falso';
  }
}

/** Como o valor aparece no teste de mesa e nas explicações: textos com aspas. */
export function literalValue(val: Value): string {
  switch (val.type) {
    case 'cadeia':
      return quoteText(val.v);
    case 'caracter':
      return `'${val.v}'`;
    default:
      return displayValue(val);
  }
}

/** Conversões automáticas ao guardar numa variável: inteiro → real e caracter → cadeia. */
export function convertTo(target: DataType, val: Value): Value {
  if (target === 'real' && val.type === 'inteiro') return realValue(val.v);
  if (target === 'cadeia' && val.type === 'caracter') return { type: 'cadeia', v: val.v };
  return val;
}

export type InputResult = { ok: true; value: Value } | { ok: false; message: string };

/**
 * Lê o que o aluno digitou para uma variável do tipo `type`.
 * Aceita vírgula ou ponto nos números reais (no Brasil se escreve 7,5).
 */
export function parseInput(text: string, type: DataType, varName: string): InputResult {
  const t = text.trim();
  switch (type) {
    case 'inteiro': {
      if (/^[+-]?\d+$/.test(t)) {
        const v = Number(t);
        if (v > INT_MAX || v < INT_MIN) {
          return { ok: false, message: `Esse número é grande demais para um inteiro. Digite um número entre ${INT_MIN} e ${INT_MAX}.` };
        }
        return { ok: true, value: intValue(v) };
      }
      if (/^[+-]?\d*[.,]\d+$/.test(t)) {
        return { ok: false, message: `“${varName}” é inteiro: digite um número sem vírgula (ex.: 7).` };
      }
      return { ok: false, message: `Digite um número inteiro para “${varName}” (ex.: 7).` };
    }
    case 'real': {
      const n = t.replace(',', '.');
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n)) return { ok: true, value: realValue(Number(n)) };
      return { ok: false, message: `Digite um número para “${varName}” (ex.: 7 ou 7,5).` };
    }
    case 'caracter': {
      const chars = Array.from(text);
      if (chars.length === 1) return { ok: true, value: { type: 'caracter', v: text } };
      return { ok: false, message: `“${varName}” é caracter: digite só uma letra, número ou símbolo.` };
    }
    case 'cadeia':
      return { ok: true, value: { type: 'cadeia', v: text } };
    case 'logico': {
      const l = t.toLowerCase();
      if (l === 'verdadeiro') return { ok: true, value: { type: 'logico', v: true } };
      if (l === 'falso') return { ok: true, value: { type: 'logico', v: false } };
      return { ok: false, message: `Responda verdadeiro ou falso para “${varName}”.` };
    }
  }
}
