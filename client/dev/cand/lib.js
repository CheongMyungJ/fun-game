const cm={hips:[0,0.1,-0.045],spine:[0.0,-0.14,0.07],head:[0.02,0.1,-0.03],armR:[0.08,0,-0.13],foreR:[-0.2,0,0],handR:[0.82,0,0],armL:[0.02,0,0.11],foreL:[-0.3,0,0],legL:[-0.07,0.12,0.06],shinL:[0.08,0,0],legR:[0.02,-0.16,0.03],shinR:[0.02,0,0]};
const code=(sex,skin=0)=>`${sex}31${skin.toString(36)}0000000000`, bare='1.x.x.....';
const TR={
 tiger:{cls:'swordsman',sex:0,art:{face:'B',trait:'tiger',hair:{bang:'down',back:'wolf',streak:'#e88a34'},paint:{extra2:['tiger'],slit:1},spec:{eye:'#e0a020',hairStyle:'short'}}},
 fox:{cls:'mage',sex:1,art:{face:'A',trait:'fox',hair:{bang:'see',back:'long',tip:'#ff9ab8'},paint:{extra2:['fox'],slit:1},spec:{hair:'#efe9f2',hair2:'#ffffff',hairHi:'#ffffff',eye:'#d8456a',hairStyle:'long',skin:'#ffece2'}}},
 dok:{cls:'assassin',sex:0,art:{face:'C',trait:'dokkaebi',hair:{bang:'comma',back:'short',streak:'#3fb0ff'},paint:{extra2:['flame'],eye2:'#2fb4ff'},spec:{eye:'#c94a3a',hair:'#23222b',hair2:'#3a3a4c',hairStyle:'short'}}},
 dragon:{cls:'archer',sex:1,art:{face:'B',trait:'dragon',hair:{bang:'curtain',back:'long',wave:0.012,tip:'#8ff0d0'},paint:{extra2:['scale'],slit:1},spec:{hair:'#1c6f70',hair2:'#5ccfb8',eye:'#e6b422',hairStyle:'long'}}},
 ronin:{cls:'swordsman',sex:0,skin:6,art:{face:'C',hair:{bang:'comma',back:'pony'},paint:{extra2:['slash'],beard:'stub',beardCol:'#2a2024'},spec:{eye:'#7a4a2a',hair:'#2a2024',hair2:'#5a4038',hairStyle:'pony'}}},
 blossom:{cls:'mage',sex:1,art:{face:'A',hair:{bang:'see',back:'bob',lock:0.95,tip:'#ff86ae'},paint:{extra2:['blossom']},spec:{hair:'#4a2838',hair2:'#e08aa4',eye:'#e8709c',hairStyle:'bob',skin:'#ffe9da'}}},
 silver:{cls:'mage',sex:0,art:{face:'B',hair:{bang:'up',back:'short'},paint:{beard:'mus',beardCol:'#b9c0ce'},spec:{eye:'#3f7fd6',hair:'#a9b2c2',hair2:'#e6ebf4',hairHi:'#ffffff',hairStyle:'short'}}},
 twin:{cls:'assassin',sex:1,skin:7,art:{face:'C',hair:{bang:'blunt',back:'twin',lock:0.9},paint:{},spec:{hair:'#c4562a',hair2:'#ef9044',eye:'#35b7a6',hairStyle:'twin',lash:'#3a1c14'}}},
 streak:{cls:'swordsman',sex:0,art:{face:'A',hair:{bang:'down',back:'wolf',streak:'#f2f4fb'},paint:{eye2:'#46b06a'},spec:{hair:'#2c4a9e',hair2:'#62a0ea',eye:'#d9a02c',hairStyle:'short'}}},
 half:{cls:'archer',sex:1,art:{face:'B',hair:{bang:'curtain',back:'long',knot:1},paint:{},spec:{hair:'#1b1a20',hair2:'#3a3846',eye:'#7a4a2a',hairStyle:'long'}}},
};
const cell=(k,v,t,x={})=>{const q=TR[k];return{cls:q.cls,look:bare+code(q.sex,q.skin),view:v,t,...x,art:{body:'slim',calm:cm,...q.art,...(x.art||{})}}};
