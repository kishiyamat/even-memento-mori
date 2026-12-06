import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'esnext', license: { fileName: 'THIRD_PARTY_LICENSES.md' } },
});
