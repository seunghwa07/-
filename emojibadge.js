// 🎖️ 이모지 뱃지: 화면에 나오는 모든 이모지(아이콘)를 증강 뱃지와 같은 모양으로 바꿔요
//   · 안쪽 그림도 이모지 글자가 아니라 ebicons.js 에서 직접 그린 아이콘(네온 선·면)이에요 — 증강 뱃지와 똑같은 방식
//   · 어두운 금속 틀 + 네온 테두리 + 광택 (augicons.js 의 증강 뱃지와 같은 느낌) · 색은 이모지 종류마다 자동으로 정해져요
//   · 화면(DOM) 글자: 글자가 생기거나 바뀔 때마다 이모지만 골라 <span class="eb"> 로 감싸요 (글자 내용 자체는 그대로라 게임 로직에 영향이 없어요)
//   · 캔버스 글자(fillText): 이모지 자리에 뱃지를 직접 그려요
//   · 빼고 싶은 곳은 data-noeb 속성을 붙이면 돼요
(() => {
  'use strict';
  // 이모지 하나 = 그림 이모지 · (이모지 + FE0F) · ZWJ 로 이어진 묶음 · 국기. ↔ ▶ © 같은 화살표·기호는 그대로 둬요
  const SYM_KEEP = '©®™↔↕↩↪▪▫▶◀⬆⬇⬅➡↗↘↖↙‼⁉ℹⓂ✖✔✓';
  const ONE = '(?:(?![' + SYM_KEEP + '])\\p{Extended_Pictographic}\\uFE0F?|\\p{Emoji_Presentation}\\uFE0F?)(?:[\\u{1F3FB}-\\u{1F3FF}])?';
  const SRC = '(?:' + ONE + '(?:\\u200D' + ONE + ')*|\\p{Regional_Indicator}{2})';
  const HAS = new RegExp(SRC, 'u'), EACH = new RegExp(SRC, 'gu');

  // ----- 색: 이모지 종류별 네온 색 (증강 등급 색과 같은 팔레트) -----
  const PAL = { silver: '#c9d3f2', cyan: '#4dd2ff', purple: '#c06bff', gold: '#ffb62e', pink: '#ff4d8a', fire: '#ff7a3d', green: '#5dffb0' };
  const GROUPS = [
    ['fire', '🔥💥🌋☄🧨💣🩸🔆🌶🍖🧯🚒♨'],
    ['cyan', '🛡🌊💧❄🧊🥶🌨🌧💦☔🌬💨🐟🐙🦈🛰📡🔭🚰🫧🌫☁'],
    ['gold', '⚡✨💡🌟⭐🏆👑🏅🎖🥇🥈🥉🎇🎆🎉🎁☀🌞💰🪙🔔📦🎯🔆🏁'],
    ['green', '⚙🌿🌳🌵🐍🐸🟢🌲🌱🍀🌴🍃🪴🦎🐢✅🔋🦠🧪🪲🐛'],
    ['purple', '🌀🌌🔮🧬👾🕳🌙🌑🪞🃏🎲🧙🪄🔯🌠🪐🛸👽🧿🎴♾'],
    ['pink', '☠💀👻🚫⚠😈💢🕷🦂🕸❤💔🩹🔴🛑⛔❌❗❓❔🧟🦇🩸🪦'],
  ];
  const MAP = new Map();
  GROUPS.forEach(([k, s]) => { for (const ch of s) if (ch !== '️') MAP.set(ch.codePointAt(0), PAL[k]); });
  const HASH = [PAL.cyan, PAL.silver, PAL.purple, PAL.green, PAL.gold];
  const colorOf = em => {
    const cp = em.codePointAt(0);
    return MAP.get(cp) || HASH[(cp * 2654435761 >>> 0) % HASH.length];
  };

  // ----- 아이콘: ebicons.js 에서 직접 그린 그림 (없으면 기본 별 모양) -----
  const ICONS = window.EBICONS || {};
  const FALLBACK = [['f', (window.EBICONS_STAR || (() => 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z'))(12, 12, 10, 4.500, 4)]];
  const keyOf = em => em.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '');
  const iconOf = em => { const k = keyOf(em); return ICONS[k] || ICONS[k.split('\u200D')[0]] || FALLBACK; };
  const FIT = window.EBFIT || {};
  const fitOf = em => { const k = keyOf(em); return FIT[k] || FIT[k.split('\u200D')[0]] || [1, 12, 12]; };
  const DARK = '#0b0e22';
  const svgCache = new Map();
  function svgOf(em) {
    let v = svgCache.get(em); if (v) return v;
    const c = colorOf(em), ops = iconOf(em);
    const one = ([m, d], col) => m === 's' ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : m === 'a' ? `<path d="${d}" fill="${col}" fill-opacity=".35"/>` : m === 'k' ? (/z/i.test(d) ? `<path d="${d}" fill="${DARK}"/>` : `<path d="${d}" fill="none" stroke="${DARK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`) : `<path d="${d}" fill="${col}"/>`;
    const [fs, fx, fy] = fitOf(em);   // 아이콘마다 재서 뱃지 안쪽에 딱 맞춘 크기·가운데
    v = '<svg class="ebs" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g transform="translate(12 12) scale(' + fs + ') translate(' + -fx + ' ' + -fy + ')"><g>' + ops.filter(o => o[0] !== 'k').map(o => one(o, c)).join('') + '</g>' +
      '<g opacity=".6" transform="translate(' + fx + ' ' + fy + ') scale(.68) translate(' + -fx + ' ' + -fy + ')">' + ops.filter(o => o[0] === 's' || o[0] === 'f').map(o => one(o, '#fff')).join('') + '</g>' + ops.filter(o => o[0] === 'k').map(o => one(o, DARK)).join('') + '</g></svg>';
    svgCache.set(em, v); return v;
  }
  const pathCache = new Map();   // 캔버스용: 이모지 → [종류, Path2D] 목록
  function pathsOf(em) {
    let v = pathCache.get(em);
    if (!v) { v = iconOf(em).map(([m, d]) => [m === 'k' && !/z/i.test(d) ? 'kl' : m, new Path2D(d)]); pathCache.set(em, v); }   // kl = 어두운 선(구멍 모양 선)
    return v;
  }

  // ----- DOM -----
  const NO_TAG = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'CANVAS', 'NOSCRIPT', 'SVG', 'TEMPLATE', 'IFRAME']);
  const SKIP_SEL = '.eb,[data-noeb],[contenteditable="true"],.nc .ic,.setbtn,#conn';   // .nc .ic: 이미 육각 틀 안에 들어 있는 증강 아이콘 · .setbtn: 설정(⚙️) 버튼 · #conn: 연결 신호등(🔴🟡🟢)은 뱃지 없이 그대로
  let busy = false;
  function makeBadge(em) {
    const b = document.createElement('span'), i = document.createElement('span');
    b.className = 'eb'; b.style.setProperty('--c', colorOf(em)); i.className = 'ebi'; i.textContent = em; i.insertAdjacentHTML('beforeend', svgOf(em)); b.appendChild(i);   // 글자는 그대로 두고(보이지 않게) 그린 아이콘을 얹어요
    return b;
  }
  function wrapText(node) {
    const t = node.nodeValue;
    if (!t || !HAS.test(t)) return;
    const p = node.parentNode;
    if (!p || p.nodeType !== 1 || p.namespaceURI !== 'http://www.w3.org/1999/xhtml' || NO_TAG.has(p.tagName) || p.closest(SKIP_SEL)) return;
    const frag = document.createDocumentFragment();
    let last = 0, m;
    EACH.lastIndex = 0;
    while ((m = EACH.exec(t))) {
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      frag.appendChild(makeBadge(m[0]));
      last = m.index + m[0].length;
    }
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    p.replaceChild(frag, node);
  }
  function walk(n) {
    if (n.nodeType === 3) return wrapText(n);
    if (n.nodeType !== 1 || NO_TAG.has(n.tagName) || n.namespaceURI !== 'http://www.w3.org/1999/xhtml' || (n.classList && n.classList.contains('eb'))) return;
    const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, {
      acceptNode: x => (x.parentNode && x.parentNode.classList && x.parentNode.classList.contains('ebi') ? NodeFilter.FILTER_REJECT : HAS.test(x.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
    });
    const list = []; while (tw.nextNode()) list.push(tw.currentNode);
    list.forEach(wrapText);
  }
  const obs = new MutationObserver(recs => {
    if (busy) return;
    busy = true;
    try {
      for (const r of recs) {
        if (r.type === 'characterData') wrapText(r.target);
        else r.addedNodes.forEach(walk);
      }
    } catch (e) { console.error('emojibadge', e); }
    obs.takeRecords();   // 내가 바꾼 것은 다시 보지 않아요
    busy = false;
  });
  function start() {
    busy = true; try { walk(document.body); } catch (e) { console.error('emojibadge', e); } busy = false;
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  // ----- 캔버스: fillText / strokeText 에 이모지가 있으면 그 자리에 뱃지를 그려요 -----
  const P = CanvasRenderingContext2D.prototype, oFill = P.fillText, oStroke = P.strokeText;
  const BADGE_K = 1.5, GAP = .1;   // 뱃지 크기(글자 크기 배) · 양옆 여백
  const fontPx = c => { const m = /(\d+(?:\.\d+)?)px/.exec(c.font); return m ? +m[1] : 16; };
  function hex(c, cx, cy, r) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2; k ? c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : c.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } c.closePath(); }
  function drawBadge(c, cx, cy, sz, col, em, font) {
    const r = sz / 2;
    c.save();
    c.shadowColor = col; c.shadowBlur = Math.max(2, sz * .2);
    hex(c, cx, cy, r); const g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, '#f1f5ff'); g.addColorStop(.4, '#7b87a6'); g.addColorStop(.75, '#2d3550'); g.addColorStop(1, '#aab5d0');
    c.fillStyle = g; c.fill();
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    hex(c, cx, cy, r * .86); c.fillStyle = '#0b0e22'; c.fill();
    hex(c, cx, cy, r * .76); c.globalAlpha *= .9; c.fillStyle = col; c.fill(); c.globalAlpha /= .9;
    hex(c, cx, cy, r * .68); c.fillStyle = '#0b0e22'; c.fill();
    c.beginPath(); c.moveTo(cx - r * .45, cy - r * .3); c.quadraticCurveTo(cx, cy - r * .85, cx + r * .45, cy - r * .3);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, sz * .04); c.lineCap = 'round'; c.stroke();
    // 안쪽 그림: 이모지 글자 대신 직접 그린 아이콘 (24×24 칸을 뱃지 안쪽에 맞춰 늘려요)
    const isz = sz * .56, ps = pathsOf(em);
    const [fs, fx, fy] = fitOf(em);
    c.translate(cx, cy + sz * .01); c.scale(isz / 24, isz / 24); c.translate(0, 0); c.scale(fs, fs); c.translate(-fx, -fy);   // 가운데 맞춤 + 안쪽에 딱 맞는 크기
    c.shadowColor = col; c.shadowBlur = Math.max(2, sz * .14);
    c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [m, p] of ps) {
      if (m === 's') { c.strokeStyle = col; c.stroke(p); }
      else if (m === 'k') { c.shadowBlur = 0; c.fillStyle = '#0b0e22'; c.fill(p); c.shadowBlur = Math.max(2, sz * .14); }
      else if (m === 'kl') { c.shadowBlur = 0; c.lineWidth = 1.7; c.strokeStyle = '#0b0e22'; c.stroke(p); c.lineWidth = 2; c.shadowBlur = Math.max(2, sz * .14); }
      else if (m === 'a') { c.globalAlpha *= .35; c.fillStyle = col; c.fill(p); c.globalAlpha /= .35; }
      else { c.fillStyle = col; c.fill(p); }
    }
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    c.save(); c.translate(fx, fy); c.scale(.68, .68); c.translate(-fx, -fy); c.globalAlpha *= .6; c.strokeStyle = c.fillStyle = '#fff';
    for (const [m, p] of ps) if (m === 's') c.stroke(p); else if (m === 'f') c.fill(p);
    c.restore();
    for (const [m, p] of ps) if (m === 'k') { c.fillStyle = '#0b0e22'; c.fill(p); } else if (m === 'kl') { c.lineWidth = 1.7; c.strokeStyle = '#0b0e22'; c.stroke(p); }
    c.restore();
  }
  function parts(text) {
    const out = []; let last = 0, m; EACH.lastIndex = 0;
    while ((m = EACH.exec(text))) { if (m.index > last) out.push([0, text.slice(last, m.index)]); out.push([1, m[0]]); last = m.index + m[0].length; }
    if (last < text.length) out.push([0, text.slice(last)]);
    return out;
  }
  function paint(c, text, x, y, fill, rest) {
    const fs = fontPx(c), bs = fs * BADGE_K, ps = parts(text), font0 = c.font;
    const gw = bs + fs * GAP * 2;
    const w = ps.map(([e, s]) => (e ? gw : c.measureText(s).width));
    const total = w.reduce((a, b) => a + b, 0), al = c.textAlign, bl = c.textBaseline;
    let cx = al === 'center' ? x - total / 2 : al === 'right' || al === 'end' ? x - total : x;
    const off = bl === 'middle' ? 0 : bl === 'top' || bl === 'hanging' ? fs * .5 : bl === 'bottom' ? -fs * .5 : bl === 'ideographic' ? -fs * .45 : -fs * .35;
    const glyphFont = font0.replace(/(\d+(?:\.\d+)?)px/, (_, n) => (+n * .8) + 'px');
    c.textAlign = 'left';
    ps.forEach(([e, s], k) => {
      if (e) { if (fill) drawBadge(c, cx + gw / 2, y + off, bs, colorOf(s), s, glyphFont); }
      else (fill ? oFill : oStroke).call(c, s, cx, y, ...rest);
      cx += w[k];
    });
    c.textAlign = al; c.font = font0;
  }
  P.fillText = function (text, x, y, ...rest) {
    if (typeof text !== 'string' || !HAS.test(text)) return oFill.call(this, text, x, y, ...rest);
    paint(this, text, x, y, true, rest);
  };
  P.strokeText = function (text, x, y, ...rest) {
    if (typeof text !== 'string' || !HAS.test(text)) return oStroke.call(this, text, x, y, ...rest);
    paint(this, text, x, y, false, rest);
  };
  window.emojiBadge = { colorOf, wrap: walk, svgOf, iconOf };
})();
