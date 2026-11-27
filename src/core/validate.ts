/**
 * Validação do programa inteiro. Roda a cada edição; cada problema aponta
 * para o bloco (`blockId`) ou a variável (`varId`) que o aluno precisa corrigir.
 */
import { walkStatements, type Program, type Statement } from './ast';
import { checkVariableName } from './names';
import { TYPE_LABEL, assignMessage, canAssign, inferType, varLookup, type VarLookup } from './typecheck';

export interface Issue {
  blockId?: string;
  varId?: string;
  message: string;
}

const MISSING_VAR = 'Este bloco usa uma variável que foi apagada. Escolha outra.';

export function validateProgram(program: Program): Issue[] {
  const issues: Issue[] = [];
  for (const v of program.variables) {
    const problem = checkVariableName(v.name, program.variables, v.id);
    if (problem) issues.push({ varId: v.id, message: problem.message });
  }
  const vars = varLookup(program.variables);
  for (const stmt of walkStatements(program.body)) {
    for (const message of checkStatement(stmt, vars)) issues.push({ blockId: stmt.id, message });
  }
  return issues;
}

/** Problemas de um bloco só (sem olhar os blocos de dentro dele). */
export function checkStatement(stmt: Statement, vars: VarLookup): string[] {
  const msgs: string[] = [];
  switch (stmt.kind) {
    case 'read':
      if (!vars.has(stmt.varId)) msgs.push(MISSING_VAR);
      break;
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
      const r = inferType(stmt.value, vars);
      if (!r.ok) msgs.push(r.message);
      else if (!canAssign(target.type, r.type)) msgs.push(assignMessage(target.name, target.type, r.type));
      break;
    }
    case 'if':
    case 'while': {
      const r = inferType(stmt.cond, vars);
      const blockLabel = stmt.kind === 'if' ? 'do Se' : 'do Enquanto';
      if (!r.ok) msgs.push(r.message);
      else if (r.type !== 'logico') {
        msgs.push(`A condição ${blockLabel} precisa dar verdadeiro ou falso, mas esta dá um ${TYPE_LABEL[r.type]}.`);
      }
      break;
    }
    case 'for': {
      const control = vars.get(stmt.varId);
      if (!control) msgs.push(MISSING_VAR);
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
