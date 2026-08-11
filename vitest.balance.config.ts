import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/performance/BalanceMatrixArtifact.report.ts'],
    reporters: ['verbose'],
    testTimeout: 60_000,
  },
});
