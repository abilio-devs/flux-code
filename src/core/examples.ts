import type { BinaryOp, DataType, Expr, Program, Statement, Variable } from './ast';

/**
 * Programas de exemplo da tela "Meus programas". Ids fixos para que testes
 * sejam determinísticos (cada exemplo aberto vira uma cópia do aluno).
 * Todos rodam nos testes de equivalência com as `sampleInputs`.
 */

/** "Média das notas": o mesmo programa do protótipo. */
export const mediaDasNotas: Program = {
  version: 1,
  name: 'Média das notas',
  variables: [
    { id: 'v_n1', name: 'n1', type: 'real' },
    { id: 'v_n2', name: 'n2', type: 'real' },
    { id: 'v_media', name: 'media', type: 'real' },
  ],
  body: [
    { kind: 'read', id: 'b_leia1', varId: 'v_n1', prompt: 'Primeira nota: ' },
    { kind: 'read', id: 'b_leia2', varId: 'v_n2', prompt: 'Segunda nota: ' },
    {
      kind: 'assign',
      id: 'b_media',
      varId: 'v_media',
      value: {
        kind: 'binary',
        op: '/',
        left: {
          kind: 'group',
          inner: { kind: 'binary', op: '+', left: { kind: 'var', varId: 'v_n1' }, right: { kind: 'var', varId: 'v_n2' } },
        },
        right: { kind: 'int', value: 2 },
      },
    },
    {
      kind: 'if',
      id: 'b_se',
      cond: { kind: 'binary', op: '>=', left: { kind: 'var', varId: 'v_media' }, right: { kind: 'int', value: 7 } },
      then: [{ kind: 'write', id: 'b_aprovado', parts: [{ kind: 'text', value: 'Aprovado' }] }],
      else: [{ kind: 'write', id: 'b_reprovado', parts: [{ kind: 'text', value: 'Reprovado' }] }],
    },
  ],
};

// ---- atalhos para escrever os outros exemplos ----
const v = (varId: string): Expr => ({ kind: 'var', varId });
const int = (value: number): Expr => ({ kind: 'int', value });
const txt = (value: string): Expr => ({ kind: 'text', value });
const op = (o: BinaryOp, left: Expr, right: Expr): Expr => ({ kind: 'binary', op: o, left, right });
const variable = (name: string, type: DataType): Variable => ({ id: `v_${name}`, name, type });
const ref = (name: string) => v(`v_${name}`);

function builder(prefix: string) {
  let n = 0;
  const id = () => `${prefix}${++n}`;
  return {
    leia: (name: string, prompt: string): Statement => ({ kind: 'read', id: id(), varId: `v_${name}`, prompt }),
    escreva: (...parts: Expr[]): Statement => ({ kind: 'write', id: id(), parts }),
    escrevaJunto: (...parts: Expr[]): Statement => ({ kind: 'write', id: id(), parts, sameLine: true }),
    atrib: (name: string, value: Expr): Statement => ({ kind: 'assign', id: id(), varId: `v_${name}`, value }),
    se: (cond: Expr, then: Statement[], otherwise: Statement[] = []): Statement => ({ kind: 'if', id: id(), cond, then, else: otherwise }),
    enquanto: (cond: Expr, body: Statement[]): Statement => ({ kind: 'while', id: id(), cond, body }),
    para: (name: string, from: Expr, to: Expr, body: Statement[], step = 1): Statement => ({
      kind: 'for',
      id: id(),
      varId: `v_${name}`,
      from,
      to,
      step,
      body,
    }),
  };
}

const parOuImpar: Program = (() => {
  const b = builder('pi');
  return {
    version: 1,
    name: 'Par ou ímpar',
    variables: [variable('numero', 'inteiro')],
    body: [
      b.leia('numero', 'Digite um número: '),
      b.se(op('==', op('%', ref('numero'), int(2)), int(0)), [b.escreva(ref('numero'), txt(' é par'))], [b.escreva(ref('numero'), txt(' é ímpar'))]),
    ],
  };
})();

const tabuada: Program = (() => {
  const b = builder('tb');
  return {
    version: 1,
    name: 'Tabuada',
    variables: [variable('n', 'inteiro'), variable('i', 'inteiro')],
    body: [
      b.leia('n', 'Tabuada de qual número? '),
      b.para('i', int(1), int(10), [b.escreva(ref('n'), txt(' x '), ref('i'), txt(' = '), op('*', ref('n'), ref('i')))]),
    ],
  };
})();

const contagem: Program = (() => {
  const b = builder('ct');
  return {
    version: 1,
    name: 'Contagem regressiva',
    variables: [variable('contador', 'inteiro')],
    body: [
      b.atrib('contador', int(10)),
      b.enquanto(op('>', ref('contador'), int(0)), [
        b.escrevaJunto(ref('contador'), txt(' ')),
        b.atrib('contador', op('-', ref('contador'), int(1))),
      ]),
      b.escreva(txt('Fogo!')),
    ],
  };
})();

const somaAteZero: Program = (() => {
  const b = builder('sz');
  return {
    version: 1,
    name: 'Soma até digitar zero',
    variables: [variable('valor', 'inteiro'), variable('soma', 'inteiro')],
    body: [
      b.atrib('soma', int(0)),
      b.leia('valor', 'Valor (0 para parar): '),
      b.enquanto(op('!=', ref('valor'), int(0)), [
        b.atrib('soma', op('+', ref('soma'), ref('valor'))),
        b.leia('valor', 'Valor (0 para parar): '),
      ]),
      b.escreva(txt('Soma: '), ref('soma')),
    ],
  };
})();

const maiorDeTres: Program = (() => {
  const b = builder('mt');
  const ge = (x: string, y: string) => op('>=', ref(x), ref(y));
  return {
    version: 1,
    name: 'Maior de três números',
    variables: [variable('a', 'inteiro'), variable('b', 'inteiro'), variable('c', 'inteiro'), variable('maior', 'inteiro')],
    body: [
      b.leia('a', 'Primeiro: '),
      b.leia('b', 'Segundo: '),
      b.leia('c', 'Terceiro: '),
      b.se(op('e', ge('a', 'b'), ge('a', 'c')), [b.atrib('maior', ref('a'))], [b.se(ge('b', 'c'), [b.atrib('maior', ref('b'))], [b.atrib('maior', ref('c'))])]),
      b.escreva(txt('O maior é '), ref('maior')),
    ],
  };
})();

const fatorial: Program = (() => {
  const b = builder('ft');
  return {
    version: 1,
    name: 'Fatorial',
    variables: [variable('n', 'inteiro'), variable('fat', 'inteiro'), variable('i', 'inteiro')],
    body: [
      b.leia('n', 'Calcular o fatorial de: '),
      b.atrib('fat', int(1)),
      b.para('i', int(1), ref('n'), [b.atrib('fat', op('*', ref('fat'), ref('i')))]),
      b.escreva(ref('n'), txt('! = '), ref('fat')),
    ],
  };
})();

const calculadora: Program = (() => {
  const b = builder('cm');
  let n = 0;
  const id = () => `cmx${++n}`;
  const escolha = (name: string, cases: [Expr[], Statement[]][], otherwise: Statement[]): Statement => ({
    kind: 'switch',
    id: id(),
    varId: `v_${name}`,
    cases: cases.map(([values, body]) => ({ values, body })),
    default: otherwise,
  });
  return {
    version: 1,
    name: 'Calculadora com menu',
    variables: [variable('opcao', 'inteiro'), variable('a', 'real'), variable('b', 'real')],
    body: [
      { kind: 'comment', id: id(), text: 'Repete o menu até o usuário escolher 0' },
      {
        kind: 'dowhile',
        id: id(),
        body: [
          b.leia('opcao', 'Opção (1 somar, 2 subtrair, 0 sair): '),
          escolha(
            'opcao',
            [
              [[int(1)], [b.leia('a', 'Primeiro número: '), b.leia('b', 'Segundo número: '), b.escreva(txt('Resultado: '), op('+', ref('a'), ref('b')))]],
              [[int(2)], [b.leia('a', 'Primeiro número: '), b.leia('b', 'Segundo número: '), b.escreva(txt('Resultado: '), op('-', ref('a'), ref('b')))]],
              [[int(0)], [b.escreva(txt('Até mais!'))]],
            ],
            [b.escreva(txt('Opção inválida'))],
          ),
        ],
        cond: op('!=', ref('opcao'), int(0)),
      },
    ],
  };
})();

const notasDaTurma: Program = (() => {
  const b = builder('nt');
  const at = (name: string, ...indices: Expr[]): Expr => ({ kind: 'index', varId: `v_${name}`, indices });
  return {
    version: 1,
    name: 'Notas da turma (vetor)',
    variables: [{ id: 'v_notas', name: 'notas', type: 'real', dims: [5] }, variable('i', 'inteiro'), variable('soma', 'real'), variable('media', 'real')],
    body: [
      b.atrib('soma', int(0)),
      b.para('i', int(0), int(4), [
        { kind: 'read', id: 'nt_leia', varId: 'v_notas', indices: [ref('i')], prompt: 'Nota do aluno: ' },
        b.atrib('soma', op('+', ref('soma'), at('notas', ref('i')))),
      ]),
      b.atrib('media', op('/', ref('soma'), int(5))),
      b.escreva(txt('Média da turma: '), ref('media')),
      b.para('i', int(0), int(4), [b.se(op('>', at('notas', ref('i')), ref('media')), [b.escreva(txt('Acima da média: '), at('notas', ref('i')))])]),
    ],
  };
})();

const bubbleSort: Program = (() => {
  const b = builder('bs');
  const at = (name: string, ...indices: Expr[]): Expr => ({ kind: 'index', varId: `v_${name}`, indices });
  const j1 = op('+', ref('j'), int(1));
  return {
    version: 1,
    name: 'Ordenar números (bubble sort)',
    variables: [{ id: 'v_v', name: 'v', type: 'inteiro', dims: [5] }, variable('i', 'inteiro'), variable('j', 'inteiro'), variable('aux', 'inteiro')],
    body: [
      b.para('i', int(0), int(4), [{ kind: 'read', id: 'bs_leia', varId: 'v_v', indices: [ref('i')], prompt: 'Número: ' }]),
      { kind: 'comment', id: 'bs_c1', text: 'Compara vizinhos e troca quando estão fora de ordem; o maior "borbulha" para o fim' },
      b.para('i', int(0), int(3), [
        b.para('j', int(0), op('-', int(3), ref('i')), [
          b.se(op('>', at('v', ref('j')), at('v', j1)), [
            b.atrib('aux', at('v', ref('j'))),
            { kind: 'assign', id: 'bs_troca1', varId: 'v_v', indices: [ref('j')], value: at('v', j1) },
            { kind: 'assign', id: 'bs_troca2', varId: 'v_v', indices: [j1], value: ref('aux') },
          ]),
        ]),
      ]),
      b.para('i', int(0), int(4), [b.escrevaJunto(at('v', ref('i')), txt(' '))]),
    ],
  };
})();

/**
 * "Biblioteca": vetor de títulos + contador de quantos já foram guardados.
 * O truque que trava os alunos: o vetor tem 10 casas, mas só as primeiras
 * `quantidade` têm livro; listar e buscar vão só até `quantidade - 1`.
 */
const biblioteca: Program = (() => {
  const b = builder('bi');
  let n = 0;
  const id = () => `bix${++n}`;
  const at = (name: string, ...indices: Expr[]): Expr => ({ kind: 'index', varId: `v_${name}`, indices });
  const bool = (value: boolean): Expr => ({ kind: 'bool', value });
  const ultimo = op('-', ref('quantidade'), int(1));
  return {
    version: 1,
    name: 'Biblioteca (vetor de livros)',
    variables: [
      { id: 'v_livros', name: 'livros', type: 'cadeia', dims: [10] },
      variable('quantidade', 'inteiro'),
      variable('opcao', 'inteiro'),
      variable('i', 'inteiro'),
      variable('busca', 'cadeia'),
      variable('achou', 'logico'),
    ],
    body: [
      { kind: 'comment', id: id(), text: 'quantidade = quantos livros já estão no vetor (o próximo vai na posição quantidade)' },
      b.atrib('quantidade', int(0)),
      {
        kind: 'dowhile',
        id: id(),
        body: [
          b.escreva(txt('1-Cadastrar  2-Listar  3-Buscar  0-Sair')),
          b.leia('opcao', 'Opção: '),
          {
            kind: 'switch',
            id: id(),
            varId: 'v_opcao',
            cases: [
              {
                values: [int(1)],
                body: [
                  b.se(
                    op('<', ref('quantidade'), int(10)),
                    [
                      { kind: 'read', id: id(), varId: 'v_livros', indices: [ref('quantidade')], prompt: 'Título: ' },
                      b.atrib('quantidade', op('+', ref('quantidade'), int(1))),
                    ],
                    [b.escreva(txt('A estante está cheia!'))],
                  ),
                ],
              },
              {
                values: [int(2)],
                body: [
                  b.se(
                    op('==', ref('quantidade'), int(0)),
                    [b.escreva(txt('Nenhum livro cadastrado.'))],
                    [b.para('i', int(0), ultimo, [b.escreva(op('+', ref('i'), int(1)), txt(' - '), at('livros', ref('i')))])],
                  ),
                ],
              },
              {
                values: [int(3)],
                body: [
                  b.leia('busca', 'Título procurado: '),
                  b.atrib('achou', bool(false)),
                  b.para('i', int(0), ultimo, [b.se(op('==', at('livros', ref('i')), ref('busca')), [b.atrib('achou', bool(true))])]),
                  b.se(ref('achou'), [b.escreva(txt('Temos esse livro!'))], [b.escreva(txt('Não temos esse livro.'))]),
                ],
              },
              { values: [int(0)], body: [b.escreva(txt('Até logo!'))] },
            ],
            default: [b.escreva(txt('Opção inválida.'))],
          },
        ],
        cond: op('!=', ref('opcao'), int(0)),
      },
    ],
  };
})();

const mediaComFuncoes: Program = (() => {
  const b = builder('mf');
  const a: Variable = { id: 'v_a', name: 'a', type: 'real' };
  const bb: Variable = { id: 'v_b', name: 'b', type: 'real' };
  const nota: Variable = { id: 'v_nota', name: 'nota', type: 'real' };
  return {
    version: 2,
    name: 'Média com funções',
    variables: [variable('n1', 'real'), variable('n2', 'real'), variable('m', 'real')],
    body: [
      b.leia('n1', 'Primeira nota: '),
      b.leia('n2', 'Segunda nota: '),
      b.atrib('m', { kind: 'call', fnId: 'f_media', args: [ref('n1'), ref('n2')] }),
      b.escreva(txt('Média: '), ref('m')),
      { kind: 'call', id: 'mf_chama', fnId: 'f_situacao', args: [ref('m')] },
    ],
    functions: [
      {
        id: 'f_media',
        name: 'media',
        returnType: 'real',
        params: [a, bb],
        locals: [],
        body: [{ kind: 'return', id: 'mf_ret', value: op('/', { kind: 'group', inner: op('+', ref('a'), ref('b')) }, int(2)) }],
      },
      {
        id: 'f_situacao',
        name: 'mostrarSituacao',
        returnType: null,
        params: [nota],
        locals: [],
        body: [b.se(op('>=', ref('nota'), int(7)), [b.escreva(txt('Aprovado'))], [b.escreva(txt('Reprovado'))])],
      },
    ],
  };
})();

const adivinhe: Program = (() => {
  const b = builder('ad');
  return {
    version: 1,
    name: 'Adivinhe o número',
    variables: [variable('secreto', 'inteiro'), variable('palpite', 'inteiro'), variable('tentativas', 'inteiro')],
    body: [
      b.atrib('secreto', { kind: 'builtin', name: 'sorteia', args: [int(1), int(100)] }),
      b.atrib('tentativas', int(0)),
      {
        kind: 'dowhile',
        id: 'ad_repete',
        body: [
          b.leia('palpite', 'Seu palpite (1 a 100): '),
          b.atrib('tentativas', op('+', ref('tentativas'), int(1))),
          b.se(op('<', ref('palpite'), ref('secreto')), [b.escreva(txt('Mais alto!'))], [b.se(op('>', ref('palpite'), ref('secreto')), [b.escreva(txt('Mais baixo!'))])]),
        ],
        cond: op('!=', ref('palpite'), ref('secreto')),
      },
      b.escreva(txt('Acertou em '), ref('tentativas'), txt(' tentativas!')),
    ],
  };
})();

export interface Example {
  program: Program;
  /** O que o exemplo ensina (aparece no cartão). */
  topic: string;
  /** Entradas de exemplo para o Leia (usadas nos testes de equivalência). */
  sampleInputs: string[];
  /** Usa sorteio: a saída muda a cada execução (fica fora da comparação nos testes). */
  random?: boolean;
}

export const EXAMPLES: readonly Example[] = [
  { program: mediaDasNotas, topic: 'Sequência e decisão', sampleInputs: ['7', '8'] },
  { program: parOuImpar, topic: 'Decisão com resto da divisão (%)', sampleInputs: ['7'] },
  { program: maiorDeTres, topic: 'Decisões dentro de decisões', sampleInputs: ['4', '9', '2'] },
  { program: contagem, topic: 'Repetição com Enquanto', sampleInputs: [] },
  { program: somaAteZero, topic: 'Repetição que depende do usuário', sampleInputs: ['3', '4', '5', '0'] },
  { program: tabuada, topic: 'Repetição com Para', sampleInputs: ['7'] },
  { program: fatorial, topic: 'Acumular dentro do Para', sampleInputs: ['5'] },
  { program: calculadora, topic: 'Menu com Escolha e Faça-enquanto', sampleInputs: ['1', '2', '3.5', '7', '2', '10', '4', '0'] },
  { program: notasDaTurma, topic: 'Vetor: guardar várias notas e comparar', sampleInputs: ['7', '5.5', '9', '3', '10'] },
  { program: bubbleSort, topic: 'Vetor: ordenar com dois Para e troca', sampleInputs: ['5', '3', '8', '1', '4'] },
  { program: biblioteca, topic: 'Vetor de textos com menu: cadastrar, listar, buscar', sampleInputs: ['2', '1', 'Dom Casmurro', '1', 'O Cortiço', '2', '3', 'O Cortiço', '3', 'Iracema', '9', '0'] },
  { program: mediaComFuncoes, topic: 'Funções: uma calcula e devolve, a outra só mostra', sampleInputs: ['6', '9'] },
  { program: adivinhe, topic: 'Jogo: sorteio, Faça-enquanto e Se', sampleInputs: [], random: true },
];
