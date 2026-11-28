/** Gerador de Portugol no estilo do Portugol Studio / Portugol Webstudio. */
import { allVariables, type Expr, type Program, type Statement, type Variable } from '../ast';
import { formatExpr, quoteText } from '../format';
import { varLookup, type VarLookup } from '../typecheck';
import { BUILTINS } from '../builtins';
import { Writer, usedBuiltins, type GeneratedCode } from './common';

/** `escreva("Aprovado\n")`: o "\n" entra no último texto, ou vira mais uma parte. */
function writeArgs(parts: Expr[], newline: boolean, vars: VarLookup): string {
  const texts = parts.map((p) => formatExpr(p, vars));
  if (!newline) return texts.join(', ');
  const last = parts[parts.length - 1];
  if (last?.kind === 'text') {
    texts[texts.length - 1] = `${quoteText(last.value).slice(0, -1)}\\n"`;
    return texts.join(', ');
  }
  return [...texts, '"\\n"'].join(', ');
}

export function generatePortugol(program: Program): GeneratedCode {
  const vars = varLookup(allVariables(program), program.functions ?? []);
  const out = new Writer();
  const fx = (e: Expr) => formatExpr(e, vars, undefined, undefined, true);
  const name = (id: string) => vars.get(id)?.name ?? '???';
  const callText = (fnId: string, args: Expr[]) => `${vars.fns?.get(fnId)?.name ?? '???'}(${args.map(fx).join(', ')})`;
  const target = (id: string, indices?: Expr[]) => `${name(id)}${(indices ?? []).map((i) => `[${fx(i)}]`).join('')}`;

  const statement = (s: Statement): void => {
    switch (s.kind) {
      case 'read':
        if (s.prompt) out.line(`escreva(${quoteText(s.prompt)})`, s.id);
        out.line(`leia(${target(s.varId, s.indices)})`, s.id);
        break;
      case 'write':
        out.line(`escreva(${writeArgs(s.parts, !s.sameLine, vars)})`, s.id);
        break;
      case 'assign':
        out.line(`${target(s.varId, s.indices)} = ${fx(s.value)}`, s.id);
        break;
      case 'if':
        out.line(`se (${fx(s.cond)}) {`, s.id);
        out.indented(() => s.then.forEach(statement));
        if (s.else.length > 0) {
          out.line('} senao {', s.id);
          out.indented(() => s.else.forEach(statement));
        }
        out.line('}', s.id);
        break;
      case 'while':
        out.line(`enquanto (${fx(s.cond)}) {`, s.id);
        out.indented(() => s.body.forEach(statement));
        out.line('}', s.id);
        break;
      case 'for': {
        const i = name(s.varId);
        const cmp = s.step > 0 ? '<=' : '>=';
        const inc = s.step === 1 ? `${i}++` : s.step === -1 ? `${i}--` : s.step > 0 ? `${i} += ${s.step}` : `${i} -= ${-s.step}`;
        out.line(`para (${i} = ${fx(s.from)}; ${i} ${cmp} ${fx(s.to)}; ${inc}) {`, s.id);
        out.indented(() => s.body.forEach(statement));
        out.line('}', s.id);
        break;
      }
      case 'dowhile':
        out.line('faca {', s.id);
        out.indented(() => s.body.forEach(statement));
        out.line(`} enquanto (${fx(s.cond)})`, s.id);
        break;
      case 'switch':
        out.line(`escolha (${name(s.varId)}) {`, s.id);
        out.indented(() => {
          for (const c of s.cases) {
            for (const v of c.values) out.line(`caso ${fx(v)}:`, s.id);
            out.indented(() => {
              c.body.forEach(statement);
              out.line('pare', s.id);
            });
          }
          if (s.default.length > 0) {
            out.line('caso contrario:', s.id);
            out.indented(() => s.default.forEach(statement));
          }
        });
        out.line('}', s.id);
        break;
      case 'break':
        out.line('pare', s.id);
        break;
      case 'comment':
        out.line(`// ${s.text}`, s.id);
        break;
      case 'call':
        out.line(`${callText(s.fnId, s.args)}`, s.id);
        break;
      case 'return':
        out.line(s.value ? `retorne ${fx(s.value)}` : 'retorne', s.id);
        break;
    }
  };

  const decl = (v: Variable) => `${v.type} ${v.name}${(v.dims ?? []).map((d) => `[${d}]`).join('')}`;
  const consts = program.variables.filter((v) => v.constValue);
  const locals = program.variables.filter((v) => !v.constValue);

  const libs = [...new Map([...usedBuiltins(program)].map((n) => [BUILTINS[n].lib.name, BUILTINS[n].lib])).values()];
  out.line('programa {', null, true);
  out.indented(() => {
    for (const lib of libs) out.line(`inclua biblioteca ${lib.name} --> ${lib.alias}`, null, true);
    if (libs.length > 0) out.line('');
    // Constantes ficam fora das funções: todas enxergam.
    for (const v of consts) out.line(`const ${v.type} ${v.name} = ${fx(v.constValue!)}`);
    if (consts.length > 0) out.line('');
    out.line('funcao inicio() {', null, true);
    out.indented(() => {
      for (const v of locals) out.line(decl(v));
      if (locals.length > 0 && program.body.length > 0) out.line('');
      program.body.forEach(statement);
    });
    out.line('}', null, true);
    for (const fn of program.functions ?? []) {
      out.line('');
      const params = fn.params.map((p) => `${p.type} ${p.name}${p.dims ? '[]' : ''}`).join(', ');
      out.line(`funcao ${fn.returnType ?? 'vazio'} ${fn.name}(${params}) {`);
      out.indented(() => {
        for (const v of fn.locals) out.line(decl(v));
        if (fn.locals.length > 0 && fn.body.length > 0) out.line('');
        fn.body.forEach(statement);
      });
      out.line('}');
    }
  });
  out.line('}', null, true);

  return { language: 'portugol', lines: out.lines, notes: [] };
}
