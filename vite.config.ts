import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Tauri sets TAURI_DEV_HOST when a phone or emulator loads the dev server over the network.
const host = process.env.TAURI_DEV_HOST;

// `vite build --mode single` makes the whole app one self-contained HTML file (dist-single/), which
// runs straight from disk in a browser: scripts, styles, fonts and the PDF reader are all inside it.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    plugins: single ? [react(), viteSingleFile({ removeViteModuleLoader: true })] : [react()],
    define: { __APP_VERSION__: JSON.stringify(version), __SINGLE_FILE__: JSON.stringify(single) },
    clearScreen: false,
    server: {
      port: 5173,
      strictPort: true,
      host: host || false,
      hmr: host ? { protocol: 'ws', host, port: 5183 } : undefined,
      watch: { ignored: ['**/src-tauri/**'] },
    },
    build: { target: ['es2021', 'chrome100', 'safari15'], ...(single ? { outDir: 'dist-single' } : {}) },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
