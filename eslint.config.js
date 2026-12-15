import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Leading underscore marks intentionally unused values (e.g. omitting keys by destructuring).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  {
    // Headless simulation core: no UI, rendering, DOM or non-deterministic APIs.
    // See docs/03-architektur.md#projektregeln
    files: ['src/core/**/*.ts'],
    languageOptions: {
      globals: {},
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-dom',
                'react/*',
                'react-dom/*',
                'three',
                'three/*',
                '@react-three/*',
                'zustand',
                'zustand/*',
                'dexie',
                '**/ui/**',
                '**/render/**',
                '**/state/**',
                '**/persistence/**',
                '**/worker/**',
              ],
              message: 'src/core muss headless bleiben (docs/03-architektur.md#projektregeln).',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Den seeded PRNG aus src/core/rng.ts verwenden.',
        },
        {
          object: 'Date',
          property: 'now',
          message: 'Zeit wird dem Core als Parameter übergeben.',
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'navigator',
        'localStorage',
        'indexedDB',
        'performance',
      ],
    },
  },
  {
    // Tests may assert that fixture data exists.
    files: ['**/*.test.ts', 'src/core/testing/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  prettier,
);
