import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['pruebas/reglas/*.prueba.ts'], fileParallelism: false, testTimeout: 20000 } });
