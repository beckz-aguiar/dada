import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { parse } from 'yaml';

/** Transforma cada trilha .yaml em módulo JS durante o build. */
const yaml = () => ({
  name: 'dada-yaml',
  transform(code, id) {
    if (!id.endsWith('.yaml')) return null;
    return { code: `export default ${JSON.stringify(parse(code))}`, map: null, moduleType: 'js' };
  },
});

export default defineConfig({
  base: './',
  plugins: [yaml(), react()],
  build: { target: 'esnext', chunkSizeWarningLimit: 1500 },
  server: { port: 5199, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});
