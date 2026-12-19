// Pruebas contra una base COLBily local (Supabase Auth + PostgREST). No corren en GitHub:
//   npx jest -c jest.integracion.config.js
// Sin el preset de Expo (que simula fetch): aquí las llamadas van de verdad a la base local.
process.env.TZ = 'America/Bogota';
module.exports = {
  testEnvironment: 'node',
  transform: { '\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testMatch: ['<rootDir>/tests/integracion/**/*.integracion.ts'],
  testTimeout: 60000,
};
