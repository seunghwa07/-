// ===== 계정: 게스트로 바로 시작 → 원하면 아이디·비밀번호를 연결해서 다른 기기에서도 이어서 해요 =====
// 추가 설치 없이 Node 기본 기능(crypto, fs, fetch)만 써요.
// 저장 위치 (환경 변수로 골라요):
//   · 기본: 서버 폴더의 .data/accounts.json 파일 (DATA_DIR 로 폴더를 바꿀 수 있어요)
//     ※ Render 무료 서버처럼 잠들거나 다시 배포될 때 디스크가 초기화되는 곳에서는 계정이 지워질 수 있어요.
//   · UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN 이 있으면: Upstash Redis(무료 플랜 있음)에 저장해요. 서버가 재시작돼도 남아요.
// 비밀번호는 scrypt 로 바꿔서 저장하고(원문은 저장하지 않아요), 로그인 토큰도 해시만 저장해요.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const USER_RE = /^[a-z0-9_]{3,16}$/;   // 아이디: 영어 소문자 · 숫자 · _ 3~16자
const PASS_MIN = 6, PASS_MAX = 64;
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('hex');
const newId = () => 'a' + crypto.randomBytes(6).toString('hex');

function hashPass(pass) {
  return new Promise((ok, no) => { const salt = crypto.randomBytes(16); crypto.scrypt(String(pass), salt, 64, (e, k) => e ? no(e) : ok({ salt: salt.toString('hex'), hash: k.toString('hex') })); });
}
function checkPass(pass, rec) {
  return new Promise(ok => {
    if (!rec || !rec.salt || !rec.hash) return ok(false);
    crypto.scrypt(String(pass), Buffer.from(rec.salt, 'hex'), 64, (e, k) => {
      if (e) return ok(false);
      const want = Buffer.from(rec.hash, 'hex'); ok(want.length === k.length && crypto.timingSafeEqual(want, k));
    });
  });
}

// ---------- 저장소: 같은 모양의 함수 묶음이라 나중에 다른 DB로 바꾸기 쉬워요 ----------
function fileStore() {
  const dir = process.env.DATA_DIR || path.join(__dirname, '.data'), file = path.join(dir, 'accounts.json');
  let db = { accounts: {}, users: {}, tokens: {} }, timer = null, writing = false, again = false;
  try { db = Object.assign(db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { /* 처음이면 빈 상태로 시작 */ }
  const flush = () => {
    if (writing) { again = true; return; }
    writing = true;
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
    const tmp = file + '.tmp';
    fs.writeFile(tmp, JSON.stringify(db), err => {   // 임시 파일에 다 쓴 뒤 바꿔치기: 쓰는 도중 꺼져도 파일이 깨지지 않아요
      if (err) { writing = false; console.error('accounts save', err.message); return; }
      fs.rename(tmp, file, e2 => { writing = false; if (e2) console.error('accounts save', e2.message); if (again) { again = false; flush(); } });
    });
  };
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 400); };
  return {
    kind: 'file:' + file,
    async get(id) { return db.accounts[id] || null; },
    async put(acc) { db.accounts[acc.id] = acc; save(); },
    async idByUser(u) { return db.users[u] || null; },
    async setUser(u, id) { db.users[u] = id; save(); },
    async idByToken(h) { return db.tokens[h] || null; },
    async setToken(h, id) { db.tokens[h] = id; save(); },
    async delToken(h) { delete db.tokens[h]; save(); },
    async rankOf(id) {   // 순위 (1부터) · 점수가 같으면 먼저 도달한 사람이 위예요
      const me = db.accounts[id]; if (!me) return 0;
      let n = 1; for (const a of Object.values(db.accounts)) if (a.id !== id && ((a.rp | 0) > (me.rp | 0) || ((a.rp | 0) === (me.rp | 0) && (a.rpAt || 0) < (me.rpAt || 0)))) n++;
      return n;
    },
    async lbSet() {},
    flushNow() { clearTimeout(timer); try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(db)); } catch (e) {} },
  };
}
function upstashStore(url, token) {
  const cmd = async (...args) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
  };
  const cache = new Map();   // 자주 읽는 계정은 메모리에 잠깐 둬요
  return {
    kind: 'upstash',
    async get(id) { if (cache.has(id)) return cache.get(id); const v = await cmd('GET', 'acc:' + id); const a = v ? JSON.parse(v) : null; if (a) cache.set(id, a); return a; },
    async put(acc) { cache.set(acc.id, acc); await cmd('SET', 'acc:' + acc.id, JSON.stringify(acc)); },
    async idByUser(u) { return (await cmd('GET', 'user:' + u)) || null; },
    async setUser(u, id) { await cmd('SET', 'user:' + u, id); },
    async idByToken(h) { return (await cmd('GET', 'tok:' + h)) || null; },
    async setToken(h, id) { await cmd('SET', 'tok:' + h, id); },
    async delToken(h) { await cmd('DEL', 'tok:' + h); },
    async rankOf(id) { const r = await cmd('ZREVRANK', 'lb', id); return r == null ? 0 : r + 1; },
    async lbSet(id, rp) { await cmd('ZADD', 'lb', rp, id); },
    flushNow() {},
  };
}
const store = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? upstashStore(process.env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, ''), process.env.UPSTASH_REDIS_REST_TOKEN) : fileStore();
console.log('accounts store:', store.kind);
// 오닉스 티어(다이아와 인페르노 사이)가 생기기 전 계정: 인페르노 이상이던 점수를 +300 해서 같은 티어를 지켜요
{
  const rawGet = store.get.bind(store);
  store.get = async id => {
    const a = await rawGet(id);
    if (a && (a.tv | 0) < 2) {
      a.tv = 2;
      if ((a.rp | 0) >= 1500) { a.rp = (a.rp | 0) + 300; store.lbSet(a.id, a.rp).catch(() => {}); }
      if ((a.best | 0) >= 1500) a.best = (a.best | 0) + 300;
      store.put(a).catch(() => {});
    }
    return a;
  };
}

// ---------- 계정 ----------
function blank() {
  return {
    id: newId(), created: Date.now(), seen: Date.now(), user: null, pass: null, nick: '', icon: '',
    rp: 0, placed: 0, guard: 0, best: 0, season: 1, tv: 2,   // 티어용 (점수 · 배치고사 판 수 · 강등 보호 · 시즌 최고 점수)
    stats: { games: 0, wins: 0 },
  };
}
const pub = a => a && ({ id: a.id, user: a.user, nick: a.nick, icon: a.icon, guest: !a.user, rp: a.rp | 0, placed: a.placed | 0, guard: a.guard | 0, best: a.best | 0, season: a.season, stats: a.stats, created: a.created });

async function issueToken(a) { const t = newToken(); await store.setToken(sha(t), a.id); return t; }
async function createGuest() { const a = blank(); await store.put(a); return { acc: a, token: await issueToken(a) }; }
async function byToken(token) {
  if (typeof token !== 'string' || token.length !== 64) return null;
  const id = await store.idByToken(sha(token)); if (!id) return null;
  const a = await store.get(id); if (a) { a.seen = Date.now(); store.put(a).catch(() => {}); }
  return a;
}
const claiming = new Set();
// 게스트 계정에 아이디·비밀번호를 걸어요 (이미 걸려 있으면 거절)
async function link(a, user, pass) {
  user = String(user || '').trim().toLowerCase();
  if (!a) return { err: '계정을 찾을 수 없어요' };
  if (a.user) return { err: '이미 아이디가 연결된 계정이에요' };
  if (!USER_RE.test(user)) return { err: '아이디는 영어 소문자 · 숫자 · _ 로 3~16자예요' };
  if (typeof pass !== 'string' || pass.length < PASS_MIN || pass.length > PASS_MAX) return { err: `비밀번호는 ${PASS_MIN}~${PASS_MAX}자예요` };
  if (claiming.has(user)) return { err: '이미 쓰고 있는 아이디예요' };
  claiming.add(user);   // 같은 아이디를 동시에 두 명이 연결하려는 경우를 막아요
  try {
    if (await store.idByUser(user)) return { err: '이미 쓰고 있는 아이디예요' };
    const pw = await hashPass(pass);
    await store.setUser(user, a.id); a.user = user; a.pass = pw; await store.put(a);
    return { acc: a };
  } finally { claiming.delete(user); }
}
async function login(user, pass) {
  user = String(user || '').trim().toLowerCase();
  const id = USER_RE.test(user) ? await store.idByUser(user) : null, a = id ? await store.get(id) : null;
  if (!a || !(await checkPass(pass, a.pass))) return { err: '아이디나 비밀번호가 맞지 않아요' };   // 어느 쪽이 틀렸는지는 알려 주지 않아요
  return { acc: a, token: await issueToken(a) };
}
async function changePass(a, oldPass, newPass) {
  if (!a || !a.user) return { err: '아이디가 연결된 계정만 바꿀 수 있어요' };
  if (!(await checkPass(oldPass, a.pass))) return { err: '지금 비밀번호가 맞지 않아요' };
  if (typeof newPass !== 'string' || newPass.length < PASS_MIN || newPass.length > PASS_MAX) return { err: `새 비밀번호는 ${PASS_MIN}~${PASS_MAX}자예요` };
  a.pass = await hashPass(newPass); await store.put(a); return { acc: a };
}
async function logout(token) { if (typeof token === 'string' && token.length === 64) await store.delToken(sha(token)); }
async function saveProfile(a, nick, icon) { if (!a) return; a.nick = String(nick || '').slice(0, 8); a.icon = String(icon || '').slice(0, 8); await store.put(a); }
// 판 결과 기록 (티어 점수 계산을 붙일 자리)
async function record(id, { win, rpDelta } = {}) {
  const a = await store.get(id); if (!a) return null;
  a.stats.games++; if (win) a.stats.wins++;
  if (rpDelta) { a.rp = Math.max(0, a.rp + rpDelta); a.best = Math.max(a.best, a.rp); }
  await store.put(a); return a;
}

// 계정 하나를 읽어서 바꾸고 저장해요 (티어 점수 반영용) · fn 의 반환값을 돌려줘요
const locks = new Map();
async function update(id, fn) {
  const prev = locks.get(id) || Promise.resolve();   // 같은 계정은 한 번에 하나씩 (판이 동시에 끝나도 점수가 덮어써지지 않게)
  let done; const cur = new Promise(r => { done = r; }); locks.set(id, prev.then(() => cur));
  await prev;
  try {
    const a = await store.get(id); if (!a) return null;
    const oldRp = a.rp | 0, res = fn(a);
    if ((a.rp | 0) !== oldRp) { a.rpAt = Date.now(); await store.lbSet(a.id, a.rp | 0); }
    await store.put(a);
    return { acc: a, res };
  } finally { done(); if (locks.size > 5000) locks.clear(); }
}
async function rankOf(a) { try { return a && (a.rp | 0) >= 2400 ? await store.rankOf(a.id) : 0; } catch (e) { return 0; } }

// 로그인 시도 제한: 같은 주소에서 1분에 8번까지
const tries = new Map();
function allowTry(key) {
  const now = Date.now(), t = (tries.get(key) || []).filter(x => now - x < 60000);
  if (t.length >= 8) { tries.set(key, t); return false; }
  t.push(now); tries.set(key, t); return true;
}
setInterval(() => { const now = Date.now(); for (const [k, t] of tries) if (!t.some(x => now - x < 60000)) tries.delete(k); }, 60000).unref();

module.exports = { createGuest, byToken, link, login, changePass, logout, saveProfile, record, pub, allowTry, store, update, rankOf };
