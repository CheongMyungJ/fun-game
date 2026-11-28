#!/usr/bin/env node
/* CSS와 JS를 한 파일로 합친 단일 HTML 조각을 만든다 (claude.ai 아티팩트 게시용).
 *   node tools/build.js  →  dist/roulette-defense.html
 * 저장소의 index.html은 빌드 없이 그대로 열어도 동작한다. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const css = read('css/style.css');
const js = ['data', 'nav', 'sim', 'run', 'art', 'render', 'audio', 'ui'].map((f) => read('js/' + f + '.js')).join('\n');
if (/<\/script/i.test(js)) throw new Error('JS 안에 </script 문자열이 있습니다.');

const html = `<title>룰렛 디펜스</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">
<style>
${css}
</style>
<div id="app"></div>
<script>
${js}
</script>
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'roulette-defense.html'), html);
console.log('dist/roulette-defense.html', (html.length / 1024).toFixed(1) + 'KB');
