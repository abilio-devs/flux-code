import { describe, expect, it } from 'vitest';
import { arrangeCards, CARD_HEADER, layoutProgram, SIZE, type FlowLayout, type FlowNode } from './layout';
import { mediaDasNotas } from '../core/examples';
import type { Program, Statement } from '../core/ast';

const write = (id: string): Statement => ({ kind: 'write', id, parts: [{ kind: 'text', value: id }] });
const node = (l: FlowLayout, key: string): FlowNode => {
  const n = l.nodes.find((x) => x.key === key);
  if (!n) throw new Error(`nó ${key} não existe`);
  return n;
};
const overlap = (a: FlowNode, b: FlowNode) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function expectNoOverlaps(l: FlowLayout) {
  for (let i = 0; i < l.nodes.length; i++) {
    for (let j = i + 1; j < l.nodes.length; j++) {
      expect(overlap(l.nodes[i]!, l.nodes[j]!), `${l.nodes[i]!.key} x ${l.nodes[j]!.key}`).toBe(false);
    }
  }
}

function expectInside(l: FlowLayout) {
  for (const n of l.nodes) {
    expect(n.x).toBeGreaterThanOrEqual(0);
    expect(n.y).toBeGreaterThanOrEqual(0);
    expect(n.x + n.w).toBeLessThanOrEqual(l.width);
    expect(n.y + n.h).toBeLessThanOrEqual(l.height);
  }
}

describe('layoutProgram', () => {
  it('programa vazio: Início, um "+" e Fim', () => {
    const l = layoutProgram({ version: 1, name: 'v', variables: [], body: [] });
    expect(l.nodes.map((n) => n.key)).toEqual(['inicio', 'fim']);
    expect(l.inserts).toHaveLength(1);
    expect(l.inserts[0]!.at).toEqual({ parentId: null, branch: 'body', index: 0 });
  });

  it('Média das notas: todos os blocos, sem sobreposição e dentro da área', () => {
    const l = layoutProgram(mediaDasNotas);
    expect(l.nodes.map((n) => n.key).sort()).toEqual(
      ['b_aprovado', 'b_leia1', 'b_leia2', 'b_media', 'b_reprovado', 'b_se', 'fim', 'inicio'].sort(),
    );
    expectNoOverlaps(l);
    expectInside(l);
  });

  it('escreve o texto dos blocos', () => {
    const l = layoutProgram(mediaDasNotas);
    expect(node(l, 'b_leia1')).toMatchObject({ shape: 'io', title: 'Leia', code: 'n1', sub: 'pergunta: “Primeira nota:”' });
    expect(node(l, 'b_media')).toMatchObject({ shape: 'process', code: 'media = (n1 + n2) / 2' });
    expect(node(l, 'b_se')).toMatchObject({ shape: 'decision', code: 'media >= 7' });
  });

  it('caminho Sim fica à esquerda e Não à direita', () => {
    const l = layoutProgram(mediaDasNotas);
    expect(node(l, 'b_aprovado').x).toBeLessThan(node(l, 'b_reprovado').x);
    expect(l.labels.map((x) => x.text)).toEqual(['Sim', 'Não']);
  });

  it('tem um "+" antes e depois de cada bloco, em todas as listas', () => {
    const l = layoutProgram(mediaDasNotas);
    // raiz: 4 blocos → 5; Sim: 1 → 2; Não: 1 → 2
    expect(l.inserts).toHaveLength(9);
    expect(l.inserts.filter((i) => i.at.parentId === 'b_se' && i.at.branch === 'else').map((i) => i.at.index)).toEqual([0, 1]);
    expect(new Set(l.inserts.map((i) => i.key)).size).toBe(l.inserts.length);
  });

  it('blocos em sequência ficam um embaixo do outro, separados por uma ligação', () => {
    const l = layoutProgram(mediaDasNotas);
    const a = node(l, 'b_leia1');
    const b = node(l, 'b_leia2');
    expect(b.y).toBe(a.y + a.h + SIZE.conn);
    expect(a.x + a.w / 2).toBe(b.x + b.w / 2);
  });

  it('laços aninhados em Se não se sobrepõem', () => {
    const p: Program = {
      version: 1,
      name: 'aninhado',
      variables: [{ id: 'i', name: 'i', type: 'inteiro' }],
      body: [
        {
          kind: 'if',
          id: 'se',
          cond: { kind: 'bool', value: true },
          then: [
            {
              kind: 'for',
              id: 'para',
              varId: 'i',
              from: { kind: 'int', value: 1 },
              to: { kind: 'int', value: 10 },
              step: 1,
              body: [write('a'), { kind: 'while', id: 'enq', cond: { kind: 'bool', value: false }, body: [write('b')] }],
            },
          ],
          else: [write('c')],
        },
      ],
    };
    const l = layoutProgram(p);
    expectNoOverlaps(l);
    expectInside(l);
    expect(node(l, 'para')).toMatchObject({ shape: 'loop', title: 'Para', code: 'i de 1 até 10' });
    expect(node(l, 'a').y).toBeGreaterThan(node(l, 'para').y);
  });

  it('textos compridos não passam da largura máxima', () => {
    const p: Program = {
      version: 1,
      name: 'longo',
      variables: [],
      body: [{ kind: 'write', id: 'w', parts: [{ kind: 'text', value: 'x'.repeat(200) }] }],
    };
    expect(node(layoutProgram(p), 'w').w).toBe(280);
  });
});

describe('área de trabalho (cartões)', () => {
  const fake = (w: number, h: number) => ({ width: w, height: h, nodes: [], edges: [], labels: [], inserts: [] });

  it('um cartão só: sem moldura, do tamanho do fluxograma', () => {
    const ws = arrangeCards([{ key: 'main', title: 'Principal', layout: fake(300, 500) }]);
    expect(ws.cards[0]).toMatchObject({ x: 0, y: 0, w: 300, h: 500, framed: false });
    expect(ws).toMatchObject({ width: 300, height: 500 });
  });

  it('vários cartões: um embaixo do outro, na grade, e posição salva gruda na grade', () => {
    const ws = arrangeCards(
      [
        { key: 'main', title: 'Principal', layout: fake(300, 500) },
        { key: 'f1', title: 'media', layout: fake(200, 300) },
        { key: 'f2', title: 'maior', layout: fake(200, 300) },
      ],
      { f2: { x: 101, y: 610 } },
    );
    expect(ws.cards.map((c) => [c.key, c.x, c.y, c.framed])).toEqual([
      ['main', 0, 0, true],
      ['f1', 0, 600, true],
      ['f2', 96, 600, true],
    ]);
    expect(ws.cards[0]!.h).toBe(500 + CARD_HEADER);
  });
});
