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
// 첫 화면에 꼭 있어야 하는 자료는 스크립트를 읽는 동안 함께 받는다(main.js 의 loadToon, loadWear, loadWearTex)
const early = {
  name: 'early', apply: 'build', enforce: 'post',
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => Object.keys(bundle || {}).filter((f) => /\/(toon|wear)-[^/]*\.bin$|\/wear[NT]-[^/]*\.avif$/.test(f)).map((f) => ({ tag: 'link', injectTo: 'head', attrs: { rel: 'preload', href: './' + f, crossorigin: '', ...(f.endsWith('.avif') ? { as: 'image', type: 'image/avif' } : { as: 'fetch' }) } })) },
};
const SERVER = process.env.GAME_SERVER || 'http://localhost:8080';

export default defineConfig(({ command }) => ({
  root: here,
  define: { __APP_VERSION__: JSON.stringify(command === 'build' ? VERSION : 'dev') },
  plugins: [versionFile, early],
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
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three/build') ? 'three' : undefined) } },      // 판이 바뀌어도 그대로인 엔진은 따로 두어 다시 받지 않게 한다
  },
}));
