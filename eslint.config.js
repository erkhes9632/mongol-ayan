// ESLint (flat config): src — хөтөч, tests — Playwright (хөтөч + Node), tools ба тохиргоо — Node.
import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default defineConfig([
  globalIgnores(['dist/', 'public/', 'assets-src/', 'test-results/', 'playwright-report/', '.wrangler/', '.playwright-mcp/']),
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['src/**/*.js', 'worker/**/*.js'], languageOptions: { globals: { ...globals.browser, scheduler: 'readonly' } } },
  {
    files: ['src/sw.js'],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
        __VERSION__: 'readonly',
        __MEDIA_VERSION__: 'readonly',
        __SHELL_FILES__: 'readonly',
        __ASSET_FILES__: 'readonly',
      },
    },
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: { 'no-empty-pattern': 'off', 'no-console': ['error', { allow: ['log', 'warn', 'error'] }] },
  },
  { files: ['tools/**/*.mjs', '*.config.js'], languageOptions: { globals: globals.node }, rules: { 'no-console': 'off' } },
  prettier,
]);
