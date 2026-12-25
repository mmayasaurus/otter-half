import { defineConfig } from 'vitest/config';

// util.test.ts is pure. api.test.ts talks to the local Worker on 127.0.0.1:8787 (bash scripts/dev-up.sh).
export default defineConfig({
  test: { environment: 'node', include: ['test/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 30_000, maxWorkers: 1 },
});
