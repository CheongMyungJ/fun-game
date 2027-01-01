// 기술 그림: 표식(marks.js)에 기술마다 다른 색과 기운을 입혀 한 장의 그림으로 굽는다.
//   skillArt('sw_dash')  <img> 문자열. 네모 그림이라 담는 쪽에서 둥글게 자르거나 모서리를 굴린다.
// 바탕색(밝은 곳, 가운데, 깊은 곳)과 뒤에 깔리는 기운을 ART 에서 고른다.
import { mark } from './marks.js';

const TONE = {
  ember: ['#ffc46a', '#e2482c', '#3d0c1c'], fire: ['#ffe07a', '#f4581c', '#4d0a12'], amber: ['#ffe9a0', '#f0901e', '#5a1a12'],
  steel: ['#d2f0ff', '#3f7fd8', '#10204e'], ice: ['#e2fbff', '#3fa8ea', '#0e2c62'], bolt: ['#fff6a8', '#8b5cf4', '#22104e'],
  leaf: ['#efffa6', '#3fae5c', '#0b3a34'], jade: ['#d6fff0', '#22a894', '#083642'], violet: ['#ecc8ff', '#8a46e2', '#200b46'],
  rose: ['#ffd0e0', '#e4447c', '#430a34'], moon: ['#ffffff', '#6c7fe8', '#131a4c'], night: ['#b8a8e8', '#4a3f8e', '#0f0c2a'],
};
// 뒤에 깔리는 기운. 48칸 그림이고 색은 글자색(밝은 빛)을 따른다
const R = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const p = (d, a = 0.5) => `<path d="${d}" opacity="${a}"/>`;
const star = (x, y, r, a = 0.95) => p(`M${x} ${y - r}l${r * 0.24} ${r * 0.76} ${r * 0.76} ${r * 0.24}-${r * 0.76} ${r * 0.24}-${r * 0.24} ${r * 0.76}-${r * 0.24}-${r * 0.76}-${r * 0.76}-${r * 0.24} ${r * 0.76}-${r * 0.24}z`, a);
const AURA = {
  // 휘둘러 벤 자국 두 줄
  slash: p('M-2 33C8 10 28-2 50 4 30 6 14 16 6 38z', 0.5) + p('M4 50C16 36 34 28 52 30 36 34 24 42 18 54z', 0.32) + star(38, 9, 4.5),
  // 한쪽으로 내닫는 빛줄기
  rush: R(6, (i) => p(`M${-6 + i * 2} ${52 - i * 9}L${26 + i * 5} ${16 - i * 5.500}l1.600 1.700L${-3 + i * 2.500} ${55 - i * 8.600}z`, 0.3 + (i % 3) * 0.13)) + star(39, 10, 4),
  // 사방으로 터지는 빛살
  burst: R(14, (i) => { const a = i / 14 * 6.283, b = a + (i % 2 ? 0.13 : 0.07), L = 40; return p(`M24 24L${(24 + Math.cos(a) * L).toFixed(1)} ${(24 + Math.sin(a) * L).toFixed(1)} ${(24 + Math.cos(b) * L).toFixed(1)} ${(24 + Math.sin(b) * L).toFixed(1)}z`, i % 2 ? 0.55 : 0.35); }),
  flame: p('M-2 50C2 40 0 34 5 27c2 5 4 6 5 11 3-7 2-14 7-20 1 7 5 9 6 16 3-6 2-13 8-21 0 9 5 12 5 20 2-4 2-8 5-12 1 8 7 12 7 29z', 0.5) + p('M4 50c2-8 6-9 7-15 4 5 4 8 5 11 3-5 4-9 6-14 4 6 4 9 6 14 2-3 4-6 5-9 4 5 5 8 6 13z', 0.55),
  shard: p('M-1 12L11-2 8 14zM50 34L36 50l4-17zM40-2l10 10-12-2zM-2 38l12 12-14 0z', 0.6) + p('M24-4l5 22-5 8-5-8zM24 52l5-22-5-8-5 8zM-4 24l22-5 8 5-8 5zM52 24l-22-5-8 5 8 5z', 0.28) + star(9, 9, 4) + star(40, 39, 3.500),
  bolt: p('M8-2L2 17l7-1-6 19 15-24-8 1 6-14zM44 14l-9 15 6-.5-7 18 17-21-7 0 5-11z', 0.62) + p('M24 24L20-4h9zM24 24l-6 28h13z', 0.25),
  swirl: `<g fill="none" stroke="currentColor" stroke-linecap="round"><path d="M46 22A22 22 0 1 0 25 46" stroke-width="3.400" opacity=".5"/><path d="M39 15A17 17 0 1 0 38 34" stroke-width="2.400" opacity=".42"/><path d="M4 42A26 26 0 0 0 48 34" stroke-width="2" opacity=".5"/></g>`,
  rain: R(9, (i) => { const x = -2 + (i * 17) % 54, y = (i * 23) % 40 - 6; return p(`M${x + 6} ${y}l1.500 .5-6 15-1-.4z`, 0.35 + (i % 3) * 0.14); }),
  smoke: `<g>${[[6, 40, 12, 0.34], [20, 46, 11, 0.4], [36, 44, 13, 0.34], [46, 34, 9, 0.28], [3, 27, 7, 0.22], [43, 10, 6, 0.16], [10, 10, 5, 0.14]].map(([x, y, r, a]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${a}"/>`).join('')}</g>`,
  ring: `<g fill="none" stroke="currentColor"><circle cx="24" cy="24" r="20.500" stroke-width="1.600" opacity=".6"/><circle cx="24" cy="24" r="17" stroke-width="3" stroke-dasharray="2.500 6.400" opacity=".5"/></g>` + star(24, 3.500, 3.200) + star(24, 44.500, 3.200) + star(3.500, 24, 3.200) + star(44.500, 24, 3.200),
  petal: R(9, (i) => { const a = i * 2.4, d = 12 + (i * 7) % 13, x = 24 + Math.cos(a) * d * 1.25, y = 24 + Math.sin(a) * d * 1.25; return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 67) % 360}) scale(${1 + (i % 3) * 0.25})" d="M0-4.400C2.700-2.700 3 .8 0 3.600-3 .8-2.700-2.700 0-4.400z" opacity="${0.45 + (i % 3) * 0.17}"/>`; }),
  stars: [[8, 10, 4], [40, 8, 5], [43, 36, 3.500], [6, 37, 4.500], [24, 4, 2.500], [32, 44, 2.800]].map(([x, y, r]) => star(x, y, r, 0.8)).join(''),
};
const ART = {
  sw_dash: 'ember rush', sw_spin: 'ember slash', sw_roar: 'amber burst', sw_tiger: 'fire slash', sw_parry: 'amber ring', sw_swords: 'steel stars', sw_ult: 'fire burst',
  ar_rapid: 'leaf rush', ar_back: 'jade rush', ar_rain: 'leaf rain', ar_snipe: 'amber burst', ar_trap: 'ember ring', ar_hawk: 'steel swirl', ar_ult: 'amber rain',
  mg_fire: 'fire flame', mg_frost: 'ice shard', mg_blink: 'violet swirl', mg_thunder: 'bolt bolt', mg_well: 'moon swirl', mg_ward: 'ember ring', mg_ult: 'bolt burst',
  as_stab: 'violet rush', as_flurry: 'rose slash', as_stealth: 'night smoke', as_storm: 'rose swirl', as_decoy: 'violet smoke', as_exec: 'fire slash', as_ult: 'moon slash',
  sg_moon: 'steel slash', sg_whirl: 'ice swirl', sg_split: 'steel burst', sg_store: 'amber ring', sg_ult: 'moon slash', sg_on: 'steel slash', sg_off: 'ember slash',
  ap_rush: 'leaf rush', ap_vault: 'jade swirl', ap_flurry: 'leaf rain', ap_throw: 'amber rush', ap_ult: 'jade swirl', ap_on: 'leaf rush', ap_off: 'jade rush',
  mf_gust: 'jade swirl', mf_twister: 'ice swirl', mf_crane: 'moon petal', mf_petal: 'rose petal', mf_ult: 'fire flame', mf_on: 'jade slash', mf_off: 'steel ring',
  ac_hook: 'violet rush', ac_whirl: 'violet swirl', ac_leap: 'night rush', ac_bind: 'night ring', ac_ult: 'rose slash', ac_on: 'violet slash', ac_off: 'night slash',
  mu_jang: 'ember slash', mu_dong: 'amber stars', mu_san: 'leaf rush', mu_yong: 'ice swirl', mu_doll: 'amber ring', mu_gut: 'rose ring', mu_ult: 'rose burst',
  mb_silk: 'rose swirl', mb_plant: 'ember ring', mb_reap: 'fire burst', mb_draw: 'moon stars', mb_ult: 'steel burst', mb_on: 'amber swirl', mb_off: 'rose stars',
  f_beom: 'amber stars', f_yeo: 'ember flame', f_su: 'ice ring', f_du: 'moon petal',
  c_beom: 'amber slash', fm_pounce: 'ember rush', fm_rend: 'fire slash', fm_roar: 'amber burst', fm_leap: 'jade rush', fm_flap: 'moon petal', fm_land: 'steel swirl', fm_dive: 'ice swirl', fm_rise: 'jade ring', fm_sniff: 'amber swirl', fm_charm: 'rose petal',
  t_fire: 'fire flame', t_bolt: 'bolt bolt', t_moon: 'amber ring', t_wave: 'ice swirl', t_whirl: 'jade swirl', t_star: 'violet stars',
  p_might: 'ember burst', p_keen: 'amber stars', p_body: 'jade ring', p_spirit: 'steel stars', p_breath: 'leaf swirl',
  g_story: 'ember burst', g_van: 'amber rush', g_gvil: 'leaf burst', g_tug: 'amber rush', g_tg: 'amber burst', g_daily: 'amber stars', g_fish: 'ice swirl', g_bug: 'leaf stars', g_pick: 'leaf rush', g_clay: 'ember swirl', g_brew: 'amber smoke', g_order: 'rose burst', g_photo: 'rose petal', g_mates: 'leaf petal', g_chest: 'amber burst', g_tal: 'ember flame', g_horse: 'amber rush', g_trial: 'fire burst', g_nm: 'jade flame', g_fest: 'amber petal', fs_hae: 'ember burst', fs_seol: 'rose swirl', fs_boreum: 'amber flame', fs_dano: 'leaf petal', fs_hangawi: 'amber petal', g_home: 'ember smoke',
  g_pet: 'rose burst', g_eosa: 'moon ring', g_sight: 'jade burst', g_form: 'amber stars', g_event: 'violet burst', g_errand: 'rose stars', g_dungeon: 'amber smoke', g_fold: 'moon ring', g_boss: 'fire slash', g_guild: 'steel ring', g_relic: 'amber burst', g_awaken: 'night smoke', g_deeds: 'amber ring', g_soul: 'moon flame', g_teller: 'ember ring', g_hunt: 'violet slash', g_insight: 'jade stars', g_bimu: 'fire ring', g_jine: 'fire smoke', g_gogae: 'violet smoke', g_gwimun: 'violet swirl',
  c_swordsman: 'ember slash', c_archer: 'leaf rush', c_mage: 'moon stars', c_assassin: 'violet slash', w_glaive: 'steel slash', w_spear: 'jade rush', w_fan: 'rose petal', w_chain: 'night swirl', c_mudang: 'rose petal', w_flag: 'amber swirl',
};
export const hasArt = (id) => Object.hasOwn(ART, id);
export const artTone = (id) => TONE[(ART[id] || 'steel ring').split(' ')[0]];

const made = new Map();
// wide: 가로로 긴 카드에 까는 그림. 표식은 작게 위쪽에 두고 아래는 글 자리로 비운다
export function artUrl(id, wide = false) {
  const key = wide ? id + '~' : id; if (made.has(key)) return made.get(key);
  const [tone, aura] = (ART[id] || 'steel ring').split(' '), [hi, mid, lo] = TONE[tone];
  const body = mark(id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const at = (tr, color, w, extra = '') => `<g transform="${tr}" color="${color}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}>${body}</g>`;
  const T = wide ? 'translate(24.500 5.500) scale(.96)' : 'translate(8.400 8.400) scale(1.300)', T2 = wide ? 'translate(24.500 6.600) scale(.96)' : 'translate(8.400 9.700) scale(1.300)', W = wide ? 72 : 48, H = wide ? 52 : 48;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 3}" height="${H * 3}"><defs><radialGradient id="b" cx=".36" cy=".26" r=".92"><stop stop-color="${hi}"/><stop offset=".3" stop-color="${mid}"/><stop offset=".92" stop-color="${lo}"/></radialGradient><radialGradient id="v" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="${lo}" stop-opacity="0"/><stop offset="1" stop-color="${lo}" stop-opacity=".85"/></radialGradient><radialGradient id="k"><stop stop-color="${lo}" stop-opacity=".55"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></radialGradient><linearGradient id="f" x2=".35" y2="1"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="${hi}"/></linearGradient><mask id="m">${at(T, '#fff', 1.95)}</mask></defs>`
    + `<path fill="url(#b)" d="M0 0h${W}v${H}H0z"/><g fill="currentColor" color="${hi}"${wide ? ' transform="translate(2 -10) scale(1.42)"' : ''}>${AURA[aura]}</g><circle cx="${wide ? 36 : 24}" cy="${wide ? 18 : 25}" r="${wide ? 16 : 19}" fill="url(#k)"/><path fill="url(#v)" d="M0 0h${W}v${H}H0z"/>`
    + at(T2, lo, 3.4, ' opacity=".62"') + at(T, mid, 3.1, ' opacity=".5"')
    + `<path fill="url(#f)" mask="url(#m)" d="M0 0h${W}v${H}H0z"/></svg>`;
  const url = 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/(\.\d)00/g, '$1'));
  made.set(key, url);
  return url;
}
export const skillArt = (id) => `<img class="sa" alt="" draggable="false" src="${artUrl(id)}">`;
