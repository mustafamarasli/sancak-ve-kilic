import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/', 'playwright-report/', 'test-results/'] },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', {
        globals: [
          'Date', 'performance', 'window', 'document', 'navigator', 'location',
          'localStorage', 'sessionStorage', 'indexedDB', 'requestAnimationFrame',
        ],
        checkGlobalObject: true,
      }],
      'no-restricted-properties': ['error', {
        object: 'Math',
        property: 'random',
        message: 'Simülasyon, oyun durumundaki tohumlu RNG kullanır.',
      }],
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['@babylonjs/*', 'babylonjs', 'babylonjs/*', 'node:*',
            '**/ai/**', '**/render/**', '**/input/**', '**/ui/**', '**/audio/**',
            '**/save/**', '**/game/**', '**/campaign/**', '**/net/**'],
          message: 'Simülasyon yalnız src/sim ve src/data katmanlarına bağımlıdır.',
        }],
      }],
    },
  },
];
