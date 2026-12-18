const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  {
    ignores: ['dist-export/**', 'node_modules/**', '.expo/**', 'android/**', 'ios/**'],
  },
  ...expoConfig,
  {
    settings: {
      react: {
        version: '19.3.0',
      },
    },
    rules: {
      // TypeScript strict mode already checks imports and namespaces; avoids eslint-plugin-import v2 resolver crash on ESLint 10
      'import/namespace': 'off',
      'import/no-unresolved': 'off',
      'import/no-duplicates': 'off',
      'import/no-named-as-default': 'off',
      'import/no-named-as-default-member': 'off',
    },
  },
  {
    files: ['scripts/**/*.js', '*.config.js', 'jest.config.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['__tests__/**/*', 'jest.setup.ts'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
]);
