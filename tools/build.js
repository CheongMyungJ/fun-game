/* index.html과 css, js를 한 파일로 합칩니다.
   사용법: node tools/build.js [출력 경로] [--fragment]
   --fragment: <html>/<head>/<body> 없이 내용만 내보냅니다 (페이지 틀을 대신 씌워 주는 호스팅용). */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const fragment = args.includes('--fragment');
const outPath = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(root, 'dist', 'index.html'));

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const title = (html.match(/<title>[\s\S]*?<\/title>/) || [''])[0];
const metas = (html.match(/<meta name="claude:[^>]*>/g) || []).join('\n');
const fonts = (html.match(/<link rel="stylesheet" href="https:[^>]*>/g) || []).join('\n');
const css = (html.match(/<link rel="stylesheet" href="(?!https:)([^"]+)">/g) || [])
  .map((tag) => read(tag.match(/href="([^"]+)"/)[1]))
  .join('\n');
let body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
body = body.replace(/<script src="([^"]+)"><\/script>\s*/g, '');
const js = (html.match(/<script src="([^"]+)"><\/script>/g) || [])
  .map((tag) => read(tag.match(/src="([^"]+)"/)[1]))
  .join('\n;\n');
if (js.includes('</script')) throw new Error('스크립트 안에 </script 가 들어 있습니다');

const inner = [title, metas, fonts, '<style>\n' + css + '</style>', body.trim(), '<script>\n' + js + '</script>'].join('\n');
const out = fragment
  ? inner + '\n'
  : '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
    [title, metas, fonts, '<style>\n' + css + '</style>'].join('\n') + '\n</head>\n<body>\n' + body.trim() + '\n<script>\n' + js + '</script>\n</body>\n</html>\n';

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, out);
console.log(outPath + ' (' + (out.length / 1024).toFixed(0) + ' KB)');
