import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  // Rutas relativas: funciona en github.io/tudons/ y dentro de la app de iPhone.
  base: process.env.BASE_PATH ?? './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200, rollupOptions: { output: { assetFileNames: (a) => (a.names[0]?.endsWith('.mjs') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]') } } },
  test: { include: ['pruebas/**/*.test.ts'] },
});
