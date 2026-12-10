// ===== 보내기 전에 글자 파일을 가볍게 줄여요 (서버 시작 때 한 번 · 원본 파일은 그대로) =====
// JS: 주석 · 줄 앞 들여쓰기 · 빈 줄만 지워요 (문자열 · 템플릿 · 정규식은 한 글자도 안 건드려요 · 줄바꿈은 남겨서 자동 세미콜론 규칙이 바뀌지 않게)
// CSS: 주석을 지우고 공백을 줄여요 (따옴표 · url() 안은 그대로)
'use strict';

const REGEX_PREV = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
const REGEX_KW = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
const TIGHT = new Set(['{', '}', '(', ')', '[', ']', ';', ',', ':', '=', '<', '>', '?', '&', '|', '!']);   // 이 글자 옆의 공백은 없어도 뜻이 같아요

function minJS(src) {
  const n = src.length, stack = [], out = [];
  let i = 0, line = '', tail = '';   // tail: 주석·공백을 뺀 코드의 끝 몇 글자 (정규식인지 나눗셈인지 가려요)
  const code = s => { line += s; tail = (tail + s).slice(-16); };
  const lit = s => { line += s; tail = (tail + 'a').slice(-16); };
  const flushLine = () => { const t = line.trim(); if (t) out.push(t); line = ''; };
  const readTmpl = k => {   // 템플릿 문자열은 ` 또는 ${ 까지 그대로 옮겨요
    let j = k;
    while (j < n) {
      const ch = src[j];
      if (ch === '\\') { j += 2; continue; }
      if (ch === '`') { lit(src.slice(k, j + 1)); return j + 1; }
      if (ch === '$' && src[j + 1] === '{') { line += src.slice(k, j + 2); tail = (tail + '{').slice(-16); stack.push(0); return j + 2; }
      j++;
    }
    lit(src.slice(k)); return n;
  };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '}' && stack.length && stack[stack.length - 1] === 0) { stack.pop(); line += c; i = readTmpl(i + 1); continue; }
    if (c === '{') { if (stack.length) stack[stack.length - 1]++; code(c); i++; continue; }
    if (c === '}') { if (stack.length) stack[stack.length - 1]--; code(c); i++; continue; }
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2), body = src.slice(i, e < 0 ? n : e + 2); i = e < 0 ? n : e + 2; if (body.includes('\n')) flushLine(); else if (line && !TIGHT.has(line.slice(-1))) line += ' '; continue; }
    if (c === '\n') { flushLine(); i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') break; j++; } lit(src.slice(i, j + 1)); i = j + 1; continue; }
    if (c === '`') { line += c; i = readTmpl(i + 1); continue; }
    if (c === '/') {
      const t = tail.replace(/\s+$/, ''), last = t.slice(-1);
      if ((REGEX_PREV.has(last) && !(last === '+' && t.endsWith('++')) && !(last === '-' && t.endsWith('--'))) || REGEX_KW.test(t)) {
        let j = i + 1, cls = false;
        while (j < n) { const ch = src[j]; if (ch === '\\') { j += 2; continue; } if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) break; else if (ch === '\n') break; j++; }
        j++; while (j < n && /[a-z]/i.test(src[j])) j++;
        lit(src.slice(i, j)); i = j; continue;
      }
    }
    if (c === ' ' || c === '\t') {
      let j = i; while (j < n && (src[j] === ' ' || src[j] === '\t')) j++;
      const prev = line.slice(-1), next = src[j];
      if (prev && next && next !== '\n' && !TIGHT.has(prev) && !TIGHT.has(next) && !(next === '/' && (src[j + 1] === '/' || src[j + 1] === '*'))) line += ' ';
      else if (prev && next === '/' && !(src[j + 1] === '/' || src[j + 1] === '*') && !TIGHT.has(prev)) line += ' ';
      i = j; continue;
    }
    code(c); i++;
  }
  flushLine();
  return out.join('\n') + '\n';
}

function minCSS(src) {   // 따옴표 안은 그대로 두고, 바깥만 공백을 줄여요
  const segs = []; let i = 0, buf = ''; const n = src.length;
  const flush = () => { if (buf) segs.push([0, buf]); buf = ''; };
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; buf += ' '; continue; }
    if (c === '"' || c === "'") { flush(); let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } segs.push([1, src.slice(i, j + 1)]); i = j + 1; continue; }
    buf += c; i++;
  }
  flush();
  return segs.map(([q, t]) => q ? t : t.replace(/\s+/g, ' ').replace(/\s*([{};,>])\s*/g, '$1').replace(/;}/g, '}')).join('').trim();
}

function minHTML(src) {   // HTML: 주석만 지우고 줄 앞 들여쓰기를 줄여요 (안의 <script>·<style> 은 그대로)
  return src.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/\n[ \t]+/g, '\n').replace(/\n{2,}/g, '\n');
}

module.exports = { minJS, minCSS, minHTML };
