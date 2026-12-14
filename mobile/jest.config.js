// Las pruebas usan la hora de Colombia, como los teléfonos de COLBily
process.env.TZ = 'America/Bogota';
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'],
  testEnvironment: 'node',
  // ../excel.js (de la web) vive fuera de mobile/: sus ayudantes de Babel se buscan aquí
  modulePaths: ['<rootDir>/node_modules'],
};
