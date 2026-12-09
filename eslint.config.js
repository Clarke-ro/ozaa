const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'eslint.config.js',
      'dist/*',
      'src/lib/api/schema.ts',
      'src/theme/tokens.ts',
      'src/mocks/media.ts',
      'server/*',
      'design/*',
      'api/*',
    ],
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'import/no-cycle': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['TextInput'],
              message:
                'Use TextField from @/ui/TextField, so the field gets the focus ring (tokens.focus).',
            },
          ],
          patterns: [
            {
              group: ['@/features/*/*'],
              message: 'Import from the feature index instead: @/features/<name>',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/TakeOrder|ScanChop/i]',
          message: 'The product is called Cravins.',
        },
      ],
    },
  },
  {
    files: ['src/app/owner/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^@/features/(?!owner(?:/|$))[^/]+/.+',
              message: 'Import sibling features through their root index.',
            },
          ],
        },
      ],
    },
  },
]);
