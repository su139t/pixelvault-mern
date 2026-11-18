export default [{ ignores: ['dist/**'] }, {
  files: ['**/*.js', '**/*.jsx'],
  languageOptions: {
    ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } },
    globals: { window: 'readonly', document: 'readonly', localStorage: 'readonly', MutationObserver: 'readonly', XMLHttpRequest: 'readonly', FormData: 'readonly', URLSearchParams: 'readonly', console: 'readonly' },
  },
  rules: { 'no-undef': 'error', 'no-unused-vars': 'off' },
}];
