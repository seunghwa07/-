// 👑 보스 유물 전용 아이콘 · 어두운 금속 몸체 + 보스 색 네온 발광 · 유물마다 능력의 모양이 들어 있어요
// relicSvg(id, 색, 고유번호) → <svg> 문자열 (없는 유물이면 '' 이라 이모티콘을 그대로 써요)
const relicSvg = (() => {
  const hx = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim()); const v = m ? parseInt(m[1], 16) : 0xffd36b; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  const mix = (h, t, w) => { const a = hx(h), b = hx(t); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * w).toString(16).padStart(2, '0')).join(''); };
  const O = 'rgba(10,12,30,.4)', ST = '#9aa6c2';   // O: 테두리(거의 검정) · ST: 강철 선
  const COL = { r_grove: '#6dff9a', r_sand: '#ffc24d', r_glacier: '#8fe6ff', r_flame: '#ff6a3d', r_storm: '#7df3ff', r_steel: '#b9c8ff', r_abyss: '#b98cff', r_serpent: '#3dffb0', r_witch: '#a6ff3d', r_neon: '#ff3dd8', r_kraken: '#2e8bff', r_sakura: '#ff8ac8', r_grave: '#8affd0', r_ruins: '#ffb35a', r_sky: '#ffe6a0', r_reaper: '#ff5fd0', r_blast: '#ff7a45', r_burst: '#ff3d8b', r_star: '#ffe97a', r_barrage: '#8fb0ff' };
  const build = (c, u) => {
    const M = `url(#${u}m)`, Md = `url(#${u}d)`, F = `url(#${u}f)`, L = mix(c, '#ffffff', .7);
    const sh = (d, f, sw = 2) => `<path d="${d}" fill="${f}" stroke="${O}" stroke-width="${sw * .6}" stroke-linejoin="round"/>`;
    const ci = (x, y, r, f, sw = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${sw ? O : 'none'}" stroke-width="${sw * .6}"/>`;
    const hl = (d, o = .55) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="1.2" stroke-linecap="round"/>`;
    const ln = (d, w, col) => `<path d="${d}" fill="none" stroke="${O}" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    // 네온 선: 번지는 빛 + 색 선 + 하얀 심
    const ng = (d, w = 2, extra = '') => `<g filter="url(#${u}n)"><path d="${d}" fill="none" stroke="${c}" stroke-width="${w + 2.2}" stroke-opacity=".35" stroke-linecap="round" stroke-linejoin="round" ${extra}/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="${Math.max(.6, w * .34)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/></g>`;
    // 네온 면: 빛나는 색 면 + 밝은 속
    const nf = (d, inner) => `<g filter="url(#${u}n)"><path d="${d}" fill="${c}" stroke="${L}" stroke-width="1.2" stroke-linejoin="round"/>${inner ? `<path d="${inner}" fill="#fff" fill-opacity=".9"/>` : ''}</g>`;
    const nc = (x, y, r) => `<g filter="url(#${u}n)"><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * .45}" fill="#fff"/></g>`;
    return { M, Md, F, L, sh, ci, hl, ln, ng, nf, nc, c };
  };
  const I = {
    // 🌳 가시 · 재생 : 가시 돋친 금속 줄기 + 빛나는 잎맥
    r_grove: P => P.sh('M29 36 H35 L37 52 H27Z', P.M) + P.ng('M26 52 C20 54 16 57 11 57 M38 52 C44 54 48 57 53 57 M32 52 V60', 2.2) +
      P.sh('M32 6 C46 12 48 28 32 38 C16 28 18 12 32 6Z', P.Md) + P.sh('M32 36 C18 36 8 28 8 16 C20 16 30 22 32 36Z', P.Md) + P.sh('M32 36 C46 36 56 28 56 16 C44 16 34 22 32 36Z', P.Md) +
      P.ng('M32 10 V34 M31 34 C24 30 17 24 12 18 M33 34 C40 30 47 24 52 18', 1.8) + P.sh('M27 42 L21 40 L27 46Z', P.M, 1.4) + P.sh('M37 44 L43 42 L37 48Z', P.M, 1.4) + P.nc(32, 36, 2.4),
    // 🦂 곡사 · 먼 거리 : 금속 마디 꼬리 + 네온 독침 + 곡사 궤적
    r_sand: P => P.ng('M6 58 Q30 24 58 56', 1.2, 'stroke-dasharray="2 4"') + [[14, 50, 6.5], [11, 39, 6], [15, 28, 5.6], [24, 19, 5.2], [35, 15, 4.8], [45, 18, 4.4], [51, 26, 4]].map(([x, y, r]) => P.ci(x, y, r, P.M)).join('') +
      [[14, 50], [11, 39], [15, 28], [24, 19], [35, 15], [45, 18]].map(([x, y]) => P.hl(`M${x - 2} ${y - 2} L${x + 1} ${y - 3}`, .7)).join('') + P.nf('M44 29 L56 29 L50 48Z', 'M48 31 L52 31 L50 38Z') + P.nc(50, 55, 3),
    // 🧊 빙결 : 금속 얼음 결정 + 네온 서리 무늬
    r_glacier: P => P.sh('M8 34 L15 26 L18 48 L11 50Z', P.Md) + P.sh('M56 34 L49 26 L46 48 L53 50Z', P.Md) + P.sh('M32 4 L46 16 L46 46 L32 60 L18 46 L18 16Z', P.Md) + `<path d="M32 4 L18 16 L18 46 L32 60Z" fill="#fff" fill-opacity=".14"/>` +
      P.ng('M32 4 L46 16 L46 46 L32 60 L18 46 L18 16Z', 1.6) + P.ng('M32 20 V44 M22 26 L42 38 M42 26 L22 38 M32 20 L29 23 M32 20 L35 23 M32 44 L29 41 M32 44 L35 41', 1.6) + P.nc(32, 32, 2.6),
    // 🔥 불길 : 금속 화로 + 타오르는 네온 불꽃
    r_flame: P => P.sh('M18 47 H46 L42 59 H22Z', P.M) + P.sh('M14 43 H50 V48 H14Z', P.Md) + P.ng('M20 52 H44', 1.4) +
      P.nf('M32 3 C36 15 49 20 49 33 C49 41 42 44 32 44 C22 44 15 41 15 33 C15 25 22 22 24 13 C28 17 30 10 32 3Z', 'M32 22 C35 29 41 31 41 36 C41 40 37 42 32 42 C27 42 23 40 23 36 C23 31 29 29 32 22Z') + P.nc(54, 18, 1.8) + P.nc(10, 24, 1.5) + P.nc(50, 8, 1.2),
    // ⚡ 전기장 · 바람 : 금속 나침반 고리 + 네온 번개
    r_storm: P => P.ci(32, 32, 22, '#0d1224', 0) + `<circle cx="32" cy="32" r="22" fill="none" stroke="${O}" stroke-width="6"/><circle cx="32" cy="32" r="22" fill="none" stroke="${ST}" stroke-width="4.5"/>` + P.ng('M32 14 A18 18 0 0 1 50 32 M32 50 A18 18 0 0 1 14 32', 1.4) +
      P.sh('M32 2 L37 13 H27Z', P.M, 1.6) + P.sh('M32 62 L37 51 H27Z', P.M, 1.6) + P.sh('M2 32 L13 27 V37Z', P.M, 1.6) + P.sh('M62 32 L51 27 V37Z', P.M, 1.6) +
      P.nf('M37 9 L22 35 H31 L26 55 L44 28 H34Z') + P.ng('M10 18 L17 22 L12 27 M54 46 L47 42 L52 37', 1.2),
    // 🗿 묵직함 · 체력 : 두꺼운 금속 장갑판 + 네온 이음선 + 코어
    r_steel: P => P.sh('M32 3 L56 11 V32 C56 48 45 56 32 61 C19 56 8 48 8 32 V11Z', P.M, 2.2) + P.sh('M32 9 L50 15 V32 C50 44 42 50 32 55 C22 50 14 44 14 32 V15Z', P.Md) + `<path d="M32 9 L50 15 V32 C50 44 42 50 32 55Z" fill="#000" fill-opacity=".28"/>` +
      P.ng('M32 11 V30 M16 28 H48 M32 40 V52', 1.8) + P.sh('M32 20 L41 25 V35 L32 40 L23 35 V25Z', P.M, 1.8) + P.nc(32, 30, 4.4) + [[17, 17], [47, 17], [17, 40], [47, 40]].map(([x, y]) => P.ci(x, y, 1.9, '#cdd6ee', 1)).join(''),
    // 🌀 중력 : 블랙홀 + 금속 강착 고리 + 네온 소용돌이
    r_abyss: P => `<g transform="rotate(-22 32 32)"><ellipse cx="32" cy="32" rx="27" ry="9.5" fill="none" stroke="${O}" stroke-width="5.6"/><ellipse cx="32" cy="32" rx="27" ry="9.5" fill="none" stroke="${ST}" stroke-width="4"/></g>` +
      P.ci(32, 32, 14, '#04030a', 0) + P.ng('M32 32 C36 28 42 33 38 39 C32 46 22 40 24 31 C26 21 40 18 46 27', 1.8) + `<circle cx="32" cy="32" r="14" fill="none" stroke="${P.c}" stroke-width="1.6" stroke-opacity=".9"/>` +
      `<g transform="rotate(-22 32 32)"><path d="M5 32 A27 9.5 0 0 0 59 32" fill="none" stroke="${O}" stroke-width="5.6"/><path d="M5 32 A27 9.5 0 0 0 59 32" fill="none" stroke="${ST}" stroke-width="4"/></g>` + P.ng('M10 36 C20 44 44 44 54 36', 1.2) + P.nc(32, 32, 2.6),
    // 🐍 추적 : 금속 뱀 + 머리를 조준하는 네온 록온 표시
    r_serpent: P => P.ln('M12 51 C19 59 41 58 45 47 C49 36 20 36 20 27 C20 18 32 17 38 20', 8, '#7e8aa8') + `<path d="M12 51 C19 59 41 58 45 47 C49 36 20 36 20 27 C20 18 32 17 38 20" fill="none" stroke="${O}" stroke-width="8" stroke-dasharray="1 6" opacity=".6"/>` + P.ng('M14 50 C20 56 40 55 43 47', 1.2) +
      P.sh('M36 21 C37 13 51 12 53 20 C51 27 38 27 36 21Z', P.M) + P.nc(46, 18, 2.6) + `<path d="M58 20 H63" stroke="${P.c}" stroke-width="1.5"/>` + P.ng('M46 6 A12 12 0 0 1 58 18 M58 22 A12 12 0 0 1 46 31 M42 31 A12 12 0 0 1 34 20 M34 16 A12 12 0 0 1 42 7', 1.4) + P.ng('M46 2 V6 M62 18 H58 M46 34 V30 M30 18 H34', 1.2),
    // 🧙 흡혈 · 생명 : 금속 솥 + 네온 독액과 떨어지는 방울
    r_witch: P => P.sh('M10 28 H54 C54 47 44 56 32 56 C20 56 10 47 10 28Z', P.Md) + P.sh('M18 55 L14 62 H21Z', P.Md, 1.6) + P.sh('M46 55 L50 62 H43Z', P.Md, 1.6) + P.hl('M16 34 C17 44 21 50 27 53', .4) + P.ng('M13 37 H51', 1.2) +
      `<ellipse cx="32" cy="28" rx="22" ry="6" fill="${P.M}" stroke="${O}" stroke-width="2"/><g filter="url(#${P.u}n)"><ellipse cx="32" cy="28.5" rx="17.5" ry="3.8" fill="${P.c}"/><ellipse cx="29" cy="28" rx="8" ry="1.5" fill="#fff" fill-opacity=".7"/></g>` +
      P.ng('M24 20 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M38 13 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', 1.4) + P.nf('M45 8 C47 12 49 14 49 17 C49 19 47 20.5 45 20.5 C43 20.5 41 19 41 17 C41 14 43 12 45 8Z'),
    // 🤖 레이저 : 금속 회로 칩 + 네온 렌즈와 뻗는 레이저
    r_neon: P => [18, 28, 38, 48].map(v => `<rect x="${v - 1.6}" y="7" width="3.2" height="8" fill="${ST}" stroke="${O}" stroke-width=".6"/><rect x="${v - 1.6}" y="49" width="3.2" height="8" fill="${ST}" stroke="${O}" stroke-width=".6"/><rect x="7" y="${v - 1.6}" width="8" height="3.2" fill="${ST}" stroke="${O}" stroke-width=".6"/>`).join('') +
      P.sh('M17 14 H47 Q50 14 50 17 V47 Q50 50 47 50 H17 Q14 50 14 47 V17 Q14 14 17 14Z', P.Md, 2.4) + P.ng('M19 22 H26 V19 M19 42 H26 V46 M30 18 V24 M45 20 H38 V25 M45 44 H38 V40', 1.2) + `<circle cx="32" cy="32" r="9.5" fill="${O}" stroke="${ST}" stroke-width="2"/>` + P.nc(32, 32, 5.5) +
      P.ng('M38 32 H62', 2.6) + P.nc(61, 32, 2.2),
    // 🐙 물웅덩이 · 회복 : 금속 먹물 방울 + 네온 물결
    r_kraken: P => P.ng('M10 58 C20 61 44 61 54 58', 1.4) + P.ng('M18 61.5 C26 63.5 38 63.5 46 61.5', 1) + P.sh('M32 3 C43 18 52 27 52 38 C52 50 43 57 32 57 C21 57 12 50 12 38 C12 27 21 18 32 3Z', P.Md) + P.hl('M21 36 C21 44 25 50 31 51', .45) +
      P.ng('M32 3 C43 18 52 27 52 38 C52 50 43 57 32 57 C21 57 12 50 12 38 C12 27 21 18 32 3Z', 1.6) + P.ng('M24 38 C24 32 30 30 32 24 C34 30 40 32 40 40', 1.6) + P.ng('M17 53 C10 53 7 59 12 61 C16 62 17 57 13 57 M47 53 C54 53 57 59 52 61 C48 62 47 57 51 57', 1.6) + P.nc(32, 41, 3),
    // ⚔️ 저격 : 금속 검날 + 네온 날 · 조준 원 + 네온 벚꽃
    r_sakura: P => `<g transform="rotate(45 32 32)">` + P.sh('M28 44 V13 L32 2 L36 13 V44Z', '#e4ebfa') + `<path d="M32 2 L36 13 V44 H32Z" fill="#8d9bbb"/>` + P.ng('M32 6 V42', 1.4) + P.sh('M23 44 H41 L39 48 H25Z', P.Md, 1.8) + P.sh('M28 48 H36 V60 H28Z', '#1d2036') + [51, 54.5, 58].map(y => `<path d="M29 ${y} L35 ${y + 1.8}" stroke="${P.c}" stroke-width="1.3"/>`).join('') + `</g>` +
      P.ng('M52 4 A8 8 0 1 0 52 20 A8 8 0 1 0 52 4 M52 1 V5 M52 19 V23 M44 12 H48 M56 12 H60', 1.2) +
      [0, 72, 144, 216, 288].map(r => `<ellipse cx="17" cy="46" rx="3.6" ry="6" fill="${P.c}" stroke="${P.L}" stroke-width="1" transform="rotate(${r} 17 49) translate(0 -3)" filter="url(#${P.u}n)"/>`).join('') + P.ci(17, 49, 2.2, '#fff', 0),
    // 🏮 그림자 · 처치 회복 : 금속 등 + 네온 유령 불꽃
    r_grave: P => P.ng('M28 12 C24 8 30 5 27 1 M36 12 C40 8 34 5 37 1', 1.1) + `<path d="M24 14 C24 4 40 4 40 14" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/><path d="M24 14 C24 4 40 4 40 14" fill="none" stroke="${ST}" stroke-width="2.6" stroke-linecap="round"/>` +
      P.sh('M19 21 L26 12 H38 L45 21Z', P.M) + P.sh('M21 21 H43 L41 50 H23Z', '#0a1420', 2.2) + `<ellipse cx="32" cy="36" rx="14" ry="15" fill="${P.c}" opacity=".16" filter="url(#${P.u}n)"/>` +
      P.nf('M32 22 C37 29 40 33 40 39 C40 44 36 47 32 47 C28 47 24 44 24 39 C24 33 28 29 32 22Z') + `<ellipse cx="29.5" cy="38" rx="1.6" ry="2.4" fill="${O}"/><ellipse cx="34.5" cy="38" rx="1.6" ry="2.4" fill="${O}"/><path d="M29.5 43 Q32 45 34.5 43" stroke="${O}" stroke-width="1.2" fill="none"/>` +
      `<path d="M26 21 V50 M38 21 V50" stroke="${O}" stroke-width="1.8"/><path d="M26 21 V50 M38 21 V50" stroke="${ST}" stroke-width="1"/>` + P.sh('M18 50 H46 V55 H18Z', P.M) + P.sh('M23 55 H41 L38 59 H26Z', P.Md, 1.6),
    // ⚙️ 산탄 · 체력 : 금속 톱니 + 네온 심장 코어 + 흩어지는 작은 폭탄
    r_ruins: P => [0, 45, 90, 135].map(r => `<rect x="27" y="4" width="10" height="56" rx="2.2" fill="${P.M}" stroke="${O}" stroke-width="2" transform="rotate(${r} 32 32)"/>`).join('') + P.ci(32, 32, 19.5, P.M) + P.ci(32, 32, 14.5, '#0c0f1e', 2) + P.ng('M32 46 C19 38 22 24 28 25 C30 25 32 27 32 29 C32 27 34 25 36 25 C42 24 45 38 32 46Z', 1.8) + P.nc(32, 33, 3) +
      P.ci(10, 10, 3.6, P.Md, 1.4) + P.nc(10, 10, 1.4) + P.ci(54, 10, 3.6, P.Md, 1.4) + P.nc(54, 10, 1.4) + P.ci(54, 54, 3.6, P.Md, 1.4) + P.nc(54, 54, 1.4) + P.ci(10, 54, 3.6, P.Md, 1.4) + P.nc(10, 54, 1.4),
    // 🪶 바람 무시 · 곡사 : 금속 깃날 + 네온 가장자리 + 바람 줄기
    r_sky: P => P.ng('M3 22 H17 M2 30 H12 M4 38 H15', 1.4) + P.sh('M56 6 C38 6 20 18 14 52 C32 50 54 36 56 6Z', P.Md) + `<path d="M56 6 C50 10 40 16 34 24 C27 33 19 42 14 52 C23 51 31 48 38 43 C47 36 54 24 56 6Z" fill="#fff" fill-opacity=".14"/>` +
      P.ng('M56 6 C38 6 20 18 14 52 C32 50 54 36 56 6Z', 1.5) + `<path d="M15 58 L52 11" stroke="${O}" stroke-width="4.2" stroke-linecap="round"/><path d="M15 58 L52 11" stroke="${ST}" stroke-width="2.6" stroke-linecap="round"/>` + P.ng('M24 46 L34 44 M30 38 L40 34 M36 30 L45 25 M42 22 L48 18', 1.2) + P.nc(14, 58, 2),
    // 🌙 그림자 · 처치 회복 : 금속 낫 자루 + 네온 베는 날 + 영혼 불씨
    r_reaper: P => P.ln('M10 60 L36 13', 3.4, '#6f7a96') + P.sh('M35 14 C48 3 62 13 61 33 C56 21 46 18 33 22Z', P.M) + P.ng('M36 16 C47 8 57 14 59 28', 2) + P.sh('M31 20 L40 23 L36 29 L28 25Z', P.Md, 1.6) + P.nc(35, 14, 3.4) +
      P.nf('M14 7 C8 8 5 14 8 20 C9 14 12 11 18 11 C17 9 16 8 14 7Z') + P.nc(24, 26, 1.6) + P.nc(8, 34, 1.4) + P.nc(21, 40, 1.2),
    // 💣 폭발 : 금속 폭탄 + 네온 심지 불꽃
    r_blast: P => P.ci(28, 40, 18, P.M) + P.ci(28, 40, 13, '#0c0f1e', 2) + P.ng('M28 30 C36 32 39 38 37 47', 1.6) + P.sh('M23 19 H33 L31 24 H25Z', P.Md, 1.6) + P.ln('M30 19 C33 12 41 12 44 6', 2.4, '#9aa6c2') + P.nc(46, 5, 3.4) + P.ng('M52 10 L58 8 M54 16 L60 17 M49 0 L50 -3', 1.2) + P.nc(28, 40, 3.2),
    // 🎇 파열 : 가시 기뢰 + 네온 코어
    r_burst: P => [0, 45, 90, 135, 180, 225, 270, 315].map(r => `<path d="M32 4 L36 18 H28Z" fill="${P.M}" stroke="${O}" stroke-width="1.2" stroke-linejoin="round" transform="rotate(${r} 32 32)"/>`).join('') + P.ci(32, 32, 15, P.M) + P.ci(32, 32, 10.5, '#0c0f1e', 2) + P.ng('M32 24 V40 M24 32 H40', 1.8) + P.nc(32, 32, 4),
    // ⭐ 별빛 : 금속 별 + 네온 가장자리
    r_star: P => P.sh('M32 3 L38.5 25.5 L61 32 L38.5 38.5 L32 61 L25.5 38.5 L3 32 L25.5 25.5Z', P.M) + `<path d="M32 3 L38.5 25.5 L32 32Z M32 61 L25.5 38.5 L32 32Z" fill="#fff" fill-opacity=".14"/>` + P.ng('M32 10 L36.500 27.500 L54 32 L36.500 36.500 L32 54 L27.500 36.500 L10 32 L27.500 27.500Z', 1.5) + P.nc(32, 32, 4) + P.nc(51, 12, 1.8) + P.nc(13, 52, 1.6),
    // ✈️ 폭격 : 금속 미사일 + 네온 불꽃
    r_barrage: P => P.sh('M32 3 C41 12 41 30 39 44 H25 C23 30 23 12 32 3Z', '#e4ebfa') + `<path d="M32 3 C41 12 41 30 39 44 H32Z" fill="#8d9bbb"/>` + P.sh('M25 34 L14 50 L25 46Z', P.Md, 1.6) + P.sh('M39 34 L50 50 L39 46Z', P.Md, 1.6) + P.ng('M32 10 V40', 1.4) + P.nf('M27 46 L32 61 L37 46Z') + P.nc(32, 22, 3.2),
  };
  return (id, col, uid) => {
    const f = I[id]; if (!f) return '';
    const c = col || COL[id] || '#ffd36b', P = build(c, uid); P.u = uid;
    return `<svg class="ri" viewBox="0 0 64 64" aria-hidden="true"><defs>` +
      `<linearGradient id="${uid}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f5ff"/><stop offset=".32" stop-color="#aab5d0"/><stop offset=".62" stop-color="#5d6988"/><stop offset="1" stop-color="#2a3150"/></linearGradient>` +
      `<linearGradient id="${uid}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6c7896"/><stop offset=".45" stop-color="#2d3550"/><stop offset="1" stop-color="#10142a"/></linearGradient>` +
      `<filter id="${uid}n" filterUnits="userSpaceOnUse" x="-12" y="-12" width="88" height="88"><feGaussianBlur stdDeviation="1.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${f(P)}</svg>`;
  };
})();

// 뱃지 틀: 어두운 금속 육각 + 유물 색 네온 테두리 (아이콘과 같은 재질로 맞춰요)
const relicHex = (id, col, uid) => {
  const COLS = { r_grove: '#6dff9a', r_sand: '#ffc24d', r_glacier: '#8fe6ff', r_flame: '#ff6a3d', r_storm: '#7df3ff', r_steel: '#b9c8ff', r_abyss: '#b98cff', r_serpent: '#3dffb0', r_witch: '#a6ff3d', r_neon: '#ff3dd8', r_kraken: '#2e8bff', r_sakura: '#ff8ac8', r_grave: '#8affd0', r_ruins: '#ffb35a', r_sky: '#ffe6a0', r_reaper: '#ff5fd0', r_blast: '#ff7a45', r_burst: '#ff3d8b', r_star: '#ffe97a', r_barrage: '#8fb0ff' };
  const c = col || COLS[id]; if (!c) return '';
  const hp = (r, k = 50) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return (k + r * Math.cos(a)).toFixed(1) + ',' + (k + r * Math.sin(a)).toFixed(1); }).join(' ');
  const dots = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i - Math.PI / 2; return `<circle cx="${(50 + 46 * Math.cos(a)).toFixed(1)}" cy="${(50 + 46 * Math.sin(a)).toFixed(1)}" r="1.9" fill="${c}"/>`; }).join('');
  return `<svg class="hx" viewBox="0 0 100 100"><defs><linearGradient id="${uid}fm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9e1f5"/><stop offset=".4" stop-color="#7b87a6"/><stop offset=".75" stop-color="#3a4262"/><stop offset="1" stop-color="#1c2140"/></linearGradient><radialGradient id="${uid}fg" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="${c}" stop-opacity=".5"/><stop offset=".7" stop-color="${c}" stop-opacity=".1"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><filter id="${uid}fn" filterUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
    `<polygon points="${hp(49)}" fill="url(#${uid}fm)" stroke="rgba(8,10,24,.5)" stroke-width="1" stroke-linejoin="round"/><polygon points="${hp(43)}" fill="#0b0e22" stroke="rgba(0,0,0,.4)" stroke-width=".8" stroke-linejoin="round"/><polygon points="${hp(43)}" fill="url(#${uid}fg)"/>` +
    `<g filter="url(#${uid}fn)"><polygon points="${hp(40)}" fill="none" stroke="${c}" stroke-width="3.6" stroke-opacity=".3" stroke-linejoin="round"/><polygon points="${hp(40)}" fill="none" stroke="${c}" stroke-width="1.7" stroke-linejoin="round"/>${dots}</g><polygon points="${hp(40)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".55" stroke-linejoin="round"/></svg>`;
};
