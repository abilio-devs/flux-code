/**
 * Validação do programa inteiro. Roda a cada edição; cada problema aponta
 * para o bloco (`blockId`) ou a variável (`varId`) que o aluno precisa corrigir.
 */
import { allVariables, childLists, exprVarIds, isLoop, scopeVariables, walkStatements, type Expr, type FunctionDef, type Program, type Statement, type Variable } from './ast';
import { checkVariableName } from './names';
import { TYPE_LABEL, argIssue, assignMessage, canAssign, inferType, varLookup, type VarLookup } from './typecheck';

export interface Issue {
  blockId?: string;
  varId?: string;
  /** Problema da função (nome, parâmetros, falta de Retorne). */
  fnId?: string;
  message: string;
}

const MISSING_VAR = 'Este bloco usa uma variável que foi apagada. Escolha outra.';

export function validateProgram(program: Program): Issue[] {
  const issues: Issue[] = [];
  const functions = program.functions ?? [];
  for (const v of program.variables) {
    const problem = checkVariableName(v.name, program.variables, v.id);
    if (problem) issues.push({ varId: v.id, message: problem.message });
  }
  const vars = varLookup(program.variables, functions);
  for (const v of program.variables) {
    if (!v.dims) continue;
    const bad = v.dims.some((d) => !Number.isInteger(d) || d < 1) || v.dims.length > 2;
    if (bad) issues.push({ varId: v.id, message: `O tamanho de “${v.name}” precisa ser um número inteiro maior que zero.` });
    if (v.constValue) issues.push({ varId: v.id, message: `“${v.name}” não pode ser constante e vetor ao mesmo tempo.` });
  }
  for (const v of program.variables) {
    if (!v.constValue || v.dims) continue;
    const r = inferType(v.constValue, vars);
    if (exprVarIds(v.constValue).length > 0) issues.push({ varId: v.id, message: `O valor da constante “${v.name}” não pode usar variáveis: use só números, textos ou verdadeiro/falso.` });
    else if (!r.ok) issues.push({ varId: v.id, message: r.message });
    else if (!canAssign(v.type, r.type)) issues.push({ varId: v.id, message: assignMessage(v.name, v.type, r.type) });
  }
  for (const stmt of walkStatements(program.body)) {
    for (const message of checkStatement(stmt, vars, null)) issues.push({ blockId: stmt.id, message });
  }
  checkBreaks(program.body, 'none', issues);
  for (const fn of functions) checkFunction(program, fn, issues);
  return issues;
}

/** Nome, parâmetros, variáveis e blocos de uma função. */
function checkFunction(program: Program, fn: FunctionDef, issues: Issue[]): void {
  const functions = program.functions ?? [];
  // O nome da função não pode repetir outra função nem nenhuma variável (no Python, uma esconderia a outra).
  const others: Variable[] = [
    ...functions.filter((f) => f.id !== fn.id).map((f) => ({ id: f.id, name: f.name, type: 'inteiro' as const })),
    ...allVariables(program),
  ];
  const nameIssue = checkVariableName(fn.name, others, fn.id);
  if (nameIssue) issues.push({ fnId: fn.id, message: `Função: ${nameIssue.message}` });
  const own = [...fn.params, ...fn.locals];
  const consts = program.variables.filter((v) => v.constValue);
  for (const v of own) {
    const problem = checkVariableName(v.name, [...own, ...consts], v.id);
    if (problem) issues.push({ ...(fn.params.includes(v) ? { fnId: fn.id } : { varId: v.id }), message: problem.message });
  }
  for (const p of fn.params) {
    if (p.dims && p.dims.length > 1) issues.push({ fnId: fn.id, message: `O parâmetro “${p.name}” é uma matriz: por enquanto, parâmetro só pode ser vetor.` });
  }
  const vars = varLookup(scopeVariables(program, fn.id), functions);
  for (const stmt of walkStatements(fn.body)) {
    for (const message of checkStatement(stmt, vars, fn)) issues.push({ blockId: stmt.id, message });
  }
  checkBreaks(fn.body, 'none', issues);
  if (fn.returnType && ![...walkStatements(fn.body)].some((s) => s.kind === 'return')) {
    issues.push({ fnId: fn.id, message: `A função ${fn.name} devolve ${TYPE_LABEL[fn.returnType]}: coloque um bloco Retorne nela.` });
  }
}

/**
 * O Pare só vale dentro de uma repetição. Dentro de um caso do Escolha (sem uma
 * repetição no meio) ele é recusado: no C++ ele sairia só do escolha.
 */
function checkBreaks(list: Statement[], inside: 'none' | 'loop' | 'switch', issues: Issue[]): void {
  for (const s of list) {
    if (s.kind === 'break') {
      if (inside === 'none') issues.push({ blockId: s.id, message: 'O Pare só funciona dentro de uma repetição (Enquanto, Para ou Faça-enquanto).' });
      else if (inside === 'switch') {
        issues.push({ blockId: s.id, message: 'Dentro do Escolha cada caso já termina sozinho. Este Pare não é necessário: apague ele.' });
      }
    }
    const next = isLoop(s) ? 'loop' : s.kind === 'switch' ? 'switch' : inside;
    for (const l of childLists(s)) checkBreaks(l, next, issues);
  }
}

/** Problemas de um bloco só (sem olhar os blocos de dentro dele). */
export function checkStatement(stmt: Statement, vars: VarLookup, fn: FunctionDef | null = null): string[] {
  const msgs: string[] = [];
  switch (stmt.kind) {
    case 'read':
      if (!vars.has(stmt.varId)) msgs.push(MISSING_VAR);
      else if (vars.get(stmt.varId)!.constValue) msgs.push(constMessage(vars.get(stmt.varId)!.name));
      else msgs.push(...targetIssues(vars.get(stmt.varId)!, stmt.indices, vars));
      break;
    case 'break':
    case 'comment':
      break;
    case 'call': {
      const target = vars.fns?.get(stmt.fnId);
      if (!target) {
        msgs.push('Este bloco chama uma função que foi apagada. Escolha outra.');
        break;
      }
      if (stmt.args.length !== target.params.length) msgs.push(`A função ${target.name} precisa de ${target.params.length} ${target.params.length === 1 ? 'valor' : 'valores'}.`);
      stmt.args.forEach((a, i) => {
        const issue = argIssue(target, i, a, vars);
        if (issue) msgs.push(issue);
      });
      break;
    }
    case 'return': {
      if (!fn) {
        msgs.push('O Retorne só funciona dentro de uma função.');
        break;
      }
      if (!fn.returnType) {
        if (stmt.value) msgs.push(`A função ${fn.name} é “vazio”: o Retorne dela não leva valor.`);
        break;
      }
      if (!stmt.value) {
        msgs.push(`A função ${fn.name} precisa devolver ${TYPE_LABEL[fn.returnType]}: escolha o valor do Retorne.`);
        break;
      }
      const r = inferType(stmt.value, vars);
      if (!r.ok) msgs.push(r.message);
      else if (!canAssign(fn.returnType, r.type)) msgs.push(`A função ${fn.name} devolve ${TYPE_LABEL[fn.returnType]}, mas este Retorne dá ${TYPE_LABEL[r.type]}.`);
      break;
    }
    case 'switch': {
      const v = vars.get(stmt.varId);
      if (!v) {
        msgs.push(MISSING_VAR);
        break;
      }
      if (v.dims) {
        msgs.push(`O Escolha não funciona com vetor. Use uma variável simples.`);
        break;
      }
      if (v.type !== 'inteiro' && v.type !== 'caracter') {
        msgs.push(`O Escolha funciona com variável inteiro ou caracter, mas “${v.name}” é ${v.type}.`);
        break;
      }
      if (stmt.cases.length === 0) msgs.push('O Escolha precisa de pelo menos um caso.');
      const seen = new Set<string>();
      for (const [i, c] of stmt.cases.entries()) {
        if (c.values.length === 0) msgs.push(`O caso ${i + 1} do Escolha está sem valor.`);
        for (const val of c.values) {
          const okKind = v.type === 'inteiro' ? val.kind === 'int' : val.kind === 'char';
          if (!okKind) {
            msgs.push(v.type === 'inteiro' ? 'Os casos do Escolha precisam ser números inteiros.' : 'Os casos do Escolha precisam ser um caractere só (ex.: S).');
            continue;
          }
          const key = String(val.kind === 'int' || val.kind === 'char' ? val.value : '');
          if (seen.has(key)) msgs.push(`O valor ${val.kind === 'char' ? `'${key}'` : key} aparece em mais de um caso.`);
          seen.add(key);
        }
      }
      break;
    }
    case 'write':
      if (stmt.parts.length === 0) msgs.push('O Escreva está vazio: escolha o que mostrar na tela.');
      for (const part of stmt.parts) {
        const r = inferType(part, vars);
        if (!r.ok) msgs.push(r.message);
      }
      break;
    case 'assign': {
      const target = vars.get(stmt.varId);
      if (!target) {
        msgs.push(MISSING_VAR);
        break;
      }
      if (target.constValue) {
        msgs.push(constMessage(target.name));
        break;
      }
      const tIssues = targetIssues(target, stmt.indices, vars);
      if (tIssues.length > 0) {
        msgs.push(...tIssues);
        break;
      }
      const r = inferType(stmt.value, vars);
      if (!r.ok) msgs.push(r.message);
      else if (!canAssign(target.type, r.type)) msgs.push(assignMessage(target.name, target.type, r.type));
      break;
    }
    case 'if':
    case 'while':
    case 'dowhile': {
      const r = inferType(stmt.cond, vars);
      const blockLabel = stmt.kind === 'if' ? 'do Se' : stmt.kind === 'while' ? 'do Enquanto' : 'do Faça-enquanto';
      if (!r.ok) msgs.push(r.message);
      else if (r.type !== 'logico') {
        msgs.push(`A condição ${blockLabel} precisa dar verdadeiro ou falso, mas esta dá um ${TYPE_LABEL[r.type]}.`);
      }
      break;
    }
    case 'for': {
      const control = vars.get(stmt.varId);
      if (!control) msgs.push(MISSING_VAR);
      else if (control.constValue) msgs.push(constMessage(control.name));
      else if (control.dims) msgs.push(`A variável que conta no Para precisa ser simples, e “${control.name}” é um vetor.`);
      else if (control.type !== 'inteiro') {
        msgs.push(`A variável que conta no Para precisa ser inteiro, mas “${control.name}” é ${control.type}.`);
      }
      for (const [label, expr] of [['início', stmt.from], ['fim', stmt.to]] as const) {
        const r = inferType(expr, vars);
        if (!r.ok) msgs.push(r.message);
        else if (r.type !== 'inteiro') msgs.push(`O ${label} do Para precisa ser um número inteiro.`);
      }
      if (!Number.isInteger(stmt.step) || stmt.step === 0) {
        msgs.push('O passo do Para precisa ser um número inteiro diferente de zero.');
      }
      break;
    }
  }
  return msgs;
}

function constMessage(name: string): string {
  return `“${name}” é uma constante: o valor dela não pode mudar. Use outra variável.`;
}

/** Leia ou atribuição: vetor precisa de posição; variável simples não pode ter. */
function targetIssues(v: Variable, indices: Expr[] | undefined, vars: VarLookup): string[] {
  if (!v.dims) return indices && indices.length > 0 ? [`“${v.name}” não é um vetor: não use posição.`] : [];
  if (!indices || indices.length !== v.dims.length) {
    return [v.dims.length === 1 ? `Escolha em qual posição de “${v.name}” guardar (ex.: ${v.name}[0]).` : `Escolha a linha e a coluna de “${v.name}” (ex.: ${v.name}[0][0]).`];
  }
  const out: string[] = [];
  for (const i of indices) {
    const r = inferType(i, vars);
    if (!r.ok) out.push(r.message);
    else if (r.type !== 'inteiro') out.push('A posição dentro dos colchetes [ ] precisa ser um número inteiro.');
  }
  return out;
}
