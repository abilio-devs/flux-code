import { Fragment, useId, useMemo, useState } from 'react';
import type { BinaryOp, DataType, Expr, FunctionDef, Variable } from '../core/ast';
import { BUILTIN_LIST, type Builtin } from '../core/builtins';
import { quoteText } from '../core/format';
import { exprToTokens, parseTokens, type ParseResult, type Token } from '../core/tokens';
import { assignMessage, canAssign, inferType, varLookup, type VarLookup } from '../core/typecheck';
import { PanelHeader, Sheet } from './Sheet';

/** O que se espera do resultado, para avisar o aluno se não bater. */
export type Expectation =
  | { mode: 'assign'; type: DataType; name: string }
  | { mode: 'exact'; type: DataType; message: string };

interface Props {
  title: string;
  /** Texto fixo antes das fichas, ex.: "media =". */
  prefix?: string;
  variables: readonly Variable[];
  /** Funções que devolvem valor (aparecem como fichas). */
  functions?: readonly FunctionDef[];
  initial: Expr | null;
  expect?: Expectation;
  onDone(expr: Expr): void;
  onCancel(): void;
}

type Tone = 'neutral' | 'ok' | 'warn' | 'err';
type Tab = 'contas' | 'comparar' | 'prontas';
type OpKey = BinaryOp | 'nao';

const OP_NAMES: Record<OpKey, string> = {
  '+': 'mais',
  '-': 'menos',
  '*': 'vezes',
  '/': 'dividido por',
  '%': 'resto da divisão',
  '==': 'igual a',
  '!=': 'diferente de',
  '<': 'menor que',
  '<=': 'menor ou igual a',
  '>': 'maior que',
  '>=': 'maior ou igual a',
  e: 'e',
  ou: 'ou',
  nao: 'não',
};

const MATH_OPS: OpKey[] = ['+', '-', '*', '/', '%'];
const COMPARE_OPS: OpKey[] = ['==', '!=', '<', '<=', '>', '>='];
const LOGIC_OPS: OpKey[] = ['e', 'ou', 'nao'];
const DIGITS = ['7', '8', '9', 'BK', '4', '5', '6', '.', '1', '2', '3', '0'] as const;

function tokenLabel(t: Token, vars: VarLookup): string {
  switch (t.kind) {
    case 'var':
      return vars.get(t.varId)?.name ?? '???';
    case 'number':
      return t.text;
    case 'text':
      return quoteText(t.value);
    case 'char':
      return `'${t.value}'`;
    case 'bool':
      return t.value ? 'verdadeiro' : 'falso';
    case 'op':
      return t.op;
    case 'lparen':
      return '(';
    case 'rparen':
      return ')';
    case 'lbracket':
      return '[';
    case 'rbracket':
      return ']';
    case 'call':
      return vars.fns?.get(t.fnId)?.name ?? '???';
    case 'builtin':
      return t.name;
    case 'comma':
      return ',';
  }
}

/** A chamada de função aberta mais de dentro (e em qual valor dela o aluno está). */
function openCall(tokens: readonly Token[]): { fnId: string; arg: number } | null {
  const stack: ({ fnId: string; arg: number } | null)[] = [];
  let pendingCall: string | null = null;
  for (const t of tokens) {
    if (t.kind === 'call') pendingCall = t.fnId;
    else if (t.kind === 'builtin') pendingCall = `pronta:${t.name}`;
    else if (t.kind === 'lparen') {
      stack.push(pendingCall ? { fnId: pendingCall, arg: 0 } : null);
      pendingCall = null;
    } else if (t.kind === 'rparen') stack.pop();
    else if (t.kind === 'comma') {
      const top = stack[stack.length - 1];
      if (top) top.arg++;
    }
  }
  return stack[stack.length - 1] ?? null;
}

/** Quantos "[" estão abertos e de qual vetor é o mais recente (para o botão "]" e a matriz). */
function bracketState(tokens: readonly Token[]): { open: number } {
  let open = 0;
  for (const t of tokens) {
    if (t.kind === 'lbracket') open++;
    else if (t.kind === 'rbracket') open = Math.max(0, open - 1);
  }
  return { open };
}

/** Depois de fechar um "]": se for a 1ª posição de uma matriz, já abre o "[" da coluna. */
function needsSecondIndex(tokens: readonly Token[], vars: VarLookup): boolean {
  // Volta do fim até o "[" que casa com o último "]".
  let depth = 0;
  let i = tokens.length - 1;
  for (; i >= 0; i--) {
    const t = tokens[i]!;
    if (t.kind === 'rbracket') depth++;
    else if (t.kind === 'lbracket' && --depth === 0) break;
  }
  const before = tokens[i - 1];
  return before?.kind === 'var' && (vars.get(before.varId)?.dims?.length ?? 0) === 2;
}

function tokenClass(t: Token): string {
  switch (t.kind) {
    case 'var':
      return 'tok--var';
    case 'number':
      return 'tok--num';
    case 'text':
    case 'char':
      return 'tok--text';
    case 'bool':
      return 'tok--bool';
    case 'op':
      return 'tok--op';
    default:
      return 'tok--paren';
  }
}

function statusOf(parsed: ParseResult, vars: VarLookup, expect?: Expectation): { tone: Tone; text: string } {
  if (!parsed.ok) return { tone: parsed.empty ? 'neutral' : 'err', text: parsed.message };
  const t = inferType(parsed.expr, vars);
  if (!t.ok) return { tone: 'warn', text: t.message };
  if (expect?.mode === 'assign' && !canAssign(expect.type, t.type)) {
    return { tone: 'warn', text: assignMessage(expect.name, expect.type, t.type) };
  }
  if (expect?.mode === 'exact' && t.type !== expect.type) {
    return { tone: 'warn', text: `${expect.message}, mas o resultado é do tipo ${t.type}.` };
  }
  return { tone: 'ok', text: `Tudo certo! O resultado é do tipo ${t.type}.` };
}

/**
 * Teclado de fichas: o aluno monta a expressão tocando em variáveis, números e
 * operadores. O teclado do celular só aparece para escrever um texto.
 */
export function ExpressionKeyboard({ title, prefix, variables, functions = [], initial, expect, onDone, onCancel }: Props) {
  const vars = useMemo(() => varLookup(variables, functions), [variables, functions]);
  const [tokens, setTokens] = useState<Token[]>(() => (initial ? exprToTokens(initial) : []));
  const [tab, setTab] = useState<Tab>(expect?.type === 'logico' ? 'comparar' : 'contas');
  const [textDraft, setTextDraft] = useState<string | null>(null);
  const textId = useId();

  /**
   * Cursor: as fichas novas entram aqui. `null` = no fim (o normal). Tocar numa
   * ficha põe o cursor logo depois dela, para corrigir o meio sem apagar tudo.
   */
  const [cursor, setCursor] = useState<number | null>(null);
  const at = cursor === null ? tokens.length : Math.min(cursor, tokens.length);
  const before = tokens.slice(0, at);

  const parsed = parseTokens(tokens);
  const status = statusOf(parsed, vars, expect);

  /** Troca as fichas antes do cursor (as de depois ficam). */
  const edit = (change: (b: Token[]) => Token[]) => {
    const b = change(tokens.slice(0, at));
    setTokens([...b, ...tokens.slice(at)]);
    setCursor(cursor === null ? null : b.length);
  };
  const push = (t: Token) => edit((b) => [...b, t]);
  const call = openCall(before);
  /** O valor atual da chamada aberta é um parâmetro vetor? (aí vai o vetor inteiro, sem posição) */
  const wantsWholeArray = (() => {
    if (!call) return false;
    const fn = vars.fns?.get(call.fnId);
    return !!fn?.params[call.arg]?.dims;
  })();
  const pushVar = (v: Variable) =>
    edit((ts) => (v.dims && !wantsWholeArray ? [...ts, { kind: 'var', varId: v.id }, { kind: 'lbracket' }] : [...ts, { kind: 'var', varId: v.id }]));
  const pushCall = (fn: FunctionDef) => edit((ts) => [...ts, { kind: 'call', fnId: fn.id }, { kind: 'lparen' }]);
  const [builtinHelp, setBuiltinHelp] = useState<string | null>(null);
  const pushBuiltin = (b: Builtin) => {
    edit((ts) => [...ts, { kind: 'builtin', name: b.name }, { kind: 'lparen' }]);
    setBuiltinHelp(b.help);
  };
  const closeBracket = () =>
    edit((ts) => {
      const next: Token[] = [...ts, { kind: 'rbracket' }];
      return needsSecondIndex(next, vars) ? [...next, { kind: 'lbracket' }] : next;
    });
  const brackets = bracketState(before);
  const digit = (d: string) =>
    edit((ts) => {
      const last = ts[ts.length - 1];
      if (last?.kind === 'number') {
        if (d === '.' && last.text.includes('.')) return ts;
        return [...ts.slice(0, -1), { kind: 'number', text: last.text + d }];
      }
      return [...ts, { kind: 'number', text: d === '.' ? '0.' : d }];
    });
  const backspace = () =>
    edit((ts) => {
      const last = ts[ts.length - 1];
      if (!last) return ts;
      if (last.kind === 'number' && last.text.length > 1) return [...ts.slice(0, -1), { kind: 'number', text: last.text.slice(0, -1) }];
      return ts.slice(0, -1);
    });
  const confirmText = () => {
    if (textDraft !== null) push({ kind: 'text', value: textDraft });
    setTextDraft(null);
  };

  const opKey = (op: OpKey) => (
    <button key={op} type="button" className="key key--op" aria-label={OP_NAMES[op]} onClick={() => push({ kind: 'op', op })}>
      {op}
    </button>
  );
  const parens = [
    <button key="(" type="button" className="key key--op" aria-label="abre parêntese" onClick={() => push({ kind: 'lparen' })}>
      (
    </button>,
    <button key=")" type="button" className="key key--op" aria-label="fecha parêntese" onClick={() => push({ kind: 'rparen' })}>
      )
    </button>,
  ];

  return (
    <Sheet label={title} onClose={onCancel} variant="full">
      <PanelHeader
        title={title}
        onClose={onCancel}
        onDone={() => parsed.ok && onDone(parsed.expr)}
        doneDisabled={!parsed.ok}
      />

      <div className="expr">
        <div className="expr__top">
          <div className="expr__display" aria-label="Expressão montada" aria-live="polite" onClick={(e) => e.target === e.currentTarget && setCursor(null)}>
            {prefix && <span className="expr__prefix">{prefix}</span>}
            {at === 0 && <span className="expr__cursor" aria-hidden="true" />}
            {tokens.map((t, i) => (
              <Fragment key={i}>
                <button
                  type="button"
                  className={`tok ${tokenClass(t)}`}
                  aria-label={`${tokenLabel(t, vars)}: toque para escrever logo depois desta ficha`}
                  onClick={() => setCursor(i + 1 >= tokens.length ? null : i + 1)}
                >
                  {tokenLabel(t, vars)}
                </button>
                {at === i + 1 && <span className="expr__cursor" aria-hidden="true" />}
              </Fragment>
            ))}
          </div>
          {tokens.length > 0 && (
            <button
              type="button"
              className="btn btn--small btn--soft expr__clear"
              onClick={() => {
                setTokens([]);
                setCursor(null);
              }}
            >
              Limpar
            </button>
          )}
        </div>
        {cursor !== null && <p className="field__hint">O cursor está no meio: as fichas novas entram ali. Toque no fundo da expressão para voltar ao fim.</p>}
        <p className={`status status--${status.tone}`} role="status">
          {status.text}
        </p>
      </div>

      <div className="keyboard" aria-label="Teclado de fichas">
        {textDraft !== null ? (
          <div className="keyboard__text">
            <label htmlFor={textId} className="field__label">
              Texto
            </label>
            <input
              id={textId}
              className="input"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  confirmText();
                }
              }}
              placeholder="ex.: Aprovado"
              autoFocus
              enterKeyHint="done"
            />
            <div className="keyboard__row keyboard__row--2">
              <button type="button" className="key key--alt" onClick={() => setTextDraft(null)}>
                Cancelar
              </button>
              <button type="button" className="key key--accent" onClick={confirmText}>
                Inserir texto
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="keyboard__vars" role="group" aria-label="Variáveis">
              {brackets.open > 0 && (
                <button type="button" className="key key--accent key--close" aria-label="Fechar o colchete da posição" onClick={closeBracket}>
                  ]
                </button>
              )}
              {call && (
                <button type="button" className="key key--accent key--close" aria-label="Vírgula: próximo valor da função" onClick={() => push({ kind: 'comma' })}>
                  ,
                </button>
              )}
              {variables.length === 0 && <span className="keyboard__empty">Ainda não há variáveis.</span>}
              {variables.map((v) => (
                <button key={v.id} type="button" className="key key--var" aria-label={v.dims ? `Vetor ${v.name} (escolha a posição)` : `Variável ${v.name}`} onClick={() => pushVar(v)}>
                  {v.dims && !wantsWholeArray ? `${v.name}[ ]` : v.name}
                </button>
              ))}
              {functions
                .filter((fn) => fn.returnType)
                .map((fn) => (
                  <button key={fn.id} type="button" className="key key--fn" aria-label={`Função ${fn.name}`} onClick={() => pushCall(fn)}>
                    ƒ {fn.name}( )
                  </button>
                ))}
            </div>

            <div className="seg seg--3" role="tablist" aria-label="Tipo de operador">
              {(['contas', 'comparar', 'prontas'] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={`seg__btn${tab === t ? ' is-on' : ''}`} onClick={() => setTab(t)}>
                  {t === 'contas' ? 'Contas' : t === 'comparar' ? 'Comparar' : 'ƒ Prontas'}
                </button>
              ))}
            </div>

            {tab === 'prontas' ? (
              <div className="keyboard__builtins">
                {(['Matemática', 'Sorteio', 'Texto', 'Conversão'] as const).map((g) => (
                  <div key={g} className="keyboard__builtin-group">
                    <span className="keyboard__builtin-title">{g}</span>
                    {BUILTIN_LIST.filter((b) => b.group === g).map((b) => (
                      <button key={b.name} type="button" className="key key--fn key--builtin" aria-label={`Função pronta ${b.name}: ${b.help}`} onClick={() => pushBuiltin(b)}>
                        {b.name}( )
                      </button>
                    ))}
                  </div>
                ))}
                <p className="keyboard__hint">{builtinHelp ?? 'Toque numa função pronta. Separe os valores com a vírgula que aparece no alto.'}</p>
              </div>
            ) : tab === 'contas' ? (
              <>
                <div className="keyboard__row keyboard__row--7">
                  {MATH_OPS.map(opKey)}
                  {parens}
                </div>
                <p className="keyboard__hint">* multiplica · / divide · % dá o resto da divisão</p>
              </>
            ) : (
              <>
                <div className="keyboard__row keyboard__row--6">{COMPARE_OPS.map(opKey)}</div>
                <div className="keyboard__row keyboard__row--5">
                  {LOGIC_OPS.map(opKey)}
                  {parens}
                </div>
              </>
            )}

            <div className="keyboard__row keyboard__row--4">
              {DIGITS.map((d) =>
                d === 'BK' ? (
                  <button key={d} type="button" className="key key--alt" aria-label="Apagar a última ficha" onClick={backspace}>
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="stroke-icon">
                      <path d="M21 5H9l-6 7 6 7h12a1 1 0 001-1V6a1 1 0 00-1-1z" />
                      <path d="M17 9.5l-5 5M12 9.5l5 5" />
                    </svg>
                  </button>
                ) : (
                  <button key={d} type="button" className="key key--num" aria-label={d === '.' ? 'ponto decimal' : d} onClick={() => digit(d)}>
                    {d}
                  </button>
                ),
              )}
            </div>

            <div className="keyboard__row keyboard__row--4">
              <button type="button" className="key key--plain" aria-label="Inserir um texto (abre o teclado do celular)" onClick={() => setTextDraft('')}>
                “ ” Texto
              </button>
              <button type="button" className="key key--bool" onClick={() => push({ kind: 'bool', value: true })}>
                verdadeiro
              </button>
              <button type="button" className="key key--bool" onClick={() => push({ kind: 'bool', value: false })}>
                falso
              </button>
              <button type="button" className="key key--done" onClick={() => parsed.ok && onDone(parsed.expr)} disabled={!parsed.ok}>
                Pronto
              </button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
