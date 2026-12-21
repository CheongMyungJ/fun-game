import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// 판 번호: 새 판이 나왔는지 클라이언트가 version.json 으로 확인한다
const VERSION = process.env.APP_VERSION || Date.now().toString(36);
const versionFile = {
  name: 'version-file', apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) }); },
};
const SERVER = process.env.GAME_SERVER || 'http://localhost:8080';

export default defineConfig(({ command }) => ({
  root: here,
  define: { __APP_VERSION__: JSON.stringify(command === 'build' ? VERSION : 'dev') },
  plugins: [versionFile],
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
}));
