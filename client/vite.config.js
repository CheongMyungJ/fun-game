import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const SERVER = process.env.GAME_SERVER || 'http://localhost:8080';

export default defineConfig({
  root: here,
  base: './',
  resolve: { alias: { '@shared': path.resolve(here, '../shared') } },
  server: {
    host: true,
    port: Number(process.env.VITE_PORT) || 5173,
    fs: { allow: [path.resolve(here, '..')] },
    // VITE_HMR=0 → 파일이 바뀌어도 열린 페이지를 다시 읽지 않는다(자동 테스트용)
    hmr: process.env.VITE_HMR === '0' ? false : undefined,
    proxy: {
      '/api': SERVER,
      '/ws': { target: SERVER.replace(/^http/, 'ws'), ws: true },
    },
  },
  build: {
    outDir: path.resolve(here, '../dist'),
    emptyOutDir: true,
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
});
