import { describe, expect, it } from 'vitest';
import type { BinaryOp, Expr, Program, Statement, Variable } from '../ast';
import { mediaDasNotas } from '../examples';
import { codeText, generateCpp, generatePortugol, generatePython } from './index';

const v = (varId: string): Expr => ({ kind: 'var', varId });
const int = (value: number): Expr => ({ kind: 'int', value });
const text = (value: string): Expr => ({ kind: 'text', value });
const bin = (op: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: 'binary', op, left, right });
const nao = (operand: Expr): Expr => ({ kind: 'unary', op: 'nao', operand });
const neg = (operand: Expr): Expr => ({ kind: 'unary', op: 'neg', operand });

function program(variables: Variable[], body: Statement[]): Program {
  return { version: 1, name: 'teste', variables, body };
}

/** Só o "miolo" (linhas que vieram de blocos), sem a indentação. */
const body = (lines: { text: string; blockId: string | null }[]) => lines.filter((l) => l.blockId).map((l) => l.text.trim());

describe('Média das notas nas três linguagens', () => {
  it('Portugol', () => {
    expect(codeText(generatePortugol(mediaDasNotas))).toBe(
      [
        'programa {',
        '    funcao inicio() {',
        '        real n1',
        '        real n2',
        '        real media',
        '',
        '        escreva("Primeira nota: ")',
        '        leia(n1)',
        '        escreva("Segunda nota: ")',
        '        leia(n2)',
        '        media = (n1 + n2) / 2',
        '        se (media >= 7) {',
        '            escreva("Aprovado\\n")',
        '        } senao {',
        '            escreva("Reprovado\\n")',
        '        }',
        '    }',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('Python', () => {
    expect(codeText(generatePython(mediaDasNotas))).toBe(
      [
        'n1 = float(input("Primeira nota: "))',
        'n2 = float(input("Segunda nota: "))',
        'media = (n1 + n2) / 2',
        'if media >= 7:',
        '    print("Aprovado")',
        'else:',
        '    print("Reprovado")',
        '',
      ].join('\n'),
    );
  });

  it('C++', () => {
    expect(codeText(generateCpp(mediaDasNotas))).toBe(
      [
        '#include <iostream>',
        '#include <string>',
        'using namespace std;',
        '',
        'int main() {',
        '    double n1;',
        '    double n2;',
        '    double media;',
        '',
        '    cout << "Primeira nota: ";',
        '    cin >> n1;',
        '    cout << "Segunda nota: ";',
        '    cin >> n2;',
        '    media = (n1 + n2) / 2;',
        '    if (media >= 7) {',
        '        cout << "Aprovado" << endl;',
        '    } else {',
        '        cout << "Reprovado" << endl;',
        '    }',
        '',
        '    return 0;',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('cada linha sabe de qual bloco veio', () => {
    const py = generatePython(mediaDasNotas).lines;
    expect(py.map((l) => l.blockId)).toEqual(['b_leia1', 'b_leia2', 'b_media', 'b_se', 'b_aprovado', 'b_se', 'b_reprovado']);
    const cpp = generateCpp(mediaDasNotas).lines;
    expect(cpp.filter((l) => l.dim).map((l) => l.text.trim())).toEqual([
      '#include <iostream>',
      '#include <string>',
      'using namespace std;',
      'int main() {',
      'return 0;',
      '}',
    ]);
  });
});

describe('armadilhas entre as linguagens', () => {
  const a: Variable = { id: 'a', name: 'a', type: 'inteiro' };
  const r: Variable = { id: 'r', name: 'r', type: 'real' };
  const ok: Variable = { id: 'ok', name: 'ok', type: 'logico' };
  const s: Variable = { id: 's', name: 's', type: 'cadeia' };

  it('inteiro / inteiro vira // no Python; com real continua /', () => {
    const p = program([a, r], [
      { kind: 'assign', id: 'x', varId: 'a', value: bin('/', v('a'), int(2)) },
      { kind: 'assign', id: 'y', varId: 'r', value: bin('/', v('r'), int(2)) },
    ]);
    expect(body(generatePython(p).lines)).toEqual(['a = a // 2', 'r = r / 2']);
    expect(generatePython(p).notes).toEqual([expect.stringContaining('-7 // 2 dá -4')]);
  });

  it('real recebendo inteiro vira float no Python', () => {
    const p = program([a, r], [
      { kind: 'assign', id: 'x', varId: 'r', value: int(7) },
      { kind: 'assign', id: 'y', varId: 'r', value: v('a') },
    ]);
    expect(body(generatePython(p).lines)).toEqual(['r = 7.0', 'r = float(a)']);
  });

  it('"nao" ganha parênteses no Python quando está numa comparação', () => {
    const p = program([ok], [{ kind: 'assign', id: 'x', varId: 'ok', value: bin('==', nao(v('ok')), { kind: 'bool', value: false }) }]);
    expect(body(generatePython(p).lines)).toEqual(['ok = (not ok) == False']);
    expect(body(generateCpp(p).lines)).toEqual(['ok = !ok == false;']);
    expect(body(generatePortugol(p).lines)).toEqual(['ok = nao ok == falso']);
  });

  it('comparação dentro de comparação ganha parênteses no Python (senão encadeia)', () => {
    const p = program([a, ok], [{ kind: 'assign', id: 'x', varId: 'ok', value: bin('==', bin('<', v('a'), int(3)), v('ok')) }]);
    expect(body(generatePython(p).lines)).toEqual(['ok = (a < 3) == ok']);
  });

  it('texto + número: str() no Python, << no cout e to_string() fora dele', () => {
    const p = program([a, s], [
      { kind: 'write', id: 'w', parts: [bin('+', text('Total: '), v('a'))] },
      { kind: 'assign', id: 'x', varId: 's', value: bin('+', text('Total: '), v('a')) },
    ]);
    expect(body(generatePython(p).lines)).toEqual(['print("Total: " + str(a))', 's = "Total: " + str(a)']);
    expect(body(generateCpp(p).lines)).toEqual(['cout << "Total: " << a << endl;', 's = "Total: " + to_string(a);']);
  });

  it('dois textos sem variável: o C++ precisa de string()', () => {
    const p = program([s], [{ kind: 'assign', id: 'x', varId: 's', value: bin('+', text('a'), { kind: 'char', value: 'b' }) }]);
    expect(body(generateCpp(p).lines)).toEqual(['s = string("a") + \'b\';']);
  });

  it('logico aparece como verdadeiro/falso no Python e no C++', () => {
    const p = program([ok], [{ kind: 'write', id: 'w', parts: [v('ok')] }]);
    expect(body(generatePython(p).lines)).toEqual(['print("verdadeiro" if ok else "falso")']);
    expect(body(generateCpp(p).lines)).toEqual(['cout << (ok ? "verdadeiro" : "falso") << endl;']);
  });

  it('Escreva sem pular linha e com várias partes', () => {
    const p = program([a], [{ kind: 'write', id: 'w', parts: [text('a = '), v('a')], sameLine: true }]);
    expect(body(generatePortugol(p).lines)).toEqual(['escreva("a = ", a)']);
    expect(body(generatePython(p).lines)).toEqual(['print("a = ", a, sep="", end="")']);
    expect(body(generateCpp(p).lines)).toEqual(['cout << "a = " << a;']);
  });

  it('menos de menos não vira "--"', () => {
    const p = program([a], [{ kind: 'assign', id: 'x', varId: 'a', value: neg(neg(v('a'))) }]);
    expect(body(generateCpp(p).lines)).toEqual(['a = -(-a);']);
  });

  it('caracter com acento ou Leia de caracter: aviso no C++', () => {
    const ch: Variable = { id: 'c', name: 'c', type: 'caracter' };
    const withAccent = program([ch], [{ kind: 'assign', id: 'x', varId: 'c', value: { kind: 'char', value: 'ç' } }]);
    expect(generateCpp(withAccent).notes).toEqual([expect.stringContaining('sem acento')]);
    const plain = program([ch], [{ kind: 'assign', id: 'x', varId: 'c', value: { kind: 'char', value: 'c' } }]);
    expect(generateCpp(plain).notes).toEqual([]);
  });

  it('Leia de cadeia usa getline no C++', () => {
    const p = program([s], [{ kind: 'read', id: 'l', varId: 's' }]);
    expect(body(generateCpp(p).lines)).toEqual(['getline(cin >> ws, s);']);
    expect(body(generatePython(p).lines)).toEqual(['s = input()']);
  });
});

describe('Para', () => {
  const i: Variable = { id: 'i', name: 'i', type: 'inteiro' };
  const n: Variable = { id: 'n', name: 'n', type: 'inteiro' };
  const write = (id: string, e: Expr): Statement => ({ kind: 'write', id, parts: [e] });

  it('vira range com o "até" + 1', () => {
    const p = program([i, n], [{ kind: 'for', id: 'p', varId: 'i', from: int(1), to: v('n'), step: 1, body: [write('w', v('i'))] }]);
    expect(body(generatePython(p).lines)).toEqual(['for i in range(1, n + 1):', 'print(i)']);
    expect(body(generatePortugol(p).lines)).toEqual(['para (i = 1; i <= n; i++) {', 'escreva(i, "\\n")', '}']);
    expect(body(generateCpp(p).lines)).toEqual(['for (i = 1; i <= n; i++) {', 'cout << i << endl;', '}']);
  });

  it('passo negativo', () => {
    const p = program([i], [{ kind: 'for', id: 'p', varId: 'i', from: int(10), to: int(1), step: -2, body: [] }]);
    expect(body(generatePython(p).lines)).toEqual(['for i in range(10, 0, -2):', 'pass']);
    expect(body(generatePortugol(p).lines)).toEqual(['para (i = 10; i >= 1; i -= 2) {', '}']);
  });

  it('vira while no Python se o contador é usado depois do laço', () => {
    const p = program([i], [
      { kind: 'for', id: 'p', varId: 'i', from: int(1), to: int(3), step: 1, body: [] },
      write('w', v('i')),
    ]);
    expect(body(generatePython(p).lines)).toEqual(['i = 1', 'while i <= 3:', 'i += 1', 'print(i)']);
  });

  it('vira while no Python se o corpo muda o "até"', () => {
    const p = program([i, n], [
      {
        kind: 'for',
        id: 'p',
        varId: 'i',
        from: int(1),
        to: v('n'),
        step: 1,
        body: [{ kind: 'assign', id: 'x', varId: 'n', value: bin('-', v('n'), int(1)) }],
      },
    ]);
    expect(body(generatePython(p).lines)[1]).toBe('while i <= n:');
  });
});
