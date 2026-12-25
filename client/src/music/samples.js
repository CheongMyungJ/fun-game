// 배경 음악의 악기 녹음(music/snd, 모두 합쳐 2.5MB)을 받아 음마다 잘라 둔다. 묶음마다 mp3 한 장이고, 자리는 pack.js 에 적혀 있다.
// 관현악은 Versilian Studios 의 VSCO 2 Community Edition(CC0, 저작권을 내려놓은 녹음)을 다듬은 것이고, 가야금은 계산한 줄 소리에 하프와 현을 뜯는 소리를 섞어 만들었다.
import { PACK } from './pack.js';
import { hz } from './instruments.js';

const URLS = import.meta.glob('./snd/*.mp3', { query: '?url', import: 'default', eager: true });
export const PACK_OF = Object.fromEntries(Object.entries(PACK).flatMap(([p, l]) => Object.keys(l).map((k) => [k, p])));
const RATE = 32000, REF = 0.16, MARK = 0.102;                          // MARK: 파일 맨 앞 '톡' 소리의 한가운데(초)

const decode = (bytes, ctx) => new Promise((ok, no) => {
  // 녹음한 빠르기(32kHz) 그대로 풀면 기억 자리가 3분의 2로 준다. 안 되는 기기에서는 소리판의 빠르기로 푼다
  let c = ctx; try { c = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, RATE); } catch { /* 옛 기기 */ }
  const p = c.decodeAudioData(bytes, ok, no); p?.catch?.(() => {});
});

// 묶음 하나를 받아 { 악기: [{ m 건반 자리, f 실제 높이, g 크기 고르기, lay 세기 층, b 소리, loop, ls, le }] } 로
export async function fetchPack(name, ctx) {
  const res = await fetch(URLS[`./snd/${name}.mp3`]); if (!res.ok) throw new Error('소리 묶음 ' + name + ' ' + res.status);
  const all = await decode(await res.arrayBuffer(), ctx), x = all.getChannelData(0), sr = all.sampleRate, out = {};
  let pk = 0, at = MARK; for (let i = 0, n = Math.round(sr * 0.25); i < n; i++) if (Math.abs(x[i]) > pk) { pk = Math.abs(x[i]); at = i / sr; }
  const off = pk > 0.4 ? at - MARK : 0;                                // mp3 를 풀 때 기기마다 조금씩 밀리는 만큼
  for (const [k, rows] of Object.entries(PACK[name])) out[k] = rows.map(([m, lay, t, d, real, r, ls, le]) => {
    const a = Math.max(0, Math.round((t + 0.1 + off) * sr)), n = Math.round(d * sr), b = ctx.createBuffer(1, n, sr); b.copyToChannel(x.subarray(a, a + n), 0);
    return { m, lay, f: m ? hz(real) : 0, b, loop: le > 0, ls, le, g: le ? 1 : Math.max(0.4, Math.min(2.2, REF / r)) };
  });
  return out;
}
