import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { serviceWorkerPlugin } from './vite-plugin-sw.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig({
  // Relative Pfade: Die App läuft unter jedem GitHub-Pages-Unterpfad (z. B. /ReDo/).
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  plugins: [serviceWorkerPlugin()],
});
