// 표식: 기술·가호·직업·메뉴 도장에 넣는 그림. 글자 대신 한눈에 뜻이 보이도록 우리 옛 물건을 본떠 그렸다.
//   mark('sw_dash')  24칸 SVG 문자열. 글자색을 따른다. 여기 없는 이름은 uiIcon 에서 찾는다.
import { uiIcon, hasUiIcon } from './icons.js';

const o = (d, w) => `<path d="${d}"${w ? ` stroke-width="${w}"` : ''}/>`;
const s = (d) => `<path d="${d}" fill="currentColor" stroke="none"/>`;
const t = (d, a = 0.3) => `<path d="${d}" fill="currentColor" fill-opacity="${a}"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const ring = (x, y, r, w) => `<circle cx="${x}" cy="${y}" r="${r}"${w ? ` stroke-width="${w}"` : ''}/>`;
const g = (tr, body, op) => `<g transform="${tr}"${op ? ` opacity="${op}"` : ''}>${body}</g>`;

// 세워 그린 밑그림. 돌리고 줄여서 여러 표식에 쓴다 (가운데 0,0)
const sword = s('M-1.5 3.8C-1.9-2-1-7.5 2-11.5 2.3-6 2-1 1.5 3.8z') + '<ellipse cy="4.6" rx="3.2" ry="1" fill="currentColor" stroke-width="1"/>' + o('M0 5.8v4.2', 2.3);            // 환도
const dagger = s('M0-9.5C1.9-6.5 2.2-2.5 1.8 1.5h-3.6C-2.2-2.5-1.9-6.5 0-9.5z') + o('M-3 2.2h6M0 2.6v4') + ring(0, 8.4, 1.4, 1.4);
const glaive = o('M0 1.5V11.5', 2) + s('M-1.4 1.6C-1.7-3.4-.2-9.2 4.6-11.6 5.4-6.6 4.3-1.5 1.5 1.6z') + o('M-2.3 2.2h4.6', 1.6);      // 월도
const spear = o('M0-3V11.5', 2) + s('M0-12l2.7 5.3L0-2.6l-2.7-4.1z') + o('M-1.9-.8l-1.2 3.4M1.9-.8l1.2 3.4', 1.4);                                      // 창
const fanA = t('M0 8L-9.8-2.6A14.3 14.3 0 0 1 9.8-2.6z', 0.42) + o('M0 8L-9.8-2.6A14.3 14.3 0 0 1 9.8-2.6zM0 8L-5.2-5.4M0 8V-6.4M0 8L5.2-5.4', 1.3) + dot(0, 8, 1.5);      // 부채
const sickle = o('M0-5V9.5', 2.2) + s('M-1-6.6C4.5-9.6 9-7 9.8-1 7.2-4.4 3.7-5 -1-3.7z');                                                                           // 낫
const links = (d) => `<path d="${d}" stroke-width="2.6" stroke-dasharray="2.6 1.5" stroke-linecap="butt"/>`;                                                          // 사슬
const petal = (r, x, y, k = 1) => g(`translate(${x} ${y}) rotate(${r}) scale(${k})`, s('M0-4.4C2.7-2.7 3 .8 0 3.6-3 .8-2.7-2.7 0-4.4z'));
const arrow = o('M0 10V-6') + s('M0-11l2.9 5.6L0-6.6l-2.9 1.2z') + o('M-2.2 10.4L0 8.2l2.2 2.2M-2.2 7.6L0 5.4l2.2 2.2', 1.3);
const bolt = 'M13.8 1.8L5.2 13.4h5.4l-1.4 8.8 9.6-12.6h-5.8z';
const flame = 'M12.4 2c.9 3.9 6.4 6.5 6.4 12.2 0 4.4-2.9 7.6-6.8 7.6s-6.8-3.2-6.8-7.4c0-2.7 1.6-4 2.4-6.4 1.2.8 1.7 2 1.7 3.2C11 9 12.7 6 12.4 2z';
const paper = t('M6.5 2.3h11v19.4h-11z', 0.24);
const taegeuk = (r) => `<circle r="${r}"/>` + s(`M${-r} 0a${r} ${r} 0 0 1 ${2 * r} 0a${r / 2} ${r / 2} 0 0 1 ${-r} 0a${r / 2} ${r / 2} 0 0 0 ${-r} 0z`);
const swirl = o('M4 5.2h13.5c3 0 3 3.6.2 3.6H7.5M6.4 12.4h9.8c2.6 0 2.6 3.2.2 3.2h-5M9.6 19.2h4');
const tornado = o('M3.5 4.5c5 2 12 2 17 0M5.5 9c4 1.7 9 1.7 13 0M8 13.5c2.5 1.3 5.5 1.3 8 0M10.3 17.7c1.2.7 2.4.7 3.6 0', 2.1) + dot(12, 21.2, 1.1);
const tiger = t('M4.6 8.6L3.4 3.4 8 5c2.5-1 5.5-1 8 0l4.6-1.6-1.2 5.2c1.9 5.6-.9 12.2-7.4 12.2S2.7 14.2 4.6 8.6z', 0.26)
  + dot(8.6, 11.4, 1.35) + dot(15.4, 11.4, 1.35) + s('M10.3 14.2h3.4L12 16.2z') + o('M12 16.2c-.6 1.5-2.3 1.8-3.4.9M12 16.2c.6 1.5 2.3 1.8 3.4.9', 1.4)
  + o('M12 5.2v2.8M9.5 5.8l.7 1.9M14.5 5.8l-.7 1.9M4.4 12.6l2 .4M4.7 15.5l1.9-.4M19.6 12.6l-2 .4M19.3 15.5l-1.9-.4', 1.4);
const hawk = s('M12 8.2c1-1.7 2.7-1.7 3.3-.3l1.3.9-1.5.5c2.4.2 5-1 7.4-4.3.2 5.6-2.7 9.4-7 10.4l1.2 5.8-3.2-2.3-1.5 2.8-1.5-2.8-3.2 2.3 1.2-5.8c-4.3-1-7.2-4.8-7-10.4C4 8.8 8.5 10.6 12 8.2z');
const paw = s('M12 11.3c3.2 0 6 3.3 6 6.2 0 2.3-1.7 3.3-3.3 3-1.8-.4-3.6-.4-5.4 0-1.6.3-3.3-.7-3.3-3 0-2.9 2.8-6.2 6-6.2z') + [[5, 9.8, -22], [9.3, 5.6, -7], [14.7, 5.6, 7], [19, 9.8, 22]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.9" ry="2.7" transform="rotate(${r} ${x} ${y})" fill="currentColor" stroke="none"/>`).join('');
const eye = t('M2.2 12C5 7.4 8.3 5.5 12 5.5s7 1.9 9.8 6.5c-2.8 4.6-6.1 6.5-9.8 6.5S5 16.6 2.2 12z', 0.2) + ring(12, 12, 3.4) + dot(12, 12, 1.5);
const fist = t('M5 10.5V8.2a1.7 1.7 0 0 1 3.4 0V7a1.7 1.7 0 0 1 3.5 0v-.2a1.7 1.7 0 0 1 3.5 0V8a1.7 1.7 0 0 1 3.4 0v6.3c0 4-2.6 6.7-6.7 6.7-4.3 0-7.1-2.5-7.1-6.5z') + o('M8.4 8v3M11.9 7.5V11M15.4 7.5V11M5 11.5c2.5 0 6.5-.3 7.2 1.3.6 1.5-1.2 2.4-3.7 2.3');
const drop = 'M12 2.5c3.6 4.7 6 7.8 6 11.6a6 6 0 0 1-12 0c0-3.8 2.4-6.9 6-11.6z';
const rope = o('M2.2 6.2c5 4.6 14.6 4.6 19.6 0', 2.6);           // 금줄: 새끼줄에 한지와 고추를 끼운다
const geumjul = rope + t('M5.3 9.5l3 .9-.4 4.2 1 1-.8 4-2.6-.8.5-3.7-1-1z', 0.5) + t('M15.7 10.4l3-.9.3 4.6-1 1 .5 3.7-2.6.8-.8-4 1-1z', 0.5) + s('M11 10.2h2c.9 3 .5 6.2-1.6 8.6-.9-2.7-1.2-5.6-.4-8.6z');
const gat = s('M8.3 13.8L9 5.3c1.9-1 4.1-1 6 0l.7 8.5z') + t('M1.8 15.2c3-2.6 17.4-2.6 20.4 0-3 2.9-17.4 2.9-20.4 0z', 0.45) + o('M7.5 17c.5 2.3 2.2 4 4.5 4.5 2.3-.5 4-2.2 4.5-4.5', 1.2);
const janggu = t('M4.2 4.5c3.3.8 4.8 4.2 7.8 5.3 3-1.1 4.5-4.5 7.8-5.3v15c-3.3-.8-4.8-4.2-7.8-5.3-3 1.1-4.5 4.5-7.8 5.3z') + '<ellipse cx="4.2" cy="12" rx="2" ry="7.5"/><ellipse cx="19.8" cy="12" rx="2" ry="7.5" fill="currentColor"/>' + o('M6 7.5l6 3.2 6-3.2M6 16.5l6-3.2 6 3.2', 1.2);
const shieldD = 'M12 2.8l8 2.7c.3 7-2.2 12.5-8 15.7-5.8-3.2-8.3-8.7-8-15.7z';
const anvil = t('M2.5 7.5h18.7c-.4 3.3-3 5-6.2 5.3v3l3 2.9v1.8H6v-1.8l3-2.9v-3C5.5 12.5 3 11 2.5 7.5z');
const gourd = t('M10.2 5.2h3.6c.1 1.3-.1 2 .7 2.8 1.7 1.7 1.3 3.5.2 4.6 2.2 1 3.5 2.7 3.5 4.6 0 2.9-2.6 4.5-6.2 4.5s-6.2-1.6-6.2-4.5c0-1.9 1.3-3.6 3.5-4.6-1.1-1.1-1.5-2.9.2-4.6.8-.8.6-1.5.7-2.8z') + o('M10 2.8h4M9 12.5c2 .8 4 .8 6 0');
const insam = o('M12 7.5V4.2', 1.5) + t('M12 5.5C10.5 3 8.3 2.3 6 3c.7 2.3 3 3.3 6 2.5zM12 5.5C13.5 3 15.7 2.3 18 3c-.7 2.3-3 3.3-6 2.5z', 0.6) + o('M12 9.3v4', 4.6) + o('M11.3 14c-.3 2.7-1.5 4.7-3.3 7M12.7 14c.3 2.7 1.5 4.7 3.3 7', 2.3) + o('M10.5 10.5c-2 .5-3.7 1.9-5 4M13.5 10.5c2 .5 3.7 1.9 5 4M9.7 18l-2.7.5M14.3 18l2.7.5', 1.5);
const gate = t('M5.5 11.5h13v9.3h-13z', 0.2) + s('M2 11.5c2.5-1.2 4-3.3 5-6.7h10c1 3.4 2.5 5.5 5 6.7z') + o('M5.5 11.5v9.3M18.5 11.5v9.3M12 13.5v7.3M3.5 20.8h17');
const hanok = s('M1.5 9.8c3.2-.9 5.2-2.8 6-5.6h9c.8 2.8 2.8 4.7 6 5.6z') + o('M5 10v7M19 10v7M9.7 10v7M14.3 10v7');
const totem = t('M7 8.5h10v13H7z', 0.22) + s('M5.5 6.5h13v2h-13zM8.5 2.8h7l.8 3.2H7.7z') + ring(9.7, 12, 1.5, 1.4) + ring(14.3, 12, 1.5, 1.4) + o('M12 12.5v2.5M9 17.5h6M10.5 17.5V19M13.5 17.5V19', 1.5);
const mask = t('M4.5 6.5C6.5 3.5 9 2.5 12 2.5s5.5 1 7.5 4c.8 7-2 14.5-7.5 15-5.5-.5-8.3-8-7.5-15z', 0.24) + o('M7 10c1.2-1.3 2.7-1.3 3.7 0M13.3 10c1-1.3 2.5-1.3 3.7 0M12 10.5l-1.2 3.5h2.4M8.3 16.5c2.3 2 5.1 2 7.4 0');
const jeogori = t('M9 3.5L1.7 6v7.2c1.9.6 3.6.4 5-.6L6.5 19.5h11l-.2-6.9c1.4 1 3.1 1.2 5 .6V6L15 3.5 12 8.5z', 0.26) + o('M9 3.5l4 8M15 3.5l-3.8 6.5', 2.2) + s('M12.2 10.7l1.9.300c.1 2.4-.5 4.7-1.9 6.8l-1.4-.7c1.1-2 1.5-4.1 1.4-6.4zM13.6 11l1.3-.3c1.3 1.5 2 3.2 2.2 5.2l-1.4.200c-.2-1.9-.9-3.6-2.1-5.1z');
const kkotsin = t('M2.5 12.5c1.5.8 2.8.7 4-.7h4.5c1.5 2.3 4 3.5 7 3.5 1.2-1.7 2.7-2.3 3.7-1.7-.2 3.2-2 5-5.2 5H5c-2.2-1-2.9-3.3-2.5-6.1z') + dot(17.8, 16.9, 0.9) + o('M3 16c4 1 8 1.3 11.5 1', 1.2);
const norigae = o('M12 2.2v3M9 5.2h6') + t('M12 5.5c3 0 4.5 1.8 4.5 3.7S14.5 13 12 13s-4.5-1.9-4.5-3.8S9 5.5 12 5.5z', 0.45) + o('M12 13v2M10 15h4M10.2 15.5L9 21.5M12 15.5v6.3M13.8 15.5L15 21.5');
const person = (tr, op) => g(tr, s('M12 3.2a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zM5.5 20.5c.3-5.7 2.7-8.9 6.5-8.9s6.2 3.2 6.5 8.9z'), op);
const feather = t('M20.5 2.5C12 3.5 6 8.5 5.5 16.5c7 1 13-4.5 15-14z', 0.4) + o('M3 21.5C6 14.5 10.5 9.5 16 6.5M9.2 12.7l.3-3.5M8.2 14.5l4.3.2', 1.5);

const M = {
  tiger, tornado, insam, eye, fist, gat, janggu, geumjul, gate, totem, mask, jeogori, kkotsin, norigae, gourd, anvil, flame: t(flame) + s('M12.3 11.5c.3 2 2.7 3 2.7 5.6 0 1.9-1.3 3-3 3s-3-1.2-3-3c0-1.3.8-1.9 1.2-3 .6.4 1 1 1 1.6.7-1 1.2-2.5 1.1-4.2z'),
  // 직업
  c_swordsman: g('translate(12 12) rotate(45)', sword),
  c_archer: o('M4.5 4.5C14 2.5 21.5 10 19.5 19.5', 2.2) + o('M4.5 4.5l15 15', 1.1) + g('translate(12 12) rotate(45)', arrow),
  c_mage: paper + g('translate(12 8)', taegeuk(3.4)) + o('M9 14.5h6M9 17h2.3M12.7 17H15M9 19.3h6', 1.4),
  c_assassin: g('translate(8.3 10.3) rotate(28)', dagger) + g('translate(15.7 13.7) rotate(208)', dagger),

  // 검객
  sw_dash: g('translate(14 10) rotate(45) scale(.92)', sword) + o('M2 9.5h5.5M2 13.5h3.5M9.5 20.5h4', 1.7),
  sw_spin: g('translate(12 12) rotate(45) scale(.62)', sword) + o('M20.9 10a9.2 9.2 0 0 0-15.5-4.4M3.1 14a9.2 9.2 0 0 0 15.5 4.4') + s('M3.6 8.3l.4-4.5 3.9 2.4zM20.4 15.7l-.4 4.5-3.9-2.4z'),
  sw_roar: t('M2.5 9.8v4.4l3.2.4L14 19V5L5.7 9.4z', 0.45) + o('M6 14.7l1.3 4.3M17 8.7c1.7 2 1.7 4.6 0 6.6M19.5 6c3 3.5 3 8.5 0 12'),
  sw_tiger: paw,
  sw_parry: t(shieldD, 0.22) + g('translate(12 11.5) rotate(45) scale(.72)', sword) + s('M19.5 1.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'),
  sw_swords: g('translate(12 11.5) scale(.88)', sword) + g('translate(5 13) rotate(-20) scale(.66)', sword) + g('translate(19 13) rotate(20) scale(.66)', sword),
  sw_ult: tiger,
  // 궁사
  ar_rapid: [[7, 7], [12, 12], [17, 17]].map(([x, y]) => g(`translate(${x} ${y}) rotate(45) scale(.64)`, arrow)).join(''),
  ar_back: g('translate(15.5 8.5) rotate(58) scale(.68)', arrow) + o('M18.5 20.5c-3.5-5-8-6-12.5-3.8') + s('M2.5 19.6l3.2-5.3 2.5 4.6z'),
  ar_rain: [[5, 9], [12, 13.5], [19, 9]].map(([x, y]) => g(`translate(${x} ${y}) rotate(180) scale(.78)`, arrow)).join(''),
  ar_snipe: ring(14.5, 9.5, 7) + ring(14.5, 9.5, 3, 1.4) + g('translate(9.3 14.7) rotate(45) scale(.86)', arrow),
  ar_trap: `<ellipse cx="11" cy="15.5" rx="8" ry="4.6"/>` + `<ellipse cx="11" cy="15.5" rx="4.8" ry="2.4" stroke-width="1.2"/>` + o('M18.3 13.5C21 11 18 8 19.5 3.5', 2.2) + o('M17 3.5h5', 2.2),
  ar_hawk: hawk,
  ar_ult: [[-44, 5.5, 11], [-22, 8.5, 8.5], [0, 12, 7.8], [22, 15.5, 8.5], [44, 18.5, 11]].map(([r, x, y]) => g(`translate(${x} ${y}) rotate(${r}) scale(.6)`, arrow)).join('') + o('M3.5 18.5c4.5 4 12.5 4 17 0', 2.2),
  // 도사
  mg_fire: paper + g('translate(4.2 5) scale(.65)', s(flame)),
  mg_frost: [0, 60, 120].map((r) => g(`rotate(${r} 12 12)`, o('M12 2.2v19.6M9.3 4.3L12 7l2.7-2.7M9.3 19.7L12 17l2.7 2.7'))).join(''),
  mg_blink: o('M2.5 20.5l4-6 3 4 5-8 7 10', 1.5) + o('M4 9.5C7.5 3 15 2.5 19 7') + s('M21.3 10.2l-5.3-1.6 4.3-3.5z'),
  mg_thunder: s(bolt),
  mg_well: g('translate(12 12)', taegeuk(6.3)) + o('M12 2.2a9.8 9.8 0 0 1 9.3 6.8M21.5 14.5a9.8 9.8 0 0 1-7.5 7M10 21.6a9.8 9.8 0 0 1-7.5-7M2.7 9A9.8 9.8 0 0 1 9 2.7', 1.5),
  mg_ward: geumjul,
  mg_ult: g('translate(5 4.8) scale(.6)', s(bolt)) + [0, 72, 144, 216, 288].map((r) => g(`rotate(${r} 12 12)`, ring(12, 2.9, 1.7, 1.5))).join(''),
  // 자객
  as_stab: g('translate(9.3 14.7) rotate(45)', dagger, 0.4) + g('translate(14.2 9.8) rotate(45)', dagger),
  as_flurry: s('M3 5c7-.5 13 2 18 7.5C15.5 9 9.5 7 3 5zM2.5 11c6.5 0 12 2.5 16 7.5C13.5 15 8.5 13 2.5 11zM9 2c5.5.8 9.5 3.5 12.5 8C17.5 6.5 13.5 4 9 2zM4 16.5c4 .3 7 2 9.5 5C10.5 19.5 7.5 18 4 16.5z'),
  as_stealth: o('M2.5 9.5c2.7 3.7 5.8 5.5 9.5 5.5s6.8-1.8 9.5-5.5M12 15v4M6.5 13.5l-2 3.3M17.5 13.5l2 3.3', 2.1),
  as_storm: tornado + s('M2 16.5C8 15 16 11.5 22 5.5c-3.5 7-11 11.5-20 11z'),
  as_decoy: person('translate(-4.2 0)', 0.38) + person('translate(3.8 0)'),
  as_exec: g('translate(12 9.5) rotate(180) scale(.95)', dagger) + o('M3 20.5l5-1.5M21 20.5l-5-1.5M7 15.5l-3.5-2M17 15.5l3.5-2', 1.7),
  as_ult: t('M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z', 0.34) + s('M1.5 17.5C6 15.5 14 11 20.5 3.5 17.5 11.5 10 17.5 1.5 17.5zM6 21.5c6-1 12.5-5 16.5-11.5-1 7-8 12.5-16.5 11.5z'),

  // 둘째 무기
  w_glaive: g('translate(11 12) rotate(40)', glaive),
  w_spear: g('translate(12 12) rotate(45)', spear),
  w_fan: g('translate(9.5 13.5) rotate(-24) scale(.8)', fanA, 0.45) + g('translate(14.3 13) rotate(20) scale(.92)', fanA),
  w_chain: g('translate(8.5 11.5) rotate(-14) scale(.92)', sickle) + links('M10.5 20.5c4 1.8 8-.8 8.5-5.5') + dot(19, 13, 2.2),
  // 월도
  sg_moon: s('M7 2.5C16 2 22 8 21.5 17 18.5 10.5 13.5 7 5.5 7.5z') + g('translate(8.5 15.5) rotate(30) scale(.62)', glaive),
  sg_whirl: g('translate(12 12) rotate(20) scale(.66)', glaive) + o('M21 12.5a9 9 0 0 1-15 6M3 11.5a9 9 0 0 1 15-6', 2) + s('M20 9.6L16 3.2l5.6.4zM4 14.4l4 6.4-5.6-.4z'),
  sg_split: g('translate(12 8) rotate(186) scale(.68)', glaive) + o('M2 17l4.5-1.5L9 18M22 17l-4.5-1.5L15 18M12 17.5l-2 2 3.5 1-1.5 2.5', 1.8),
  sg_store: ring(12, 12, 9.2, 1.5) + g('translate(12 12) scale(.7)', glaive) + o('M5 20.5l1.5-2.5M19 20.5L17.5 18M2.8 8.5L5.5 9.5M21.2 8.5l-2.7 1', 1.8),
  sg_ult: s('M2 13C5 5 14 1.5 22 4.5 14.5 5 8.5 8.5 6 15z') + g('translate(13.5 14) rotate(40) scale(.8)', glaive) + o('M3 20.5c4 1.5 9 1.5 13-.5', 1.5),
  sg_on: g('translate(9 13) rotate(36) scale(.82)', glaive) + o('M16 3.5c4 2 5.7 6 4.8 10.5', 2) + s('M19 18.5l-1.3-5.4 5 1.2z'),
  sg_off: g('translate(15 13) rotate(-36) scale(.82)', sword) + o('M8 3.5C4 5.5 2.3 9.5 3.2 14', 2) + s('M5 18.5l1.3-5.4-5 1.2z'),
  // 창
  ap_rush: g('translate(14.5 9.5) rotate(45) scale(.86)', spear) + o('M2 11.5h6M3.5 16H8M8 20.5h5.5', 1.8),
  ap_vault: g('translate(16.5 14.5) rotate(180) scale(.68)', spear) + o('M2.5 19C2.5 9.5 6 4.5 12 4.5', 2) + s('M15.5 4.8l-5-3v6z'),
  ap_flurry: [[-26, 6.5, 12.5], [0, 12, 11], [26, 17.5, 12.5]].map(([r, x, y]) => g(`translate(${x} ${y}) rotate(${r}) scale(.74)`, spear)).join(''),
  ap_throw: g('translate(13 9.5) rotate(200) scale(.74)', spear) + `<ellipse cx="11" cy="19" rx="9" ry="3.2" stroke-width="1.7"/>`,
  ap_ult: g('translate(12 11.5) scale(.86)', spear) + o('M7.5 21.5C2 19 3 14 7 13M16.5 21.5C22 19 21 14 17 13M7 9.5C3.5 8.5 3.5 4.5 7 3.5M17 9.5c3.5-1 3.5-5 0-6', 1.9),
  ap_on: g('translate(9.5 13) rotate(40) scale(.82)', spear) + o('M16 3.5c4 2 5.7 6 4.8 10.5', 2) + s('M19 18.5l-1.3-5.4 5 1.2z'),
  ap_off: g('translate(14.5 13.5) rotate(-40) scale(.8)', arrow) + o('M8 3.5C4 5.5 2.3 9.5 3.2 14', 2) + s('M5 18.5l1.3-5.4-5 1.2z'),
  // 쌍부채
  mf_gust: g('translate(7.5 13) rotate(60) scale(.66)', fanA) + o('M13.5 6.5h5c2.8 0 2.8 3.5.2 3.5M15 13.5h6M14 18h4.5', 1.9),
  mf_twister: g('translate(3.5 -.5) scale(.86)', tornado) + g('translate(6 17.5) rotate(-30) scale(.5)', fanA),
  mf_crane: s('M12 10.5C9 4.5 5 3 1.5 3.5 3 9 6.5 12.5 10.5 13.5L9 21l3-2.5 3 2.5-1.5-7.5c4-1 7.5-4.5 9-10C19 3 15 4.5 12 10.5z') + o('M12 10.5V5.5l2.5-2.5', 1.8),
  mf_petal: [0, 72, 144, 216, 288].map((r) => g(`rotate(${r} 12 12)`, petal(0, 12, 6.3, 1.05))).join('') + dot(12, 12, 1.5),
  mf_ult: s('M12 9C10.5 4 6 1.5 1.5 2 2 8 5.5 12 10 13l-1 3.5C7.5 19 6 20 4 21c3.5.7 6-.3 8-2.5 2 2.2 4.5 3.2 8 2.5-2-1-3.5-2-5-4.5l-1-3.5c4.5-1 8-5 8.5-11C18 1.5 13.5 4 12 9z'),
  mf_on: g('translate(8.5 13.5) rotate(-10) scale(.78)', fanA) + o('M16.5 3.5c4 2 5.2 6 4.3 10.5', 2) + s('M19 18.5l-1.3-5.4 5 1.2z'),
  mf_off: g('translate(15.5 12.5)', taegeuk(5.5)) + o('M8 3.5C4 5.5 2.3 9.5 3.2 14', 2) + s('M5 18.5l1.3-5.4-5 1.2z'),
  // 사슬낫
  ac_hook: links('M2.5 20.5L14 9') + g('translate(15.5 9.5) rotate(30) scale(.74)', sickle),
  ac_whirl: links('M12 2.8a9.2 9.2 0 1 1-8.7 6.2') + dot(4, 6.8, 2.4) + g('translate(12 13) scale(.5)', sickle),
  ac_leap: links('M2.5 19C3 10 8 5 14.5 5') + g('translate(15.5 13.5) rotate(150) scale(.76)', sickle),
  ac_bind: links('M4 7.5l16 9M20 7.5l-16 9') + ring(12, 12, 3.6, 2) + dot(4, 7, 1.9) + dot(20, 7, 1.9) + dot(4, 17, 1.9) + dot(20, 17, 1.9),
  ac_ult: t('M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z', 0.24) + links('M4.5 5.5C10 2 18.5 4 20 11.5 21 17.5 15 21 10.5 19') + g('translate(10.5 12.5) rotate(-20) scale(.72)', sickle),
  ac_on: g('translate(8.5 13) rotate(-14) scale(.8)', sickle) + links('M13 4c5 .8 7.5 4.5 7 9') + s('M18.5 18l-1-5.2 5 1.3z'),
  ac_off: g('translate(15.5 13) rotate(24) scale(.84)', dagger) + o('M8 3.5C4 5.5 2.3 9.5 3.2 14', 2) + s('M5 18.5l1.3-5.4-5 1.2z'),
  shade: person('translate(-3.5 .5)', 0.3) + person('translate(3 .5)') + o('M2 21.5h20', 1.4),

  // 싸움의 기본
  dodge: t('M7.5 13.3c1.3.6 2.3.4 3.3-.8h2.7c1 1.7 2.8 2.6 5 2.6 1-1.2 2-1.6 2.8-1.2-.1 2.7-1.5 4.1-4.2 4.1H9.7c-1.9-.8-2.5-2.5-2.2-4.7z', 0.5) + o('M2 13h3M2.5 16.5h2.7M11 8.5C13.5 4 18 3.5 21 7') + s('M22.3 10l-4.6-1.2 3.6-3.2z'),
  cut: g('translate(-1 0)', s('M12.5 2L6.3 10.5h5.2zM15 12.8h-4l-1.3 8.7z')) + o('M3 14.5l17.5-6', 1.9),
  back: person('translate(-4 0)', 0.5) + g('translate(18 13) rotate(-90) scale(.62)', dagger),
  crack: t(shieldD, 0.22) + o('M13 3.5L9.5 9l4.5 3-3.5 4 2 4.5', 1.9),

  // 메뉴와 옷차림
  cape: t('M8 3.5h8l4.5 15c-2.5 2.7-14.5 2.7-17 0z') + o('M8 3.5c1 2.5 7 2.5 8 0M12 6v14M8.5 8l-2 11M15.5 8l2 11', 1.4),
  dice: t('M4.5 4.5h15v15h-15z', 0.26) + '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/>' + dot(8.8, 8.8, 1.4) + dot(15.2, 15.2, 1.4) + dot(12, 12, 1.4),
  bare: ring(12, 12, 8.5) + o('M6 18L18 6'),
  friend: t('M12 20.5C4.5 15.5 2.5 12 2.5 8.7c0-5 6.5-6.7 9.5-2 3-4.7 9.5-3 9.5 2 0 3.3-2 6.8-9.5 11.8z', 0.4),
  helm: t('M4.5 15C4.5 8.5 7.5 5.5 12 5.5s7.5 3 7.5 9.5z', 0.4) + o('M12 5.5V2M3.5 15h17M5.5 15.5c-.3 2.5 0 4.2 1 6M18.5 15.5c.3 2.5 0 4.2-1 6M12 8v7') + dot(12, 2.2, 1.2),

  // 던전·돌발 사건
  d_turtle: t('M4 13.5c0-4 3.400-7 7.500-7s7.500 3 7.500 7z') + o('M7.500 7.800 9.500 3.500l2.200 2.600L13.500 4l2 3.600M3 13.500h17M6.500 13.500 5.500 18M16 13.500l1 4.500M19 11.500c1.800-.6 3 .2 3 1.500s-1.200 1.800-3 1.200') + s('M10.900 9h1.700v3.200h-1.700z'),
  d_temple: t('M7 17.5V10a5 5 0 0 1 10 0v7.5z') + o('M5.5 17.5h13M12 5V2.5M7 13h10M10.5 9.5h3') + s('M10.5 19h3v2h-3z') + o('M19.5 6.5c1.5 2 1.5 4.5 0 6.5M4.5 6.5c-1.5 2-1.5 4.5 0 6.5', 1.4),
  d_palace: hanok + o('M2 18.7c1.7-1.5 3.3-1.5 5 0s3.3 1.5 5 0 3.3-1.5 5 0 3.3 1.5 5 0M4.5 21.7c1.7-1.2 3.3-1.2 5 0s3.3 1.2 5 0 3.3-1.2 5 0', 1.6),
  d_sky: t('M4 20.5c1.500-3 4-4 6-3.200 1.200-2.300 4.800-2.300 6 0 2-.800 3.500.2 4 3.200z', 0.4) + o('M12 16V9.500M10.500 14.500l3-1.500M10.500 12l3-1.500') + s('M7.500 3.200a3.100 3.100 0 1 1 0 6.200 3.100 3.100 0 0 1 0-6.200z') + s('M18.900 9.400a3.300 3.300 0 1 1 .3-6.300 3.900 3.900 0 0 0-.3 6.300z'),
  d_fortress: t('M3 20.5v-10h3V8h3v2.5h6V8h3v2.5h3v10z', 0.4) + o('M9.5 20.5V17a2.5 2.5 0 0 1 5 0v3.5M12 1.2v6M9.4 2.7l5.2 3M14.6 2.7l-5.2 3', 1.5),
  magpie: t('M12.500 13C10 8 6 4.500 1.500 4c.5 5 3.500 9 8 11zM13 13c1-5.500 4.500-9 9-10-.2 5-2.500 9-6 11z', 0.45) + o('M9.500 15c-3 2-5 4-7 6.500 3-.5 5.500-1.200 8-3M9.500 15c1.500-2 4-2.800 6.500-1.700 1.300.5 2.200 1.200 3 .6l3 .9-3 .9c-1 2.200-3.500 3.500-6 3.300-1.500-.1-3-.6-3.500-4zM12.500 13C10 8 6 4.500 1.500 4c.5 5 3.500 9 8 11M13 13c1-5.500 4.500-9 9-10-.2 5-2.500 9-6 11') + s('M18.300 13.700h.9v.9h-.9z'),
  hamji: t('M2 12.500h20c-.4 5-3.600 8-7 8H9c-3.400 0-6.600-3-7-8z', 0.45) + o('M2 12.500h20c-.4 5-3.600 8-7 8H9c-3.400 0-6.600-3-7-8zM1.500 12.500h21') + [[7, 9.800], [12, 9.800], [17, 9.800], [9.500, 5.800], [14.500, 5.800]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.500" ry="1.900" fill="currentColor" stroke="none"/>`).join(''),
  dongajul: o('M4 3c1 5 3 6.500 8 9s7 4 8 9M20 3c-1 5-3 6.500-8 9s-7 4-8 9', 3) + '<ellipse cx="12" cy="12" rx="3.600" ry="2.900" fill="currentColor" stroke="none"/>',
  boat: t('M2.5 15.5h19c-.8 3.2-2.6 5-5 5h-9c-2.4 0-4.2-1.8-5-5z', 0.45) + o('M10.5 15.5V2.5M5 5c3.5-.8 7.5-.8 11 0-.9 2.6-.9 5.2 0 7.8-3.5-.7-7.5-.7-11 0 .9-2.6.9-5.2 0-7.8zM4.6 8.9h11.3'),
  d_forge: g('translate(0 2.5)', anvil) + o('M9 6.5C8 5 10 4 9 2M13 6.5c-1-1.5 1-2.5 0-4.5', 1.5),

  // 가호
  b_shell: t('M12 2.5l8 4.7v9.6l-8 4.7-8-4.7V7.2z', 0.24) + o('M12 7.5l4 2.3v4.5l-4 2.3-4-2.3V9.8zM12 2.5v5M20 7.2l-4 2.6M20 16.8l-4-2.5M12 21.5v-4.9M4 16.8l4-2.5M4 7.2l4 2.6', 1.5),
  b_fang: s('M4 3.5c3-1 5-1 7 0-.3 7-1.8 12.5-4.3 17C5 15.5 4 10 4 3.5zM20 3.5c-3-1-5-1-7 0 .3 7 1.8 12.5 4.3 17C19 15.5 20 10 20 3.5z'),
  b_wind: swirl,
  b_blood: s(drop),
  b_boil: t('M4 11.5h16v4c0 3.5-2.5 5.5-6 5.5h-4c-3.5 0-6-2-6-5.5z', 0.45) + o('M2.5 11.5h19M2.5 14.5h1.5M20 14.5h1.5') + dot(8, 7.5, 1.5) + dot(12.5, 4.5, 1.9) + dot(16, 8, 1.2),
  b_heaven: s('M12 3a5 5 0 0 1 5 5H7a5 5 0 0 1 5-5z') + o('M12 .9v.3M4.8 3.8l1.3 1.2M19.2 3.8l-1.3 1.2') + t('M5.5 19.5a3.7 3.7 0 0 1 .3-7.4 6.3 6.3 0 0 1 11.9.5 3.5 3.5 0 0 1 .5 6.9z', 0.4),
  b_craft: t('M12 20.5L2.8 9.5C7.5 3.5 16.5 3.5 21.2 9.5z', 0.3) + o('M12 20.5L7.2 6.2M12 20.5l4.8-14.3M12 20.5V5', 1.3) + dot(12, 20.5, 1.3),
  b_fist: g('translate(-3 3.5) scale(.72)', fist, 0.45) + g('translate(7.2 -.5) scale(.76)', fist),
  b_hunter: ring(12, 12, 9) + g('translate(5 4.6) scale(.58)', paw) + o('M12 .9v3.3M12 19.8v3.3M.9 12h3.3M19.8 12h3.3', 1.7),
  b_spring: g('translate(6 -.5) scale(.5)', s(drop)) + `<ellipse cx="12" cy="17" rx="9.5" ry="4.3"/><ellipse cx="12" cy="17" rx="5" ry="1.9" stroke-width="1.4"/>`,
  b_thunder: paper + g('translate(4.8 4.8) scale(.6)', s(bolt)),
  b_foxfire: g('translate(5.3 -.5) scale(.6)', s(flame)) + g('translate(-.5 9) scale(.5)', s(flame), 0.7) + g('translate(13 9) scale(.5)', s(flame), 0.7),
  b_burst: s('M12 1.5l2.3 6 5-3.5-2.3 5.8 6 2.2-6 2.2 2.3 5.8-5-3.5-2.3 6-2.3-6-5 3.5L7 14.2l-6-2.2 6-2.2L4.7 4l5 3.5z'),
  b_finisher: gat,
  b_insight: g('translate(0 2.5)', eye) + o('M12 1.5v3M5 3.5l1.5 2.5M19 3.5l-1.5 2.5'),
  b_thorn: t('M3 18.5c0-6 4-10 9-10s9.5 4 9.5 10z', 0.35) + o('M5 12L2.5 8.5M8.2 9.5L6.5 5M12 8.5v-5M15.8 9.5L17.5 5M19 12.5l2.5-3.5M3 18.5h18.5') + dot(7, 15, 1.1),
  b_harvest: t('M5 9C8.5 2.5 17 1.5 21.5 7.5 16 5.5 11 6.5 8 11z', 0.7) + o('M6.3 10.2l3 4.3M8 12.5L4 21.5', 2.3),
  b_phoenix: feather,
  p_body: s('M5.2 21.8c-1.5-.3-2.5-1.5-2.3-2.9-1.5-.7-1.7-2.8-.3-3.8 1-.7 2.3-.5 3.2.3L15.3 6c-.8-1-.9-2.2-.2-3.2 1.1-1.3 3-1.1 3.8.4 1.5-.1 2.7.9 2.9 2.3.2 1.8-1.4 3-3.1 2.6L9.2 17.6c.6 1.8-1.4 4.7-4 4.2z'),
};

// 같은 그림을 나눠 쓰는 이름들
const ALIAS = {
  b_might: 'fist', b_vigor: 'insam', b_hawk: 'ar_hawk', b_gale: 'tornado',
  p_might: 'fist', p_keen: 'eye', p_spirit: 'flame', p_breath: 'b_wind',
  e_raid: 'boss', e_gold: 'coin', e_seal: 'geumjul',
  s_weapon: 'c_swordsman', s_head: 'gat', s_face: 'mask', s_body: 'jeogori', s_back: 'cape', s_feet: 'kkotsin', s_acc: 'norigae',
  n_elder: 'gat', n_ferry: 'boat', n_tavern: 'gourd', n_smith: 'anvil', n_merchant: 'shop', n_trader: 'scales', n_villager_f: 'herb', n_fisher: 'hook', n_warrior: 'helm', n_shaman: 'b_craft', n_tailor: 'sew', n_groom: 'horse', n_magpie_kid: 'magpie', n_tteok: 'hamji', n_ropeman: 'dongajul',
};

export const hasMark = (name) => Object.hasOwn(M, name) || (Object.hasOwn(ALIAS, name) ? hasMark(ALIAS[name]) : hasUiIcon(name));
export function mark(name, cls = 'sym') {
  const key = Object.hasOwn(ALIAS, name) ? ALIAS[name] : name;
  if (!Object.hasOwn(M, key)) return uiIcon(key, cls);
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${M[key]}</svg>`;
}
export const MARKS = [...Object.keys(M), ...Object.keys(ALIAS)];
