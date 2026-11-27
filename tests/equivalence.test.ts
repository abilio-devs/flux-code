/**
 * Testes de equivalência (CLAUDE.md §6): gera Python e C++ dos programas de
 * teste, roda com o Python e o g++ de verdade e compara a saída com a do
 * interpretador do app. Rodar com `npm run test:equiv`.
 *
 * Se o Python ou o g++ não estiverem instalados, os testes daquela linguagem são pulados.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { codeText, generateCpp, generatePython } from '../src/core/codegen';
import { runProgram } from '../src/core/interpreter';
import { validateProgram } from '../src/core/validate';
import { CASES } from './programs';

const has = (cmd: string, args: string[]) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  return r.status === 0;
};
const PYTHON = ['python', 'python3'].find((c) => has(c, ['--version']));
const GPP = has('g++', ['--version']);

const dir = mkdtempSync(join(tmpdir(), 'logica-equiv-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/**
 * Saída do interpretador como ela sai num terminal com a entrada redirecionada:
 * sem o que o aluno digitou e sem a quebra de linha do Enter.
 */
function appOutput(c: (typeof CASES)[number]): string {
  const { exec } = runProgram(c.program, c.inputs);
  expect(exec.error).toBeNull();
  expect(exec.status).toBe('done');
  let s = '';
  exec.console.forEach((line, i) => {
    s += line
      .filter((seg) => seg.kind === 'out')
      .map((seg) => seg.text)
      .join('');
    const endsWithInput = line[line.length - 1]?.kind === 'in';
    if (i < exec.console.length - 1 && !endsWithInput) s += '\n';
  });
  return s;
}

const stdin = (inputs: string[]) => inputs.map((x) => `${x}\n`).join('');
const unixLines = (s: string) => s.replace(/\r\n/g, '\n');

/** O cout mostra reais com 6 algarismos (7.0 → 7, 3.3333333333333335 → 3.33333). */
const sameNumbers = (s: string) => s.replace(/-?\d+(\.\d+)?(e[+-]?\d+)?/gi, (n) => String(Number(Number(n).toPrecision(6))));

const safeName = (name: string) => name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '_');

describe('os programas de teste são válidos', () => {
  it.each(CASES)('$name', (c) => {
    expect(validateProgram(c.program)).toEqual([]);
  });
});

describe.skipIf(!PYTHON)('Python gerado dá a mesma saída do app', () => {
  it.each(CASES)('$name', (c) => {
    const file = join(dir, `${safeName(c.name)}.py`);
    writeFileSync(file, codeText(generatePython(c.program)), 'utf8');
    const r = spawnSync(PYTHON!, [file], {
      input: stdin(c.inputs),
      encoding: 'utf8',
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    expect(r.stderr).toBe('');
    expect(unixLines(r.stdout)).toBe(appOutput(c));
  });
});

describe.skipIf(!GPP)('C++ gerado compila e dá a mesma saída do app', () => {
  it.each(CASES)('$name', (c) => {
    const base = join(dir, safeName(c.name));
    writeFileSync(`${base}.cpp`, codeText(generateCpp(c.program)), 'utf8');
    const build = spawnSync('g++', ['-std=c++11', '-Wall', '-o', `${base}.exe`, `${base}.cpp`], { encoding: 'utf8' });
    expect(build.stderr).toBe('');
    expect(build.status).toBe(0);
    const r = spawnSync(`${base}.exe`, [], { input: stdin(c.inputs), encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(sameNumbers(unixLines(r.stdout))).toBe(sameNumbers(appOutput(c)));
  });
});
