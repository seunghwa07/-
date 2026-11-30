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
const NEW_PASS_MIN = 8, PASS_MAX = 64;   // 새로 정하는 비밀번호는 8자 이상이에요 (예전에 6~7자로 만든 비밀번호도 그대로 로그인돼요)
const DAY = 86400000, TOK_MAX = 10;       // 로그인 토큰: 계정 하나에 최대 10개(기기 수) · 넘으면 가장 오래된 것부터 지워요
const ttlFor = a => (a && a.user ? 60 : 180) * DAY;   // 토큰 기한(쓸 때마다 늘어나요): 아이디 연결 계정 60일 · 게스트 180일 (게스트는 비밀번호가 없어서 길게 둬요)
let hook = null; const setHook = f => { hook = f; }; const emit = (n, ip) => { try { if (hook) hook(n, ip); } catch (e) {} };   // 서버가 보안 이벤트 횟수를 모으는 자리
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('hex');
const newId = () => 'a' + crypto.randomBytes(6).toString('hex');

// scrypt 는 느리고 스레드 풀(기본 4개)을 써요. 로그인 요청이 몰려도 서버가 멈추지 않게 동시에 2개까지만 돌리고, 대기줄이 길면 거절해요.
const SCRYPT_PAR = 2, SCRYPT_QUEUE = 24;
let scryptRun = 0; const scryptWait = [];
function scryptLimited(pass, salt) {
  return new Promise((ok, no) => {
    const go = () => {
      scryptRun++;
      crypto.scrypt(String(pass), salt, 64, (e, k) => {
        scryptRun--; const nx = scryptWait.shift(); if (nx) nx();
        e ? no(e) : ok(k);
      });
    };
    if (scryptRun < SCRYPT_PAR) return go();
    if (scryptWait.length >= SCRYPT_QUEUE) return no(new Error('busy'));
    scryptWait.push(go);
  });
}
async function hashPass(pass) {
  const salt = crypto.randomBytes(16), k = await scryptLimited(pass, salt);
  return { salt: salt.toString('hex'), hash: k.toString('hex') };
}
async function checkPass(pass, rec) {
  if (!rec || !rec.salt || !rec.hash) return false;
  try {
    const k = await scryptLimited(pass, Buffer.from(rec.salt, 'hex')), want = Buffer.from(rec.hash, 'hex');
    return want.length === k.length && crypto.timingSafeEqual(want, k);
  } catch (e) { return false; }
}
const DUMMY_REC = { salt: crypto.randomBytes(16).toString('hex'), hash: crypto.randomBytes(64).toString('hex') };   // 없는 아이디도 똑같이 scrypt 를 한 번 돌려서 응답 시간으로 아이디 존재를 알아내지 못하게 해요

// ---------- 저장소: 같은 모양의 함수 묶음이라 나중에 다른 DB로 바꾸기 쉬워요 ----------
function fileStore() {
  const dir = process.env.DATA_DIR || path.join(__dirname, '.data'), file = path.join(dir, 'accounts.json');
  let db = { accounts: {}, users: {}, tokens: {} }, timer = null, writing = false, again = false;
  try { db = Object.assign(db, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { /* 처음이면 빈 상태로 시작 */ }
  // 토큰: 해시 → { id, exp }. 예전 형식(해시 → 계정 아이디)은 지금부터 60일 기한으로 바꿔 줘요. 계정별 목록(atok)은 읽을 때마다 새로 만들어요.
  for (const h of Object.keys(db.tokens)) if (typeof db.tokens[h] === 'string') db.tokens[h] = { id: db.tokens[h], exp: Date.now() + 60 * DAY };
  db.atok = {};
  Object.keys(db.tokens).sort((x, y) => db.tokens[x].exp - db.tokens[y].exp).forEach(h => { const l = (db.atok[db.tokens[h].id] = db.atok[db.tokens[h].id] || []); l.push(h); while (l.length > TOK_MAX) delete db.tokens[l.shift()]; });
  setInterval(() => { const now = Date.now(); let n = 0; for (const h of Object.keys(db.tokens)) if (db.tokens[h].exp <= now) { dropTok(h); n++; } if (n) save(); }, 3600e3).unref();   // 기한이 지난 토큰은 한 시간마다 지워요
  const dropTok = h => { const v = db.tokens[h]; if (!v) return; delete db.tokens[h]; const l = db.atok[v.id]; if (l) { const k = l.indexOf(h); if (k >= 0) l.splice(k, 1); } };
  const flush = () => {
    if (writing) { again = true; return; }
    writing = true;
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) {}
    const tmp = file + '.tmp';
    fs.writeFile(tmp, JSON.stringify(db, (k, v) => k === 'atok' ? undefined : v), err => {   // 임시 파일에 다 쓴 뒤 바꿔치기: 쓰는 도중 꺼져도 파일이 깨지지 않아요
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
    async idByToken(h) { const v = db.tokens[h]; if (!v) return null; if (v.exp <= Date.now()) { dropTok(h); return null; } return v.id; },
    async setToken(h, id, ttl) { db.tokens[h] = { id, exp: Date.now() + ttl }; const l = (db.atok[id] = db.atok[id] || []); l.push(h); while (l.length > TOK_MAX) delete db.tokens[l.shift()]; save(); },
    async touchToken(h, ttl) { const v = db.tokens[h]; if (v) { v.exp = Date.now() + ttl; save(); } },
    async delToken(h) { dropTok(h); save(); },
    async delTokensOf(id, keep) { for (const h of (db.atok[id] || [])) if (h !== keep) delete db.tokens[h]; db.atok[id] = keep && db.tokens[keep] ? [keep] : []; save(); },
    async rankOf(id) {   // 순위 (1부터) · 점수가 같으면 먼저 도달한 사람이 위예요
      const me = db.accounts[id]; if (!me) return 0;
      let n = 1; for (const a of Object.values(db.accounts)) if (a.id !== id && ((a.rp | 0) > (me.rp | 0) || ((a.rp | 0) === (me.rp | 0) && (a.rpAt || 0) < (me.rpAt || 0)))) n++;
      return n;
    },
    async lbSet() {},
    flushNow() { clearTimeout(timer); try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(db, (k, v) => k === 'atok' ? undefined : v)); } catch (e) {} },
  };
}
function upstashStore(url, token) {
  const cmd = async (...args) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000) });   // 저장소가 느려져도 4초 뒤엔 포기해요 (로그인 · 점수 반영이 무한정 기다리지 않게)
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
    async setToken(h, id, ttl) {
      const sec = Math.max(60, Math.round(ttl / 1000));
      await cmd('SET', 'tok:' + h, id, 'EX', sec);   // 기한이 지나면 저장소가 알아서 지워요
      await cmd('RPUSH', 'tl:' + id, h); await cmd('EXPIRE', 'tl:' + id, sec + 86400);   // 계정별 토큰 목록 (한 번에 폐기 · 개수 제한용)
      for (let k = 0; k < 5; k++) { const n = await cmd('LLEN', 'tl:' + id); if (!(n > TOK_MAX)) break; const old = await cmd('LPOP', 'tl:' + id); if (old) await cmd('DEL', 'tok:' + old); }
    },
    async touchToken(h, ttl, id) {   // 기한을 늘려요 · 예전에 목록 없이 만들어진 토큰도 여기서 목록에 넣어 줘요
      await cmd('EXPIRE', 'tok:' + h, Math.max(60, Math.round(ttl / 1000)));
      if (id) { await cmd('LREM', 'tl:' + id, 0, h); await cmd('RPUSH', 'tl:' + id, h); }
    },
    async delToken(h, id) { await cmd('DEL', 'tok:' + h); if (id) await cmd('LREM', 'tl:' + id, 0, h); },
    async delTokensOf(id, keep) {
      const l = (await cmd('LRANGE', 'tl:' + id, 0, -1)) || [];
      for (const h of l) if (h !== keep) await cmd('DEL', 'tok:' + h);
      await cmd('DEL', 'tl:' + id); if (keep) await cmd('RPUSH', 'tl:' + id, keep);
    },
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

async function issueToken(a) { const t = newToken(); await store.setToken(sha(t), a.id, ttlFor(a)); return t; }
async function createGuest() { const a = blank(); await store.put(a); return { acc: a, token: await issueToken(a) }; }
const touched = new Map();   // 토큰 해시 → 마지막으로 기한을 늘린 시각 (서버가 켜져 있는 동안만 기억해요)
async function byToken(token) {
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return null;
  const h = sha(token), id = await store.idByToken(h); if (!id) return null;
  const a = await store.get(id);
  if (a) {
    const now = Date.now(); a.seen = now; store.put(a).catch(() => {});
    if (now - (touched.get(h) || 0) > 12 * 3600e3) { if (touched.size > 20000) touched.clear(); touched.set(h, now); store.touchToken(h, ttlFor(a), a.id).catch(() => {}); }   // 쓸 때마다 기한이 늘어나요 (하루에 두 번까지만 저장소를 건드려요)
  }
  return a;
}
const COMMON_PASS = new Set(['12345678', '123456789', '1234567890', '12341234', '11111111', '00000000', '87654321', 'password', 'password1', 'password12', 'password123', 'passw0rd', 'qwertyui', 'qwerty123', 'qwer1234', 'asdf1234', 'zxcv1234', 'abcd1234', 'abc12345', 'a1234567', 'aa123456', 'test1234', 'iloveyou', '1q2w3e4r', '1qaz2wsx', 'qazwsxedc', 'asdfghjk', 'zxcvbnm1', 'letmein1', 'welcome1', 'fortress', 'fortress1', 'tank1234', '19871987', '20002000']);
// 새 비밀번호 검사: 8~64자 · 같은 글자 반복 · 흔한 비밀번호 · 아이디가 들어간 비밀번호는 거절해요 (문제가 없으면 빈 문자열)
function weakPass(pass, user) {
  if (typeof pass !== 'string' || pass.length < NEW_PASS_MIN || pass.length > PASS_MAX) return `비밀번호는 ${NEW_PASS_MIN}~${PASS_MAX}자예요`;
  const p = pass.toLowerCase();
  if (/^(.)\1+$/.test(pass)) return '같은 글자만 반복한 비밀번호는 쓸 수 없어요';
  if (COMMON_PASS.has(p)) return '너무 흔한 비밀번호예요. 다른 걸로 정해 주세요';
  if (user && (p === user || (user.length >= 4 && p.includes(user)))) return '아이디가 들어간 비밀번호는 쓸 수 없어요';
  return '';
}
const claiming = new Set();
// 게스트 계정에 아이디·비밀번호를 걸어요 (이미 걸려 있으면 거절)
async function link(a, user, pass) {
  user = String(user || '').trim().toLowerCase();
  if (!a) return { err: '계정을 찾을 수 없어요' };
  if (a.user) return { err: '이미 아이디가 연결된 계정이에요' };
  if (!USER_RE.test(user)) return { err: '아이디는 영어 소문자 · 숫자 · _ 로 3~16자예요' };
  { const w = weakPass(pass, user); if (w) return { err: w }; }
  if (claiming.has(user)) return { err: '이미 쓰고 있는 아이디예요' };
  claiming.add(user);   // 같은 아이디를 동시에 두 명이 연결하려는 경우를 막아요
  try {
    if (await store.idByUser(user)) return { err: '이미 쓰고 있는 아이디예요' };
    let pw; try { pw = await hashPass(pass); } catch (e) { return { err: '서버가 바빠요. 잠시 뒤 다시 해 주세요' }; }
    await store.setUser(user, a.id); a.user = user; a.pass = pw; await store.put(a);
    return { acc: a };
  } finally { claiming.delete(user); }
}
async function login(user, pass, ip) {
  user = String(user || '').trim().toLowerCase();
  const lk = loginLocked(user, ip); if (lk) return { err: `로그인 시도가 너무 많아요. ${Math.ceil(lk / 60000)}분 뒤에 다시 해 주세요` };
  if (typeof pass !== 'string' || pass.length > PASS_MAX) { loginFail(user, ip); return { err: '아이디나 비밀번호가 맞지 않아요' }; }
  const id = USER_RE.test(user) ? await store.idByUser(user) : null, a = id ? await store.get(id) : null;
  let ok = false;
  try { ok = await checkPass(pass, a ? a.pass : DUMMY_REC); } catch (e) { return { err: '서버가 바빠요. 잠시 뒤 다시 해 주세요' }; }
  if (!a || !ok) { loginFail(user, ip); return { err: '아이디나 비밀번호가 맞지 않아요' }; }   // 어느 쪽이 틀렸는지는 알려 주지 않아요
  loginOk(user);
  return { acc: a, token: await issueToken(a) };
}
async function changePass(a, oldPass, newPass, ip, token) {
  if (!a || !a.user) return { err: '아이디가 연결된 계정만 바꿀 수 있어요' };
  const lk = loginLocked(a.user, ip); if (lk) return { err: `시도가 너무 많아요. ${Math.ceil(lk / 60000)}분 뒤에 다시 해 주세요` };
  if (typeof oldPass !== 'string' || oldPass.length > PASS_MAX || !(await checkPass(oldPass, a.pass))) { loginFail(a.user, ip); return { err: '지금 비밀번호가 맞지 않아요' }; }
  loginOk(a.user);
  { const w = weakPass(newPass, a.user); if (w) return { err: w }; }
  if (newPass === oldPass) return { err: '지금 비밀번호와 같아요' };
  try { a.pass = await hashPass(newPass); } catch (e) { return { err: '서버가 바빠요. 잠시 뒤 다시 해 주세요' }; }
  await store.put(a);
  await logoutOthers(a, token);   // 비밀번호를 바꾸면 이 기기 말고 다른 기기의 로그인은 모두 풀려요 (비밀번호가 새어서 바꾸는 경우가 많으니까요)
  return { acc: a };
}
async function logout(token) { if (typeof token === 'string' && token.length === 64) { const h = sha(token), id = await store.idByToken(h); await store.delToken(h, id); } }
// 지금 쓰는 토큰만 남기고 이 계정의 다른 로그인(기기)을 전부 풀어요
async function logoutOthers(a, token) { if (a) await store.delTokensOf(a.id, typeof token === 'string' && token.length === 64 ? sha(token) : null); }
// 사람이 입력한 이름: 제어 문자 · 보이지 않는 문자 · 글자 방향을 뒤집는 문자를 빼고, 공백을 하나로 줄이고, 글자 수(이모지 포함)로 자라요
function cleanText(s, max = 8) {
  const t = String(s == null ? '' : s).normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0e\ufeff\uffa0\ufff9-\ufffb]/g, '')
    .replace(/\s+/g, ' ').trim();
  return Array.from(t).slice(0, max).join('');
}
async function saveProfile(a, nick, icon) { if (!a) return; a.nick = cleanText(nick, 8); a.icon = cleanText(icon, 4); await store.put(a); }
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

// ---------- 시도 제한 ----------
// allowTry: 같은 주소에서 1분에 8번 (계정 연결 · 비밀번호 바꾸기)
const tries = new Map();
function allowTry(key) {
  const now = Date.now(), t = (tries.get(key) || []).filter(x => now - x < 60000);
  if (t.length >= 8) { tries.set(key, t); emit('try_limit', key); return false; }
  t.push(now); tries.set(key, t); return true;
}
// 로그인 실패 잠금: 한 아이디에서 10번 틀리면 5분 · 한 주소에서 20번 틀리면 10분 (성공한 로그인은 세지 않아요 · 여러 주소로 나눠서 때려도 아이디 쪽 잠금에 걸려요)
const fails = new Map();   // 'u:아이디' | 'i:주소' → { n, first, until }
const FAIL_RULES = { u: { max: 10, win: 15 * 60000, lock: 5 * 60000 }, i: { max: 20, win: 10 * 60000, lock: 10 * 60000 } };
function failKey(kind, v) { return kind + ':' + v; }
function lockLeft(kind, v) {
  if (!v) return 0;
  const f = fails.get(failKey(kind, v)); if (!f) return 0;
  const now = Date.now(); return f.until > now ? f.until - now : 0;
}
function addFail(kind, v) {
  if (!v) return;
  const R = FAIL_RULES[kind], k = failKey(kind, v), now = Date.now();
  let f = fails.get(k); if (!f || now - f.first > R.win) f = { n: 0, first: now, until: 0 };
  f.n++; if (f.n >= R.max) { f.until = now + R.lock; f.n = 0; f.first = now; emit(kind === 'u' ? 'lock_user' : 'lock_ip', kind === 'i' ? v : ''); }
  fails.set(k, f);
}
const loginLocked = (user, ip) => Math.max(lockLeft('u', user), lockLeft('i', ip));   // 남은 잠금 시간(ms) · 0 이면 괜찮아요
const loginFail = (user, ip) => { emit('login_fail', ip); addFail('u', user); addFail('i', ip); };
const loginOk = user => { if (user) fails.delete(failKey('u', user)); };
// 게스트 계정 만들기 제한: 같은 주소에서 10분에 30개 (토큰 없이 접속을 계속 새로 해서 계정을 부풀리는 걸 막아요 · 학교·공유기처럼 한 주소에 여럿이 있어도 넉넉해요)
const guests = new Map();
function allowGuest(key) {
  const now = Date.now(), t = (guests.get(key) || []).filter(x => now - x < 600000);
  if (t.length >= 30) { guests.set(key, t); emit('guest_limit', key); return false; }
  t.push(now); guests.set(key, t); return true;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, t] of tries) if (!t.some(x => now - x < 60000)) tries.delete(k);
  for (const [k, t] of guests) if (!t.some(x => now - x < 600000)) guests.delete(k);
  for (const [k, f] of fails) if (f.until <= now && now - f.first > 15 * 60000) fails.delete(k);
}, 60000).unref();

module.exports = { createGuest, byToken, link, login, changePass, logout, logoutOthers, saveProfile, cleanText, weakPass, record, pub, allowTry, allowGuest, setHook, store, update, rankOf };
