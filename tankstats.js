// 탱크 승률 통계: 모드별 · 탱크별로 [이긴 판 수, 전체 판 수] 를 서버 전체가 함께 모아요.
//   · 기본: 서버 폴더의 .data/tankstats.json (DATA_DIR 로 폴더를 바꿀 수 있어요)
//   · UPSTASH_REDIS_REST_URL / TOKEN 이 있으면 accounts.js 와 같은 저장소의 'tankstats' 키에 저장해요
// all: AI 가 낀 판까지 모두 · pvp: 사람끼리만 한 판
const fs = require('fs');
const path = require('path');

const MODES = ['ffa', 'team', 'bo3', 'squad', 'chaos', 'tournament', 'bo3t', 'squadt', 'chaost', 'disaster'];   // t 가 붙은 건 팀전으로 한 판   // 통계를 내는 모드 (밴픽은 bo3 로 합쳐요)
const dir = process.env.DATA_DIR || path.join(__dirname, '.data'), file = path.join(dir, 'tankstats.json');
const URL_ = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, ''), TOK = process.env.UPSTASH_REDIS_REST_TOKEN;
const useUp = !!(URL_ && TOK);

const blank = () => ({ all: {}, pvp: {} });
let db = blank(), timer = null, writing = false, again = false;

function addInto(dst, src) {   // src 의 숫자를 dst 에 더해요 (모드 → 탱크 → [승, 판])
  for (const b of ['all', 'pvp']) for (const m of Object.keys((src && src[b]) || {})) for (const t of Object.keys(src[b][m] || {})) {
    const v = src[b][m][t]; if (!Array.isArray(v)) continue;
    const o = ((dst[b][m] = dst[b][m] || {})[t] = dst[b][m][t] || [0, 0]);
    o[0] += v[0] | 0; o[1] += v[1] | 0;
  }
}

const upCmd = async (...args) => {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
};

// 불러오기: 파일은 바로, Upstash 는 비동기로 (그 사이에 쌓인 기록은 불러온 값에 더해요)
if (useUp) {
  upCmd('GET', 'tankstats').then(v => { if (!v) return; const mem = db; db = blank(); addInto(db, JSON.parse(v)); addInto(db, mem); }).catch(e => console.error('tankstats load', e.message));
} else {
  try { addInto(db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { /* 처음이면 빈 상태로 시작 */ }
}
console.log('tankstats store:', useUp ? 'upstash' : 'file:' + file);

function flush() {
  if (useUp) { upCmd('SET', 'tankstats', JSON.stringify(db)).catch(e => console.error('tankstats save', e.message)); return; }
  if (writing) { again = true; return; }
  writing = true;
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
  const tmp = file + '.tmp';
  fs.writeFile(tmp, JSON.stringify(db), err => {   // 임시 파일에 다 쓴 뒤 바꿔치기
    if (err) { writing = false; console.error('tankstats save', err.message); return; }
    fs.rename(tmp, file, e2 => { writing = false; if (e2) console.error('tankstats save', e2.message); if (again) { again = false; flush(); } });
  });
}
const save = () => { clearTimeout(timer); timer = setTimeout(flush, 2000); };

// 한 판의 결과: entries = [{ tank, win }] · pvp = 사람끼리만 한 판인지
function record(mode, entries, pvp) {
  if (!MODES.includes(mode) || !Array.isArray(entries)) return;
  for (const b of pvp ? ['all', 'pvp'] : ['all']) {
    const bm = (db[b][mode] = db[b][mode] || {});
    for (const e of entries) { const o = (bm[e.tank] = bm[e.tank] || [0, 0]); o[1]++; if (e.win) o[0]++; }
  }
  save();
}
const snapshot = () => ({ type: 'tstat', all: db.all, pvp: db.pvp });
function flushNow() { clearTimeout(timer); if (useUp) return; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(db)); } catch (e) {} }

module.exports = { record, snapshot, flushNow, MODES };
