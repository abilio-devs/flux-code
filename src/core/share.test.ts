import { describe, expect, it } from 'vitest';
import { codeText, generatePortugol } from './codegen';
import { EXAMPLES, mediaDasNotas } from './examples';
import { decodeBackup, decodeProgram, encodeBackup, encodeProgram, packProgram, readShareHash, shareUrl, unpackProgram } from './share';
import type { Program } from './ast';
import { deleteFunction, functionUsage } from './edit';
import { validateProgram } from './validate';

const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('link de compartilhamento', () => {
  it.each(EXAMPLES.map((e) => e.program))('ida e volta mantém o programa "$name"', async (p) => {
    const back = await decodeProgram(await encodeProgram(p));
    expect(back).not.toBeNull();
    // Ids mudam ao abrir; o código gerado tem de ser idêntico.
    expect(codeText(generatePortugol(back!))).toBe(codeText(generatePortugol(p)));
    expect(back!.name).toBe(p.name);
  });

  it('o link da média é curto (cabe num QR Code fácil de ler)', async () => {
    const code = await encodeProgram(mediaDasNotas);
    expect(code.startsWith('z')).toBe(true);
    expect(code.length).toBeLessThan(300);
  });

  it('mantém o "sem pular linha", a pergunta do Leia, reais, caracteres e parênteses', () => {
    const p = {
      version: 1 as const,
      name: 'x',
      variables: [{ id: 'a', name: 'a', type: 'real' as const }],
      body: [
        { kind: 'read' as const, id: 'r', varId: 'a', prompt: 'Valor: ' },
        { kind: 'write' as const, id: 'w', parts: [{ kind: 'char' as const, value: 'ç' }, { kind: 'group' as const, inner: { kind: 'real' as const, value: 7 } }], sameLine: true },
      ],
    };
    const back = unpackProgram(JSON.parse(JSON.stringify(packProgram(p))));
    expect(back?.body[0]).toMatchObject({ kind: 'read', prompt: 'Valor: ' });
    expect(back?.body[1]).toMatchObject({ kind: 'write', sameLine: true, parts: [{ kind: 'char', value: 'ç' }, { kind: 'group', inner: { kind: 'real', value: 7 } }] });
    expect(back?.variables[0]).toMatchObject({ name: 'a', type: 'real' });
  });

  it('link quebrado ou malfeito vira null', async () => {
    expect(await decodeProgram('')).toBeNull();
    expect(await decodeProgram('zzzz')).toBeNull();
    expect(await decodeProgram('x' + b64url('[]'))).toBeNull();
    expect(await decodeProgram('j' + b64url('nao é json'))).toBeNull();
    expect(await decodeProgram('j' + b64url('[2,"a",[],[]]'))).toBeNull(); // versão desconhecida
    expect(await decodeProgram('j' + b64url('[1,"a",[["x","i"]],[["a",5,1]]]'))).toBeNull(); // variável que não existe
    expect(await decodeProgram('j' + b64url('[1,"a",[["x","q"]],[]]'))).toBeNull(); // tipo desconhecido
    expect(await decodeProgram('j' + b64url('[1,"a",[["i","i"]],[["p",0,1,10,0,[]]]]'))).toBeNull(); // passo zero
    expect(await decodeProgram('j' + b64url('[1,"a",[],[["w",[["**",1,2]]]]]'))).toBeNull(); // operador estranho
  });

  it('expressão aninhada demais é recusada (sem travar)', async () => {
    let e: unknown = 1;
    for (let i = 0; i < 500; i++) e = ['g', e];
    expect(await decodeProgram('j' + b64url(JSON.stringify([1, 'a', [], [['w', [e]]]])))).toBeNull();
  });

  it('monta e lê o endereço com #p=', async () => {
    const code = await encodeProgram(mediaDasNotas);
    const url = shareUrl('https://exemplo.test/', code);
    expect(url).toBe(`https://exemplo.test/#p=${code}`);
    expect(readShareHash(new URL(url).hash)).toBe(code);
    expect(readShareHash('#outra-coisa')).toBeNull();
  });
});

describe('backup', () => {
  it('ida e volta com todos os exemplos', () => {
    const programs = EXAMPLES.map((e) => e.program);
    const back = decodeBackup(encodeBackup(programs));
    expect(back?.skipped).toBe(0);
    expect(back?.programs.map((p) => codeText(generatePortugol(p)))).toEqual(programs.map((p) => codeText(generatePortugol(p))));
  });

  it('pula o programa com defeito e conta', () => {
    const text = JSON.stringify({ app: 'flux-code', format: 1, programs: [packProgram(mediaDasNotas), [9, 'x']] });
    expect(decodeBackup(text)).toMatchObject({ skipped: 1, programs: [{ name: 'Média das notas' }] });
  });

  it('recusa arquivo que não é backup do Flux Code', () => {
    expect(decodeBackup('não é json')).toBeNull();
    expect(decodeBackup('{"app":"outro","format":1,"programs":[]}')).toBeNull();
    expect(decodeBackup('[]')).toBeNull();
  });
});

describe('link com funções (formato 2)', () => {
  it('ida e volta mantém funções, parâmetros vetor, chamadas e cartões', async () => {
    const p = {
      version: 2 as const,
      name: 'com função',
      variables: [{ id: 'x', name: 'x', type: 'inteiro' as const }, { id: 'v', name: 'v', type: 'inteiro' as const, dims: [3] }],
      body: [
        { kind: 'assign' as const, id: 'a', varId: 'x', value: { kind: 'call' as const, fnId: 'f', args: [{ kind: 'var' as const, varId: 'v' }] } },
        { kind: 'call' as const, id: 'c', fnId: 'g', args: [] },
      ],
      functions: [
        { id: 'f', name: 'primeiro', returnType: 'inteiro' as const, params: [{ id: 'p', name: 'p', type: 'inteiro' as const, dims: [0] }], locals: [], body: [{ kind: 'return' as const, id: 'r', value: { kind: 'index' as const, varId: 'p', indices: [{ kind: 'int' as const, value: 0 }] } }] },
        { id: 'g', name: 'oi', returnType: null, params: [], locals: [], body: [{ kind: 'return' as const, id: 'r2' }] },
      ],
      cards: { main: { x: 0, y: 0 }, g: { x: 480, y: 96 } },
    };
    const back = await decodeProgram(await encodeProgram(p));
    expect(back).not.toBeNull();
    expect(codeText(generatePortugol(back!))).toBe(codeText(generatePortugol(p)));
    const gId = back!.functions![1]!.id;
    expect(back!.cards).toEqual({ main: { x: 0, y: 0 }, [gId]: { x: 480, y: 96 } });
  });
});

describe('referência pendurada (bug 3 de 2026-11-28)', () => {
  // Função dois() chamada só dentro de uma função pronta: raiz(dois()).
  const fn = { id: 'f1', name: 'dois', returnType: 'real' as const, params: [], locals: [], body: [{ kind: 'return' as const, id: 'r1', value: { kind: 'real' as const, value: 2 } }] };
  const p: Program = {
    version: 2,
    name: 'Raiz de dois',
    variables: [],
    functions: [fn],
    body: [{ kind: 'write', id: 'w1', parts: [{ kind: 'builtin', name: 'raiz', args: [{ kind: 'call', fnId: 'f1', args: [] }] }] }],
  };

  it('conta a chamada dentro de uma função pronta (não deixa apagar)', () => {
    expect(functionUsage(p, 'f1')).toBe(1);
  });

  it('programa com referência apagada ainda abre pelo link e pelo backup, com o problema apontado', () => {
    const broken = deleteFunction(p, 'f1');
    const back = unpackProgram(packProgram(broken));
    expect(back).not.toBeNull();
    expect(validateProgram(back!).some((i) => i.message.includes('apagada'))).toBe(true);
    const restored = decodeBackup(encodeBackup([broken]));
    expect(restored?.skipped ?? 0).toBe(0);
  });
});
