import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { cpSync, mkdirSync } from 'node:fs';

export default defineConfig({
  build: {
    outDir: 'extension',
    emptyOutDir: true,
    lib: {
      entry: resolve(__dirname, 'src/content.ts'),
      name: 'UploadBundle',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        extend: true,
      },
    },
  },
  plugins: [
    {
      name: 'copy-extension-assets',
      closeBundle() {
        const outDir = resolve(__dirname, 'extension');
        mkdirSync(resolve(outDir, 'icons'), { recursive: true });
        cpSync(resolve(__dirname, 'manifest.json'), resolve(outDir, 'manifest.json'));
        for (const size of ['16', '48', '128']) {
          cpSync(
            resolve(__dirname, `public/icons/${size}.png`),
            resolve(outDir, `icons/${size}.png`)
          );
        }
      },
    },
  ],
});
