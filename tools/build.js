// Builds index.html (standalone page) from src/game.html (artifact fragment).
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const frag=fs.readFileSync(path.join(root,'src/game.html'),'utf8');
const html=`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="심연의 빛">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon.svg">
</head>
<body>
${frag}
</body>
</html>
`;
fs.writeFileSync(path.join(root,'index.html'),html);
console.log('built index.html',html.length,'bytes');
