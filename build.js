#!/usr/bin/env node
// src/ 의 조각들을 하나의 HTML 파일로 묶는다.
//   node build.js                      → index.html (브라우저에서 바로 열 수 있는 단일 파일)
//   node build.js --fragment out.html  → 뼈대(<html>/<head>/<body>) 없는 조각도 함께 출력
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, 'src');
const read = f => fs.readFileSync(path.join(src, f), 'utf8');

const css = read('style.css');
const body = read('body.html');
const jsDir = path.join(src, 'js');
const js = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort()
  .map(f => `// ---- ${f} ----\n${fs.readFileSync(path.join(jsDir, f), 'utf8')}`).join('\n');

const TITLE = '심연 원정';
const FONTS = 'https://fonts.googleapis.com/css2?family=Do+Hyeon&family=IBM+Plex+Sans+KR:wght@400;600&display=swap';
const head = `<title>${TITLE}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="${FONTS}">
<style>
${css}
</style>`;
const script = `<script>
(function () {
"use strict";
${js}
})();
</script>`;

const standalone = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>:root{padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
${head}
</head>
<body>
${body}
${script}
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname, 'index.html'), standalone);
console.log(`index.html  ${(standalone.length / 1024).toFixed(1)} KB`);

const i = process.argv.indexOf('--fragment');
if (i > 0 && process.argv[i + 1]) {
  const out = path.resolve(process.argv[i + 1]);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${head}\n${body}\n${script}\n`);
  console.log(`fragment    ${out}`);
}
