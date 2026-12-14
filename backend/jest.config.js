/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  globalSetup: '<rootDir>/src/__tests__/globalSetup.ts',
  setupFiles: ['<rootDir>/src/__tests__/setupEnv.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/teardown.ts'],
  testTimeout: 20000,
  clearMocks: true,
  // One database, one writer: parallel suites would fight over rows.
  maxWorkers: 1,
  collectCoverageFrom: ['src/**/*.ts', '!src/**/__tests__/**', '!src/db/migrate.ts'],
};
