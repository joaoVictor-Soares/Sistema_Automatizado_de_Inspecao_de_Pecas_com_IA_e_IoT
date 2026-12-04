// Testes unitarios dos servicos (sem renderizar telas). Usa babel-jest so para os testes e o codigo
// de servicos, sem interferir na configuracao do Expo (babel-preset-expo).
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.js'],
  transform: {
    '\\.js$': ['babel-jest', { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] }],
  },
  moduleNameMapper: { '^expo-secure-store$': '<rootDir>/__mocks__/expo-secure-store.js' },
  collectCoverageFrom: ['src/services/**/*.js'],
  coverageReporters: ['text', 'json-summary', 'lcov'],
};
