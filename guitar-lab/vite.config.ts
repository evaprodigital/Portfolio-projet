import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

/** Embarque le moteur booléen WebAssembly en base64 : aucun fichier à charger au moment de l'export. */
const manifoldWasm = {
  name: 'manifold-wasm',
  resolveId: (id: string) => (id === 'virtual:manifold-wasm' ? '\0manifold-wasm' : undefined),
  load: (id: string) => (id === '\0manifold-wasm' ? `export default ${JSON.stringify(readFileSync('node_modules/manifold-3d/manifold.wasm').toString('base64'))}` : undefined),
};

// `npm run build -- --mode single` produit un unique index.html autonome.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), manifoldWasm, ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { outDir: ({ single: 'dist-single', test: 'dist-test' } as Record<string, string>)[mode] ?? 'dist', chunkSizeWarningLimit: 2000 },
}));
