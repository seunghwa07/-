// 🧬 어드벤처 융합 탱크 외형 (보스 특성 16종): 차체에 색·무늬를 입히고 빛 테두리 + 속성 입자를 더해요
'use strict';
(() => {
  // [빛 테두리, 덧칠 색, 덧칠 진하기, 차체 무늬, 뒤쪽 입자, 앞쪽 입자]
  const S = {
    r_grove:   ['#9fdc6a', '#3f7d45', 0.18, 'vine', null, 'leaf'],
    r_sand:    ['#ffc861', '#d9a45b', 0.34, 'dune', 'dust', 'grain'],
    r_glacier: ['#d8f4ff', '#e4f6ff', 0.36, 'frost', null, 'ice'],
    r_flame:   ['#ff5a2a', '#ff5a1f', 0.27, 'crackHot', 'smoke', 'ember'],
    r_storm:   ['#9ff6ff', '#bff4ff', 0.20, 'bolt', null, 'spark'],
    r_steel:   ['#d5dbe8', '#a9b0c0', 0.38, 'rivet', null, 'glint'],
    r_abyss:   ['#a455ff', '#6a32c8', 0.35, 'rune', null, 'orbit'],
    r_serpent: ['#2dffa0', '#22b87a', 0.27, 'streak', null, null],
    r_witch:   ['#b6e63a', '#8a9a2a', 0.27, 'drop', 'bubble', null],
    r_neon:    ['#ff3fd4', '#d42fb8', 0.29, 'line', null, null],
    r_kraken:  ['#3f9dff', '#2569d8', 0.30, 'wave', null, 'drip'],
    r_sakura:  ['#ff9ccb', '#ff9ccb', 0.18, 'flower', null, 'petal'],
    r_grave:   ['#63d9b8', '#4f9a8c', 0.30, 'rune', 'mist', 'wisp'],
    r_ruins:   ['#c98d4a', '#8a6238', 0.26, 'crack', 'smoke', 'grain'],
    r_sky:     ['#f2f6ff', '#ffffff', 0.22, 'wing', 'wind', 'feather'],
    r_reaper:  ['#e24fc8', '#6b1f6e', 0.37, 'moon', null, 'soul'],
    r_blast:   ['#ff7a45', '#d9552f', 0.29, 'crackHot', 'smoke', 'ember'],
    r_burst:   ['#ff3d8b', '#c42a6a', 0.27, 'flower', null, 'spark'],
    r_star:    ['#ffe97a', '#fff3b0', 0.21, 'stars', null, 'glint'],
    r_barrage: ['#8fb0ff', '#5a78c8', 0.32, 'rivet', 'smoke', 'glint'],
  };
  const W = 170, H = 120, OX = 85, OY = 92;
  let off = null;
  const dot = (g, x, y, r, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const line = (g, pts, c, w, a) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); };

  function pattern(g, kind, t) {   // 차체 위에만 (source-atop)
    const poly = (pts, c, al = 1) => { g.save(); g.globalAlpha = al; g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.restore(); };
    const path = (pts, c, w, al = 1) => { for (let i = 1; i < pts.length; i++) line(g, [pts[i - 1], pts[i]], c, w, al); };
    const star = (x, y, r, c, al = 1) => poly([[x, y - r], [x + r * .25, y - r * .25], [x + r, y], [x + r * .25, y + r * .25], [x, y + r], [x - r * .25, y + r * .25], [x - r, y], [x - r * .25, y - r * .25]], c, al);
    const pulse = .7 + .3 * Math.sin(t / 260);
    const wave = (y, amp, c, w, al) => { const p = []; for (let x = -32; x <= 32; x += 2) p.push([x, y + Math.sin(x / 4.5 + t / 500) * amp]); path(p, c, w, al); };
    if (kind === 'rivet') [-25, -9, 7].forEach(x => { poly([[x, -20], [x + 14, -20], [x + 16, -10], [x + 2, -10]], '#596075', .95); path([[x, -20], [x + 14, -20]], '#eef2fa', .8); [[x + 3, -17.5], [x + 12, -17.5], [x + 5, -12.5], [x + 13.500, -12.5]].forEach(([u, w]) => dot(g, u, w, .8, '#f4f6fb', 1)); });
    if (kind === 'crack' || kind === 'crackHot') { const hot = kind === 'crackHot';
      [[[-27, -9], [-21, -13], [-19, -12], [-14, -19]], [[-21, -13], [-20, -18]], [[-4, -8], [1, -14], [7, -13], [10, -21]], [[1, -14], [-2, -19]], [[17, -9], [21, -14], [28, -16]]].forEach(p => { if (hot) { path(p, '#ff4a12', 2.6, .75 * pulse); path(p, '#ffe08a', .8); } else { path(p, '#3a2412', 1.3); path(p.map(([x, y]) => [x + .8, y + .6]), '#e9c58c', .4, .7); } }); }
    if (kind === 'streak') { [-11, -17].forEach((y, i) => path([[-30, y], [-10, y], [-5, y - 4], [14, y - 4], [19, y], [31, y]], i ? '#baffdc' : '#0f5c43', i ? .8 : 2)); const x = -30 + (t / 18) % 60; dot(g, x, -11, 1.6, '#ffffff', 1); }
    if (kind === 'line') { path([[-31, -9], [31, -9]], '#5ff4ff', 1, pulse); [-22, -8, 6, 20].forEach(x => path([[x, -12], [x + 6, -21]], '#ff5fe0', 2, .95)); }
    if (kind === 'bolt') [[-22, 0], [2, 1], [20, 2]].forEach(([x, i]) => { const o = .75 + .25 * Math.sin(t / 120 + i * 2); poly([[x + 4, -23], [x - 3, -14], [x + 1, -14], [x - 3, -6], [x + 8, -17], [x + 3, -17], [x + 8, -23]], '#ffd21a', o); path([[x + 4, -23], [x - 3, -14], [x + 1, -14], [x - 3, -6]], '#8a5b00', .6); });
    if (kind === 'frost') { [-26, -15, -3, 10, 22].forEach((x, i) => poly([[x - 4, -24], [x + 4, -24], [x, -24 + [9, 6, 11, 7, 9][i]]], '#eefcff', .95)); [[-18, -11], [4, -10], [18, -12]].forEach(([x, y]) => [0, 1.05, 2.1].forEach(q => path([[x - Math.cos(q) * 3, y - Math.sin(q) * 3], [x + Math.cos(q) * 3, y + Math.sin(q) * 3]], '#5fb8e8', .7))); }
    if (kind === 'dune') { wave(-11, 1.8, '#9a6a2c', 2, .9); wave(-16, 1.8, '#ffe3a6', 1.2, .9); dot(g, 14, -20, 2.6, '#fff0bd', 1); }
    if (kind === 'wave') { wave(-10, 2.4, '#d9f1ff', 1.4, .95); wave(-15, 2.4, '#1c4f9e', 2.2, .9); [-20, -2, 16].forEach(x => dot(g, x, -20, 1.4, '#bfe6ff', pulse)); }
    if (kind === 'rune') [-20, -2, 17].forEach(x => { path([[x, -21], [x + 5, -15], [x, -9], [x - 5, -15], [x, -21]], '#e5c6ff', .9, pulse); dot(g, x, -15, 1.4, '#ffffff', pulse); });
    if (kind === 'flower') [[-21, -12, 4], [-3, -18, 3], [15, -11, 4.5]].forEach(([x, y, r]) => { for (let k = 0; k < 5; k++) { const q = k * 1.257 - 1.57; dot(g, x + Math.cos(q) * r * .65, y + Math.sin(q) * r * .65, r * .5, '#fff0f6', 1); } dot(g, x, y, r * .35, '#ff5f9e', 1); });
    if (kind === 'moon') [[-19, -14, 4.5], [1, -16, 3.5], [19, -13, 4]].forEach(([x, y, r]) => { g.save(); g.globalAlpha = 1; g.fillStyle = '#ffe3fa'; g.beginPath(); g.arc(x, y, r, .9, 5.38, false); g.quadraticCurveTo(x - r * .5, y, x + r * Math.cos(.9), y + r * Math.sin(.9)); g.fill(); g.restore(); });
    if (kind === 'drop') { path([[-31, -21], [31, -21]], '#7a0f2c', 2.4); [[-22, 6], [-10, 9], [3, 5], [16, 8], [25, 5]].forEach(([x, n]) => { path([[x, -21], [x, -21 + n]], '#7a0f2c', 1.6); dot(g, x, -21 + n, 1.6, '#a3153a', 1); }); }
    if (kind === 'wing') [-11, -16, -21].forEach((y, i) => path([[-28 + i * 7, y], [4 + i * 5, y - 1], [24, y - 5]], i % 2 ? '#8fbfe8' : '#ffffff', 2.4 - i * .5, .95));
    if (kind === 'stars') { const p = [[-24, -11], [-12, -19], [1, -13], [13, -21], [24, -12]]; path(p, '#fff6c2', .5, .8); p.forEach(([x, y], i) => star(x, y, 3.2 + Math.sin(t / 220 + i * 2), '#ffffff')); }
    if (kind === 'vine') {   // 🌿 차체를 타고 오르는 덩굴: 가늘어지는 줄기 + 잎맥 있는 잎 + 작은 꽃봉오리
      const lf = (x, y, a, n, c) => { g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(n * .45, -n * .48, n, 0); g.quadraticCurveTo(n * .45, n * .48, 0, 0); g.fill(); line(g, [[0, 0], [n * .8, 0]], '#d6f7b0', .35, .8); g.restore(); };
      const stem = (pts, w) => { for (let k = 1; k < pts.length; k++) line(g, [pts[k - 1], pts[k]], '#2c5a2a', w * (1 - .65 * k / pts.length), 1); };
      const A = [], B = []; for (let k = 0; k <= 16; k++) { A.push([-31 + k * 2.6, -7 - k * .62 - Math.sin(k / 2.4) * 2.2]); } for (let k = 0; k <= 8; k++) B.push([31 - k * 2.4, -9 - k * .5 + Math.sin(k / 1.7) * 2]);
      stem(A, 2.2); stem(B, 1.8);
      [[2, -2.3, 7], [5, .7, 6], [8, -2.0, 8], [11, .5, 6], [14, -1.7, 6.5]].forEach(([k, a, n], m) => lf(A[k][0], A[k][1], a + Math.sin(t / 600 + m) * .08, n, m % 2 ? '#4f9e3c' : '#76c24a'));
      [[2, -.9, 7], [5, -2.6, 5.5]].forEach(([k, a, n]) => lf(B[k][0], B[k][1], a, n, '#63b043'));
      const e = A[16]; lf(e[0], e[1], -2.2, 4.5, '#a5dd62'); lf(e[0], e[1], -.7, 4.5, '#a5dd62'); dot(g, e[0], e[1], 1.5, '#ffe9a0', 1);
    }
  }

  function parts(g, kind, t, d) {   // d: 바라보는 방향 (뒤쪽 = -d)
    const u = (n, ms) => (t / ms + n * .618) % 1, rnd = n => ((n * 0.7548) % 1) - .5, env = k => Math.sin(Math.PI * k);
    for (let n = 0; n < 7; n++) {
      const x = rnd(n + 1) * 60;
      if (kind === 'leaf') { if (n > 3) continue; const k = u(n, 3400); g.save(); g.translate(x - 30 - d * k * 10, -44 + k * 38); g.rotate(k * 4 + n); g.globalAlpha = .85 * Math.sin(k * Math.PI); g.fillStyle = n % 2 ? '#8fcf55' : '#5fae45'; g.beginPath(); g.moveTo(-3.5, 0); g.quadraticCurveTo(0, -2.6, 3.5, 0); g.quadraticCurveTo(0, 2.6, -3.5, 0); g.fill(); g.restore(); }
      else if (kind === 'petal' || kind === 'feather') { const k = u(n, 2600); g.save(); g.translate(x - d * k * 14, kind === 'feather' ? -36 + rnd(n + 3) * 22 : -44 + k * 40); g.rotate(k * 6 + n);
        g.globalAlpha = .9 * Math.sin(k * Math.PI); g.fillStyle = kind === 'leaf' ? '#7dff6a' : kind === 'petal' ? '#ffb3d6' : '#ffffff'; g.beginPath(); g.ellipse(0, 0, 3, 1.3, 0, 0, 7); g.fill(); g.restore(); }
      else if (kind === 'dust') { const k = u(n, 1100); dot(g, -d * (24 + k * 30), -4 - k * 10 + rnd(n) * 5, 2 + k * 5, '#cfa668', .55 * env(k)); }
      else if (kind === 'smoke') { const k = u(n, 2200); if (n < 5) dot(g, -d * 8 + rnd(n) * 16 - d * k * 10, -30 - k * 30, 2 + k * 5, '#8a8694', .45 * env(k)); }
      else if (kind === 'ember' || kind === 'grain') { const k = u(n, 1400); dot(g, x, -8 - k * 36, kind === 'ember' ? 1.3 : .9, kind === 'ember' ? (n % 2 ? '#ffb02e' : '#ff5a2a') : '#e8c58a', env(k)); }
      else if (kind === 'ice') { const k = u(n, 2400); dot(g, x, -8 - k * 34, 1.1, '#ffffff', .95 * env(k)); if (n < 5) dot(g, -24 + n * 12, -3, 4.5 + (n % 3), '#dff4ff', .22); }
      else if (kind === 'mist') { if (n < 6) dot(g, -27 + n * 11 + Math.sin(t / 600 + n) * 3, -5, 6 + (n % 3) * 2, '#8fc9bd', .22); }
      else if (kind === 'wisp') { const k = u(n, 2000); if (n < 4) dot(g, x, -20 - k * 30, 1.6, '#8dffe0', Math.sin(k * Math.PI)); }
      else if (kind === 'bubble') { const k = u(n, 2000), y = -24 - k * 30; dot(g, x * .6, y, 2 + (n % 3), '#2a1d45', .7 * env(k)); g.globalAlpha = env(k); g.strokeStyle = '#b6e63a'; g.lineWidth = .7; g.stroke(); }
      else if (kind === 'drip') { const k = u(n, 900); dot(g, x, -10 + k * 12, 1.2, '#7cc4ff', env(k)); }
      else if (kind === 'spark') { if (n < 5) dot(g, x, -10 - Math.abs(rnd(n + 5)) * 60, 1.1, '#e8ffff', Math.pow(Math.sin(t / 210 + n * 2.3), 2)); }
      else if (kind === 'glint') { if (n < 2) { const gx = n ? 14 : -10, gy = n ? -26 : -14, r = 2 + 3 * Math.abs(Math.sin(t / 500 + n * 2)); line(g, [[gx - r, gy], [gx + r, gy]], '#fff', 1, .9); line(g, [[gx, gy - r], [gx, gy + r]], '#fff', 1, .9); } }
      else if (kind === 'orbit') { const a = t / 900 + n * .9; dot(g, Math.cos(a) * 36, -18 + Math.sin(a) * 13, 1.5 + (n % 3) * .7, '#b57bff', .85); }
      else if (kind === 'soul') { if (n < 5) { const k = u(n, 2400), y = -18 - k * 32, sx = x + Math.sin(k * 7 + n) * 4; line(g, [[x, -16], [(x + sx) / 2 + 2, (y - 16) / 2], [sx, y]], '#b04aa8', 1, .5 * env(k)); dot(g, sx, y, 1.9, '#ff9ae8', env(k)); } }
      else if (kind === 'wind') { const k = u(n, 800), sx = -d * (20 + k * 30), y = -4 - n * 5; line(g, [[sx, y], [sx - d * 12, y]], '#e8efff', .9, .75 * env(k)); }
      else if (kind === 'pool') { if (n < 5) dot(g, -24 + n * 12, -4, 8, '#1fbf7f', .18); }
    }
    g.globalAlpha = 1;
  }

  // 🛡️ 장갑: 차체 윤곽 자체가 변해요. 좌표는 +x 가 앞. [뒤 장식, 포탑 장식, 어두운 색, 밝은 색]
  const ARM = {
    r_grove: ['branch', 'antler', '#4a3018', '#8fcf55'], r_sand: ['blade', 'horn', '#8a5a24', '#f2cd86'],
    r_glacier: ['crystal', 'crystal', '#3f8fc4', '#dff8ff'], r_flame: ['flame', 'horn', '#8a1f0c', '#ffb12e'],
    r_storm: ['bolt', 'bolt', '#9a7400', '#ffe345'], r_steel: ['plate', 'fin', '#3b4256', '#c9d1e2'],
    r_abyss: ['crystal', 'halo', '#35126e', '#b57bff'], r_serpent: ['fin', 'fin', '#0c5a40', '#5dffb4'],
    r_witch: ['wing', 'horn', '#4d0a1e', '#c92a4e'], r_neon: ['blade', 'fin', '#3a0f5c', '#ff4fd8'],
    r_kraken: ['tentacle', 'fin', '#123a78', '#59b4ff'], r_sakura: ['katana', 'fan', '#6b3a4a', '#ffb3d2'],
    r_grave: ['wing', 'halo', '#1f4a44', '#8ff0d4'], r_ruins: ['leg', 'horn', '#3a2812', '#c98d4a'],
    r_sky: ['wing', 'fin', '#6f86a8', '#ffffff'], r_reaper: ['scythe', 'horn', '#32083c', '#e879d6'],
    r_blast: ['pipe', 'plate', '#2a2226', '#ff7a45'], r_burst: ['flame', 'bloom', '#8a1448', '#ff6aa8'],
    r_star: ['wing', 'halo', '#b98a10', '#fff0a0'], r_barrage: ['pipe', 'fin', '#26345c', '#9db8ff'],
  };
  function armor(C, id, t) {
    const a = ARM[id]; if (!a) return; const [rear, top, dk, lt] = a, bob = Math.sin(t / 420) * .8;
    const sh = (pts, c = lt, e = dk) => { C.beginPath(); pts.forEach(([x, y], i) => i ? C.lineTo(x, y) : C.moveTo(x, y)); C.closePath(); C.fillStyle = c; C.fill(); C.lineWidth = 1.2; C.strokeStyle = e; C.lineJoin = 'round'; C.stroke(); };
    const ln = (pts, c, w) => { C.beginPath(); pts.forEach(([x, y], i) => i ? C.lineTo(x, y) : C.moveTo(x, y)); C.lineWidth = w; C.strokeStyle = c; C.lineCap = 'round'; C.lineJoin = 'round'; C.stroke(); };
    const orb = (x, y, r, c) => { C.beginPath(); C.arc(x, y, r, 0, 7); C.fillStyle = c; C.fill(); };
    const bloom = (x, y, r) => { for (let k = 0; k < 5; k++) orb(x + Math.cos(k * 1.257) * r * .7, y + Math.sin(k * 1.257) * r * .7, r * .6, lt); orb(x, y, r * .35, '#fff2b0'); };
    return {
      back() {
        if (rear === 'wing') [[-52, -42 + bob], [-55, -30 + bob], [-50, -19 + bob]].forEach(([x, y], i) => sh([[-20, -22 + i * 3], [-34, y - 4 + i], [x, y], [-36, y + 5], [-24, -14 + i * 2]], i % 2 ? dk : lt));
        if (rear === 'crystal') [[-24, -46, 6], [-36, -38, 5], [-42, -24, 4]].forEach(([x, y, w]) => sh([[-24, -14], [x - w, y + 9], [x, y], [x + w, y + 8], [-16, -20]]));
        if (rear === 'flame') [[-30, -44], [-44, -32], [-46, -18]].forEach(([x, y], i) => { const f = Math.sin(t / 130 + i * 2) * 2; sh([[-22, -22], [-28, y + 2], [x + f, y - f], [-34, y + 10], [-28, -10]], i === 1 ? lt : dk, lt); });
        if (rear === 'blade' || rear === 'scythe') [[-48, -36], [-50, -20]].forEach(([x, y]) => rear === 'scythe' ? (ln([[-22, -16], [x + 14, y]], dk, 2.4), sh([[x + 16, y - 2], [x + 2, y - 8], [x - 8, y + 8], [x + 3, y - 1]])) : sh([[-24, -20], [x, y], [-28, -12]]));
        if (rear === 'katana') [[-48, -46], [-52, -28]].forEach(([x, y]) => { const dx = x + 24, dy = y + 17, n = Math.hypot(dx, dy), px = -dy / n * 2.6, py = dx / n * 2.6;   // 🗡️ 등에 멘 쌍검
          sh([[-24 + px, -17 + py], [x * .9 - 2.4 + px, y * .9 - 1.700 + py], [x, y], [x * .9 - 2.4 - px * .4, y * .9 - 1.700 - py * .4], [-24 - px, -17 - py]], '#f4f7fc', dk);
          ln([[-24 + px * 2.2, -17 + py * 2.2], [-24 - px * 2.2, -17 - py * 2.2]], '#e8b84a', 3); });
        if (rear === 'bolt') sh([[-22, -20], [-40, -46], [-34, -32], [-46, -34], [-28, -12], [-32, -24]]);
        if (rear === 'fin') [[-42, -38], [-46, -24]].forEach(([x, y]) => sh([[-18, -20], [x, y], [-34, y + 10], [-28, -12]]));
        if (rear === 'branch') { ln([[-24, -16], [-36, -30], [-38, -46]], dk, 4); ln([[-35, -28], [-48, -34]], dk, 2.6); [[-38, -47], [-49, -35], [-33, -38]].forEach(([x, y]) => bloom(x, y + bob, 5.5)); }
        if (rear === 'tentacle' || rear === 'leg') [0, 1, 2].forEach(i => { const w = rear === 'leg' ? 0 : Math.sin(t / 300 + i * 2) * 3, p = rear === 'leg' ? [[-22, -16], [-38 - i * 4, -30 + i * 9], [-46 - i * 3, -6 + i * 2]] : [[-22, -14], [-36, -20 - i * 7], [-44 + w, -16 - i * 10], [-40 + w, -26 - i * 10]]; ln(p, dk, 5); ln(p, lt, 2.4); });
        if (rear === 'plate') [[-42, -30], [-44, -18]].forEach(([x, y]) => sh([[x, y], [-24, y - 5], [-22, y + 6], [x + 3, y + 9]]));
        if (rear === 'pipe') [-34, -24].forEach((y, i) => { sh([[-44, y - 4], [-24, y + 2], [-25, y + 9], [-46, y + 3]], dk, lt); orb(-49 - ((t / 90 + i * 5) % 8), y - 3, 3, lt + '88'); });
      },
      front() {
        if (rear !== 'branch') { sh([[-33, -23], [-24, -25], [-19, -18], [-22, -11], [-31, -12]], dk, lt); orb(-26, -18, 3.4, lt); orb(-26, -18, 1.4, dk); }   // 뒤 장식 연결 관절
        else { ln([[-20, -13], [-27, -19], [-31, -25]], dk, 6); }
        if (top !== 'halo' && top !== 'bloom' && top !== 'antler') sh([[-15, -32], [-11, -36], [3, -36], [7, -32]], dk, lt);   // 포탑 장식 받침
        if (top === 'halo') { ln([[-9, -33], [-13, -47 + bob]], dk, 2.4); ln([[3, -33], [8, -47 + bob]], dk, 2.4); sh([[-14, -31], [-10, -35], [4, -35], [8, -31]], dk, lt); }
        if (top === 'bloom' || top === 'antler') ln([[-4, -30], [-7, -35], [-8, -40]], '#4a3018', 3.4);
        sh([[-30, -18], [23, -18], [26, -13], [-28, -13]], dk, lt); [-19, -6, 7, 19].forEach(x => sh([[x - 2.5, -17], [x + 2.5, -17], [x, -14]], lt, dk));   // 옆 장갑판
        if (top === 'horn') sh([[-8, -33], [-18, -40], [-19, -50], [-12, -42], [-1, -36]]);
        if (top === 'antler') { const p = [[-6, -34], [-12, -45], [-9, -54]]; ln(p, dk, 3); ln([[-11, -43], [-19, -48]], dk, 2.2); orb(-9, -54, 2.6, lt); orb(-19, -48, 2.6, lt); }
        if (top === 'crystal') sh([[-11, -34], [-10, -50], [-4, -42], [1, -47], [2, -35]]);
        if (top === 'bolt') sh([[-4, -35], [-14, -48], [-8, -46], [-12, -58], [1, -43], [-5, -44], [4, -35]]);
        if (top === 'fan') { const P = i => [-4 + Math.cos(Math.PI * (1.08 + i * .14)) * 17, -35 + Math.sin(Math.PI * (1.08 + i * .14)) * 17]; for (let i = 0; i < 6; i++) sh([[-4, -35], P(i), P(i + 1)], i % 2 ? '#ffe3ee' : lt); orb(-4, -35, 2, '#e8b84a'); }   // 🪭 부채 장식
        if (top === 'fin') sh([[-12, -33], [-20, -48], [4, -36]]);
        if (top === 'plate') sh([[-14, -33], [-11, -41], [6, -41], [10, -33]]);
        if (top === 'bloom') bloom(-8, -40 + bob * .5, 6.5);
        if (top === 'halo') { C.beginPath(); C.ellipse(-3, -49 + bob, 13, 4, 0, 0, 7); C.lineWidth = 2.6; C.strokeStyle = lt; C.stroke(); }
      },
    };
  }

  // C: 탱크 원점(바닥 가운데) 좌표계 · draw(g): 원래 탱크를 g 에 그려요
  function paint(C, id, o, draw) {
    const s = S[id]; if (!s) return draw(C);
    const [glow, tint, ta, pat, back, front] = s, m = C.getTransform(), k = Math.min(8, Math.hypot(m.a, m.b) || 1), t = o.now || 0;
    off = off || document.createElement('canvas');
    const w = Math.ceil(W * k), h = Math.ceil(H * k);
    if (off.width !== w || off.height !== h) { off.width = w; off.height = h; }
    const g = off.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, OX * k, OY * k);
    g.save(); draw(g); g.restore();
    g.save(); g.globalCompositeOperation = 'source-atop'; const hex = a => tint + Math.round(Math.min(1, a) * 255).toString(16).padStart(2, '0');
    const gr = g.createLinearGradient(0, -44, 0, 0); gr.addColorStop(0, hex(ta * .4)); gr.addColorStop(.55, hex(ta)); gr.addColorStop(1, hex(ta * 1.35));
    g.fillStyle = gr; g.fillRect(-OX, -OY, W, H);
    const sx = ((t / 2800) % 1) * 140 - 70, sh = g.createLinearGradient(sx - 18, -6, sx + 18, 6);
    sh.addColorStop(0, glow + '00'); sh.addColorStop(.5, glow + '66'); sh.addColorStop(1, glow + '00'); g.fillStyle = sh; g.fillRect(-OX, -OY, W, H);
    g.restore();
    const ar = armor(C, id, t), face = fn => { C.save(); C.rotate(o.tilt || 0); C.scale(o.dir < 0 ? -.72 : .72, .72); fn(); C.restore(); };
    C.save(); C.rotate(o.tilt || 0); if (back) parts(C, back, t, o.dir); C.restore();
    if (ar) face(ar.back);
    C.drawImage(off, -OX, -OY, W, H);
    if (ar) face(ar.front);
    C.save(); C.rotate(o.tilt || 0); if (front) parts(C, front, t, o.dir); C.restore();
  }
  window.FSKIN = { paint, has: id => !!S[id] };
})();
