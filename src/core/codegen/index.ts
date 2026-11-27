/** Geradores de código: a árvore de blocos vira Portugol, Python ou C++. */
import type { Program } from '../ast';
import type { CodeLanguage, GeneratedCode } from './common';
import { generateCpp } from './cpp';
import { generatePortugol } from './portugol';
import { generatePython } from './python';

export { codeText, type CodeLanguage, type CodeLine, type GeneratedCode } from './common';
export { generateCpp, generatePortugol, generatePython };

export const LANGUAGE_LABEL: Record<CodeLanguage, string> = {
  portugol: 'Portugol',
  python: 'Python',
  cpp: 'C++',
};

export function generateCode(language: CodeLanguage, program: Program): GeneratedCode {
  switch (language) {
    case 'portugol':
      return generatePortugol(program);
    case 'python':
      return generatePython(program);
    case 'cpp':
      return generateCpp(program);
  }
}
