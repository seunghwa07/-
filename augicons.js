// 🎖️ 증강 뱃지: 보스 유물 뱃지와 같은 어두운 금속 + 네온 테두리 · augSvg(id) → <svg> 문자열
// 틀 = 등급 · 가운데 = 첫 번째 효과 · 오른쪽 위 = 두 번째 효과 · 아래 = 전용 탱크
const augSvg = (() => {
  const st_ = c => `fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
  const TANK = {
    basic: c => `<circle cx="12" cy="12" r="6.5" ${st_(c)}/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5" ${st_(c)}/><circle cx="12" cy="12" r="1.8" fill="${c}"/>`,
    incendiary: c => `<path d="M12 2.2c.7 4 5.6 6.2 5.6 11.2a5.6 5.6 0 0 1-11.2 0c0-2.3 1-3.8 2.5-5 .2 1.9 1 2.9 2.1 3.3-.9-3.8-.5-6.6 1-9.5z" fill="${c}"/>`,
    cluster: c => `<circle cx="12" cy="6.5" r="3.4" fill="${c}"/><circle cx="6.2" cy="16.5" r="3.4" fill="${c}"/><circle cx="17.8" cy="16.5" r="3.4" fill="${c}"/>`,
    homing: c => `<path d="M5 19L19 5M19 5h-7.5M19 5v7.5" ${st_(c)}/><circle cx="5" cy="19" r="2" fill="${c}"/>`,
    heavy: c => `<circle cx="11.5" cy="14" r="7.6" fill="${c}"/><path d="M15.5 7.2l3-3.4M19.2 2.6v2.6M16.6 2.4l2.6 1" ${st_(c)}/>`,
    pierce: c => `<path d="M12 1.8l4.3 9.2H7.7z" fill="${c}"/><path d="M8.4 14h7.2M9.4 17.2h5.2M10.4 20.4h3.2" ${st_(c)}/>`,
    laser: c => `<path d="M2.5 12h19" ${st_(c)}/><path d="M12 3.5l3 8.5-3 8.5-3-8.5z" fill="${c}"/>`,
    carpet: c => [6.2, 12, 17.8].map(x => `<path d="M${x - 2.1} 3h4.2v9.4L${x} 16.4l-2.1-4z" fill="${c}"/>`).join('') + `<path d="M3 20.5h18" ${st_(c)}/>`,
    bumper: c => `<circle cx="12" cy="12" r="8.6" ${st_(c)}/><circle cx="9" cy="9" r="2.2" fill="${c}"/><path d="M14.5 15.5a4 4 0 0 0 1.5-2" ${st_(c)}/>`,
    sniper: c => `<circle cx="12" cy="12" r="7.8" fill="none" stroke="${c}" stroke-width="1.5"/><path d="M12 1v8M12 15v8M1 12h8M15 12h8" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="12" r="1.3" fill="${c}"/>`,
    rail: c => `<path d="M2.5 8.5h13M2.5 15.5h13" ${st_(c)}/><path d="M14.5 4l7 8-7 8z" fill="${c}"/>`,
    gravity: c => `<circle cx="12" cy="12" r="9.2" fill="none" stroke="${c}" stroke-width="1.8" stroke-dasharray="3.4 2.6" stroke-linecap="round"/><circle cx="12" cy="12" r="5.2" ${st_(c)}/><circle cx="12" cy="12" r="2.1" fill="${c}"/>`,
    electro: c => `<path d="M13.5 1.8 5 13.5h6L10 22.2l9-12.5h-6z" fill="${c}"/>`,
    grinder: c => `<circle cx="12" cy="12" r="4.2" ${st_(c)}/>` + Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return `<path d="M${(12 + Math.cos(a) * 7).toFixed(2)} ${(12 + Math.sin(a) * 7).toFixed(2)}L${(12 + Math.cos(a) * 10.4).toFixed(2)} ${(12 + Math.sin(a) * 10.4).toFixed(2)}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`; }).join(''),
    frost: c => `<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" ${st_(c)}/><path d="M9.6 4.2L12 6.6l2.4-2.4M9.6 19.8L12 17.4l2.4 2.4" ${st_(c)}/><circle cx="12" cy="12" r="1.8" fill="${c}"/>`,
    vampire: c => `<path d="M12 2C12 2 5.2 9.6 5.2 14.6a6.8 6.8 0 0 0 13.6 0C18.8 9.6 12 2 12 2z" fill="${c}"/>`,
    shadow: c => `<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" ${st_(c)}/><circle cx="15.5" cy="7" r="1.1" fill="${c}"/>`,
    water: c => `<path d="M2.5 8.5c2.2-2.8 4.4-2.8 6.6 0s4.4 2.8 6.6 0 3.2-2 5.8-.2M2.5 15c2.2-2.8 4.4-2.8 6.6 0s4.4 2.8 6.6 0 3.2-2 5.8-.2" ${st_(c)}/>`,
    explosive: c => `<path d="${Array.from({ length: 16 }, (_, k) => { const r = k % 2 ? 5.2 : 10.8, a = (k * 22.5 - 90) * Math.PI / 180; return (k ? 'L' : 'M') + (12 + Math.cos(a) * r).toFixed(2) + ' ' + (12 + Math.sin(a) * r).toFixed(2); }).join('')}Z" fill="${c}"/>`,
    intercept: c => `<path d="M12 2.4l8 3v6.2c0 4.7-3.3 8.4-8 10-4.7-1.6-8-5.3-8-10V5.4z" ${st_(c)}/><path d="M8.4 12l2.6 2.6 4.6-5" ${st_(c)}/>`,
    phoenix: c => `<path d="M12 2.4c.9 3.2 3.4 4.2 3.4 7.6 0 1.4-.5 2.3-1.1 3l5.2-3.2c-.2 4.600-2.700 8-7.500 10.200C7.200 18.800 4.700 15.400 4.500 10.800l5.200 3.200c-.6-.7-1.100-1.600-1.100-3 0-3.400 2.500-4.400 3.400-7.600z" fill="${c}"/>`,
    splitter: c => `<circle cx="12" cy="13" r="5.4" fill="${c}"/><path d="M12 7.6V4.5M15.2 5.2l1.8-1.6" ${st_(c)}/><circle cx="4.2" cy="6" r="1.6" fill="${c}"/><circle cx="20" cy="8.4" r="1.6" fill="${c}"/><circle cx="3.6" cy="17" r="1.6" fill="${c}"/><circle cx="20.4" cy="18" r="1.6" fill="${c}"/>`,
    burster: c => `<circle cx="12" cy="12" r="3.6" fill="${c}"/><path d="M12 2.5v4.2M12 17.3v4.2M2.5 12h4.2M17.3 12h4.2M5.3 5.3l3 3M15.7 15.7l3 3M18.7 5.3l-3 3M8.3 15.7l-3 3" ${st_(c)}/>`,
    element: c => `<circle cx="12" cy="5.6" r="3.2" fill="${c}"/><circle cx="5.6" cy="12" r="3.2" ${st_(c)}/><circle cx="18.4" cy="12" r="3.2" ${st_(c)}/><circle cx="12" cy="18.4" r="3.2" fill="${c}"/>`,
    escalation: c => `<path d="M3 19l6-6 4 4 8-10" ${st_(c)}/><path d="M15 7h6v6" ${st_(c)}/><circle cx="6" cy="6" r="1.6" fill="${c}"/><circle cx="11" cy="4.6" r="1.1" fill="${c}"/>`,
    plasma: c => `<circle cx="5" cy="12" r="3" fill="${c}"/><path d="M9.6 10.6L21.4 4.4v15.2L9.6 13.4z" fill="${c}"/>`,
    cactus: c => `<path d="M10 21.2V5.4a2 2 0 0 1 4 0v15.8z" fill="${c}"/><path d="M10 14.6H7.8a2.4 2.4 0 0 1-2.4-2.4V8.8a1.5 1.5 0 0 1 3 0v2.8H10z" fill="${c}"/><path d="M14 12h1.8a1.6 1.6 0 0 0 1.6-1.6V7.6a1.5 1.5 0 0 1 3 0v2.9a4.3 4.3 0 0 1-4.3 4.3H14z" fill="${c}"/><path d="M3.5 21.6h17" ${st_(c)}/>`,
    swap: c => `<path d="M4 9h13l-3.4-3.4M20 15H7l3.4 3.4" ${st_(c)}/><circle cx="4" cy="9" r="1.6" fill="${c}"/><circle cx="20" cy="15" r="1.6" fill="${c}"/>`,
    mortar: c => `<path d="M3.6 20.4L11.4 7.2l4.2 2.5-7.8 13.2z" fill="${c}" transform="translate(0 -1.4)"/><circle cx="19.2" cy="4.6" r="2.2" fill="${c}"/><path d="M15.2 8.4c1.2-1.6 2.2-2.4 3-2.8" ${st_(c)}/>`,
    echo: c => `<circle cx="4.6" cy="12" r="2.3" fill="${c}"/><path d="M9 7.6a6.4 6.4 0 0 1 0 8.8M13.2 4.6a10.8 10.8 0 0 1 0 14.8M17.6 2a15 15 0 0 1 0 20" ${st_(c)}/>`,
  };
  const S = d => c => `<path d="${d}" ${st_(c)}/>`, F = d => c => `<path d="${d}" fill="${c}"/>`;
  const G = {
    hp: F('M12 21C5 16 2 12 2 8.500C2 3.500 9 2 12 7C15 2 22 3.500 22 8.500C22 12 19 16 12 21Z'),
    heal: F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z'),
    dmg: F('M12 1l2.500 6.500L21 5l-3 6 5 3-6.500 1.500L17 23l-5-5-5 4 .5-6.500L1 14l5-3-3-6 6.500 2.500Z'),
    taken: c => S('M12 2l9 3v6c0 6-4 9.500-9 11-5-1.500-9-5-9-11V5Z')(c) + S('M8 11.500l3 3 5-6')(c),
    fuel: S('M5 21V4h9v17M3 21h13M7 7h5v4H7ZM14 10h3v7a2 2 0 004 0V8l-3-4'),
    rad: c => S('M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3')(c) + `<circle cx="12" cy="12" r="3.500" fill="${c}"/>`,
    area: S('M3 18c3 3 15 3 18 0M6 15c-2-5 3-6 2-11 4 3 3 6 4 7 1-1 1-3 1-4 4 3 7 6 4 9'),
    fireMs: S('M6 2h12M6 22h12M7 2c0 6 5 7 5 10s-5 4-5 10M17 2c0 6-5 7-5 10s5 4 5 10'),
    turns: S('M20 12a8 8 0 11-3-6.200M18 1v5h-5M12 8v5l3 2'),
    bounce: S('M2 5l6 14 5-12 4 8 5-10M17 5h5v5'),
    beam: c => S('M2 8h9M2 16h9M2 12h14')(c) + F('M13 5l10 7-10 7Z')(c),
    wind: S('M2 8h12a3 3 0 10-3-3M2 12h17a3 3 0 11-3 3M2 16h8'),
    aim: c => S('M12 1v6M12 17v6M1 12h6M17 12h6')(c) + `<circle cx="12" cy="12" r="7" ${st_(c)}/>`,
    crit: F('M14 1L4 14h6l-2 9 12-14h-7Z'),
    drain: c => F('M12 2C17 9 19 12 19 15.500a7 7 0 01-14 0C5 12 7 9 12 2Z')(c),
    multi: c => [[6,7],[18,7],[12,17]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${c}"/>`).join(''),
    drill: S('M5 3h14l-7 19ZM7 8l9 3M9 13l5 2'),
    dud: S('M12 2l10 19H2ZM12 9v5M12 17.500v.1'),
    arc: S('M3 12L20 3M3 12h19M3 12l17 9M15 5c3 4 3 10 0 14'),
    push: S('M2 12h13M10 6l6 6-6 6M20 4v16'),
    mound: S('M2 20h20M4 20l6-12 3 5 3-4 5 11'),
    kill: c => S('M5 11a7 7 0 1114 0c0 3-2 3-2 5v3H7v-3c0-2-2-2-2-5ZM10 19v-2M14 19v-2')(c) + F('M8 10h3v3H8ZM13 10h3v3h-3Z')(c),
    nat: S('M3 4h18M5 8h14M8 12h10M9 16h6M12 20h2'),
    relic: F('M2 7l5 4 5-8 5 8 5-4-2 13H4Z'),
    skull: S('M4 4l16 16M20 4L4 20M12 2v3M12 19v3'),
    // ⚡ 궁극기 전용 증강
    ucharge: c => S('M2.500 7.500h16v9h-16ZM18.500 10.500h3v3h-3Z')(c) + F('M11.500 9L8 12.500h3L9.500 16l4.500-4h-3Z')(c),
    umeteor: c => `<circle cx="16.500" cy="7.500" r="4.200" fill="${c}"/>` + S('M13.200 10.800L3 21M10 6.500L4 12.500M17.500 14L11.500 20')(c),
    uburst: c => S('M12 2.500v6M5 5.500l3.500 5M19 5.500l-3.500 5')(c) + [[12, 16.500], [5.500, 19], [18.500, 19]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.600" fill="${c}"/>`).join(''),
    ukeep: c => S('M12 2.500c1 4.500 5.500 6 5.500 10.800a5.500 5.500 0 0 1-11 0c0-2.300 1-3.800 2.300-4.800 0 1.800.9 2.700 2 3C10.300 8.700 10.500 5.700 12 2.500Z')(c) + `<circle cx="12" cy="15" r="2" fill="${c}"/>` + S('M4 21h16')(c),
    uheal: c => S('M12 21C5 16 2 12 2 8.500 2 3.500 9 2 12 7c3-5 10-3.500 10 1.500C22 12 19 16 12 21Z')(c) + S('M12 9v6M9 12h6')(c),
    ustart: c => S('M12 4.500a8.500 8.500 0 1 0 .01 0ZM12 8.500v4l3 1.800M9.500 1.500h5')(c) + F('M19.500 3.500l2 2-2 2Z')(c),
  };
  const ALIAS = { heal: 'heal', regen: 'heal', drain: 'drain', leech: 'drain', crit: 'crit', critX: 'crit', exec: 'kill', killHeal: 'kill', rage: 'dmg', lastStand: 'taken', first: 'crit', far: 'aim', close: 'dmg', thornsR: 'taken', dodge: 'wind', guard: 'taken', windx: 'wind',
    kindDmg: 'kind', dmg: 'dmg', bossDmg: 'dmg', crowdDmg: 'dmg', bossTaken: 'taken', crowdTaken: 'taken', natTaken: 'nat', natKind: 'nat', poolDud: 'nat', shells: 'multi', missiles: 'multi', split: 'multi', dual: 'multi', frags: 'multi', jumbo: 'rad', size: 'rad', drills: 'drill', thru: 'drill',
    spread: 'arc', arc: 'arc', fall: 'aim', grav: 'aim', hitr: 'aim', scope: 'aim', homeLock: 'aim', icptR: 'aim', icptP: 'aim', tickets: 'multi', hiAngle: 'arc', charge0: 'crit', relicFuse: 'relic', shaky: 'dud', vmul: 'wind', rev: 'turns', attr: 'push', ultGain: 'ucharge', ultMul: 'umeteor', ultN: 'uburst', ultKeep: 'ukeep', ultHeal: 'uheal', ultBoost: 'ustart' };
  // 특별한 효과를 먼저 가운데에 둬요 (흔한 탱크 피해 증가는 맨 뒤)
  const ORDER = k => k === 'kindDmg' ? 9 : k === 'relicFuse' ? 8 : ['hp', 'dmg', 'taken', 'fuel', 'rad'].includes(k) ? 5 : 1;
  const RC = { common: '#c9d3f2', rare: '#4dd2ff', epic: '#c06bff', mythic: '#ff3b3b', legendary: '#ffb62e', curse: '#ff4d8a' };
  const TANK_C = '#5dffb0';   // 🎯 탱크 전용 증강: 등급 색 대신 민트 초록 (틀 모양은 그대로 등급)
  const tubeOf = c => { const v = parseInt(c.slice(1), 16); return '#' + [v >> 16 & 255, v >> 8 & 255, v & 255].map(x => Math.round(x + (255 - x) * .72).toString(16).padStart(2, '0')).join(''); };   // 네온 관의 뜨거운 속심: 색을 하얗게 섞어요
  const poly = (n, r, rot = 0, r2 = r) => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 * i / n - Math.PI / 2 + rot, q = i % 2 ? r2 : r; return (50 + q * Math.cos(a)).toFixed(1) + ',' + (50 + q * Math.sin(a)).toFixed(1); }).join(' ');
  const FRAME = { common: k => poly(6, 48 * k), rare: k => poly(8, 48 * k, Math.PI / 8), epic: k => poly(4, 49 * k, 0), mythic: k => poly(10, 49 * k, 0, 39 * k), legendary: k => poly(16, 49 * k, 0, 42 * k), curse: k => poly(6, 48 * k, Math.PI, 40 * k) };
  let n = 0;
  return (id, pool) => {
    const a = (pool || FAUG.byId)[id]; if (!a) return '';
    const r = a.curse ? 'curse' : a.rarity || 'common', c = (a.tank || a.ultOf) && !a.curse && !a.custom ? TANK_C : RC[r], u = 'ag' + (++n), sh = FRAME[r], tube = tubeOf(c);
    const mods = a.mods || (a.lv && a.lv[0]) || {};
    const keys = [...new Set(Object.keys(mods).sort((x, y) => ORDER(x) - ORDER(y)).map(k => ALIAS[k] || (G[k] ? k : null)).filter(Boolean))];
    const tank = (a.tank || (a.ultOf && ((FAUG.byId[a.ultOf] || {}).mods || {}).relicFuse)) && TANK[a.tank || FAUG.byId[a.ultOf].mods.relicFuse];   // 🎖️ 궁극기 능력 전용: 그 속성 포탄 모양
    const main = keys[0] === 'kind' || !keys.length ? null : keys[0];
    const ld = a.mods && (a.mods.load ? TANK[a.mods.load] : a.mods.cxEdit ? TANK[a.mods.cxEdit === 'spec' ? 'sniper' : 'splitter'] : null), glyph = ld || (main ? G[main] : tank || (a.curse ? G.skull : G.dmg));   // 🎛️ 포탄 장전 증강: 장전하는 포탄 모양
    const at = (g, x, y, s, col) => `<g transform="translate(${x - 12 * s} ${y - 12 * s}) scale(${s})">${g(col)}</g>`;
    const chip = (g, x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="#0b0e22" stroke="${c}" stroke-width="2"/>` + at(g, x, y, .7, '#fff');
    const second = keys.find(k => k !== main && k !== 'kind');
    return `<svg class="augb" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f5ff"/><stop offset=".4" stop-color="#7b87a6"/><stop offset=".75" stop-color="#2d3550"/><stop offset="1" stop-color="#aab5d0"/></linearGradient><radialGradient id="${u}g"><stop offset="0" stop-color="${c}" stop-opacity=".6"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><filter id="${u}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
      (r === 'common' ? '' : `<polygon class="rays" points="${poly(24, r === 'legendary' || r === 'curse' ? 68 : r === 'mythic' ? 64 : 60, 0, 30)}" fill="${c}" fill-opacity=".22"/>`) +
      `<polygon points="${sh(1)}" fill="url(#${u})" stroke="#080a18" stroke-linejoin="round"/><polygon points="${sh(.86)}" fill="#0b0e22"/>` +
      `<polygon points="${sh(.77)}" fill="${c}" fill-opacity=".08"/><g filter="url(#${u}f)"><polygon points="${sh(.77)}" fill="none" stroke="${c}" stroke-width="3.6" stroke-opacity=".38" stroke-linejoin="round"/><polygon points="${sh(.77)}" fill="none" stroke="${c}" stroke-width="1.5" stroke-linejoin="round"/></g><polygon points="${sh(.77)}" fill="none" stroke="${tube}" stroke-opacity=".85" stroke-width=".55" stroke-linejoin="round"/>` +
      `<circle cx="50" cy="50" r="27" fill="url(#${u}g)"/><g filter="url(#${u}f)">${at(glyph, 50, 50, 1.9, c)}</g><g opacity=".55">${at(glyph, 50, 50, 1.3, '#fff')}</g>` +
      `<path d="M28 36Q50 20 72 36" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>` +
      (r === 'common' ? '' : poly(6, 45).split(' ').map(p => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" stroke="${c}" stroke-width="1.6"/>`; }).join('')) +
      (main && tank ? chip(tank, 50, 84) : '') + (second ? chip(G[second], 82, 19) : '') + '</svg>';
  };
})();
if (typeof module !== 'undefined') module.exports = augSvg;
