module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'],
  testEnvironment: 'node',
  // ../excel.js (de la web) vive fuera de mobile/: sus ayudantes de Babel se buscan aquí
  modulePaths: ['<rootDir>/node_modules'],
};
