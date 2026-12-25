import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

// Unit tests live next to the code as *.test.ts(x). Default environment is node;
// a test that needs a DOM starts with the comment:  // @vitest-environment happy-dom
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'worker'],
    passWithNoTests: true,
  },
});
