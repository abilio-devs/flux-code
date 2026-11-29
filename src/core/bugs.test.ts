/**
 * Testes dos bugs do relatório de 2026-11-28 (docs/relatorios/bugs.md) que não
 * cabem nos testes de equivalência (link, validação, avisos, edição).
 */
import { describe, expect, it } from 'vitest';
import type { Program } from './ast';
import { codeText, generateCpp, generatePython } from './codegen';
import { functionUsage } from './edit';
import { formatReal, quoteText, quoteTextCpp } from './format';
import { unpackProgram } from './share';
import { validateProgram } from './validate';

describe('bug 8: inteiro maior que 32 bits digitado direto', () => {
  it('é um problema no bloco, com a sugestão de usar real', () => {
    const p: Program = {
      version: 1,
      name: 't',
      variables: [{ id: 'x', name: 'x', type: 'inteiro' }],
      body: [{ kind: 'assign', id: 'a', varId: 'x', value: { kind: 'int', value: 3000000000 } }],
    };
    const issues = validateProgram(p);
    expect(issues.some((i) => i.blockId === 'a' && i.message.includes('não cabe num inteiro'))).toBe(true);
  });
});

describe('bug 9: quebra de linha vinda de link', () => {
  it('comentário com quebra de linha não vira código no Python', () => {
    const p = unpackProgram([1, 'x', [], [['c', 'oi\nprint("INJETADO")']]]);
    expect(p).not.toBeNull();
    const py = codeText(generatePython(p!));
    expect(py).not.toMatch(/^print\("INJETADO"\)/m);
  });

  it('texto com quebra de linha sai com \\n dentro das aspas', () => {
    expect(quoteText('a\nb\tc')).toBe('"a\\nb\\tc"');
  });
});

describe('bug 10 e 17: real mostrado como no Python', () => {
  it.each([
    [7, '7.0'],
    [2.5, '2.5'],
    [2432902008176640000, '2.43290200817664e+18'],
    [1e-7, '1e-07'],
    [0.0001, '0.0001'],
    [-0, '-0.0'],
    [1e16, '1e+16'],
  ])('%s → %s', (v, text) => {
    expect(formatReal(v)).toBe(text);
  });
});

describe('bugs 13 e 14: avisos do C++', () => {
  it('função de texto e Leia de real ganham aviso', () => {
    const p: Program = {
      version: 1,
      name: 't',
      variables: [{ id: 'r', name: 'r', type: 'real' }],
      body: [
        { kind: 'read', id: 'l', varId: 'r' },
        { kind: 'write', id: 'w', parts: [{ kind: 'builtin', name: 'numero_caracteres', args: [{ kind: 'text', value: 'ação' }] }] },
      ],
    };
    const notes = generateCpp(p).notes.join(' ');
    expect(notes).toContain('conta bytes');
    expect(notes).toContain('com ponto');
  });
});

describe('bug 18: função recursiva pode ser apagada', () => {
  it('as chamadas que a função faz a ela mesma não contam', () => {
    const p: Program = {
      version: 2,
      name: 't',
      variables: [],
      body: [],
      functions: [
        {
          id: 'fat',
          name: 'fat',
          returnType: 'inteiro',
          params: [{ id: 'k', name: 'k', type: 'inteiro' }],
          locals: [],
          body: [{ kind: 'return', id: 'r', value: { kind: 'call', fnId: 'fat', args: [{ kind: 'var', varId: 'k' }] } }],
        },
      ],
    };
    expect(functionUsage(p, 'fat')).toBe(0);
  });
});

describe('bug 19: trigrafos no C++', () => {
  it('"??!" não vira "|"', () => {
    expect(quoteTextCpp('certeza??!')).toBe('"certeza\\?\\?!"');
  });
});

describe('Python: vários Para com o mesmo contador (bubble sort)', () => {
  it('cada Para vira range: o "para i" seguinte não lê o i que o anterior deixou', () => {
    const p: Program = {
      version: 1,
      name: 't',
      variables: [
        { id: 'i', name: 'i', type: 'inteiro' },
        { id: 's', name: 's', type: 'inteiro' },
      ],
      body: [
        { kind: 'for', id: 'a', varId: 'i', from: { kind: 'int', value: 0 }, to: { kind: 'int', value: 4 }, step: 1, body: [] },
        {
          kind: 'for',
          id: 'b',
          varId: 'i',
          from: { kind: 'int', value: 0 },
          to: { kind: 'int', value: 3 },
          step: 1,
          body: [{ kind: 'assign', id: 'c', varId: 's', value: { kind: 'var', varId: 'i' } }],
        },
      ],
    };
    const py = codeText(generatePython(p));
    expect(py).toContain('for i in range(0, 5):');
    expect(py).toContain('for i in range(0, 4):');
    expect(py).not.toContain('while');
  });
});

describe('Python: Escolha vira match/case e faça-enquanto sai com a condição invertida', () => {
  it('match com "|" para vários valores e case _ para o caso contrário', () => {
    const p: Program = {
      version: 1,
      name: 't',
      variables: [{ id: 'o', name: 'opcao', type: 'inteiro' }],
      body: [
        {
          kind: 'dowhile',
          id: 'd',
          body: [
            {
              kind: 'switch',
              id: 's',
              varId: 'o',
              cases: [{ values: [{ kind: 'int', value: 1 }, { kind: 'int', value: 2 }], body: [] }],
              default: [{ kind: 'write', id: 'w', parts: [{ kind: 'text', value: 'x' }] }],
            },
          ],
          cond: { kind: 'binary', op: '!=', left: { kind: 'var', varId: 'o' }, right: { kind: 'int', value: 0 } },
        },
      ],
    };
    const py = codeText(generatePython(p));
    expect(py).toContain('match opcao:');
    expect(py).toContain('case 1 | 2:');
    expect(py).toContain('case _:');
    expect(py).toContain('if opcao == 0:');
    expect(py).not.toContain('elif');
  });
});

