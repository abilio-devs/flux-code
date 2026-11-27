import { defineConfig } from 'vitest/config';

/** Testes de equivalência: rodam o Python e o g++ de verdade (mais lentos). */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
