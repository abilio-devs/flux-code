/**
 * Programas de teste para a equivalência: cobrem sequência, decisão,
 * repetição e as armadilhas da CLAUDE.md §6. Cada caso tem as entradas do Leia.
 */
import type { BinaryOp, DataType, Expr, FunctionDef, Program, Statement, Variable } from '../src/core/ast';
import { EXAMPLES, mediaDasNotas } from '../src/core/examples';
import type { BuiltinName } from '../src/core/builtins';

export interface Case {
  name: string;
  program: Program;
  inputs: string[];
}

// ---- atalhos para montar programas ----
const v = (varId: string): Expr => ({ kind: 'var', varId });
const int = (value: number): Expr => ({ kind: 'int', value });
const real = (value: number): Expr => ({ kind: 'real', value });
const txt = (value: string): Expr => ({ kind: 'text', value });
const chr = (value: string): Expr => ({ kind: 'char', value });
const bool = (value: boolean): Expr => ({ kind: 'bool', value });
const op = (o: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: 'binary', op: o, left, right });
const grp = (inner: Expr): Expr => ({ kind: 'group', inner });
const nao = (operand: Expr): Expr => ({ kind: 'unary', op: 'nao', operand });
const neg = (operand: Expr): Expr => ({ kind: 'unary', op: 'neg', operand });

let seq = 0;
const id = () => `b${++seq}`;
const leia = (varId: string, prompt?: string): Statement => (prompt ? { kind: 'read', id: id(), varId, prompt } : { kind: 'read', id: id(), varId });
const escreva = (...parts: Expr[]): Statement => ({ kind: 'write', id: id(), parts });
const escrevaJunto = (...parts: Expr[]): Statement => ({ kind: 'write', id: id(), parts, sameLine: true });
const atrib = (varId: string, value: Expr): Statement => ({ kind: 'assign', id: id(), varId, value });
const se = (cond: Expr, then: Statement[], senao: Statement[] = []): Statement => ({ kind: 'if', id: id(), cond, then, else: senao });
const enquanto = (cond: Expr, body: Statement[]): Statement => ({ kind: 'while', id: id(), cond, body });
const para = (varId: string, from: Expr, to: Expr, step: number, body: Statement[]): Statement => ({ kind: 'for', id: id(), varId, from, to, step, body });
const faca = (body: Statement[], cond: Expr): Statement => ({ kind: 'dowhile', id: id(), body, cond });
const escolha = (varId: string, cases: [Expr[], Statement[]][], otherwise: Statement[] = []): Statement => ({
  kind: 'switch',
  id: id(),
  varId,
  cases: cases.map(([values, body]) => ({ values, body })),
  default: otherwise,
});
const pare = (): Statement => ({ kind: 'break', id: id() });
const comentario = (text: string): Statement => ({ kind: 'comment', id: id(), text });
const constante = (name: string, type: DataType, value: Expr): Variable => ({ id: name, name, type, constValue: value });
const vetor = (name: string, type: DataType, ...dims: number[]): Variable => ({ id: name, name, type, dims });
const pos = (varId: string, ...indices: Expr[]): Expr => ({ kind: 'index', varId, indices });
const atribPos = (varId: string, indices: Expr[], value: Expr): Statement => ({ kind: 'assign', id: id(), varId, indices, value });
const leiaPos = (varId: string, indices: Expr[], prompt?: string): Statement =>
  prompt ? { kind: 'read', id: id(), varId, indices, prompt } : { kind: 'read', id: id(), varId, indices };
const variavel = (name: string, type: DataType): Variable => ({ id: name, name, type });
const prog = (name: string, variables: Variable[], body: Statement[], functions?: FunctionDef[]): Program =>
  functions ? { version: 2, name, variables, body, functions } : { version: 1, name, variables, body };
const funcao = (id: string, returnType: DataType | null, params: Variable[], locals: Variable[], body: Statement[]): FunctionDef => ({ id, name: id, returnType, params, locals, body });
const chama = (fnId: string, ...args: Expr[]): Expr => ({ kind: 'call', fnId, args });
const chamar = (fnId: string, ...args: Expr[]): Statement => ({ kind: 'call', id: id(), fnId, args });
const pronta = (name: BuiltinName, ...args: Expr[]): Expr => ({ kind: 'builtin', name, args });
const retorne = (value?: Expr): Statement => (value ? { kind: 'return', id: id(), value } : { kind: 'return', id: id() });

export const CASES: Case[] = [
  { name: 'média aprovada', program: mediaDasNotas, inputs: ['7', '8'] },
  { name: 'média reprovada', program: mediaDasNotas, inputs: ['6.5', '7'] },
  {
    name: 'par ou ímpar',
    program: prog('Par ou ímpar', [variavel('n', 'inteiro')], [
      leia('n', 'Número: '),
      se(op('==', op('%', v('n'), int(2)), int(0)), [escreva(v('n'), txt(' é par'))], [escreva(v('n'), txt(' é ímpar'))]),
    ]),
    inputs: ['7'],
  },
  {
    name: 'tabuada',
    program: prog('Tabuada', [variavel('n', 'inteiro'), variavel('i', 'inteiro')], [
      leia('n', 'Tabuada do: '),
      para('i', int(1), int(10), 1, [escreva(v('n'), txt(' x '), v('i'), txt(' = '), op('*', v('n'), v('i')))]),
    ]),
    inputs: ['7'],
  },
  {
    name: 'contagem regressiva',
    program: prog('Contagem', [variavel('c', 'inteiro')], [
      atrib('c', int(10)),
      enquanto(op('>', v('c'), int(0)), [escrevaJunto(v('c'), txt(' ')), atrib('c', op('-', v('c'), int(1)))]),
      escreva(txt('Fogo!')),
    ]),
    inputs: [],
  },
  {
    name: 'soma até digitar zero',
    program: prog('Soma', [variavel('x', 'inteiro'), variavel('soma', 'inteiro')], [
      atrib('soma', int(0)),
      leia('x', 'Valor (0 para parar): '),
      enquanto(op('!=', v('x'), int(0)), [atrib('soma', op('+', v('soma'), v('x'))), leia('x', 'Valor (0 para parar): ')]),
      escreva(op('+', txt('Soma: '), v('soma'))),
    ]),
    inputs: ['3', '4', '-5', '0'],
  },
  {
    name: 'contas com inteiro e real',
    program: prog('Contas', [variavel('a', 'inteiro'), variavel('r', 'real')], [
      atrib('a', op('/', int(7), int(2))),
      escreva(txt('7 / 2 = '), v('a')),
      atrib('r', op('/', real(7), int(2))),
      escreva(txt('7.0 / 2 = '), v('r')),
      escreva(txt('7 % 3 = '), op('%', int(7), int(3))),
      atrib('r', int(5)),
      escreva(txt('r = '), v('r')),
      escreva(op('+', txt('Média: '), real(7.5))),
      escreva(op('*', grp(op('+', int(2), int(3))), neg(int(4)))),
      atrib('r', op('/', real(10), int(3))),
      escreva(v('r')),
    ]),
    inputs: [],
  },
  {
    name: 'lógica e textos de verdadeiro/falso',
    program: prog('Lógica', [variavel('ok', 'logico'), variavel('a', 'inteiro')], [
      atrib('a', int(3)),
      atrib('ok', op('e', op('>', v('a'), int(2)), nao(grp(op('==', v('a'), int(1)))))),
      escreva(v('ok')),
      escreva(op('+', txt('ok: '), v('ok'))),
      escreva(op('==', nao(v('ok')), bool(false))),
      escreva(op('==', grp(op('<', v('a'), int(5))), v('ok'))),
      se(op('ou', bool(false), nao(v('ok'))), [escreva(txt('não'))], [escreva(txt('sim'))]),
    ]),
    inputs: [],
  },
  {
    name: 'Para com passo negativo e contador depois do laço',
    program: prog('Para', [variavel('i', 'inteiro')], [
      para('i', int(10), int(1), -3, [escrevaJunto(v('i'), txt(' '))]),
      escreva(txt('| depois: '), v('i')),
    ]),
    inputs: [],
  },
  {
    name: 'Para que muda o "até" dentro do laço',
    program: prog('Para 2', [variavel('i', 'inteiro'), variavel('n', 'inteiro')], [
      atrib('n', int(10)),
      para('i', int(1), v('n'), 1, [escrevaJunto(v('i'), txt(' ')), atrib('n', op('-', v('n'), int(1)))]),
      escreva(txt('')),
    ]),
    inputs: [],
  },
  {
    name: 'nome com espaço e caracter',
    program: prog('Nome', [variavel('nome', 'cadeia'), variavel('c', 'caracter'), variavel('s', 'cadeia')], [
      leia('nome', 'Nome: '),
      leia('c', 'Continuar (S/N)? '),
      atrib('s', op('+', op('+', txt('Olá, '), v('nome')), txt('!'))),
      escreva(v('s')),
      se(op('==', v('c'), chr('S')), [escreva(txt('Continuando...'))], [escreva(txt('Parando.'))]),
      atrib('s', op('+', txt('a'), chr('b'))),
      escreva(v('s'), txt(' '), op('+', txt('n = '), int(42))),
    ]),
    inputs: ['Ana Maria', 'S'],
  },
  {
    name: 'leia logico',
    program: prog('Leia lógico', [variavel('ok', 'logico')], [leia('ok', 'Aprovado? '), se(v('ok'), [escreva(txt('Parabéns!'))], [escreva(txt('Estude mais.'))])]),
    inputs: ['verdadeiro'],
  },
  {
    name: 'fatorial com Para e Se aninhados',
    program: prog('Fatorial', [variavel('n', 'inteiro'), variavel('f', 'inteiro'), variavel('i', 'inteiro')], [
      leia('n', 'n = '),
      atrib('f', int(1)),
      para('i', int(1), v('n'), 1, [
        atrib('f', op('*', v('f'), v('i'))),
        se(op('==', op('%', v('i'), int(2)), int(0)), [escrevaJunto(v('i'), txt(' é par; '))]),
      ]),
      escreva(txt('')),
      escreva(txt('Fatorial: '), v('f')),
    ]),
    inputs: ['6'],
  },
  {
    name: 'menu com escolha dentro de faça-enquanto',
    program: prog('Menu', [variavel('op', 'inteiro'), variavel('total', 'inteiro')], [
      comentario('Menu que repete até escolher 0'),
      atrib('total', int(0)),
      faca(
        [
          leia('op', 'Opção (1 soma, 2 dobra, 0 sai): '),
          escolha(
            'op',
            [
              [[int(1)], [atrib('total', op('+', v('total'), int(1)))]],
              [[int(2), int(3)], [atrib('total', op('*', v('total'), int(2)))]],
              [[int(0)], [escreva(txt('Saindo...'))]],
            ],
            [escreva(txt('Opção inválida'))],
          ),
          escreva(txt('Total: '), v('total')),
        ],
        op('!=', v('op'), int(0)),
      ),
    ]),
    inputs: ['1', '1', '2', '9', '3', '0'],
  },
  {
    name: 'escolha com caracter e caso contrário',
    program: prog('Resposta', [variavel('r', 'caracter')], [
      leia('r', 'Continuar (S/N)? '),
      escolha('r', [[[chr('S'), chr('s')], [escreva(txt('Continuando'))]], [[chr('N'), chr('n')], [escreva(txt('Parando'))]]], [escreva(txt('Não entendi'))]),
    ]),
    inputs: ['n'],
  },
  {
    name: 'pare dentro do Para e do Enquanto',
    program: prog('Pare', [variavel('i', 'inteiro'), variavel('x', 'inteiro')], [
      para('i', int(1), int(10), 1, [se(op('==', v('i'), int(4)), [pare()]), escrevaJunto(v('i'), txt(' '))]),
      escreva(txt('| i = '), v('i')),
      atrib('x', int(0)),
      enquanto(bool(true), [atrib('x', op('+', v('x'), int(3))), se(op('>', v('x'), int(10)), [pare()])]),
      escreva(txt('x = '), v('x')),
    ]),
    inputs: [],
  },
  {
    name: 'faça-enquanto que roda uma vez mesmo com a condição falsa',
    program: prog('Uma vez', [variavel('n', 'inteiro')], [atrib('n', int(100)), faca([escreva(txt('rodou com n = '), v('n')), atrib('n', op('+', v('n'), int(1)))], op('<', v('n'), int(5)))]),
    inputs: [],
  },
  {
    name: 'constantes',
    program: prog('Círculo', [constante('PI', 'real', real(3.14)), constante('VOLTAS', 'inteiro', int(3)), variavel('raio', 'real'), variavel('area', 'real')], [
      leia('raio', 'Raio: '),
      atrib('area', op('*', op('*', v('PI'), v('raio')), v('raio'))),
      escreva(txt('Área: '), v('area')),
      escreva(txt('Voltas: '), v('VOLTAS')),
    ]),
    inputs: ['2'],
  },  {
    name: 'vetor: notas acima da média',
    program: prog('Notas', [vetor('notas', 'real', 5), variavel('i', 'inteiro'), variavel('soma', 'real'), variavel('media', 'real')], [
      atrib('soma', int(0)),
      para('i', int(0), int(4), 1, [leiaPos('notas', [v('i')], 'Nota: '), atrib('soma', op('+', v('soma'), pos('notas', v('i'))))]),
      atrib('media', op('/', v('soma'), int(5))),
      escreva(txt('Média: '), v('media')),
      para('i', int(0), int(4), 1, [se(op('>', pos('notas', v('i')), v('media')), [escreva(txt('Acima: '), pos('notas', v('i')))])]),
    ]),
    inputs: ['7', '5.5', '9', '3', '10'],
  },
  {
    name: 'vetor: maior valor e posição, de trás para frente',
    program: prog('Maior', [vetor('v', 'inteiro', 6), variavel('i', 'inteiro'), variavel('maior', 'inteiro'), variavel('onde', 'inteiro')], [
      para('i', int(0), int(5), 1, [atribPos('v', [v('i')], op('%', op('*', grp(op('+', v('i'), int(3))), int(7)), int(10)))]),
      atrib('maior', pos('v', int(0))),
      atrib('onde', int(0)),
      para('i', int(5), int(1), -1, [se(op('>', pos('v', v('i')), v('maior')), [atrib('maior', pos('v', v('i'))), atrib('onde', v('i'))])]),
      escreva(txt('Maior: '), v('maior'), txt(' na posição '), v('onde')),
    ]),
    inputs: [],
  },
  {
    name: 'vetor de cadeia com busca e pare',
    program: prog('Busca', [vetor('nomes', 'cadeia', 3), variavel('i', 'inteiro'), variavel('alvo', 'cadeia'), variavel('achou', 'logico')], [
      para('i', int(0), int(2), 1, [leiaPos('nomes', [v('i')], 'Nome: ')]),
      leia('alvo', 'Procurar: '),
      atrib('achou', bool(false)),
      para('i', int(0), int(2), 1, [se(op('==', pos('nomes', v('i')), v('alvo')), [atrib('achou', bool(true)), pare()])]),
      escreva(txt('Achou? '), v('achou'), txt(' (parou em '), v('i'), txt(')')),
    ]),
    inputs: ['Ana Maria', 'Bia', 'Caio', 'Bia'],
  },
  {
    name: 'matriz: soma de cada linha',
    program: prog('Matriz', [vetor('m', 'inteiro', 3, 4), variavel('l', 'inteiro'), variavel('c', 'inteiro'), variavel('soma', 'inteiro')], [
      para('l', int(0), int(2), 1, [para('c', int(0), int(3), 1, [atribPos('m', [v('l'), v('c')], op('*', grp(op('+', v('l'), int(1))), grp(op('+', v('c'), int(1)))))])]),
      para('l', int(0), int(2), 1, [
        atrib('soma', int(0)),
        para('c', int(0), int(3), 1, [atribPos('m', [v('l'), v('c')], op('+', pos('m', v('l'), v('c')), int(1))), atrib('soma', op('+', v('soma'), pos('m', v('l'), v('c'))))]),
        escreva(txt('Linha '), v('l'), txt(': '), v('soma')),
      ]),
    ]),
    inputs: [],
  },  {
    name: 'função que devolve a média',
    program: prog('Função média', [variavel('n1', 'real'), variavel('n2', 'real')], [
      leia('n1', 'Nota 1: '),
      leia('n2', 'Nota 2: '),
      escreva(txt('Média: '), chama('media', v('n1'), v('n2'))),
      se(op('>=', chama('media', v('n1'), v('n2')), int(7)), [escreva(txt('Aprovado'))], [escreva(txt('Reprovado'))]),
    ], [funcao('media', 'real', [variavel('a', 'real'), variavel('b', 'real')], [], [retorne(op('/', grp(op('+', v('a'), v('b'))), int(2)))])]),
    inputs: ['6', '9'],
  },
  {
    name: 'procedimento que desenha uma linha',
    program: prog('Linhas', [variavel('k', 'inteiro')], [
      chamar('linha', int(3)),
      para('k', int(1), int(3), 1, [chamar('linha', op('*', v('k'), int(2)))]),
    ], [funcao('linha', null, [variavel('n', 'inteiro')], [variavel('j', 'inteiro')], [
      para('j', int(1), v('n'), 1, [escrevaJunto(txt('*'))]),
      escreva(txt('')),
    ])]),
    inputs: [],
  },
  {
    name: 'recursão: fatorial',
    program: prog('Recursão', [variavel('x', 'inteiro')], [
      leia('x', 'n = '),
      escreva(v('x'), txt('! = '), chama('fat', v('x'))),
    ], [funcao('fat', 'inteiro', [variavel('m', 'inteiro')], [], [
      se(op('<=', v('m'), int(1)), [retorne(int(1))]),
      retorne(op('*', v('m'), chama('fat', op('-', v('m'), int(1))))),
    ])]),
    inputs: ['6'],
  },
  {
    name: 'vetor como parâmetro (por referência)',
    program: prog('Vetor param', [vetor('vals', 'inteiro', 4), variavel('i', 'inteiro')], [
      para('i', int(0), int(3), 1, [atribPos('vals', [v('i')], op('+', v('i'), int(1)))]),
      chamar('dobra', v('vals'), int(4)),
      escreva(txt('Soma: '), chama('soma', v('vals'), int(4))),
    ], [
      funcao('dobra', null, [{ id: 'dv', name: 'dv', type: 'inteiro', dims: [0] }, variavel('dn', 'inteiro')], [variavel('dk', 'inteiro')], [
        para('dk', int(0), op('-', v('dn'), int(1)), 1, [atribPos('dv', [v('dk')], op('*', pos('dv', v('dk')), int(2)))]),
      ]),
      funcao('soma', 'inteiro', [{ id: 'sv', name: 'sv', type: 'inteiro', dims: [0] }, variavel('sn', 'inteiro')], [variavel('sk', 'inteiro'), variavel('total', 'inteiro')], [
        atrib('total', int(0)),
        para('sk', int(0), op('-', v('sn'), int(1)), 1, [atrib('total', op('+', v('total'), pos('sv', v('sk'))))]),
        retorne(v('total')),
      ]),
    ]),
    inputs: [],
  },
  {
    name: 'função lógica, "e" que para antes e função chamando função',
    program: prog('Lógica com função', [variavel('n', 'inteiro')], [
      para('n', int(0), int(5), 1, [
        se(op('e', op('!=', v('n'), int(0)), chama('ehPar', op('/', int(12), v('n')))), [escreva(v('n'), txt(' divide 12 em pedaços pares'))]),
      ]),
      escreva(txt('quadradoMais1(4) = '), chama('quadMais1', int(4))),
    ], [
      funcao('ehPar', 'logico', [variavel('q', 'inteiro')], [], [retorne(op('==', op('%', v('q'), int(2)), int(0)))]),
      funcao('quad', 'inteiro', [variavel('z', 'inteiro')], [], [retorne(op('*', v('z'), v('z')))]),
      funcao('quadMais1', 'inteiro', [variavel('w', 'inteiro')], [], [retorne(op('+', chama('quad', v('w')), int(1)))]),
    ]),
    inputs: [],
  },  {
    name: 'funções prontas de matemática',
    program: prog('Matemática', [variavel('x', 'real'), variavel('n', 'inteiro')], [
      leia('x', 'x = '),
      escreva(txt('potência: '), pronta('potencia', v('x'), int(2))),
      escreva(txt('raiz: '), pronta('raiz', pronta('potencia', v('x'), int(2)))),
      escreva(txt('arredondado: '), pronta('arredondar', op('/', v('x'), int(3)), int(2))),
      atrib('n', int(-7)),
      escreva(txt('absoluto: '), pronta('valor_absoluto', v('n'))),
      escreva(txt('hipotenusa: '), pronta('raiz', op('+', pronta('potencia', int(3), int(2)), pronta('potencia', int(4), int(2))))),
    ]),
    inputs: ['2.25'],
  },
  {
    name: 'funções prontas de texto e conversão',
    program: prog('Texto', [variavel('nome', 'cadeia'), variavel('idade', 'inteiro'), variavel('s', 'cadeia')], [
      leia('nome', 'Nome: '),
      escreva(txt('Letras: '), pronta('numero_caracteres', v('nome'))),
      escreva(pronta('caixa_alta', v('nome')), txt(' / '), pronta('caixa_baixa', v('nome'))),
      escreva(txt('Começo: '), pronta('extrair_subtexto', v('nome'), int(0), int(3))),
      atrib('idade', pronta('cadeia_para_inteiro', txt('16'))),
      escreva(txt('Daqui a 2 anos: '), op('+', v('idade'), int(2))),
      atrib('s', op('+', pronta('inteiro_para_cadeia', v('idade')), txt(' anos'))),
      escreva(v('s'), txt(' | '), op('*', pronta('cadeia_para_real', txt('2.5')), int(2))),
    ]),
    inputs: ['Mariana'],
  },
  {
    name: 'sorteio (só compila: o resultado muda)',
    program: prog('Dado', [variavel('d', 'inteiro')], [atrib('d', pronta('sorteia', int(1), int(6))), se(op('e', op('>=', v('d'), int(1)), op('<=', v('d'), int(6))), [escreva(txt('ok'))])]),
    inputs: [],
  },  // Os exemplos da tela Meus programas também precisam dar a mesma saída.
  ...EXAMPLES.filter((e) => !e.random).map((e) => ({ name: `exemplo: ${e.program.name}`, program: e.program, inputs: e.sampleInputs })),
  // ---- bugs do relatório de 2026-11-28 (docs/relatorios/bugs.md) ----
  {
    name: 'função pronta na posição do vetor (bug 1)',
    program: prog('Pronta na posição', [vetor('v', 'inteiro', 5)], [
      atribPos('v', [pronta('numero_caracteres', pronta('caixa_alta', txt('ab')))], int(7)),
      escreva(pos('v', int(2))),
    ]),
    inputs: [],
  },
  {
    name: 'constante com função pronta (bug 2)',
    program: prog('Constante pronta', [constante('R', 'real', pronta('raiz', real(2)))], [escreva(v('R'))]),
    inputs: [],
  },
  {
    name: 'contador lido depois do laço dentro de v[i] (bug 4)',
    program: prog('Contador no vetor', [vetor('w', 'inteiro', 5), variavel('i', 'inteiro')], [
      para('i', int(0), int(3), 1, [atribPos('w', [v('i')], int(0))]),
      atribPos('w', [v('i')], int(9)),
      escreva(pos('w', int(3)), txt(' '), pos('w', int(4))),
    ]),
    inputs: [],
  },
  {
    name: 'contador lido depois do laço numa função pronta (bug 4)',
    program: prog('Contador na pronta', [variavel('i', 'inteiro')], [para('i', int(1), int(3), 1, []), escreva(pronta('valor_absoluto', v('i')))]),
    inputs: [],
  },
  {
    name: '"até" do Para com vetor mudado no corpo (bug 5)',
    program: prog('Até com vetor', [vetor('lim', 'inteiro', 1), variavel('i', 'inteiro')], [
      atribPos('lim', [int(0)], int(3)),
      para('i', int(1), pos('lim', int(0)), 1, [escreva(v('i')), atribPos('lim', [int(0)], int(2))]),
    ]),
    inputs: [],
  },
  {
    name: '"até" do Para chama função que escreve (bug 5)',
    program: prog('Até com função', [variavel('i', 'inteiro')], [para('i', int(1), chama('tres'), 1, [])], [
      funcao('tres', 'inteiro', [], [], [escreva(txt('*')), retorne(int(2))]),
    ]),
    inputs: [],
  },
  {
    name: 'parâmetro real recebe inteiro (bug 6)',
    program: prog('Parâmetro real', [], [{ kind: 'call', id: id(), fnId: 'mostra', args: [int(7)] }], [funcao('mostra', null, [variavel('x', 'real')], [], [escreva(v('x'))])]),
    inputs: [],
  },
  {
    name: 'constante real com conta inteira (bug 7)',
    program: prog('Constante real', [constante('K', 'real', neg(int(5))), constante('K2', 'real', op('*', int(2), int(3)))], [escreva(v('K'), txt(' '), v('K2'))]),
    inputs: [],
  },
  {
    name: 'real grande e pequeno (bug 10)',
    program: prog('Real grande', [variavel('f', 'real'), variavel('i', 'inteiro'), variavel('x', 'real')], [
      atrib('f', real(1)),
      para('i', int(1), int(20), 1, [atrib('f', op('*', v('f'), v('i')))]),
      escreva(v('f')),
      atrib('x', op('/', real(1), real(10000000))),
      escreva(v('x')),
    ]),
    inputs: [],
  },
  {
    name: 'texto vazio e espaços no começo (bug 11)',
    program: prog('Texto vazio', [variavel('n', 'inteiro'), variavel('a', 'cadeia'), variavel('b', 'cadeia')], [
      leia('n'),
      leia('a'),
      leia('b'),
      escreva(txt('['), v('n'), txt('|'), v('a'), txt('|'), v('b'), txt(']')),
    ]),
    inputs: ['3', '', '  Ana'],
  },
  {
    name: 'escreva com funções que escrevem (bug 12)',
    program: prog('Ordem do cout', [], [escreva(chama('f', int(1)), txt(' '), chama('f', int(2)))], [
      funcao('f', 'inteiro', [variavel('k', 'inteiro')], [], [escreva(txt('<'), v('k'), txt('>')), retorne(v('k'))]),
    ]),
    inputs: [],
  },
  {
    name: 'arredondar inteiro (bug 16)',
    program: prog('Arredondar inteiro', [variavel('n', 'inteiro')], [atrib('n', int(7)), escreva(pronta('arredondar', v('n'), int(0)))]),
    inputs: [],
  },
  {
    name: 'menos zero real (bug 17)',
    program: prog('Menos zero', [variavel('a', 'real'), variavel('b', 'real')], [atrib('a', real(0)), atrib('b', neg(v('a'))), escreva(v('b'))]),
    inputs: [],
  },
  {
    name: 'texto com ??! (bug 19)',
    program: prog('Trigrafo', [], [escreva(txt('Tem certeza??! E isso?'))]),
    inputs: [],
  },
  {
    name: 'bubble sort (vários Para com o mesmo contador)',
    program: prog('Bubble sort', [vetor('v', 'inteiro', 5), variavel('i', 'inteiro'), variavel('j', 'inteiro'), variavel('aux', 'inteiro')], [
      para('i', int(0), int(4), 1, [leiaPos('v', [v('i')], 'Numero: ')]),
      para('i', int(0), int(3), 1, [
        para('j', int(0), op('-', int(3), v('i')), 1, [
          se(op('>', pos('v', v('j')), pos('v', op('+', v('j'), int(1)))), [
            atrib('aux', pos('v', v('j'))),
            atribPos('v', [v('j')], pos('v', op('+', v('j'), int(1)))),
            atribPos('v', [op('+', v('j'), int(1))], v('aux')),
          ]),
        ]),
      ]),
      para('i', int(0), int(4), 1, [escrevaJunto(pos('v', v('i')), txt(' '))]),
    ]),
    inputs: ['5', '3', '8', '1', '4'],
  },
];
