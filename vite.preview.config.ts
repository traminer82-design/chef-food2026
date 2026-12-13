import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: { __PREVIEW__: true },
  resolve: { alias: [{ find: /^\.\/importer$/, replacement: fileURLToPath(new URL('./src/importer.stub.ts', import.meta.url)) }] },
  build: { outDir: 'dist-preview' }
});
