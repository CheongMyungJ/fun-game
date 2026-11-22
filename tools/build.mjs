// 한 파일로 묶기: 내려받아 바로 열 수 있는 dist/index.html 과, 조각 형태의 dist/artifact.html 을 만든다.
// 외부 도구 없이, src 의 모듈들을 각각 함수로 감싸 순서대로 이어 붙인다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const MODULES = ['engine.js', 'levels.js', 'generator.js', 'render.js', 'audio.js', 'main.js']; // 의존 순서

function wrap(name) {
  let src = readFileSync(root('src/' + name), 'utf8');
  const exported = [];
  src = src.replace(/^import\s*\{([^}]+)\}\s*from\s*'\.\/([^']+)';[ \t]*$/gm, (_, names, from) => `const {${names}} = __modules['${from}'];`);
  if (/^import\s/m.test(src)) throw new Error(`${name}: 처리하지 못한 import 문이 있습니다`);
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, id) => { exported.push(id); return `${kind} ${id}`; });
  if (/^export\s/m.test(src)) throw new Error(`${name}: 처리하지 못한 export 문이 있습니다`);
  return `__modules['${name}'] = (function () {\n${src}\nreturn { ${exported.join(', ')} };\n})();`;
}

const page = readFileSync(root('index.html'), 'utf8');
const between = (tag) => {
  const m = page.match(new RegExp(`<!-- ${tag} -->\\n([\\s\\S]*?)<!-- /${tag} -->`));
  if (!m) throw new Error(`index.html 에 ${tag} 표시가 없습니다`);
  return m[1];
};
const head = between('app:head');
const body = between('app:body');
const css = readFileSync(root('src/style.css'), 'utf8');
const js = `(function () {\n'use strict';\nconst __modules = {};\n${MODULES.map(wrap).join('\n')}\n})();`;
if (js.includes('</script')) throw new Error('스크립트 안에 </script 가 있습니다');

const inner = `${head}<style>\n${css}</style>\n${body}<script>\n${js}\n</script>\n`;
mkdirSync(root('dist'), { recursive: true });
writeFileSync(root('dist/artifact.html'), inner);
writeFileSync(root('dist/index.html'), `<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body>\n${inner}</body>\n</html>\n`);
console.log(`dist/index.html, dist/artifact.html (${(inner.length / 1024).toFixed(0)} KB)`);
