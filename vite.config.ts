import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

function copyStandaloneTemplatesPlugin() {
  return {
    name: 'copy-standalone-email-templates',
    closeBundle() {
      const rootDir = resolve(import.meta.dirname);
      const srcTemplates = resolve(rootDir, 'templates');
      const outTemplates = resolve(rootDir, 'dist/templates');
      if (existsSync(srcTemplates)) {
        mkdirSync(outTemplates, { recursive: true });
        cpSync(srcTemplates, outTemplates, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyStandaloneTemplatesPlugin()],
  build: {
    target: 'es2024',
    sourcemap: false,
  },
});
