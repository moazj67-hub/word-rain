import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
const BUILD = new Date().toISOString().slice(0, 16).replace('T', ' ');

// يكتب version.json عند البناء — صفحة المشرف تفحصه لتنبيهك إذا رُفعت نسخة جديدة
const versionFile = () => ({
  name: 'version-file',
  closeBundle() {
    mkdirSync('dist', { recursive: true });
    writeFileSync('dist/version.json', JSON.stringify({ version: pkg.version, build: BUILD }));
  },
});

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __APP_BUILD__: JSON.stringify(BUILD) },
  server: { host: '127.0.0.1', port: 5173 },
  build: {
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        play: resolve(import.meta.dirname, 'play.html'),
      },
    },
  },
  plugins: [versionFile()],
});
