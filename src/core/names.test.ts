import { describe, expect, it } from 'vitest';
import { checkVariableName, toSafeName } from './names';
import type { Variable } from './ast';

describe('checkVariableName', () => {
  it.each(['n1', 'media', 'nota_final', 'Total', 'x'])('aceita “%s”', (name) => {
    expect(checkVariableName(name)).toBeNull();
  });

  it('recusa nome vazio', () => {
    expect(checkVariableName('   ')?.code).toBe('empty');
  });

  it('recusa espaço e sugere com _', () => {
    const r = checkVariableName('nota final');
    expect(r?.code).toBe('space');
    expect(r?.suggestion).toBe('nota_final');
  });

  it('recusa acento e sugere sem acento', () => {
    expect(checkVariableName('média')).toMatchObject({ code: 'accent', suggestion: 'media' });
    expect(checkVariableName('ação')?.suggestion).toBe('acao');
  });

  it('recusa começar com número ou símbolo', () => {
    expect(checkVariableName('1nota')?.code).toBe('starts-with-digit');
    expect(checkVariableName('_x')?.code).toBe('starts-with-other');
  });

  it('recusa caracteres inválidos', () => {
    expect(checkVariableName('a-b')).toMatchObject({ code: 'invalid-char', suggestion: 'ab' });
  });

  it('recusa nome comprido demais', () => {
    expect(checkVariableName('a'.repeat(31))?.code).toBe('too-long');
  });

  it('recusa palavras reservadas e diz de qual linguagem', () => {
    const int = checkVariableName('int');
    expect(int?.code).toBe('reserved');
    expect(int?.message).toContain('C++');
    expect(int?.message).toContain('Python');
    expect(checkVariableName('se')?.message).toContain('Portugol');
    expect(checkVariableName('print')?.message).toContain('Python');
    expect(checkVariableName('cout')?.message).toContain('C++');
  });

  it('recusa nome repetido, mesmo mudando maiúsculas', () => {
    const vars: Variable[] = [{ id: 'a', name: 'n1', type: 'real' }];
    expect(checkVariableName('n1', vars)?.code).toBe('duplicate');
    expect(checkVariableName('N1', vars)?.code).toBe('duplicate');
  });

  it('permite manter o próprio nome ao renomear', () => {
    const vars: Variable[] = [{ id: 'a', name: 'n1', type: 'real' }];
    expect(checkVariableName('n1', vars, 'a')).toBeNull();
  });
});

describe('toSafeName', () => {
  it('remove acentos, espaços e símbolos', () => {
    expect(toSafeName('  Média  Final! ')).toBe('Media_Final');
  });
});
