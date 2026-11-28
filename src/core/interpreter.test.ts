import { describe, expect, it } from 'vitest';
import type { BinaryOp, Expr, Program, Statement, Variable } from './ast';
import { mediaDasNotas } from './examples';
import { Execution, runProgram } from './interpreter';
import { parseInput } from './values';

const v = (varId: string): Expr => ({ kind: 'var', varId });
const int = (value: number): Expr => ({ kind: 'int', value });
const real = (value: number): Expr => ({ kind: 'real', value });
const text = (value: string): Expr => ({ kind: 'text', value });
const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: 'binary', op, left, right });
const write = (id: string, ...parts: Expr[]): Statement => ({ kind: 'write', id, parts });
const assign = (id: string, varId: string, value: Expr): Statement => ({ kind: 'assign', id, varId, value });

function program(variables: Variable[], body: Statement[]): Program {
  return { version: 1, name: 'teste', variables, body };
}

/** Escreve o resultado de uma expressão (para testar contas). */
function show(expr: Expr, variables: Variable[] = []): string {
  return runProgram(program(variables, [write('w', expr)])).output;
}

describe('Média das notas', () => {
  it('lê as notas, calcula e escreve Aprovado', () => {
    const { output, exec } = runProgram(mediaDasNotas, ['7', '8']);
    expect(output).toBe('Primeira nota: 7\nSegunda nota: 8\nAprovado\n');
    expect(exec.status).toBe('done');
    expect(exec.value('v_media')).toEqual({ type: 'real', v: 7.5 });
  });

  it('aceita vírgula na nota e escreve Reprovado', () => {
    const { output } = runProgram(mediaDasNotas, ['6,5', '7']);
    expect(output).toBe('Primeira nota: 6,5\nSegunda nota: 7\nReprovado\n');
  });

  it('explica a atribuição com os valores no lugar das variáveis', () => {
    const exec = new Execution(mediaDasNotas);
    while (exec.status !== 'input') exec.step();
    exec.submitInput('7');
    exec.step();
    exec.submitInput('8');
    const s = exec.step();
    expect(s?.lines).toEqual(['media = (n1 + n2) / 2', 'media = (7.0 + 8.0) / 2', 'media = 7.5']);
    const se = exec.step();
    expect(se).toMatchObject({ nodeKey: 'b_se', branch: true, lines: ['media >= 7', '7.5 >= 7', 'verdadeiro → segue pelo caminho Sim'] });
  });

  it('teste de mesa: uma linha por bloco que muda variável', () => {
    const { exec } = runProgram(mediaDasNotas, ['7', '8']);
    expect(exec.rows.map((r) => [r.nodeKey, r.changedIndex])).toEqual([
      ['b_leia1', 0],
      ['b_leia2', 1],
      ['b_media', 2],
    ]);
    expect(exec.rows[0]!.values).toEqual([{ type: 'real', v: 7 }, undefined, undefined]);
  });

  it('nota inválida não para o programa: o Leia pede de novo', () => {
    const { output, inputErrors } = runProgram(mediaDasNotas, ['sete', '7', '8']);
    expect(inputErrors).toEqual([expect.stringContaining('Digite um número')]);
    expect(output).toContain('Aprovado');
  });
});

describe('contas com a semântica do Portugol Studio', () => {
  it('inteiro / inteiro = inteiro, cortando as casas (igual a C++)', () => {
    expect(show(bin('/', int(7), int(2)))).toBe('3\n');
    expect(show(bin('/', { kind: 'unary', op: 'neg', operand: int(7) }, int(2)))).toBe('-3\n');
    expect(show(bin('/', int(1), { kind: 'unary', op: 'neg', operand: int(2) }))).toBe('0\n');
  });

  it('com um real na conta o resultado é real', () => {
    expect(show(bin('/', int(7), real(2)))).toBe('3.5\n');
    expect(show(bin('*', real(2), int(3)))).toBe('6.0\n');
  });

  it('resto da divisão tem o sinal do número da esquerda', () => {
    expect(show(bin('%', int(7), int(3)))).toBe('1\n');
    expect(show(bin('%', { kind: 'unary', op: 'neg', operand: int(7) }, int(2)))).toBe('-1\n');
  });

  it('juntar texto com número', () => {
    expect(show(bin('+', text('Média: '), real(7.5)))).toBe('Média: 7.5\n');
    expect(show(bin('+', text('Total: '), int(3)))).toBe('Total: 3\n');
  });

  it('escreva com várias partes e sem pular linha', () => {
    const p = program([], [{ kind: 'write', id: 'a', parts: [text('a'), int(1)], sameLine: true }, write('b', text('b'))]);
    expect(runProgram(p).output).toBe('a1b\n');
  });

  it('"e" e "ou" param quando já sabem a resposta', () => {
    const x: Variable = { id: 'x', name: 'x', type: 'inteiro' };
    // x não tem valor, mas o lado direito nem é calculado.
    const cond = bin('e', { kind: 'bool', value: false }, bin('==', v('x'), int(1)));
    expect(show(cond, [x])).toBe('falso\n');
  });

  it('variável recebe inteiro e guarda como real', () => {
    const r: Variable = { id: 'r', name: 'r', type: 'real' };
    const { output } = runProgram(program([r], [assign('a', 'r', int(7)), write('w', v('r'))]));
    expect(output).toBe('7.0\n');
  });
});

describe('repetições', () => {
  const i: Variable = { id: 'i', name: 'i', type: 'inteiro' };
  const soma: Variable = { id: 's', name: 'soma', type: 'inteiro' };

  it('Para de 1 até 5 soma 15 e o contador termina em 6 (como em C++)', () => {
    const p = program(
      [i, soma],
      [
        assign('z', 's', int(0)),
        { kind: 'for', id: 'p', varId: 'i', from: int(1), to: int(5), step: 1, body: [assign('a', 's', bin('+', v('s'), v('i')))] },
        write('w', v('s'), text(' '), v('i')),
      ],
    );
    expect(runProgram(p).output).toBe('15 6\n');
  });

  it('Para com passo negativo conta para trás', () => {
    const p = program([i], [{ kind: 'for', id: 'p', varId: 'i', from: int(10), to: int(1), step: -3, body: [{ kind: 'write', id: 'w', parts: [v('i'), text(' ')], sameLine: true }] }]);
    expect(runProgram(p).output).toBe('10 7 4 1 ');
  });

  it('Para explica o teste e o "+1"', () => {
    const p = program([i], [{ kind: 'for', id: 'p', varId: 'i', from: int(1), to: int(2), step: 1, body: [] }]);
    const { exec } = runProgram(p);
    expect(exec.rows.map((r) => r.values[0])).toEqual([
      { type: 'inteiro', v: 1 },
      { type: 'inteiro', v: 2 },
      { type: 'inteiro', v: 3 },
    ]);
    const e = new Execution(p);
    e.step();
    expect(e.step()?.lines).toEqual(['i = 1']);
    expect(e.step()).toMatchObject({ kind: 'for-check', lines: ['i <= 2', '1 <= 2', 'verdadeiro → repete os blocos de dentro'] });
    expect(e.step()).toMatchObject({ kind: 'for-next', lines: ['i = i + 1', 'i = 1 + 1', 'i = 2'] });
  });

  it('Enquanto que nunca termina é parado com uma explicação', () => {
    const p = program([i], [assign('a', 'i', int(0)), { kind: 'while', id: 'loop', cond: bin('<', v('i'), int(10)), body: [write('w', v('i'))] }]);
    const { exec } = runProgram(p, [], { maxSteps: 200 });
    expect(exec.status).toBe('error');
    expect(exec.error).toEqual({ nodeKey: 'loop', message: expect.stringContaining('“Enquanto i < 10” nunca para') });
  });
});

describe('erros em linguagem de aluno', () => {
  const x: Variable = { id: 'x', name: 'x', type: 'inteiro' };

  it('divisão por zero diz em qual bloco foi', () => {
    const p = program([x], [assign('a', 'x', int(0)), assign('b', 'x', bin('/', int(10), v('x')))]);
    const { exec } = runProgram(p);
    expect(exec.error).toEqual({ nodeKey: 'b', message: expect.stringContaining('dividir por zero no bloco “x = 10 / x”') });
  });

  it('variável usada antes de ter valor', () => {
    const { exec } = runProgram(program([x], [write('w', v('x'))]));
    expect(exec.error).toEqual({ nodeKey: 'w', message: expect.stringContaining('“x” ainda não tem valor') });
  });

  it('inteiro que passa do limite', () => {
    const p = program([x], [assign('a', 'x', int(2147483647)), assign('b', 'x', bin('+', v('x'), int(1)))]);
    expect(runProgram(p).exec.error?.message).toContain('grande demais para um inteiro');
  });
});

describe('leitura do que o aluno digita', () => {
  it('inteiro', () => {
    expect(parseInput(' 42 ', 'inteiro', 'idade')).toEqual({ ok: true, value: { type: 'inteiro', v: 42 } });
    expect(parseInput('-3', 'inteiro', 'idade')).toEqual({ ok: true, value: { type: 'inteiro', v: -3 } });
    expect(parseInput('7,5', 'inteiro', 'idade')).toMatchObject({ ok: false, message: expect.stringContaining('sem vírgula') });
    expect(parseInput('', 'inteiro', 'idade')).toMatchObject({ ok: false });
  });

  it('real com vírgula ou ponto', () => {
    expect(parseInput('7,5', 'real', 'nota')).toEqual({ ok: true, value: { type: 'real', v: 7.5 } });
    expect(parseInput('7.5', 'real', 'nota')).toEqual({ ok: true, value: { type: 'real', v: 7.5 } });
    expect(parseInput('7', 'real', 'nota')).toEqual({ ok: true, value: { type: 'real', v: 7 } });
    expect(parseInput('7,5,1', 'real', 'nota')).toMatchObject({ ok: false });
  });

  it('caracter, cadeia e logico', () => {
    expect(parseInput('S', 'caracter', 'op')).toEqual({ ok: true, value: { type: 'caracter', v: 'S' } });
    expect(parseInput('Sim', 'caracter', 'op')).toMatchObject({ ok: false });
    expect(parseInput('Ana Maria', 'cadeia', 'nome')).toEqual({ ok: true, value: { type: 'cadeia', v: 'Ana Maria' } });
    expect(parseInput('Verdadeiro', 'logico', 'ok')).toEqual({ ok: true, value: { type: 'logico', v: true } });
  });
});

describe('Fase 7 no passo a passo', () => {
  const x: Variable = { id: 'x', name: 'x', type: 'inteiro' };

  it('Escolha explica o caso escolhido e diz qual coluna seguiu', () => {
    const p = program([x], [
      { kind: 'assign', id: 'a', varId: 'x', value: int(2) },
      { kind: 'switch', id: 's', varId: 'x', cases: [{ values: [int(1)], body: [] }, { values: [int(2), int(3)], body: [write('w', text('dois'))] }], default: [] },
    ]);
    const e = new Execution(p);
    e.step();
    e.step();
    expect(e.step()).toMatchObject({ kind: 'switch', caseIndex: 1, lines: ['escolha (x)', 'x vale 2', 'segue pelo caso 2, 3'] });
    expect(runProgram(p).output).toBe('dois\n');
  });

  it('Comentário não gasta passo e Pare aparece como passo', () => {
    const p = program([x], [
      { kind: 'comment', id: 'c', text: 'oi' },
      { kind: 'while', id: 'w', cond: { kind: 'bool', value: true }, body: [{ kind: 'break', id: 'b' }] },
    ]);
    const kinds: string[] = [];
    const e = new Execution(p);
    while (!e.finished) kinds.push(e.step()?.kind ?? 'fim');
    expect(kinds).toEqual(['start', 'while', 'break', 'end']);
  });
});

describe('Fase 8: vetores e matrizes', () => {
  const v5: Variable = { id: 'v', name: 'v', type: 'inteiro', dims: [3] };
  const i: Variable = { id: 'i', name: 'i', type: 'inteiro' };
  const at = (...indices: Expr[]): Expr => ({ kind: 'index', varId: 'v', indices });

  it('guarda e lê posições, e o teste de mesa mostra a casinha que mudou', () => {
    const p = program([v5], [
      { kind: 'assign', id: 'a', varId: 'v', indices: [int(1)], value: int(7) },
      { kind: 'write', id: 'w', parts: [at(int(1))] },
    ]);
    const { exec, output } = runProgram(p);
    expect(output).toBe('7\n');
    expect(exec.rows[0]).toMatchObject({ changedIndex: 0, changedCell: 1 });
    expect(exec.arrayItems('v')).toEqual([undefined, { type: 'inteiro', v: 7 }, undefined]);
  });

  it('posição fora do vetor é erro com os limites', () => {
    const p = program([v5, i], [
      { kind: 'assign', id: 'z', varId: 'i', value: int(3) },
      { kind: 'assign', id: 'a', varId: 'v', indices: [{ kind: 'var', varId: 'i' }], value: int(1) },
    ]);
    expect(runProgram(p).exec.error).toEqual({ nodeKey: 'a', message: expect.stringContaining('A posição 3 não existe em “v”') });
  });

  it('posição sem valor é erro', () => {
    const p = program([v5], [{ kind: 'write', id: 'w', parts: [at(int(0))] }]);
    expect(runProgram(p).exec.error?.message).toContain('v[0] ainda não tem valor');
  });

  it('a explicação mostra a posição calculada', () => {
    const p = program([v5, i], [
      { kind: 'assign', id: 'z', varId: 'i', value: int(2) },
      { kind: 'assign', id: 'a', varId: 'v', indices: [{ kind: 'var', varId: 'i' }], value: { kind: 'binary', op: '*', left: { kind: 'var', varId: 'i' }, right: int(10) } },
    ]);
    const e = new Execution(p);
    e.step();
    e.step();
    expect(e.step()?.lines).toEqual(['v[i] = i * 10', 'v[2] = 2 * 10', 'v[2] = 20']);
  });
});
