/**
 * Avisos (não bloqueiam a execução): coisas que provavelmente vão dar erro na
 * hora de executar. Hoje: variável usada antes de ter qualquer valor.
 *
 * A análise é de propósito conservadora: só avisa quando NENHUM bloco anterior
 * (na ordem do fluxograma, de cima para baixo) dá valor à variável. Assim um
 * aviso quase nunca é falso. Ela não pega "só recebe valor dentro de um Se".
 */
import { exprVarIds, forEachExpr, scopeVariables, MAIN, type Expr, type Program, type Statement, type Variable } from './ast';

export interface Warning {
  blockId: string;
  message: string;
}

export function programWarnings(program: Program): Warning[] {
  const out: Warning[] = [];
  const bodies: { owner: string; body: Statement[] }[] = [{ owner: MAIN, body: program.body }, ...(program.functions ?? []).map((f) => ({ owner: f.id, body: f.body }))];
  for (const { owner, body } of bodies) {
    const fn = (program.functions ?? []).find((f) => f.id === owner);
    const vars = new Map<string, Variable>(scopeVariables(program, owner).map((v) => [v.id, v]));
    // Já têm valor desde o começo: parâmetros e constantes.
    const given = new Set<string>([...(fn?.params ?? []).map((p) => p.id), ...program.variables.filter((v) => v.constValue).map((v) => v.id)]);
    walk(body, vars, given, out);
  }
  return out;
}

function walk(list: Statement[], vars: Map<string, Variable>, given: Set<string>, out: Warning[]): void {
  const reads = (blockId: string, exprs: (Expr | null | undefined)[]) => {
    for (const e of exprs) {
      if (!e) continue;
      // Um vetor passado inteiro para uma função pode ser preenchido por ela (vai por referência).
      forEachExpr(e, (x) => {
        if (x.kind !== 'call') return;
        for (const a of x.args) if (a.kind === 'var' && vars.get(a.varId)?.dims) given.add(a.varId);
      });
      for (const id of exprVarIds(e)) {
        const v = vars.get(id);
        if (!v || given.has(id)) continue;
        out.push({
          blockId,
          message: v.dims
            ? `“${v.name}” ainda não tem nenhum valor guardado neste ponto. Antes, guarde valores nele (com um Leia ou uma atribuição).`
            : `“${v.name}” ainda não tem valor neste ponto. Antes, guarde um valor nela (com um Leia ou uma atribuição).`,
        });
        given.add(id); // um aviso por variável basta
        return;
      }
    }
  };

  for (const s of list) {
    switch (s.kind) {
      case 'read':
        reads(s.id, s.indices ?? []);
        given.add(s.varId);
        break;
      case 'assign':
        reads(s.id, [...(s.indices ?? []), s.value]);
        given.add(s.varId);
        break;
      case 'write':
        reads(s.id, s.parts);
        break;
      case 'if':
        reads(s.id, [s.cond]);
        walk(s.then, vars, given, out);
        walk(s.else, vars, given, out);
        break;
      case 'while':
        reads(s.id, [s.cond]);
        walk(s.body, vars, given, out);
        break;
      case 'dowhile':
        walk(s.body, vars, given, out);
        reads(s.id, [s.cond]);
        break;
      case 'for':
        reads(s.id, [s.from, s.to]);
        given.add(s.varId); // o contador recebe valor antes da primeira volta
        walk(s.body, vars, given, out);
        break;
      case 'switch':
        reads(s.id, [{ kind: 'var', varId: s.varId }]);
        for (const c of s.cases) walk(c.body, vars, given, out);
        walk(s.default, vars, given, out);
        break;
      case 'call':
        for (const a of s.args) if (a.kind === 'var' && vars.get(a.varId)?.dims) given.add(a.varId);
        reads(s.id, s.args);
        break;
      case 'return':
        reads(s.id, [s.value]);
        break;
      case 'break':
      case 'comment':
        break;
    }
  }
}
