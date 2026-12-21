// 🧬 어드벤처 융합 탱크 외형 (보스 특성 16종): 차체에 색·무늬를 입히고 빛 테두리 + 속성 입자를 더해요
'use strict';
(() => {
  // [빛 테두리, 덧칠 색, 덧칠 진하기, 차체 무늬, 뒤쪽 입자, 앞쪽 입자]
  const S = {
    r_grove:   ['#6dff7a', '#3fae4a', .32, 'vine', null, 'leaf'],
    r_sand:    ['#ffc861', '#d9a45b', .42, null, 'dust', 'grain'],
    r_glacier: ['#d8f4ff', '#e4f6ff', .45, null, null, 'ice'],
    r_flame:   ['#ff5a2a', '#ff5a1f', .34, 'crackHot', 'smoke', 'ember'],
    r_storm:   ['#9ff6ff', '#bff4ff', .25, 'bolt', null, 'spark'],
    r_steel:   ['#d5dbe8', '#a9b0c0', .48, 'rivet', null, 'glint'],
    r_abyss:   ['#a455ff', '#6a32c8', .44, null, null, 'orbit'],
    r_serpent: ['#2dffa0', '#22b87a', .34, 'streak', null, null],
    r_witch:   ['#b6e63a', '#8a9a2a', .34, null, 'bubble', null],
    r_neon:    ['#ff3fd4', '#d42fb8', .36, 'line', null, null],
    r_kraken:  ['#3f9dff', '#2569d8', .38, null, null, 'drip'],
    r_sakura:  ['#ff9ccb', '#ff9ccb', .22, null, null, 'petal'],
    r_grave:   ['#63d9b8', '#4f9a8c', .38, null, 'mist', 'wisp'],
    r_ruins:   ['#c98d4a', '#8a6238', .32, 'crack', 'smoke', 'grain'],
    r_sky:     ['#f2f6ff', '#ffffff', .28, null, 'wind', 'feather'],
    r_reaper:  ['#e24fc8', '#6b1f6e', .46, null, null, 'soul'],
    r_blast:   ['#ff7a45', '#d9552f', .36, 'crackHot', 'smoke', 'ember'],
    r_burst:   ['#ff3d8b', '#c42a6a', .34, null, null, 'spark'],
    r_star:    ['#ffe97a', '#fff3b0', .26, null, null, 'glint'],
    r_barrage: ['#8fb0ff', '#5a78c8', .4, 'rivet', 'smoke', 'glint'],
  };
  const W = 170, H = 120, OX = 85, OY = 92;
  let off = null;
  const dot = (g, x, y, r, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const line = (g, pts, c, w, a) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); };

  function pattern(g, kind, t) {   // 차체 위에만 (source-atop)
    if (kind === 'streak') {   // 🎯 추적: 차체를 가르는 두 줄 에너지 라인 + 라인을 따라 달리는 빛
      [[-18, .9], [-10, .5]].forEach(([y, lw], n) => {
        const pts = [[-34, y + 3], [-12, y + 3], [-6, y - 2], [34, y - 2]];
        line(g, pts, '#8dffd0', lw, .95);
        const x = ((t / 900 + n * .5) % 1) * 68 - 34, py = x < -12 ? y + 3 : x > -6 ? y - 2 : y + 3 - (x + 12) / 6 * 5;
        dot(g, x, py, lw + .5, '#ffffff', .9);
      });
    }
    if (kind === 'rivet') { for (let x = -26; x <= 26; x += 6.5) dot(g, x, -14, 1.1, '#f4f6fb', .95); line(g, [[-30, -21], [30, -21]], '#4b5265', .9, .8); }
    if (kind === 'crack' || kind === 'crackHot') { const c = kind === 'crack' ? '#2b1a0c' : '#ffd24a';
      [[[-20, -26], [-16, -19], [-19, -13], [-14, -7]], [[2, -30], [6, -22], [3, -17], [9, -10]], [[20, -20], [16, -14], [22, -8]]].forEach(p => line(g, p, c, 1.1, .85)); }
    if (kind === 'vine') { const p = []; for (let x = -30; x <= 30; x += 3) p.push([x, -13 + Math.sin(x / 5) * 4]); line(g, p, '#1f7a2e', 1.4, .95); for (let x = -25; x < 30; x += 10) dot(g, x, -13 + Math.sin(x / 5) * 4 - 2, 2, '#8cff72', .9); }
    if (kind === 'line') { line(g, [[-32, -8], [32, -8]], '#6ff6ff', 1.3, .95); line(g, [[-24, -19], [24, -19]], '#ff8af0', .9, .9); }
    if (kind === 'bolt') { const p = []; for (let i = 0; i <= 8; i++) p.push([-28 + i * 7, -16 + Math.sin(t / 170 + i * 12.9) * 7]); line(g, p, '#ffffff', 1.2, .95); }
  }

  function parts(g, kind, t, d) {   // d: 바라보는 방향 (뒤쪽 = -d)
    const u = (n, ms) => (t / ms + n * .618) % 1, rnd = n => ((n * 0.7548) % 1) - .5, env = k => Math.sin(Math.PI * k);
    for (let n = 0; n < 7; n++) {
      const x = rnd(n + 1) * 60;
      if (kind === 'leaf' || kind === 'petal' || kind === 'feather') { const k = u(n, 2600); g.save(); g.translate(x - d * k * 14, kind === 'feather' ? -36 + rnd(n + 3) * 22 : -44 + k * 40); g.rotate(k * 6 + n);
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
    g.rotate(o.tilt || 0); pattern(g, pat, t); g.restore();
    C.save(); C.rotate(o.tilt || 0); if (back) parts(C, back, t, o.dir); C.restore();
    C.drawImage(off, -OX, -OY, W, H);
    C.save(); C.rotate(o.tilt || 0); if (front) parts(C, front, t, o.dir); C.restore();
  }
  window.FSKIN = { paint, has: id => !!S[id] };
})();
