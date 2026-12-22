const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const FMAP = require('./maps.js');
const FAUG = require('./augments.js');
const ACC = require('./accounts.js');
const TIERS = require('./tiers.js');
const TSTAT = require('./tankstats.js');   // 모드별 탱크 승률 통계

const path = require('path');
const crypto = require('crypto');
const app = express();
app.disable('x-powered-by');
// 보안 헤더: 화면(index.html)이 스크립트·스타일을 안에 직접 넣어 쓰니 'unsafe-inline' 은 필요해요. 그 대신 다른 곳에서 스크립트를 불러오거나, 다른 사이트가 이 화면을 iframe 에 넣는 건 막아요.
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob:", "media-src 'self' data: blob:", "connect-src 'self' ws: wss:", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
// HTTPS: 프록시가 'http 로 들어왔다'고 알려 주면 https 로 돌려보내요 (토큰 · 비밀번호가 암호화 없이 오가지 않게). 내 컴퓨터(localhost)는 그대로 http 예요. FORCE_HTTPS=off 로 끌 수 있어요.
const isLocalHost = h => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)(:\d+)?$/i.test(String(h || ''));
const FORCE_HTTPS = String(process.env.FORCE_HTTPS || '').toLowerCase() !== 'off';
const protoOf = req => (req.socket && req.socket.encrypted) ? 'https' : (TRUST_HOPS ? String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase() : '');
app.use((req, res, next) => {
  const proto = protoOf(req);
  if (proto === 'https') res.set('Strict-Transport-Security', 'max-age=15552000');   // 6개월 동안 이 사이트는 https 로만
  else if (FORCE_HTTPS && proto === 'http' && !isLocalHost(req.headers.host)) { sec('https_redirect', ''); return res.status(301).set('Location', 'https://' + req.headers.host + req.originalUrl).end(); }
  if (req.path === '/healthz') return res.status(200).set('Content-Type', 'text/plain').end('ok');   // 호스팅의 상태 점검용 (아무 정보도 주지 않아요)
  next();
});
app.use((req, res, next) => {
  res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' });
  next();
});
// 밖으로 내보내는 파일은 화면이 실제로 쓰는 것만 (서버 코드 · 계정 저장 파일 · package.json 등은 절대 내보내지 않아요)
const PUBLIC_FILES = { '/': 'index.html', '/index.html': 'index.html', '/maps.js': 'maps.js', '/augments.js': 'augments.js', '/fusionskins.js': 'fusionskins.js', '/relicicons.js': 'relicicons.js', '/augicons.js': 'augicons.js', '/ebicons.js': 'ebicons.js', '/emojibadge.js': 'emojibadge.js', '/game.js': 'game.js', '/style.css': 'style.css',
  '/manifest.webmanifest': 'manifest.webmanifest', '/sw.js': 'sw.js', '/icon-192.png': 'icon-192.png', '/icon-512.png': 'icon-512.png', '/icon-maskable-512.png': 'icon-maskable-512.png', '/apple-touch-icon.png': 'apple-touch-icon.png' };   // 앱으로 설치(전체화면)에 필요한 파일들
const PUBLIC_TYPES = { '/fusionskins.js': 'application/javascript; charset=utf-8', '/style.css': 'text/css; charset=utf-8', '/game.js': 'application/javascript; charset=utf-8', '/manifest.webmanifest': 'application/manifest+json; charset=utf-8', '/sw.js': 'application/javascript; charset=utf-8' };
// 글자 파일(화면 · 스크립트 · 스타일)은 시작할 때 한 번 압축해 두고(brotli / gzip), 브라우저가 지원하면 그걸 보내요: 약 1MB 가 200KB 안쪽으로 줄어서 처음 열 때와 모바일에서 훨씬 빨라요.
// 'no-cache' + ETag: 열 때마다 "바뀌었나요?"만 물어보고, 그대로면 304(본문 없음)로 끝나요. 새로 배포하면 바로 새 버전이 돌아서 서버와 안 맞는 옛 화면이 남지 않아요.
const zlib = require('zlib'), fsx = require('fs'), cryptoX = require('crypto'), MIN = require('./minify'), MINIFY = process.env.MINIFY !== '0';   // MINIFY=0 이면 원본 그대로 보내요 (디버깅용)
const TEXT_FILES = new Set(['index.html', 'game.js', 'style.css', 'maps.js', 'augments.js', 'fusionskins.js', 'relicicons.js', 'augicons.js', 'ebicons.js', 'emojibadge.js', 'manifest.webmanifest']);
const packed = new Map();
function packFile(f) {
  let p = packed.get(f); const st = fsx.statSync(path.join(__dirname, f));
  if (p && p.mtime === st.mtimeMs) return p;
  let raw = fsx.readFileSync(path.join(__dirname, f));
  if (MINIFY) { try { const t = raw.toString('utf8'), ext = path.extname(f), m = ext === '.js' ? MIN.minJS(t) : ext === '.css' ? MIN.minCSS(t) : ext === '.html' ? MIN.minHTML(t) : null; if (m) raw = Buffer.from(m); } catch (e) { console.error('minify', f, e.message); } }   // 🗜️ 주석·공백을 빼고 보내요 (원본 파일은 그대로)
  p = { mtime: st.mtimeMs, raw, etag: '"' + cryptoX.createHash('sha1').update(raw).digest('base64').slice(0, 20) + '"' };
  p.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });   // 시작할 때 한 번만 하니까 가장 세게 압축해요
  p.gz = zlib.gzipSync(raw, { level: 9 });
  packed.set(f, p); return p;
}
setTimeout(() => { for (const f of TEXT_FILES) { try { packFile(f); } catch (e) {} } }, 50);   // ⚡ 첫 손님이 오기 전에 미리 압축해 둬요 (첫 요청에서 서버가 멈칫하지 않게)
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).set('Allow', 'GET, HEAD').end();
  const f = Object.prototype.hasOwnProperty.call(PUBLIC_FILES, req.path) ? PUBLIC_FILES[req.path] : null;
  if (!f) return res.status(404).end();
  if (PUBLIC_TYPES[req.path]) res.type(PUBLIC_TYPES[req.path]);
  if (TEXT_FILES.has(f)) {
    let p; try { p = packFile(f); } catch (e) { return res.status(404).end(); }
    if (!PUBLIC_TYPES[req.path]) res.type(path.extname(f));
    const ae = String(req.headers['accept-encoding'] || ''), enc = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : '';
    res.set({ 'Cache-Control': 'no-cache', ETag: p.etag, Vary: 'Accept-Encoding' });
    if (req.headers['if-none-match'] === p.etag) return res.status(304).end();
    const body = enc === 'br' ? p.br : enc === 'gzip' ? p.gz : p.raw;
    if (enc) res.set('Content-Encoding', enc);
    res.set('Content-Length', body.length);
    return res.end(req.method === 'HEAD' ? undefined : body);
  }
  if (req.path === '/sw.js') res.set('Cache-Control', 'no-cache'); else res.set('Cache-Control', 'public, max-age=86400');   // 아이콘은 하루 동안 다시 안 받아도 돼요
  res.sendFile(f, { root: __dirname, dotfiles: 'deny' }, e => { if (e && !res.headersSent) res.status(e.status || 404).end(); });
});
const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 8 * 1024,
  perMessageDeflate: { zlibDeflateOptions: { level: 4 }, threshold: 1500, serverNoContextTakeover: true, clientNoContextTakeover: true, concurrencyLimit: 4 } });   // ⚡ 큰 메시지(지형이 든 상태·발사)는 압축해서 보내요: 약 30KB → 수 KB (모바일 데이터·지연 ↓)   // 클라이언트가 보내는 메시지는 아주 작아요(가장 큰 것도 1KB 안쪽) · 큰 메시지는 연결을 끊어요

const { K, W, H, TS, FUEL, STEP } = FMAP;
const G = 500 * K, CRATER = 60, HIT_R = 20 * TS, MAX = 6, RANDOM_MAP = FMAP.PUBLIC;   // 일반 맵 개수 = '랜덤' 번호 (레이저·스나이퍼 전용 맵은 그 뒤 번호라 선택·랜덤에 안 나와요)
const SPAWN = [100, 260, 420, 580, 740, 900].map(x => Math.round(x * W / 1000));   // 월드 폭에 비례해서 흩어 놓아요
const ICONS = ['🪖', '🛡️', '🚀', '⚙️', '🤖', '💣'];
const OLD_ICON = { '🐸': '🛡️', '🐱': '⚙️', '🦖': '💣' }, fixIcon = e => OLD_ICON[e] || e;   // 예전 동물 아이콘 → 사물 아이콘
const rooms = new Map();

// ---------- 탱크(포탄) 종류 ----------
// dmg: 직격 피해 (기본탄 17 → 정통으로 6발 맞으면 HP 100 파괴), rad: 폭발(크레이터) 크기
const KINDS = ['basic', 'incendiary', 'cluster', 'homing', 'heavy', 'pierce', 'laser', 'carpet', 'bumper', 'sniper', 'rail', 'gravity', 'electro', 'grinder', 'frost', 'vampire', 'water', 'explosive', 'intercept', 'plasma', 'echo', 'mortar', 'shadow', 'element', 'splitter', 'phoenix', 'cactus', 'swap'];   // 파열탄은 따로 고르는 탱크가 아니라 분열탄의 두 번째 모드예요 (분열탄 버튼으로 💥분열 ↔ 🎇파열 전환)
const ESC_POOL = KINDS.filter(k => k !== 'rail' && k !== 'intercept' && k !== 'element' && k !== 'phoenix').concat('burster');   // 에스컬레이션이 쏠 때마다 뽑는 포탄 후보 (레일건은 충전이 필요해서, 요격탄은 기본탄과 같아서 뺐어요)
const BO_WIN = 3;
const isBoMode = m => m === 'bo3' || m === 'banpick';   // 세트제 모드 (BO5 · BO5 밴픽)
const TEAMABLE = ['bo3', 'squad', 'chaos'];   // 방장이 '팀전'을 켤 수 있는 모드 (BO5 · 드래프트 · 카오스) — 규칙은 그대로, A팀 vs B팀으로 나뉘어요
const teamRoom = r => r.mode === 'team' || (!!r.teamOn && TEAMABLE.includes(r.mode));
const TWO_MODES = ['mirror', 'banpick'];   // 2명 전용 모드
const BAN_MS = 12000, DRAFT_MS = 15000;   // 밴픽: 금지 탱크 고르는 시간 / 미러전 드래프트: 한 번 고르는 시간
const SQ_PICK_MS = 25000, SQ_SWAP_MS = 15000, SQ_MIN = 2, SQ_MAX = 3;   // 드래프트(squad) 모드: 탱크 편성 시간 · 파괴된 뒤 다음 탱크 고르는 시간 · 편성 탱크 수
const BOMB_FUSE = 3;   // 폭탄 돌리기: 심지 횟수. 폭탄을 든 사람이 못 맞히고 쏠 때마다 하나씩 타요 · 넘겨도 심지는 그대로 이어지고, 다 타면 든 사람이 탈락 (터진 뒤 새 폭탄은 다시 3)
const BULL_ROUNDS = 3, BULL_MISS = 2500;   // 불스아이: 라운드 수 · 못 맞혔거나 못 쏜 라운드의 벌점 거리(px, 목표물 최대 거리보다 멀어요)
const TWO_MSG = '이 모드는 정확히 2명이 있어야 해요';
const BO_PICK_MS = 15000, BO_SHOW_MS = 3500;   // BO5: 세트 결과를 보여준 뒤 다음 세트 탱크를 고르는 시간   // BO5 모드: 먼저 3세트를 이기면 최종 승리
const ZERO_NO = ['hp', 'heal', 'taken', 'drain'];   // 제로 포인트: 체력·방어·회복 증강은 의미가 없어서 선택지에서 빼요
const FIXED_TANK = { escalation: 'escalation', laser: 'laser', sniper: 'sniper', bomb: 'basic', custom: 'basic' };   // 이 모드에서는 모두가 같은 탱크예요 (탱크를 고를 수 없어요)
const LASER_MODE_BOUNCES = 10;   // 레이저 모드: 모두 레이저 탱크 · 반사 횟수는 언제나 10회
const IMPOSSIBLE_TANKS = ['sniper', 'laser'];   // 임파서블 AI 는 이 두 탱크만 써요 (엑스퍼트와 같은 실력)
const isTank = k => KINDS.includes(k) || k === 'escalation' || k === 'random';   // 고를 수 있는 탱크 종류
const ZERO_NO_TANKS = ['plasma', 'echo', 'rail', 'homing'];   // 제로 포인트에서는 이 탱크들을 쓸 수 없어요 (플라즈마·에코·레일건·유도탄)
const tankOk = (mode, k) => !(mode === 'zero' && ZERO_NO_TANKS.includes(k));
const ZERO_TANK_MSG = '제로 포인트에서는 플라즈마·에코·레일건·유도탄을 쓸 수 없어요';
const pickTank = (r, i) => {   // 게임이 시작될 때 i번 자리의 탱크를 확정해요 (랜덤이면 여기서 정해요)
  const sl = r.slots[i], pool = r.mode === 'zero' ? KINDS.filter(k => !ZERO_NO_TANKS.includes(k)) : KINDS;
  if (FIXED_TANK[r.mode]) return FIXED_TANK[r.mode];
  if (r.mode === 'mirror' && r.mirrorTank) return r.mirrorTank;
  if (r.mode === 'squad' && r.squad && r.squad[i]) return r.squad[i][0];   // 드래프트: 편성한 첫 탱크로 시작해요   // 미러전: 둘 다 똑같은 탱크
  if (sl.tourTank) return sl.tourTank;   // 토너먼트: 대진 정하기 때 정해진 탱크를 끝까지 써요 (대진표에 보이는 탱크와 같아요)
  let k = sl.bot && sl.level === 'impossible' ? IMPOSSIBLE_TANKS[Math.floor(Math.random() * IMPOSSIBLE_TANKS.length)] : sl.tank;
  if (k === 'random' || !tankOk(r.mode, k)) k = pool[Math.floor(Math.random() * pool.length)];   // 제로 포인트에서 금지된 탱크가 남아 있어도 랜덤으로 바꿔요
  return k;
};
const SHELL = {
  basic: { dmg: 17, rad: CRATER }, incendiary: { dmg: 10, rad: 40 }, cluster: { dmg: 5, rad: 22 }, homing: { dmg: 12, rad: 45 },
  carpet: { dmg: 20, rad: 40 },   // 융단 폭격: 미사일 1발 정통 20 / 스치면 13 (CARPET_GRAZE) 피해 (신호탄 자체는 피해 없음)
  bumper0: { dmg: 20, rad: 52 }, bumper1: { dmg: 12, rad: 42 }, bumper2: { dmg: 8, rad: 34 },   // 범퍼: 첫 탄 20 / 한 번 튄 탄 12 / 두 번 튄 가장 작은 탄 8
  pierce: { dmg: 17, rad: 30 }, laser: { dmg: 15, rad: 0 },   // 관통탄(기본탄과 같은 17 · 맞은 탱크는 드릴로 2×3 추가 피해) / 레이저(직격만 · 기본 15, 벽에 튕길 때마다 +LASER_BONUS)
  sniper: { dmg: 50, rad: 16 },   // 스나이퍼: 작고 가벼운 탄 · 직격 50 = 체력 100의 절반 · 폭발은 아주 작아요
  heavy: { dmg: 38, rad: Math.round(CRATER * Math.sqrt(6)) },   // 광폭탄: 피해 38(기본탄 17의 약 2배), 폭발 면적 6배(반지름 √6배)
  gravity: { dmg: 16, rad: 75 },   // 중력탄: 블랙홀에 끌려온 탱크가 받는 붕괴 폭발 피해 / 붕괴 크레이터 (아래 GRAV_* 와 같은 값)
  rail: { dmg: 0, rad: 0 },        // 레일건: 단계별 값은 RAIL_LV 에 있어요
  electro: { dmg: 14, rad: 0 },    // 일렉트로: 감전 피해 (아래 ELEC_* 와 같은 값) · 땅은 안 파여요
  shadow: { dmg: 24, rad: 60 },    // 섀도우: 피해 24(기존 15) · 폭발 반경 60(기존 45) + 착탄 자리에 어둠 영역 (아래 SHADOW_* 참고)
  water: { dmg: 26, rad: CRATER },   // 물폭탄: 기본탄(17)보다 센 피해 26 + 착탄 주변에 물 범위가 생겨요 (아래 WATER_* 참고)
  phoenix: { dmg: 17, rad: CRATER },   // 피닉스: 부활 전에는 기본탄과 같은 포탄 · 부활하면 화염탄(소이탄)을 쏴요 (아래 PHX_* 참고)
  vampire: { dmg: 17, rad: CRATER },   // 흡혈탄: 기본탄과 같은 피해·폭발 · 실제로 입힌 피해의 절반만큼 쏜 사람이 회복 (VAMP_RATE)
  frost: { dmg: 18, rad: 40 },      // 냉각탄: 피해 18(기존 14) + 착탄 주변 바닥이 얼어요 (아래 FROST_* 참고)
  explosive: { dmg: 40, rad: 70 },   // 고폭탄: 피해 40 (기존 34 · 기본탄 17의 2배 남짓) + 조금 더 큰 폭발(반지름 70) · 대신 이동 불가 (fuelOf 참고) · 사거리는 SPEED 참고
  intercept: { dmg: 17, rad: CRATER },   // 요격탄: 탄은 기본탄과 완전히 같아요 · 대신 매 차례 요격 티켓이 설치돼요 (아래 ICPT_* 참고)
  plasma: { dmg: 34, rad: 0 },     // 플라즈마: 가까이서 맞는 최대 피해 (거리에 따라 줄어 맵 맨 끝에서 4 · 아래 PLASMA_* 참고) · 땅은 안 파여요
  mortar: { dmg: 46, rad: 75 },    // 박격포: 멀리 떨어진 적일수록 세져요 · 이 값은 최대 피해 (거리 MORTAR_FAR 이상에서 46 · 바로 앞에서는 MORTAR_NEAR_DMG) · 아래 MORTAR_* 참고
  echo: { dmg: 28, rad: 0 },       // 에코: 가장 가까이서 맞는 최대 피해 (거리에 따라 줄어 사거리 끝에서 6 · 아래 ECHO_* 참고) · 땅은 안 파여요 · 벽을 통과해요
  efire: { dmg: 30, rad: 82 }, efrag: { dmg: 8, rad: 30 },   // 엘리먼트 🔥 화염구: 직격 30 · 큰 폭발 / 양옆 불꽃 파편 (작은 폭발)
  ewater: { dmg: 16, rad: CRATER },   // 엘리먼트 💧 해일탄: 직격 16 + 주변 적을 밀어내요 (EL_PUSH_*)
  eearth: { dmg: 18, rad: 46 },       // 엘리먼트 🪨 대지탄: 직격 18 · 땅을 파지 않고 흙더미가 솟아요 (EL_MOUND_*) · rad 는 피해 범위만
  ewind: { dmg: 22, rad: CRATER },    // 엘리먼트 🌪️ 돌풍탄: 직격 22 · 바람을 안 받고, 착탄 지점에 회오리가 생겨 그 안의 탱크가 공중에 떠요 (이동 불가 · 걷히면 추락 피해)
  splitter: { dmg: 16, rad: 70 }, splitter2: { dmg: 8, rad: 30 },
  burster: { dmg: 20, rad: 100 }, burster2: { dmg: 6, rad: 32 },   // 파열탄: 큰 폭발 20 (반경 100) + 사방으로 날아가는 작은 탄 10발 각 6   // 분열탄: 분열될 때 폭발 16 (반경 70) + 작은 탄 6발 각 8 (흩어져 떨어지며 터져요)
  cactus: { dmg: 14, rad: 40 },
  swap: { dmg: 18, rad: 46 },     // 🔁 스왑: 맞힌 탱크와 내 위치가 바뀌어요 (폭발에 피해를 입은 탱크 중 착탄 지점에 가장 가까운 한 대 · 아군은 피해가 없어 안 바뀌어요)    // 🌵 캑터스: 동그란 선인장 탄 · 폭발 14 + 맞은 탱크에 선인장이 박혀 몇 차례 동안 가시 피해 (아래 CACTUS_* 참고)
  grinder: { dmg: 3, rad: 0 },     // 그라인더: 톱니바퀴에 닿은 탱크가 틱마다 받는 피해 (아래 GRIND_* 와 같은 값) · 땅은 안 파여요
};
// ----- 엘리먼트: 버튼 하나로 불→물→흙→바람을 돌려 고르고 쏴요 (players[i].elem: 0~3) -----
const ELEMS = ['efire', 'ewater', 'eearth', 'ewind'];
const EL_FRAG_DX = 150, EL_FRAG_H = 80;            // 🔥 착탄 뒤 불꽃 파편 2개: 양옆 ±150px 에 떨어져요 / 튀어 오르는 높이
const EL_PUSH_R = 210, EL_PUSH_MAX = 170;          // 💧 반경 210px 안의 적을 옆으로 최대 170px (가장자리는 절반 85px)
const EL_MOUND_R = 110, EL_MOUND_H = 95;           // 🪨 반경 110px · 높이 95px 흙더미
const EL_TORNADO_R = 100, EL_TORNADO_TURNS = 2;      // 🌪️ 회오리 반경 100px · 2차례 동안 남아요
const EL_LIFT = 70, EL_FALL_DMG = 12;                // 🌪️ 회오리 안의 탱크가 떠오르는 높이 · 회오리가 걷혀 떨어질 때 피해 (쓰러지지는 않아요 · 0 이면 추락 피해 없음)
const EL_POST_MS = 900;                            // 밀어내기·흙더미가 솟는 연출 시간 (화면)
// ----- 카오스 서든데스: CHAOS_EVERY 턴마다 살아 있는 모두가 증강을 골라요. 선택지에 저주가 섞이고, 가끔은 3장 모두 저주예요 -----
const CHAOS_EVERY = 2, CHAOS_ALL_CURSE = .2, CHAOS_CURSE_SLOT = .34;   // 몇 턴마다 증강 선택 / 선택지 3장이 전부 저주일 확률 / 그 외에 카드 한 장이 저주일 확률
const SHAKY = .12;                                           // 저주 '떨리는 손': 파워 ±12%
// ----- 분열탄: 쏘고 화면 기준 3초 뒤에 터지며 작은 탄들이 주변으로 흩어져요. 3초 전에 땅에 닿으면 터지지 않고 튕기고, 적 탱크에 닿으면 그 자리에서 바로 터져요 -----
const SPLIT_SEC = 3;                                                     // 화면에서 터지기까지 걸리는 시간(초)
const SPLIT_STEPS = Math.round(SPLIT_SEC * 60 * FMAP.SHOT_SPEED) * 4;     // 서버 비행 계산 걸음 수 (경로 한 점 = 4걸음, 화면은 1프레임에 SHOT_SPEED 점)
const SPLIT_N = 6, SPLIT_BOUNCE = .5, SPLIT_FRICTION = .8;                // 작은 탄 수 / 튕길 때 남는 속도 / 땅을 따라 미끄러질 때 남는 속도
const SPLIT_FAN = 55, SPLIT_V = [150, 210];
// ----- 파열탄: 분열탄처럼 날아가다(땅에 닿으면 튕겨요) 정해진 시간이 지나면 '큰 폭발' + 작은 탄 10발이 360° 사방으로 흩어져요. 적 탱크에 닿으면 바로 터져요. 날아가는 동안 화면에서 깜빡여요 (끝이 가까울수록 빨리) -----
const BURST_SEC = 2.5;                                                    // 화면에서 터지기까지 걸리는 시간(초) — 클라이언트(game.js)의 BURST_SEC 와 같아야 해요
const BURST_STEPS = Math.round(BURST_SEC * 60 * FMAP.SHOT_SPEED) * 4;
const BURST_N = 10, BURST_V = [450, 560], BURST_GRAV = .2;                                 // 작은 탄 수 / 속도 범위
const SPLIT_CFG = { steps: SPLIT_STEPS, n: SPLIT_N, v: SPLIT_V, fan: SPLIT_FAN, ring: false };
const BURST_CFG = { steps: BURST_STEPS, n: BURST_N, v: BURST_V, fan: 180, ring: true, inh: .5, g: BURST_GRAV, life: 110 };   // life: 파편이 날아가는 최대 걸음 수 (110 ≈ 0.9초)   // inh: 본체 속도를 파편이 물려받는 비율                                // 작은 탄이 퍼지는 각도(위쪽 기준 ±도) / 속도 범위 (융단 폭격처럼 너무 멀리 가지 않게)
const EXPL_SPEED = 1.35;   // 고폭탄 탄속 배율: 최대 사거리 ≈ 5800px 로 월드 폭(5000px)보다 길어서 맵 어디든 닿아요 (한 걸음 22.5px < 피격 반경 23.4px 라 탱크를 건너뛰지도 않아요) — 클라이언트(game.js)와 같아야 해요
// ----- 박격포: 플라즈마·에코와 반대예요. 쏜 탱크에서 착탄 지점까지 멀수록 피해가 세져요 (가까우면 약하고, 먼 곳을 저격할수록 강해요) -----
const MORTAR_NEAR_DMG = 6, MORTAR_FAR = 3000;   // 바로 앞(거리 0)에 떨어지면 6 · 거리가 3000px 이상이면 최대(46) — 선형으로 늘어요 (기본탄 최대 사거리 ≈ 3200px)
const MORTAR_OVER_SPAN = .5;   // 증강 '종말 가속': 최대 거리(MORTAR_FAR/grow)를 넘은 뒤 그 절반만큼 더 날아가면 추가 피해가 끝까지 붙어요
const mortarDmg = (max, dist, grow = 1, over = 0) => { const far = MORTAR_FAR / grow, d = Math.max(0, dist), base = MORTAR_NEAR_DMG + (max - MORTAR_NEAR_DMG) * Math.min(1, d / far), extra = over > 0 && d > far ? over * Math.min(1, (d - far) / (far * MORTAR_OVER_SPAN)) : 0; return Math.max(1, Math.round(base * (1 + extra))); };   // grow: 증강 '관측병' — 최대 피해에 더 빨리 닿아요 (mods.mortarGrow)
const SPEED = { heavy: Math.sqrt(0.7), gravity: Math.sqrt(0.7), explosive: EXPL_SPEED };   // 광폭탄·중력탄 탄속: 사거리가 속도²에 비례하므로 사거리 70%
const SLOW_ANIM = { explosive: EXPL_SPEED, laser: FMAP.LASER_ANIM };   // 광폭탄·중력탄은 탄속(SPEED)이 이미 느려서 화면 배율은 따로 줄이지 않아요 (예전엔 ×0.6 을 한 번 더 곱해 두 배로 느렸어요)   // 고폭탄은 탄속이 빠른 만큼 화면에서도 빨리 날아가요 (비행 시간은 기본탄과 비슷)   // 화면에서 날아가는 속도 배율 (클라이언트와 같아야 해요)

// ----- 레일건: 충전(턴 소모) → 직선 관통 빔. 충전 단계(0~3)가 클수록 사거리·굵기(범위)·피해가 커져요. 쏘면 충전은 0으로 초기화 -----
const RAIL_MAX = 3;
const RAIL_LV = [   // 단계별: dmg 피해 / len 사거리(px) / wid 빔 반폭=피격 범위(px)
  { dmg: 8, len: 1700, wid: HIT_R * 1.0 },
  { dmg: 13, len: 2450, wid: HIT_R * 1.4 },
  { dmg: 21, len: 3300, wid: HIT_R * 1.9 },
  { dmg: 32, len: 4500, wid: HIT_R * 2.6 },
];
const RAIL_AIM_MIN = -45;       // 레일건은 수평보다 아래(-45°~225°)로도 조준할 수 있어요: 낮은 골짜기의 적도 곧은 빔으로 맞춰야 하니까요
const RAIL_CHARGE_MS = 1300;   // 충전 연출 시간 (이 뒤에 턴이 넘어가요)

// ----- 중력탄: 광폭탄과 같은 사거리. 떨어진 곳에 블랙홀이 생겨 범위 안의 탱크를 중심으로 끌어당긴 뒤 붕괴 폭발 -----
const GRAV_R = 210, GRAV_DMG = 16, GRAV_CRATER = 75, GRAV_GAP = 46;   // 끌어당기는 반경 / 폭파 피해 / 붕괴 크레이터 / 끌려온 탱크끼리 간격
const GRAV_FRAMES = 150;           // 블랙홀 연출 길이 (화면 프레임) — 클라이언트와 같아야 해요
const GRAV_MS = GRAV_FRAMES * 1000 / 60 + 200;
// ----- 일렉트로 · 그라인더: 땅에 닿으면 장판이 생겨 3초 동안 '앞으로(포탄이 날아오던 방향)' 나아가요 -----
// 일렉트로: 전기탄이 떨어지면 좁은 범위(ELEC_R) 안의 적이 ELEC_DMG 감전 피해 → 감전된 탱크마다 '가장 가까운 다른 탱크'(쏜 사람 제외)로 전기가 흘러 ELEC_CHAIN_DMG 피해
// 그라인더: 톱니바퀴가 땅을 타고 굴러가요. 닿아 있는 동안 GRIND_TICK 마다 GRIND_DMG 피해 (탱크마다 최대 GRIND_HITS 번), 너무 가파른 벽을 만나면 그 자리에서 멈춰요
// 이동 경로와 피해는 발사 순간 서버가 한 번에 계산해서 보내요. (탱크는 움직이지 않고, 지형도 안 변하니까 결과가 같아요) 아래 값은 클라이언트(game.js)에도 필요한 것만 같이 보내요
const ZONE_STEP = 50;                                                    // 장판 위치를 기록하는 간격(ms)
const ELEC_R = 110, ELEC_DMG = 14, ELEC_CHAIN_R = Infinity, ELEC_CHAIN_DMG = 8, ELEC_CHAIN_DELAY = 280, ELEC_MS = 1300, ELEC_BOLT_DMG = 8, ELEC_BOLT_DELAY = 420;   // 일렉트로: 감전 범위(px · 좁아요) / 감전 피해 / 방전이 닿는 최대 거리(제한 없음 = 가장 가까운 탱크) / 방전 피해 / 방전이 번지는 시간차(ms) / 연출 길이
const GRIND_MS = 3000, GRIND_SPEED = 220, GRIND_R = 34, GRIND_HIT = GRIND_R + 16, GRIND_DMG = 3, GRIND_TICK = 100, GRIND_HITS = 6, GRIND_CLIMB = 1.7;   // 지속 / 이동 속도 / 톱니바퀴 반지름 / 피격 거리 / 틱당 피해 / 피해 간격(ms) / 탱크 하나가 한 번에 맞는 최대 횟수(6번 = 최대 18) / 오를 수 있는 최대 기울기(높이÷거리)
const DIRECT = HIT_R + 8;          // 이 거리 안이면 직격 → 전체 피해
const SNIPER_G = .3, SNIPER_HIT = HIT_R * .55, SNIPER_ANIM = 1.8;   // 스나이퍼탄: 중력 30% / 피격 범위 55%(작아서 맞추기 어려워요) / 화면에서 날아가는 속도 배율(빨라요)
const segDist = (px, py, x, y, cx, cy) => {   // 점 (cx,cy)와 선분 (px,py)-(x,y) 사이의 거리 (빠른 탄이 작은 판정을 건너뛰지 않게)
  const dx = x - px, dy = y - py, l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, ((cx - px) * dx + (cy - py) * dy) / l2)) : 0;
  return Math.hypot(px + dx * u - cx, py + dy * u - cy);
};
const DRILL_MAX = 900;   // 관통탄이 땅속을 일직선으로 파고 들어가는 최대 길이(px) · 다 파고도 아무도 못 맞히면 터지지 않고 멈춰요 (클라이언트 안내 문구도 같이)
const PIERCE_HIT = HIT_R * 2;      // 관통탄 피격 범위: 기본 판정의 2배
const DRILL_TICK = 2, DRILL_N = 3, DRILL_MS = 850;   // 관통탄 드릴: 맞은 탱크를 2 피해씩 3번 더 갈아요 / 화면에서 갈리는 시간
const LASER_HIT = HIT_R * 1.9;     // 레이저 판정 범위: 기본 판정의 약 1.9배 (빔이 굵은 만큼 넓게)
const MAX_CLIMB = 90;              // 한 걸음(6px)당 최대 오르막 높이 → 약 86° 경사까지 (거의 수직 절벽만 막혀요)
const FIRE_R = 170, FIRE_MS = 3000, BURN_TICK = 500, BURN_DMG = 2;
const PHX_REVIVE_HP = 40, PHX_FIRE_DMG = 1.25;   // 피닉스: 부활하면 최대 체력·체력이 40 으로 고정 (부활 전에 먹은 체력 증강은 사라지고, 부활 뒤에 고른 체력 증강만 더해져요) · 부활 뒤 화염탄(소이탄)은 직격·화상 피해 ×1.25 (부활은 한 판에 딱 한 번)   // 소이탄: 불길 반경 / 3초 지속 / 0.5초마다 2 피해
const FROST_R = 150, FROST_TURNS = 3;   // 냉각탄: 얼음 바닥 반경(px) / 얼음이 남아 있는 차례 수 · 얼음 위에 있던 탱크는 자기 다음 차례에 이동 불가(발사는 가능)
const ICE_GAP = 70, ICE_FUEL = 2;   // 얼음 바닥 위: 이동 간격 70ms(기본 30~40ms 대비 절반 속도) / 한 걸음당 연료 2배
const onIce = (g, q) => (g.ice || []).some(f => Math.hypot(q.x - f.x, tankY(g, q) - f.y) < f.r);
// 물폭탄: 착탄 주변에 물 범위가 WATER_TURNS 차례 동안 남아요. 그 범위 안의 (적) 탱크가 쏘는 포탄은 WATER_DUD 확률로 불발(날아가다 사라짐)
const SHADOW_LIFT = 0.6;   // 어둠 영역 중심을 땅에서 반경의 60% 만큼 위로 올려요 (땅속에 박혀 보이지 않게)
const CACTUS_TICK = 5, CACTUS_TURNS = 3;   // 🌵 캑터스: 선인장이 박힌 탱크가 자기 차례를 시작할 때마다 받는 가시 피해 / 박혀 있는 차례 수
const SHADOW_R = 200, SHADOW_TURNS = 4;   // 섀도우: 어둠 영역 반경(px) / 남아 있는 차례 수 — 영역 안은 지형과 다른 탱크가 안 보이고 자기 탱크만 보여요 (화면 연출이라 서버는 위치만 기억해요)
// 🌋 자연재해 모드: 몇 차례마다 맵 전체에 재해가 일어나요 (토네이도 · 지진 · 화산 분출 · 유성우 중 하나, 같은 게 연달아 나오진 않아요)
const NAT_EVERY = 3;                                   // 차례가 이만큼 넘어갈 때마다 재해
const NAT_KINDS = ['tornado', 'quake', 'volcano', 'meteor', 'tsunami'];
// 🗺️ 어드벤처 테마 이벤트: 자연재해 모드처럼 몇 차례마다 그 테마에 어울리는 이벤트가 일어나요 (모습은 자연재해와 같고 · 이름·설명은 테마에 맞게 · 피해는 조금 약하게)
const ADV_EV_EVERY = 4, ADV_EV_DMG = .7, ADV_EV_STAY = 2;   // 내 차례 4번마다 한 번 (AI 차례는 안 세요) · 토네이도·포탈은 2차례만 남아요
const ADV_EV = {
  meadow: [['tornado', '🌪️ 회오리바람', '언덕을 휩쓰는 회오리 · 안의 탱크는 떠올라 이동 불가']],
  desert: [['sandstorm', '🏜️ 모래폭풍', '모래바람에 시야가 가려져요 · 바람이 세지고 이동력 -15%'], ['drought', '☀️ 가뭄', '물이 말라붙고 불길이 오래 타요 · 이동력 -30%'], ['quake', '🏜️ 사구 붕괴', '모래 언덕이 무너져요 · 모두 피해 · 파묻혀 이동력 -50%']],
  snow: [['blizzard', '🌨️ 블리자드', '눈보라가 몰아쳐요 · 탱크마다 50% 확률로 얼어붙어 이동 불가 · 나머지는 이동력 -50% · 바람이 매우 세져요'], ['heavysnow', '❄️ 폭설', '눈이 쌓여 땅이 솟아요 · 이동력 -25%'], ['quake', '🏔️ 눈사태', '눈더미가 쏟아져 땅 모양이 바뀌어요 · 모두 피해'], ['meteor', '🧊 우박 폭풍', '하늘에서 얼음덩이가 떨어져요 · 맞으면 50% 동결']],
  volcano: [['volcano', '🌋 화산 분출', '용암이 흘러내리며 식어 땅이 솟아요 · 용암탄 주의!'], ['meteor', '🔥 화산탄 비', '불붙은 바위가 쏟아져요 · 착탄 자리에 불길']],
  coast: [['tsunami', '🌊 해일', '파도가 해안을 휩쓸어요 · 휩쓸린 탱크는 옆으로 미끄러져요']],
  canyon: [['quake', '🪨 협곡 붕괴', '절벽이 무너지며 땅 모양이 바뀌어요 · 모두 피해'], ['tornado', '💨 협곡 돌풍', '모래 섞인 돌풍이 옆으로 불어요 · 지나가는 포탄이 바람 방향으로 세게 밀려나요'], ['rock', '🪨 구르는 바위', '바위가 비탈을 굴러가요 · 부딪히면 피해']],
  crystal: [['meteor', '💎 수정 낙하', '천장의 수정이 떨어져요 · 맞으면 파편 지속 피해'], ['quake', '💎 동굴 진동', '동굴이 흔들리며 땅 모양이 바뀌어요 · 모두 피해']],
  night: [['blackhole', '🕳️ 블랙홀', '허공에 블랙홀이 열려요 · 포탄이 중심으로 휘어요 · 한가운데에 닿으면 삼켜져요'], ['meteor', '🌠 유성우', '별똥별이 쏟아져요']],
  jungle: [['quake', '🗿 유적 붕괴', '오래된 유적이 무너지며 땅이 흔들려요 · 모두 피해'], ['tornado', '🌀 정글 돌풍', '낙엽이 휘감겨 돌아요 · 지나가는 포탄이 회오리 중심으로 끌려 들어가요'], ['vine', '🌿 덩굴 속박', '묶인 탱크는 다음 차례에 이동 불가']],
  swamp: [['poison', '☠️ 독극물', '파인 땅에 독극물이 차올라요 · 잠긴 채 내 차례를 맞으면 중독 피해'], ['tsunami', '🟢 늪 범람', '독늪이 넘쳐흘러요 · 휩쓸리면 중독 · 고인 물속에서는 포탄 50% 불발']],
  neon: [['meteor', '🛰️ 위성 파편 낙하', '추락한 위성 조각 · 맞으면 EMP로 이동 불가'], ['blackout', '🌃 도시 정전', '3차례 동안 불이 꺼져요 · 내 차례엔 지형 네온 테두리만 보여요']],
  deep: [['tsunami', '🌊 심해 해류', '거센 해류가 바닥을 휩쓸어요']],
  sakura: [['tornado', '🌸 꽃보라 회오리', '꽃잎 소용돌이가 차례마다 옆으로 흘러가요 · 안의 탱크는 살짝 떠올라요'], ['bell', '🔔 범종 울림', '울림에 탱크가 바깥으로 밀려나요']],
  grave: [['meteor', '👻 망령불 낙하', '도깨비불이 쏟아져 내려요 · 어둠 영역'], ['quake', '🪦 무덤 진동', '땅속에서 손이 올라와 1대를 속박해요 · 모두 피해']],
  ruins: [['quake', '🏚️ 건물 붕괴', '무너지는 건물에 땅이 흔들려요 · 모두 피해 · 먼지구름'], ['meteor', '🧱 잔해 낙하', '부서진 콘크리트가 떨어져요 · 먼지구름']],
  sky: [['tornado', '☁️ 상승 기류', '하늘로 솟는 기류 · 안의 탱크는 아주 높이 떠오르지만 떨어져도 피해가 없어요'], ['meteor', '⚡ 낙뢰', '구름에서 번개가 내리꽂혀요 · 맞으면 다음 차례 이동 불가'], ['gust', '🌬️ 돌풍 반전', '이번 차례의 바람이 뒤집혀요']],
  steel: [['meteor', '💣 요새 포격', '요새 포대가 포탄을 퍼부어요'], ['quake', '⚙️ 기계 진동', '거대한 기계가 땅을 뒤흔들어요 · 모두 피해']],
  lava: [['volcano', '🌋 용암 분출', '용암이 흘러내리며 식어 땅이 솟아요 · 용암탄 주의!'], ['meteor', '🔥 불꽃 비', '불덩이가 쏟아져요 · 착탄 자리에 불길']],
  abyss: [['portal', '🌀 차원 포탈', '허공에 구멍 두 개가 열려요 · 한쪽으로 들어간 포탄은 다른 쪽에서 나와요'], ['meteor', '🕳️ 공허 파편', '심연에서 검은 파편이 쏟아져요 · 어둠 영역'], ['swap', '🔄 위치 교환', '두 탱크의 자리가 뒤바뀌어요']],
  storm: [['tsunami', '🌊 폭풍 해일', '거대한 파도가 덮쳐요'], ['tornado', '🌪️ 용오름', '번개 치는 물기둥 · 안에 있으면 차례마다 감전 피해를 입어요'], ['rain', '🌧️ 폭우', '불이 꺼지고 파인 땅에 빗물이 고여요']],
};
const advEvList = g => ADV_EV[(g.adv && g.adv.th) || ''] || ADV_EV.meadow;
const advEvNext = g => { const L = advEvList(g); g.thNext = L.length > 1 ? L.filter(e => e[0] !== (g.thLast || ''))[Math.floor(Math.random() * (L.length - 1))] || L[0] : L[0]; return g.thNext; };
const NAT_MS = { blackout: 2600, tornado: 2600, quake: 3200, volcano: 6200, meteor: 3600, tsunami: 5200, portal: 2400, blizzard: 3200, heavysnow: 3600, sandstorm: 3000, drought: 3000, poison: 3000, blackhole: 3000, rock: 3200, rain: 3200, bell: 2600, gust: 2200, swap: 2400, vine: 2400 };
const NAT_PORT_R = 84, NAT_PORT_TURNS = 4, NAT_PORT_COOL = 36;   // 🌀 차원 포탈: 입구 반지름 · 남는 차례 · 빠져나온 뒤 다시 빨려 들지 않는 걸음 수   // 재해 연출 시간 (이동안은 아무도 쏘거나 움직일 수 없어요)
const NAT_TOR_R = 115, NAT_TOR_TURNS = 4, NAT_TOR_H = H * .5, NAT_LIFT = 130;   // 🌪️ 중앙 토네이도: 바닥 반경 · 남는 차례 · 깔때기 높이(맵 높이의 절반) · 안의 탱크가 떠오르는 높이 (안의 탱크는 떠올라 못 움직이고, 지나가는 포탄은 바람 따라 위로 빨려 올라가 꼭대기에서 튕겨 나가요 · 걷힐 때 떨어지며 피해)
// 🌪️ 테마별 회오리: 이름만 다른 게 아니라 모습과 능력이 달라요 (r 반경 · lh 탱크가 뜨는 높이 · um 포탄 상승력 배수 · dr 차례마다 옆으로 흐르는 거리 · nf 떨어져도 피해 없음 · sh 안에 있으면 차례마다 감전 피해)
const TOR_V = {
  meadow: { v: 'breeze' },
  jungle: { v: 'leaf', r: 95, lh: 80 },
  sakura: { v: 'petal', r: 140, lh: 90, um: .45, dr: 90 },
  sky:    { v: 'updraft', r: 100, lh: 230, um: 1.5, nf: 1 },
  storm:  { v: 'spout', r: 105, sh: 9 },
  canyon: { v: 'dust', r: 85, lh: 0, um: 0 },
};
const NAT_TOR_UP = 1700 * K / 2.5;   // 더 세게 빨아올려요 (950 → 1700)   // 깔때기 안에서 포탄이 빨려 올라가는 속도(px/s)
const NAT_QUAKE_DMG = 7, NAT_QUAKE_AMP = 95, NAT_QUAKE_SLOPE = .85, NAT_QUAKE_SETTLE = .14;   // 비탈 최대 기울기(px/px) · 지진마다 평균 높이 쪽으로 되돌리는 정도           // 🌍 지진: 모두에게 피해(쓰러지지는 않아요) · 땅이 출렁이는 높이
const NAT_LAVA_N = 8, NAT_LAVA_DMG = 15, NAT_LAVA_R = 60, NAT_LAVA_H = 42, NAT_LAVA_REACH = 80;   // 🌋 화산: 용암탄 수 · 피해 · 떨어진 용암이 굳어 쌓이는 언덕 반경 · 높이 · 피해 범위
const NAT_CONE_R = 280, NAT_CONE_H = 80, NAT_FLOW_DMG = 10;
const NAT_LAVA_V = 8200, NAT_LAVA_CELL = 5, NAT_LAVA_REPOSE = .22, NAT_LAVA_IT = 1500, NAT_LAVA_EMIT = 950, NAT_ERUPT_MS = 800, NAT_FLOW_MS = 3300;   // 용암 양 3600 → 8200 · 더 완만하게 멀리 흘러요   // 🌋 분화구에서 뿜어 나온 용암의 양(칸×px) · 계산 칸 너비(px) · 굳기 전에 흘러갈 수 있는 최소 기울기 · 계산 횟수 · 뿜어 나오는 동안 · 분출 시각(ms) · 다 흘러내리는 시간(ms)   // 🌋 분화구에서 흘러내린 용암이 굳어 화산이 솟는 폭 · 높이 · 흘러내린 용암에 닿은 탱크 피해
const NAT_WAVE_DMG = 12, NAT_WAVE_PUSH = 260, NAT_WAVE_MAX = 520, NAT_WAVE_T0 = 600, NAT_WAVE_MS = 2600;   // 🌊 해일: 휩쓸린 탱크 피해(쓰러지지는 않아요) · 떠밀리는 거리 · 물이 들어오기 시작하는 시각 · 맵 끝에서 끝까지 휩쓰는 시간
// 🌋 자연재해 전용 증강: 재해 피해를 줄여요 (모든 재해 ×natTaken · 재해 종류별 ×natKind[종류]) · 아무리 겹쳐도 원래 피해의 10%(최소 1) 아래로는 안 내려가요
const natScale = (q, d, kind) => { if (!q || !q.mods || !(d > 0)) return d; const f = Math.max(.1, (q.mods.natTaken || 1) * ((q.mods.natKind && q.mods.natKind[kind]) || 1)) * (natMulNow || 1); return gateDmg(q, Math.max(1, Math.round(d * f))); };
let natMulNow = 1;   // 🗺️ 테마 이벤트일 때만 피해를 조금 낮춰요
// 🌦️ 어드벤처 날씨 이벤트: 몇 차례 동안 맵 전체에 날씨가 이어져요 (g.wx) · ☠️ 독극물 구름(g.poison) · 🕳️ 우주 블랙홀 (코스믹 모드와 같은 블랙홀)
const ADV_NEW_EV = ['blizzard', 'heavysnow', 'sandstorm', 'drought', 'poison', 'blackhole', 'rock', 'rain', 'bell', 'gust', 'swap', 'vine', 'blackout'];
const WX_TURNS = 4, WX_WIND_MAX = 12;   // 날씨가 이어지는 차례 수 (탱크 차례가 하나 넘어갈 때마다 1) · 바람은 아무리 세져도 이 값까지
const WX = { blizzard: { wind: 1.6, min: 7, fuel: .5 }, snow: { wind: 1, fuel: .75 }, sand: { wind: 1.4, fuel: .85 }, drought: { wind: 1, fuel: .7 } };   // 블리자드: 바람 ×1.6 (최소 7) · 이동력 -50% · 폭설: 이동력 -25% · 모래폭풍: 바람 ×1.4 · 이동력 -15% (+ 시야 제한) · 가뭄: 이동력 -30% (+ 불길이 오래 타요)
const wxFuel = g => (g.wx && WX[g.wx.k] ? WX[g.wx.k].fuel : 1), wxFire = g => (g.wx && g.wx.k === 'drought' ? 1.8 : 1);
function wxWind(g) { const w = g.wx && WX[g.wx.k]; if (!w || (w.wind === 1 && !w.min)) return; let v = Math.round(g.wind * w.wind); if (w.min && Math.abs(v) < w.min) v = (g.wind < 0 ? -1 : 1) * w.min; g.wind = Math.max(-WX_WIND_MAX, Math.min(WX_WIND_MAX, v)); }
const wxState = g => (g.wx ? { k: g.wx.k, left: g.wx.left } : null);
const SNOW_ADD = 16, SNOW_FILL = .5, SNOW_FILL_MAX = 30;   // ❄️ 폭설: 눈이 쌓이는 두께 · 골짜기는 더 깊이 쌓여요
const POISON_N = 3, POISON_DIG = 90, POISON_TURNS = 4, POISON_DMG = 9, ADV_BH_TURNS = 4;   // ☠️ 독 구름 수 · 반경 · 남는 차례 · 내 차례가 시작될 때 안에 있으면 받는 피해 (쓰러지지는 않아요) · 🕳️ 블랙홀이 남는 차례
const poisonList = g => (g.poison || []).map(z => ({ id: z.id, x0: z.x0, x1: z.x1, y: z.y, left: z.left }));
const inPoison = (g, q) => (g.poison || []).some(z => q.x >= z.x0 && q.x <= z.x1 && g.terrain[q.x] > z.y + 2 && liftOf(g, q) <= 0);   // 독극물에 잠겼는지
const NAT_POOL_D = 110, NAT_POOL_MIN = 10, NAT_POOL_TURNS = 6, NAT_POOL_DUD = .5;   // 🌊 휩쓸고 간 물이 파인 땅에 고여요: 웅덩이 최대 깊이 · 이보다 얕으면 안 고여요 · 마르기까지 차례 · 물속 탱크가 쏜 포탄 불발 확률
// ===== 🌌 코스믹 모드: 중력이 낮고(포탄이 오래 떠 있어요) 2차례마다 우주 이벤트 · 블랙홀(탄이 중심으로 휘고, 중심에 닿으면 삼켜져요) · 운석 · 🛰️ 인공위성(맞히면 보급 상자 또는 궤도 포격) · ☄️ 혜성(맞히면 파편 비 · 그냥 두면 땅에 추락) =====
const COS_G = .6, COS_EVERY = 2, COS_KINDS = ['blackhole', 'meteor', 'satellite', 'comet'];
const COS_BH_R = 46, COS_BH_REACH = 1000, COS_BH_REF = 280, COS_BH_TURNS = 5;            // 블랙홀: 삼키는 반경 · 끌어당기는 범위 · 기준 거리 · 남는 차례
const COS_SAT_R = 42, COS_SAT_TURNS = 6, COS_SAT_STEP = 620;                              // 인공위성: 맞는 반경 · 남는 차례 · 차례마다 도는 거리
const COS_ORB_DMG = 34, COS_ORB_REACH = 115, COS_ORB_CRATER = 72;                         // 궤도 포격
const COS_COM_R = 60, COS_COM_TURNS = 5, COS_COM_FRAGS = 8, COS_COM_FDMG = 16, COS_COM_FREACH = 85, COS_COM_CRASH_DMG = 40, COS_COM_CRASH_REACH = 170, COS_COM_CRASH_CRATER = 115;   // 혜성
const gmul = g => g.mode === 'cosmic' ? COS_G : 1;
const NAT_MET_N = 4, NAT_MET_DMG = 22, NAT_MET_R = 55, NAT_MET_REACH = 100;        // ☄️ 유성우: 운석 수 · 피해 · 구덩이 · 피해 범위
const WATER_R = 180, WATER_TURNS = 3, WATER_DUD = .3;   // 물 범위 반경(px) / 남아 있는 차례 수 / 범위 안에서 쏜 포탄이 불발될 확률
const inPool = (g, i) => { const q = g.players[i]; return !!q && q.hp > 0 && liftOf(g, q) === 0 && (g.pools || []).some(z => q.x >= z.x0 && q.x <= z.x1 && g.terrain[q.x] > z.y + 4); };   // 🌊 고인 물속(탱크 발밑이 수면보다 낮아요)
const poolVol = (T, x0, x1, y) => { let v = 0; for (let x = x0; x <= x1; x++) v += Math.max(0, T[x] - y); return v; };   // 고인 물의 양 (깊이 합)
// 땅이 바뀌면(포탄 구덩이 · 지진 · 화산) 고인 물을 새 땅에 다시 담아요: 같은 양의 물이 가장 깊은 곳부터 차오르고, 둑이 터지면 옆 구덩이로 흘러 들어가 얕아져요 (예전엔 수면 높이·범위가 그대로 남아 네모난 물덩어리가 떠 있었어요)
function reflowPools(g) {   // 고인 물과 독극물을 같은 방식으로 다시 담아요
  if (g.pools && g.pools.length) g.pools = reflowList(g, g.pools);
  if (g.poison && g.poison.length) g.poison = reflowList(g, g.poison);
}
function reflowList(g, list) {
  const T = g.terrain, out = [];
  for (const z of list) {
    const V = z.v != null ? z.v : poolVol(T, z.x0, z.x1, z.y);
    let seed = -1, deep = -Infinity;
    for (let x = Math.max(0, z.x0 - 40); x <= Math.min(W - 1, z.x1 + 40); x++) if (T[x] > deep) { deep = T[x]; seed = x; }   // 지금 땅에서 가장 낮은 곳
    if (seed < 0 || V < 30) continue;
    const LIM = 700, span = L => { let a = seed, b = seed; while (a > 0 && seed - a < LIM && T[a - 1] > L) a--; while (b < W - 1 && b - seed < LIM && T[b + 1] > L) b++; return [a, b]; };
    let lo = deep - 400, hi = deep, best = null;   // 수면 높이 L 을 이분 탐색 (y 가 작을수록 수면이 높고 물이 많아요)
    for (let k = 0; k < 26; k++) { const L = (lo + hi) / 2, [a, b] = span(L), v = poolVol(T, a, b, L); best = [a, b, L]; if (v > V) lo = L; else hi = L; }
    const [a, b, L] = best, y = Math.round(L);
    if (deep - y < NAT_POOL_MIN * .5 || b - a < 12) continue;   // 너무 얕아지면 땅에 스며들어 사라져요
    out.push({ ...z, x0: a, x1: b, y, v: V });
  }
  return out;
}
const poolList = g => (g.pools || []).map(z => ({ id: z.id, x0: z.x0, x1: z.x1, y: z.y, left: z.left }));
function findPools(T) {   // 파인 땅(양옆이 더 높은 곳)에 물이 고이는 범위: 빗물 고이기 계산 + 너무 깊으면 바닥에서 NAT_POOL_D 까지만
  const n = T.length, lv = new Array(n), out = [];
  let m = -Infinity; for (let x = 0; x < n; x++) { m = Math.max(m, -T[x]); lv[x] = m; }   // 높이 = -y
  m = -Infinity; for (let x = n - 1; x >= 0; x--) { m = Math.max(m, -T[x]); lv[x] = Math.min(lv[x], m); }
  let x = 0;
  while (x < n) {
    if (lv[x] + T[x] < NAT_POOL_MIN) { x++; continue; }   // 물 깊이 = 수면 높이 - 땅 높이
    let a = x; while (x < n && lv[x] + T[x] >= 1) x++;
    let b = x - 1; if (b - a < 24) continue;
    let bot = -Infinity; for (let k = a; k <= b; k++) bot = Math.max(bot, T[k]);
    const y = Math.max(-lv[a], bot - NAT_POOL_D);   // 수면 y
    let k = a;   // 깊이를 줄였으면 웅덩이가 여러 개로 갈라질 수 있어요
    while (k <= b) { if (T[k] <= y + 2) { k++; continue; } const s0 = k; while (k <= b && T[k] > y + 2) k++; if (k - s0 >= 20) out.push({ x0: s0, x1: k - 1, y: Math.round(y) }); }
  }
  return out;
}
const inWater = (g, i) => { const q = g.players[i]; return (g.water || []).some(z => !isAlly(g, z.by, i) && Math.hypot(q.x - z.x, tankY(g, q) - z.y) < z.r); };
// 요격탄: 자기 차례를 ICPT_EVERY 번 맞을 때마다(첫 차례 · 3번째 · 5번째…) 그 자리에 요격 터렛을 설치해요. 터렛은 다음 설치 때까지 필드에 남고, 새로 설치하면 이전 것은 사라져요. 탄은 기본탄과 같아서 평소처럼 쏠 수 있어요.
// 적이 쏜 포탄이 터렛 범위(ICPT_R) 안에 들어오면 그중 한 발에 대해 요격을 시도하고(포탄 한 번에 한 번), 성공 확률은 ICPT_P 예요. 터렛은 몇 번이든 쓸 수 있어요.
const ICPT_R = 280, ICPT_P = .35, ICPT_EVERY = 2;   // (증강: 광역 레이더 icptR · 정밀 추적 icptP · 이중 터렛 tickets) · 터렛 설치 주기(자기 차례 수)
const icptCap = q => 1 + q.mods.tickets;   // 터렛이 적 포탄 한 번에 요격을 시도하는 최대 발수   // 요격 범위 반경(px) / 요격 성공 확률 — 클라이언트(game.js)와 같아야 해요
function intercepts(g, shooter, shells) {   // 발사 직후 비행 경로가 나온 뒤 호출 · 요격된 포탄은 경로가 잘리고 착탄·피해가 사라져요
  const out = [];
  g.players.forEach((q, i) => {
    if (q.tank !== 'intercept' || !q.turret || q.hp <= 0 || !q.on || i === shooter || isAlly(g, shooter, i)) return;
    const cx = q.turret.x, cy = q.turret.y, R = ICPT_R * q.mods.icptR, P = Math.min(1, ICPT_P + q.mods.icptP);
    for (let n = 0; n < icptCap(q); n++) {   // 터렛은 적이 한 번 쏠 때 포탄 한 발씩 (이중 터렛이면 최대 2발) 요격을 시도해요
      let best = null;   // 범위에 가장 먼저 들어온 포탄 한 발
      shells.forEach((s, si) => {
        if (s.icpt || s.dudShell || !s.path || s.path.length < 2 || (s.triedBy || []).includes(i)) return;
        const from = s.sub ? s.n0 : 0;   // 분열탄·파열탄의 작은 탄은 경로 앞부분이 본체와 같아요: 본체가 날아간 구간은 본체가 맡고, 작은 탄은 갈라진 뒤(n0~)부터만 따로 요격해요
        const k = s.path.findIndex((pt, pi) => pi >= from && Math.hypot(pt[0] - cx, pt[1] - cy) < R);
        if (k >= 0 && (!best || k < best.k)) best = { s, si, k };
      });
      if (!best) break;
      const ok = Math.random() < P, pt = best.s.path[best.k];
      (best.s.triedBy = best.s.triedBy || []).push(i);
      out.push({ by: i, si: best.si, idx: best.k, x: pt[0], y: pt[1], tx: cx, ty: cy, ok });
      if (ok) {   // 요격 성공: 그 지점에서 포탄이 터져 사라져요 (지형 파임·피해·장판 없음)
        best.s.path = best.s.path.slice(0, best.k + 1);
        best.s.impact = null; best.s.hit = null; best.s.hd = 0; best.s.icpt = true;
        if (best.s.splits) best.s.splits = best.s.splits.filter(q2 => q2 <= best.k);   // 범퍼탄: 잘려 나간 경로의 튕김 지점은 버려요
        if (!best.s.sub) shells.forEach(q2 => { if (q2.sub) { q2.path = q2.path.slice(0, best.k + 1); q2.impact = null; q2.hit = null; q2.hd = 0; q2.icpt = true; } });   // 분열탄·파열탄 본체가 격추되면 아직 갈라지기 전이라 작은 탄도 함께 사라져요 (예전엔 본체만 사라지고 작은 탄은 그대로 날아가 터졌어요)
      }
    }
  });
  return out;
}
const VAMP_RATE = .5;                // 흡혈탄: 입힌 피해 대비 회복 비율
const CLUSTER_N = 8;               // 집속탄 한 번에 나가는 소탄 수
const FUSE_ANI_MS = 5900;
const ORDER_GO = 3600, ORDER_MS = 15000, THEME_INTRO_MS = 4600, BOSS_INTRO_MS = 4500;   // BOSS_INTRO_MS: 보스 스테이지 경고 인트로
   // THEME_INTRO_MS: 어드벤처 새 챕터의 테마 인트로 (화면과 같은 길이)   // 순서 정하기: 시작 연출(로딩+등장) 시간 / 조준·발사 제한시간
const TUT_MS = 90000;   // 튜토리얼 방: 순서 정하기 · 증강 고르기 제한시간 (천천히 읽어도 돼요)
// 융단 폭격: 가벼운 신호탄(피해 없음)이 날아가 땅에서 조금 구른 뒤, 붉은 연기가 피어나고 위에서 미사일 3발이 수직으로 떨어져요. (시간 단위 = 화면 애니메이션 프레임)
const CARPET_GLOW = 70, CARPET_GAP = 16, CARPET_FALL = 34, CARPET_SPREAD = 110, CARPET_WIND = 1.6;   // 신호탄은 가벼워서 바람을 1.6배 더 타요
const CARPET_GRAZE = 13;           // 융단 폭격 미사일에 스쳐 맞았을 때 피해
const BUMPER_BOUNCES = 2, BUMPER_HIT = Math.min(HIT_R * 1.4, DIRECT - 1);   // 범퍼탄은 커진 만큼 탱크 피격 범위도 넓어요
const BUMPER_SPREAD = .2;          // 범퍼탄이 튀는 횟수 (튈 때마다 좌우로 2개씩 쪼개져요)
const DUD = 0.25, HOMING_TURN = 2.2; // 유도탄 불발 확률 / 초당 최대 회전각(rad)

const SEND_BUF_MAX = 4 * 1024 * 1024;   // 받아 가지 못해 쌓인 데이터가 이만큼 넘으면 그 연결은 끊어요 (그대로 두면 서버 메모리가 계속 늘어요)
const send = (ws, m) => { if (!ws || ws.readyState !== 1) return; if (ws.bufferedAmount > SEND_BUF_MAX) { try { ws.terminate(); } catch (e) {} return; } ws.send(JSON.stringify(m)); };   // 봇 슬롯은 ws 가 없어서 조용히 건너뛰어요
// FUEL, STEP 은 maps.js 에서 가져와요
const rndWind = () => Math.round(Math.random() * 20 - 10);
const count = r => r.slots.filter(Boolean).length;
const host = r => r.slots.findIndex(Boolean);
const toRoom = (r, m) => { r.slots.forEach(s => s && send(s.ws, m)); if (r.watch) r.watch.forEach(w => send(w, m)); };   // 토너먼트 경기방은 관전자(watch)에게도 보내요
const slotRp = s => (!s ? null : s.bot ? (s.rankRp != null ? s.rankRp : null) : s.ws && s.ws.acc ? s.ws.acc.rp | 0 : null);   // 티어 표시용 점수 (랭크전 AI 는 내 티어에 맞춘 점수)
const slotPl = s => (!s ? null : s.bot ? (s.rankRp != null ? 5 : null) : s.ws && s.ws.acc ? Math.min(5, s.ws.acc.placed | 0) : null);   // 배치고사 진행 (5 = 끝)
const roomMsg = r => ({ type: 'room', code: r.code, host: host(r), mapId: r.mapId, mode: r.mode, team: teamRoom(r), solo: !!r.solo, wave: r.wave ? r.wave.n : 0, waveBest: r.wave ? r.wave.best : 0, adv: !!(r.wave && r.wave.adv), bots: r.slots.map(s => (s && s.bot ? s.level : null)), teams: r.slots.map(s => s && s.team), tanks: r.slots.map(s => s && (FIXED_TANK[r.mode] || (r.mode === 'mirror' ? 'random' : tankOk(r.mode, s.tank) ? s.tank : 'random'))), names: r.slots.map(s => s && s.name), icons: r.slots.map(s => s && s.icon), rps: r.slots.map(slotRp), pls: r.slots.map(slotPl), ranked: !!r.ranked, rankAt: r.rankAt || 0, rated: !!rateKind(r, null) || r.mode === 'tournament', priv: !!r.priv, ready: r.slots.map((s, i) => !!s && (s.bot || i === host(r) || !!s.ready)) });   // ready: 준비 완료 (AI · 방장은 늘 준비)   // rps: 티어 표시용 점수 · ranked: 랭크전 방 · rankAt: 자동 시작 시각 · rated: 점수가 걸린 방
const listMsg = () => ({
  type: 'rooms',
  rooms: [...rooms.values()].filter(r => !r.solo && !r.ranked && !r.priv).map(r => ({
    code: r.code, count: count(r), map: r.mapId, mode: r.mode, team: teamRoom(r), host: r.slots[host(r)].name, playing: !!r.game || !!r.tour,
  })),
});
const pushList = () => { const m = listMsg(); wss.clients.forEach(c => !c.room && send(c, m)); };

function newCode() {
  let c;
  do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join('');   // 예측할 수 없는 난수 (방 목록에는 코드가 보이니, 코드는 비밀이 아니라 '겹치지 않게' 만드는 용도예요)
  while (rooms.has(c));
  return c;
}

// ----- 증강 헬퍼: 능력치는 p.mods (augments.js 의 calc 결과) 에 모여 있어요 -----
const fuelBase = (g, i) => g.players[i].tank === 'explosive' ? 0 : Math.round(FUEL * g.players[i].mods.fuel);
const fuelOf = (g, i) => { const b = g.mode === 'ap' ? (g.players[i].apFuel || 0) : fuelBase(g, i); const z = g.players[i].hzCur, m = z === 'shock' || z === 'emp' ? 0 : z === 'sand' ? .5 : 1; return Math.round((g.wx ? b * wxFuel(g) : b) * m); };   // ⚡ 행동력 모드: 연료는 '이동'에 행동력을 써서 사야 생겨요
// ===== ⏱ 차례 제한시간: 사람이 30초 안에 안 쏘면 차례를 넘겨요 (연속으로 놓치면 10초로 줄고, 연결이 끊긴 사람은 6초) · 튜토리얼·AI 차례에는 없어요 =====
const TURN_MS = 30000, TURN_MS_AFK = 10000, TURN_MS_GONE = 6000, AFK_AT = 2;
function clockLimit(g) {   // 지금 차례 사람의 제한시간(ms) · 시계가 필요 없으면 null
  const r = g._r, p = g.players[g.turn];
  if (!r || r.tut || !p || !p.on || p.hp <= 0 || isBot(r, g.turn)) return null;
  const sl = r.slots[g.turn]; let lim = (p.afk || 0) >= AFK_AT ? TURN_MS_AFK : TURN_MS;
  if (sl && sl.gone) lim = Math.min(lim, TURN_MS_GONE);
  return lim;
}
function turnClock(g) {   // 이번 차례에 남은 시간(ms) · 시계를 안 쓰는 상태면 null (처음 부를 때 시작해요)
  const lim = g.phase === 'play' && !g.busy && g.winner === -1 ? clockLimit(g) : null;
  if (lim == null) { g.tcKey = null; return null; }
  const key = g.turn + '|' + (g.turnSeq | 0) + '|' + (g.shotSeq | 0);   // 차례가 넘어가거나 한 발 쏠 때마다 새로 시작해요 (⚡ 행동력 모드는 같은 사람이 이어서 쏴요)
  if (g.tcKey !== key) { g.tcKey = key; g.tcAt = Date.now(); }
  return Math.max(0, g.tcAt + lim - Date.now());
}
function clockTick(r) {
  const g = r.game; if (!g || g.winner !== -1) return;
  const left = turnClock(g); if (left == null || left > 0) return;
  const i = g.turn, p = g.players[i], sl = r.slots[i]; if (!p || r.game !== g) return;
  p.afk = (p.afk || 0) + 1; g.tcKey = null;
  toRoom(r, { type: 'note', msg: `⏱ ${sl && sl.name || '플레이어'} 님이 시간 안에 쏘지 못해서 차례를 넘겨요` });
  if (g.mode === 'bomb' && doFire(r, i, 60 + Math.random() * 60, 45 + Math.random() * 30, false, true)) return;   // 폭탄 돌리기: 안 쏘면 심지가 안 타서, 대신 아무렇게나 한 발 쏴요
  afterShot(r, g, false, true);
}
setInterval(() => { rooms.forEach(r => { try { clockTick(r); if (r.tour) r.tour.matches.forEach(mt => mt.state === 'live' && mt.room && clockTick(mt.room)); } catch (e) { console.error('clock', e && e.stack || e); } }); }, 1000);

// ===== ⚡ 행동력(AP) 모드: 매 차례 행동력 +3 (최대 6, 남으면 다음 차례로) · 이동 1 · 사격 2 · 수리 2 (차례당 1번) =====
const AP_GAIN = 3, AP_MAX = 6, AP_SHOT = 2, AP_MOVE = 1, AP_FIX = 2, AP_FIX_HP = 10;   // 수리: 사격과 같은 행동력 2 · 체력 +10 · 차례당 1번만
function apGrant(g) {   // 새 차례의 첫 알림 때 한 번만: 행동력을 채우고 연료는 0 에서 시작
  if (g.mode !== 'ap' || g.apGiven || g.phase === 'order' || g.winner !== -1) return;
  const tp = g.players[g.turn]; if (!tp) return;
  g.apGiven = true; g.apFixed = false; tp.ap = Math.min(AP_MAX, (tp.ap || 0) + AP_GAIN); tp.apFuel = 0; g.fuel = 0;
}
const apKeep = g => g.mode === 'ap' && g.winner === -1 && g.players[g.turn] && g.players[g.turn].on && g.players[g.turn].hp > 0 && (g.players[g.turn].ap || 0) >= AP_SHOT;   // 행동력이 남았으면 같은 사람이 이어서 쏴요
function apAct(r, i, act) {
  const g = r.game; if (!g || g.mode !== 'ap' || g.phase !== 'play' || g.winner !== -1 || g.busy || g.turn !== i) return;
  const p = g.players[i]; if (!p || p.hp <= 0) return;
  if (act === 'move') {
    if ((p.ap || 0) < AP_MOVE || g.frozen || liftOf(g, p) > 0 || fuelBase(g, i) <= 0) return;
    p.ap -= AP_MOVE; g.fuel += fuelBase(g, i); p.apFuel = g.fuel;
    toRoom(r, { type: 'apfx', i, act, ap: p.ap }); toRoom(r, turnMsg(g));
  } else if (act === 'fix') {
    if ((p.ap || 0) < AP_FIX || p.hp >= p.maxHp || g.apFixed) return;
    g.apFixed = true;
    p.ap -= AP_FIX; const h0 = p.hp; p.hp = Math.min(p.maxHp, p.hp + AP_FIX_HP); p.lastHp = Math.max(p.lastHp || 0, p.hp);
    toRoom(r, { type: 'apfx', i, act, ap: p.ap, heal: p.hp - h0, hp: p.hp }); toRoom(r, turnMsg(g));
  } else if (act === 'end') {   // 남은 행동력은 아껴 두고 차례를 넘겨요
    toRoom(r, { type: 'apfx', i, act, ap: p.ap });
    afterShot(r, g, false, true);
  }
}   // 고폭탄 포대는 바퀴가 없어서 연료 0 = 이동 불가
const iceList = g => (g.ice || []).map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r, left: q.left }));
const darkList = g => (g.dark || []).map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r, left: q.left, by: q.by }));
const waterList = g => (g.water || []).map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r, left: q.left, by: q.by }));
const turnMsg = g => (apGrant(g), fzGrant(g), bossTurn(g), { type: 'turn', vine: g.vine || [], healFx: g.healFx && g.healFx.length ? g.healFx : null, bossPat: g.bossPat || null, omen: g.omen || null, glLeft: g.mode === 'glitch' ? GL_MAP_EVERY - (g.glN || 0) % GL_MAP_EVERY : null, fz: g.fz || null, cos: cosState(g), tleft: turnClock(g), ap: g.mode === 'ap' ? g.players.map(p => p.ap || 0) : null, apFixed: !!g.apFixed, apCost: g.mode === 'ap' ? { gain: AP_GAIN, max: AP_MAX, shot: AP_SHOT, move: AP_MOVE, fix: AP_FIX, fixHp: AP_FIX_HP } : null, tor: tornadoList(g), wx: wxState(g), pz: poisonList(g), vine: g.vine || [], pois: g.poisFx || null, ports: g.portals && g.portals.length ? g.portals : null, lift: g.players.map(q => liftOf(g, q)), fall: g.fallFx || null, chaosLeft: g.mode === 'chaos' ? CHAOS_EVERY - (g.chaosN || 0) % CHAOS_EVERY : null, natLeft: g.mode === 'disaster' ? NAT_EVERY - (g.natN || 0) % NAT_EVERY : g.adv && g.adv.kind !== 'reward' ? ADV_EV_EVERY - (g.thN || 0) % ADV_EV_EVERY : null, thEv: g.adv && g.adv.kind !== 'reward' ? (g.thNext || advEvNext(g))[1] : null, turn: g.turn, wind: g.wind, fuel: g.fuel, fuelMax: fuelOf(g, g.turn), rings: g.rings, crate: crateOf(g), frozen: !!g.frozen, frz: g.players.map(p => p.frz || 0), tk: g.players.map(p => p.ticket || 0), tur: g.players.map(p => p.turret || null), ice: iceList(g), water: waterList(g), pools: poolList(g), dark: darkList(g), th: g.players.map(p => p.thorn ? p.thorn.left : 0), prick: g.prickFx || null, bossFx: g.bossFx && g.bossFx.length ? g.bossFx : null, sh: g.adv ? g.players.map(p => p.shield || 0) : null });

// ----- 튕김 링: 2~3개가 떠 있다가 2~5턴 뒤에 사라지고, 다른 자리에 새로 나타나요 -----
// ----- 보급 상자: 몇 바퀴마다 하늘에서 낙하산을 타고 내려와요. 이동해서 상자 위를 지나가면 획득! 안에는 회복 / 피해 2배(1회용) / 다른 탱크의 탄 1발 중 하나가 들어 있어요 -----
const SUP_ROUNDS = 2, SUP_MIN_TURNS = 4, SUP_KEEP_ROUNDS = 3;   // 살아 있는 탱크 수 × SUP_ROUNDS 차례마다 (최소 SUP_MIN_TURNS 차례) 새 상자 · 안 먹으면 SUP_KEEP_ROUNDS 바퀴 뒤 사라져요
const SUP_R = 40, SUP_HEAL = 30, SUP_DBL = 2;               // 획득 거리(px) · 회복량 · 피해 배율 (한 번 쏠 때만)
const SUP_POOL = ESC_POOL.concat('rail', 'element', 'teleport').filter(k => k !== 'basic');   // + 텔레포트탄: 보급에서만 나오는 탄 (떨어진 자리로 내 탱크가 순간이동)   // 보급탄 후보: 에스컬레이션 후보 + 레일건(3단계 충전 상태로) + 엘리먼트(불·물·땅·바람 중 무작위)
const SUP_W = { heal: 4, dbl: 3, ammo: 3, aug: 2 };                 // aug: 증강 하나를 3개 중에서 골라요                 // 상자 안 내용물 확률 가중치
const SUP_NO_MODES = ['zero', 'bomb', 'laser', 'sniper'];   // 한 방 / 피해 없는 / 전용 맵 모드에서는 보급이 의미 없어서 빼요
const crateOf = g => g.crate ? { id: g.crate.id, x: g.crate.x, left: g.crate.left, fresh: !!g.crate.fresh } : null;
const supplyOn = g => !SUP_NO_MODES.includes(g.mode) && !(g.tm && g.tm.seed) && g.phase !== 'order';
function tickSupply(g) {   // 차례가 넘어갈 때마다 부르는 보급 타이머
  if (!supplyOn(g)) { g.crate = null; return; }
  g.supN = (g.supN || 0) + 1;
  if (g.crate) { g.crate.fresh = false; if (--g.crate.left <= 0) g.crate = null; return; }   // 안 먹은 상자는 시간이 지나면 사라져요
  const live = g.players.filter(p => p.on && p.hp > 0), every = Math.max(SUP_MIN_TURNS, live.length * SUP_ROUNDS);
  if (g.supN % every !== 0) return;
  const xs = live.map(p => p.x);
  for (let t = 0; t < 60; t++) {   // 탱크와 너무 가깝거나 벽 위는 피해서 떨어져요
    const x = Math.round(220 + Math.random() * (W - 440));
    if (xs.some(px => Math.abs(px - x) < 160) || (g.walls && g.walls.some(w => x > w[0] - 60 && x < w[1] + 60))) continue;
    g.crate = { id: ++g.crateSeq, x, left: live.length * SUP_KEEP_ROUNDS, fresh: true };
    return;
  }
}
function pickCrate(r, g, i) {   // i번 탱크가 상자를 먹었어요: 내용물은 이 순간 정해져요
  const c = g.crate, p = g.players[i]; if (!c || !p) return;
  g.crate = null;
  const ammoPool = SUP_POOL.filter(k => k !== p.tank && !(k === 'burster' && p.tank === 'splitter'));   // 레일건·엘리먼트까지 모든 탄이 나와요
  const bag = Object.keys(SUP_W).flatMap(k => Array(SUP_W[k]).fill(k));
  let t = bag[Math.floor(Math.random() * bag.length)];
  if (t === 'ammo' && (isBot(r, i) || g.mode === 'escalation' || !ammoPool.length)) t = Math.random() < .5 ? 'heal' : 'dbl';
  if (t === 'aug' && (g.mode === 'chaos' || !offerFor(g, p).length)) t = 'heal';   // 더 고를 증강이 없거나 카오스(강제 증강 모드)면 회복으로   // AI 는 다른 탱크 포탄을 못 써요 · 에스컬레이션은 이미 매번 포탄이 바뀌어요
  const ev = { type: 'crate', ev: 'pick', id: c.id, i, t };
  if (t === 'heal') {
    const d = p.lastHp - p.hp; if (d > 0) p.lostFrac += d / p.maxHp;   // 회복 전에 입은 피해는 증강 지급 계산에 먼저 세요
    const b = p.hp; p.hp = Math.min(p.maxHp, p.hp + SUP_HEAL); p.lastHp = p.hp; ev.amt = p.hp - b;
  } else if (t === 'dbl') p.dbl = true;
  else if (t === 'ammo') { p.sup = ammoPool[Math.floor(Math.random() * ammoPool.length)]; ev.kind = p.sup; }
  ev.hp = p.hp; ev.dbl = !!p.dbl; ev.sup = p.sup || null;
  toRoom(r, ev);
  if (t === 'aug') { g.crateFuel = g.fuel; setTimeout(() => { if (r.game === g && g.winner === -1 && g.phase === 'play' && !g.busy) startAugment(r, g, [i], 'crate'); else if (r.game === g) g.crateOwed = (g.crateOwed || []).concat(i); }, 600); }   // 🃏 증강 상자: 잠깐 뒤 그 사람만 증강 3개 중 하나를 골라요 (이동 중이던 연료는 그대로)
}
function tickRings(g, init) {
  if (!init) { g.rings.forEach(q => q.ttl--); g.rings = g.rings.filter(q => q.ttl > 0); }
  const target = 2 + Math.floor(Math.random() * 2), xs = g.players.filter(p => p.on && p.hp > 0).map(p => p.x);
  if (g.rings.length >= target) return;
  const add = FMAP.makeRings(g.terrain, xs, target - g.rings.length, g.rings);
  add.forEach(q => { q.id = ++g.ringSeq; q.ttl = 2 + Math.floor(Math.random() * 4); });
  g.rings = g.rings.concat(add);
}
const BOSS_CAP = .18, BOSS_OVER = .3, BOSS_OVER2 = .08;   // 상한의 3배를 넘는 피해는 8% 만   // 🛡️ 보스 보호막: 한 발 피해 상한(최대 체력 비율) · 넘친 피해가 들어가는 비율
// ⚠ 시스템:오류 융합탄: 탄마다 피해 차이가 너무 커서(집속 5 ~ 저격 50) 약한 탄은 끌어올리고 전체적으로 더 세게 해요 (체력 300 기준)
//   · 기본 ×GL_DMG_MUL · 약한 탄은 기본 피해가 GL_DMG_MIN 정도 되도록 더 올려요 (최대 GL_DMG_CAP 배) · 작은 파편은 ×GL_FRAG_MUL
const GL_DMG_MUL = 1.6, GL_DMG_MIN = 26, GL_DMG_CAP = 4, GL_FRAG_MUL = 2.2, GL_FRAG = new Set(['cluster', 'bumper1', 'bumper2', 'splitter2', 'burster2', 'efrag']);
function glFuseMul(kind) {
  if (GL_FRAG.has(kind)) return GL_FRAG_MUL;
  const base = (SHELL[kind] || SHELL.basic).dmg || 0;
  return base > 0 ? Math.min(GL_DMG_CAP, Math.max(GL_DMG_MUL, GL_DMG_MIN / base)) : 1;
}
const ULT_NERF = .6, ULT_CAP = .4;   // ⚖️ 궁극기 너프: 피해 ×0.6 · 궁극기 한 번으로 깎이는 양은 최대 체력의 40% 까지 (보스가 주거나 받는 피해는 그대로)
function scaleDmg(g, from, to, amt, kind, mul = 1) {   // 주는 쪽 · 받는 쪽 증강을 반영한 최종 피해
  if (g.mode === 'bomb') {   // 폭탄 돌리기: 피해는 없어요 · 폭탄을 든 사람이 맞히면 그 탱크가 다음 폭탄 주인 후보예요
    if (amt > 0 && g.bomb && from === g.bomb.holder && to !== from && g.players[to] && g.players[to].hp > 0) g.bombHits.add(to);
    return 0;
  }
  const a = g.players[from] && g.players[from].mods, b = g.players[to].mods, k0 = String(kind).replace(/\d+$/, ''), k = k0 === 'burster' && g.players[from] && g.players[from].tank === 'splitter' ? 'splitter' : k0;   // 분열탄 탱크의 파열 모드도 분열탄 증강(피해 배율)을 그대로 받아요
  const pf = g.players[from] && g.players[from].tank === 'phoenix' && g.players[from].revived && k === 'incendiary' ? PHX_FIRE_DMG : 1;   // 부활한 피닉스의 화염탄
  const pd = g.players[from] && g.players[from].dblLive ? SUP_DBL : 1;   // 보급 상자 '피해 2배' (이번 한 번 쏠 때만)
  const nFoe = x => g.players.reduce((c, q, k) => c + (q.on && q.hp > 0 && k !== x ? 1 : 0), 0);   // 🌊 웨이브 전용 증강: 살아있는 적(= 나 말고 살아있는 탱크) 수
  const cd = a && a.crowdDmg ? 1 + a.crowdDmg * nFoe(from) : 1, ct = b.crowdTaken ? Math.max(.4, 1 - b.crowdTaken * nFoe(to)) : 1;
  const P0 = g.players[from], P1 = g.players[to], bs = (P1.boss && a && a.bossDmg ? a.bossDmg : 1) * (P0 && P0.boss && b.bossTaken ? b.bossTaken : 1), at = a && a.attr ? 1 + a.attr * Math.min(10, (P0.shotN || 1) - 1) : 1;   // ⏳ 장기전: 보스 상대 피해 · 지구전 누적
  const foe = P0 && P1 && from !== to && !isAlly(g, from, to), AF = g._sim ? null : g.afx;   // ⚔️ 전투 특성 증강은 적끼리만 · AF: 화면에 띄울 문구 (치명타 · 회피 · 반사 · 흡혈)
  let tr = 1;
  if (foe && a && amt > 0) {
    if (a.exec > 1 && P1.hp <= P1.maxHp * .3) tr *= a.exec;   // 🪓 처형인
    if (a.first > 1 && P1.hp >= P1.maxHp) tr *= a.first;   // 🎖️ 선제 타격
    if (a.rage) tr *= 1 + a.rage * Math.floor(Math.max(0, 1 - P0.hp / P0.maxHp) * 10);   // 💢 분노
    const dx = Math.abs((P0.x || 0) - (P1.x || 0));
    if (a.far) tr *= 1 + a.far * Math.max(0, Math.min(1, (dx - 300) / 1200));   // 🔭 장거리 포격: 300px 부터 늘어 1500px 에서 최대
    if (a.close) tr *= 1 + a.close * Math.max(0, Math.min(1, (900 - dx) / 600));   // 🥊 근접 포격: 900px 안쪽부터 늘어 300px 에서 최대
    if (a.crit) { if (g._sim) tr *= 1 + a.crit * (a.critX - 1); else if (Math.random() < a.crit) { tr *= a.critX; AF && AF.push({ i: to, txt: '💥 치명타!', c: '#ffd34d' }); } }   // 🍀 치명타 (봇 계산은 기대값)
  }
  if (foe && b.dodge && amt > 0) { if (g._sim) tr *= 1 - b.dodge; else if (Math.random() < b.dodge) { AF && AF.push({ i: to, txt: '💨 회피!', c: '#9fe8ff' }); return 0; } }   // 💨 회피 기동
  const gf = g.mode === 'glitch' && g._glFz && foe && amt > 0 ? glFuseMul(kind) : 1;   // ⚠ 시스템:오류 융합탄 피해 보정
  const sm = foe && isBr(g) ? Math.max(.4, 1 - stSum(P0, 'weak')) * (1 + stSum(P1, 'vuln')) : 1;   // 🔻 약화 · 💥 취약
  let d = Math.round(amt * gf * mul * pf * pd * cd * bs * at * tr * sm * (a ? a.dmg * (a.kindDmg[k] || 1) : 1) * b.taken * ct);
  if (g._noCharge && from !== to && P0 && !P0.boss && !P1.boss && d > 0) {   // ⚖️ 궁극기 피해 (여러 발 · 블랙홀 · 불길 합산)
    const acc = (g.ultAcc && g.ultAcc[to]) || 0, left = Math.max(0, Math.round(P1.maxHp * ULT_CAP) - acc);
    d = Math.min(left, Math.max(1, Math.round(d * ULT_NERF)));
    if (!g._sim) (g.ultAcc || (g.ultAcc = {}))[to] = acc + d;
  }
  if (P1 && P1.boss && P0 && !P0.boss && d > 0) {   // 🛡️ 보스 보호막: 한 발(한 번 쏠 때 맞힌 모든 피해 합계)이 최대 체력의 BOSS_CAP 을 넘으면 넘친 만큼은 BOSS_OVER 만 들어가요 → 한 방에 녹지 않아요
    const cap = P1.maxHp * BOSS_CAP, f = x => (x <= cap ? x : x <= cap * 3 ? cap + (x - cap) * BOSS_OVER : cap * (1 + 2 * BOSS_OVER) + (x - cap * 3) * BOSS_OVER2), acc = g._sim ? 0 : ((g.bossAcc || (g.bossAcc = {}))[to] || 0);
    const nd = Math.round(f(acc + d) - f(acc)); if (!g._sim) g.bossAcc[to] = acc + d; d = Math.max(1, nd);
  }
  if (P0 && P0.boss && P0.bm && P0.bm !== 1 && d > 0) d = Math.max(1, Math.round(d * P0.bm));   // ⚡ 충전 일격(×1.7) · 방벽이 깨져 휘청이는 보스(×0.6)
  if (P1 && P1.boss && P0 && !P0.boss && d > 0) {
    if (P1.boss.vuln) d = Math.max(1, Math.round(d * 1.35));   // 🔩 장갑 과열: 약점이 드러난 차례엔 받는 피해 +35%
    if (P1.boss.ab === 'steel') d = Math.max(1, Math.round(d * .8));   // 🗿 강철 장갑: 받는 피해 -20%
    if (P1.boss.ab === 'sky' && P1.hp > P1.maxHp * .6) d = Math.max(1, Math.round(d * .7));   // 🏛️ 신성한 방패: 체력 60% 이상이면 받는 피해 -30%
    if (P1.ghost) d = Math.max(1, Math.round(d * .5));   // 👻 유령화: 받는 피해 절반
    if (P1.boss.ab === 'sakura' && !g._sim) P0._refl = (P0._refl || 0) + d * (P1.boss.ph2 ? .3 : .15);   // ⚔️ 반격의 자세: 나를 때린 피해의 15%를 다음 보스 차례에 되돌려요
    if (P1.shield > 0 && !g._sim) { const a2 = Math.min(P1.shield, d); P1.shield -= a2; d -= a2; }   // 🤖 드론 보호막이 먼저 막아요
  }
  if (P1 && P1.boss && d > 0) d = gateDmg(P1, d);   // 🔥 각성 전 보스는 체력 50% 에서 딱 멈춰요
  if (foe && d > 0 && !g._sim) {
    if (isBr(g)) brHit(g, P0, P1, to, AF);   // 🥊 특성 상태 효과
    if ((g.adv || isBr(g)) && !g._noCharge) { const n = Math.min(d, Math.max(0, P1.hp)) * brawlUltMul(g); if (!P0.boss) ultCharge(P0, n * ULT_DEALT); if (!P1.boss) ultCharge(P1, n * ULT_TAKEN); }   // ⚡ 필살기 게이지: 맞혀도 · 맞아도
    if (P1.gsh > 0) { const a2 = Math.min(P1.gsh, d); P1.gsh -= a2; d -= a2; AF && AF.push({ i: to, txt: `🔰 -${a2} 흡수`, c: '#7fd8ff' }); }   // 🔰 에너지 보호막이 먼저 막아요
    const hit = Math.min(d, Math.max(0, P1.hp));
    if (b.thornsR && hit > 0 && P0.hp > 1) { const t2 = Math.min(P0.hp - 1, Math.max(1, Math.round(hit * b.thornsR))); P0.hp -= t2; AF && AF.push({ i: from, txt: `🦔 반사 -${t2}`, c: '#ff9f6b' }); }   // 🦔 가시 장갑 (반사로는 쓰러지지 않아요)
    if (a && a.leech && hit > 0 && P0.hp > 0 && P0.hp < P0.maxHp) { const h = Math.min(P0.maxHp - P0.hp, Math.max(1, Math.round(hit * a.leech))); P0.hp += h; AF && AF.push({ i: from, txt: `🩸 +${h}`, c: '#7dffb5' }); }   // 🩸 생명 착취
  }
  if (P0 && P0.boss && P0.boss.ab === 'abyss' && P1 && !P1.boss && d > 0 && !g._sim) P0.voidAcc = (P0.voidAcc || 0) + d;   // 🕳️ 공허 흡수: 준 피해를 모아 두었다가 다음 차례에 절반 회복
  return g.mode === 'zero' && amt > 0 ? Math.max(1, d) : d;   // 제로 포인트: 조금이라도 맞으면 1 이상 (= 즉사)
}
// 🔥 보스 2페이즈 문턱: 각성하기 전에는 보스 체력이 절반 아래로 내려가지 않아요 (넘치는 피해는 버려져요) · 절반에 닿으면 쏜 직후 각성 연출이 나와요
const bossGate = q => Math.ceil(q.maxHp * .5), BOSS_P2_MS = 3600;
const gateDmg = (q, d) => (q && q.boss && !q.boss.ph2 && d > 0 ? Math.min(d, Math.max(0, q.hp - bossGate(q))) : d);
const alive = g => g.players.map((p, i) => (p.on && (p.hp > 0 || (p.res && p.res.length)) ? i : -1)).filter(i => i >= 0);   // 드래프트: 예비 탱크가 남아 있으면 파괴돼도 아직 살아 있어요

function nextTurn(g, from) {   // 순서 정하기로 정해진 차례(g.order)를 따라 돌아요
  const o = g.order && g.order.length ? g.order : [0, 1, 2, 3, 4, 5], pos = o.indexOf(from);
  for (let k = 1; k <= o.length; k++) {
    const i = o[(pos + k + o.length) % o.length];
    if (g.players[i].on && g.players[i].hp > 0) return i;
  }
  return from;
}

// 시작 위치: 2명이면 맵 양 끝에 마주 보게, 3~6명이면 맵 전체에 같은 간격으로 흩어 놓아요 (한쪽 끝에 둘씩 몰려서 싸움이 짧아지지 않게).
// 개인전은 자리를 랜덤으로 섞고, 팀전은 같은 팀끼리 한쪽에 모아(A A A | B B B) 배치한 뒤 좌우를 랜덤으로 뒤집어요.
const EDGE = [300, 800, 1300];   // 맵 끝에서 안쪽으로 떨어진 거리 (EDGE[0] = 가장자리 여백)
function spawnXs(r) {
  const xs = [], ids = r.slots.map((s, i) => (s ? i : -1)).filter(i => i >= 0), n = ids.length;
  if (r.wave) {   // 🌊 웨이브 서바이벌: AI 는 한 팀이라 모두 같은 쪽 끝에 모여 시작하고, 사람은 반대쪽 끝에서 시작해요 (왼쪽/오른쪽은 매번 랜덤)
    const flip = Math.random() < .5, SP = 450;   // SP: 같은 편끼리 떨어진 간격(px)
    ids.filter(i => !r.slots[i].bot).forEach((i, k) => { xs[i] = EDGE[0] + k * SP; });
    ids.filter(i => r.slots[i].bot).forEach((i, k) => { xs[i] = W - EDGE[0] - k * SP; });
    if (flip) ids.forEach(i => { xs[i] = W - xs[i]; });
    return xs;
  }
  if (n <= 2) {
    const used = [0, 0];
    ids.forEach((i, k) => {
      const side = teamRoom(r) ? r.slots[i].team : k % 2, c = used[side]++;
      xs[i] = side === 0 ? EDGE[c] : W - EDGE[c];
    });
    return xs;
  }
  const pos = Array.from({ length: n }, (_, k) => Math.round(EDGE[0] + k * (W - 2 * EDGE[0]) / (n - 1)));
  let seq;
  if (teamRoom(r)) {   // 같은 팀끼리 같은 쪽에 모여요: 한 팀이 왼쪽, 다른 팀이 오른쪽 (팀 안의 순서는 랜덤, 어느 팀이 왼쪽인지는 아래에서 랜덤)
    const shuf = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
    seq = shuf(ids.filter(i => r.slots[i].team === 0)).concat(shuf(ids.filter(i => r.slots[i].team !== 0)));
  } else {
    seq = ids.slice();
    for (let k = seq.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [seq[k], seq[j]] = [seq[j], seq[k]]; }
  }
  if (Math.random() < .5) seq.reverse();
  seq.forEach((i, k) => { xs[i] = pos[k]; });
  return xs;
}

// ===== 순서 정하기용 개인 맵 =====
// 모두 같은 거리의 목표물을 받아요 (거리는 매번 무작위로 하나만 뽑아요). 지형 · 방향은 사람마다 따로 뽑고, 목표물은 쏘는 방향 앞쪽에 서요.
const ORDER_DIST = [800, 2400];   // 목표물까지의 거리 범위 (px)
const ORDER_WIND = 5;              // 개인 맵의 바람 세기 한계 (거리가 달라서 바람이 너무 세면 운이 되어버려요)
function buildOrderMaps(r, g) {
  const ids = g.players.map((p, i) => (p.on ? i : -1)).filter(i => i >= 0), n = ids.length;
  const shuf = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const sd = Math.round(ORDER_DIST[0] + Math.random() * (ORDER_DIST[1] - ORDER_DIST[0]));   // 모두 똑같은 거리 (한 명만 가깝고 한 명만 멀면 불공평해서 거리는 하나로 맞춰요)
  const dists = ids.map(() => sd);
  const maps = shuf(Array.from({ length: FMAP.PUBLIC }, (_, k) => k).filter(k => k !== FMAP.MORPH));   // 사람마다 다른 맵 (6명 ≤ 12개라서 겹치지 않아요)
  g.om = [];
  const same = g.mode === 'bull' ? { d: Math.round(ORDER_DIST[0] + Math.random() * (ORDER_DIST[1] - ORDER_DIST[0])), dir: Math.random() < .5 ? 1 : -1, map: maps[0], p: Math.random() * 6, q: Math.random() * 6, wind: Math.round((Math.random() * 2 - 1) * ORDER_WIND), u: Math.random() } : null;   // 불스아이: 모두 똑같은 맵 · 거리 · 바람에서 겨뤄요
  ids.forEach((i, k) => {
    if (same) { const M = 400, d = same.d, x = Math.round(same.dir > 0 ? M + same.u * (W - 2 * M - d) : M + d + same.u * (W - 2 * M - d)); g.om[i] = { map: same.map, p: same.p, q: same.q, x, tx: x + same.dir * d, dist: d, wind: same.wind, terrain: FMAP.terrain(same.map, [x], same.p, same.q) }; return; }
    const d = dists[k], dir = Math.random() < .5 ? 1 : -1, M = 400;   // M: 맵 끝 여백
    const x = Math.round(dir > 0 ? M + Math.random() * (W - 2 * M - d) : M + d + Math.random() * (W - 2 * M - d)), tx = x + dir * d;
    const map = maps[k % maps.length], p = Math.random() * 6, q = Math.random() * 6;
    g.om[i] = { map, p, q, x, tx, dist: d, wind: Math.round((Math.random() * 2 - 1) * ORDER_WIND), terrain: FMAP.terrain(map, [x], p, q) };
  });
}
// 개인 맵에서 포탄을 계산할 때 쓰는 '가짜 게임': 지형 · 바람 · 내 위치만 개인 맵 것으로 바꾸고, 링 · 벽은 없어요
function orderCtx(g, i) {
  const om = g.om[i];
  return Object.assign(Object.create(g), { terrain: om.terrain, walls: null, rings: [], wind: om.wind, players: g.players.map((p, k) => k === i ? Object.assign(Object.create(p), { x: om.x }) : p) });
}

let GID = 0;
function newGame(r) {
  if (r.mode === 'mirror') { const pool = KINDS.filter(k => k !== 'intercept'); r.mirrorTank = pool[Math.floor(Math.random() * pool.length)]; }   // 미러전: 이번 경기에 둘이 같이 쓸 탱크 (요격탄은 1:1에서 기본탄과 같아서 뺐어요)
  const xs = spawnXs(r);
  // 레이저·스나이퍼 모드는 전용 맵 고정: 탱크 사이에 벽이 있어서 시작하자마자 수평으로 쏴서 한 방에 끝나지 않아요
  const advTh = r.wave && r.wave.adv ? FMAP.ADV_TH[advSpec(r, r.wave.n).th] : null;   // 🗺️ 어드벤처: 스테이지 테마에 어울리는 지형
  const map = advTh ? advTh.maps[Math.floor(Math.random() * advTh.maps.length)] : FMAP.DUEL[r.mode] !== undefined ? FMAP.DUEL[r.mode] : (r.mapId === RANDOM_MAP || (r.wave && r.wave.n > 1)) ? randMap() : r.mapId;   // 웨이브 서바이벌: 2웨이브부터는 맵이 매번 바뀌어요
  const terr = FMAP.terrain(map, r.slots.map((sl, i) => (sl ? xs[i] : null)).filter(v => v != null));
  r.game = {
    map, terrain: terr, walls: terr.walls || null, wind: rndWind(), winner: -1, mode: r.mode, team: teamRoom(r), winTeam: -1, fires: [], ice: [], water: [], tornado: [], dark: [], frozen: false, iceSeq: 0, waterSeq: 0, tornadoSeq: 0, darkSeq: 0,
    players: SPAWN.map((sx, i) => ({ x: xs[i] ?? sx, hp: r.slots[i] ? 100 : 0, maxHp: 100, zero: r.mode === 'zero', charge: 0, mods: FAUG.calc([]), aug: [], lastHp: 100, lostFrac: 0, augTaken: 0, on: !!r.slots[i], team: r.slots[i] ? r.slots[i].team : 0, tank: r.slots[i] ? (r.mode === 'glitch' ? 'basic' : pickTank(r, i)) : 'basic', name: r.slots[i] ? r.slots[i].name : '', icon: r.slots[i] ? r.slots[i].icon : '' })),
  };
  const g = r.game; Object.defineProperty(g, '_r', { value: r, writable: true, enumerable: false });   // ⏱ 차례 시계가 방을 알 수 있게 (직렬화에는 안 들어가요)
  if (isBr(r)) g.players.forEach((q, i) => { if (q.on && isBot(r, i)) brawlTrait(g, i); });
  if (r.wave) g.players.forEach((q, i) => { if (q.on && isBot(r, i)) { q.fragile = true; q.baseHp = q.hp = q.maxHp = q.lastHp = BOT_WAVE_HP; } });   // 웨이브 서바이벌: AI 는 한두 방이면 쓰러지는 약한 체력 (증강으로도 늘어나지 않아요)
  g.advMode = !!(r.wave && r.wave.adv);
  if (r.wave) { g.wv = { n: r.wave.n }; if (r.wave.carry) g.players.forEach((q, i) => { if (q.on && !isBot(r, i)) waveCarry(q, r.wave.carry); }); }   // 웨이브 서바이벌: 증강과 체력을 다음 웨이브로 이어가요
  if (r.wave && r.wave.adv) advSetup(r, g);   // 🗺️ 어드벤처: 몹 체력 · 보스 · 스테이지 정보
  if (r.mode === 'zero') g.players.forEach(q => { if (q.on) { q.hp = q.maxHp = q.lastHp = 1; } });
  if (isBr(r)) g.players.forEach(q => { if (q.on) { q.hp = q.maxHp = q.lastHp = BRAWL_HP; } });   // 🥊 난전: 체력 300
  if (r.mode === 'glitch') g.players.forEach(q => { if (q.on) { q.hp = q.maxHp = q.lastHp = GL_HP; } });   // ⚠ 시스템:오류: 체력 300   // 제로 포인트: 모두 체력 1 → 무엇이든 맞으면 즉시 파괴
  if (r.mode === 'squad' && r.squad) g.players.forEach((q, i) => { if (q.on && r.squad[i]) { q.sqAll = r.squad[i].slice(); q.res = r.squad[i].slice(1); } });   // 드래프트: 시작 탱크 말고 남은 예비 탱크들
  if (r.mode === 'bull') { g.bullRound = 1; g.bullTotal = g.players.map(() => 0); g.bullBest = g.players.map(() => Infinity); }   // 불스아이: 라운드마다 목표물까지의 거리를 더해요
  if (r.mode === 'bomb') { const on = g.players.map((q, i) => (q.on ? i : -1)).filter(i => i >= 0); g.bomb = { holder: on[Math.floor(Math.random() * on.length)], fuse: BOMB_FUSE }; g.bombHits = new Set(); g.bombSeq = 0; g.bombEv = null; }   // 폭탄 돌리기: 처음 폭탄은 무작위 한 명이 들고 시작해요
  g.bo = r.bo && isBoMode(r.mode) ? { score: r.bo.score.slice(), set: r.bo.set, need: BO_WIN } : null;
  g.gid = ++GID;   // 게임마다 고유 번호 (토너먼트에서 화면이 다른 경기로 바뀐 걸 클라이언트가 알아채요)
  if (r.mode === 'tournament') g.tm = { seed: true };   // 토너먼트: 이 게임은 대진(시드)을 정하는 목표 맞추기만 해요
  g.players.forEach(q => { q.icN = 1; q.turret = q.tank === 'intercept' ? { x: q.x, y: tankY(g, q) } : null; q.ticket = q.turret ? 1 : 0; });   // 요격탄: 첫 차례부터 요격 터렛이 설치돼 있어요 (ticket 은 '터렛 가동 중' 표시용 1/0)
  g.rings = []; g.ringSeq = 0; tickRings(g, true);
  g.cos = g.mode === 'cosmic' ? {} : null; g.cosN = 0; g.cosLast = null;   // 🌌 코스믹
  g.crate = null; g.crateSeq = 0; g.supN = 0;   // 보급 상자   // 튕김 링 (2~3개)
  g.turn = g.players.findIndex(p => p.on);
  g.fuel = fuelOf(g, g.turn);
  if (r.wave && r.wave.adv) r.wave.first = true;   // 🗺️ 어드벤처: 순서 정하기 없이 언제나 내가 선공
  if (r.wave && (r.wave.adv || (r.wave.n > 1 && r.wave.first != null))) {   // 🌊 웨이브 서바이벌 2웨이브부터: 순서 정하기는 건너뛰고 첫 웨이브의 선공/후공을 그대로 유지해요
    const hi = g.players.findIndex((p, i) => p.on && !isBot(r, i)), bots = g.players.map((p, i) => (p.on && i !== hi ? i : -1)).filter(i => i >= 0);
    g.order = r.wave.first ? [hi, ...bots] : [...bots, hi];
    g.phase = 'intro'; g.busy = true; g.oshots = {}; g.target = null; g.om = null; g.wind = rndWind();
    g.turn = g.order[0]; g.fuel = fuelOf(g, g.turn);
    g.orderGoAt = g.orderEnd = Date.now(); g.bt = new Set();
    const thIntro = r.wave.adv && g.adv && g.adv.s === 1 ? THEME_INTRO_MS : 0;
    const bIntro = r.wave.adv && g.adv && g.adv.kind === 'boss' ? BOSS_INTRO_MS : 0;   // 👑 보스 스테이지: 경고 인트로만큼 더 기다려요   // 🗺️ 새 챕터(새 테마) 첫 스테이지: 테마 인트로만큼 더 기다려요
    g.orderTimer = setTimeout(() => { if (r.game === g && g.phase === 'intro') { endBusy(g); startAugment(r, g); } }, ORDER_GO + thIntro + bIntro);   // 등장 연출이 끝나면 증강 선택
    return;
  }
  // 순서 정하기: 사람마다 '자기만의 맵'에서, 사람마다 '같은 거리'에 서 있는 목표물을 동시에 한 발씩 쏴요. 목표물에 가장 가깝게 맞힌 순서대로 차례가 정해져요
  g.phase = 'order'; g.order = null; g.oshots = {}; g.target = null;
  buildOrderMaps(r, g);
  const ordMs = r.tut ? TUT_MS : ORDER_MS;   // 튜토리얼은 설명을 읽을 시간이 필요해서 제한시간이 길어요
  g.orderGoAt = Date.now() + ORDER_GO; g.orderEnd = g.orderGoAt + ordMs;
  g.orderTimer = setTimeout(() => resolveOrder(r, g), ORDER_GO + ordMs + 1500);   // 시간이 지나면 못 쏜 사람은 꼴찌 처리
  g.bt = new Set();   // AI(bot.js)가 예약한 타이머들
  BOT.order(r, g);    // 솔로 모드: AI 도 순서 정하기에서 한 발씩 쏴요
}

function snapshot(r) {
  const g = r.game; fzGrant(g); bossTurn(g);
  return {
    type: 'state', adv: g.adv || null, bossPat: g.bossPat || null, omen: g.omen || null, doom: g.ultDoom && g.ultDoom.length ? g.ultDoom.map(m => ({ by: m.by, uid: m.uid })) : null,   // 🥊 난전: 다음 차례에 떨어질 궁극기 (🙈 위치 · 범위는 상대에게 알려주지 않아요 — 쏜 사람에게만 'ultcast' 로 따로 보내요)
 glLeft: g.mode === 'glitch' ? GL_MAP_EVERY - (g.glN || 0) % GL_MAP_EVERY : null, fz: g.mode === 'glitch' ? g.fz || null : null, tut: !!r.tut, bullR: g.mode === 'bull' && g.bullTotal ? { round: g.bullRound, rounds: BULL_ROUNDS, miss: BULL_MISS, tot: g.bullTotal.map(Math.round) } : null, bomb: g.bomb ? { h: g.bomb.holder, f: g.bomb.fuse, max: BOMB_FUSE, ev: g.bombEv || null } : null, bo: g.bo || null, bull: g.bull || null, chaosLeft: g.mode === 'chaos' ? CHAOS_EVERY - (g.chaosN || 0) % CHAOS_EVERY : null, natLeft: g.mode === 'disaster' ? NAT_EVERY - (g.natN || 0) % NAT_EVERY : g.adv && g.adv.kind !== 'reward' ? ADV_EV_EVERY - (g.thN || 0) % ADV_EV_EVERY : null, thEv: g.adv && g.adv.kind !== 'reward' ? (g.thNext || advEvNext(g))[1] : null, gid: g.gid, tm: g.tm || null, solo: !!r.solo, wv: g.wv || null, map: g.map, terrain: g.terrain, turn: g.turn, wind: g.wind, winner: g.winner, fuel: g.fuel, mode: g.mode, winTeam: g.winTeam, busy: !!g.busy, tleft: turnClock(g), fuelMax: fuelOf(g, g.turn),
    phase: g.phase, traitLeft: g.phase === 'trait' && g.traitEnd ? Math.max(0, g.traitEnd - Date.now()) : null, target: g.target, crate: crateOf(g), om: g.phase === 'order' && g.om ? g.om.map(o => o && { map: o.map, p: o.p, q: o.q, x: o.x, tx: o.tx, wind: o.wind }) : null, rings: g.rings, order: g.order, ofired: g.players.map((_, i) => !!g.oshots[i]),
    orderGo: Math.max(0, g.orderGoAt - Date.now()), orderLeft: Math.max(0, g.orderEnd - Date.now()),
    team: !!g.team, teams: g.players.map(p => p.team),
    ranked: !!(r.ranked || (r.parent && r.parent.ranked)), rps: r.slots.map(slotRp),   // 랭크전: 이름표에 티어 엠블럼
    fires: fireList(g), ice: iceList(g), water: waterList(g), pools: poolList(g), cos: cosState(g), tor: tornadoList(g), wx: wxState(g), pz: poisonList(g), vine: g.vine || [], pois: g.poisFx || null, ports: g.portals && g.portals.length ? g.portals : null, dark: darkList(g), frozen: !!g.frozen,
    players: g.players.map(p => ({ ult: Math.floor(p.ult || 0), boss: p.boss ? p.boss.name : null, ph2: p.boss && p.boss.ph2 ? 1 : 0, sh: p.shield || 0, gs: Math.ceil(p.gsh || 0), ap: p.ap || 0, rs: p.res || [], team: p.team, tank: p.tank, elem: p.elem | 0, shell: customShell(g, p),  x: p.x, y: g.terrain[p.x] - liftOf(g, p), lift: liftOf(g, p), hp: p.hp, maxHp: p.maxHp, rv: p.revived ? 1 : 0, th: p.thorn && p.hp > 0 ? p.thorn.left : 0, tk: (p.thorn && p.thorn.k) || null, hz: p.hzCur || p.hz || null, rvn: p.revN | 0, dbl: p.dbl ? 1 : 0, sup: p.sup || null, aug: p.aug, cx: p.cx || null, cxb: p.cxb || null, cxs: p.cxs || null, cxp: p.cxPend && p.cxPend.length ? p.cxPend : null, gx: g.mode === 'glitch' && p.glx && p.glx.length ? p.glx : null, on: p.on, name: p.name, icon: p.icon, charge: p.charge || 0, frz: p.frz || 0, st: stList(p), ticket: p.ticket || 0, tur: p.turret || null, icr: Math.round(ICPT_R * p.mods.icptR) })),
  };
}

// ===== 폭탄 돌리기 =====
// 폭탄을 든 사람이 쏜 직후: 누군가를 맞혔으면 폭탄이 그 사람에게 넘어가요 · 못 맞혔으면 심지가 줄고, 0이 되면 폭탄이 터져서 탈락 → 탈락한 사람이 마지막에 쏜 탄 가까이 있는 탱크가 폭탄을 이어받아요
function bombNear(g, from, x, y) {   // (x, y) 에 가장 가까운 살아 있는 탱크 (from 제외)
  let best = -1, bd = Infinity;
  g.players.forEach((q, i) => { if (i === from || !q.on || q.hp <= 0) return; const d = Math.hypot(q.x - x, tankY(g, q) - y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function bombStep(r, g) {
  const b = g.bomb, hits = [...g.bombHits].filter(i => g.players[i].hp > 0 && i !== b.holder); g.bombHits = new Set();
  if (g.turn !== b.holder || g.players[b.holder].hp <= 0) return;   // 폭탄을 든 사람이 쏜 차례만 세요
  const h = g.players[b.holder], li = h.lastImp || [h.x, tankY(g, h)], from = b.holder;
  if (hits.length) {   // 명중: 폭탄이 맞은 사람에게 (여럿이면 탄이 떨어진 곳에 가장 가까운 사람)
    const to = hits.sort((p, q) => Math.hypot(g.players[p].x - li[0], tankY(g, g.players[p]) - li[1]) - Math.hypot(g.players[q].x - li[0], tankY(g, g.players[q]) - li[1]))[0];
    b.holder = to; g.bombEv = { n: ++g.bombSeq, from, to, boom: null };   // 심지는 이어져요: 넘겨받은 사람은 남은 횟수 안에 다시 넘겨야 해요 (터진 뒤에만 새 폭탄으로 다시 BOMB_FUSE)
  } else if (--b.fuse <= 0) {   // 폭발: 탈락 + 마지막 탄에 가장 가까운 탱크에게 폭탄 전달
    h.hp = 0; const to = bombNear(g, from, li[0], li[1]);
    if (to >= 0) { b.holder = to; b.fuse = BOMB_FUSE; }
    g.bombEv = { n: ++g.bombSeq, from, to, boom: from };
  } else g.bombEv = null;
}
// ===== 티어 점수 =====
function rateKind(r, g) {   // 이 판이 점수에 들어가나요? 'ranked' | 'ai' | null
  if (r.parent || r.tour || r.wave || (g && g.tm) || r.mode === 'custom' || (g && g.mode === 'custom')) return null;   // 🎛️ 커스텀 모드는 점수가 없어요   // 웨이브 서바이벌은 점수가 없어요
  //   // 토너먼트는 점수가 없어요
  const humans = r.slots.filter(s => s && !s.bot).length, bots = r.slots.filter(s => s && s.bot).length;
  if (humans !== 1 || bots < 1) return null;   // 점수는 '사람 1명 + AI' 일 때만: 사람끼리 하는 판은 어떤 경우에도 점수가 걸리지 않아요 (부계정으로 점수를 몰아주는 일이 생길 수 없어요)
  if (r.ranked) return 'ranked';
  if (r.solo) { const hs = r.slots.find(s => s && !s.bot); if (hs && hs.ws && hs.ws.acc && (hs.ws.acc.placed | 0) < TIERS.PLACEMENT) return null;   // 배치고사 중에는 랭크전으로만 배치 점수를 받아요 (AI 솔로에서 난이도를 골라 배치를 채울 수 없어요)
    const lv = r.slots.filter(s => s && s.bot).map(s => s.level); if (lv.length && lv.every(l => TIERS.AI_MUL[l])) return 'ai'; }   // AI 솔로: 어려움 · 엑스퍼트 · 인세인 · 임파서블만
  return null;
}
function placeOrder(g) {   // 1위부터: 승자 → 살아 있는 사람(체력 많은 순) → 늦게 쓰러진 사람 순
  const on = g.players.map((p, i) => (p.on ? i : -1)).filter(i => i >= 0), dead = (g.deadOrder || []).filter(i => on.includes(i));
  const out = g.winner >= 0 && on.includes(g.winner) ? [g.winner] : [];
  on.filter(i => !dead.includes(i) && !out.includes(i)).sort((x, y) => g.players[y].hp - g.players[x].hp).forEach(i => out.push(i));
  dead.slice().reverse().forEach(i => { if (!out.includes(i)) out.push(i); });
  return out;
}
async function applyRp(sl, raw, kind, info) {   // 계정에 점수를 반영하고, 그 사람에게 결과(rp 메시지)를 보내요
  try {
    const id = sl.acc, out = await ACC.update(id, a => TIERS.applyResult(a, raw, kind, info));
    if (!out) return;
    const rank = await ACC.rankOf(out.acc), w = sl.ws;
    if (w && w.acc && w.acc.id === id) { w.acc = out.acc; send(w, { type: 'rp', ...out.res, info, rank, acc: ACC.pub(out.acc) }); }
  } catch (e) { console.error('rp', e.message); }
}
function rateGame(r, g) {
  const kind = rateKind(r, g); if (!kind) return;
  const order = placeOrder(g), n = order.length + (g.leftRated ? g.leftRated.size : 0);
  if (n < 2) return;
  const aiMul = kind === 'ai' ? Math.min(...r.slots.filter(s => s && s.bot).map(s => TIERS.AI_MUL[s.level])) : 1;
  const tierI = i => { const sl = r.slots[i]; return sl && !sl.bot && sl.ws && sl.ws.acc ? TIERS.tierOf(sl.ws.acc.rp).i : null; };
  order.forEach((i, k) => {
    const sl = r.slots[i]; if (!sl || sl.bot || !sl.acc || (g.leftRated && g.leftRated.has(i))) return;
    const opp = order.filter(j => j !== i).map(tierI).filter(v => v != null), my = tierI(i) || 0;
    const gap = opp.length ? opp.reduce((x, y) => x + y, 0) / opp.length - my : 0, kills = (g.kills || {})[i] | 0;
    applyRp(sl, TIERS.baseDelta({ kind, place: k + 1, n, gap, kills, aiMul }), kind, { place: k + 1, n, kills, aiMul });
  });
}
// 점수(RP)는 '사람 1명 + AI' 판에만 걸려요. 사람끼리 하는 판(토너먼트 · 친선 방 · 팀전)은 점수가 오르지도 내리지도 않아요.
function rateLeave(r, i) {   // 점수가 걸린 판(AI 와 하는 랭크전 · AI 솔로) 도중에 나가면: 꼴찌 + −10
  const sl = r.slots[i], g = r.game;
  if (!sl || sl.bot || !sl.acc) return;
  const kind = g && g.winner === -1 ? rateKind(r, g) : null; if (!kind) return;
  if (g.players[i] && g.players[i].on && g.players[i].hp <= 0) return;   // 이미 쓰러진 뒤 나가면 끝날 때 원래 순위로 계산해요 (자리는 비지만 기록은 남아요)
  g.leftRated = g.leftRated || new Set(); g.leftRated.add(i);
  const n = g.players.filter(p => p.on).length;
  applyRp(sl, TIERS.baseDelta({ kind, n, left: true, aiMul: 1 }), kind, { left: true, n });
}
// 피닉스: 쓰러지는 순간 딱 한 번 부활해요 (체력은 50 고정). 체력이 0이 되는 모든 경로(포탄·불길·전기장…)가 checkEnd 를 거치니 여기서 한 번에 처리해요.
function phoenixRise(g) {
  g.players.forEach(p => {
    if (!p.on || p.tank !== 'phoenix' || p.hp > 0 || p.revived) return;
    p.lostFrac += Math.max(0, p.lastHp) / p.maxHp;   // 쓰러지기 전까지 입은 피해는 증강 지급 계산에 그대로 세요
    p.revived = true; p.revN = (p.revN | 0) + 1;
    p.revHp0 = p.mods.hp;   // 부활 순간까지 쌓인 체력 증강 합계: 이만큼은 무시하고, 이후에 늘어난 만큼만 50 에 더해요
    p.maxHp = p.fragile ? p.baseHp : PHX_REVIVE_HP;   // 부활 체력은 항상 50 (웨이브 AI 는 자기 체력 그대로) (체력 증강을 얼마나 먹었든 같아요)
    p.hp = p.lastHp = p.maxHp;
    p.frz = 0;
  });
}
function checkEnd(r, animMs = 0) {   // animMs: 이번 포탄 화면 연출 길이 (끝난 뒤에도 5초 보여줘요)
  const g = r.game;
  phoenixRise(g);
  if (arguments.length > 1 && g.mode === 'bomb' && g.bomb && g.winner === -1) bombStep(r, g);   // 포탄을 쏜 직후: 폭탄 전달 · 심지 · 폭발
  g.deadOrder = g.deadOrder || []; g.kills = g.kills || {};   // 티어: 쓰러진 순서 (순위 계산) · 파괴 수 (보너스) — 쏜 사람이 파괴한 걸로 쳐요
  g.players.forEach((p, i) => { if (p.on && p.hp <= 0 && !(p.res && p.res.length) && !g.deadOrder.includes(i)) { g.deadOrder.push(i); if (g.turn >= 0 && g.turn !== i) { g.kills[g.turn] = (g.kills[g.turn] | 0) + 1; const k = g.players[g.turn];
    if (isBr(g) && k && k.on && k.hp > 0) { k.hp = Math.min(k.maxHp, k.hp + BRAWL_HEAL); k.lastHp = k.hp; ultCharge(k, BRAWL_ULT); toRoom(r, { type: 'brawlkill', i: g.turn }); } } } });
  if (r.wave && g.kills) g.players.forEach((p, i) => {   // 🌊 웨이브 전용 '처치 시 회복': 사람이 AI 를 쓰러뜨릴 때마다 체력이 차올라요
    if (!p.on || p.hp > 0 || !isBot(r, i) || g.healed && g.healed.has(i)) return;
    g.healed = g.healed || new Set(); g.healed.add(i);
    const k = g.players[g.turn];
    if (!k || !k.on || k.hp <= 0 || g.turn === i || isBot(r, g.turn) || !k.mods.killHeal) return;
    const d = k.lastHp - k.hp; if (d > 0) k.lostFrac += d / k.maxHp;
    k.hp = Math.min(k.maxHp, k.hp + k.mods.killHeal); k.lastHp = k.hp;
  });
  const a = alive(g);
  if (r.wave && g.winner === -1 && a.some(i => !isBot(r, i)) && !a.some(i => isBot(r, i))) return waveClear(r, g, animMs);   // 웨이브 서바이벌: AI 를 모두 쓰러뜨리면 게임이 끝나지 않고 다음 웨이브로 가요
  if (r.solo && !a.some(i => !isBot(r, i))) { /* 솔로: 내가 쓰러지면 AI 끼리 계속 싸우지 않고 바로 끝나요 */ }
  else if (g.team) {   // 팀전: 살아있는 팀이 하나 이하면 종료
    const ts = new Set(a.map(i => g.players[i].team));
    if (ts.size > 1) return false;
    g.winTeam = ts.size ? [...ts][0] : -1;
  } else if (a.length > 1) return false;
  if (r.parent && !a.length) a.push(g.order[0]);   // 토너먼트 경기에서 둘 다 쓰러지면 시드가 높은 쪽이 올라가요
  g.winner = a.length ? (r.solo ? a.slice().sort((x, y) => g.players[y].hp - g.players[x].hp)[0] : a[0]) : -2; // -2: 무승부 (솔로에서 내가 쓰러졌을 땐 체력이 가장 많은 AI 가 승자)
  if (r.wave) { r.wave.best = Math.max(r.wave.best, r.wave.n - 1); g.wv = { n: r.wave.n, over: true, best: r.wave.best }; }   // 웨이브 서바이벌: 내가 쓰러졌어요 → 끝까지 깬 웨이브는 n-1
  finishGame(r, g, animMs);
  return true;
}
// 📊 탱크 승률 통계: 이번 판에 나온 탱크마다 이겼는지 졌는지를 모드별로 모아요 (튜토리얼 · 무승부 · 대진 정하기용 목표 맞추기는 빼요)
function recordTankStats(r, g) {
  if (r.tut || (g.tm && g.tm.seed) || g.winner === -2) return;
  const mode = r.parent ? r.parent.mode : g.mode, base = mode === 'banpick' ? 'bo3' : mode, key = g.team && TEAMABLE.includes(base) ? base + 't' : base;   // 팀전으로 한 BO5 · 드래프트 · 카오스는 따로 세요 (bo3t · squadt · chaost)   // 토너먼트 1:1 경기는 토너먼트로 · 밴픽은 BO5 와 합쳐요
  if (!TSTAT.MODES.includes(key)) return;
  const ps = g.players.map((p, i) => ({ p, i })).filter(x => x.p.on);
  if (ps.length < 2) return;
  const entries = [];
  ps.forEach(({ p, i }) => {
    const win = g.team ? g.winTeam != null && g.winTeam >= 0 && p.team === g.winTeam : g.winner === i;
    const tanks = base === 'squad' && p.sqAll ? [...new Set(p.sqAll)] : [p.tank];   // 드래프트: 편성한 탱크 모두에 한 판씩
    tanks.forEach(t => { if (KINDS.includes(t)) entries.push({ tank: t, win }); });
  });
  TSTAT.record(key, entries, ps.every(({ i }) => r.slots[i] && !r.slots[i].bot));
}
function finishGame(r, g, animMs) {   // 승자가 정해진 뒤: 타이머 정리 → (BO5 는 스코어 반영) → 5초 뒤 대기실 / 다음 경기 / 다음 세트
  clearTimeout(g.orderTimer); clearTimeout(g.augTimer); clearTimeout(g.introTimer); BOT.clearBots(g);
  if (!g.recorded) { g.recorded = true; try { if (!r.wave) recordTankStats(r, g); } catch (e) { console.error('tankstats', e.message); } rateGame(r, g); if (r.ranked) { r.ranked = false; r.rankAt = 0; }   // 랭크전 한 판이 끝나면 일반 방이 돼요 (다시 하려면 홈에서 랭크전)
 r.slots.forEach((sl, i) => {   // 계정 기록: 판 수 · 승리 · 티어 점수
    if (!sl || sl.bot || r.tut || r.wave || !sl.acc || !g.players[i] || !g.players[i].on) return;   // 튜토리얼 연습판은 전적에 넣지 않아요
    const win = g.team ? g.winTeam != null && g.winTeam >= 0 && g.players[i].team === g.winTeam : g.winner === i;
    ACC.record(sl.acc, { win }).then(a => { if (a && sl.ws && sl.ws.acc && sl.ws.acc.id === a.id) { sl.ws.acc = a; send(sl.ws, { type: 'account', acc: ACC.pub(a) }); } }).catch(e => console.error('record', e.message));
  }); }
  if (isBoMode(g.mode) && r.bo && !r.parent) {
    if (g.team) { if (g.winTeam >= 0) g.players.forEach((p, i) => { if (p.on && p.team === g.winTeam) r.bo.score[i]++; }); }   // 팀전 BO5: 이긴 팀 모두가 1점씩 (한 팀의 점수 = 팀원 점수)
    else if (g.winner >= 0) r.bo.score[g.winner]++;
    g.players.forEach((p, i) => { if (p.on && r.slots[i] && !r.bo.used[i].includes(p.tank)) r.bo.used[i].push(p.tank); });   // 이번 세트에 쓴 탱크는 다음 세트부터 못 써요
    const top = Math.max(...r.bo.score);
    g.bo = { score: r.bo.score.slice(), set: r.bo.set, need: BO_WIN, win: g.winner, done: top >= BO_WIN };
    r.bo.wait = !g.bo.done;
  }
  setTimeout(() => {
    if (r.game === g && r.parent) { r.game = null; matchEnd(r, g); }   // 토너먼트 경기: 다음 라운드로
    else if (r.game === g && g.bo && !g.bo.done && count(r) >= 2) boPick(r, g);   // BO5: 다음 세트 탱크 고르기
    else if (r.game === g) { r.game = null; boRestore(r); if (r.wave) waveReset(r); toRoom(r, roomMsg(r)); pushList(); }
  }, (g.bo && !g.bo.done ? BO_SHOW_MS : 5000) + animMs);
}
// ===== BO5 / BO5 밴픽: 세트 사이 탱크 고르기 (이미 쓴 탱크는 잠겨요) =====
// 밴픽(banpick)은 탱크를 고르기 전에 '금지' 단계가 먼저 있어요: 둘이 동시에 상대가 쓸 탱크 하나씩을 막고 → 공개 → 남은 탱크 중에서 골라요
const boOpp = (r, i) => r.slots.findIndex((s, k) => s && k !== i);
const boPool = (r, i) => { const u = r.bo.used[i] || [], f = KINDS.filter(k => !u.includes(k)); return f.length ? f : KINDS.slice(); };   // 다 써버렸으면 전부 다시 열려요
const boBanned = (r, i) => { const pk = r.bo && r.bo.pick; return (pk && r.mode === 'banpick' && pk.stage === 'pick' && pk.bans[boOpp(r, i)]) || null; };   // 상대가 나에게 건 금지 탱크
const boFree = (r, i) => { const bn = boBanned(r, i), f = boPool(r, i).filter(k => k !== bn); return f.length ? f : KINDS.filter(k => k !== bn); };
const boWho = r => r.slots.map((s2, k) => (s2 ? k : -1)).filter(k => k >= 0);
function boSend(r) {
  const pk = r.bo.pick, g = pk.g, ban = pk.stage === 'ban', got = ban ? pk.bans : pk.picks;
  r.slots.forEach((sl, i) => sl && sl.ws && send(sl.ws, { type: 'bopick', stage: pk.stage, left: ban ? BAN_MS : BO_PICK_MS, set: g ? r.bo.set + 1 : r.bo.set, used: r.bo.used[i] || [], kinds: KINDS, cur: g && g.players[i] ? g.players[i].tank : null,
    picked: Object.keys(got).map(Number), who: boWho(r), banOpts: ban ? boPool(r, boOpp(r, i)) : null, ban: !ban && r.mode === 'banpick' ? { me: boBanned(r, i), opp: pk.bans[i] || null } : null }));
}
function boPick(r, g) {   // g: 방금 끝난 세트 (첫 세트 시작 전이면 null)
  r.bo.wait = true;
  r.bo.pick = { g, picks: {}, bans: {}, stage: r.mode === 'banpick' ? 'ban' : 'pick' };
  const pk = r.bo.pick;
  if (pk.stage === 'ban') { pk.timer = setTimeout(() => boBanEnd(r), BAN_MS + 600); boSend(r); return; }
  boPickStage(r);
}
function boPickStage(r) {
  const pk = r.bo.pick;
  pk.stage = pk.stage === 'ban' ? 'pick' : pk.stage; pk.picks = {};
  r.slots.forEach((sl, i) => { if (sl && sl.bot) pk.picks[i] = boFree(r, i)[Math.floor(Math.random() * boFree(r, i).length)]; });   // AI 는 바로 골라요
  clearTimeout(pk.timer); pk.timer = setTimeout(() => boStart(r), BO_PICK_MS + 600);
  boSend(r);
  if (boAll(r)) boStart(r);
}
const boAll = r => r.slots.every((sl, i) => !sl || r.bo.pick.picks[i]);
function boBan(r, i, kind) {   // 밴픽: 상대가 쓸 탱크 하나를 막아요 (상대가 아직 쓸 수 있는 탱크만 · 한 번 정하면 바꿀 수 없어요)
  const pk = r.bo && r.bo.pick; if (!pk || pk.stage !== 'ban' || !r.slots[i] || pk.bans[i] || !boPool(r, boOpp(r, i)).includes(kind)) return;
  pk.bans[i] = kind;
  toRoom(r, { type: 'bopicked', stage: 'ban', picked: Object.keys(pk.bans).map(Number) });
  if (r.slots.every((sl, k) => !sl || pk.bans[k])) setTimeout(() => boBanEnd(r), 500);
}
function boBanEnd(r) {
  const pk = r.bo && r.bo.pick; if (!pk || pk.stage !== 'ban' || r.game !== pk.g) return;
  if (count(r) < 2) { clearTimeout(pk.timer); r.game = null; boRestore(r); toRoom(r, roomMsg(r)); pushList(); return; }
  r.slots.forEach((sl, i) => { if (sl && !pk.bans[i]) pk.bans[i] = 'none'; });   // 시간 안에 못 정하면 금지 없음
  pk.stage = 'pick'; boPickStage(r);
}
function boChoose(r, i, kind) {
  const pk = r.bo && r.bo.pick; if (!pk || pk.stage !== 'pick' || !r.slots[i] || !boFree(r, i).includes(kind)) return;
  pk.picks[i] = kind;
  toRoom(r, { type: 'bopicked', stage: 'pick', picked: Object.keys(pk.picks).map(Number) });
  if (boAll(r)) setTimeout(() => boStart(r), 700);
}
function boStart(r) {
  const pk = r.bo && r.bo.pick; if (!pk || pk.stage !== 'pick' || r.game !== pk.g) return;
  clearTimeout(pk.timer);
  if (count(r) < 2) { r.game = null; boRestore(r); toRoom(r, roomMsg(r)); pushList(); return; }
  r.slots.forEach((sl, i) => { if (!sl) return; const f = boFree(r, i); sl.tank = pk.picks[i] || f[Math.floor(Math.random() * f.length)]; });   // 못 고른 사람은 남은 탱크 중 랜덤
  r.bo.pick = null;
  if (pk.g) r.bo.set++;
  r.bo.wait = false; newGame(r); toRoom(r, snapshot(r)); pushList();
}
function boRestore(r) {   // 경기가 끝나면 대기실 탱크 선택을 원래대로
  if (!r.bo) return;
  if (r.bo.pick) clearTimeout(r.bo.pick.timer);
  r.slots.forEach((sl, i) => { if (sl && r.bo.orig && r.bo.orig[i]) sl.tank = r.bo.orig[i]; });
  r.bo = null;
}

function crater(g, cx, cy, rad) {
  if (g._cr) g._cr.push([cx, cy, rad]);   // 화면에서 탄이 닿는 순간 땅을 파도록 구덩이를 기록해요
  for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(W - 1, Math.ceil(cx + rad)); x++) {
    const dy = Math.sqrt(Math.max(0, rad * rad - (x - cx) ** 2));
    if (g.terrain[x] <= cy + dy) g.terrain[x] = Math.min(H, Math.round(cy + dy));
  }
}

// 직격(DIRECT 이내)은 전체 피해, 멀어질수록 줄어들어 최소 25%
const dmgAt = (base, d, reach, direct = DIRECT) => d >= reach ? 0 : d <= direct ? base : Math.max(Math.round(base * .25), Math.round(base * (1 - (d - direct) / (reach - direct))));
const isAlly = (g, a, b) => a >= 0 && a !== b && (g.team ? g.players[a].team === g.players[b].team : !!(g.wv && g.players[a] && g.players[b] && g.players[a].fragile && g.players[b].fragile));   // 🌊 웨이브 서바이벌: AI 끼리는 같은 팀이라 서로 맞히지 않고 사람만 노려요
const tankY = (g, q) => g.terrain[q.x] - 10 * TS - liftOf(g, q);   // 회오리에 떠 있으면 그만큼 위에 있어요 (맞는 높이도 같이 올라가요)
const liftOf = (g, q) => {   // 🌪️ 이 탱크가 지금 회오리 안이라 공중에 떠 있으면 떠오른 높이(px), 아니면 0
  const tn = g.tornado; if (!tn || !tn.length || q.hp <= 0) return 0;
  const i = g.players.indexOf(q);
  let h = 0;
  for (const z of tn) if (Math.abs(q.x - z.x) < z.r && (i < 0 || z.by < 0 || !isAlly(g, z.by, i))) h = Math.max(h, z.by < 0 ? (z.lh != null ? z.lh : NAT_LIFT) : EL_LIFT);   // 재해 토네이도(by -1)는 누구든 더 높이 띄워요
  return h;
};
const tornadoList = g => (g.tornado || []).map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r, left: q.left, by: q.by, v: q.v || null, dir: q.dir || 0 }));

// 🌪️ 재해 토네이도 깔때기: 바닥은 좁고 위로 갈수록 넓어져요 (화면의 깔때기와 같은 모양). 안에 들어온 포탄은 소용돌이치며 위로 빨려 올라가고, 꼭대기 근처에서 바깥으로 튕겨 나가요
const torWAt = (z, u) => z.r * (.3 + 1.5 * Math.pow(Math.max(0, u), 1.5)) + 28;
function torPush(g, x, y, vx, vy, dt, t) {
  for (const z of g.tornado) {
    if (z.by >= 0) continue;
    const gy = g.terrain[Math.max(0, Math.min(W - 1, Math.round(z.x)))], u = (gy - y) / NAT_TOR_H, dx = x - z.x;
    if (u < -.05 || u > 1.08 || Math.abs(dx) > torWAt(z, u)) continue;
    const side = dx === 0 ? (Math.sin(t * .37) > 0 ? 1 : -1) : Math.sign(dx);
    if (z.v === 'dust') { vx += z.dir * 2600 * dt; return [vx, vy]; }   // 💨 협곡 돌풍: 옆으로 세게 밀어요
    if (z.v === 'leaf') { vx += (-dx * 16 - vx * 2) * dt; vy += (-NAT_TOR_UP * .25 - vy) * 1.5 * dt; return [vx, vy]; }   // 🌀 정글 돌풍: 중심으로 끌어들여요
    const UP = NAT_TOR_UP * (z.um != null ? z.um : 1);
    if (u < .82) {   // 빨려 올라가는 구간: 위로 끌려가며 깔때기 안에서 좌우로 휘감겨요
      vy += (-UP - vy) * 7 * dt;
      vx += (-dx * 9 - vx * 1.4) * dt + Math.cos(t * .09) * 900 * dt;
    } else {   // 꼭대기: 소용돌이 바깥으로 내던져져요
      vy += (-UP * .35 - vy) * 3 * dt;
      vx += side * 2600 * dt;
    }
    return [vx, vy];
  }
  return null;
}
// 🌌 코스믹: 포탄 위치에서 블랙홀 끌림 · 위성/혜성 충돌
const COS_BH_A = 2.4 * G;
function cosPush(g, x, y, vx, vy, dt) {
  const c = g.cos;
  if (c.sat && Math.hypot(x - c.sat.x, y - c.sat.y) < COS_SAT_R) return { hit: 'sat' };
  if (c.comet && Math.hypot(x - c.comet.x, y - c.comet.y) < COS_COM_R) return { hit: 'comet' };
  if (c.bh) {
    const dx = c.bh.x - x, dy = c.bh.y - y, d = Math.hypot(dx, dy);
    if (d < COS_BH_R) return { hit: 'bh' };
    if (d < COS_BH_REACH) { const a = COS_BH_A * Math.pow(COS_BH_REF / Math.max(70, d), 2) * (1 - d / COS_BH_REACH); return [vx + dx / d * a * dt, vy + dy / d * a * dt]; }
  }
  return null;
}
const cosState = g => g.cos ? { bh: g.cos.bh, sat: g.cos.sat, comet: g.cos.comet, orbital: g.cos.orbital ? { by: g.cos.orbital.by, x: g.cos.orbital.x } : null, next: COS_EVERY - (g.cosN || 0) % COS_EVERY } : null;
function cosBlast(g, x, y, dmg, reach) {   // 우주에서 떨어진 것: 팀·주인 없이 모두 맞아요
  const hits = [];
  g.players.forEach((q, i) => { if (!q.on || q.hp <= 0) return; const d = gateDmg(q, dmgAt(dmg, Math.hypot(q.x - x, tankY(g, q) - y), reach, 18)); if (d <= 0) return; const b = q.hp; q.hp = Math.max(0, q.hp - d); hits.push({ i, d: b - q.hp, hp: q.hp }); });
  return hits;
}
function cosShotHits(r, g, i, shells) {   // 포탄이 위성 · 혜성 · 블랙홀에 닿았을 때
  const c = g.cos, out = [], cl = x => Math.max(20, Math.min(W - 21, Math.round(x))), rnd = (a, b) => a + Math.random() * (b - a);
  shells.forEach(s => {
    if (!s.air) return;
    const e = s.path[s.path.length - 1];
    if (s.air === 'sat' && c.sat) {
      const live = g.players.map((q, k) => (q.on && q.hp > 0 ? k : -1)).filter(k => k >= 0);
      const foes = live.filter(k => k !== i && !isAlly(g, i, k)).sort((a, b) => Math.abs(g.players[a].x - g.players[i].x) - Math.abs(g.players[b].x - g.players[i].x));
      let reward = supplyOn(g) && !g.crate && Math.random() < .5 ? 'crate' : 'orbital';
      if (reward === 'orbital' && !foes.length) reward = supplyOn(g) && !g.crate ? 'crate' : 'none';
      let ox = null;
      if (reward === 'crate') g.crate = { id: ++g.crateSeq, x: cl(g.players[i].x + rnd(-160, 160)), left: live.length * SUP_KEEP_ROUNDS, fresh: true };
      if (reward === 'orbital') { ox = g.players[foes[0]].x; c.orbital = { by: i, x: ox }; }
      out.push({ k: 'sat', x: e[0], y: e[1], reward, ox }); c.sat = null;
    } else if (s.air === 'comet' && c.comet) {
      const frags = [];
      for (let k = 0; k < COS_COM_FRAGS; k++) { const x = cl(c.comet.x + rnd(-380, 380)), y = g.terrain[x]; crater(g, x, y, 40); frags.push({ x, y, t: 250 + k * 110 + Math.round(Math.random() * 80), hits: cosBlast(g, x, y - 8, COS_COM_FDMG, COS_COM_FREACH) }); }
      out.push({ k: 'comet', x: e[0], y: e[1], frags }); c.comet = null;
    } else if (s.air === 'bh') out.push({ k: 'bh', x: e[0], y: e[1] });
  });
  return out.length ? out : null;
}
function cosmicTick(r, g) {   // 차례가 넘어갈 때마다: 궤도 포격 · 위성/혜성 이동 · 블랙홀 수명 · 2차례마다 새 이벤트
  if (!g.cos) g.cos = {};
  const c = g.cos, list = [], notes = [], rnd = (a, b) => a + Math.random() * (b - a), cl = x => Math.max(20, Math.min(W - 21, Math.round(x)));
  let tt = 700;
  if (c.orbital && g.turn === c.orbital.by) {   // 위성을 맞힌 사람의 다음 차례가 시작될 때 궤도 포격이 떨어져요 (표적은 그동안 피할 수 있어요)
    const x = cl(c.orbital.x), y = g.terrain[x]; crater(g, x, y, COS_ORB_CRATER);
    list.push({ x, y, t: tt + 900, dir: 0, style: 'orbital', hits: cosBlast(g, x, y - 8, COS_ORB_DMG, COS_ORB_REACH) }); tt += 1500; notes.push(['🎯 궤도 포격!', '위성을 맞힌 대가가 떨어져요']);
    c.orbital = null;
  }
  if (c.sat) { c.sat.x += c.sat.vx; if (c.sat.x < 250 || c.sat.x > W - 250) { c.sat.vx *= -1; c.sat.x = Math.max(250, Math.min(W - 250, c.sat.x)); } if (--c.sat.left <= 0) c.sat = null; }
  if (c.comet) {
    c.comet.x += c.comet.vx; c.comet.y += c.comet.vy;
    if (--c.comet.left <= 0 || c.comet.x < 60 || c.comet.x > W - 60) {   // 아무도 못 맞히면 땅에 추락해요
      const x = cl(c.comet.x), y = g.terrain[x]; crater(g, x, y, COS_COM_CRASH_CRATER);
      list.push({ x, y, t: tt + 1500, sx: Math.round(c.comet.x - c.comet.vx), sy: Math.round(c.comet.y - c.comet.vy), dir: Math.sign(c.comet.vx) || 1, style: 'comet', hits: cosBlast(g, x, y - 8, COS_COM_CRASH_DMG, COS_COM_CRASH_REACH) }); tt += 2300;   // sx·sy: 화면에 떠 있던 자리에서 곤두박질쳐요 notes.push(['☄️ 혜성 추락!', '아무도 못 맞힌 혜성이 땅에 떨어졌어요']);
      c.comet = null;
    }
  }
  if (c.bh && --c.bh.left <= 0) { notes.push(['🕳️ 블랙홀 소멸', '블랙홀이 사라졌어요']); c.bh = null; }
  g.cosN = (g.cosN || 0) + 1;
  let spawn = null;
  if (g.cosN % COS_EVERY === 0) {
    const pool = COS_KINDS.filter(k => k !== g.cosLast && !(k === 'blackhole' && c.bh) && !(k === 'satellite' && c.sat) && !(k === 'comet' && c.comet));
    const kind = g.cosForce || pool[Math.floor(Math.random() * pool.length)] || 'meteor'; g.cosForce = null; g.cosLast = kind;
    if (kind === 'blackhole') {
      const x = cl(rnd(W * .25, W * .75)); let gy = H; for (let k = Math.max(0, x - 300); k < Math.min(W, x + 300); k++) gy = Math.min(gy, g.terrain[k]);
      c.bh = { x, y: Math.max(130, Math.round(gy - rnd(330, 520))), r: COS_BH_R, reach: COS_BH_REACH, left: COS_BH_TURNS };
      spawn = { k: kind, x: c.bh.x, y: c.bh.y, t: tt }; notes.push(['🕳️ 블랙홀 출현!', '포탄이 중심으로 휘어요 · 한가운데에 닿으면 삼켜져요']);
    } else if (kind === 'satellite') {
      c.sat = { x: cl(rnd(W * .2, W * .8)), y: Math.round(Math.max(150, Math.min(rnd(H * .24, H * .31), Math.min(...g.terrain) - 260))), vx: (Math.random() < .5 ? -1 : 1) * COS_SAT_STEP, left: COS_SAT_TURNS };
      spawn = { k: kind, x: c.sat.x, y: c.sat.y, t: tt }; notes.push(['🛰️ 인공위성 등장!', '맞히면 보급 상자 또는 궤도 포격 · 차례마다 움직여요']);
    } else if (kind === 'comet') {
      const dir = Math.random() < .5 ? 1 : -1, x = dir > 0 ? 500 : W - 500;
      c.comet = { x, y: Math.round(Math.max(150, Math.min(rnd(H * .2, H * .25), Math.min(...g.terrain) - 420))), vx: dir * Math.round((W - 1000) / COS_COM_TURNS), vy: Math.round(H * .04), left: COS_COM_TURNS };
      spawn = { k: kind, x: c.comet.x, y: c.comet.y, t: tt }; notes.push(['☄️ 혜성 접근!', '맞히면 파편이 비처럼 쏟아져요 · 놔두면 땅에 추락']);
    } else {
      const live = g.players.map((q, i) => (q.on && q.hp > 0 ? i : -1)).filter(i => i >= 0), dir = Math.random() < .5 ? 1 : -1;
      for (let k = 0; k < NAT_MET_N; k++) { const x = live.length && Math.random() < .55 ? cl(g.players[live[Math.floor(Math.random() * live.length)]].x + rnd(-150, 150)) : cl(rnd(40, W - 40)), y = g.terrain[x]; crater(g, x, y, NAT_MET_R); list.push({ x, y, t: tt + 900 + k * 520, dir, style: 'rock', hits: cosBlast(g, x, y - 8, NAT_MET_DMG, NAT_MET_REACH) }); }
      tt += 900 + NAT_MET_N * 520; notes.push(['☄️ 운석 낙하!', '하늘에서 운석이 떨어져요']);
    }
    if (spawn) tt += 1600;
  }
  if (!list.length && !spawn && !notes.length) return false;
  const ev = { k: 'cosmic', n: ++g.natRound || (g.natRound = 1), list, spawn, title: notes.length ? notes[notes.length - 1][0] : '🌌 우주', sub: notes.length ? [notes[notes.length - 1][1], ...notes.slice(0, -1).map(n => n[0])].join(' · ') : '', ms: Math.max(1400, tt + 400), cos: cosState(g) };
  ev.terr = g.terrain.slice();
  reflowPools(g); ev.poolsAfter = poolList(g);
  g.busy = true; clearTimeout(g.natTimer);
  toRoom(r, { type: 'nature', ev, gid: g.gid });
  g.natTimer = setTimeout(() => natureDone(r, g), ev.ms);
  return true;
}
// 포탄 한 발의 비행 계산. 유도탄은 가장 가까운 적 쪽으로 휘어져요.
const dualCap = g => g.adv ? 6 : 4;   // ✌️ 유도탄 여러 발 최대: 일반 4발 · 어드벤처 6발
function flight(g, shooter, angle, power, kind, free = false, pick = 0, home = 0) {
  if (!home && g._fm && g._fm.home && !free) home = g._fm.home;   // ⚠ 융합 유도 (AI 조준 시뮬레이션에서도 똑같이)   // home: ⚠ 융합탄의 유도 (회전 배율 · 0 이면 유도 없음)   // free: 탱크에 맞지 않고 지형에만 닿아요 (순서 정하기용)
  const p = g.players[shooter];
  const fm = g._fm || {}, a = angle * Math.PI / 180, v = power * 8 * K * (SPEED[kind] || 1) * p.mods.vmul * (kind !== 'explosive' ? fmFast(g) : 1), cs = g._sim && g._coarse ? 2 : 1, dt = cs / 120;   // cs: ⚡ AI 의 거친 1차 탐색은 두 배 큰 걸음으로 (촘촘한 2차 탐색은 원래대로) · fm: ⚠ 융합탄의 궤도 변형 (가벼움·빠름)   // vmul: 저주 '납 포탄'
  let x = p.x, y = g.terrain[p.x] - 14 * TS - liftOf(g, p);
  let vx = v * Math.cos(a), vy = -v * Math.sin(a);
  const path = [[x, y]];
  let impact = null, target = null, out = false, dLen = 0, air = null, pcool = 0, tps = null;   // tps: 🌀 포탈을 지나 순간이동한 경로 위치들
  if (kind === 'homing' || home) {
    const foes = g.players.filter((q, i) => q.hp > 0 && i !== shooter && !isAlly(g, shooter, i)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    target = foes.length > 1 ? (foes[pick] || foes[0]) : (foes[0] || null);   // pick: 몇 번째로 가까운 적을 노릴지 (듀얼의 두 번째 탄은 1)
  }
  const lockable = !!(target && kind === 'homing' && p.mods.homeLock && !free);   // 🔒 절대 추적: 처음엔 보통 유도탄처럼 쏜 방향으로 날아가다가, 지형(또는 맵 밖)에 막히려는 순간 지형을 따라가는 길로 갈아타서 반드시 맞혀요
  let lock = false, lk = null;
  const lockStep = () => {   // 미리 그린 길을 따라 일정한 속도로 (속도 방향 = 길의 접선)
    const sp = lk.sp; lk.s = Math.min(lk.L, lk.s + sp * dt);
    while (lk.j < lk.cum.length - 2 && lk.cum[lk.j + 1] < lk.s) lk.j++;
    const A0 = lk.pts[lk.j], A1 = lk.pts[lk.j + 1], seg = (lk.cum[lk.j + 1] - lk.cum[lk.j]) || 1, f = (lk.s - lk.cum[lk.j]) / seg;
    const nx = A0[0] + (A1[0] - A0[0]) * f, ny = A0[1] + (A1[1] - A0[1]) * f;
    vx = (A1[0] - A0[0]) / seg * sp; vy = (A1[1] - A0[1]) / seg * sp;
    x = nx - vx * dt; y = ny - vy * dt;   // 아래의 공통 이동(x += vx·dt)을 거치면 정확히 길 위 점이 돼요
  };
  const wallAhead = () => {   // 🔒 벽에 붙기 전에 미리 알아채요: LOCK_AHEAD 초 앞까지 살펴서 지형에 닿을 것 같으면 true (먼저 적에게 맞으면 false)
    let ax = x, ay = y;
    for (let s = .025; s <= LOCK_AHEAD + 1e-9; s += .025) {
      const bx = x + vx * s, by = y + vy * s + .5 * G * gmul(g) * .3 * s * s;
      if (hitAny(ax, ay, bx, by, t_) || Math.hypot(bx - target.x, by - tankY(g, target)) < HIT_R * 2) return false;
      if (bx >= 0 && bx < W && by >= g.terrain[Math.floor(bx)] - 8 * K) return true;
      ax = bx; ay = by;
    }
    return false;
  };
  let t_ = 0;
  // ⚡ 최적화: 맞을 수 있는 탱크와 그 높이·판정 반경을 비행 전에 한 번만 계산해요 (비행 중엔 땅·탱크가 안 바뀌어요)
  const sim = !!g._sim, segHit = kind === 'sniper' || !!fm.light, HT = free ? [] : g.players.map((q, i) => ({ q, i })).filter(({ q, i }) => q.hp > 0 && !isAlly(g, shooter, i))
    .map(({ q, i }) => { const r = segHit ? SNIPER_HIT * p.mods.hitr * q.mods.size : (kind === 'pierce' ? PIERCE_HIT : HIT_R) * q.mods.size; return { i, x: q.x, y: tankY(g, q), r, r2: r * r }; });
  const hitAny = (px, py, x, y, t) => {
    for (let k = 0; k < HT.length; k++) { const h = HT[k]; if (h.i === shooter && t <= 40) continue;
      if (segHit) { if (segDist(px, py, x, y, h.x, h.y) < h.r) return true; }
      else { const dx = x - h.x, dy = y - h.y; if (dx * dx + dy * dy < h.r2) return true; } }
    return false;
  };
  for (let t = 0; t < 3600; t += cs) {
    t_ = t;
    const ug = kind === 'pierce' && x >= 0 && x < W && y >= g.terrain[Math.floor(x)] && y <= H;   // 관통탄이 지금 땅속이에요 → 중력·바람을 안 받고 들어온 방향 그대로 일직선으로 파고 들어가요
    if (lock) lockStep(); else if (target && t > 30) {
      const want = Math.atan2(tankY(g, target) - y, target.x - x), cur = Math.atan2(vy, vx), sp = Math.hypot(vx, vy);
      let d = want - cur;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      const ht = HOMING_TURN * (home || 1), na = cur + Math.max(-ht * dt, Math.min(ht * dt, d));
      vx = sp * Math.cos(na) + g.wind * 1.5 * K * dt * p.mods.windx; vy = sp * Math.sin(na) + G * gmul(g) * .3 * dt;
    } else if (!ug) { vx += g.wind * 3 * K * dt * (kind === 'carpet' ? CARPET_WIND : kind === 'ewind' ? 0 /* 돌풍탄은 바람을 안 받아요 */ : 1) * p.mods.windx;   /* windx: 저주 '바람 타는 포탄' */ vy += G * gmul(g) * dt * (kind === 'sniper' ? SNIPER_G * p.mods.grav : fmLight(g)); }   // 스나이퍼탄은 가벼워서 중력을 덜 받아요
    if (lockable && !lock) {   // 🔒 다음 걸음에 땅에 박히거나 맵 밖으로 나가려 하면(적에게 맞는 경우는 빼고) 그 자리에서 지형을 따라가는 길로 갈아타요
      const nx = x + vx * dt, ny = y + vy * dt, fx = Math.floor(nx), blocked = nx < 0 || nx >= W || ny > H || ny >= g.terrain[fx] - 3 * K || t > 2400 || (t > 30 && wallAhead());
      if (blocked && !hitAny(x, y, nx, ny, t)) { lock = true; lk = lockPath(g, x, y, target.x, tankY(g, target)); lk.sp = Math.max(LOCK_MIN_SP * K, Math.min(LOCK_MAX_SP * K, Math.hypot(vx, vy))); lockStep(); }
    }
    const px = x, py = y;
    x += vx * dt; y += vy * dt;
    if (ug) { dLen += Math.hypot(vx, vy) * dt; if (dLen >= DRILL_MAX) { out = true; break; } } else dLen = 0;   // 관통탄: 땅속을 최대 DRILL_MAX 까지만 파요 (다 파고도 못 맞히면 터지지 않고 그냥 멈춰요 — 드릴 효과만)
    const rb = lock ? null : FMAP.ringBounce(g.rings, px, py, x, y, vx, vy);   // 링에 닿으면 튕겨요 (어떤 탄이든 · 절대 추적은 통과)
    if (g.tornado && g.tornado.length && !lock) { const tv = torPush(g, x, y, vx, vy, dt, t); if (tv) { vx = tv[0]; vy = tv[1]; } }   // 🌪️ 재해 토네이도: 지나가는 포탄이 바람 따라 위로 빨려 올라가요
    if (g.cos && !free && !lock) { const cs = cosPush(g, x, y, vx, vy, dt); if (cs) { if (cs.hit) { air = cs.hit; path.push([x, y]); if (cs.hit === 'bh') out = true; else impact = [x, y]; break; } vx = cs[0]; vy = cs[1]; } }   // 🌌 블랙홀이 끌어당기고 · 위성·혜성에 맞으면 그 자리에서 터져요
    if (rb) { x = rb.x; y = rb.y; vx = rb.vx; vy = rb.vy; path.push([rb.cx, rb.cy]); }
    if (g.portals && g.portals.length && !lock) {   // 🌀 차원 포탈: 한쪽 구멍에 들어가면 반대쪽 구멍에서 같은 속도로 나와요
      if (pcool > 0) pcool -= cs;
      else for (const z of g.portals) {
        const inA = (x - z.ax) ** 2 + (y - z.ay) ** 2 < z.r * z.r, inB = !inA && (x - z.bx) ** 2 + (y - z.by) ** 2 < z.r * z.r;
        if (!inA && !inB) continue;
        const fx = inA ? z.ax : z.bx, fy = inA ? z.ay : z.by, tx = inA ? z.bx : z.ax, ty = inA ? z.by : z.ay;
        if (!sim) path.push([x, y]);
        x = tx + (x - fx); y = ty + (y - fy); pcool = NAT_PORT_COOL;
        if (!sim) { path.push([x, y]); (tps || (tps = [])).push(path.length - 1); }
        break;
      }
    }
    if (kind !== 'pierce' && x >= 0 && x < W && y > H) y = H;   // 땅이 맨 밑까지 다 뚫려 있어도 맵 바닥(y=H)이 바닥 역할을 해요 → 사라지지 않고 바닥에 착탄
    if (t % 4 === 0 && !sim) path.push([x, y]);   // ⚡ AI 조준 시뮬레이션(g._sim)에서는 경로를 안 남겨요 (착탄 자리만 필요 · 메모리·GC ↓)
    if ((x < 0 || x >= W) && y <= H && kind !== 'homing' && g.phase !== 'order') { x = x < 0 ? 0 : W - 1; impact = [x, y]; break; }   // 맵 양끝 벽에 닿으면 그 자리에서 터져요 (유도탄은 예전처럼 · 순서 정하기는 그대로)
    if (x < 0 || x >= W || y > H) { out = true; break; }
    if (kind !== 'pierce' && (y >= g.terrain[Math.floor(x)] || ((kind === 'sniper' || fm.light) && (py + y) / 2 >= g.terrain[Math.floor((px + x) / 2)]))) { impact = [x, y]; break; }   // 관통탄은 땅을 그냥 통과해요 (스나이퍼탄은 빨라서 걸음 중간도 검사)
    if (!free && hitAny(px, py, x, y, t)) { impact = [x, y]; break; }
  }
  if (impact) path.push(impact);
  return { path, impact, fizzled: !impact && !out, vx, vy, air, lock: lockable, lockAt: lock ? 1 : 0, tgt: target ? g.players.indexOf(target) : null, tp: tps };   // fizzled: 30초 넘게 날다 소멸 · tgt: 유도탄이 노린 탱크 (화면에서 그 탱크 색 테두리)
}

// 분열탄 비행: 원래 탄은 SPLIT_STEPS 동안 날아요 (땅에 닿으면 튕기고, 느려지면 땅에 멈춰요) → 그 자리에서 터지고 작은 탄들이 부채꼴로 퍼져요
// 작은 탄의 path 는 '원래 탄 경로 + 자기 경로' (범퍼·집속탄처럼 화면에서 같은 시간축으로 날아가요). bnc = 튕긴 지점의 path 인덱스
function splitFlight(g, shooter, angle, power, cfg = SPLIT_CFG) {   // cfg: 분열탄(부채꼴) / 파열탄(ring: 360° 사방)
  const p = g.players[shooter], a = angle * Math.PI / 180, v = power * 8 * K * p.mods.vmul * fmFast(g), dt = 1 / 120;
  let x = p.x, y = g.terrain[p.x] - 14 * TS - liftOf(g, p), vx = v * Math.cos(a), vy = -v * Math.sin(a), rest = false;
  const path = [[x, y]], bnc = [];
  let hit = null;
  for (let t = 1; t <= cfg.steps; t++) {
    if (!rest) {
      vx += g.wind * 3 * K * dt * p.mods.windx; vy += G * gmul(g) * dt * fmLight(g);
      { const sv = !bnc.length && fmSteer(g, x, y, vx, vy, dt, t); if (sv) { vx = sv[0]; vy = sv[1]; } }   // 처음 땅에 닿기 전까지 적을 쫓아가요
      const px = x, py = y; x += vx * dt; y += vy * dt;
      const rb = FMAP.ringBounce(g.rings, px, py, x, y, vx, vy);
      if (rb) { x = rb.x; y = rb.y; vx = rb.vx; vy = rb.vy; }
      if (x < 0 || x >= W) {   // 맵 양끝 벽에 튕겨요 (분열탄·파열탄 본체)
        x = x < 0 ? 0 : W - 1; vx = -vx * SPLIT_FRICTION;
        if (!bnc.length || path.length - 1 - bnc[bnc.length - 1] > 3) bnc.push(path.length);
      }
      if (y > H) y = H;   // 땅이 맨 밑까지 뚫려 있어도 맵 바닥(y=H)이 바닥 역할을 해요 → 사라지지 않고 바닥에서 튕기다 터져요
      const xi = Math.floor(x);
      if (y >= Math.min(H, g.terrain[xi])) {   // 땅에 닿았어요: 경사면 기울기로 튕겨요 (아직 3초 전이라 터지지 않아요)
        const l = g.terrain[Math.max(0, xi - 3)], r = g.terrain[Math.min(W - 1, xi + 3)], nx0 = (r - l) / 6, nl = Math.hypot(nx0, 1), nx = nx0 / nl, ny = -1 / nl;
        const dot = vx * nx + vy * ny;
        if (dot < 0) { vx -= 2 * dot * nx; vy -= 2 * dot * ny; vx *= SPLIT_FRICTION; vy *= SPLIT_BOUNCE; }
        y = Math.min(H, g.terrain[xi]) - 1;
        if (Math.hypot(vx, vy) < 40 * K) { rest = true; vx = 0; vy = 0; }   // 거의 멈췄으면 그 자리에 놓여요
        if (!bnc.length || path.length - 1 - bnc[bnc.length - 1] > 3) bnc.push(path.length);
      }
      const hi = g.players.findIndex((q, i) => q.hp > 0 && (i !== shooter || t > 40) && !isAlly(g, shooter, i) && Math.hypot(x - q.x, y - tankY(g, q)) < HIT_R * q.mods.size);
      if (hi >= 0) { hit = hi; break; }   // 적 탱크에 닿으면 3초를 기다리지 않고 바로 터져요
    }
    if (t % 4 === 0) path.push([x, y]);
  }
  if (path[path.length - 1][0] !== x || path[path.length - 1][1] !== y) path.push([x, y]);
  const main = { path, impact: [x, y], bnc, vx, vy, hit, early: hit != null }, out = [main], n = Math.round(cfg.n * p.mods.shells);
  for (let k = 0; k < n; k++) {   // 작은 탄: 위쪽 부채꼴로 고르게 퍼져요 (속도는 번갈아 빠르고 느리게)
    const ang = (cfg.ring ? -90 + 360 * k / n : -90 + (n > 1 ? -cfg.fan + 2 * cfg.fan * k / (n - 1) : 0)) * Math.PI / 180, sp = (k % 2 ? cfg.v[1] : cfg.v[0]) * K;   // 파열탄은 360° 를 고르게 나눠서 사방으로
    let bx = x, by = y - (cfg.ring ? 18 : 6), bvx = sp * Math.cos(ang) + (cfg.inh ? vx * cfg.inh : 0), bvy = sp * Math.sin(ang) + (cfg.inh ? vy * cfg.inh : 0), imp = null;   // 파열탄: 본체의 진행 속도가 폭발의 추진력으로 이어져 파편이 그 방향으로 더 멀리 뻗어요
    const sub = path.slice();
    let gone = false;
    for (let t = 0; t < (cfg.life || 1200); t++) {
      bvx += g.wind * 1.5 * K * dt * p.mods.windx; bvy += G * gmul(g) * dt * (cfg.g || 1);   // 파열탄 파편은 중력을 적게 받아 거의 직선으로 쏘아져 나가요
      bx += bvx * dt; by += bvy * dt;
      if (t % 4 === 0) sub.push([bx, by]);
      if (bx >= 0 && bx < W && by > H) by = H;   // 바닥까지 뚫린 곳에서도 맵 바닥에 착탄해요
      if (bx < 0 || bx >= W) { bx = bx < 0 ? 0 : W - 1; imp = [bx, by]; break; }   // 작은 탄도 맵 양끝 벽에 닿으면 터져요
      if (by >= Math.min(H, g.terrain[Math.floor(bx)]) || (t > 6 && g.players.some((q, i) => q.hp > 0 && !isAlly(g, shooter, i) && Math.hypot(bx - q.x, by - tankY(g, q)) < HIT_R * q.mods.size))) { imp = [bx, by]; break; }
    }
    if (!imp && cfg.life && !gone) imp = [bx, by];   // 파열탄 파편: 부딪히지 않고 끝까지 날아가면 그 자리 허공에서 터져요
    if (imp) sub.push(imp);
    out.push({ path: sub, impact: imp, sub: true, small: true, n0: path.length });
  }
  return out;
}

// 🧬 집속 + 유도 융합: 집속탄 하나가 꼭대기까지 날아가다가 갈라지고 · 작은 탄들이 각자 다른 적(없으면 같은 적)을 쫓아가요
// 작은 탄의 path 는 '본체가 갈라지기 전 경로 + 자기 경로' (집속탄처럼 같은 시간축으로 날아가요)
function clusterHomeFlight(g, shooter, angle, power, home) {
  const p = g.players[shooter], main = flight(g, shooter, angle, power, 'cluster', true), mp = main.path;
  let ia = 0; for (let j = 1; j < mp.length; j++) if (mp[j][1] < mp[ia][1]) ia = j;   // 가장 높은 곳에서 갈라져요
  const pre = mp.slice(0, ia + 1), [sx, sy] = pre[pre.length - 1], dt = 1 / 120, n = Math.round(CLUSTER_N * p.mods.shells);
  const foes = g.players.filter((q, i) => q.hp > 0 && i !== shooter && !isAlly(g, shooter, i)).sort((a, b) => Math.abs(a.x - sx) - Math.abs(b.x - sx)), out = [];
  const sp = 460 * K, turn = HOMING_TURN * (home || 1) * 1.5;
  for (let k = 0; k < n; k++) {
    const tgt = foes.length ? foes[k % foes.length] : null, base = tgt ? Math.atan2(tankY(g, tgt) - sy, tgt.x - sx) : -Math.PI / 2;
    let ang = base + (k - (n - 1) / 2) * .14, bx = sx, by = sy, imp = null; const sb = pre.slice();
    for (let t = 0; t < 800; t++) {
      if (tgt && t > 12) { let d = Math.atan2(tankY(g, tgt) - by, tgt.x - bx) - ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; ang += Math.max(-turn * dt, Math.min(turn * dt, d)); }
      else if (!tgt) ang += Math.max(-.01, Math.min(.01, Math.PI / 2 - ang));   // 적이 없으면 아래로 떨어져요
      bx += Math.cos(ang) * sp * dt; by += Math.sin(ang) * sp * dt;
      if (t % 4 === 0) sb.push([bx, by]);
      if (bx >= 0 && bx < W && by > H) by = H;
      if (bx < 0 || bx >= W) { bx = bx < 0 ? 0 : W - 1; imp = [bx, by]; break; }
      if (by >= Math.min(H, g.terrain[Math.floor(bx)]) || (t > 6 && g.players.some((q, i) => q.hp > 0 && !isAlly(g, shooter, i) && Math.hypot(bx - q.x, by - tankY(g, q)) < HIT_R * q.mods.size))) { imp = [bx, by]; break; }
    }
    if (!imp) imp = [bx, by];
    sb.push(imp); out.push({ path: sb, impact: imp, small: true, tgt: tgt ? g.players.indexOf(tgt) : null });
  }
  return out;
}
// 범퍼: 탱탱볼처럼 땅에 닿으면 튀면서 좌우로 2개씩 쪼개져요. (첫 탄 → 2발 → 4발)
// 쪼개진 탄의 path 는 '부모가 튀기 전까지의 경로 + 자기 경로'로 이어 붙여서, 화면에서는 모든 탄이 같은 시간축으로 날아가요. splits = 튄 지점의 path 인덱스
function bumperFlight(g, shooter, angle, power) {
  const p = g.players[shooter], a = angle * Math.PI / 180, v = power * 8 * K * fmFast(g), dt = 1 / 120, out = [];
  const { jumbo, split } = p.mods, maxB = jumbo ? 3 : BUMPER_BOUNCES;   // 증강: 점보(큰 탄 하나가 3번 튕김) / 분열(튈 때 4개)
  const run = (x, y, vx, vy, gen, prefix, splits) => {
    const path = []; let impact = null, hitTank = false;
    for (let t = 0; t < 3600; t++) {
      vx += g.wind * 3 * K * dt; vy += G * gmul(g) * dt * fmLight(g); { const sv = fmSteer(g, x, y, vx, vy, dt, t + (gen ? 30 : 0)); if (sv) { vx = sv[0]; vy = sv[1]; } } const px = x, py = y; x += vx * dt; y += vy * dt;
      const rb = FMAP.ringBounce(g.rings, px, py, x, y, vx, vy);   // 링에 닿으면 튕겨요
      if (rb) { x = rb.x; y = rb.y; vx = rb.vx; vy = rb.vy; path.push([rb.cx, rb.cy]); }
      if (x >= 0 && x < W && y > H) y = H;   // 땅이 맨 밑까지 뚫려 있어도 맵 바닥에서 착탄/튕김
      if (t % 4 === 0) path.push([x, y]);
      if ((x < 0 || x >= W) && y <= H) { x = x < 0 ? 0 : W - 1; impact = [x, y]; hitTank = true; break; }   // 맵 양끝 벽에 닿으면 튀지 않고 그 자리에서 터져요
      if (x < 0 || x >= W || y > H) break;
      if (y >= g.terrain[Math.floor(x)]) { impact = [x, y]; break; }
      if (g.players.some((q, i) => q.hp > 0 && (i !== shooter || splits.length > 0 || t > 40) && !isAlly(g, shooter, i) && Math.hypot(x - q.x, y - tankY(g, q)) < BUMPER_HIT)) { impact = [x, y]; hitTank = true; break; }
    }
    if (impact) path.push(impact);
    const full = prefix.concat(path);
    if (impact && !hitTank && jumbo && splits.length < maxB) {   // 점보: 쪼개지지 않고 앞으로 통통 튀어요
      const dir = vx >= 0 ? 1 : -1, sx = Math.max(2, Math.min(W - 3, Math.round(impact[0] + dir * 5))), sy = Math.min(impact[1], g.terrain[sx]) - 4;
      run(sx, sy, dir * Math.max(Math.abs(vx) * .7, v * .12), -Math.max(Math.abs(vy) * .55, v * .27), gen, full, splits.concat(full.length - 1));
    } else if (impact && !hitTank && splits.length < maxB) {   // 땅에 닿음 → 튀면서 좌우로 쪼개져요 (이 지점에서는 폭발·피해 없음)
      for (const dir of split >= 4 ? [-1.7, -.6, .6, 1.7] : [-1, 1]) {
        const sx = Math.max(2, Math.min(W - 3, Math.round(impact[0] + dir * 5))), sy = Math.min(impact[1], g.terrain[sx]) - 4;
        run(sx, sy, dir * Math.max(Math.abs(vx) * .22, v * .06) * BUMPER_SPREAD / .2, -Math.max(Math.abs(vy) * .5, v * .27), gen + 1, full, splits.concat(full.length - 1));
      }
    } else out.push({ path: full, impact, gen, splits, fizzled: false, jumbo });
  };
  run(p.x, g.terrain[p.x] - 14 * TS - liftOf(g, p), v * Math.cos(a), -v * Math.sin(a), 0, [[p.x, g.terrain[p.x] - 14 * TS - liftOf(g, p)]], []);
  return out;
}

// 레이저: 포물선 없이 직선으로 날아가고, 벽(지형)과 맵 경계(왼쪽·오른쪽·위)에 닿으면 반사돼요. 4번 반사한 뒤 또 닿으면 사라져요.
const LASER_BOUNCES = 4;
const LASER_BONUS = 4;   // 레이저: 벽·맵 끝에 튕길 때마다 피해 +4 (15 → 19 → 23 → 27 → 31 …) · 링에 튕긴 건 안 세요
function laserFlight(g, shooter, angle, from = null) {   // from: ⚠ 융합탄 — 착탄 자리에서 쏘는 레이저
  const p = g.players[shooter], a = angle * Math.PI / 180, STEP = 4, maxB = g.mode === 'laser' ? LASER_MODE_BOUNCES : LASER_BOUNCES + p.mods.bounce, hitR = LASER_HIT * p.mods.beam, MAXLEN = 60000 * (maxB / LASER_BOUNCES);   // 증강: 반사 횟수·판정 범위   // 맵 폭(5000)보다 훨씬 길게: 4번 튕기는 동안 거리 제한에 걸려 사라지지 않게 해요
  let x = from ? from[0] : p.x, y = from ? from[1] : g.terrain[p.x] - 20 * TS - liftOf(g, p), dx = Math.cos(a), dy = -Math.sin(a);
  let bounces = 0, len = 0, rec = 0, hit = null, impact = null;
  const path = [[x, y]], bnc = [];   // bnc: 튕긴 지점의 path 인덱스 (화면에서 구간마다 빔이 세져요)
  while (len < MAXLEN) {
    const fm = g._fm;
    if (fm && fm.tgt && fm.tgt.hp > 0 && len > 60) {   // ⚠ 융합 유도 레이저: 빔이 적 쪽으로 부드럽게 휘어요
      const q = fm.tgt, want = Math.atan2(tankY(g, q) - y, q.x - x), cur = Math.atan2(dy, dx);
      let d = want - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const na = cur + Math.max(-.018, Math.min(.018, d)); dx = Math.cos(na); dy = Math.sin(na); if (rec >= 16) { path.push([x, y]); rec = 0; }
    }
    const nx = x + dx * STEP, ny = y + dy * STEP;
    if (nx < 0 || nx >= W || ny < 0) {                                           // 맵 경계(왼쪽·오른쪽·위)도 벽처럼 반사
      path.push([x, y]); rec = 0;
      if (bounces >= maxB) break;                                                // 반사 횟수를 다 쓰면 소멸 (증강 반영)
      bounces++; bnc.push(path.length - 1);
      if (nx < 0 || nx >= W) dx = -dx;
      if (ny < 0) dy = -dy;
      continue;
    }
    const ti = g.players.findIndex((q, i) => q.hp > 0 && (i !== shooter || (!from && (bounces > 0 || len > 90))) && !isAlly(g, shooter, i) &&
      Math.hypot(nx - q.x, ny - tankY(g, q)) < hitR);
    if (ti >= 0) { hit = ti; impact = [nx, ny]; x = nx; y = ny; break; }          // 탱크 명중
    if (ny >= g.terrain[Math.floor(nx)] && g._fm && g._fm.pierce && ny < H) { x = nx; y = ny; len += STEP * 1.5; rec += STEP; if (rec >= 24) { path.push([x, y]); rec = 0; } continue; }   // ⚠ 융합 관통 레이저: 땅을 뚫고 지나가요
    if (ny >= g.terrain[Math.floor(nx)]) {                                       // 벽에 닿음
      path.push([x, y]); rec = 0;
      if (bounces >= maxB) break;                                                // 반사 횟수를 다 쓰면 소멸 (증강 반영)
      bounces++; bnc.push(path.length - 1);
      const xi = Math.floor(nx), xl = Math.max(0, xi - 6), xr = Math.min(W - 1, xi + 6);
      const sl = (g.terrain[xr] - g.terrain[xl]) / ((xr - xl) || 1), nl = Math.hypot(sl, 1), nX = sl / nl, nY = -1 / nl;   // 지형 표면의 바깥쪽 법선
      const dot = dx * nX + dy * nY;
      if (dot < 0) { dx -= 2 * dot * nX; dy -= 2 * dot * nY; }
      else { bounces--; bnc.pop(); x = nx; y = ny; len += STEP; rec += STEP; }   // 이미 벽에서 멀어지는 중(스치기/파묻힘): 튕김으로 세지 않고 그냥 빠져나가요
      continue;
    }
    const rb = FMAP.ringBounce(g.rings, x, y, nx, ny, dx, dy);                   // 링에 닿으면 반사 (반사 횟수에는 안 세요)
    if (rb) { path.push([rb.cx, rb.cy]); const L = Math.hypot(rb.vx, rb.vy) || 1; dx = rb.vx / L; dy = rb.vy / L; x = rb.x; y = rb.y; len += STEP; rec = 0; continue; }
    x = nx; y = ny; len += STEP; rec += STEP;
    if (rec >= 50) { path.push([x, y]); rec = 0; }
  }
  const last = path[path.length - 1];
  if (last[0] !== x || last[1] !== y) path.push([x, y]);
  return { path, impact, hit, fizzled: false, bounces, bnc };
}

// 착탄: 땅 파임 + 피해(팀전에서는 아군 제외) + 소이탄이면 불길 생성 (delay: 클라이언트 화면에서 폭발이 보일 때까지의 시간)
function explode(g, shooter, impact, kind, delay = 0, mul = 1, rm = 1) {   // mul: 피해 배율 (듀얼 0.7) · rm: 범위 배율
  let { dmg } = SHELL[kind];
  const rad = SHELL[kind].rad * g.players[shooter].mods.rad * rm, direct = kind === 'pierce' ? PIERCE_HIT + 8 : kind === 'sniper' ? SNIPER_HIT * g.players[shooter].mods.hitr + 8 : DIRECT, reach = kind === 'pierce' ? Math.max(rad + 25, direct + 20) : kind === 'sniper' ? direct + 16 : rad + 25;
  const ys = g.players.map(q => tankY(g, q));
  if (kind === 'mortar') { const M = g.players[shooter].mods; dmg = mortarDmg(dmg, Math.hypot(impact[0] - g.players[shooter].x, impact[1] - ys[shooter]), M.mortarGrow || 1, M.mortarOver || 0); }   // 박격포: 쏜 자리에서 멀수록 피해 UP (땅 파기 전 높이로 재요)
  // 땅을 파기 전 탱크 높이: 구덩이로 꺼진 위치로 거리를 재면 정통으로 맞아도 피해가 깎여요 (광폭탄 38 → 10 · 기본탄 17 → 13)
  crater(g, impact[0], impact[1], kind === 'splitter' ? Math.min(rad, 40 * g.players[shooter].mods.rad) : kind === 'burster' ? Math.min(rad, 55 * g.players[shooter].mods.rad) : rad);   // 파열탄도 피해 범위는 넓게(100), 땅은 조금만 파요   // 분열탄의 분열 폭발: 피해 범위는 넓게(70), 땅은 조금만 파요 (탱크가 구덩이로 꺼져 피해가 줄지 않게)
  g.players[shooter].lastImp = [impact[0], impact[1]];   // 폭탄 돌리기: 마지막으로 쏜 탄이 떨어진 곳
  let drained = 0;   // 흡혈탄: 다른 탱크에게 실제로 깎은 체력 합계
  g.players.forEach((q, i) => {
    if (q.hp <= 0 || isAlly(g, shooter, i) || (g._noCharge && i === shooter)) return;
    const d = Math.max(0, Math.hypot(q.x - impact[0], ys[i] - impact[1]) - HIT_R * (q.mods.size - 1)), before = q.hp;   // 거대화: 몸이 큰 만큼 가깝게 쳐요
    q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, i, kind === 'carpet' ? (d <= direct ? dmg : d < Math.max(reach, direct + 20) ? CARPET_GRAZE : 0) : dmgAt(dmg, d, reach, direct), kind, mul));   // 융단 폭격: 정통 20 / 스치면 일정하게 13
    if (i !== shooter) drained += before - q.hp;
    if (kind === 'cactus' && before > q.hp && q.hp > 0) q.thorn = { left: CACTUS_TURNS + g.players[shooter].mods.turns, by: shooter };   // 🌵 맞은 탱크에 선인장이 박혀요 (또 맞으면 차례 수가 처음부터)
  });
  if (kind === 'vampire') { const sp = g.players[shooter]; if (sp.hp > 0 && drained > 0) sp.hp = Math.min(sp.maxHp, sp.hp + Math.round(drained * (VAMP_RATE + sp.mods.drain))); }   // 입힌 피해의 절반을 회복 (최대 체력까지)
  // ⚡ 궁극기도 기존 기술의 '남는 영역'(얼음 바닥 · 어둠 · 물장막)을 똑같이 남겨요 (불길은 원래부터 남았어요)
  if (kind === 'frost') {   // 냉각탄: 착탄 주변 바닥이 얼고, 그 위에 있는 (적) 탱크는 자기 다음 차례에 이동할 수 없어요
    const fx = Math.max(0, Math.min(W - 1, Math.round(impact[0]))), fy = g.terrain[fx], fr = Math.round(FROST_R * g.players[shooter].mods.area);
    g.ice.push({ id: ++g.iceSeq, x: fx, y: fy, r: fr, left: FROST_TURNS + g.players[shooter].mods.turns + 1 });   // +1: 쏜 직후 차례가 넘어갈 때 하나 줄어요
    g.players.forEach((q, i) => { if (q.hp > 0 && !isAlly(g, shooter, i) && Math.hypot(q.x - fx, tankY(g, q) - fy) < fr) q.frz = 1; });
  }
  if (kind === 'shadow') {   // 섀도우: 착탄 자리에 어둠 영역 생성
    const dx0 = Math.max(0, Math.min(W - 1, Math.round(impact[0]))), dr = Math.round(SHADOW_R * g.players[shooter].mods.area);
    g.dark.push({ id: ++g.darkSeq, x: dx0, y: g.terrain[dx0] - Math.round(dr * SHADOW_LIFT), r: dr, left: SHADOW_TURNS + g.players[shooter].mods.turns + 1, by: shooter });   // +1: 쏜 직후 차례가 넘어갈 때 하나 줄어요
  }
  if (kind === 'water') {   // 물폭탄: 착탄 주변에 물 범위 생성 (그 안의 적 탱크가 쏘는 포탄은 50% 불발)
    const wx = Math.max(0, Math.min(W - 1, Math.round(impact[0]))), wy = g.terrain[wx], wr = Math.round(WATER_R * g.players[shooter].mods.area);
    g.water.push({ id: ++g.waterSeq, x: wx, y: wy, r: wr, left: WATER_TURNS + g.players[shooter].mods.turns + 1, by: shooter });   // +1: 쏜 직후 차례가 넘어갈 때 하나 줄어요
  }
  if (kind === 'incendiary') {
    const fx = Math.max(0, Math.min(W - 1, Math.round(impact[0]))), t0 = Date.now() + delay;
    g.fires.push({ x: fx, y: g.terrain[fx], r: Math.round(FIRE_R * g.players[shooter].mods.area), by: shooter, nc: !!g._noCharge, dbl: !!g.players[shooter].dblLive, startAt: t0, endsAt: t0 + Math.round(FIRE_MS * g.players[shooter].mods.fireMs * wxFire(g)), next: t0 + BURN_TICK });
  }
}

// 관통탄: 원래대로 착탄 피해(14, 주변은 줄어든 피해)를 주고, 맞은 탱크 하나는 드릴로 2 피해씩 3번 더 갈아요
function drill(g, shooter, s, delay, mul = 1) {   // mul: 작은 드릴 0.5
  let hit = -1, best = Infinity;
  g.players.forEach((q, i) => {
    if (q.hp <= 0 || isAlly(g, shooter, i)) return;
    const d = Math.hypot(q.x - s.impact[0], tankY(g, q) - s.impact[1]);
    if (d < PIERCE_HIT + 2 && d < best) { best = d; hit = i; }
  });
  const hp0 = hit >= 0 ? g.players[hit].hp : 0;
  explode(g, shooter, s.impact, 'pierce', delay, mul);
  if (hit < 0) return;
  s.hit = hit; s.hd = hp0 - g.players[hit].hp;   // hd: 착탄 피해 (화면에서 드릴 틱보다 먼저 보여줘요)
  g.players[hit].hp = Math.max(0, g.players[hit].hp - scaleDmg(g, shooter, hit, DRILL_TICK * DRILL_N, 'pierce', mul));
}

// 엘리먼트 착탄: 원소마다 다른 효과 (반환값은 화면 연출용 정보)
function elemHit(g, shooter, s, kind, delay, frags) {
  const [ix, iy] = s.impact, cl = x => Math.max(20, Math.min(W - 21, Math.round(x)));
  if (kind === 'eearth') {   // 🪨 대지탄: 피해만 주고 땅은 안 파요 → 흙더미가 솟고 그 위 탱크도 같이 올라가요
    const sh = SHELL.eearth, reach = sh.rad * g.players[shooter].mods.rad + 25;
    g.players.forEach((q, i) => {
      if (q.hp <= 0 || isAlly(g, shooter, i)) return;
      const d = Math.hypot(q.x - ix, tankY(g, q) - iy);
      q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, i, dmgAt(sh.dmg, d, reach), 'eearth', s.mul || 1));
    });
    const mm = g.players[shooter].mods.mound, cx = cl(ix), R = Math.round(EL_MOUND_R * (1 + (mm - 1) * .4)), MH = EL_MOUND_H * mm;   // 증강 '지각 변동': 높이 ×mound · 너비는 조금만
    for (let x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x++) {
      const h = MH * (.5 + .5 * Math.cos(Math.PI * (x - cx) / R));   // 매끈한 언덕 모양
      g.terrain[x] = Math.max(60, Math.round(g.terrain[x] - h));
    }
    return { kind, mound: { cx, r: R, h: Math.round(MH) } };
  }
  explode(g, shooter, s.impact, kind, delay, s.mul || 1);
  if (kind === 'efire') {   // 🔥 화염구: 양옆 ±150px 에 불꽃 파편 2개가 튀어서 작게 터져요 (불길 장판은 없어요)
    const n0 = s.path.length;
    const nf = 2 + (g.players[shooter].mods.frags | 0);   // 증강 '유성우': 파편 4개 (바깥쪽은 더 멀리)
    Array.from({ length: nf }, (_, k) => (k % 2 ? 1 : -1) * (1 + Math.floor(k / 2) * .8)).forEach(dir => {
      const tx = cl(ix + dir * EL_FRAG_DX), ty = g.terrain[tx], n = Math.round(26 * Math.max(1, Math.abs(dir) * .8)), path = s.path.slice();
      for (let k = 1; k <= n; k++) { const u = k / n; path.push([ix + (tx - ix) * u, iy + (ty - iy) * u - Math.sin(u * Math.PI) * EL_FRAG_H * Math.max(1, Math.abs(dir) * .7)]); }
      const fs = { path, impact: [tx, ty], frag: true, small: true };
      explode(g, shooter, fs.impact, 'efrag', Math.round(path.length * 1000 / 60 / FMAP.SHOT_SPEED) + 300, s.mul || 1);
      frags.push(fs);
    });
    return { kind, n0 };
  }
  if (kind === 'ewater') {   // 💧 해일탄: 반경 안의 적을 옆으로 밀어내요 (가까울수록 멀리, 가장자리는 절반) · 벽·맵 끝·가파른 절벽·다른 탱크에서 멈춰요
    const moves = [], pu = g.players[shooter].mods.push, PR = EL_PUSH_R * (1 + (pu - 1) / 2);   // 증강 '쓰나미': 거리 ×push · 범위는 절반만큼
    g.players.map((q, i) => ({ q, i })).filter(({ q, i }) => q.hp > 0 && i !== shooter && !isAlly(g, shooter, i))
      .map(o => ({ ...o, d: Math.hypot(o.q.x - ix, tankY(g, o.q) - iy) })).filter(o => o.d <= PR)
      .sort((a, b) => Math.abs(b.q.x - ix) - Math.abs(a.q.x - ix))   // 바깥쪽 탱크부터 밀어야 안쪽 탱크가 막히지 않아요
      .forEach(({ q, i, d }) => {
        const dir = q.x === Math.round(ix) ? (s.vx >= 0 ? 1 : -1) : Math.sign(q.x - ix);
        let left = Math.round(EL_PUSH_MAX * pu * (1 - .5 * d / PR)), x = q.x;
        while (left-- > 0) {
          const nx = x + dir;
          if (nx < 40 || nx > W - 40) break;
          if (g.walls && g.walls.some(w => nx > w[0] && nx < w[1])) break;
          if (g.terrain[nx] < g.terrain[x] - 4) break;   // 앞이 가파른 오르막(절벽)이면 멈춰요
          if (g.players.some((o, k) => k !== i && o.hp > 0 && Math.abs(o.x - nx) < 40)) break;
          x = nx;
        }
        if (x !== q.x) { moves.push({ i, x0: q.x, x1: x }); q.x = x; }
      });
    return { kind, push: { cx: Math.round(ix), cy: Math.round(iy), r: Math.round(PR), moves } };
  }
  if (kind === 'ewind') {   // 🌪️ 돌풍탄: 떨어진 자리에 회오리가 생겨요 → 범위 안 탱크는 공중에 떠올라 이동할 수 없고, 회오리가 걷히면 떨어져요
    const m = g.players[shooter].mods, cx = cl(ix), R = Math.round(EL_TORNADO_R * m.area);
    g.tornado = g.tornado || []; g.tornadoSeq = (g.tornadoSeq || 0) + 1;
    g.tornado.push({ id: g.tornadoSeq, x: cx, y: g.terrain[cx], r: R, left: EL_TORNADO_TURNS + m.turns + 1, by: shooter });   // +1: 쏜 직후 차례가 넘어갈 때 하나 줄어요
    return { kind, tornado: { x: cx, y: g.terrain[cx], r: R } };
  }
  return { kind };
}

const fireList = g => g.fires.map(f => ({ x: f.x, y: f.y, r: f.r, life: Math.max(0, f.endsAt - Math.max(Date.now(), f.startAt)) }));

// 소이탄 불길: 실시간으로 0.5초마다 불 위의 탱크에 2 피해, 3초 뒤 꺼져요
function startBurn(r) {
  const g = r.game;
  if (!g.burnTimer) g.burnTimer = setInterval(() => burnTick(r, g), 100);
}
function burnTick(r, g) {
  if (r.game !== g || g.winner !== -1 || !g.fires.length) { clearInterval(g.burnTimer); g.burnTimer = null; return; }
  const now = Date.now(); let changed = false, died = false;
  g.fires.forEach(f => {
    while (now >= f.next && f.next <= f.endsAt) {
      f.next += BURN_TICK; changed = true;
      g.players.forEach((q, i) => {
        if (q.hp <= 0 || isAlly(g, f.by, i) || (f.nc && i === f.by) || Math.hypot(q.x - f.x, tankY(g, q) - f.y) >= f.r) return;
        const nc0 = g._noCharge; g._noCharge = nc0 || !!f.nc;   // 🥊 궁극기로 만든 불길이 나중에 주는 피해도 궁극기 게이지를 채우지 않아요
        try { q.hp = Math.max(0, q.hp - scaleDmg(g, f.by, i, BURN_DMG, 'incendiary', f.dbl && !(g.players[f.by] && g.players[f.by].dblLive) ? SUP_DBL : 1)); } finally { g._noCharge = nc0; }
        if (q.hp <= 0) died = true;
      });
    }
  });
  const n = g.fires.length;
  g.fires = g.fires.filter(f => now < f.endsAt);
  if (g.fires.length !== n) changed = true;
  if (died && g.busy && g.phase === 'play') {   // 포탄이 날아가는 중에 불길로 쓰러졌어요: 여기서 게임을 끝내면 포탄 연출이 잘려요 → 체력만 알리고, 승패는 포탄이 끝난 뒤(afterShot)에 가려요
    g.burnDied = true; toRoom(r, { type: 'burn', hp: g.players.map(p => p.hp), fires: fireList(g) });
  } else if (died) {   // 화상으로 누군가 쓰러졌어요: 승패/차례를 다시 계산해서 전체 상태를 보내요
    const idle = !g.busy && g.phase === 'play';   // 포탄이 날아가는 중이 아닐 때 (날아가는 중이면 포탄이 끝나고 resolveShot 이 처리해요)
    if (!checkEnd(r)) {
      if (!g.busy && g.players[g.turn].hp <= 0) advance(r, g.turn);
      if (idle && startSwap(r, g, 'turn')) return;   // 드래프트: 불길(장판 도트딜)로 탱크가 파괴되면 바로 다음 탱크 선택 화면으로 넘어가요
    }
    toRoom(r, snapshot(r)); BOT.turn(r, g);
  } else if (changed) toRoom(r, { type: 'burn', hp: g.players.map(p => p.hp), fires: fireList(g) });
}

// 턴은 포탄이 명중 / 불발 / 맵 밖으로 사라진 뒤에만 넘어가요.
// 쏜 사람의 화면에서 포탄이 끝나면 'landed'를 보내고, 안 오면 예상 시간 뒤에 서버가 넘겨요.
function endBusy(g) { g.busy = false; g.orderBusy = false; clearTimeout(g.busyTimer); }
function resolveShot(r, g) {
  if (g.ultRain && r.game === g && ultRain(r, g)) return;   // ⚡ 필살기 2막 (🥊 난전은 표식을 걸어 두고 다음 차례에 떨어져요 · ultCast)
  if (g.doomLive && r.game === g) return doomDone(r, g);   // 🥊 걸어 둔 궁극기가 떨어진 뒤엔 차례를 넘기지 않고 이어서 진행해요 (타이머 · 'landed' 어느 쪽이 먼저 와도)
  if (r.game !== g || !g.busy || g.phase === 'augment' || g.phase === 'swap' || g.phase === 'trait') return;
  endBusy(g); g.shotSeq = (g.shotSeq | 0) + 1;
  reflowPools(g);   // 🌊 포탄 구덩이가 생겼으면 고인 물을 다시 담아요
  if (g.winner !== -1) return;
  if (startSwap(r, g, 'shot')) return;   // 드래프트: 파괴된 탱크는 다음 탱크를 고른 뒤에 차례를 넘겨요
  afterShot(r, g);
}
function bossPhaseTick(r, g, skipAdvance, forceNext) {   // 🔥 보스가 체력 50% 에 닿으면 (쏜 직후) 2페이즈로 각성해요: 각성 연출을 보여준 뒤 이어서 차례를 넘겨요
  if (!g.adv || g.winner !== -1 || g.mode === 'disaster') return false;
  const bi = g.players.findIndex(q => q.boss && !q.boss.ph2 && q.on && q.hp > 0 && q.hp <= bossGate(q));
  if (bi < 0) return false;
  const q = g.players[bi], B = q.boss, P2 = BOSS_PH2[B.ab] || ['각성', ''];
  B.ph2 = true; B.sigEvery = 2; q.mods.dmg *= 1.15; B.p2n = 0;
  const ev = { k: 'bossphase', n: (g.natRound = (g.natRound || 0) + 1), by: bi, x: q.x, y: g.terrain[q.x], col: B.col, icon: B.icon, ms: BOSS_P2_MS, tt: [`${B.icon} 2페이즈 돌입!`, `${P2[0]}${P2[1] ? ' · ' + P2[1] : ''} · 필살탄이 2차례마다 · 피해 +15%`] };
  g.busy = true; clearTimeout(g.natTimer);
  toRoom(r, { type: 'nature', ev, gid: g.gid });
  g.natTimer = setTimeout(() => { if (r.game !== g || g.winner !== -1) return; g.busy = false; afterShot(r, g, skipAdvance, forceNext); }, BOSS_P2_MS);
  return true;
}
function afterShot(r, g, skipAdvance, forceNext) {
  if (g.burnDied && g.winner === -1) { g.burnDied = false; if (checkEnd(r)) return; }   // 포탄이 날아가는 동안 불길로 쓰러진 탱크가 있으면 이제 승패를 가려요
  if (!skipAdvance && !forceNext && apKeep(g)) skipAdvance = true;   // forceNext: '넘기기'는 행동력이 남아도 차례를 넘겨요   // ⚡ 행동력이 2 이상 남았으면 같은 사람이 한 번 더 쏴요
  if (bossPhaseTick(r, g, skipAdvance, forceNext)) return;   // 🔥 보스 2페이즈 각성 연출 (끝나면 이어서 차례를 넘겨요)
  if (!skipAdvance) { advance(r, g.turn); if (startSwap(r, g, 'turn')) return; }   // 차례가 넘어갈 때 불길 피해로 쓰러질 수도 있어요
  if (!skipAdvance && doomTick(r, g)) return;   // 🥊 난전: 차례가 넘어온 사람이 걸어 둔 궁극기가 있으면 먼저 떨어져요
  if (chaosTick(r, g)) return;   // 카오스 서든데스: 몇 턴마다 강제 증강 룰렛
  if (natureTick(r, g)) return;   // 🌋 자연재해: 몇 차례마다 재해 (연출이 끝나면 natureDone 이 다음 차례를 알려요)
  if (g.crateOwed && g.crateOwed.length) { const k = g.crateOwed.shift(); if (g.players[k] && g.players[k].on && g.players[k].hp > 0) { g.crateFuel = null; startAugment(r, g, [k], 'crate'); return; } }   // 쏘는 중에 먹은 보급 증강
  if (startMid(r, g)) return;   // 체력바 한 칸이 깎인 플레이어가 있으면 증강을 먼저 고르고, 끝나면 다음 차례를 알려요
  toRoom(r, turnMsg(g)); BOT.turn(r, g);   // 다음이 AI 차례면 생각을 시작해요
}
// ===== 드래프트(squad) 모드: 탱크 2~3개를 골라 편성 → 탱크가 파괴되면 남은 탱크 중 하나로 이어 싸워요 (모두 파괴되면 탈락) · 공통 증강만 이어져요 =====
const swapOwed = g => g.players.map((p, i) => (p.on && p.hp <= 0 && p.res && p.res.length ? i : -1)).filter(i => i >= 0);
function startSwap(r, g, why) {
  if (g.mode !== 'squad' || g.winner !== -1) return false;
  const ps = swapOwed(g); if (!ps.length) return false;
  g.phase = 'swap'; g.busy = true; g.swapWhy = why; g.swapPicks = {}; g.swapPs = ps;
  clearTimeout(g.augTimer); g.augTimer = setTimeout(() => finishSwap(r, g), SQ_SWAP_MS + 800);
  toRoom(r, snapshot(r));
  r.slots.forEach((sl, i) => sl && sl.ws && send(sl.ws, ps.includes(i) ? { type: 'swap', options: g.players[i].res, left: SQ_SWAP_MS, who: ps, keep: g.players[i].aug.filter(id => (FAUG.byId[id] || {}).tank === null) } : { type: 'swapwait', who: ps, left: SQ_SWAP_MS }));
  return true;
}
function sqSwap(r, i, kind) {
  const g = r.game; if (!g || g.phase !== 'swap' || !g.swapPs.includes(i) || g.swapPicks[i] || !g.players[i].res.includes(kind)) return;
  g.swapPicks[i] = kind; toRoom(r, { type: 'swappicked', i });
  if (g.swapPs.every(k => g.swapPicks[k] || !g.players[k].res.length)) finishSwap(r, g);
}
function finishSwap(r, g) {
  if (r.game !== g || g.phase !== 'swap') return;
  clearTimeout(g.augTimer);
  const done = {};
  g.swapPs.forEach(i => {
    const p = g.players[i]; if (!p.on || !p.res.length) return;
    const kind = g.swapPicks[i] && p.res.includes(g.swapPicks[i]) ? g.swapPicks[i] : p.res[Math.floor(Math.random() * p.res.length)];
    p.res = p.res.filter(k => k !== kind); p.tank = kind; done[i] = kind;
    p.aug = p.aug.filter(id => (FAUG.byId[id] || {}).tank === null);   // 공통 증강만 이어져요 (탱크 전용 증강은 사라져요)
    p.mods = FAUG.calc(p.aug, glAmp(g), p.glx); p.maxHp = hpBaseOf(g, p) + p.mods.hp; p.hp = p.maxHp; p.lastHp = p.hp; p.lostFrac = 0; p.augTaken = 0;   // 새 탱크는 체력을 가득 채우고 나와요
    p.charge = kind === 'rail' ? p.mods.charge0 : 0; p.frz = 0; p.elem = 0; p.icN = 1; p.revived = false; p.revHp0 = 0;   // 피닉스는 새로 나올 때마다 부활 기회가 다시 생겨요
    p.turret = kind === 'intercept' ? { x: p.x, y: tankY(g, p) } : null; p.ticket = p.turret ? 1 : 0;
  });
  g.phase = 'play'; endBusy(g);
  toRoom(r, { type: 'swapdone', picks: done });
  toRoom(r, snapshot(r));
  if (g.swapWhy === 'shot') afterShot(r, g); else afterShot(r, g, true);
}
function sqBegin(r) {   // 편성이 끝났어요: 못 정한 사람은 (로비에서 고른 탱크 +) 랜덤으로 채워서 시작해요
  const q = r.sq; if (!q) return; clearTimeout(q.timer);
  if (count(r) < 2) { r.sq = null; r.game = null; toRoom(r, roomMsg(r)); pushList(); return; }
  r.squad = r.slots.map((sl, i) => {
    if (!sl) return null;
    const out = (q.sel[i] || []).slice();
    const first = sl.tank && sl.tank !== 'random' && KINDS.includes(sl.tank) ? sl.tank : null;
    if (!out.length && first) out.push(first);
    while (out.length < SQ_MAX) { const rest = KINDS.filter(k => !out.includes(k)); out.push(rest[Math.floor(Math.random() * rest.length)]); }
    return out.slice(0, Math.max(SQ_MIN, q.sel[i] ? q.sel[i].length : SQ_MAX));
  });
  r.sq = null; newGame(r); toRoom(r, snapshot(r)); pushList();
}
function sqPick(r) {
  r.sq = { sel: {} };
  r.sq.timer = setTimeout(() => sqBegin(r), SQ_PICK_MS + 800);
  r.slots.forEach(sl => sl && sl.ws && send(sl.ws, { type: 'sqpick', kinds: KINDS, left: SQ_PICK_MS, min: SQ_MIN, max: SQ_MAX, who: boWho(r) }));
}
function sqSet(r, i, kinds) {   // 편성 확정 (전부 확정되기 전까지는 다시 확정해서 바꿀 수 있어요 · 맨 앞 탱크로 시작해요)
  const q = r.sq; if (!q || !r.slots[i] || !Array.isArray(kinds)) return;
  const ks = [...new Set(kinds.filter(k => KINDS.includes(k)))].slice(0, SQ_MAX);
  if (ks.length < SQ_MIN) return;
  q.sel[i] = ks;
  toRoom(r, { type: 'sqpicked', picked: Object.keys(q.sel).map(Number) });
  if (r.slots.every((sl, k) => !sl || q.sel[k])) { clearTimeout(q.timer); q.timer = setTimeout(() => sqBegin(r), 900); }
}

const allFired = g => g.players.every((p, i) => !p.on || p.hp <= 0 || g.oshots[i]);
const SHOT_MS = len => len * 1000 / 60 / FMAP.SHOT_SPEED;   // 화면 애니메이션 길이와 같은 계산

// 순서 정하기 결과: 모두의 포탄을 한꺼번에 날리고, 목표물에 가까운 순서대로 g.order 를 정해요
function bullNext(r, g) {   // 불스아이: 다음 라운드 (새 목표물 · 새 바람) — 화면은 새 경기처럼 다시 시작 연출을 보여줘요
  g.bullRound++; g.phase = 'order'; g.order = null; g.oshots = {}; g.target = null; g.winner = -1;
  buildOrderMaps(r, g);
  g.orderGoAt = Date.now() + ORDER_GO; g.orderEnd = g.orderGoAt + ORDER_MS;
  g.orderTimer = setTimeout(() => resolveOrder(r, g), ORDER_GO + ORDER_MS + 1500);
  g.gid = ++GID; g.turn = g.players.findIndex(p => p.on && p.hp > 0);
  toRoom(r, snapshot(r));
}
function resolveOrder(r, g) {
  if (r.game !== g || g.phase !== 'order' || g.winner !== -1) return;
  clearTimeout(g.orderTimer);
  g.phase = 'play';
  const res = [];
  g.players.forEach((p, i) => {
    if (!p.on || p.hp <= 0) return;
    const om = g.om[i], ty = om.terrain[om.tx];
    const s = g.oshots[i], e = { i, angle: s ? s.angle : 90, path: null, impact: null, dist: Infinity, td: om.dist, tb: Math.random() };
    if (s) { const f = flight(orderCtx(g, i), i, s.angle, s.power, 'basic', true); e.path = f.path; e.impact = f.impact; if (f.impact) e.dist = Math.hypot(f.impact[0] - om.tx, f.impact[1] - ty); }
    res.push(e);
  });
  const rank = [...res].sort((a, b) => a.dist < b.dist ? -1 : a.dist > b.dist ? 1 : a.tb - b.tb);
  if (g.mode === 'bull') res.forEach(e => { const d = isFinite(e.dist) ? e.dist : BULL_MISS; g.bullTotal[e.i] += d; g.bullBest[e.i] = Math.min(g.bullBest[e.i], d); e.tot = g.bullTotal[e.i]; });   // 이번 라운드 거리를 합계에 더해요
  const bullSort = (a, b) => g.bullTotal[a.i] - g.bullTotal[b.i] || g.bullBest[a.i] - g.bullBest[b.i] || a.tb - b.tb;   // 합계 → 가장 가깝게 맞힌 한 발 순
  const bullLast = g.mode === 'bull' && g.bullRound >= BULL_ROUNDS, shown = bullLast ? [...res].sort(bullSort) : rank;   // 마지막 라운드의 순위 카드는 합계 순서로 보여줘요
  g.order = rank.map(e => e.i);
  if (r.wave && r.wave.first == null && g.order.length) r.wave.first = !isBot(r, g.order[0]);   // 🌊 웨이브 서바이벌: 첫 순서 정하기에서 내가 선공이었는지 기억해요 (이후 웨이브는 그대로 유지)
  g.turn = g.order[0] ?? g.turn; g.wind = rndWind(); g.fuel = fuelOf(g, g.turn);
  g.busy = true; g.orderBusy = true;
  const ms = Math.max(0, ...res.filter(e => e.path).map(e => SHOT_MS(e.path.length))) + 4800;   // 포탄 비행 + 결과 카드 시간
  g.busyTimer = setTimeout(() => {
    if (r.game !== g || !g.busy) return;
    endBusy(g);
    if (g.tm && g.tm.seed) return startTournament(r, g);   // 토너먼트: 목표 맞추기 순위 = 시드 → 대진표
    if (g.mode === 'bull') {   // 불스아이: 라운드가 남았으면 새 목표물로 다시 · 마지막이면 거리 합계가 가장 짧은 사람이 우승
      if (g.bullRound < BULL_ROUNDS) return bullNext(r, g);
      const fin = [...res].sort(bullSort), t = fin[0], u = fin[1];
      g.winner = fin.length && !(u && g.bullTotal[u.i] === g.bullTotal[t.i] && g.bullBest[u.i] === g.bullBest[t.i]) ? t.i : -2;
      g.bull = fin.map(e => ({ i: e.i, dist: Math.round(g.bullTotal[e.i]) }));
      finishGame(r, g, 0); toRoom(r, snapshot(r)); return;
    }
    if (isBr(g) && startTraitPick(r, g)) return;   // 🥊 난전: 순서가 정해진 뒤에 궁극기(특성)부터 골라요
    startAugment(r, g);   // 순서가 정해졌으니 증강을 고르고 시작해요
  }, ms);
  toRoom(r, {
    type: 'oshot', order: g.order, seed: !!(g.tm && g.tm.seed),
    shots: res.filter(e => e.path).map(e => ({ by: e.i, angle: e.angle, path: e.path, impact: e.impact })),
    ranks: shown.map(e => ({ i: e.i, dist: isFinite(e.dist) ? Math.round(e.dist) : null, td: e.td, tot: e.tot != null ? Math.round(e.tot) : null })),
    state: snapshot(r),
  });
}

// ===== 🥊 난전: 궁극기(특성) 선택 단계 — 순서 정하기가 끝난 뒤, 증강 고르기 전에 따로 진행해요 (순서 정하기와 화면이 겹치지 않게) =====
const TRAIT_MS = 30000, TRAIT_MS_CUSTOM = 120000;   // 🎛️ 커스텀은 고를 게 많아서 120초
const traitDone = g => g.players.every(p => !p.on || p.hp <= 0 || !!ultKind(p));
function startTraitPick(r, g) {
  if (r.game !== g || g.winner !== -1 || traitDone(g)) return false;
  const ms = g.mode === 'custom' ? TRAIT_MS_CUSTOM : TRAIT_MS;
  g.phase = 'trait'; g.busy = true; g.traitEnd = Date.now() + ms;
  clearTimeout(g.traitTimer); g.traitTimer = setTimeout(() => finishTraitPick(r, g), ms + 500);   // 시간이 지나면 못 고른 사람은 무작위
  toRoom(r, snapshot(r));
  return true;
}
function finishTraitPick(r, g) {
  if (r.game !== g || g.phase !== 'trait') return;
  clearTimeout(g.traitTimer);
  g.players.forEach((p, i) => { if (p.on && p.hp > 0 && !ultKind(p)) { const t = brawlTrait(g, i); if (t) toRoom(r, { type: 'trait', i, id: t, cx: p.cx || null }); } });
  g.phase = 'play'; endBusy(g);
  startAugment(r, g);
}

// ===== 증강 선택 단계: 순서가 정해진 뒤, 모두 3개 중 하나를 골라야 본 게임이 시작돼요 =====
const allPicked = g => (g.pickers || []).every(i => !g.players[i].on || g.players[i].hp <= 0 || g.picks[i]);
// who: 증강을 고를 사람들(없으면 살아있는 모두) / why: 'start' = 게임 시작 때, 'hit' = 체력바 한 칸이 깎여서 받는 보상
function startAugment(r, g, who, why = 'start') {
  if (r.game !== g || g.winner !== -1) return;
  const ps = (who || g.players.map((p, i) => (p.on && p.hp > 0 ? i : -1)).filter(i => i >= 0)).filter(i => !g.players[i].boss);   // 🗺️ 보스는 증강을 고르지 않아요
  if (g.mode === 'mirror' && ps.length) return startDraft(r, g, ps, why);   // 미러전: 같은 후보를 번갈아 가져가요
  g.phase = 'augment'; g.busy = true; g.picks = {}; g.augWhy = why;
  g.offers = g.players.map((p, i) => (ps.includes(i) ? (why === 'chaos' ? FAUG.chaosOffer(p.tank, p.aug, CHAOS_ALL_CURSE, CHAOS_CURSE_SLOT) : offerFor(g, p)) : []));
  g.pickers = ps.filter(i => g.offers[i].length);
  if (!g.pickers.length) return finishAugment(r, g);
  g.glx = g.mode === 'glitch' ? g.offers.map(o => o.map(() => FAUG.glBug())) : null;   // 👾 시스템:오류: 카드마다 버그 효과
  const pickMs = r.tut ? TUT_MS : FAUG.PICK_MS;   // 튜토리얼 방은 고르는 시간이 길어요
  g.augTimer = setTimeout(() => finishAugment(r, g), pickMs + 800);   // 시간이 지나면 못 고른 사람은 랜덤
  g.rr = g.players.map(() => (g.wv ? ADV_RR : 0));
  r.slots.forEach((sl, i) => sl && send(sl.ws, { type: 'augment', rr: g.rr[i], glx: g.glx ? g.glx[i] : null, offers: g.offers[i], cap: advCap(g), lvs: g.offers[i].map(id => FAUG.levelOf((g.players[i] || {}).aug, id) + 1), left: pickMs, why, round: g.chaosRound || 0, n: g.pickers.length, who: g.pickers }));
  BOT.augment(r, g);   // AI 는 알아서 골라요
}
// ===== 미러전 드래프트: 모두가 같은 후보 카드를 보고 번갈아 한 장씩 가져가요 =====
// 시작: 후공(차례가 늦은 사람)이 먼저 골라요 · 중간(체력 보상): 체력이 낮은 사람이 먼저 · 후보는 (고를 사람 수 + 2)장이라 마지막 사람은 남은 카드 중에서만 골라요
function startDraft(r, g, ps, why) {
  const order = why === 'start' ? (g.order || ps).filter(i => ps.includes(i)).reverse() : ps.slice().sort((a, b) => g.players[a].hp - g.players[b].hp || a - b);
  const tank = g.players[order[0]].tank;
  const maxed = FAUG.POOL.filter(a => order.some(i => FAUG.levelOf(g.players[i].aug, a.id) >= FAUG.maxLv(a))).map(a => a.id);   // 누구라도 이미 최대 단계인 증강은 후보에서 빼요
  const pool = FAUG.offer(tank, [], order.length + 2, maxed);
  g.phase = 'augment'; g.busy = true; g.picks = {}; g.augWhy = why; g.offers = g.players.map(() => []); g.pickers = order;
  g.draft = { pool, order, idx: 0, taken: {} };
  if (!pool.length) { g.draft = null; return finishAugment(r, g); }
  draftTurn(r, g);
}
function draftMsg(r, g, i) {   // 보는 사람(i)마다 이 카드를 고르면 되는 단계가 달라요
  const d = g.draft, p = g.players[i];
  return { type: 'draft', pool: d.pool, lvs: d.pool.map(id => FAUG.levelOf((p || {}).aug, id) + 1), order: d.order, turn: d.order[d.idx], taken: d.taken, left: DRAFT_MS, why: g.augWhy, n: d.order.length };
}
function draftTurn(r, g) {
  const d = g.draft; clearTimeout(g.augTimer);
  g.augTimer = setTimeout(() => draftAuto(r, g), DRAFT_MS + 800);
  r.slots.forEach((sl, i) => sl && sl.ws && send(sl.ws, draftMsg(r, g, i)));
}
function draftTake(r, g, i, id) {
  const d = g.draft; d.taken[id] = i; g.picks[i] = id; d.idx++;
  if (d.idx >= d.order.length) {   // 모두 가져갔어요: 마지막 선택을 모두에게 보여주고 끝내요
    clearTimeout(g.augTimer); toRoom(r, { type: 'draftpick', id, by: i, turn: -1, left: 0 });
    return finishAugment(r, g);
  }
  clearTimeout(g.augTimer); g.augTimer = setTimeout(() => draftAuto(r, g), DRAFT_MS + 800);
  toRoom(r, { type: 'draftpick', id, by: i, turn: d.order[d.idx], left: DRAFT_MS });
}
function draftAuto(r, g) {   // 시간 초과: 남은 카드 중 하나를 대신 가져가요
  if (r.game !== g || !g.draft || g.phase !== 'augment') return;
  const d = g.draft, left = d.pool.filter(id => !(id in d.taken));
  if (left.length) draftTake(r, g, d.order[d.idx], left[Math.floor(Math.random() * left.length)]);
}
function draftPick(r, i, id) {
  const g = r.game, d = g && g.draft;
  if (!d || g.phase !== 'augment' || d.order[d.idx] !== i || !d.pool.includes(id) || id in d.taken) return false;
  draftTake(r, g, i, id); return true;
}
// 체력바 한 칸(최대 체력의 25%)이 깎일 때마다 그 플레이어에게 증강 선택권이 생겨요 (한 번에 여러 번 깎였으면 차례로 여러 번)
const HP_SEGS = 4;   // 체력바 칸 수 (클라이언트 drawTag 의 seg 와 같아야 해요)
const WAVE_SEGS = 2;   // 🌊 웨이브 서바이벌: 체력바 두 칸(최대 체력의 절반)이 깎일 때마다 증강 선택 (웨이브가 바뀌어도 깎인 양은 이어서 세요)
const owedOf = (g, p) => Math.floor(p.lostFrac * (g.wv ? HP_SEGS / WAVE_SEGS : HP_SEGS) + 1e-6) - p.augTaken;
function startMid(r, g) {
  if (r.game !== g || g.winner !== -1 || g.mode === 'chaos') return false;   // 카오스에서는 피해 보상 선택 대신 강제 증강이 와요 · 🌊 웨이브 서바이벌은 두 칸(절반)마다
  g.players.forEach(p => { const d = p.lastHp - p.hp; if (d > 0) p.lostFrac += d / p.maxHp; p.lastHp = p.hp; });
  const ps = [];
  g.players.forEach((p, i) => {
    const ow = owedOf(g, p); if (!p.on || p.hp <= 0 || ow <= 0) return;
    if (p.fragile) { p.augTaken += ow; return; }   // 웨이브 AI 는 맞아도 증강 보상이 없어요
    if (offerFor(g, p).length) ps.push(i); else p.augTaken += ow;   // 더 고를 증강이 없으면 넘어가요
  });
  if (!ps.length) return false;
  startAugment(r, g, ps, 'hit');
  return true;
}
function cxRefresh(g, p) {   // 🎛️ 재배치 · 전문화로 능력치 단계가 바뀐 뒤: 능력치 · 체력을 다시 계산해요 (체력은 바뀐 만큼 현재 체력도 같이 움직여요 · 최소 1)
  const old = p.maxHp; p.cx = FAUG.CX.eff(p.cxb, p.cxs);
  p.mods = FAUG.calc(p.aug, glAmp(g), p.glx); if (isBr(g)) FAUG.pure(p.mods); FAUG.CX.apply(p.mods, p.cx); if (p.advDmg) p.mods.dmg *= p.advDmg; if (p.boss) bossMods(p);
  p.maxHp = hpBaseOf(g, p) + p.mods.hp + (p.advHp || 0); p.hp = Math.max(1, Math.min(p.maxHp, p.hp + (p.maxHp - old))); p.lastHp = p.hp;
}
function applyAug(p, id, g, bug) {   // 증강 하나를 붙이고 능력치·체력을 다시 계산해요 (고른 증강 · 카오스 강제 증강 공용) · bug: 👾 시스템:오류의 버그 효과
  p.aug.push(id); if (bug) (p.glx = p.glx || []).push(bug);
  const before = p.mods.hp; p.mods = FAUG.calc(p.aug, glAmp(g), p.glx); if (isBr(g)) FAUG.pure(p.mods); if (g.mode === 'custom' && p.cx) FAUG.CX.apply(p.mods, p.cx); if (p.advDmg) p.mods.dmg *= p.advDmg; if (p.boss) bossMods(p);
  if (p.tank === 'rail') p.charge = Math.max(p.charge || 0, p.mods.charge0);   // 예열 코일: 바로 충전 1단계
  if (p.tank === 'intercept') p.ticket = p.turret ? 1 : 0;
  if (p.zero) { p.lastHp = p.hp; return; }   // 제로 포인트: 체력은 언제나 1
  if (p.fragile) { p.lastHp = p.hp; return; }   // 웨이브 AI: 체력 증강이 있어도 약한 체력 그대로
  p.maxHp = p.revived ? Math.max(1, PHX_REVIVE_HP + p.mods.hp - (p.revHp0 || 0)) : hpBaseOf(g, p) + p.mods.hp + (p.advHp || 0); p.hp = Math.max(1, Math.min(p.maxHp, p.hp + (p.mods.hp - before)));   // 부활한 피닉스: 50 + 부활 뒤에 늘어난 체력 증강 (그대로 적용)   // 체력 증강은 현재 체력도 같이 올려요 (허약 체질은 내려요, 그래도 최소 1)
  const heal = (FAUG.amp(FAUG.modsAt(id, FAUG.levelOf(p.aug, id)), glAmp(g)) || {}).heal || 0;            // 방금 올라간 단계의 회복량 (강화할 때마다 그 단계 수치만큼 다시 회복해요)
  const ub = (FAUG.modsAt(id, FAUG.levelOf(p.aug, id)) || {}).ultBoost || 0; if (ub) ultCharge(p, ub / ((p.mods && p.mods.ultGain) || 1));   // ⚡ 예열 장치: 고르는 즉시 게이지 (충전 배율은 받지 않아요)
  if (heal || (bug && bug.heal)) p.hp = Math.min(p.maxHp, p.hp + heal + (bug && bug.heal || 0));                            // 응급 수리: 즉시 회복
  p.lastHp = p.hp;                                                           // 증강으로 바뀐 체력은 '피해'로 세지 않아요
}
// 카오스 서든데스: 턴이 넘어갈 때마다 세다가 CHAOS_EVERY 번째마다 살아 있는 모두가 증강을 골라요 (저주 섞인 선택지)
// ===== 🌋 자연재해 모드 =====
function natureTick(r, g) {
  if (g.winner === -1 && g.mode !== 'glitch' && FMAP.MAPS[g.map] && FMAP.MAPS[g.map].morph) return morphTick(r, g);   // 🌀 꿈틀대는 대지: 매 차례 땅 모양이 바뀌어요
  if (g.mode === 'glitch' && g.winner === -1) return glitchMapTick(r, g);   // ⚠ 시스템:오류: 몇 차례마다 맵이 지지직 바뀌어요
  if (g.mode === 'cosmic' && g.winner === -1) return cosmicTick(r, g);   // 🌌 코스믹 모드 이벤트
  if (g.adv && g.adv.kind !== 'reward' && g.winner === -1 && g.mode !== 'disaster') {   // 🗺️ 어드벤처 테마 이벤트
    if (isBot(r, g.turn)) return false;   // 다음이 내 차례일 때만 세요 (AI 가 많아도 주기가 같아요)
    g.thN = (g.thN || 0) + 1; if (!g.thNext) advEvNext(g);
    if (g.thN % ADV_EV_EVERY) return false;
    const e = g.thNext; g.thLast = e[0]; advEvNext(g);
    natMulNow = ADV_EV_DMG; try { natureStrike(r, g, e[0], [e[1], e[2]]); } finally { natMulNow = 1; }
    return true;
  }
  if (g.mode !== 'disaster' || g.winner !== -1) return false;
  g.natN = (g.natN || 0) + 1;
  if (g.natN % NAT_EVERY) return false;
  natureStrike(r, g);
  return true;
}
// ⚠ 시스템:오류: GL_MAP_EVERY 차례마다 맵이 다른 맵으로 바뀌어요 (탱크는 같은 x 에서 새 땅 위로 · 장판들은 새 땅 높이로 옮겨요 · 웅덩이는 사라져요)
const GL_MAP_EVERY = 4, GL_MAP_MS = 2600;
const randMap = () => { let k; do k = Math.floor(Math.random() * FMAP.PUBLIC); while (k === FMAP.MORPH); return k; };   // 랜덤 맵: 🌀 랜덤 지형은 빼고 (따로 고르는 맵)
function glitchMapTick(r, g) {
  g.glN = (g.glN || 0) + 1;
  if (g.glN % GL_MAP_EVERY) return false;
  const pool = Array.from({ length: FMAP.PUBLIC }, (_, k) => k).filter(k => k !== g.map && k !== FMAP.MORPH), map = pool[Math.floor(Math.random() * pool.length)];
  const live = g.players.filter(q => q.on && q.hp > 0), terr = FMAP.terrain(map, live.map(q => q.x));
  g.map = map; g.terrain = terr; g.walls = terr.walls || null;
  const yAt = x => terr[Math.max(0, Math.min(W - 1, Math.round(x)))];
  (g.fires || []).forEach(f => { f.y = yAt(f.x); }); (g.ice || []).forEach(f => { f.y = yAt(f.x); }); (g.water || []).forEach(f => { f.y = yAt(f.x); });
  (g.dark || []).forEach(f => { f.y = yAt(f.x) - Math.round(f.r * SHADOW_LIFT); }); (g.tornado || []).forEach(f => { f.y = yAt(f.x); });
  g.players.forEach(q => { if (q.turret) q.turret = { x: q.turret.x, y: yAt(q.turret.x) }; });
  g.pools = [];
  const ev = { k: 'glitchmap', n: ++g.natRound || (g.natRound = 1), map, terr: terr.slice(), ms: GL_MAP_MS };
  g.busy = true; clearTimeout(g.natTimer);
  toRoom(r, { type: 'nature', ev, gid: g.gid });
  g.natTimer = setTimeout(() => natureDone(r, g), ev.ms);
  return true;
}
// 🌀 꿈틀대는 대지: 차례가 넘어갈 때마다 같은 맵을 새 위상으로 다시 만들어요 (탱크는 같은 x 에서 새 땅 위로 · 장판은 새 높이로 · 묻히는 링은 사라져요)
const MORPH_MS = 1500;
function morphTick(r, g) {
  const live = g.players.filter(q => q.on && q.hp > 0), terr = FMAP.terrain(g.map, live.map(q => q.x), Math.random() * 6, Math.random() * 6);
  g.terrain = terr;
  const yAt = x => terr[Math.max(0, Math.min(W - 1, Math.round(x)))];
  (g.fires || []).forEach(f => { f.y = yAt(f.x); }); (g.ice || []).forEach(f => { f.y = yAt(f.x); }); (g.water || []).forEach(f => { f.y = yAt(f.x); });
  (g.dark || []).forEach(f => { f.y = yAt(f.x) - Math.round(f.r * SHADOW_LIFT); }); (g.tornado || []).forEach(f => { f.y = yAt(f.x); });
  g.players.forEach(q => { if (q.turret) q.turret = { x: q.turret.x, y: yAt(q.turret.x) }; });
  g.pools = []; if (g.rings) g.rings = g.rings.filter(o => o.y + o.r * .1 < yAt(o.x));
  const ev = { k: 'morph', n: ++g.natRound || (g.natRound = 1), terr: terr.slice(), ms: MORPH_MS };
  g.busy = true; clearTimeout(g.natTimer);
  toRoom(r, { type: 'nature', ev, gid: g.gid });
  g.natTimer = setTimeout(() => natureDone(r, g), ev.ms);
  return true;
}
const advStay = (g, n) => (g.adv && g.mode !== 'disaster' ? ADV_EV_STAY : n);   // 어드벤처의 토네이도·포탈은 짧게
function natureStrike(r, g, kind, tt) {
  const pool = NAT_KINDS.filter(k => k !== g.natLast);
  kind = NAT_KINDS.includes(kind) || kind === 'portal' || ADV_NEW_EV.includes(kind) ? kind : pool[Math.floor(Math.random() * pool.length)];   // 🌀 포탈은 어드벤처(심연의 틈) 전용
  g.natLast = kind; g.natRound = (g.natRound || 0) + 1;
  const ev = { k: kind, n: g.natRound, tt: tt || null }, rnd = (a, b) => a + Math.random() * (b - a), cl = x => Math.max(20, Math.min(W - 21, Math.round(x)));
  const live = g.players.map((q, i) => (q.on && q.hp > 0 ? i : -1)).filter(i => i >= 0);
  const aimX = () => (live.length && Math.random() < .55 ? cl(g.players[live[Math.floor(Math.random() * live.length)]].x + rnd(-150, 150)) : cl(rnd(40, W - 40)));   // 절반 남짓은 탱크 근처로
  const blast = (x, y, dmg, reach, kind) => {   // 이 자리에서 터지면 맞는 탱크들 (팀·주인 없이 모두) · kind: 재해 종류 (재해 전용 증강이 피해를 줄여요)
    const hits = [];
    g.players.forEach((q, i) => {
      if (!q.on || q.hp <= 0) return;
      let d = dmgAt(dmg, Math.hypot(q.x - x, tankY(g, q) - y), reach, 18);
      if (d <= 0) return;
      d = natScale(q, d, kind);
      const before = q.hp; q.hp = Math.max(0, q.hp - d);
      hits.push({ i, d: before - q.hp, hp: q.hp });
    });
    return hits;
  };
  if (kind === 'tornado') {   // 🌪️ 맵 한가운데 거대한 토네이도
    const x = cl(W / 2 + rnd(-50, 50));
    g.tornado = (g.tornado || []).filter(z => z.by >= 0); g.tornadoSeq = (g.tornadoSeq || 0) + 1;
    const tv = (g.adv && TOR_V[g.adv.th]) || {}, tr = tv.r || NAT_TOR_R, tl = tv.lh != null ? tv.lh : NAT_LIFT, dir = Math.random() < .5 ? -1 : 1;
    g.tornado.push({ id: g.tornadoSeq, x, y: g.terrain[x], r: tr, left: advStay(g, NAT_TOR_TURNS), by: -1, v: tv.v || null, lh: tl, um: tv.um != null ? tv.um : 1, nf: tv.nf || 0, sh: tv.sh || 0, dr: (tv.dr || 0) * dir, dir });
    ev.x = x; ev.r = tr; ev.turns = advStay(g, NAT_TOR_TURNS); ev.h = NAT_TOR_H; ev.liftH = tl; ev.v = tv.v || null; ev.dir = dir;
    ev.lift = tl > 0 ? live.filter(i => Math.abs(g.players[i].x - x) < tr) : [];
  } else if (kind === 'quake') {   // 🌍 지진: 땅이 크게 출렁이며 모양이 바뀌어요 + 모두 피해 (쓰러지지는 않아요)
    const waves = [0, 1, 2].map(k => ({ f: (2 + k * 2.3 + Math.random() * 1.5) * Math.PI * 2 / W, p: Math.random() * 7, a: NAT_QUAKE_AMP / (1 + k * .8) * (Math.random() < .5 ? -1 : 1) }));
    const T = g.terrain, out = T.slice(), lo = Math.round(H * .28);
    for (let x = 0; x < W; x++) { let d = 0; for (const w of waves) d += w.a * Math.sin(x * w.f + w.p); out[x] = Math.max(lo, Math.min(H - 6, Math.round(T[x] + d))); }
    for (let k = 0; k < 3; k++) {   // 단층: 땅이 세 군데 툭 끊어져 크게 어긋나요
      const fx = Math.round(rnd(W * .1, W * .9)), step = Math.round(rnd(30, 52)) * (Math.random() < .5 ? -1 : 1), wd = 150;   // 단층은 절벽이 아니라 비탈로 어긋나요
      for (let x = fx; x < W; x++) { const u = Math.min(1, (x - fx) / wd), fade = x - fx < 380 ? 1 : Math.max(0, 1 - (x - fx - 380) / 420); out[x] = Math.max(lo, Math.min(H - 6, out[x] + Math.round(step * u * fade))); }
    }
    { // 지진이 거듭돼도 땅이 칼날처럼 가팔라지지 않게: ① 높고 낮은 곳을 평균 쪽으로 조금 되돌리고 ② 너무 가파른 비탈은 흙이 무너져 내리듯 완만해져요 (흙의 양은 그대로)
      let m = 0; for (let x = 0; x < W; x++) m += out[x]; m /= W;
      for (let x = 0; x < W; x++) out[x] += (m - out[x]) * NAT_QUAKE_SETTLE;
      for (let p = 0; p < 240; p++) { let moved = false;
        for (let x = (p % 2 ? W - 2 : 0); p % 2 ? x >= 0 : x < W - 1; x += p % 2 ? -1 : 1) { const d = out[x + 1] - out[x], ad = Math.abs(d); if (ad > NAT_QUAKE_SLOPE) { const mv = (ad - NAT_QUAKE_SLOPE) * .5 * Math.sign(d); out[x] += mv; out[x + 1] -= mv; moved = true; } }
        if (!moved) break; }
      for (let x = 0; x < W; x++) out[x] = Math.max(lo, Math.min(H - 6, Math.round(out[x])));
    }
    if (T.walls) out.walls = T.walls;
    g.terrain = out;
    ev.hits = [];
    g.players.forEach((q, i) => { if (!q.on || q.hp <= 1) return; const d = Math.min(q.hp - 1, natScale(q, NAT_QUAKE_DMG, 'quake')); q.hp -= d; ev.hits.push({ i, d, hp: q.hp }); });
  } else if (kind === 'volcano') {   // 🌋 가장 높은 봉우리에서 우르릉 → 분출 → 용암이 실제로 비탈을 따라 흘러내려 골짜기로 모이고 식어서 굳어요 + 튀어 나간 용암탄도 떨어진 자리에 굳어 작은 언덕
    let vx = Math.round(W * .2);
    for (let x = Math.round(W * .15); x < W * .85; x++) if (g.terrain[x] < g.terrain[vx]) vx = x;
    ev.v = [vx, g.terrain[vx]]; ev.erupt = NAT_ERUPT_MS;
    const top = Math.round(H * .14), T = g.terrain.slice(), raise = (cx, R, h) => { for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, Math.ceil(cx + R)); x++) { const u = Math.abs(x - cx) / R; if (u < 1) T[x] = Math.max(top, Math.round(T[x] - h * Math.pow(1 - u * u, 1.6))); } };
    // 용암 흐름: 칸마다 (땅 높이 + 용암 두께) 를 비교해서, 옆 칸보다 충분히 높으면(굳기 전 기울기 이상) 조금씩 흘려보내요. 위에서부터 차곡차곡 쌓이며 골짜기 쪽으로 퍼져요
    const CS = NAT_LAVA_CELL, n = Math.ceil(W / CS), c0 = Math.floor(vx / CS), lo = Math.max(1, c0 - 420), hi = Math.min(n - 2, c0 + 420);
    const hgt = new Float64Array(n), L = new Float64Array(n), mv = new Float64Array(n), arr = new Int32Array(n).fill(-1), rep = NAT_LAVA_REPOSE * CS;
    for (let c = 0; c < n; c++) { let m = Infinity; for (let x = c * CS; x < Math.min(W, c * CS + CS); x++) m = Math.min(m, T[x]); hgt[c] = -m; }
    for (let it = 0; it < NAT_LAVA_IT; it++) {
      if (it < NAT_LAVA_EMIT) L[c0] += NAT_LAVA_V / NAT_LAVA_EMIT * (1.6 - 1.2 * it / NAT_LAVA_EMIT);   // 처음엔 세차게, 점점 잦아들며 뿜어요
      mv.fill(0, lo - 1, hi + 2);
      for (let c = lo; c <= hi; c++) {
        if (L[c] <= 0) continue;
        const sc = hgt[c] + L[c], dl = sc - hgt[c - 1] - L[c - 1] - rep, dr = sc - hgt[c + 1] - L[c + 1] - rep;
        let ml = dl > 0 ? dl * .24 : 0, mr = dr > 0 ? dr * .24 : 0;
        const tot = ml + mr; if (tot > L[c]) { ml *= L[c] / tot; mr *= L[c] / tot; }
        mv[c] -= ml + mr; mv[c - 1] += ml; mv[c + 1] += mr;
      }
      for (let c = lo - 1; c <= hi + 1; c++) { L[c] += mv[c]; if (arr[c] < 0 && L[c] > .6) arr[c] = it; }
    }
    ev.flow = [];   // [칸 가운데 x, 두께, 도착 시각(ms)]
    const lastIt = Math.max(1, ...Array.from(arr).filter(a => a >= 0));
    for (let c = lo - 1; c <= hi + 1; c++) if (L[c] >= 1 && arr[c] >= 0) ev.flow.push([c * CS + CS / 2, Math.round(L[c] * 10) / 10, Math.round(NAT_ERUPT_MS + Math.sqrt(arr[c] / lastIt) * NAT_FLOW_MS)]);
    const thick = x => {   // 칸 사이는 부드럽게 이어요
      const f = (x - CS / 2) / CS, a = Math.floor(f), u = f - a, la = a >= 0 && a < n ? L[a] : 0, lb = a + 1 < n ? L[a + 1] : 0;
      return (la >= 1 ? la : 0) * (1 - u) + (lb >= 1 ? lb : 0) * u;
    };
    for (let x = Math.max(0, (lo - 1) * CS); x < Math.min(W, (hi + 2) * CS); x++) { const t = thick(x); if (t > 0) T[x] = Math.max(top, Math.round(T[x] - t)); }
    ev.flowHits = [];   // 흘러내린 용암에 덮인 탱크 (도착하는 순간 피해)
    g.players.forEach((q, i) => {
      if (!q.on || q.hp <= 0) return;
      const c = Math.floor(q.x / CS); if (!(L[c] >= 3) || arr[c] < 0) return;
      const b = q.hp; q.hp = Math.max(0, q.hp - natScale(q, NAT_FLOW_DMG, 'volcano')); ev.flowHits.push({ i, d: b - q.hp, hp: q.hp, t: Math.round(NAT_ERUPT_MS + Math.sqrt(arr[c] / lastIt) * NAT_FLOW_MS) });
    });
    g.terrain = Object.assign(T, g.terrain.walls ? { walls: g.terrain.walls } : {});
    ev.bombs = [];
    for (let k = 0; k < NAT_LAVA_N; k++) {
      const x = aimX(), y = g.terrain[x], hits = blast(x, y - 8, NAT_LAVA_DMG, NAT_LAVA_REACH, 'volcano');
      raise(x, NAT_LAVA_R, NAT_LAVA_H);   // 떨어진 용암탄이 굳어 작은 언덕
      ev.bombs.push({ x, y, t: Math.round(NAT_ERUPT_MS + 800 + k * 330 + Math.random() * 260), hits });
    }
    g.terrain = Object.assign(T, g.terrain.walls ? { walls: g.terrain.walls } : {});
  } else if (kind === 'tsunami') {   // 🌊 해일: 한쪽 끝에서 반대쪽 끝까지 물이 휩쓸고 지나가요 → 탱크는 피해를 입고 떠밀려요 · 지나간 뒤 파인 땅에 물이 고여요
    const dir = Math.random() < .5 ? 1 : -1;
    ev.dir = dir; ev.t0 = NAT_WAVE_T0; ev.ms = NAT_WAVE_MS; ev.hits = [];
    const order = live.slice().sort((a, b) => (g.players[a].x - g.players[b].x) * dir);
    for (const i of order) {
      const q = g.players[i], x0 = q.x, t = NAT_WAVE_T0 + (dir > 0 ? x0 : W - 1 - x0) / W * NAT_WAVE_MS;
      const d = Math.min(Math.max(0, q.hp - 1), natScale(q, NAT_WAVE_DMG, 'tsunami')); q.hp -= d;
      let x1 = x0, sp = NAT_WAVE_PUSH;   // 물살에 실려 옆으로 미끄러져요: 평지에선 NAT_WAVE_PUSH 쯤 · 내리막이면 더 멀리, 오르막이면 덜 · 가파른 벽에 막히면 멈춰요
      for (let s = 1; s <= NAT_WAVE_MAX && sp > 0; s++) {
        const nx = x0 + dir * s; if (nx < 20 || nx > W - 21) break;
        const dh = g.terrain[nx] - g.terrain[x1];   // + 내리막 / - 오르막
        if (dh < -14) break;
        sp += dh * .9 - 1; x1 = nx;
      }
      q.x = x1;
      ev.hits.push({ i, d, hp: q.hp, x0, x1, t: Math.round(t) });
    }
    g.pools = findPools(g.terrain).map(z => ({ ...z, id: (g.poolSeq = (g.poolSeq || 0) + 1), left: NAT_POOL_TURNS, v: poolVol(g.terrain, z.x0, z.x1, z.y) }));
    ev.pools = poolList(g); ev.turns = NAT_POOL_TURNS;
  } else if (kind === 'portal') {   // 🌀 차원 포탈: 허공에 서로 이어진 구멍 두 개 (몇 차례 동안 남아요 · 어느 쪽으로 들어가도 반대쪽으로 나와요)
    const yOf = x => Math.max(140, g.terrain[x] - Math.round(rnd(230, 380)));
    let ax = cl(rnd(W * .12, W * .45)), bx = cl(rnd(W * .55, W * .88)); if (Math.random() < .5) [ax, bx] = [bx, ax];
    g.portalSeq = (g.portalSeq || 0) + 1;
    g.portals = [{ id: g.portalSeq, ax, ay: yOf(ax), bx, by: yOf(bx), r: NAT_PORT_R, left: advStay(g, NAT_PORT_TURNS) }];
    ev.portals = g.portals.map(z => ({ ...z })); ev.turns = advStay(g, NAT_PORT_TURNS);
  } else if (kind === 'blizzard' || kind === 'sandstorm' || kind === 'drought' || kind === 'heavysnow') {   // 🌦️ 날씨 이벤트: 몇 차례 동안 바람 · 이동력이 달라져요 (지금 차례에도 바로 적용)
    g.wx = { k: { blizzard: 'blizzard', sandstorm: 'sand', drought: 'drought', heavysnow: 'snow' }[kind], left: WX_TURNS };
    ev.wx = wxState(g); ev.turns = WX_TURNS;
    wxWind(g); if (!g.frozen && liftOf(g, g.players[g.turn]) <= 0) g.fuel = Math.round(g.fuel * wxFuel(g));
    if (kind === 'blizzard') {   // 🥶 블리자드: 탱크마다 50% 확률로 얼어붙어요 (지금 차례인 탱크는 이번 차례부터 · 나머지는 자기 다음 차례에 이동 불가) · 얼지 않은 탱크는 날씨 때문에 이동력 -50%
      g.bossFx = g.bossFx || [];
      live.forEach(i => {
        if (Math.random() >= .5) return;
        const cur = i === g.turn;
        if (cur) { g.frozen = true; g.fuel = 0; } else g.players[i].frz = Math.max(g.players[i].frz || 0, 1);
        g.bossFx.push({ i, txt: cur ? '🥶 동결 · 이번 차례 이동 불가' : '🥶 동결 · 다음 차례 이동 불가', c: '#bfe9ff', col: '#bfe9ff', fx: 'freeze' });
      });
    }
    if (kind === 'drought') { g.pools = []; g.water = []; g.ice = []; ev.dry = true; }   // 🏜️ 가뭄: 웅덩이 · 물 범위 · 얼음 바닥이 모두 말라 사라져요
    if (kind === 'heavysnow') {   // ❄️ 폭설: 눈이 쌓여 땅이 솟아요 (주변보다 푹 꺼진 골짜기에는 눈이 더 쌓여요)
      const T = g.terrain, top = Math.round(H * .14), R = 220, c = i => T[Math.max(0, Math.min(W - 1, i))], sm = new Float64Array(W);
      let acc = 0; for (let x = -R; x <= R; x++) acc += c(x);
      for (let x = 0; x < W; x++) { sm[x] = acc / (2 * R + 1); acc += c(x + R + 1) - c(x - R); }
      let out = T.map((y, x) => Math.max(top, Math.round(y - SNOW_ADD - Math.min(SNOW_FILL_MAX, Math.max(0, y - sm[x]) * SNOW_FILL))));
      for (let p = 0; p < 2; p++) { const o2 = out.slice(); for (let x = 0; x < W; x++) { let a = 0, n = 0; for (let j = -3; j <= 3; j++) { const q = out[Math.max(0, Math.min(W - 1, x + j))]; a += q; n++; } o2[x] = Math.round(a / n); } out = o2; }
      if (T.walls) out.walls = T.walls;
      g.terrain = out;
      const yAt = x => out[Math.max(0, Math.min(W - 1, Math.round(x)))];
      (g.fires || []).forEach(f => { f.y = yAt(f.x); }); (g.ice || []).forEach(f => { f.y = yAt(f.x); }); (g.water || []).forEach(f => { f.y = yAt(f.x); }); (g.tornado || []).forEach(f => { f.y = yAt(f.x); });
      (g.dark || []).forEach(f => { f.y = yAt(f.x) - Math.round(f.r * SHADOW_LIFT); });
      g.players.forEach(q => { if (q.turret) q.turret = { x: q.turret.x, y: yAt(q.turret.x) }; });
    }
  } else if (kind === 'rock') {   // 🪨 구르는 바위: 가장 높은 곳에서 넓은 쪽으로 굴러가며 부딪힌 탱크에 피해
    let x0 = 60; for (let x = 60; x < W - 60; x++) if (g.terrain[x] < g.terrain[x0]) x0 = x;
    const dir = x0 < W / 2 ? 1 : -1, len = Math.min(1100, dir > 0 ? W - 30 - x0 : x0 - 30);
    ev.x0 = x0; ev.dir = dir; ev.len = len; ev.ms = NAT_MS.rock; ev.hits = [];
    live.forEach(i => { const q = g.players[i], d = (q.x - x0) * dir; if (d < 0 || d > len || liftOf(g, q) > 0) return; const n = Math.min(q.hp - 1, natScale(q, 16, 'quake')); if (n > 0) { q.hp -= n; ev.hits.push({ i, d: n, hp: q.hp, t: Math.round(500 + Math.sqrt(d / len) * 2400) }); } });
  } else if (kind === 'rain') {   // 🌧️ 폭우: 불이 꺼지고 파인 땅에 빗물이 고여요
    g.fires = [];
    g.pools = findPools(g.terrain).map(z => ({ ...z, id: (g.poolSeq = (g.poolSeq || 0) + 1), left: NAT_POOL_TURNS, v: poolVol(g.terrain, z.x0, z.x1, z.y) }));
    ev.pools = poolList(g); ev.ms = NAT_MS.rain;
  } else if (kind === 'bell') {   // 🔔 범종 울림: 맵 가운데에서 바깥쪽으로 탱크가 밀려나요
    ev.ms = NAT_MS.bell; ev.moves = live.map(i => { const q = g.players[i]; q.x = cl(q.x + (q.x < W / 2 ? -1 : 1) * 80); return { i, x: q.x }; });
  } else if (kind === 'gust') {   // 🌬️ 돌풍 반전: 이번 차례의 바람이 뒤집혀요
    g.wind = -g.wind; ev.wind = g.wind; ev.ms = NAT_MS.gust;
  } else if (kind === 'swap') {   // 🔄 위치 교환: 두 탱크의 자리가 바뀌어요
    const two = live.slice().sort(() => Math.random() - .5).slice(0, 2); ev.ms = NAT_MS.swap; ev.moves = [];
    if (two.length === 2) { const [a, b] = two.map(i => g.players[i]); [a.x, b.x] = [b.x, a.x]; ev.moves = two.map(i => ({ i, x: g.players[i].x })); }
  } else if (kind === 'vine') {   // 🌿 덩굴: 두 탱크가 다음 자기 차례에 못 움직여요
    g.vine = live.slice().sort(() => Math.random() - .5).slice(0, 2); ev.vine = g.vine.slice(); ev.ms = NAT_MS.vine;
    if (g.vine.includes(g.turn)) g.fuel = 0;
  } else if (kind === 'blackout') {   // 🌃 네온 도시 정전: 몇 차례 동안 시야 차단
    g.wx = { k: 'blackout', left: 3 }; ev.wx = wxState(g); ev.ms = NAT_MS.blackout;
  } else if (kind === 'poison') {   // ☠️ 독극물: 독 안개 구름이 몇 군데 깔려요 · 안에서 내 차례가 시작되면 중독 피해 (처음엔 피할 시간을 줘요)
    // 먼저 원래 파인 곳을 채우고, 모자라면 탱크 근처를 산성으로 녹여 구덩이를 만들어요
    const wide = () => findPools(g.terrain).sort((a, b) => poolVol(g.terrain, b.x0, b.x1, b.y) - poolVol(g.terrain, a.x0, a.x1, a.y));
    let found = wide().slice(0, POISON_N);
    for (let t = 0; t < 12 && found.length < POISON_N; t++) {
      const x = aimX();
      if (wide().some(z => x > z.x0 - POISON_DIG && x < z.x1 + POISON_DIG)) continue;
      crater(g, x, g.terrain[x] - Math.round(POISON_DIG * .45), POISON_DIG);
      found = wide().slice(0, POISON_N);
    }
    g.poison = found.map(z => ({ ...z, id: (g.poisonSeq = (g.poisonSeq || 0) + 1), left: POISON_TURNS, v: poolVol(g.terrain, z.x0, z.x1, z.y) }));
    ev.poison = poisonList(g); ev.turns = POISON_TURNS;
  } else if (kind === 'blackhole') {   // 🕳️ 우주: 코스믹 모드와 똑같은 블랙홀 (포탄이 중심으로 휘고 · 한가운데에 닿으면 삼켜져요)
    const c = (g.cos = g.cos || {}), x = cl(rnd(W * .25, W * .75)); let gy = H; for (let k = Math.max(0, x - 300); k < Math.min(W, x + 300); k++) gy = Math.min(gy, g.terrain[k]);
    c.bh = { x, y: Math.max(130, Math.round(gy - rnd(330, 520))), r: COS_BH_R, reach: COS_BH_REACH, left: ADV_BH_TURNS };
    ev.k = 'cosmic'; ev.list = []; ev.spawn = { k: 'blackhole', x: c.bh.x, y: c.bh.y, t: 700 };
    ev.title = tt ? tt[0] : '🕳️ 블랙홀 출현!'; ev.sub = tt ? tt[1] : '포탄이 중심으로 휘어요'; ev.ms = NAT_MS.blackhole; ev.cos = cosState(g);
  } else {   // ☄️ 유성우: 하늘에서 운석이 비스듬히 떨어져요
    ev.list = [];
    const dir = Math.random() < .5 ? 1 : -1;
    for (let k = 0; k < NAT_MET_N; k++) {
      const x = aimX(), y = g.terrain[x];
      crater(g, x, y, NAT_MET_R);
      ev.list.push({ x, y, t: 900 + k * 520, dir, hits: blast(x, y - 8, NAT_MET_DMG, NAT_MET_REACH, 'meteor') });
    }
  }
  if (g.adv && g.mode !== 'disaster') themeHazard(g, kind, ev, live);
  ev.terr = g.terrain.slice();
  g.busy = true; clearTimeout(g.natTimer);
  if (kind !== 'tsunami') reflowPools(g);   // 땅 모양이 바뀌었으면 고인 물도 새 땅에 맞춰 다시 담겨요
  if (kind !== 'tsunami') ev.poolsAfter = poolList(g);
  toRoom(r, { type: 'nature', ev, gid: g.gid });
  g.natTimer = setTimeout(() => natureDone(r, g), NAT_MS[kind]);
}
// 🗺️ 어드벤처 테마 재해의 추가 효과 (피해는 기존 재해 그대로 · 여기서는 상태 이상만 얹어요)
function themeHazard(g, kind, ev, live) {
  const th = g.adv.th, alive = i => g.players[i].hp > 0;
  const hit = [...new Set((ev.list || []).flatMap(b => (b.hits || []).map(h => h.i)))].filter(alive);
  const say = (i, txt, c, fx) => (g.bossFx = g.bossFx || []).push({ i, txt, c, col: c, fx });
  const stun = (i, z) => { const q = g.players[i]; if (i === g.turn) { q.hzCur = z; g.fuel = fuelOf(g, i); } else q.hz = z; };
  const dot = (i, k, left) => { g.players[i].thorn = { left, by: -1, k }; };
  if (kind === 'meteor') {
    const now = Date.now();
    (ev.list || []).forEach(b => {
      if (th === 'volcano' || th === 'lava') g.fires.push({ x: b.x, y: g.terrain[b.x], r: FIRE_R, by: -1, dbl: false, startAt: now + b.t, endsAt: now + b.t + FIRE_MS, next: now + b.t + BURN_TICK });
      if (th === 'grave' || th === 'abyss') g.dark.push({ id: ++g.darkSeq, x: b.x, y: g.terrain[b.x] - Math.round(SHADOW_R * SHADOW_LIFT), r: SHADOW_R, left: SHADOW_TURNS, by: -1 });
    });
    hit.forEach(i => {
      if (th === 'snow' && Math.random() < .5) { if (i === g.turn) { g.frozen = true; g.fuel = 0; } else g.players[i].frz = Math.max(g.players[i].frz || 0, 1); say(i, '🥶 동결', '#bfe9ff', 'freeze'); }
      if (th === 'sky') { stun(i, 'shock'); say(i, '⚡ 감전 · 이동 불가', '#9fd8ff', 'bolt'); }
      if (th === 'neon') { stun(i, 'emp'); say(i, '🛰️ EMP · 이동 불가', '#3ad6ff', 'bolt'); }
      if (th === 'crystal') { dot(i, 'shard', CACTUS_TURNS); say(i, '💎 수정 파편 박힘', '#c58bff'); }
    });
  }
  if (kind === 'quake' && th === 'grave' && live.some(alive)) {
    const A = live.filter(alive), L = A.some(k => k !== g.turn) ? A.filter(k => k !== g.turn) : A, i = L[Math.floor(Math.random() * L.length)];
    g.vine = [i]; ev.vine = [i]; if (i === g.turn) g.fuel = 0; say(i, '🪦 망자의 손에 붙잡힘', '#9dffd6', 'grab');
  }
  if (kind === 'quake' && th === 'desert') live.filter(alive).forEach(i => { stun(i, 'sand'); say(i, '🏜️ 모래에 파묻힘 · 이동력 -50%', '#ffd696', 'sand'); });
  if (th === 'ruins' && (kind === 'quake' || kind === 'meteor')) { g.wx = { k: 'dust', left: 3 }; ev.wx = wxState(g); }
  if (kind === 'tsunami' && th === 'swamp') (ev.hits || []).map(h => h.i).filter(alive).forEach(i => { dot(i, 'psn', 3); say(i, '🤢 중독 · 3차례', '#8dff6a'); });
}
function natureDone(r, g) {
  if (r.game !== g || g.winner !== -1) return;
  g.busy = false;
  const keep = g.turn; g.turn = -1;   // 재해로 쓰러진 건 누구의 파괴로도 치지 않아요
  const over = checkEnd(r); g.turn = keep;
  if (over) return;
  const tp = g.players[g.turn];
  if (!tp || !tp.on || tp.hp <= 0) advance(r, g.turn);   // 차례였던 탱크가 쓰러졌으면 다음 사람에게
  if (liftOf(g, g.players[g.turn]) > 0) g.fuel = 0;   // 토네이도에 떠 있으면 이번 차례는 못 움직여요
  toRoom(r, snapshot(r));
  if (startSwap(r, g, 'turn')) return;
  if (startMid(r, g)) return;
  toRoom(r, turnMsg(g)); BOT.turn(r, g);
}
function chaosTick(r, g) {
  if (g.mode !== 'chaos' || g.winner !== -1) return false;
  g.chaosN = (g.chaosN || 0) + 1;
  if (g.chaosN % CHAOS_EVERY) return false;
  g.chaosRound = (g.chaosRound || 0) + 1;
  startAugment(r, g, null, 'chaos');
  return true;
}
function finishAugment(r, g) {
  if (r.game !== g || g.phase !== 'augment') return;
  clearTimeout(g.augTimer); g.draft = null;
  const mid = g.augWhy === 'hit';
  (g.pickers || []).forEach(i => {
    const p = g.players[i];
    if (!p.on || p.hp <= 0) return;
    const id = g.picks[i] || g.offers[i][Math.floor(Math.random() * g.offers[i].length)];
    if (!id) return;
    g.picks[i] = id; applyAug(p, id, g, g.glx && g.glx[i] ? g.glx[i][g.offers[i].indexOf(id)] : null);
    { const a = FAUG.byId[id]; if (g.mode === 'custom' && p.cxb && a && a.mods && a.mods.cxEdit) (p.cxPend = p.cxPend || []).push(id); }   // 🎛️ 재배치 · 전문화: 증강 선택이 끝나면 TANK LAB 화면이 떠요 (스냅샷의 cxp 를 보고 열어요)
    if (mid) p.augTaken++;
  });
  g.phase = 'play'; endBusy(g);
  if (mid && (!g.players[g.turn].on || g.players[g.turn].hp <= 0)) advance(r, g.turn);   // 고르는 동안 차례인 사람이 나갔다면 넘겨요
  g.fuel = g.frozen || liftOf(g, g.players[g.turn]) > 0 ? 0 : g.augWhy === 'crate' && g.crateFuel != null ? g.crateFuel : fuelOf(g, g.turn);   // 보급 증강은 이동하던 연료를 그대로 이어요 · 증강을 고르고 나서도 얼어붙은 · 떠 있는 탱크는 여전히 이동할 수 없어요
  toRoom(r, { type: 'augdone', picks: g.picks, lvs: Object.fromEntries(Object.entries(g.picks).map(([i, id]) => [i, FAUG.levelOf(g.players[i].aug, id)])) });
  toRoom(r, snapshot(r));
  if (mid && startMid(r, g)) return;   // 아직 못 받은 선택권이 남았으면 이어서 한 번 더
  if (g.crateOwed && g.crateOwed.length) { const k = g.crateOwed.shift(); if (g.players[k] && g.players[k].on && g.players[k].hp > 0) { g.crateFuel = g.fuel; startAugment(r, g, [k], 'crate'); return; } }   // 미뤄 둔 보급 증강
  if (startSwap(r, g, 'turn')) return;   // 드래프트: 증강을 고르는 동안 불길로 탱크가 파괴됐다면 이어서 탱크 선택
  toRoom(r, turnMsg(g)); BOT.turn(r, g);
}

const ZERO_BAN = FAUG.POOL.filter(a => ZERO_NO.some(k => (a.mods || {})[k] !== undefined)).map(a => a.id);
const BOMB_BAN = FAUG.POOL.filter(a => ['hp', 'heal', 'taken', 'drain', 'dmg', 'kindDmg'].some(k => (a.mods || {})[k] !== undefined)).map(a => a.id);   // 폭탄 돌리기: 피해가 없어서 의미 없는 증강은 빼요
const advCap = g => (g && g.advMode ? ADV_LV_MAX : FAUG.LV_MAX);   // 🗺️ 어드벤처: 증강 Lv.5 까지
const ADV_LV_MAX = 5;
const offerFor = (g, p) => FAUG.offer(g.mode === 'glitch' ? '-' : p.tank, p.aug, 3, g.mode === 'laser' ? ['reflect', 'prism'] : g.mode === 'zero' ? ZERO_BAN : g.mode === 'bomb' ? BOMB_BAN : [], !!g.wv && !p.fragile, g.mode === 'disaster', advCap(g), g.mode === 'custom');   // 🌊 웨이브 서바이벌의 사람은 웨이브 전용 증강도 나와요 · 레이저 모드는 반사 횟수가 10회로 고정이라 반사 증강은 나오지 않아요 (이미 가진 증강은 강화 후보로 나와요)
const tp_isIcpt = (g, i) => g.players[i] && g.players[i].tank === 'intercept' && g.players[i].hp > 0;
function advance(r, from) {   // 다음 차례로 넘겨요
  const g = r.game;
  g.players.forEach(q => { q.dblLive = false; });   // 피해 2배는 쏜 차례가 끝나면 끝이에요
  if (g.wx && --g.wx.left <= 0) g.wx = null;   // 🌦️ 날씨가 몇 차례 뒤 걷혀요
  g.turnSeq = (g.turnSeq | 0) + 1; g.turn = nextTurn(g, from); g.players.forEach(q => { q.hzCur = null; }); { const q = g.players[g.turn]; q.hzCur = q.hz || null; q.hz = null; } g.wind = g.nextWind != null ? g.nextWind : rndWind(); g.nextWind = null; wxWind(g); g.fuel = fuelOf(g, g.turn);   // 돌풍탄을 맞은 다음 차례는 정해진 바람
  g.frozen = false; const tp = g.players[g.turn]; g.apGiven = false;   // ⚡ 행동력은 이 차례의 첫 알림(turnMsg) 때 채워요
  if (tp_isIcpt(g, g.turn)) { const q = g.players[g.turn]; q.icN = (q.icN || 1) + 1; if ((q.icN - 1) % ICPT_EVERY === 0 || !q.turret) q.turret = { x: q.x, y: tankY(g, q) }; q.ticket = q.turret ? 1 : 0; }   // 요격탄: 자기 차례 ICPT_EVERY 번마다 지금 있는 자리에 새 요격 터렛 설치 (이전 터렛은 사라져요)
  if (tp.frz > 0) { tp.frz--; g.frozen = true; g.fuel = 0; }   // 얼어붙은 탱크: 이번 차례는 이동 불가 (연료 0)
  g.ice = (g.ice || []).map(q => ({ ...q, left: q.left - 1 })).filter(q => q.left > 0);   // 얼음 바닥은 몇 차례 뒤에 녹아요
  g.dark = (g.dark || []).map(q => ({ ...q, left: q.left - 1 })).filter(q => q.left > 0);   // 어둠 영역도 몇 차례 뒤에 걷혀요
  g.pools = (g.pools || []).map(q => ({ ...q, left: q.left - 1 })).filter(q => q.left > 0);   // 🌊 해일이 남긴 웅덩이도 몇 차례 뒤에 말라요
  g.water = (g.water || []).map(q => ({ ...q, left: q.left - 1 })).filter(q => q.left > 0);   // 물 범위도 몇 차례 뒤에 마르고 사라져요
  g.healFx = [];   // ⏳ 장기전: 나노 수리(내 차례 시작) · 불굴(위기 때 한 번)
  if (tp.hp > 0 && tp.mods.guard) { tp.gsh = tp.mods.guard; g.healFx.push({ i: g.turn, d: tp.mods.guard, hp: tp.hp, why: '🔰 보호막' }); }   // 🔰 에너지 보호막: 내 차례마다 새로 (쌓이지 않음)
  if (tp.hp > 0 && tp.mods.regen && tp.hp < tp.maxHp) { const d = Math.min(tp.maxHp - tp.hp, tp.mods.regen); tp.hp += d; g.healFx.push({ i: g.turn, d, hp: tp.hp, why: '🔧' }); }
  g.players.forEach((q, k) => { if (q.on && q.hp > 0 && q.mods.lastStand && !q.lsUsed && q.hp < q.maxHp * .3) { q.lsUsed = true; const d = Math.min(q.maxHp - q.hp, q.mods.lastStand); q.hp += d; g.healFx.push({ i: k, d, hp: q.hp, why: '❤️‍🔥 최후의 저항' }); } });
  g.bossFx = []; if (g.adv && tp.boss && tp.hp > 0) bossAbility(r, g, tp);   // 👑 보스 특수 능력 (보스 차례가 시작될 때)
  if (tp.bind && tp.hp > 0) { tp.bind = 0; g.fuel = Math.round(g.fuel * .35); g.bossFx.push({ i: g.turn, txt: '🐙 촉수 속박 · 이동력 -65%', c: '#5ab0ff', fx: 'bind' }); }   // 크라켄에게 붙잡힌 차례
  g.prickFx = null;   // 🌵 선인장이 박힌 탱크: 자기 차례를 시작할 때마다 가시에 찔려요 (정해진 차례 수가 지나면 떨어져요 · 가시로는 쓰러지지 않아요)
  if (tp.thorn) {
    if (tp.hp <= 0) tp.thorn = null;
    else {
      const d = g.mode === 'bomb' ? 0 : Math.min(tp.hp - 1, scaleDmg(g, tp.thorn.by, g.turn, CACTUS_TICK, 'cactus'));
      if (d > 0) tp.hp -= d;
      tp.thorn.left--;
      g.prickFx = [{ i: g.turn, k: tp.thorn.k, d: Math.max(0, d), hp: tp.hp, left: tp.thorn.left }];
      if (tp.thorn.left <= 0) tp.thorn = null;
    }
  }
  brTick(g, tp);   // 🥊 난전: 상태 효과 (화상·중독·속박 …)
  if (g.vine && g.vine.includes(g.turn)) { g.fuel = 0; g.vine = g.vine.filter(i => i !== g.turn); }   // 🌿 덩굴에 묶인 차례
  g.poisFx = null;   // ☠️ 독극물: 내 차례가 시작될 때 독 구름 안에 있으면 중독 피해 (쓰러지지는 않아요) · 구름은 몇 차례 뒤 흩어져요
  if (g.poison && g.poison.length) {
    if (tp.on && tp.hp > 0 && inPoison(g, tp)) { const d = Math.min(tp.hp - 1, natScale(tp, POISON_DMG, 'poison')); if (d > 0) { tp.hp -= d; g.poisFx = [{ i: g.turn, d, hp: tp.hp }]; } }
    g.poison = g.poison.map(z => ({ ...z, left: z.left - 1 })).filter(z => z.left > 0);
  }
  if (g.adv && g.mode !== 'cosmic' && g.cos) { if (g.cos.bh && --g.cos.bh.left <= 0) g.cos.bh = null; if (!g.cos.bh && !g.cos.sat && !g.cos.comet) g.cos = null; }   // 🕳️ 어드벤처 블랙홀도 몇 차례 뒤 사라져요
  if (g.portals && g.portals.length) g.portals = g.portals.map(z => ({ ...z, left: z.left - 1 })).filter(z => z.left > 0);   // 🌀 포탈은 몇 차례 뒤 닫혀요
  g.fallFx = null;   // 🌪️ 회오리: 몇 차례 뒤에 걷혀요 · 그때 떠 있던 탱크는 떨어져서 피해를 입어요 (쓰러지지는 않아요)
  if (g.tornado && g.tornado.length) {
    const was = g.players.map(q => liftOf(g, q) > 0), old = g.tornado, falls = [];
    const shocks = [];
    old.forEach(z => { if (!z.sh) return; g.players.forEach((q, i) => { if (!q.on || q.hp <= 1 || Math.abs(q.x - z.x) >= z.r) return; const d = Math.min(q.hp - 1, Math.round(natScale(q, z.sh, 'tornado'))); if (d > 0) { q.hp -= d; shocks.push({ i, d, hp: q.hp }); } }); });   // ⚡ 용오름: 안에 있으면 감전
    g.tornado = old.map(z => {
      const nz = { ...z, left: z.left - 1 };
      if (z.dr && nz.left > 0) { let nx = z.x + z.dr; if (nx < 60 || nx > W - 60) { nz.dr = -z.dr; nx = z.x + nz.dr; } nz.x = Math.max(20, Math.min(W - 21, Math.round(nx))); nz.y = g.terrain[nz.x]; }   // 🌸 꽃보라: 차례마다 옆으로 흘러가요
      return nz;
    }).filter(z => z.left > 0);
    g.players.forEach((q, i) => {
      if (!was[i] || liftOf(g, q) > 0 || q.hp <= 1) return;
      const z = old.find(z => Math.abs(q.x - z.x) < z.r), d = z && z.nf ? 0 : Math.min(q.hp - 1, z && z.by < 0 ? natScale(q, EL_FALL_DMG, 'tornado') : scaleDmg(g, z ? z.by : i, i, EL_FALL_DMG, 'ewind'));
      if (d > 0) { q.hp -= d; falls.push({ i, d, hp: q.hp }); }
    });
    shocks.forEach(f => falls.push(f));
    if (falls.length) g.fallFx = falls;
  }
  if (liftOf(g, tp) > 0) g.fuel = 0;   // 공중에 떠 있는 탱크는 이동할 수 없어요 (쏘는 건 돼요)
  tickSupply(g);   // 보급 상자: 몇 바퀴마다 새로 떨어지고, 안 먹으면 사라져요
  tickRings(g);   // 차례가 넘어갈 때마다 링이 사라지고 새로 나타나요
}

function fireCarpet(r, shooter, angle, power) {
  const g = r.game, f = flight(g, shooter, angle, power, 'carpet', true);   // 신호탄은 탱크에 맞지 않고 땅에만 닿아요
  const path = f.path.slice(), missiles = [];
  let landIdx = -1;
  if (f.impact) {
    landIdx = path.length - 1;
    // 던진 물건처럼 날아오던 방향으로 통통 튀며 조금 굴러가요 (가파른 오르막이면 멈춰요)
    const dir = f.vx >= 0 ? 1 : -1, want = Math.min(200, Math.abs(f.vx) * .1), N = Math.max(6, Math.round(want / 5));
    let px = f.impact[0];
    for (let k = 1; k <= N; k++) {
      const u = k / N, nx = Math.round(f.impact[0] + dir * want * (1 - (1 - u) * (1 - u)));
      if (nx < 20 || nx > W - 20 || g.terrain[nx] < g.terrain[Math.round(px)] - 14) break;
      px = nx;
      path.push([nx, g.terrain[nx] - 6 - 16 * Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u)]);
    }
    const rest = path[path.length - 1];
    const nm = 3 + g.players[shooter].mods.missiles;   // 증강(신호탄): 미사일 수
    for (const k of Array.from({ length: nm }, (_, j) => j - (nm - 1) / 2)) {   // 신호탄 위치와 양옆, 위에서 수직으로 떨어져요
      const x = Math.max(2, Math.min(W - 3, Math.round(rest[0] + k * CARPET_SPREAD * g.players[shooter].mods.spread))), y0 = Math.max(-300, g.terrain[x] - 1100);
      let y1 = g.terrain[x], hit = false;
      for (let y = y0; y < g.terrain[x]; y += 5) {
        if (g.players.some((q, i) => q.hp > 0 && !isAlly(g, shooter, i) && Math.hypot(x - q.x, y - tankY(g, q)) < HIT_R)) { y1 = y; hit = true; break; }
      }
      const off = Math.round(Math.abs(k)), cmul = nm > 3 ? [1, .75, .5][off] || .5 : 1;   // 증강으로 5발이면 중앙 100% / 양옆 75%(15) / 맨끝 50%(10)
      explode(g, shooter, [x, y1], 'carpet', 0, cmul);   // 앞 미사일이 판 땅과 입은 피해가 다음 미사일에 바로 반영돼요
      missiles.push({ x, y0, y1, hit });
    }
  }
  const total = path.length + (missiles.length ? CARPET_GLOW + CARPET_GAP * (missiles.length - 1) + CARPET_FALL : 20);
  if (!checkEnd(r, SHOT_MS(total))) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), SHOT_MS(total) + 2000); }
  return { type: 'shot', by: shooter, angle, kind: 'carpet', dud: false, shells: [],
    carpet: { path, landIdx, missiles, glow: CARPET_GLOW, gap: CARPET_GAP, fall: CARPET_FALL, total }, state: snapshot(r) };
}

// 레일건 발사: 포물선 없이 직선. 벽(지형)을 관통하고, 빔 위의 모든 적에게 피해를 줘요. 충전 단계가 클수록 사거리·굵기·피해가 커지고, 쏘면 충전은 0으로 돌아가요.
const RAIL_STEP = 80;   // 화면 연출용 경로 점 간격(px)
function fireRail(r, shooter, angle) {
  const g = r.game, p = g.players[shooter], lv = Math.max(0, Math.min(RAIL_MAX, p.charge || 0)), L = RAIL_LV[lv], wid = L.wid * p.mods.beam;   // 증강: 자기 집속(빔 굵기)
  const a = angle * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), x0 = p.x, y0 = g.terrain[p.x] - 20 * TS - liftOf(g, p);
  let len = L.len;   // 맵 경계(좌·우·위)에서 끝나요
  if (dx > 1e-6) len = Math.min(len, (W - 1 - x0) / dx); else if (dx < -1e-6) len = Math.min(len, -x0 / dx);
  if (dy < -1e-6) len = Math.min(len, -y0 / dy); else if (dy > 1e-6) len = Math.min(len, (H - 1 - y0) / dy);   // 아래로 쏘면 맵 바닥에서 끝나요
  len = Math.max(20, len);
  const n = Math.max(2, Math.ceil(len / RAIL_STEP) + 1), step = len / (n - 1);
  const path = Array.from({ length: n }, (_, k) => [x0 + dx * step * k, y0 + dy * step * k]);
  const hits = [];
  g.players.forEach((q, i) => {
    if (i === shooter || q.hp <= 0 || isAlly(g, shooter, i)) return;
    const qy = tankY(g, q), t = Math.max(0, Math.min(len, (q.x - x0) * dx + (qy - y0) * dy));
    if (Math.hypot(x0 + dx * t - q.x, y0 + dy * t - qy) >= wid) return;   // 빔 반폭 안에 들어온 탱크만
    const hp0 = q.hp;
    q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, i, L.dmg, 'rail'));
    hits.push({ i, idx: t / step, x: q.x, y: Math.round(qy), d: hp0 - q.hp });
  });
  p.charge = p.mods.charge0;   // 쏘면 충전 초기화 (예열 코일이면 1단계에서 시작)
  const ms = n * 1000 / 60 / FMAP.SHOT_SPEED + 800 + 2000;
  if (!checkEnd(r, ms - 2000)) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), ms); }
  return { type: 'shot', by: shooter, angle, kind: 'rail', dud: false, shells: [{ path, impact: null }], rail: { lv, wid: Math.round(wid), hits }, state: snapshot(r) };
}

// ----- 플라즈마: 조준 방향으로 15° 부채꼴(좌우 7.5°) 광역 플라즈마를 뿜어요. 사거리가 길지만 멀리서 맞을수록 피해가 줄어요 (가까이 100% → 맵 맨 끝 피해 4) -----
// 포탄이 아니라 즉시 판정이라 파워는 무관하고, 지형이 가로막은 탱크(시선이 막힘)는 맞지 않아요. 땅은 안 파여요.
const PLASMA_HALF = 7.5 * Math.PI / 180, PLASMA_RANGE = Math.ceil(Math.hypot(W, H)), PLASMA_END_DMG = 4, PLASMA_MIN = PLASMA_END_DMG / SHELL.plasma.dmg, PLASMA_STEP = 80;   // 부채꼴 반각 / 사거리(px, 맵 끝까지 = 맵 대각선) / 맵 맨 끝(가로 길이 W)에서의 피해 4 → 비율 / 화면 연출용 경로 점 간격
const plasmaDmg = (base, dist, fall = 1) => Math.max(1, Math.round(base * (1 - (1 - PLASMA_MIN) * fall * Math.max(0, Math.min(1, dist / W)))));   // fall: 거리 감쇠 배수 (증강 · 1 = 기본)
const PLASMA_RAYS = 32;   // 부채꼴을 가르는 광선 수 (광선마다 지형에 막히는 거리를 따로 재요) — 클라이언트 plasmaProf 와 같아야 해요
function plasmaRay(g, x0, y0, ang, thru) {   // 광선 하나가 지형·맵 경계에 막히는 거리
  const dx = Math.cos(ang), dy = -Math.sin(ang), ty = x => g.terrain[Math.max(0, Math.min(W - 1, Math.floor(x)))];
  let reach = PLASMA_RANGE;   // 맵 경계(좌·우·위)에서 끝나요
  if (dx > 1e-6) reach = Math.min(reach, (W - 1 - x0) / dx); else if (dx < -1e-6) reach = Math.min(reach, -x0 / dx);
  if (dy < -1e-6) reach = Math.min(reach, -y0 / dy); else if (dy > 1e-6) reach = Math.min(reach, (H - 1 - y0) / dy);
  reach = Math.max(20, reach);
  if (thru) return reach;   // 증강(초신성): 지형을 관통해서 맵 경계까지 가요
  for (let t = 40; t < reach; t += 16) if (y0 + dy * t >= ty(x0 + dx * t)) return t;   // 지형(벽)에 닿으면 그 광선은 거기서 멈춰요
  return reach;
}
function plasmaCone(g, shooter, angle) {   // 쏘지 않고 판정만 계산 (봇 조준도 같이 써요)
  const p = g.players[shooter], a = angle * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), x0 = p.x, y0 = g.terrain[p.x] - 20 * TS - liftOf(g, p), half = PLASMA_HALF * p.mods.arc, tn = Math.tan(half), base = SHELL.plasma.dmg;   // half: 증강(부채꼴 각도)을 반영한 반각
  const ty = x => g.terrain[Math.max(0, Math.min(W - 1, Math.floor(x)))];
  const thru = !!p.mods.thru, reach = plasmaRay(g, x0, y0, a, thru);   // 가운데 줄기가 맵 경계·최대 사거리까지 가는 거리 (지형은 상관없이 — 벽에 막힌 광선만 따로 잘려요)
  let full = PLASMA_RANGE;   // 지형을 무시하고 맵 경계까지 가는 거리 (연출용 경로 길이)
  if (dx > 1e-6) full = Math.min(full, (W - 1 - x0) / dx); else if (dx < -1e-6) full = Math.min(full, -x0 / dx);
  if (dy < -1e-6) full = Math.min(full, -y0 / dy); else if (dy > 1e-6) full = Math.min(full, (H - 1 - y0) / dy);
  full = Math.max(60, full);
  // 광선별 지형 그림자: k=0 은 부채꼴의 한쪽 끝(화면에서 왼쪽 옆), k=RAYS 는 반대쪽 끝
  const prof = Array.from({ length: PLASMA_RAYS + 1 }, (_, k) => Math.round(plasmaRay(g, x0, y0, a + half - 2 * half * k / PLASMA_RAYS, thru)));
  const hits = [];
  g.players.forEach((q, i) => {
    if (i === shooter || q.hp <= 0 || isAlly(g, shooter, i)) return;
    const qy = tankY(g, q), vx = q.x - x0, vy = qy - y0, along = vx * dx + vy * dy, dist = Math.hypot(vx, vy), perp = Math.abs(vx * dy - vy * dx);
    if (dist > PLASMA_RANGE + HIT_R || along > full + HIT_R || (along < 0 && dist > HIT_R)) return;
    if (dist > HIT_R && perp > Math.max(0, along) * tn + HIT_R) return;   // 부채꼴 밖 (탱크 반지름만큼 여유)
    if (!thru) for (let t = 40; t < dist - HIT_R; t += 16) if (y0 + vy / dist * t >= ty(x0 + vx / dist * t)) return;   // 지형 그림자 안: 벽에 가려진 적은 맞지 않아요
    hits.push({ i, dist, dmg: plasmaDmg(base, dist, p.mods.fall), along });
  });
  return { x0, y0, dx, dy, reach, len: full, prof, hits, half };
}
function firePlasma(r, shooter, angle) {
  const g = r.game, c = plasmaCone(g, shooter, angle), len = c.len;
  const n = Math.max(2, Math.ceil(len / PLASMA_STEP) + 1), step = len / (n - 1);
  const path = Array.from({ length: n }, (_, k) => [c.x0 + c.dx * step * k, c.y0 + c.dy * step * k]);
  const hits = c.hits.map(h => {
    const q = g.players[h.i], hp0 = q.hp;
    q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, h.i, h.dmg, 'plasma'));
    return { i: h.i, idx: Math.max(0, Math.min(n - 1, h.along / step)), x: q.x, y: Math.round(tankY(g, q)), d: hp0 - q.hp };
  });
  const ms = n * 1000 / 60 / FMAP.SHOT_SPEED + 900 + 2000;
  if (!checkEnd(r, ms - 2000)) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), ms); }
  return { type: 'shot', by: shooter, angle, kind: 'plasma', dud: false, shells: [{ path, impact: null }], plasma: { half: c.half, len: Math.round(len), range: PLASMA_RANGE, min: 1 - (1 - PLASMA_MIN) * g.players[shooter].mods.fall, prof: c.prof, hits }, state: snapshot(r) };
}

// ----- 에코: 조준 방향으로 30° 부채꼴(좌우 15°) 음파를 쏴요. 플라즈마처럼 범위 안의 적을 모두 맞히지만 사거리가 짧고, 멀수록 약해져요 (가장 가까이 28 → 사거리 끝 6) -----
// 음파라서 벽(지형)을 그대로 통과해요: 지형 그림자가 없고, 벽 너머의 적도 맞아요. 파워는 무관, 땅은 안 파여요.
const ECHO_HALF = 15 * Math.PI / 180, ECHO_RANGE = 2520, ECHO_END_DMG = 6, ECHO_MIN = ECHO_END_DMG / SHELL.echo.dmg, ECHO_STEP = 80;   // 부채꼴 반각(총 30°) / 사거리(px · 플라즈마는 맵 끝까지) / 사거리 끝 피해 / 연출용 경로 점 간격
const echoDmg = (base, dist, fall = 1) => Math.max(1, Math.round(base * (1 - (1 - ECHO_MIN) * fall * Math.max(0, Math.min(1, dist / ECHO_RANGE)))));   // fall: 거리 감쇠 배수 (증강 · 1 = 기본)
function echoCone(g, shooter, angle) {   // 쏘지 않고 판정만 계산 (봇 조준도 같이 써요) · 지형은 보지 않아요 = 벽 통과
  const p = g.players[shooter], a = angle * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), x0 = p.x, y0 = g.terrain[p.x] - 20 * TS - liftOf(g, p), half = ECHO_HALF * p.mods.arc, tn = Math.tan(half), base = SHELL.echo.dmg;
  let full = ECHO_RANGE;   // 맵 경계에서 끝나요 (연출용 경로 길이)
  if (dx > 1e-6) full = Math.min(full, (W - 1 - x0) / dx); else if (dx < -1e-6) full = Math.min(full, -x0 / dx);
  if (dy < -1e-6) full = Math.min(full, -y0 / dy); else if (dy > 1e-6) full = Math.min(full, (H - 1 - y0) / dy);
  full = Math.max(60, full);
  const hits = [];
  g.players.forEach((q, i) => {
    if (i === shooter || q.hp <= 0 || isAlly(g, shooter, i)) return;
    const qy = tankY(g, q), vx = q.x - x0, vy = qy - y0, along = vx * dx + vy * dy, dist = Math.hypot(vx, vy), perp = Math.abs(vx * dy - vy * dx);
    if (dist > ECHO_RANGE + HIT_R || along > full + HIT_R || (along < 0 && dist > HIT_R)) return;
    if (dist > HIT_R && perp > Math.max(0, along) * tn + HIT_R) return;   // 부채꼴 밖 (탱크 반지름만큼 여유)
    hits.push({ i, dist, dmg: echoDmg(base, dist, p.mods.fall), along });   // 벽은 상관없이 맞아요
  });
  return { x0, y0, dx, dy, len: full, hits, half };
}
function fireEcho(r, shooter, angle) {
  const g = r.game, c = echoCone(g, shooter, angle), len = c.len;
  const n = Math.max(2, Math.ceil(len / ECHO_STEP) + 1), step = len / (n - 1);
  const path = Array.from({ length: n }, (_, k) => [c.x0 + c.dx * step * k, c.y0 + c.dy * step * k]);
  const hits = c.hits.map(h => {
    const q = g.players[h.i], hp0 = q.hp;
    q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, h.i, h.dmg, 'echo'));
    return { i: h.i, idx: Math.max(0, Math.min(n - 1, h.along / step)), x: q.x, y: Math.round(tankY(g, q)), d: hp0 - q.hp };
  });
  const ms = n * 1000 / 60 / FMAP.SHOT_SPEED + 900 + 2000;
  if (!checkEnd(r, ms - 2000)) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), ms); }
  return { type: 'shot', by: shooter, angle, kind: 'echo', dud: false, shells: [{ path, impact: null }], echo: { half: c.half, len: Math.round(len), range: ECHO_RANGE, min: 1 - (1 - ECHO_MIN) * g.players[shooter].mods.fall, hits }, state: snapshot(r) };
}

// 중력탄: 떨어진 자리(cx, cy)에 블랙홀 → 반경 안의 탱크는 중심으로 끌려오고(서로 간격을 두고 늘어서요), 붕괴 폭발 피해를 받아요. 팀전에서 아군은 끌려오기만 하고 피해는 없어요.
function gravityWell(g, shooter, impact, dmul = 1) {   // dmul: ⚠ 융합 다탄두의 두 번째부터 블랙홀 피해 배율
  const mods = g.players[shooter].mods, R = GRAV_R * mods.rad;
  const cx = Math.max(40, Math.min(W - 40, Math.round(impact[0]))), cy = impact[1];
  const pulled = g.players.map((_, i) => i)
    .filter(i => { const q = g.players[i]; return q.hp > 0 && !(g._noCharge && i === shooter) && Math.hypot(q.x - cx, tankY(g, q) - cy) <= R; })
    .sort((a, b) => g.players[a].x - g.players[b].x), moves = [];
  pulled.forEach((i, j) => {
    const q = g.players[i], x0 = q.x, x1 = Math.max(40, Math.min(W - 40, Math.round(cx + (j - (pulled.length - 1) / 2) * GRAV_GAP)));
    q.x = x1; moves.push({ i, x0, x1 });
  });
  crater(g, cx, cy, GRAV_CRATER * mods.rad);
  pulled.forEach(i => { if (!isAlly(g, shooter, i)) g.players[i].hp = Math.max(0, g.players[i].hp - scaleDmg(g, shooter, i, Math.round(GRAV_DMG * dmul), 'gravity')); });
  return { cx, cy: Math.round(cy), r: Math.round(R), moves, frames: GRAV_FRAMES };
}

// 일렉트로 · 그라인더 장판의 3초 이동과 피해를 미리 계산해요. 증강(fireMs)으로 지속 시간이 늘어나요.
// 일렉트로: 착탄 지점 좁은 범위의 적을 감전시키고, 감전된 탱크마다 가장 가까운 다른 탱크(쏜 사람 제외 · 아군 제외 · 이미 감전된 탱크 제외)로 전기를 흘려요
function electroBurst(g, shooter, impact) {
  const m = g.players[shooter].mods, R = ELEC_R * m.area, ix = impact[0], iy = impact[1], hits = [], shocked = [], taken = new Set();
  const duel = g.players.filter(q => q.hp > 0).length === 2;   // 1대1: 쏘기 전에 살아 있는 탱크가 나 + 적 1명뿐 (슬롯은 항상 최대 인원만큼 있어서 hp 로 세요)
  g.players.forEach((q, i) => {
    if (i === shooter || q.hp <= 0 || isAlly(g, shooter, i)) return;
    const qy = tankY(g, q), d = Math.max(0, Math.hypot(q.x - ix, qy - iy) - HIT_R * (q.mods.size - 1));   // 거대화: 몸이 큰 만큼 가깝게 쳐요
    if (d > R) return;
    const hp0 = q.hp; q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, i, ELEC_DMG, 'electro'));
    shocked.push(i); taken.add(i);
    hits.push({ i, t: 0, x: q.x, y: Math.round(qy), d: hp0 - q.hp, from: null });
  });
  shocked.forEach(i => {
    const a = g.players[i], ay = tankY(g, a);
    const cands = g.players.map((q, k) => ({ k, q, dist: Math.hypot(q.x - a.x, tankY(g, q) - ay) }))
      .filter(c => c.k !== shooter && c.k !== i && c.q.hp > 0 && !isAlly(g, shooter, c.k) && !taken.has(c.k) && c.dist <= ELEC_CHAIN_R)
      .sort((p, q) => p.dist - q.dist);
    const c = cands[0];
    if (!c) {   // 1대1: 전기가 흘러갈 다른 탱크가 없어요 → 대신 하늘에서 번개가 감전된 탱크 위로 내리쳐요
      if (duel && a.hp > 0) {
        const hp0 = a.hp; a.hp = Math.max(0, a.hp - scaleDmg(g, shooter, i, ELEC_BOLT_DMG, 'electro'));
        hits.push({ i, t: ELEC_BOLT_DELAY, x: a.x, y: Math.round(ay), d: hp0 - a.hp, from: null, bolt: true });
      }
      return;
    }
    taken.add(c.k);
    const qy = tankY(g, c.q), hp0 = c.q.hp; c.q.hp = Math.max(0, c.q.hp - scaleDmg(g, shooter, c.k, ELEC_CHAIN_DMG, 'electro'));
    hits.push({ i: c.k, t: ELEC_CHAIN_DELAY, x: c.q.x, y: Math.round(qy), d: hp0 - c.q.hp, from: i, fx: a.x, fy: Math.round(ay) });
  });
  const lastOf = {}; hits.forEach((h, j) => { lastOf[h.i] = j; }); hits.forEach((h, j) => { h.last = lastOf[h.i] === j; });
  return { kind: 'electro', dir: 1, ms: ELEC_MS, step: ZONE_STEP, R: Math.round(R), path: [[Math.round(ix), Math.round(iy)], [Math.round(ix), Math.round(iy)]], hits };
}
// 그라인더 장판의 3초 이동과 피해를 미리 계산해요. 증강(fireMs)으로 지속 시간이 늘어나요.
function zoneRun(g, shooter, impact, vx, kind) {
  if (kind === 'electro') return electroBurst(g, shooter, impact);
  const ms = Math.round(GRIND_MS * g.players[shooter].mods.fireMs), n = Math.max(1, Math.floor(ms / ZONE_STEP));
  const dir = vx >= 0 ? 1 : -1, sp = GRIND_SPEED * ZONE_STEP / 1000;
  const ty = x => g.terrain[Math.max(0, Math.min(W - 1, Math.round(x)))];
  let x = Math.max(20, Math.min(W - 20, impact[0])), wy = ty(x) - 2;   // wy: 톱날의 현재 높이 (벽을 만나면 속도만큼씩 타고 올라가요)
  const path = [], hits = [], next = g.players.map(() => 0), cnt = g.players.map(() => 0);
  for (let k = 0; k <= n; k++) {
    const t = k * ZONE_STEP;
    const y = wy;   // 톱날은 중심이 땅 높이에 오도록 반쯤 박혀서 굴러가요
    path.push([Math.round(x), Math.round(y)]);
    g.players.forEach((q, i) => {
      if (q.hp <= 0 || isAlly(g, shooter, i) || t < next[i]) return;
      const qy = tankY(g, q);
      if (!(Math.hypot(x - q.x, y - qy) < GRIND_HIT)) return;
      const hp0 = q.hp;
      q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, i, GRIND_DMG, kind));
      cnt[i]++; next[i] = cnt[i] >= GRIND_HITS ? Infinity : t + GRIND_TICK;   // 톱날은 GRIND_TICK 간격으로 닿아 있는 동안 최대 GRIND_HITS 번 지져요
      hits.push({ i, t, x: q.x, y: Math.round(qy), d: hp0 - q.hp });
    });
    if (k < n) {
      {   // 톱니바퀴: 1px 씩 땅을 따라 굴러가요. 가파른 벽을 만나면 이동 속도(sp)만큼씩 벽을 타고 올라간 뒤 계속 가요 (벽 높이 제한 없음)
        let B = sp;
        while (B > 0) {
          const nx = x + dir;
          if (nx < 20 || nx > W - 20) break;                                     // 맵 끝에서 멈춰요
          const gy = ty(nx) - 2, rise = wy - gy;                                 // rise > 0 이면 앞이 더 높아요
          if (rise > GRIND_CLIMB) { const c = Math.min(rise, B); wy -= c; B -= c; if (wy - gy > 1e-6) break; }   // 아직 벽 아래: 이번 틱은 올라가기만 해요
          if (B <= 0) break;
          x = nx; wy = gy; B -= 1;                                               // 한 칸 전진 (내리막은 그대로 떨어져요)
        }
      }
    }
  }
  const lastOf = {}; hits.forEach((h, j) => { lastOf[h.i] = j; }); hits.forEach((h, j) => { h.last = lastOf[h.i] === j; });   // 탱크별 마지막 타격 (쓰러지는 연출용)
  return { kind, dir, ms: n * ZONE_STEP, step: ZONE_STEP, r: GRIND_R, path, hits };
}

// ===== ⚠ 시스템:오류 모드: 매 차례 무작위 탄 5개 중 2개를 골라 융합해서 그 한 발만 쏴요 =====
// 융합 규칙: 비행이 특별한 탄(레이저·범퍼·분열·파열·집속·관통·유도·스나이퍼)이 '궤도'를 맡고, 나머지 탄은 착탄할 때 '효과'를 더해요 (둘 다 평범하면 센 쪽이 궤도)
// 효과 탄의 피해는 FZ_PAY 배 (여러 발로 쪼개지는 궤도는 더 줄여요) · 불길·얼음·물·어둠·흡혈·가시·스왑 같은 특수 효과는 그대로
const FZ_POOL = ['incendiary', 'cluster', 'homing', 'heavy', 'pierce', 'laser', 'bumper', 'sniper', 'gravity', 'electro', 'grinder', 'frost', 'vampire', 'water', 'explosive', 'mortar', 'shadow', 'splitter', 'burster', 'cactus', 'swap', 'plasma', 'echo'];
// 🌐 전방향 융합: 플라즈마·에코는 효과 탄으로 섞이면 착탄 자리에서 사방으로 뻗어나가요 (사거리는 고정 · 플라즈마는 지형에 막히고 에코는 벽을 통과해요)
//   · 둘만 고르면(플라즈마+에코) 기본탄이 궤도를 맡고 두 효과가 함께 터져요 · 피해는 거리에 따라 줄어 사거리 끝에서 원래 끝 피해 비율이 돼요
const FZ_OMNI = ['plasma', 'echo'], OMNI_CFG = { plasma: { R: 520, rays: 16, thru: false }, echo: { R: 760, rays: 16, thru: true } }, OMNI_MUL = 2.2;   // 시스템:오류는 체력 300 · 효과 탄이라 피해가 깎이는 만큼 전방향 피해는 크게
// 🧬 조화 융합 (어드벤처 탱크 융합): 효과 탄은 따로 터지지 않고 한 발의 폭발에 녹아들어요
//   · 원소(불·얼음·물·어둠·가시·흡혈): 피해 없이 그 효과만 같은 폭발에 실려요 · 흡혈은 이 한 발이 준 전체 피해에서, 가시는 맞은 모든 탱크에
//   · 위력(광폭·고폭·박격포·기본·저격·유도): 따로 터지지 않고 주 폭발의 위력을 키워요
//   · 공명: 잘 어울리는 짝은 보너스 (아래 HARM_RES)
const HARM_MUL = { heavy: 1.45, explosive: 1.35, mortar: 1.3, basic: 1.25, sniper: 1.3, homing: 1.2, incendiary: 1.1, frost: 1.1, water: 1.1, shadow: 1.1, cactus: 1.1, vampire: 1.05, gravity: 1, electro: 1, grinder: 1, swap: 1.1, pierce: 1.1, cluster: 1, bumper: 1, splitter: 1, burster: 1, laser: 1 };
const HARM_MUL_MAX = 1.7;
const HARM_ELEM = new Set(['incendiary', 'frost', 'water', 'shadow', 'cactus', 'vampire']);
const HARM_RES = [   // [두 탱크, 이름, 효과]
  [['incendiary', 'explosive'], '네이팜', { fireArea: 1.6 }], [['incendiary', 'heavy'], '용암 포탄', { fireArea: 1.4, mul: 1.1 }],
  [['frost', 'water'], '절대 영도', { frz: 2 }], [['electro', 'water'], '감전 해일', { zone: 1.5 }],
  [['gravity', 'heavy'], '붕괴', { mul: 1.2 }], [['gravity', 'explosive'], '특이점 폭발', { mul: 1.2 }], [['gravity', 'cluster'], '중력 산탄', { mul: 1.15 }],
  [['vampire', 'cactus'], '가시 흡혈', { drain: .2 }], [['vampire', 'heavy'], '피의 망치', { drain: .15 }], [['shadow', 'sniper'], '암살', { mul: 1.25 }],
  [['homing', 'cluster'], '군집 미사일', { mul: 1.1 }], [['incendiary', 'cluster'], '화염 산탄', { fireArea: 1.2 }], [['frost', 'heavy'], '빙하 해머', { frz: 2 }],
  [['grinder', 'bumper'], '톱날 폭풍', { zone: 1.4 }], [['laser', 'pierce'], '관통 광선', { mul: 1.2 }], [['electro', 'laser'], '전자기 광선', { zone: 1.3 }],
];
const harmRes = ks => HARM_RES.filter(([pr]) => pr.every(k => ks.includes(k)));
const FUSE_OK = new Set([...FZ_POOL.filter(k => !FZ_OMNI.includes(k)), 'basic']);   // 🧬 보스 특성 융합이 포탄에 적용되는 탱크
const FZ_FLY = ['laser', 'bumper', 'splitter', 'burster', 'cluster', 'pierce', 'homing', 'sniper'];   // 앞일수록 궤도를 맡아요
const FZ_PATH = ['pierce', 'homing', 'sniper'];   // 집속탄과 합치면 이 궤도로 여러 발이 나가요
const FZ_GRAV2 = .5, FZ_ZONE2 = .5;   // 여러 발 융합의 두 번째 블랙홀부터는 피해 절반
const FZ_OVER_EVERY = 4, FZ_OVER_PAY = .8;   // ⚡ 오버클럭: 내 4번째 차례마다 3장 융합 · 효과가 둘이면 각각 0.8배
const FZ_N = 5, FZ_PAY = .6, FZ_PAY_MAX = 4, FZ_HOME = 1.8, FZ_HOME_DMG = 2;   // 융합 유도: 회전 1.8배 · 유도탄 피해 2배
const GL_HP = 300;   // ⚠ 시스템:오류: 모두 체력 300 · 증강 수치는 FAUG.GL_AMP 배
const fzDmg = k => (SHELL[k === 'bumper' ? 'bumper0' : k] || SHELL.basic).dmg;
function fmSteer(g, x, y, vx, vy, dt, t) {   // ⚠ 융합 유도: 범퍼·분열·파열 궤도도 적 쪽으로 휘어요
  const fm = g._fm; if (!fm || !fm.tgt || t < 30 || fm.tgt.hp <= 0) return null;
  const q = fm.tgt, want = Math.atan2(tankY(g, q) - y, q.x - x), cur = Math.atan2(vy, vx), sp = Math.hypot(vx, vy);
  let d = want - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const ht = HOMING_TURN * FZ_HOME * .8, na = cur + Math.max(-ht * dt, Math.min(ht * dt, d));
  return [sp * Math.cos(na), sp * Math.sin(na)];
}
const LOCK_MIN_SP = 300, LOCK_MAX_SP = 480, LOCK_CLEAR = 46, LOCK_WIN = 34, LOCK_AHEAD = .2;   // 🔒 절대 추적: 속도 범위(쏜 힘 기준 · K 배) · 지형 위 여유 높이 · 앞뒤로 살피는 폭
// 🔒 절대 추적 경로: 먼저 위로 솟아올라 벽에서 떨어진 뒤, 지형 윤곽 위를 여유 있게 날아가다가 적 앞에서 내리꽂혀요 (땅 · 벽을 스치지 않게)
function lockPath(g, x0, y0, x3, y3) {
  const dir = Math.sign(x3 - x0) || 1, D = Math.abs(x3 - x0), ST = 6;
  const low = (xx, half) => { let m = Infinity; for (let q = Math.max(0, (xx - half) | 0); q <= Math.min(W - 1, (xx + half) | 0); q += 2) m = Math.min(m, g.terrain[q]); return m; };   // 주변에서 가장 높은 땅
  const clear = pts => {   // 길 전체를 촘촘히 검사 (포구·적 바로 옆은 제외)
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 4));
      for (let j = 0; j <= m; j++) {
        const px = ax + (bx - ax) * j / m, py = ay + (by - ay) * j / m;
        if (Math.abs(px - x0) < 4 * K && py <= y0 + 1) continue;   // 포구에서 곧게 솟는 구간
        if (Math.abs(px - x0) < 24 * K && Math.hypot(px - x0, py - y0) < 24 * K) continue;
        if (Math.abs(px - x3) < 16 * K) continue;
        if (py > low(px, 8 * K) - 8 * K) return false;
      }
    }
    return true;
  };
  const dive = (pts, lastY) => { const hy = Math.min(lastY, y3 - 46 * K); pts.push([x3 - dir * 14 * K, hy], [x3 - dir * 3 * K, hy + 10 * K], [x3, y3]); return pts; };
  if (D < 40 * K) { const top = Math.min(y0, y3, low((x0 + x3) / 2, D / 2 + 10 * K)) - 70 * K; return lockWrap([[x0, y0], [x0, top], [x3, top], [x3, y3]]); }   // 바로 옆의 적: 위로 넘겨요
  let pts = null;
  for (let it = 0; it < 6 && !pts; it++) {
    const C = (LOCK_CLEAR + it * 24) * K, n = Math.max(8, Math.ceil(D / ST)), xs = [], ys = [];
    const ceil = xx => low(xx, LOCK_WIN * K) - C;
    for (let k = 0; k <= n; k++) { const xx = x0 + dir * D * k / n; xs.push(xx); ys.push(ceil(xx)); }
    for (let pass = 0; pass < 3; pass++) {   // 윤곽을 부드럽게 (땅 쪽으로는 내려가지 않게)
      const sm = ys.map((_, k) => { let a = 0, c = 0; for (let j = -6; j <= 6; j++) { a += ys[Math.max(0, Math.min(n, k + j))]; c++; } return a / c; });
      for (let k = 0; k <= n; k++) ys[k] = Math.min(sm[k], ceil(xs[k]));
    }
    let j = 1; while (j < n && Math.abs(xs[j] - x0) < Math.min(D * .4, 110 * K)) j++;
    const xj = xs[j], yj = ys[j], cy = Math.min(y0, ...ys.slice(0, j + 1));   // 위로 먼저 솟는 곡선
    const c = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16, v = 1 - u; c.push([v * v * x0 + 2 * v * u * x0 + u * u * xj, v * v * y0 + 2 * v * u * cy + u * u * yj]); }
    for (let k = j + 1; k <= n; k++) if (Math.abs(x3 - xs[k]) > 22 * K) c.push([xs[k], ys[k]]);
    dive(c, c[c.length - 1][1]);
    if (clear(c)) pts = c;
  }
  if (!pts) { const top = Math.min(y0, y3, low((x0 + x3) / 2, D / 2 + 10 * K)) - LOCK_CLEAR * K; pts = dive([[x0, y0], [x0, top], [x3 - dir * 22 * K, top]], top); }   // 지형이 너무 험하면: 가장 높은 곳 위로 곧게 넘어가요
  return lockWrap(pts);
}
function lockWrap(pts) {
  const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  return { pts, cum, L: cum[cum.length - 1], s: 0, j: 0 };
}   // 🔒 절대 추적: 곡선을 따라 나는 속도 · 곡선이 산 위로 지나갈 여유 높이 (K 배)
const fmFast = g => (g._fm && g._fm.fast ? EXPL_SPEED : 1), fmLight = g => (g._fm && g._fm.light ? SNIPER_G : 1);   // ⚠ 융합: 고폭 = 빠르게 멀리 · 스나이퍼 = 가볍게 곧게
function glAmp(g) { return g && g.mode === 'glitch' ? FAUG.GL_AMP : 1; }
function isBr(g) { return !!g && (g.mode === 'brawl' || g.mode === 'custom'); }   // 🥊 난전 · 🎛️ 커스텀: 궁극기 · 상태 효과 규칙을 같이 써요 (g 는 게임이어도 방이어도 돼요)
const BRAWL_HP = 300;   // 🥊 난전: 기본 체력 (궁극기 위주로 싸우는 모드라 판이 너무 빨리 끝나지 않게)
function baseHpOf(g) { return g && g.mode === 'glitch' ? GL_HP : g && isBr(g) ? BRAWL_HP : 100; }
function hpBaseOf(g, p) { return g && g.mode === 'custom' && p && p.cx ? FAUG.CX.hpVal(p.cx.df) : baseHpOf(g); }   // 🎛️ 커스텀: 내가 고른 체력이 기본 체력이에요
function fzPlan(pick, carrier = null) {   // pick: 2장 (오버클럭이면 3장) → 궤도 1개 + 효과 여러 개 // carrier: 궤도를 이 탄이 맡게 해요 (없으면 순위대로)
  const rank = k => { const f = FZ_FLY.indexOf(k); return f < 0 ? (FZ_OMNI.includes(k) ? 200 : 99) : f; };   // 플라즈마·에코는 언제나 효과 탄
  const ranked = pick.slice().sort((a, b) => (carrier && pick.includes(carrier) ? (b === carrier) - (a === carrier) : 0) || rank(a) - rank(b) || fzDmg(b) - fzDmg(a));
  let car = ranked[0], pays = ranked.slice(1);
  if (FZ_OMNI.includes(car)) { car = 'basic'; pays = ranked; }   // 부채꼴 탄끼리만 고르면 기본탄이 궤도를 맡아요
  const path = car === 'cluster' ? pays.find(k => FZ_PATH.includes(k)) || null : null;   // 집속 + 유도 → 유도탄 여러 발
  return { car, pays, pay: pays[0], path, fly: path || car };   // fly: AI 가 조준할 때 흉내 낼 탄
}
function fzFm(g, i, pl) {   // 효과 탄이 바꾸는 궤도 (유도·관통·고폭·스나이퍼) — 실제 발사와 AI 조준 시뮬레이션이 똑같이 써요
  const P = g.players[i], { car, pays } = pl, has = k => pays.includes(k), home = car === 'homing' || has('homing') ? FZ_HOME : 0;
  const foes = g.players.filter((q, k) => q.hp > 0 && k !== i && !isAlly(g, i, k)).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x));
  return { home, fast: has('explosive') && car !== 'laser', light: has('sniper') && car !== 'laser', pierce: has('pierce') && car === 'laser',
    tgt: home && ['laser', 'bumper', 'splitter', 'burster'].includes(car) ? foes[0] || null : null };
}
function fzAim(g, i) {   // AI 조준용: 지금 고른 융합탄의 궤도 변형
  const f = g.fz; if (!g || g.mode !== 'glitch' || !f || !f.pick || f.by !== i || f.used) return null;
  return fzFm(g, i, fzPlan(f.pick));
}
function fzBotPick(offer, n = 2) {   // AI: 피해가 큰 조합을 골라요 (오버클럭이면 3장)
  let best = null, bs = -1;
  const go = (st0, cur) => {
    if (cur.length === n) { const pl = fzPlan(cur), sc = fzDmg(pl.car) + pl.pays.reduce((t, k) => t + fzDmg(k) * FZ_PAY, 0) + Math.random() * 12; if (sc > bs) { bs = sc; best = cur.slice(); } return; }
    for (let k = st0; k < offer.length; k++) { cur.push(offer[k]); go(k + 1, cur); cur.pop(); }
  };
  go(0, []); return best;
}
function fzGrant(g) {   // 새 차례가 시작되면 한 번: 융합 후보 5개 (FZ_OVER_EVERY 번째 내 차례마다 ⚡ 오버클럭: 3장까지)
  if (!g || g.mode !== 'glitch' || g.phase !== 'play' || g.winner !== -1) return;
  const key = (g.turnSeq | 0) + ':' + g.turn;
  if (g.fz && g.fz.key === key) return;
  const pool = FZ_POOL.slice(), offer = [];
  while (offer.length < FZ_N && pool.length) offer.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  g.fzCnt = g.fzCnt || []; const c = g.fzCnt[g.turn] = (g.fzCnt[g.turn] || 0) + 1;
  g.fz = { key, by: g.turn, offer, pick: null, used: false, over: c % FZ_OVER_EVERY === 0, next: FZ_OVER_EVERY - c % FZ_OVER_EVERY };
  const r = g._r; if (r && isBot(r, g.turn)) fzSet(g, g.turn, fzBotPick(offer, g.fz.over ? 3 : 2));
}
function fzSet(g, i, pick) {
  const f = g.fz, p = g.players[i];
  if (!f || f.by !== i || f.used || !Array.isArray(pick) || !(pick.length === 2 || (pick.length === 3 && f.over)) || new Set(pick).size !== pick.length || !pick.every(k => f.offer.includes(k))) return false;
  f.pick = pick.slice(); const pl = fzPlan(pick); f.car = pl.car; f.pay = pl.pay; f.pays = pl.pays; p.fzFly = pl.fly;
  return true;
}
function fuseMsg(r, i, pick) {   // 사람이 두 장을 골랐어요
  const g = r.game; if (!g || g.mode !== 'glitch' || g.phase !== 'play' || g.busy || g.turn !== i || g.winner !== -1) return;
  if (fzSet(g, i, pick)) toRoom(r, { type: 'fz', fz: g.fz });
}
function fireFuse(r, shooter, angle, power) {
  const g0 = r.game; g0._glFz = true;
  try { return fireFuseRun(r, shooter, angle, power); } finally { g0._glFz = false; }
}
function fireFuseRun(r, shooter, angle, power) {
  const g = r.game, P = g.players[shooter], f = g.fz, pl = fzPlan(f.pick, f.carrier), { car, pays, pay, path } = pl, fm = fzFm(g, shooter, pl), home = fm.home, has = k => pays.includes(k);   // 유도탄이 섞이면 어떤 궤도든 적을 쫓아가요
  f.used = true; P.fzFly = null;
  const harm = !!f.harm, res = harm ? harmRes(f.pick) : [], rb = k => res.reduce((v, x) => (x[2][k] ? (k === 'drain' ? v + x[2][k] : v * x[2][k]) : v), k === 'drain' ? 0 : 1);
  const hMul = harm ? Math.min(HARM_MUL_MAX, pays.reduce((v, k) => v * (HARM_MUL[k] || 1), 1) * rb('mul')) : 1;   // 아무리 많이 섞어도 위력은 HARM_MUL_MAX 배까지   // 🧬 조화 융합: 효과 탄이 주 폭발을 키워요
  const areaK = harm ? rb('fireArea') : 1, zoneK = harm ? rb('zone') : 1, frzN = harm ? rb('frz') : 1;
  const am0 = P.mods.area; if (areaK !== 1) P.mods.area = am0 * areaK;
  const wet = brWet(g, P) || !(car === 'homing' && P.mods.homeLock) && ((inWater(g, shooter) && Math.random() < WATER_DUD) || (inPool(g, shooter) && Math.random() < NAT_POOL_DUD * (P.mods.poolDud === undefined ? 1 : P.mods.poolDud)));   // 🔒 절대 추적: 융합해도 물 속에서 불발이 없어요
  const delayOf = s => Math.round(s.path.length * 1000 / 60 / ((SLOW_ANIM[car] || 1) * FMAP.SHOT_SPEED)) + 300;
  let shells, dud = false, grav = null, zone = null; const wells = [], zones = [], omnis = [];   // 블랙홀: 여러 발이면 맞은 발마다 생겨요
  g._fm = fm;   // 효과 탄이 궤도도 바꿔요 (유도·관통·고폭·스나이퍼)
  try {
  if (wet) {
    const s = flight(g, shooter, angle, power, 'basic');
    s.path = s.path.slice(0, Math.max(3, Math.floor(s.path.length * (.35 + Math.random() * .4)))); s.impact = null; s.dudShell = true; shells = [s]; dud = true;
  } else if (car === 'laser') { const s = laserFlight(g, shooter, angle); if (!s.impact) s.impact = s.path[s.path.length - 1].slice(); shells = [s]; }   // 레이저 궤도: 못 맞혀도 마지막에 닿은 곳에서 효과가 터져요
  else if (car === 'bumper') shells = bumperFlight(g, shooter, angle, power);
  else if (car === 'splitter') shells = splitFlight(g, shooter, angle, power);
  else if (car === 'burster') shells = splitFlight(g, shooter, angle, power, BURST_CFG);
  else if (car === 'cluster' && path === 'homing') shells = clusterHomeFlight(g, shooter, angle, power, home);   // 집속+유도: 갈라진 소탄이 각자 적을 쫓아가요
  else if (car === 'cluster') shells = Array.from({ length: Math.round(CLUSTER_N * P.mods.shells) }, (_, k) => flight(g, shooter, Math.min(180, Math.max(0, angle + (Math.random() - .5) * 14)), Math.min(100, power * (.9 + Math.random() * .2)), path || 'cluster', false, home ? k % 2 : 0, home));
  else if (car === 'homing' && (P.mods.dual | 0) > 1) {   // ✌️ 듀얼 증강: 융합해도 여러 발 (발수별 피해 배율 그대로 · 두 번째 탄은 두 번째로 가까운 적)
    const n = Math.min(dualCap(g), P.mods.dual | 0), dm = FAUG.DUAL_MUL[n] || 1;
    shells = Array.from({ length: n }, (_, k) => { const s = flight(g, shooter, Math.min(180, Math.max(0, angle + ((n - 1) / 2 - k) * 6)), power, car, false, k, home); s.mul = dm; return s; });
  }
  else if (car === 'pierce' && P.mods.drills) {   // 🔩 다중 드릴 증강: 융합해도 양옆 작은 드릴 2발 (각 피해 50%)
    shells = [flight(g, shooter, angle, power, car, false, 0, home)];
    [4, -4].forEach(d => { const s = flight(g, shooter, Math.min(180, Math.max(0, angle + d)), power, car, false, 0, home); s.small = true; s.mul = .5; shells.push(s); });
  }
  else shells = [flight(g, shooter, angle, power, car, false, 0, home)];
  } finally { g._fm = null; }
  if (path) shells.forEach(s => { s.small = true; });
  if (shells.length === 1 && shells[0].fizzled) dud = true;
  const icpt = wet ? [] : intercepts(g, shooter, shells), hp0 = g.players.map(q => q.hp), frags = [];
  const hitters = shells.filter(s => s.impact).sort((a, b) => (a.small ? 1 : 0) - (b.small ? 1 : 0)).slice(0, FZ_PAY_MAX);
  const pm = FZ_PAY / Math.sqrt(Math.max(1, Math.min(shells.filter(s => s.impact).length, FZ_PAY_MAX))) * (pays.length > 1 ? FZ_OVER_PAY : 1);
  const fragOut = (s, n, kind, spread, mul) => {   // 착탄 자리에서 작은 파편이 양옆으로 튀어 터져요 (집속·범퍼·분열 효과)
    const [ix, iy] = s.impact, cl = x => Math.max(20, Math.min(W - 21, Math.round(x)));
    for (let k = 0; k < n; k++) {
      const dir = (k % 2 ? 1 : -1) * (1 + Math.floor(k / 2)) * spread / Math.ceil(n / 2), tx = cl(ix + dir + (Math.random() - .5) * 30), ty = g.terrain[tx], m = 22 + Math.round(Math.abs(dir) / 12), fp = s.path.slice();
      for (let j = 1; j <= m; j++) { const u = j / m; fp.push([ix + (tx - ix) * u, iy + (ty - iy) * u - Math.sin(u * Math.PI) * (50 + Math.abs(dir) * .25)]); }
      const fs = { path: fp, impact: [tx, ty], frag: true, small: true };
      explode(g, shooter, fs.impact, kind, delayOf(fs), mul); frags.push(fs);
    }
  };
  const addZone = (s, kind) => { const hp0 = g.players.map(q => q.hp), z = zoneRun(g, shooter, s.impact, s.vx || 0, kind); if (zoneK !== 1) g.players.forEach((q, k) => { if (q.hp < hp0[k]) q.hp = Math.max(0, hp0[k] - Math.round((hp0[k] - q.hp) * zoneK)); }); if (zones.length) g.players.forEach((q, k) => { if (q.hp < hp0[k]) q.hp = Math.max(0, hp0[k] - Math.round((hp0[k] - q.hp) * FZ_ZONE2)); }); zones.push(z); };   // 두 번째 장판부터 피해 절반
  const omniBurst = (s, kind, m) => {   // 🌐 착탄 자리에서 사방으로: 플라즈마(지형에 막혀요) · 에코(벽 통과) — 사거리는 고정이에요
    const O = OMNI_CFG[kind], ix = s.impact[0], iy = s.impact[1] - 14, base = SHELL[kind].dmg, mn = kind === 'plasma' ? PLASMA_MIN : ECHO_MIN, fall = P.mods.fall || 1;
    const thru = O.thru || (kind === 'plasma' && !!P.mods.thru);   // 초신성 증강이면 플라즈마도 벽을 뚫어요
    const lens = Array.from({ length: O.rays }, (_, k) => Math.round(thru ? O.R : Math.min(O.R, plasmaRay(g, ix, iy, k / O.rays * 2 * Math.PI, false))));
    g.players.forEach((q, k) => {
      if (k === shooter || q.hp <= 0 || isAlly(g, shooter, k)) return;
      const ty = tankY(g, q), dist = Math.hypot(q.x - ix, ty - iy); if (dist > O.R + HIT_R) return;
      if (!thru && plasmaRay(g, ix, iy, Math.atan2(-(ty - iy), q.x - ix), false) < dist - HIT_R) return;   // 지형에 막힌 방향의 탱크는 안 맞아요
      const dmg = Math.max(1, Math.round(base * m * OMNI_MUL * Math.max(mn, 1 - (1 - mn) * fall * Math.min(1, dist / O.R))));
      q.hp = Math.max(0, q.hp - scaleDmg(g, shooter, k, dmg, kind));
    });
    omnis.push({ k: kind, x: Math.round(ix), y: Math.round(iy), R: O.R, lens });
  };
  const payload = (s, pay) => {   // 효과 탄: 착탄 자리에서 그 탄의 특성이 함께 터져요
    const d = delayOf(s), m = (s.mul || 1) * pm;
    if (FZ_OMNI.includes(pay)) { omniBurst(s, pay, m); return; }   // 🌐 플라즈마·에코: 사방으로
    if (harm) {   // 🧬 조화 융합: 따로 터지지 않고 같은 폭발에 녹아들어요
      if (HARM_ELEM.has(pay)) { if (pay !== 'vampire' && pay !== 'cactus') explode(g, shooter, s.impact, pay, d, 0); return; }   // 원소: 효과만 (흡혈·가시는 한 발이 끝난 뒤 한꺼번에)
      if (['heavy', 'explosive', 'mortar', 'basic', 'sniper', 'homing'].includes(pay)) return;   // 위력: 주 폭발에 이미 실렸어요
      if (pay === 'gravity') { wells.push(gravityWell(g, shooter, s.impact, (wells.length ? FZ_GRAV2 : 1) * .5)); return; }   // 블랙홀은 끌어당기는 힘이 핵심 (피해는 절반)
      if (['cluster', 'bumper', 'splitter', 'burster'].includes(pay)) { const fk = car !== 'laser' && SHELL[car] && !['bumper', 'splitter', 'burster', 'gravity', 'electro', 'grinder'].includes(car) ? car : pay === 'bumper' ? 'bumper2' : pay === 'splitter' ? 'splitter2' : pay === 'burster' ? 'burster2' : 'cluster'; fragOut(s, pay === 'cluster' ? 5 : pay === 'bumper' ? 2 : 4, fk, pay === 'cluster' ? 260 : 200, .45); return; }   // 파편도 주 탄과 같은 탄으로
    }
    if (pay === 'pierce') drill(g, shooter, s, d, m);
    else if (pay === 'gravity') wells.push(gravityWell(g, shooter, s.impact, wells.length ? FZ_GRAV2 : 1));
    else if (pay === 'electro' || pay === 'grinder') addZone(s, pay);
    else if (pay === 'cluster') fragOut(s, 5, 'cluster', 260, 1);
    else if (pay === 'bumper') { explode(g, shooter, s.impact, 'bumper1', d, m); fragOut(s, 2, 'bumper2', 160, 1); }
    else if (pay === 'splitter') { explode(g, shooter, s.impact, 'splitter', d, m); fragOut(s, 4, 'splitter2', 220, 1); }
    else if (pay === 'laser') {   // 터진 자리에서 가장 가까운 적에게 레이저가 꽂혀요 (지형에 반사도 돼요)
      const [ix, iy] = s.impact, foes = g.players.map((q, k) => [q, k]).filter(([q, k]) => q.hp > 0 && k !== shooter && !isAlly(g, shooter, k)).sort((A2, B2) => Math.hypot(A2[0].x - ix, tankY(g, A2[0]) - iy) - Math.hypot(B2[0].x - ix, tankY(g, B2[0]) - iy));
      if (foes.length) { const q = foes[0][0], ang = Math.atan2(-(tankY(g, q) - (iy - 16)), q.x - ix) * 180 / Math.PI, L = laserFlight(g, shooter, ang, [ix, iy - 16]);
        if (L.hit != null) g.players[L.hit].hp = Math.max(0, g.players[L.hit].hp - scaleDmg(g, shooter, L.hit, Math.round((SHELL.laser.dmg + LASER_BONUS * (L.bounces | 0)) * 1.5 * (s.mul || 1)), 'laser'));
        frags.push({ path: s.path.concat(L.path.slice(1)), impact: L.impact, frag: true, small: true, lz: true, n0: s.path.length }); }
    }
    else explode(g, shooter, s.impact, pay, d, m * (pay === 'homing' ? FZ_HOME_DMG : 1));   // 소이·냉각·물·어둠·흡혈·가시·박격포·광폭·고폭·스왑·유도·스나이퍼·레이저·파열
  };
  if (!wet) shells.forEach(s => {
    if (!s.impact) return;
    const d = delayOf(s), m = (s.mul || 1) * hMul;
    if (car === 'laser') { if (s.hit != null) g.players[s.hit].hp = Math.max(0, g.players[s.hit].hp - scaleDmg(g, shooter, s.hit, SHELL.laser.dmg + LASER_BONUS * (s.bounces | 0), 'laser', hMul)); }
    else if (car === 'pierce') drill(g, shooter, s, d, m);
    else if (car === 'bumper') explode(g, shooter, s.impact, 'bumper' + (s.gen | 0), d, m);
    else if (car === 'splitter') explode(g, shooter, s.impact, s.sub ? 'splitter2' : 'splitter', d, m);
    else if (car === 'burster') explode(g, shooter, s.impact, s.sub ? 'burster2' : 'burster', d, m);
    else if (car === 'gravity') wells.push(gravityWell(g, shooter, s.impact, wells.length ? FZ_GRAV2 : 1));
    else if (car === 'electro' || car === 'grinder') addZone(s, car);
    else explode(g, shooter, s.impact, path ? (path === 'homing' ? 'homing' : 'cluster') : car, d, m * (harm ? (car === 'homing' ? 1.2 : path === 'homing' ? .5 : 1) : car === 'homing' ? FZ_HOME_DMG : path === 'homing' ? .45 : 1));   // 집속+유도는 여러 발이라 한 발씩은 약하게
    if (hitters.includes(s)) pays.forEach(k => payload(s, k));
  });
  if (harm && !wet) {   // 🧬 조화 융합 마무리: 흡혈은 이 한 발의 전체 피해에서 · 가시는 맞은 모든 탱크에 · 공명 빙결은 더 오래
    const hit = g.players.map((q, k) => (k !== shooter && q.hp < hp0[k] ? k : -1)).filter(k => k >= 0);
    if (has('vampire') && P.hp > 0) { const dealt = hit.reduce((v, k) => v + hp0[k] - g.players[k].hp, 0); if (dealt > 0) P.hp = Math.min(P.maxHp, P.hp + Math.round(dealt * (VAMP_RATE * .7 + P.mods.drain + rb('drain')))); }
    if (has('cactus')) hit.forEach(k => { const q = g.players[k]; if (q.hp > 0) q.thorn = { left: CACTUS_TURNS + P.mods.turns, by: shooter }; });
    if (frzN > 1) g.players.forEach((q, k) => { if (k !== shooter && q.frz > 0) q.frz = Math.max(q.frz, frzN); });
  }
  P.mods.area = am0;
  if (wells.length) {   // 첫 블랙홀이 대표 · 탱크 이동은 모든 블랙홀을 합친 최종 위치로 · 나머지는 화면에 같이 그려요
    grav = wells[0]; const mv = new Map();
    wells.forEach(w => w.moves.forEach(m => { const o = mv.get(m.i); if (o) o.x1 = m.x1; else mv.set(m.i, { ...m }); }));
    grav.moves = [...mv.values()]; grav.extra = wells.slice(1).map(w => ({ cx: w.cx, cy: w.cy, r: w.r, moves: [], frames: w.frames }));
  }
  if (zones.length) { zone = zones[0]; zone.extra = zones.slice(1); zone.ms = Math.max(...zones.map(z => z.ms)); }   // 장판: 맞은 발마다 (첫 장판이 대표)
  const swap = !wet && (car === 'swap' || has('swap')) ? swapPlaces(r, g, shooter, shells, hp0) : null;
  const cosHit = g.cos ? cosShotHits(r, g, shooter, shells) : null;
  shells.push(...frags);
  if (g.fires.length) startBurn(r);
  const vis = path || car, drillOn = car === 'pierce' || has('pierce');
  const ms = Math.max(...shells.map(s => s.path.length)) * 1000 / 60 / ((SLOW_ANIM[vis] || (vis === 'sniper' ? SNIPER_ANIM : 1)) * FMAP.SHOT_SPEED) + 2000 + (drillOn ? DRILL_MS : 0) + (grav ? GRAV_MS : 0) + (zone ? zone.ms + 300 : 0);
  if (!checkEnd(r, ms - 2000)) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), ms); }
  const mo = car === 'mortar' || has('mortar') ? { far: Math.round(MORTAR_FAR / (P.mods.mortarGrow || 1)), over: P.mods.mortarOver || 0 } : null;
  return { type: 'shot', harm, res: res.map(x => x[1]), cosHit, by: shooter, angle, kind: vis, fz: f.pick.slice(), car, pay, pays, dud, wet, grav, zone, icpt, el: null, tele: null, mo, swap, beam: car === 'laser' ? P.mods.beam : 1, lzr: car === 'laser' ? [SHELL.laser.dmg, LASER_BONUS] : null, omni: omnis.length ? omnis : null, shells: shells.map(s => ({ tp: s.tp || undefined, path: s.path, impact: s.impact, gen: s.gen, splits: s.splits, hit: s.hit, hd: s.hd, small: !!s.small, jumbo: !!s.jumbo, icpt: !!s.icpt, frag: !!s.frag, lz: !!s.lz, lbn: car === 'laser' ? s.bnc || [] : null, tgt: s.tgt ?? null, lock: !!s.lock, dual: false, k: shells.indexOf(s), sub: !!s.sub, n0: s.n0 || 0, bnc: s.bnc || null })), state: snapshot(r) };
}
const customShell = (g, P) => g && g.mode === 'custom' && P && P.tank === 'basic' && P.shell && P.shell !== 'basic' && P.mods && P.mods.loads && P.mods.loads.includes(P.shell) && FAUG.LOADS[P.shell] ? P.shell : null;   // 🎛️ 지금 쏠 장전 포탄 (없으면 기본탄)
function fire(r, shooter, angle, power) {   // 에스컬레이션: 쏠 때마다 포탄 종류를 새로 뽑아요 (플라즈마·에코 말고는 수평 위(0°~180°)로만 쏠 수 있어요)
  if (r.game.mode === 'glitch' && r.game.fz && r.game.fz.pick && !r.game.fz.used && r.game.fz.by === shooter) return fireFuse(r, shooter, angle, power);   // ⚠ 시스템:오류: 융합탄
  { const g = r.game, P = g.players[shooter];   // 🧬 보스 특성 융합: 내 탱크 + 융합한 보스 특성이 한 발에 함께
    const extra = (P.mods && P.mods.relic) || [];   // 🧬 융합한 보스 특성 (🥊 난전에서는 일반 포탄에 녹아들지 않아요 — 궁극기에만 써요)
    if (g.mode !== 'glitch' && !isBr(g) && extra.length && FUSE_OK.has(P.tank)) { const base = P.tank === 'splitter' && (P.elem | 0) % 2 ? 'burster' : P.tank; g.fz = { pick: [base, ...[...new Set(extra)].filter(k => k !== base)].slice(0, 4), by: shooter, used: false, harm: true, carrier: base === 'homing' || (P.boss && base !== 'sniper') ? base : null }; try { const out = fireFuse(r, shooter, angle, power); out.tf = true; return out; } finally { g.fz = null; } } }   // 🧬 유도탄 탱크는 융합해도 유도탄이 궤도를 맡아서 유도탄 증강(듀얼·사냥꾼·절대 추적·피해)이 그대로 적용돼요
  { const g = r.game, P = g.players[shooter], k = customShell(g, P);   // 🎛️ 커스텀: 증강으로 장전한 포탄 (탄 버튼으로 고른 것)
    if (k) { const out = fireKind(r, shooter, angle, power, k); out.ld = k; return out; } }
  if (r.game.players[shooter].tank === 'element') { const e = (r.game.players[shooter].elem | 0) % 4, out = fireKind(r, shooter, angle, power, ELEMS[e]); out.elem = e; return out; }   // 엘리먼트: 지금 고른 원소로
  if (r.game.players[shooter].tank === 'splitter') { const sm = (r.game.players[shooter].elem | 0) % 2, out = fireKind(r, shooter, angle, power, sm ? 'burster' : 'splitter'); out.smode = sm; return out; }   // 분열탄: 지금 고른 모드로 (0 분열 · 1 파열)
  if (r.game.players[shooter].tank === 'phoenix') return fireKind(r, shooter, angle, power, r.game.players[shooter].revived ? 'incendiary' : 'basic');   // 피닉스: 부활 전 기본탄 → 부활 뒤 화염탄
  if (r.game.players[shooter].tank !== 'escalation') return fireKind(r, shooter, angle, power, r.game.players[shooter].tank);
  const kind = ESC_POOL[Math.floor(Math.random() * ESC_POOL.length)];
  const out = fireKind(r, shooter, (kind === 'plasma' || kind === 'echo') ? angle : Math.min(180, Math.max(0, angle)), power, kind);
  out.esc = true;
  return out;
}
function fireKind(r, shooter, angle, power, kind) {
  const g = r.game;
  const wet = brWet(g, g.players[shooter]) || !(kind === 'homing' && g.players[shooter].mods.homeLock) && ((inWater(g, shooter) && Math.random() < WATER_DUD) || (inPool(g, shooter) && Math.random() < NAT_POOL_DUD * (g.players[shooter].mods.poolDud === undefined ? 1 : g.players[shooter].mods.poolDud)));   // 🌊 해일 웅덩이 속에서 쏴도 50% 불발   // 물 범위 안에서 쏘면 어떤 탱크든 50% 확률로 불발
  if (!wet && kind === 'carpet') return fireCarpet(r, shooter, angle, power);
  if (!wet && kind === 'rail') return fireRail(r, shooter, angle);
  if (!wet && kind === 'plasma') return firePlasma(r, shooter, angle);
  if (!wet && kind === 'echo') return fireEcho(r, shooter, angle);
  let shells, dud = false, grav = null, zone = null, el = null;
  if (wet) {   // 불발: 날아가다 떨어져 사라져요 (피해·폭발·장판 없음)
    const s = flight(g, shooter, angle, power, 'basic');
    s.path = s.path.slice(0, Math.max(3, Math.floor(s.path.length * (.35 + Math.random() * .4)))); s.impact = null; s.hit = null; s.hd = 0; s.dudShell = true;
    shells = [s]; dud = true;
    if (kind === 'rail') g.players[shooter].charge = g.players[shooter].mods.charge0;   // 레일건은 충전만 날아가요
  } else if (kind === 'cluster') {
    shells = Array.from({ length: Math.round(CLUSTER_N * g.players[shooter].mods.shells) }, () =>
      flight(g, shooter, Math.min(180, Math.max(0, angle + (Math.random() - .5) * 14)), Math.min(100, power * (.9 + Math.random() * .2)), kind));
  } else if (kind === 'homing') {   // 유도탄: 듀얼 증강이면 2발(각 피해 70%) · 발마다 따로 25% 불발
    const n = Math.max(1, Math.min(dualCap(g), g.players[shooter].mods.dual | 0)), dm = FAUG.DUAL_MUL[n] || 1;   // 듀얼 단계에 따라 2~4발 (어드벤처 6발)
    shells = Array.from({ length: n }, (_, k) => {
      const ang = n > 1 ? Math.min(180, Math.max(0, angle + ((n - 1) / 2 - k) * 6)) : angle;   // 여러 발이 살짝씩 벌어져 나가요
      let s;
      if (Math.random() < DUD * g.players[shooter].mods.dud) {   // 불발: 날아가다 떨어져 사라져요
        s = flight(g, shooter, ang, power, 'basic');
        s.path = s.path.slice(0, Math.max(3, Math.floor(s.path.length * (.35 + Math.random() * .4)))); s.impact = null; s.dudShell = true;
      } else s = flight(g, shooter, ang, power, 'homing', false, k);   // 두 번째 탄은 두 번째로 가까운 적 (적이 하나면 같은 적)
      if (n > 1) s.mul = dm;
      return s;
    });
    dud = shells.every(s => s.dudShell);
  } else if (kind === 'laser') shells = [laserFlight(g, shooter, angle)];
  else if (kind === 'bumper') shells = bumperFlight(g, shooter, angle, power);
  else if (kind === 'splitter') shells = splitFlight(g, shooter, angle, power);
  else if (kind === 'burster') shells = splitFlight(g, shooter, angle, power, BURST_CFG);
  else if (kind === 'pierce' && g.players[shooter].mods.drills) {   // 다중 드릴: 기존 드릴 + 양옆으로 작은 드릴 2발 (각 피해 50%)
    shells = [flight(g, shooter, angle, power, kind)];
    [4, -4].forEach(d => { const s = flight(g, shooter, Math.min(180, Math.max(0, angle + d)), power, kind); s.small = true; s.mul = .5; shells.push(s); });
  }
  else shells = [flight(g, shooter, angle, power, kind)];

  if (shells.length === 1 && shells[0].fizzled) dud = true;
  let tele = null;
  const icpt = wet ? [] : intercepts(g, shooter, shells);   // 요격탄 탱크의 티켓이 있으면 범위 안 포탄 한 발을 35%로 요격   // 맴돌다 사라진 포탄도 불발로 처리
  // 클라이언트 애니메이션(약 60프레임/초)이 끝나 폭발이 보일 때쯤 불길이 시작되도록 맞춰요
  const elFrags = [];
  const hp0 = g.players.map(q => q.hp);
  shells.forEach(s => { if (kind === 'teleport') { if (s.impact && !tele) tele = teleportTo(r, g, shooter, s); } else if (ELEMS.includes(kind)) { if (s.impact) el = elemHit(g, shooter, s, kind, Math.round(s.path.length * 1000 / 60 / FMAP.SHOT_SPEED) + 300, elFrags); } else if (kind === 'pierce') { if (s.impact) drill(g, shooter, s, Math.round(s.path.length * 1000 / 60 / FMAP.SHOT_SPEED) + 300, s.mul || 1); } else if (kind === 'laser') { if (s.hit != null) g.players[s.hit].hp = g.mode === 'laser' ? 0 /* 레이저 모드: 한 방에 즉사 */ : Math.max(0, g.players[s.hit].hp - scaleDmg(g, shooter, s.hit, SHELL.laser.dmg + LASER_BONUS * (s.bounces | 0), 'laser')); }   /* 튕긴 만큼 세져요 */ else if (kind === 'gravity') { if (s.impact && !grav) grav = gravityWell(g, shooter, s.impact); } else if (kind === 'electro' || kind === 'grinder') { if (s.impact && !zone) zone = zoneRun(g, shooter, s.impact, s.vx, kind); } else if (s.impact) explode(g, shooter, s.impact, kind === 'bumper' ? 'bumper' + s.gen : kind === 'splitter' ? (s.sub ? 'splitter2' : 'splitter') : kind === 'burster' ? (s.sub ? 'burster2' : 'burster') : kind, Math.round(s.path.length * 1000 / 60 / ((SLOW_ANIM[kind] || 1) * FMAP.SHOT_SPEED)) + 300, s.mul || 1); });
  const swap = kind === 'swap' && !wet ? swapPlaces(r, g, shooter, shells, hp0) : null;
  const cosHit = g.cos ? cosShotHits(r, g, shooter, shells) : null;   // 🌌 위성 · 혜성 · 블랙홀   // 🔁 스왑: 피해를 입힌 탱크와 자리 바꾸기
  shells.push(...elFrags);   // 🔥 불꽃 파편 (화면에서 원래 포탄 경로 끝에서 이어서 튀어요)
  if (g.fires.length) startBurn(r);

  const ms = Math.max(...shells.map(s => s.path.length)) * 1000 / 60 / ((SLOW_ANIM[kind] || (kind === 'sniper' ? SNIPER_ANIM : 1)) * FMAP.SHOT_SPEED) + 2000 + (kind === 'pierce' ? DRILL_MS : 0) + (grav ? GRAV_MS : 0) + (zone ? zone.ms + 300 : 0) + (el && (el.push || el.mound) ? EL_POST_MS : 0);
  if (!checkEnd(r, ms - 2000)) {   // 턴은 바로 넘기지 않고, 포탄이 끝날 때까지 기다려요
    g.busy = true;
    g.busyTimer = setTimeout(() => resolveShot(r, g), ms);
  }
  const mo = kind === 'mortar' ? { far: Math.round(MORTAR_FAR / (g.players[shooter].mods.mortarGrow || 1)), over: g.players[shooter].mods.mortarOver || 0 } : null;   // 박격포: 화면에서 포탄이 달아오르는 기준 거리
  return { type: 'shot', cosHit, by: shooter, angle, kind, dud, wet, grav, zone, icpt, el, tele, mo, swap, beam: kind === 'laser' ? g.players[shooter].mods.beam : 1, lzr: kind === 'laser' ? [SHELL.laser.dmg, LASER_BONUS] : null, shells: shells.map(s => ({ tp: s.tp || undefined, path: s.path, impact: s.impact, gen: s.gen, splits: s.splits, hit: s.hit, hd: s.hd, small: !!s.small, jumbo: !!s.jumbo, icpt: !!s.icpt, frag: !!s.frag, lbn: kind === 'laser' ? s.bnc || [] : null, tgt: s.tgt ?? null, lock: !!s.lock, dual: kind === 'homing' && shells.length > 1, k: shells.indexOf(s), sub: !!s.sub, n0: s.n0 || 0, bnc: s.bnc || null })), state: snapshot(r) };
}

function join(ws, r, name, icon) {
  const i = r.slots.indexOf(null);
  const t0 = r.slots.filter(s => s && s.team === 0).length, t1 = r.slots.filter(s => s && s.team === 1).length;
  r.slots[i] = { ws, name, icon, team: t0 <= t1 ? 0 : 1, tank: 'basic', acc: ws.acc ? ws.acc.id : null };   // 인원이 적은 팀에 자동 배정 · acc: 이 자리의 계정 (티어 점수 기록용)
  ws.room = r; ws.slot = i;
  send(ws, { type: 'joined', code: r.code, you: i });
  toRoom(r, roomMsg(r));
  pushList();
}

function dropFromGame(r, i) {   // 게임 중에 나간 플레이어: 쓰러진 것으로 처리 (true 면 이미 상태를 보냈어요)
  const g = r.game;
  if (g.players[i].on && g.winner === -1) {
    g.players[i].hp = 0; g.players[i].res = [];   // 나간 사람은 예비 탱크도 없어요
    if (g.mode === 'bomb' && g.bomb && g.bomb.holder === i) { const t = bombNear(g, i, g.players[i].x, tankY(g, g.players[i])); if (t >= 0) { g.bomb.holder = t; g.bombEv = { n: ++g.bombSeq, from: i, to: t, boom: null }; } }   // 폭탄을 든 채 나가면 가장 가까운 탱크에게 넘어가요
    if (!checkEnd(r)) {
      if (g.phase === 'order') { if (allFired(g)) { toRoom(r, snapshot(r)); resolveOrder(r, g); return true; } }
      else if (g.phase === 'augment') { if (allPicked(g)) finishAugment(r, g); }
      else if (g.phase === 'trait') { if (traitDone(g)) finishTraitPick(r, g); }
      else if (g.phase === 'swap') { if (g.swapPs.every(k => g.swapPicks[k] || !g.players[k].res.length)) finishSwap(r, g); }
      else if (g.turn === i) { endBusy(g); advance(r, i); }
    }
  }
  toRoom(r, snapshot(r)); BOT.turn(r, g);
  return false;
}
function leave(ws) {
  const r = ws.room;
  if (!r) return;
  const i = ws.slot, g = r.game;
  rateLeave(r, i);   // 점수가 걸린 판 도중이면 나간 벌점
  r.slots[i] = null; ws.room = null;
  if (r.tour) return tourLeave(r, ws, i);
  if (!humans(r)) { destroyRoom(r); }   // 사람이 한 명도 없으면 (AI 만 남은 솔로 방 포함) 방을 닫아요
  else if (g) { if (dropFromGame(r, i)) { pushList(); return; } }
  else { if (r.bo) boRestore(r); if (r.sq) { clearTimeout(r.sq.timer); r.sq = null; } toRoom(r, roomMsg(r)); }   // 밴픽 첫 세트 금지·선택 중에 나가면 대기실로 돌아가요
  pushList();
}

// ===== 토너먼트 모드 (3~6명) =====
// 1) 모두 목표 맞추기 → 가까운 순서가 시드(1~4번)
// 2) 4명: 1번 vs 4번 · 2번 vs 3번 준결승을 '동시에' / 3명: 1번은 부전승, 2번 vs 3번 준결승
// 5~6명: 8강(5명은 4·5번, 6명은 3·6 / 4·5번)을 먼저 치르고 1·2번 시드는 준결승에서 합류 (1번 vs 4·5번 승자 · 2번 vs 3번 또는 3·6번 승자)
// 3) 준결승 승자끼리 결승 → 우승. 4명 이상이면 결승 전에 준결승 패자끼리 3.4위전을 먼저 치러요 (순위: 챔피언 · 2등 · 3등 · 4등). 경기가 없는 사람(이긴 사람 · 진 사람 · 부전승)은 진행 중인 다른 경기를 관전해요
// 경기 하나 = 작은 방(match room): 두 사람 자리만 채운 slots 로 기존 게임 코드를 그대로 써요 (r.parent = 원래 방)
let TID = 0;   // 토너먼트 번호 (클라이언트가 결과 애니메이션을 한 번만 보여주는 데 써요)
const MATCH_INTRO = 3200, FINAL_DELAY = 4200, NEXT_DELAY = 3200, TOUR_END_MS = 9000;   // 우승 뒤 대진표를 보여주는 시간
const tourMsg = (r, show = true) => {
  const T = r.tour;
  return { type: 'tour', show, key: 't' + T.id + '_', seeds: T.seeds, bye: T.bye, champ: T.champ, info: T.info,
    places: T.places || null, matches: T.matches.map(mt => ({ id: mt.id, label: mt.label, final: !!mt.final, sf: !!mt.sf, third: !!mt.third, p: mt.p, winner: mt.winner, state: mt.state, from: mt.from || null })) };
};
const liveMatchOf = (r, i) => r.tour && r.tour.matches.find(mt => mt.state === 'live' && mt.room && mt.p.includes(i));
function startTournament(r, g) {
  const seeds = g.order.filter(i => r.slots[i]);   // 목표 맞추기 순위 (나간 사람 제외)
  r.game = null;
  r.slots.forEach((s, i) => { if (s && g.players[i]) s.tourTank = g.players[i].tank; });   // 대진 정하기 때 정해진 탱크를 토너먼트 내내 써요 (랜덤이어도 경기마다 바뀌지 않아요)
  const T = r.tour = { id: ++TID, seeds, bye: -1, champ: -1, matches: [], info: r.slots.map(s => s && { name: s.name, icon: s.icon, tank: s.tourTank }) };
  const n = seeds.length;
  const addFinal = (a, b) => {   // a, b: 준결승 번호 · 3.4위전(준결승 패자끼리)을 먼저, 그게 끝나야 결승이 시작돼요
    const t = T.matches.length;
    T.matches.push({ id: t, label: '3.4위전', third: true, p: [-1, -1], from: [a, b] });
    T.matches.push({ id: t + 1, label: '결승', final: true, p: [-1, -1], from: [a, b], after: [t] });
  };
  if (n >= 5) {   // 5~6명: 8강 → 준결승 → 결승. 상위 시드는 8강을 건너뛰어요
    if (n >= 6) {
      T.matches.push({ id: 0, label: '8강 1', p: [seeds[2], seeds[5]] }, { id: 1, label: '8강 2', p: [seeds[3], seeds[4]] });
      T.matches.push({ id: 2, label: '준결승 1', sf: true, p: [seeds[0], -1], from: [null, 1] }, { id: 3, label: '준결승 2', sf: true, p: [seeds[1], -1], from: [null, 0] });
    } else {
      T.matches.push({ id: 0, label: '8강', p: [seeds[3], seeds[4]] });
      T.matches.push({ id: 1, label: '준결승 1', sf: true, p: [seeds[0], -1], from: [null, 0] }, { id: 2, label: '준결승 2', sf: true, p: [seeds[1], seeds[2]] });
    }
    addFinal(T.matches.length - 2, T.matches.length - 1);
  } else if (n >= 4) {
    T.matches.push({ id: 0, label: '준결승 1', sf: true, p: [seeds[0], seeds[3]] }, { id: 1, label: '준결승 2', sf: true, p: [seeds[1], seeds[2]] });
    addFinal(0, 1);
  } else if (n === 3) {
    T.bye = seeds[0];
    T.matches.push({ id: 0, label: '준결승', sf: true, p: [seeds[1], seeds[2]] });
    T.matches.push({ id: 1, label: '결승', final: true, p: [seeds[0], -1], from: [null, 0] });
  } else T.matches.push({ id: 0, label: '결승', final: true, p: seeds.slice(0, 2).concat([-1, -1]).slice(0, 2) });
  T.matches.forEach(mt => { mt.winner = -1; mt.state = 'wait'; mt.room = null; });
  T.matches.filter(mt => !mt.final && !mt.from).forEach(mt => startMatch(r, mt));
  if (n <= 2) startMatch(r, T.matches[0]);
  toRoom(r, tourMsg(r));
  freeWatch(r);
  pushList();
}
function startMatch(r, mt) {
  if (r.dead || !r.tour) return;
  const here = mt.p.filter(i => i >= 0 && r.slots[i]);
  if (here.length < 2) {   // 상대가 나갔으면 남은 사람이 자동으로 올라가요 (부전승)
    mt.state = 'done'; mt.winner = here.length ? here[0] : -1;
    return progress(r);
  }
  const m = { code: r.code, parent: r, slots: Array(MAX).fill(null), mapId: r.mapId, mode: 'tour', game: null, watch: new Set(), mid: mt.id };
  mt.p.forEach(i => { m.slots[i] = r.slots[i]; });
  mt.room = m; mt.state = 'live';
  newGame(m);
  const g = m.game;
  clearTimeout(g.orderTimer);   // 경기에서는 목표 맞추기 없이 시드가 높은 쪽이 먼저 쏴요
  g.tm = { id: mt.id, label: mt.label, final: !!mt.final, sf: !!mt.sf, third: !!mt.third, p: mt.p.slice() };
  g.phase = 'intro'; g.order = mt.p.slice(); g.turn = mt.p[0]; g.fuel = fuelOf(g, g.turn); g.busy = true; g.target = null;
  g.introTimer = setTimeout(() => { if (m.game === g && g.winner === -1) { g.phase = 'play'; endBusy(g); startAugment(m, g); } }, MATCH_INTRO);   // 시작 연출 → 증강 고르기 → 경기
  mt.p.forEach(i => { const w = r.slots[i] && r.slots[i].ws; if (w) r.tour.matches.forEach(x => x !== mt && x.room && x.room.watch.delete(w)); });   // 경기에 나가는 사람은 관전을 그만둬요
  toRoom(m, snapshot(m));
  if (mt.final) { toRoom(r, tourMsg(r, false)); freeWatch(r); }   // 결승: 나머지는 모두 결승을 관전
  else { toRoom(r, tourMsg(r, false)); freeWatch(r); }   // 준결승 등: 대진표 상태(LIVE)를 갱신하고, 경기가 없는 사람은 진행 중인 경기를 관전해요
}
function matchEnd(m, g) {
  const r = m.parent, T = r.tour;
  if (!T || r.dead) return;
  const mt = T.matches.find(x => x.id === m.mid);
  mt.winner = g.winner; mt.state = 'done'; mt.room = null;
  progress(r);
}
const loserOf = mt => { const q = mt.p.find(x => x >= 0 && x !== mt.winner); return q == null ? -1 : q; };   // 진 사람 (없으면 -1)
function progress(r) {   // 경기가 끝날 때마다: 다음 경기 준비 / 우승 확정 / 남는 사람은 관전
  const T = r.tour;
  if (!T || r.dead) return;
  const fin = T.matches.find(mt => mt.final);
  if (fin.state === 'done') {   // 우승!
    T.champ = fin.winner;
    const th = T.matches.find(mt => mt.third), sf = T.matches.find(mt => mt.sf);
    T.places = [fin.winner, loserOf(fin)];   // 순위: 챔피언 · 2등 · (3등 · 4등)
    if (th) T.places.push(th.winner, loserOf(th)); else if (T.bye >= 0 && sf) T.places.push(loserOf(sf));   // 3명이면 준결승 패자가 3등
    toRoom(r, tourMsg(r));
    setTimeout(() => { if (r.tour === T && !r.dead) { r.tour = null; r.slots.forEach(sl => { if (sl) delete sl.tourTank; }); toRoom(r, roomMsg(r)); pushList(); } }, TOUR_END_MS);
    return;
  }
  let finReady = false;
  T.matches.forEach(mt => {   // 앞 경기가 모두 끝난 경기는 승자를 채우고 곧 시작해요 (8강 → 준결승 → 결승)
    if (mt.state !== 'wait' || !mt.from || !mt.from.every(k => k == null || T.matches[k].state === 'done') || !(mt.after || []).every(k => T.matches[k].state === 'done')) return;
    mt.p = mt.p.map((q, k) => mt.from[k] == null ? q : mt.third ? loserOf(T.matches[mt.from[k]]) : T.matches[mt.from[k]].winner);
    if (mt.third) mt.p.sort((a, b) => (a < 0) - (b < 0) || T.seeds.indexOf(a) - T.seeds.indexOf(b));   // 3.4위전도 시드가 높은 쪽이 먼저 쏴요
    mt.state = 'ready';
    if (mt.final) finReady = true;
    setTimeout(() => startMatch(r, mt), mt.final ? FINAL_DELAY : NEXT_DELAY);
  });
  toRoom(r, tourMsg(r));
  if (!finReady) freeWatch(r);
}
function setWatch(r, ws, mt) {   // ws 가 경기 mt 를 관전해요 (다른 경기 관전은 그만둬요)
  r.tour.matches.forEach(x => x.room && x.room.watch.delete(ws));
  if (!mt || !mt.room) return;
  mt.room.watch.add(ws); ws.watching = mt.id;
  send(ws, snapshot(mt.room));
}
function freeWatch(r) {   // 경기가 없는 사람은 진행 중인 경기를 자동으로 관전해요
  const live = r.tour.matches.filter(mt => mt.state === 'live' && mt.room);
  r.slots.forEach((sl, i) => {
    if (!sl || !sl.ws || liveMatchOf(r, i)) return;
    if (live.some(mt => mt.room.watch.has(sl.ws))) return;   // 이미 진행 중인 경기를 보고 있어요
    if (live.length) setWatch(r, sl.ws, live[0]);
  });
}
function tourLeave(r, ws, i) {
  const T = r.tour;
  T.matches.forEach(mt => mt.room && mt.room.watch.delete(ws));
  if (!humans(r)) { destroyRoom(r); pushList(); return; }
  const mt = liveMatchOf(r, i);
  if (mt) { mt.room.slots[i] = null; dropFromGame(mt.room, i); }   // 경기 중이면 기권 (상대 승리)
  toRoom(r, tourMsg(r, false));
  pushList();
}


// ===== 사람과 AI 가 똑같이 쓰는 행동 함수 (규칙 검사는 모두 여기서 해요) =====
const humans = r => r.slots.filter(s => s && !s.bot).length;
const isBot = (r, i) => !!(r.slots[i] && r.slots[i].bot);

function destroyRoom(r) {   // 방을 닫고 남은 타이머를 모두 정리해요
  r.dead = true; clearInterval(r.hb); clearTimeout(r.rankTimer);
  const g = r.game;
  const gs = [g].concat(r.tour ? r.tour.matches.map(mt => mt.room && mt.room.game) : []).filter(Boolean);
  gs.forEach(g => { clearTimeout(g.orderTimer); clearTimeout(g.augTimer); clearTimeout(g.busyTimer); clearTimeout(g.introTimer); clearInterval(g.burnTimer); BOT.clearBots(g); });
  rooms.delete(r.code);
}

function doMove(r, i, dir) {   // 한 걸음 이동 (성공하면 true)
  const g = r.game;
  if (!g || g.phase === 'order' || g.winner !== -1 || g.busy || g.turn !== i || g.frozen || g.fuel <= 0 || !dir) return false;   // 얼어붙은 탱크는 연료와 상관없이 이동 불가
  const p = g.players[i], icy = onIce(g, p), nx = p.x + dir * STEP;
  if (nx < 40 || nx > W - 40) return false;
  if (g.walls && g.walls.some(w => nx > w[0] && nx < w[1])) return false;   // 전용 맵의 벽 위로는 올라갈 수 없어요 (탱크마다 자기 칸에서 싸워요)
  if (g.terrain[nx] < g.terrain[p.x] - MAX_CLIMB) return false;   // 한 걸음(STEP)에 오를 수 있는 최대 높이
  if (g.players.some((q, k) => k !== i && q.hp > 0 && Math.abs(q.x - nx) < 40)) return false;
  const slow = inDoom(g, i, p.x) || inDoom(g, i, nx) ? ULT_ZONE_SLOW : 1;   // 🪤 궁극기 범위 안(또는 밖으로 나가는 걸음)에서는 이동력이 더 빨리 닳아요
  p.x = nx; g.fuel = Math.max(0, g.fuel - STEP * (icy ? ICE_FUEL : 1) * slow);
  const lf = liftOf(g, p); if (lf) g.fuel = 0; if (g.mode === 'ap') p.apFuel = g.fuel;   // 회오리 안으로 걸어 들어가면 그 자리에서 떠올라 더는 못 움직여요
  toRoom(r, { type: 'moved', i, x: nx, y: g.terrain[nx] - lf, lift: lf, fuel: g.fuel });
  if (g.crate && p.hp > 0 && Math.abs(p.x - g.crate.x) <= SUP_R) pickCrate(r, g, i);   // 상자 위를 지나가면 획득
  return true;
}
function doCharge(r, i) {   // 레일건 충전: 이번 턴이 끝나요
  const g = r.game, p = g && g.players[i];
  if (!g || g.phase === 'order' || g.winner !== -1 || g.busy || g.turn !== i || p.hp <= 0 || p.tank !== 'rail' || (p.charge || 0) >= RAIL_MAX) return false;
  p.charge = (p.charge || 0) + 1; p.afk = 0;
  g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), RAIL_CHARGE_MS);   // 포탄이 없으니 서버 타이머로 차례를 넘겨요
  toRoom(r, { type: 'charged', by: i, charge: p.charge });
  toRoom(r, snapshot(r));
  return true;
}
// 🌀 텔레포트탄 (보급 전용): 피해 없이, 떨어진 자리로 내 탱크가 순간이동해요 · 탱크에 맞으면 그 옆에 내려요
const TELE_EDGE = 30;
// 🔁 스왑: 이번 포탄에 피해를 입은 탱크 중 착탄 지점에 가장 가까운 한 대와 내 자리를 바꿔요 (쏜 탱크·맞은 탱크 모두 살아 있어야 해요)
//   증강: swapDmg 바꾸는 순간 상대에게 추가 피해 · swapHeal 바꾸는 순간 내 체력 회복 · swapStun 바뀐 상대는 다음 차례 이동 불가
function swapPlaces(r, g, i, shells, hp0) {
  const me = g.players[i]; if (!me || !me.on || me.hp <= 0) return null;
  const s = shells.find(s => s.impact); if (!s) return null;
  let b = -1, bd = Infinity;
  g.players.forEach((q, k) => { if (k === i || !q.on || q.hp <= 0 || !(q.hp < hp0[k])) return; const d = Math.hypot(q.x - s.impact[0], tankY(g, q) - s.impact[1]); if (d < bd) { bd = d; b = k; } });
  if (b < 0) return null;
  const q = g.players[b], ax = me.x, bx = q.x, M = me.mods || {};
  me.x = bx; q.x = ax; me.y = tankY(g, me); q.y = tankY(g, q);
  const d = M.swapDmg ? Math.min(q.hp, Math.round(M.swapDmg)) : 0; if (d) q.hp -= d;
  const h0 = me.hp; if (M.swapHeal) me.hp = Math.min(me.maxHp || 100, me.hp + M.swapHeal);
  if (M.swapStun && q.hp > 0) q.frz = Math.max(q.frz || 0, 1);
  return { a: i, b, ax, bx, d, heal: me.hp - h0, stun: !!(M.swapStun && q.hp > 0) };
}
function teleportTo(r, g, i, s) {
  const p = g.players[i], from = p.x;
  let x = Math.round(s.impact[0]);
  const hq = g.players.findIndex((q, k) => k !== i && q.on && q.hp > 0 && Math.hypot(q.x - s.impact[0], tankY(g, q) - s.impact[1]) < HIT_R * 1.6 * q.mods.size);   // 탱크에 맞았으면 그 옆으로
  if (hq >= 0) x = Math.round(g.players[hq].x + (from < g.players[hq].x ? -46 : 46));
  if (g.walls) for (const w of g.walls) if (x > w[0] - 8 && x < w[1] + 8) x = Math.abs(x - w[0]) < Math.abs(x - w[1]) ? w[0] - 10 : w[1] + 10;   // 벽 속에는 안 들어가요
  x = Math.max(TELE_EDGE, Math.min(W - TELE_EDGE, x));
  p.x = x; p.y = tankY(g, p);
  if (g.crate && Math.abs(p.x - g.crate.x) <= SUP_R) { const c = g.crate; setTimeout(() => { if (r.game === g && g.crate === c) pickCrate(r, g, i); }, Math.round(s.path.length * 1000 / 60 / FMAP.SHOT_SPEED) + 200); }   // 상자 위로 순간이동하면 그대로 획득
  return { i, from, to: x };
}
function fireSup(r, shooter, angle, power) {   // 보급탄: 상자에서 얻은 다른 탱크의 탄을 한 발 쏴요 (에스컬레이션과 같은 방식)
  const p = r.game.players[shooter], kind = p.sup; p.sup = null;
  let k = kind, e = -1;
  if (k === 'element') { e = Math.floor(Math.random() * ELEMS.length); k = ELEMS[e]; }   // 엘리먼트 보급탄: 원소는 쏠 때 무작위
  if (k === 'rail') p.charge = Math.max(p.charge || 0, 2);   // 레일건 보급탄: 충전 없이 바로 2단계로 발사 (쏜 뒤 충전은 원래대로)
  const out = fireKind(r, shooter, (k === 'plasma' || k === 'echo') ? angle : Math.min(180, Math.max(0, angle)), power, k);
  if (k === 'rail' && p.tank !== 'rail') p.charge = 0;
  if (e >= 0) out.elem = e;
  out.sup = true; return out;
}
// ⚡ 필살기: 게이지가 가득 차면 그 한 발이 떨어진 곳에 융합한 특성이 5번 쏟아져요
const ULT_DEALT = .8, ULT_TAKEN = 1, ULT_MUL = .9, ULT_MUL_BRAWL = 1;   // ULT_MUL: 궁극기 포탄 1발의 피해 배율 (난전은 ULT_MUL_BRAWL · 어드벤처는 그대로)
const ultKind = p => (p.mods && p.mods.relic && p.mods.relic[0]) || null;
function ultCharge(p, n) { if (ultKind(p)) p.ult = Math.min(100, (p.ult || 0) + n * ((p.mods && p.mods.ultGain) || 1) * stMul(p, 'gain')); }   // ⚡ 급속 충전 증강
const brawlUltMul = g => isBr(g) ? Math.max(1, g.players.filter(p => p.on).length / 2) : 1;   // 🥊 난전: 인원이 많을수록 피해가 여러 명에게 흩어지니 궁극기 충전도 비례해서 빨라져요 (2명 ×1 · 4명 ×2 · 8명 ×4)
const BRAWL_HEAL = 30, BRAWL_ULT = 50;   // 🥊 난전: 처치 보상
// 🥊 난전: 특성(보스 속성)은 수치 버프 없이 '상태 효과'만 줘요 — 특성 포탄에 맞은 적에게 불·물·전기 같은 효과가 걸려요
const brTrait = p => (p && p.aug || []).find(id => FAUG.byId[id] && FAUG.byId[id].relic) || null;
const stOn = (p, k) => !!(p && p.st && p.st[k] > 0);
const stList = p => (p && p.st ? Object.keys(p.st).filter(k => p.st[k] > 0 && FAUG.ST_DEF[k]).map(k => [k, p.st[k]]) : []);
const stSum = (p, f) => stList(p).reduce((a, [k]) => a + (FAUG.ST_DEF[k][f] || 0), 0);   // 걸려 있는 효과들의 합 (피해 증감 · 불발 확률 …)
const stMul = (p, f) => stList(p).reduce((a, [k]) => a * (FAUG.ST_DEF[k][f] || 1), 1);   // 걸려 있는 효과들의 곱 (이동력 · 파워 · 충전 배율)
const brWet = (g, p) => isBr(g) && ((stOn(p, 'wet') && Math.random() < .25) || Math.random() < stSum(p, 'dud'));   // 💧 젖음: 25% 불발
const stAim = p => stList(p).some(([k]) => FAUG.ST_DEF[k].aim);   // 😵 혼란 · ⚡ 감전: 조준이 흔들려요
function stGive(g, P0, P1, k, to, AF) {   // P1 에게 상태 효과 k 를 걸어요 (같은 효과는 지속 시간만 갱신 · 쌓이지 않아요)
  const D = FAUG.ST_DEF[k]; if (!D) return;
  P1.st = P1.st || {}; (P1.stBy = P1.stBy || {})[k] = g.players.indexOf(P0);
  const fresh = !(P1.st[k] > 0); P1.st[k] = Math.max(P1.st[k] || 0, D.t);
  if (!fresh) return;   // 한 번의 궁극기가 여러 발이어도 문구와 게이지 감소는 한 번만
  if (D.drain) P1.ult = Math.max(0, (P1.ult || 0) - D.drain);
  AF && AF.push({ i: to, txt: D.ic + ' ' + D.nm + '!', c: D.col });
}
function brHit(g, P0, P1, to, AF) {   // ⚡ 궁극기에 맞으면 그 궁극기 전용 효과가 걸려요 (난전은 일반 포탄이 아무것도 안 걸어요)
  if (!P1 || P1.hp <= 0 || P1.boss) return;
  if (g._noCharge) { const k = FAUG.BRAWL_ST[brTrait(P0)]; if (k) stGive(g, P0, P1, k, to, AF); }
  if (g.mode === 'custom' && P0 && P0.cx) {   // 🎛️ 커스텀: 고른 속성 — 궁극기는 반드시, 일반 포탄은 EL_CHANCE 확률로
    const e = FAUG.CX.EL[P0.cx.el];
    if (e && e.st && (g._noCharge || Math.random() < FAUG.CX.EL_CHANCE)) stGive(g, P0, P1, e.st, to, AF);
  }
}
function brTick(g, tp) {   // 내 차례가 시작될 때: 지속 피해 · 이동 제한 (쓰러뜨리지는 못해요) · 지속 시간 -1
  if (!isBr(g) || !tp.st || tp.hp <= 0) return;
  Object.keys(tp.st).forEach(k => {
    const D = FAUG.ST_DEF[k]; if (!D || !(tp.st[k] > 0)) { delete tp.st[k]; return; }
    let txt = D.ic + ' ' + D.nm, hit = null;
    if (D.dot) { const d = Math.min(tp.hp - 1, D.dot); if (d > 0) { tp.hp -= d; txt += ' -' + d; hit = d;
      const cs = D.leech && g.players[(tp.stBy || {})[k]]; if (cs && cs.hp > 0 && cs.hp < cs.maxHp) { const h = Math.min(cs.maxHp - cs.hp, Math.round(d * D.leech)); cs.hp += h; cs.lastHp = Math.max(cs.lastHp || 0, cs.hp); } } }   // 🌳 · 🍷 흡수: 쏜 사람이 회복
    if (k === 'root' || k === 'freeze') g.fuel = 0;
    if (k === 'slow') g.fuel = Math.round(g.fuel * .5);
    if (D.mv) g.fuel = Math.round(g.fuel * D.mv);
    if (g.bossFx) g.bossFx.push({ i: g.turn, txt, c: D.col, hp: tp.hp, fx: k === 'burn' && hit ? 'burn' : null });
    if (--tp.st[k] <= 0) delete tp.st[k];
  });
}
const TRAITS = () => Object.values(FAUG.byId).filter(a => a.relic).map(a => a.id);
function brawlTrait(g, i, id, opt) {   // 특성은 한 판에 하나만 · 고른 뒤에는 못 바꿔요 (opt: 🎛️ 커스텀 모드의 능력치 · 속성 선택)
  const p = g.players[i], all = TRAITS();
  if (!p || !p.on || p.hp <= 0 || ultKind(p)) return null;
  const t = all.includes(id) ? id : all[Math.floor(Math.random() * all.length)];
  if (g.mode === 'custom') { p.cx = (id && FAUG.CX.clean(opt)) || FAUG.CX.random(); p.cxb = { ...p.cx }; p.cxs = null; p.cxPend = []; }   // 안 골랐거나 시간이 지났으면 무작위 구성 (서버가 포인트 규칙을 다시 확인해요)
  applyAug(p, t, g);
  if (g.mode === 'custom') p.hp = p.lastHp = p.maxHp;   // 🎛️ 고른 체력으로 가득 채우고 시작해요
  return t;
}
const ULT_PAT = {
  r_grove:{o:[0,-65,65,-130,130],t:7,n:14,x:0,y:90,w:1,r:1},          // 가운데서 양옆으로 뿌리가 솟음
  r_sand:{o:[-200,200,-105,105,0],t:8,n:26,x:0,h:0,w:.9,r:1.1},       // 바깥에서 안으로 조여듦
  r_glacier:{o:[-40,30,100,170,240],t:7,n:10,x:0,y:80,w:.9,r:.9},     // 앞으로 얼음이 달려나감
  r_flame:{o:[-130,0,130],t:4,n:22,x:0,y:140,w:1.3,r:1.2},            // 거대한 불기둥 셋
  r_storm:{o:[0,-160,90,-70,180],t:13,n:5,x:0,w:1,r:.8},              // 시간차 벼락
  r_steel:{o:[0,-120,120],t:18,n:42,x:0,w:[1.75,1.05,1.05],r:[1.5,1.3,1.3]},   // 철퇴 3연타: 조준점 → 좌 → 우
  r_abyss:{o:[0,-130,130],t:8,n:34,x:240,y:-160,h:90,alt:1,w:2.5,r:1},   // 세 곳에 블랙홀
  r_serpent:{o:[-170,-120,-75,-35,0],t:7,n:16,x:-90,y:-10,h:70,w:.8,r:.8}, // 기어와 연달아 물기
  r_witch:{o:[0,-20,20,-40,40],t:4,n:30,x:260,y:-140,alt:1,w:.55,r:.9},    // 박쥐가 양옆에서 덮침
  r_neon:{o:[-240,-160,-80,0,80,160,240],t:4,n:4,x:0,w:.65,r:.6},     // 가로로 훑는 레이저
  r_kraken:{o:[-180,-90,0,90,180],t:8,n:20,x:-220,y:-20,w:.85,r:1.15},// 옆에서 밀려오는 해일
  r_sakura:{o:[0,0,0],t:14,n:7,x:300,y:-260,alt:1,w:.75,r:.85},       // 교차 참격 3연
  r_grave:{o:[-100,100,-50,50,0],t:6,n:52,x:0,y:-240,h:-60,w:.85,r:1},// 느리게 떠내려오는 망령
  r_ruins:{o:[-240,160,-80,240,0,-160,80],t:3,n:24,x:-260,y:0,h:220,w:.55,r:.7}, // 뛰어드는 거미 떼
  r_sky:{o:[-320,-160,0,160,320],t:5,n:18,x:-140,w:.95,r:1.3},        // 최광역 폭풍
  r_reaper:{o:[-60,60,0],t:12,n:18,x:380,y:-30,alt:1,w:1,r:1.15},     // 좌우 낫 + 마무리
  r_blast:{o:[0,-150,150],t:22,n:34,x:0,w:[1.7,.5,.5],r:[1.9,.8,.8]}, // 대폭발 + 여진
  r_burst:{o:[0,-85,85,-175,175],t:0,n:18,fan:1,h:110,w:.9,r:.9},     // 가운데서 꽃처럼 퍼짐
  r_star:{o:[-170,60,-60,170,0],t:9,n:20,x:-360,w:1,r:1},             // 비스듬한 유성우
  r_barrage:{o:[-240,-180,-120,-60,0,60,120,180,240],t:5,n:12,x:-60,w:.55,r:.8}, // 융단 폭격
};
// 🥊 난전 궁극기 피해 보정: 특성마다 '전부 맞았을 때' 합계가 20~230으로 들쭉날쭉했어요 (체력 300 기준 너무 약함) → 약한 특성일수록 더 크게 올려서 대략 150 안팎으로 맞춰요 (이미 센 모래 · 폭풍(스카이) · 네온은 그대로)
const ULT_BRAWL_BOOST = { r_grove: 6.5, r_sand: 2, r_glacier: 5.5, r_flame: 7, r_storm: 5.5, r_steel: 1.7, r_abyss: 4, r_serpent: 6.5, r_witch: 4, r_neon: 2.5, r_kraken: 4, r_sakura: 1.4, r_grave: 3.5, r_ruins: 28, r_sky: 2, r_reaper: 3.5, r_blast: 2, r_burst: 5, r_star: 5.5, r_barrage: 8 };
// 💪 2차 보정: 예전 값은 '모든 포탄이 다 맞았을 때 합계'만 맞췄어서, 넓게 퍼진 궁극기(포탄이 여럿이고 서로 멀리 떨어진 것)는 한 명이 한두 발만 맞아 평타보다 약했어요
//    → 이제 '한 명이 범위 안에서 실제로 맞는 평균 피해'가 약 60~70, 가장 아프게 맞으면 약 90 안팎이 되게 맞췄어요 (원래 세던 철퇴 · 칼날 · 폭발은 그대로 · 평타 10~56 보다 확실히 세요)
// 🎯 조준 중 예상 범위: 요청한 사람에게만 보내요 (게임 상태는 바꾸지 않아요)
function ultSpots(g, i, angle, power, loose, byFlight) {   // 궁극기가 떨어질 지점들 + 각 범위(반경) 계산 — 미리보기와 난전 궁극기 표식이 같은 계산을 써요 (loose: 탄도가 다른 탱크도 기본 포물선으로 어림해요)
  const p = g.players[i], uid = brTrait(p) || (loose ? 'r_star' : null);
  if (!uid || !p.mods || !p.mods.relic || !p.mods.relic[0]) return null;
  const P = ULT_PAT[uid] || ULT_PAT.r_star, kind = p.mods.relic[0] === 'laser' ? 'sniper' : p.mods.relic[0], M = p.mods, ang = Math.min(180, Math.max(0, +angle || 0)), pw = Math.min(100, Math.max(10, +power || 10));
  let pt;
  if (isBr(g) && !byFlight) pt = Math.round(Math.max(2, Math.min(W - 3, p.x + (ang <= 90 ? 1 : -1) * ultDist(pw))));   // 🎯 난전: 포물선 계산 없이 '파워 = 내 탱크에서 떨어진 거리'로 곧장 정해요 (각도는 왼쪽/오른쪽만 결정) → 어디에 떨어질지 쉽게 짐작돼요
  else {
    const was = g._sim; let s;
    try { g._sim = true; s = p.tank === 'laser' ? laserFlight(g, i, ang) : flight(g, i, ang, pw, p.shell && SHELL[p.shell] ? p.shell : SHELL[p.tank] ? p.tank : 'basic'); } finally { g._sim = was; }
    pt = (s.impact || s.path[s.path.length - 1])[0];
  }
  return { uid, pt, ang, ...ultSpotsAt(g, i, uid, pt, ang) };
}
function ultSpotsAt(g, i, uid, pt, ang) {   // 착탄 x(pt)가 정해지면 궁극기가 떨어질 지점 + 반경 — 조준 미리보기 · 난전 표식 · 어드벤처 발사 직후 영역 공개가 모두 같은 계산을 써요
  const p = g.players[i], P = ULT_PAT[uid] || ULT_PAT.r_star, kind = p.mods.relic[0] === 'laser' ? 'sniper' : p.mods.relic[0], M = p.mods;
  const dir = ang <= 90 ? 1 : -1, at = v => Array.isArray(v) ? v : [v], extra = Math.min(4, M.ultN | 0);
  const spots = P.o.concat([-90, 90, -200, 200].slice(0, extra)).map((off, n) => ({ x: Math.round(Math.max(2, Math.min(W - 3, pt + off * dir * K))),
    rad: Math.round((n === 0 || (uid === 'r_abyss' && n < 3)) && kind === 'gravity' ? GRAV_R * M.rad : n === 0 && kind === 'electro' ? ELEC_R * M.area : kind === 'sniper' ? SNIPER_HIT * M.hitr + 24 : SHELL[kind].rad * M.rad * (at(P.r)[n] || at(P.r)[at(P.r).length - 1]) * ultArea(g, kind) + 25) }));
  return { extra, spots };
}
function ultPreview(g, i, angle, power) {
  const p = g && g.players[i];
  if (!p || !brTrait(p) || g.turn !== i || g.busy || g.winner !== -1 || p.hp <= 0 || (p.ult || 0) < 100 || !(g.adv || isBr(g))) return null;
  const brawl = isBr(g);   // 난전은 발사할 때도 같은 계산(loose)으로 표식을 남기니까 탄도가 다른 탱크도 미리 보여줘요
  if (!brawl && ['rail', 'plasma', 'echo', 'escalation'].includes(p.tank)) return null;   // 탄도가 다른 탱크는 미리보기를 생략해요
  const v = ultSpots(g, i, angle, power, brawl); if (!v) return null;
  return { type: 'ultpv', uid: v.uid, spots: v.spots };
}
// 🥊 난전 궁극기: 쏘는 순간 터지지 않아요 — 범위가 표시되고, 쏜 사람의 '다음 차례가 시작될 때' 떨어져요 (그 사이에 다른 사람들이 한 차례씩 움직여서 피할 수 있어요)
const ULT_PRE_MS = 3000;   // 🎬 작은 궁극기: 범위가 천천히 펼쳐지는 시간(화면의 ULT_REVEAL_MS 2.4초) + 다 펼쳐진 범위를 보여주는 여유 → 그 뒤에 발동해요
const ULT_DOOM_MS = 2900;   // 🐢 넓은 궁극기: 표식이 천천히 펼쳐지는 연출 길이 (ULT_REVEAL_MS 2.4초보다 길어야 다 펼쳐진 뒤에 차례가 넘어가요)
const ULT_DMIN = 250, ULT_DMAX = 2600;   // 🎯 난전 궁극기 거리: 파워 10 → 250px, 파워 100 → 2600px (그 사이는 곧게 비례) — 화면의 같은 이름 상수와 값이 같아야 해요
const ultDist = pw => ULT_DMIN + (Math.min(100, Math.max(10, +pw || 10)) - 10) / 90 * (ULT_DMAX - ULT_DMIN);
const ULT_BRAWL_AREA = 1.25;   // 💥 피하기 쉬웠어요: 난전의 일반 포탄형 궁극기는 범위(피해 반경)가 25% 더 넓어요 (중력 · 전기 · 저격 궁극기는 원래 범위 그대로)
const ultArea = (g, kind) => isBr(g) && kind !== 'gravity' && kind !== 'electro' && kind !== 'sniper' ? ULT_BRAWL_AREA : 1;
const ULT_ZONE_SLOW = 1;   // (범위를 상대가 볼 수 없게 되어서 '범위 안 이동력 2배'는 꺼 뒀어요 — 보이지 않는 곳에서 몰래 느려지면 억울해요. 다시 켜려면 2)
// 예전 설명:    // 🪤 다른 사람이 걸어 둔 궁극기 범위 안에서는 이동력이 2배로 빨리 닳아요 (걸어서 빠져나가기가 훨씬 어려워져요)
const inDoom = (g, i, x) => isBr(g) && !!g.ultDoom && g.ultDoom.some(m => m.by !== i && g.players[m.by] && g.players[m.by].hp > 0 && m.spots.some(z => Math.abs(z.x - x) < z.rad + 25));
const ULT_INSTANT_R = 112;   // ⚡ (범위가 25% 넓어진 만큼 90 → 112)    // ⚡ 범위가 이만큼(가장 큰 착탄 반경) 이하로 작은 궁극기는 표식 없이 쏘자마자 바로 떨어져요 (넓은 궁극기만 예고 후 다음 차례에 떨어져요)
// 🕳 범위가 넓어도 중간중간 빈 곳(떨어지는 지점 사이 틈)이 있으면 예고 없이 바로 발동해요 (틈이 많아 피할 곳이 있어서 예고까지 줄 필요가 없어요)
function ultHasGaps(spots) {
  if (!spots || spots.length < 2) return false;
  const iv = spots.map(z => [z.x - z.rad, z.x + z.rad]).sort((p, q) => p[0] - q[0]);
  let end = iv[0][1];
  for (let k = 1; k < iv.length; k++) { if (iv[k][0] > end + 20) return true; end = Math.max(end, iv[k][1]); }
  return false;
}
function ultCastMsg(r, i, pub, spots) {   // 🙈 범위(spots)는 쏜 사람에게만 보내요: 상대는 궁극기가 실제로 떨어질 때(shot 메시지)에야 범위를 보게 돼요 (화면에서만 숨기면 개발자 도구로 보이니까 아예 보내지 않아요)
  r.slots.forEach((s, k) => s && send(s.ws, k === i ? { ...pub, spots } : pub)); if (r.watch) r.watch.forEach(w => send(w, pub));
}
function ultCast(r, g, i, ang, pw) {
  const v = ultSpots(g, i, ang, pw, true, isBot(r, i)); g._noCharge = false;   // 봇은 포탄이 날아가 닿는 곳(포물선)으로 조준하니까 예전 방식 그대로 계산해요
  if (!v) return false;
  if (Math.max(...v.spots.map(s => s.rad)) <= ULT_INSTANT_R || ultHasGaps(v.spots)) {   // 📏 범위가 작으면 예고 없이 바로 발동: 지금 곧장 떨어뜨리고 이번 차례로 끝나요
    g.ultRain = { i, angle: v.ang, pt: v.pt, ex: v.extra, inst: true }; g.busy = true;
    // 🎬 쏘자마자 우르르 떨어지면 정신없어서: 범위를 먼저 잠깐 보여주고(ULT_PRE_MS) 그 뒤에 떨어뜨려요 (차례는 그대로 이번 차례로 끝나요)
    clearTimeout(g.busyTimer);
    ultCastMsg(r, i, { type: 'ultcast', by: i, uid: v.uid, ms: ULT_PRE_MS, pre: true, state: snapshot(r) }, v.spots);
    g.busyTimer = setTimeout(() => resolveShot(r, g), ULT_PRE_MS + 300);   // resolveShot 이 대기 중인 궁극기를 떨어뜨려요 (실패하면 그냥 차례를 넘겨요)
    return true;
  }
  g.ultDoom = (g.ultDoom || []).filter(m => m.by !== i).concat({ by: i, uid: v.uid, ang: v.ang, pt: v.pt, ex: v.extra, spots: v.spots });
  g.busy = true; clearTimeout(g.busyTimer); g.busyTimer = setTimeout(() => resolveShot(r, g), ULT_DOOM_MS + 400);
  ultCastMsg(r, i, { type: 'ultcast', by: i, uid: v.uid, ms: ULT_DOOM_MS, state: snapshot(r) }, v.spots);
  return true;
}
function doomTick(r, g) {   // 차례가 넘어온 직후: 이 사람이 걸어 둔 궁극기가 있으면 지금 떨어뜨려요 (연출이 끝나면 이어서 이 사람의 차례가 시작돼요)
  if (!isBr(g) || !g.ultDoom || !g.ultDoom.length || g.winner !== -1) return false;
  g.ultDoom = g.ultDoom.filter(m => { const q = g.players[m.by]; return q && q.on && q.hp > 0; });   // 쓰러졌거나 나간 사람의 궁극기는 사라져요
  const k = g.ultDoom.findIndex(m => m.by === g.turn); if (k < 0) return false;
  const m = g.ultDoom.splice(k, 1)[0];
  g.ultRain = { i: m.by, angle: m.ang, pt: m.pt, ex: m.ex, doom: true }; g.busy = true; g.doomLive = true;
  if (ultRain(r, g)) return true;
  g.busy = false; g.doomLive = false; return false;
}
function doomDone(r, g) {   // 터진 궁극기의 연출이 끝났어요 → 차례를 넘기지 않고 이어서 이 사람의 차례를 진행해요
  if (r.game !== g || !g.busy || g.phase === 'augment' || g.phase === 'swap' || g.phase === 'trait') return;
  g.doomLive = false; endBusy(g); g.shotSeq = (g.shotSeq | 0) + 1;
  reflowPools(g);
  if (g.winner !== -1) return;
  afterShot(r, g, true);
}
function ultRain(r, g) {
  const { i, pt, angle, ex, doom, inst } = g.ultRain, p = g.players[i], tr = ultKind(p); g.ultRain = null;   // doom: 🥊 난전에서 미리 걸어 둔 궁극기가 지금 떨어져요 (ex: 걸어 둘 때의 포화 사격 수)
  if (!tr || p.hp <= 0 || g.winner !== -1) return false;
  toRoom(r, snapshot(r));   // 첫 발의 결과를 먼저 보여줘요
  const kind = tr === 'laser' ? 'sniper' : tr, shells = [], wells = []; let grav = null, zone = null;
  g.bossAcc = {}; if (doom || inst) g.ultAcc = {}; g._noCharge = true; g._cr = [];
  try {
    const uid = brTrait(p), P = ULT_PAT[uid] || ULT_PAT.r_star, dir = angle <= 90 ? 1 : -1, pick = (v, n) => Array.isArray(v) ? v[n] || v[v.length - 1] : v;
    const extra = ex != null ? ex : Math.min(4, (p.mods && p.mods.ultN) | 0);   // ⚡ 포화 사격
    const spiderAim = {};
    P.o.concat([-90, 90, -200, 200].slice(0, extra)).forEach((off, n) => {
      let x = Math.max(2, Math.min(W - 3, pt + off * dir * K));
      if (uid === 'r_ruins' && kind !== 'gravity' && kind !== 'electro') {   // 🕷️ 기계 거미: 범위 안에 있는 상대를 알아보고 그 자리로 뛰어들어요 (같은 상대에게만 몰리지 않게 덜 노린 상대를 먼저 골라요)
        const rr = SHELL[kind].rad * ((p.mods && p.mods.rad) || 1) * pick(P.r, n) * ultArea(g, kind) + 25;
        const cand = g.players.map((q, k) => ({ q, k })).filter(({ q, k }) => k !== i && !isAlly(g, i, k) && q && q.on && q.hp > 0 && Math.abs(q.x - x) <= rr)
          .sort((u, v) => (spiderAim[u.k] || 0) - (spiderAim[v.k] || 0) || Math.abs(u.q.x - x) - Math.abs(v.q.x - x))[0];
        if (cand) { spiderAim[cand.k] = (spiderAim[cand.k] || 0) + 1; x = Math.max(2, Math.min(W - 3, Math.round(cand.q.x))); }
      }
      const y = g.terrain[Math.floor(x)], w8 = n * P.t + (uid === 'r_burst' && n ? 16 : 0), len = w8 + P.n;
      const side = P.alt ? (n % 2 ? -1 : 1) : 1;
      const sx = P.fan ? pt - x : P.x * dir * side * K, sy = P.fan ? (n ? -150 : -y - 80) : P.y != null ? P.y : -y - 80;
      const s = { w8, path: Array.from({ length: len + 1 }, (_, k) => { const q = Math.max(0, (k - w8) / P.n); return [x + sx * (1 - q), y + sy * (1 - q) - Math.sin(Math.PI * q) * (P.h || 0)]; }), impact: [x, y] };
      const d = Math.round(len * 1000 / 60 / (FMAP.SHOT_SPEED * FMAP.ultAnim(uid))) + 300;
      if (kind === 'gravity' && uid === 'r_abyss' && n < 3) { wells.push(gravityWell(g, i, s.impact, n ? .5 : 1)); explode(g, i, s.impact, 'basic', d, (isBr(g) ? ULT_MUL_BRAWL * (ULT_BRAWL_BOOST[uid] || 1) : ULT_MUL) * ((p.mods && p.mods.ultMul) || 1) * pick(P.w, n)); }   // 🌀 특이점 붕괴: 세 곳에 블랙홀 + 폭발
      else if (kind === 'gravity' && uid !== 'r_abyss' && !grav) grav = gravityWell(g, i, s.impact);
      else if (kind === 'electro' && !zone) zone = zoneRun(g, i, s.impact, 0, kind);
      else explode(g, i, s.impact, kind === 'gravity' || kind === 'electro' ? 'basic' : kind, d, (isBr(g) ? ULT_MUL_BRAWL * (ULT_BRAWL_BOOST[uid] || 1) : ULT_MUL) * ((p.mods && p.mods.ultMul) || 1) * pick(P.w, n), pick(P.r, n) * ultArea(g, kind));
      const M = p.mods || {};
      s.rad = Math.round((n === 0 || (uid === 'r_abyss' && n < 3)) && kind === 'gravity' ? GRAV_R * M.rad : n === 0 && kind === 'electro' ? ELEC_R * M.area : kind === 'sniper' ? SNIPER_HIT * M.hitr + 24 : SHELL[kind].rad * M.rad * pick(P.r, n) * ultArea(g, kind) + 25);
      shells.push(s);
    });
  } finally { g._noCharge = false; }
  if (wells.length) {
    grav = wells[0]; const mv = new Map();
    wells.forEach(w => w.moves.forEach(m => { const o = mv.get(m.i); if (o) o.x1 = m.x1; else mv.set(m.i, { ...m }); }));
    grav.moves = [...mv.values()]; grav.extra = wells.slice(1).map(w => ({ ...w, moves: [] }));
  }
  if (g.fires.length) startBurn(r);
  const ms = Math.max(...shells.map(s => s.path.length)) * 1000 / 60 / (FMAP.SHOT_SPEED * FMAP.ultAnim(brTrait(p))) + 2000 + (grav ? GRAV_MS : 0) + (zone ? zone.ms + 300 : 0);
  clearTimeout(g.busyTimer);   // 1막에서 걸어 둔 예비 타이머가 남아 있으면 2막 포탄이 떨어지는 중에 차례/결과가 먼저 처리돼요
  if (!checkEnd(r, ms - 2000)) g.busyTimer = setTimeout(() => resolveShot(r, g), ms);
  toRoom(r, { type: 'shot', by: i, angle, kind, uid: brTrait(p), shells, grav, zone, icpt: [], el: null, beam: 1, ult: true, rain: true, inst: !!inst, cr: g._cr, state: snapshot(r) }); g._cr = null;   // state: 포탄이 다 떨어진 뒤에 적용될 결과 (승패 포함)
  return true;
}
function doFire(r, i, angle, power, useSup, auto, useUlt) {
  const g = r.game;
  if (!g || g.phase === 'order' || g.winner !== -1 || g.busy || g.turn !== i || g.players[i].hp <= 0) return false;
  if (!auto) g.players[i].afk = 0;   // ⏱ 직접 쏘면 자리 비움 기록이 지워져요
  const sup = !!(useSup && g.players[i].sup);   // 보급탄을 쓰기로 했고 실제로 갖고 있을 때
  if (g.mode === 'ap' && (g.players[i].ap || 0) < AP_SHOT) return false;   // ⚡ 사격은 행동력 2
  if (g.mode === 'glitch' && !useSup) { fzGrant(g); if (!g.fz || !g.fz.pick) { if (!auto && !isBot(r, i)) return false; fzSet(g, i, fzBotPick(g.fz.offer)); } }   // ⚠ 시스템:오류: 두 장을 골라야 쏠 수 있어요
  if (g.players[i].tank === 'rail' && (g.players[i].charge || 0) < 1 && !sup && g.mode !== 'glitch') return false;   // 레일건은 최소 1번 충전해야 발사할 수 있어요
  g.players[i].shotN = (g.players[i].shotN || 0) + 1; g.bossAcc = {};   // 🛡️ 보스 보호막은 쏠 때마다 새로   // ⏳ 지구전 교리: 이번 판에서 쏜 횟수
  if (g.mode === 'bomb') g.bombHits = new Set();   // 폭탄 돌리기: 이번 발사로 맞은 탱크만 세요 (불길 같은 지난 효과는 빼요)
  if (g.mode === 'ap') g.players[i].ap -= AP_SHOT;
  const railAim = g.mode !== 'glitch' && (g.players[i].tank === 'rail' || g.players[i].tank === 'plasma' || g.players[i].tank === 'echo' || g.players[i].tank === 'escalation');   // 레일건·플라즈마는 수평 아래로도 조준 가능
  const pm = g.players[i].mods;
  let ang = Math.min(railAim ? 180 - RAIL_AIM_MIN : 180, Math.max(railAim ? RAIL_AIM_MIN : 0, +angle || 0)), pw = Math.min(100, Math.max(10, +power || 10));
  if (pm.hiAngle) ang = Math.min(110, Math.max(70, ang));                                   // 저주 '강제 고각': 70°~110°
  if (pm.shaky || (isBr(g) && stAim(g.players[i]))) pw = Math.min(100, Math.max(10, pw * (1 + (Math.random() * 2 - 1) * SHAKY)));   // 저주 '떨리는 손'
  if (isBr(g)) pw = Math.min(100, Math.max(10, pw * stMul(g.players[i], 'pw')));   // 🔧 합선 · 🍃 역풍: 발사 파워 감소
  if (g.players[i].dbl) { g.players[i].dbl = false; g.players[i].dblLive = true; }   // 피해 2배 사용: 이번 발사에만 적용돼요
  const BP = g.players[i], SG = !sup && BP.boss && BP.boss.sig && BOSS_SIG[BP.boss.sig];
  g.afx = [];   // ⚔️ 이번 발사에서 생긴 치명타 · 회피 · 반사 · 흡혈 문구
  if (SG) {   // 💥 보스 고유 필살기: 포탄 대신 전장 자체를 공격해요
    const msg = castUlt(r, g, i); BP.boss.sig = null; if (g.afx.length) msg.afx = g.afx; g.afx = null; toRoom(r, msg); return true;
  }
  if (isBr(g)) brawlTrait(g, i);   // 🥊 난전: 안 고르고 쏘면 무작위 특성
  const ult = (!!useUlt || (isBr(g) && isBot(r, i))) && (!!g.adv || isBr(g)) && (g.players[i].ult || 0) >= 100 && !!ultKind(g.players[i]) && !(isBr(g) && stSum(g.players[i], 'seal'));   // 🕳️ 공허 봉인: 궁극기를 못 써요
  if (ult) {   // ⚡ 궁극기 발동: 게이지 비우기 (잔열 증강이면 일부 유지) · 재생의 비 증강이면 체력 회복
    const up = g.players[i], um = up.mods || {}; up.ult = Math.round(100 * (um.ultKeep || 0)); g._noCharge = true; g.ultAcc = {};
    if (um.ultHeal && up.hp > 0) { up.hp = Math.min(up.maxHp, up.hp + um.ultHeal); up.lastHp = Math.max(up.lastHp || 0, up.hp); }
    if (isBr(g) && ultCast(r, g, i, ang, pw)) { g.afx = null; return true; }   // 🥊 난전: 바로 터뜨리지 않고 범위만 표시해요 → 내 다음 차례가 시작될 때 떨어져요 (그 전에 다른 사람들이 피할 수 있어요)
  }
  g._cr = [];
  const msg = sup ? fireSup(r, i, ang, pw) : fire(r, i, ang, pw); g._noCharge = false;
  if (msg) msg.cr = g._cr; g._cr = null;
  if (ult && msg && msg.shells && msg.shells.length) { const s = msg.shells.find(x => x.impact) || msg.shells[0]; g.ultRain = { i, angle: ang, pt: (s.impact || s.path[s.path.length - 1])[0] }; msg.ult = true;
    try { const uid = brTrait(g.players[i]); if (uid) msg.uz = { uid, spots: ultSpotsAt(g, i, uid, g.ultRain.pt, ang).spots }; } catch (e) {} }   // 📏 첫 탄이 날아가는 동안 궁극기가 떨어질 영역을 미리 보여줘요 (착탄하면 그 자리에서 발동)
  if (msg && g.afx && g.afx.length) msg.afx = g.afx; g.afx = null;
  toRoom(r, msg);
  return true;
}
function orderFire(r, i, angle, power) {   // 순서 정하기 조준 확정
  const g = r.game;
  if (!g || g.phase !== 'order' || g.winner !== -1 || !g.players[i].on || g.players[i].hp <= 0 || g.oshots[i] || Date.now() < g.orderGoAt - 400) return false;
  g.oshots[i] = { angle: Math.min(180, Math.max(0, +angle || 0)), power: Math.min(100, Math.max(10, +power || 10)) };
  toRoom(r, { type: 'ofired', i });
  if (allFired(g)) resolveOrder(r, g);
  return true;
}
const ADV_RR = 1;   // 🎲 웨이브·어드벤처: 증강 화면마다 다시 뽑기 1번
function rerollAug(r, i) {
  const g = r.game, p = g && g.players[i];
  if (!g || !g.wv || g.phase !== 'augment' || !g.offers || !g.offers[i] || !g.offers[i].length || g.picks[i] || !p || (g.rr && g.rr[i] || 0) <= 0) return;
  g.rr[i]--;
  const old = new Set(g.offers[i]); let o = offerFor(g, p);
  for (let k = 0; k < 6 && o.some(id => old.has(id)); k++) { const n = offerFor(g, p); if (n.filter(id => !old.has(id)).length > o.filter(id => !old.has(id)).length) o = n; }
  g.offers[i] = o;
  const sl = r.slots[i]; sl && send(sl.ws, { type: 'augReroll', offers: o, lvs: o.map(id => FAUG.levelOf(p.aug, id) + 1), rr: g.rr[i], cap: advCap(g) });
}
function pickAug(r, i, id) {   // 증강 선택
  const g = r.game;
  const sub = FAUG.byId[id] && FAUG.byId[id].sub;   // 🔮 원소 각인: 카드 안에서 고른 원소(el_*)로 받아요
  if (sub && g && g.offers && (g.offers[i] || []).includes(sub)) { if (g.phase !== 'augment' || g.picks[i]) return false; g.picks[i] = id; toRoom(r, { type: 'augpicked', i }); if (allPicked(g)) finishAugment(r, g); return true; }
  if (FAUG.SUBS[id]) { const vs = FAUG.SUBS[id]; if (g && g.offers && (g.offers[i] || []).includes(id) && g.phase === 'augment' && !g.picks[i]) { g.picks[i] = vs[Math.floor(Math.random() * vs.length)]; toRoom(r, { type: 'augpicked', i }); if (allPicked(g)) finishAugment(r, g); return true; } return false; }   // 원소를 안 고르고 카드만 고르면(AI 등) 무작위 원소
  if (!g || g.phase !== 'augment' || !g.offers || g.picks[i] || !(g.offers[i] || []).includes(id)) return false;
  g.picks[i] = id; toRoom(r, { type: 'augpicked', i });
  if (allPicked(g)) finishAugment(r, g);
  return true;
}

// ===== 솔로 모드 AI: bot.js (쉬움 · 보통 · 어려움 · 엑스퍼트 · 인세인 · 임파서블) =====
const BOT = require('./bot.js')({ FMAP, FAUG, SHELL, mortarDmg, flight, laserFlight, plasmaCone, echoCone, bumperFlight, splitFlight, burstFlight: (g, i, a, pw) => splitFlight(g, i, a, pw, BURST_CFG), zoneRun, dmgAt, tankY, isAlly, onIce, RAIL_LV, RAIL_MAX, RAIL_AIM_MIN,
  W, STEP, MAX_CLIMB, HIT_R, DIRECT, GRAV_R, GRAV_DMG, SNIPER_HIT, PIERCE_HIT, FIRE_R, FROST_R, WATER_R, CARPET_SPREAD, CARPET_GRAZE, ICE_FUEL, ICE_GAP,
  doMove, doCharge, doFire, orderFire, pickAug, isBot, orderCtx, fzAim });
const LEVELS = BOT.LEVELS;
const botName = (slot, level) => level;   // AI 이름 = 난이도 영어 이름 (easy · normal · hard · expert · insane · impossible)
function nameBots(r) {   // 같은 난이도 AI 가 여럿이면 두 번째부터 번호를 붙여요 (insane · insane 2 · insane 3)
  const seen = {};
  r.slots.forEach(sl => { if (!sl || !sl.bot) return; const n = (seen[sl.level] = (seen[sl.level] || 0) + 1); sl.name = n > 1 ? `${sl.level} ${n}` : sl.level; });
}
function addBot(r, level) {   // 빈 자리에 AI 를 앉혀요 (난이도를 모르면 보통)
  const i = r.slots.indexOf(null); if (i < 0) return;
  const lv = LEVELS[level] ? level : 'normal', used = r.slots.filter(Boolean).map(s => s.icon), pool = ICONS.filter(c => !used.includes(c));
  const t0 = r.slots.filter(s => s && s.team === 0).length, t1 = r.slots.filter(s => s && s.team === 1).length;
  r.slots[i] = { ws: null, bot: true, level: lv, name: botName(i, lv), icon: (pool.length ? pool : ICONS)[Math.floor(Math.random() * (pool.length || ICONS.length))], team: t0 <= t1 ? 0 : 1, tank: 'random' };
  nameBots(r);
}

// ===== 웨이브 서바이벌 (솔로 전용) =====
// 한 웨이브 = AI 와의 한 판. AI 를 모두 쓰러뜨리면 증강을 하나 더 고르고(웨이브 시작 때) 체력을 조금 회복한 채 더 강한 AI 가 몰려와요. 내가 쓰러지면 끝 — 끝까지 깬 웨이브 수가 기록이에요.
// 웨이브가 오를수록: AI 수는 3웨이브마다 +1 (최대 5명) · 난이도는 2웨이브마다 한 단계씩 (쉬움 → 임파서블)
const BOT_WAVE_HP = 30;   // 웨이브 서바이벌: AI 탱크의 체력 (플레이어는 100) — 기본탄 17 은 2방 · 광폭탄 38 / 고폭탄 40 은 1방이면 쓰러져요
const WAVE_LV = ['easy', 'normal', 'hard', 'expert', 'insane', 'impossible'], WAVE_SHOW_MS = 3800, WAVE_HEAL = 0.4;   // WAVE_HEAL: 웨이브 사이에 회복하는 체력 비율 (최대 체력 기준)
const waveSpec = n => ({ cnt: Math.min(MAX - 1, 1 + Math.floor((n - 1) / 3)), lv: WAVE_LV[Math.min(WAVE_LV.length - 1, Math.floor((n - 1) / 2))] });
function waveBots(r) {   // 이번 웨이브의 AI 로 자리를 새로 채워요
  r.slots.forEach((s, i) => { if (s && s.bot) r.slots[i] = null; });
  if (r.wave.adv) return advBots(r);
  const sp = waveSpec(r.wave.n);
  for (let k = 0; k < sp.cnt; k++) addBot(r, sp.lv);
}
// ===== 🗺️ 어드벤처 (솔로): 챕터마다 스테이지 5개 — 1~4 는 몹 전투(그중 한 곳은 보상), 5 는 거대 보스 · 보스를 잡으면 더 강한 다음 챕터가 끝없이 이어져요 =====
// 웨이브 서바이벌의 구조(증강·체력 이어받기, 클리어 연출)를 그대로 쓰고, 스테이지 종류·보상·보스만 얹었어요
const ADV_LV = ['easy', 'normal', 'hard', 'expert', 'insane', 'impossible'];
const ADV_MOB_HP = c => 30 + 12 * (c - 1);   // 몹 체력: 챕터마다 +12
const ADV_BOSS_HP = c => c === 1 ? 210 : 280 + 170 * (c - 1);   // 첫 보스는 특히 가볍게   // 보스 체력 (여기에 내 증강·유물 수만큼 더 단단해져요 → advSetup)
const ADV_BOSS_SIZE = 2;   // 보스는 두 배 크기 (맞는 판정도 두 배)
const BOSSES = [   // 🗺️ 테마별 보스 (챕터 순서 · 12챕터마다 한 바퀴 · 돌 때마다 더 강해져요) · pats: 차례마다 바뀌는 공격 패턴 [탄 종류, 이름] · relic: 쓰러뜨리면 얻는 유물
  { name: '숲의 수호자',   icon: '🌳', col: '#6dff9a', th: 'meadow', ab: 'grove', relic: 'r_grove',   pats: [['cactus', '가시 덩굴'], ['homing', '벌떼 추적'], ['water', '이슬 폭우']] },
  { name: '모래 폭군',     icon: '🦂', col: '#ffc24d', th: 'desert', ab: 'sand', relic: 'r_sand',    pats: [['mortar', '모래 포격'], ['splitter', '독침 분열'], ['explosive', '사막 폭발']] },
  { name: '유적의 뱀신',   icon: '🐍', col: '#3dffb0', th: 'jungle', ab: 'serpent', relic: 'r_serpent', pats: [['homing', '뱀의 추적'], ['cactus', '독니 가시'], ['pierce', '유적 관통'], ['splitter', '석상 붕괴']] },
  { name: '빙하 거인',     icon: '🧊', col: '#a8e6ff', th: 'snow',   ab: 'glacier', relic: 'r_glacier', pats: [['frost', '눈보라'], ['heavy', '빙하 낙하'], ['sniper', '얼음 창']] },
  { name: '화염 군주',     icon: '🔥', col: '#ff6a3d', th: 'lava',   ab: 'flame', relic: 'r_flame',   pats: [['incendiary', '화염 비'], ['mortar', '용암 박격'], ['cluster', '불꽃 산탄']] },
  { name: '늪지 마녀',     icon: '🧙', col: '#a6ff3d', th: 'swamp',  ab: 'witch', relic: 'r_witch',   pats: [['water', '독물 투척'], ['shadow', '독안개'], ['vampire', '생명 흡수'], ['bumper', '튀는 두꺼비']] },
  { name: '폭풍 전함',     icon: '⚡', col: '#7df3ff', th: 'storm',  ab: 'storm', relic: 'r_storm',   pats: [['electro', '뇌전 폭풍'], ['splitter', '분열 기뢰'], ['sniper', '정밀 저격'], ['bumper', '튕기는 포탄']] },
  { name: '강철 거신',     icon: '🗿', col: '#c9d3f2', th: 'steel',  ab: 'steel', relic: 'r_steel',   pats: [['heavy', '대지 강타'], ['cluster', '집중 포화'], ['explosive', '고폭 일격']] },
  { name: '네온 군단장',   icon: '🤖', col: '#ff3dd8', th: 'neon',   ab: 'neon', relic: 'r_neon',    pats: [['laser', '네온 레이저'], ['cluster', '미사일 포화'], ['bumper', '드론 튕김'], ['sniper', '조준 사격']] },
  { name: '심연의 포대',   icon: '🕳️', col: '#b98cff', th: 'abyss',  ab: 'abyss', relic: 'r_abyss',   pats: [['gravity', '심연 붕괴'], ['laser', '심연 광선'], ['shadow', '그림자 장막'], ['homing', '추적 탄두']] },
  { name: '심해의 크라켄', icon: '🐙', col: '#2e8bff', th: 'deep',   ab: 'kraken', relic: 'r_kraken',  pats: [['water', '먹물 해일'], ['grinder', '촉수 휘두르기'], ['swap', '소용돌이'], ['gravity', '심해 압력']] },
  { name: '별의 사신',     icon: '🌙', col: '#ff7ad9', th: 'night',  ab: 'reaper', relic: 'r_reaper',  pats: [['shadow', '월식'], ['laser', '별똥 광선'], ['vampire', '영혼 수확'], ['homing', '유성 추적']] },
  { name: '벚꽃 무사',     icon: '⚔️', col: '#ff8ac8', th: 'sakura', ab: 'sakura', relic: 'r_sakura', pats: [['sniper', '벚꽃 일섬'], ['cluster', '꽃잎 난무'], ['homing', '제비 베기'], ['pierce', '관통 찌르기']] },
  { name: '망령 기사',     icon: '👻', col: '#8affd0', th: 'grave',  ab: 'ghost', relic: 'r_grave',   pats: [['shadow', '망령의 손'], ['vampire', '영혼 흡수'], ['homing', '도깨비불'], ['gravity', '무덤 끌어당김']] },
  { name: '기계 거미',     icon: '🕷️', col: '#ffb35a', th: 'ruins',  ab: 'spider', relic: 'r_ruins',  pats: [['cluster', '지뢰 투하'], ['laser', '레이저 조준'], ['grinder', '톱날 다리'], ['explosive', '자폭 드론']] },
  { name: '천공의 수호상', icon: '🏛️', col: '#ffe6a0', th: 'sky',    ab: 'sky', relic: 'r_sky',       pats: [['mortar', '천공 포격'], ['laser', '빛의 창'], ['bumper', '구름 튕김'], ['heavy', '석상 낙하']] },
];
const BOSS_BY = Object.fromEntries(BOSSES.map(b => [b.name, b]));
function advBossIdx(W, c) {   // 챕터 c 의 보스 번호: 첫 챕터부터 무작위 순서 · 보스를 다 잡으면 새로 섞어요
  const L = Math.floor((c - 1) / BOSSES.length); W.bo = W.bo || {};
  if (!W.bo[L]) { const a = [...Array(BOSSES.length).keys()]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } W.bo[L] = a; }
  return W.bo[L][(c - 1) % BOSSES.length];
}
function advSpec(r, n) {   // n번째 스테이지: 챕터 c · 챕터 안 번호 s · 종류 (mob / reward / boss)
  const W = r.wave, c = Math.ceil(n / 5), s = (n - 1) % 5 + 1;
  if (W.rw[c] == null) W.rw[c] = 2 + Math.floor(Math.random() * 3);   // 2~4 스테이지 중 한 곳이 보상
  const kind = s === 5 ? 'boss' : s === W.rw[c] ? 'reward' : 'mob', bi = advBossIdx(W, c);
  const boss = kind === 'boss' ? BOSSES[bi].name : null;
  const cth = BOSSES[bi].th, ths = [cth, cth, cth, cth];   // 🗺️ 한 챕터(1~5 스테이지)는 그 챕터 보스의 테마 하나로 · 1챕터부터 보스(=테마) 순서가 무작위
  return { n, c, s, kind, rws: W.rw[c], boss, cb: BOSSES[bi].name, ths, th: cth, loop: Math.floor((c - 1) / BOSSES.length) };
}
function advBots(r) {
  const sp = advSpec(r, r.wave.n), lvi = Math.min(ADV_LV.length - 1, sp.c - 1 + (sp.s >= 3 ? 1 : 0));
  if (sp.kind === 'boss') { addBot(r, ADV_LV[Math.min(ADV_LV.length - 1, sp.c)]); if (sp.c >= 3) addBot(r, ADV_LV[lvi]); return; }   // 보스 (3챕터부터 호위 1명)
  const cnt = Math.min(MAX - 1, 1 + Math.floor((sp.s - 1) / 2) + Math.floor((sp.c - 1) / 2));
  for (let k = 0; k < cnt; k++) addBot(r, ADV_LV[lvi]);
}
function bossMods(p) {   // 보스 능력치: 크기 2배 · 이동 안 함 · 피해는 챕터마다 강해져요
  p.mods.size = ADV_BOSS_SIZE; p.mods.fuel = 0; p.mods.dmg *= p.boss.c === 1 ? .8 : 1 + .12 * (p.boss.c - 1); p.mods.dud = 0;   // 첫 보스는 피해 ×0.8
}
function advSetup(r, g) {
  const sp = advSpec(r, r.wave.n); g.adv = sp; g.omen = null; g.bossPat = null; g.bossKey = null;
  const bots = g.players.map((q, i) => (q.on && isBot(r, i) ? i : -1)).filter(i => i >= 0);
  bots.forEach(i => { const q = g.players[i]; q.baseHp = q.hp = q.maxHp = q.lastHp = ADV_MOB_HP(sp.c); });
  if (sp.kind === 'boss' && bots.length) {
    const i = bots[0], q = g.players[i], B = BOSSES[advBossIdx(r.wave, sp.c)];
    q.fragile = true; q.boss = { name: B.name, icon: B.icon, col: B.col, pats: B.pats, k: 0, c: sp.c, ab: B.ab, tn: 0 };
    const ca = (r.wave.carry && r.wave.carry.aug) || [], pw = 1 + .04 * ca.length + .12 * ca.filter(id => FAUG.byId[id] && FAUG.byId[id].relic).length;   // 내가 강해진 만큼 보스도 단단해져요
    q.baseHp = q.hp = q.maxHp = q.lastHp = Math.round(ADV_BOSS_HP(sp.c) * pw * (1 + .5 * sp.loop)); q.mods = FAUG.calc([]); bossMods(q);
    q.name = `${B.icon} ${B.name}`; if (r.slots[i]) r.slots[i].name = q.name;
    q.tank = B.pats[0][0];
  }
}
const BOSS_ULT = {   // 💥 보스 고유 필살기: [이름, 아이콘, 연출, 반경, 추가 지점, 피해, 지형, 환경]
  grove: ['세계수의 각성', '🌳', 'root', 130, 2, 0.28, 70, ''],
  sand: ['대사구의 삼킴', '🏜️', 'sink', 170, 1, 0.28, -110, 'wind'],
  serpent: ['지하의 대사(大蛇)', '🐍', 'root', 115, 2, 0.28, -60, ''],
  glacier: ['절대영도', '❄️', 'fall', 105, 3, 0.28, 40, 'ice'],
  flame: ['화산 분화', '🌋', 'pillar', 125, 2, 0.28, -50, 'fire'],
  witch: ['역병의 늪', '🧪', 'sink', 145, 2, 0.28, -50, 'water'],
  storm: ['천뢰 낙하', '🌩️', 'bolt', 60, 4, 0.28, -35, 'dark'],
  steel: ['거신의 주먹', '👊', 'fall', 200, 0, 0.34, -100, ''],
  neon: ['궤도 폭격망', '🛰️', 'beam', 50, 4, 0.28, -30, ''],
  abyss: ['특이점 붕괴', '🕳️', 'vortex', 230, 0, 0.3, -90, 'pull'],
  kraken: ['심해 해일', '🌊', 'wave', 185, 2, 0.28, -30, 'water'],
  reaper: ['월식의 처형', '🌘', 'slash', 155, 1, 0.28, 0, 'dark'],
  sakura: ['무명 일섬', '⚔️', 'slash', 75, 3, 0.28, 0, ''],
  ghost: ['백귀야행', '👻', 'vortex', 140, 2, 0.28, 0, 'dark'],
  spider: ['거미 둥지', '🕸️', 'fall', 95, 3, 0.28, 25, ''],
  sky: ['천벌의 기둥', '✨', 'pillar', 90, 2, 0.28, -60, ''],
};
const BOSS_SKILL = {   // 체력 절반 초과일 때의 능력: [이름, 아이콘, 연출, 반경, 추가 지점, 피해, 지형, 환경]
  grove: ['씨앗 비', '🍃', 'rain', 90, 1, .11, 0, ''],
  sand: ['모래 파문', '🟡', 'ring', 115, 1, .11, 0, ''],
  serpent: ['새끼뱀 떼', '🐍', 'crawl', 80, 1, .11, 0, ''],
  glacier: ['서릿발', '❄️', 'ring', 75, 1, .11, 0, ''],
  flame: ['불똥비', '🔥', 'rain', 85, 1, .11, 0, ''],
  witch: ['박쥐 떼', '🦇', 'swarm', 100, 1, .11, 0, ''],
  storm: ['뇌운 방전', '⚡', 'rain', 55, 1, .11, 0, ''],
  steel: ['지면 강타', '🪨', 'ring', 140, 1, .11, 0, ''],
  neon: ['정찰 드론', '🛸', 'swarm', 45, 1, .11, 0, ''],
  abyss: ['중력 파문', '🟣', 'ring', 160, 1, .11, 0, ''],
  kraken: ['먹물 비', '💧', 'rain', 125, 1, .11, 0, ''],
  reaper: ['초승달 떼', '🌙', 'swarm', 105, 1, .11, 0, ''],
  sakura: ['꽃잎 검풍', '🌸', 'swarm', 60, 1, .11, 0, ''],
  ghost: ['도깨비불', '👻', 'rise', 95, 1, .11, 0, ''],
  spider: ['새끼 거미', '🕷️', 'thread', 65, 1, .11, 0, ''],
  sky: ['빛깃털', '🪶', 'rain', 70, 1, .11, 0, ''],
};
function ultOmen(g, bi) {   // 착탄 예고 지점: 적의 현재 위치 + 주변 (한 차례 동안 걸어서 벗어날 수 있는 크기)
  const q = g.players[bi], low = !q.boss.ph2, U = (low ? BOSS_SKILL : BOSS_ULT)[q.boss.ab], r = low ? Math.min(U[3], Math.round(FUEL * .6)) : Math.min(Math.round(Math.max(U[3], 90) * 1.6), Math.round(FUEL * .8)), xs = [];   // 🔥 필살기(2페이즈)는 범위 ×1.6 · 지점 +1 · 간격을 좁혀서 한쪽으로 달아나기 어렵게
  g.players.forEach((p, i) => { if (i !== bi && !p.boss && p.on && p.hp > 0) xs.push(p.x); });
  const base = xs.slice();
  for (let n = 0, cnt = U[4] + (low ? 0 : 1); n < cnt && base.length; n++) { const side = n % 2 ? 1 : -1, step = Math.floor(n / 2) + 1; xs.push(Math.max(60, Math.min(W - 60, Math.round(base[n % base.length] + side * step * r * (low ? 3.2 : 2.2))))); }
  return { by: bi, low, k: q.boss.ab, r, xs, name: U[0], icon: U[1], col: q.col || q.boss.col };
}
function castUlt(r, g, bi) {
  const q = g.players[bi], B = q.boss, warned = g.omen && g.omen.by === bi, om = warned ? g.omen : ultOmen(g, bi); g.omen = null;
  const low = om.low, [name, icon, style, , , frac, terr, env] = (low ? BOSS_SKILL : BOSS_ULT)[B.ab];   // 예고한 능력 그대로 발동
  const hp0 = g.players.map(p => p.hp), t0 = g.players.map(p => p.x), ground = g.terrain.slice(), pulls = [];
  if (env === 'pull') g.players.forEach((p, i) => {   // 특이점: 가까운 탱크를 중심으로 끌어당겨요
    if (i === bi || p.boss || !p.on || p.hp <= 0) return;
    const c = om.xs.find(x => Math.abs(p.x - x) < om.r * 2.2); if (c === undefined) return;
    p.x = Math.round(p.x + (c - p.x) * .5); pulls.push([i, p.x]);
  });
  g.players.forEach((p, i) => {
    if (i === bi || p.boss || !p.on || p.hp <= 0) return;
    const d = Math.min(...om.xs.map(x => Math.abs(p.x - x))); if (d >= om.r) return;
    const dmg = scaleDmg(g, bi, i, Math.round(p.maxHp * frac * (d < om.r * .5 ? 1 : .7) * (warned ? 1 : .6)), 'ult');
    p.hp = Math.max(0, p.hp - dmg);
  });
  if (terr) om.xs.forEach(cx => { for (let x = Math.max(0, cx - om.r); x <= Math.min(W - 1, cx + om.r); x++) { const u = 1 - Math.abs(x - cx) / om.r; g.terrain[x] = Math.max(160, Math.min(H, Math.round(g.terrain[x] - terr * (terr > 0 ? u : Math.sqrt(u))))); } });
  const now = Date.now();
  om.xs.forEach(x => {
    const y = g.terrain[x], left = 5;
    if (env === 'ice') g.ice.push({ id: ++g.iceSeq, x, y, r: om.r, left });
    if (env === 'water') g.water.push({ id: ++g.waterSeq, x, y, r: om.r, left, by: bi });
    if (env === 'dark') g.dark.push({ id: ++g.darkSeq, x, y: y - 60, r: om.r + 60, left, by: bi });
    if (env === 'fire') g.fires.push({ x, y, r: om.r, by: bi, dbl: false, startAt: now + 2600, endsAt: now + 2600 + FIRE_MS, next: now + 2600 + BURN_TICK });
  });
  if (env === 'wind') g.nextWind = (Math.random() < .5 ? -1 : 1) * 14;
  if (env === 'fire') startBurn(r);
  const hits = g.players.map((p, i) => (i !== bi && !p.boss && p.on && hp0[i] > p.hp ? [i, hp0[i] - p.hp] : null)).filter(Boolean);
  const fx = hits.length && !low ? bossSigHit(g, bi, hits) : [];   // 상태 이상 · 회복은 필살기에만
  hits.forEach(([i, d]) => fx.push({ i, txt: `-${d}` }));
  const ms = 4200 + om.xs.length * 180;
  if (!checkEnd(r, ms - 2000)) { g.busy = true; g.busyTimer = setTimeout(() => resolveShot(r, g), ms); }
  return { type: 'ult', low, by: bi, k: B.ab, style, name, icon, col: om.col, r: om.r, xs: om.xs, pulls, fx, ms, ground, state: snapshot(r) };
}
function bossTurn(g) {   // 보스 차례가 시작되면 한 번: 이번 공격 패턴을 정해요 (탄 종류를 바꿔 끼워요)
  if (!g || !g.adv || g.phase !== 'play' || g.winner !== -1) return;
  const q = g.players[g.turn]; if (!q || !q.boss) { if (g.bossPat && g.bossPat.i !== g.turn) g.bossPat = null; return; }
  const key = (g.turnSeq | 0) + ':' + g.turn; if (g.bossKey === key) return; g.bossKey = key;
  q.boss.st = (q.boss.st | 0) + 1; const SG = BOSS_SIG[q.boss.ab];
  const every = q.boss.sigEvery || 3;
  if (SG && (q.boss.strike || (g.omen && g.omen.by === g.turn))) { q.boss.wait = 0; q.boss.strike = false; q.boss.sig = q.boss.ab; q.tank = SG[0]; const low = g.omen ? g.omen.low : !q.boss.ph2, U = (low ? BOSS_SKILL : BOSS_ULT)[q.boss.ab]; g.bossPat = { i: g.turn, kind: SG[0], name: `💥 ${U[0]}`, boss: q.boss.name, icon: U[1], sig: !low }; return; }
  q.boss.wait = (q.boss.wait | 0) + 1;
  if (SG && q.boss.wait >= every - 1) { g.omen = ultOmen(g, g.turn); g.players.forEach(p => { if (!p.boss) { p.frz = 0; p.bind = 0; } }); }   // 다음 보스 차례의 필살기를 예고 · 피할 수 있게 이동 제한 해제
  q.boss.sig = null;
  const [kind, name] = q.boss.pats[q.boss.k++ % q.boss.pats.length]; q.tank = kind;
  g.bossPat = { i: g.turn, kind, name, boss: q.boss.name, icon: q.boss.icon };
}
// 💥 보스 전용 필살탄: [바탕 탄, 이름, 아이콘, 피해 배율] · 맞히면 보스마다 다른 효과가 더해져요 (bossSigHit)
const BOSS_SIG = {   // [바탕 탄, 이름, 아이콘, 피해 배율, 🧬 녹아드는 효과 탄 (조화 융합 · 공명)] · 맞히면 보스마다 다른 효과가 더해져요 (bossSigHit)
  grove: ['cactus', '세계수의 가시', '🌿', 1.1, ['water']],        // 가시 + 물: 맞은 자리에 물웅덩이가 남아 내 포탄이 불발돼요 (대응: 웅덩이 밖에서 쏘기)
  sand: ['splitter', '사막 폭풍탄', '🌪️', .95, ['mortar']],        // 분열 + 박격: 멀리 쏠수록 강해요 (대응: 보스에게 가까이)
  serpent: ['homing', '뱀신의 독니', '🐍', 1.1, ['cactus']],       // 유도 + 가시: 쫓아와서 독 가시가 박혀요
  glacier: ['heavy', '만년빙 핵', '❄️', 1.1, ['frost']],           // 광폭 + 냉각 = 빙하 해머: 2차례 얼어붙어요 (느리고 큰 탄이라 피하기 쉬워요)
  flame: ['incendiary', '태양의 불씨', '☀️', .95, ['explosive']],  // 소이 + 고폭 = 네이팜: 불길 범위 ×1.6
  witch: ['vampire', '저주의 독약', '🧪', 1.1, ['cactus']],       // 흡혈 + 가시 = 가시 흡혈: 흡수량 +20%
  storm: ['electro', '천둥 어뢰', '⚡', 1.1, ['water']],           // 전기 + 물 = 감전 해일: 전기장 ×1.5 (대응: 장판 밖으로)
  steel: ['heavy', '거신의 철퇴', '🔨', 1.15, ['gravity']],         // 광폭 + 중력 = 붕괴: 블랙홀이 끌어당겨요
  neon: ['laser', '오버로드 레이저', '💠', 1.2, ['electro']],       // 레이저 + 전기 = 전자기 광선: 반사된 자리마다 전기장
  abyss: ['gravity', '사건의 지평선', '🕳️', .75, ['explosive']],   // 중력 + 고폭 = 특이점 폭발
  kraken: ['water', '크라켄의 먹물', '🦑', 1.1, ['shadow']],       // 물 + 어둠: 먹물 웅덩이 + 어둠
  reaper: ['shadow', '사신의 낫', '🌙', 1.15, ['vampire']],       // 어둠 + 흡혈: 준 피해만큼 보스가 회복
  sakura: ['sniper', '천본앵 일섬', '🌸', .9, ['cluster']],         // 저격 + 집속: 곧게 날아가는 꽃잎 여러 발 (대응: 한 발 정도는 맞아도 괜찮아요)
  ghost: ['shadow', '망령의 창', '👻', 1.1, ['frost']],           // 어둠 + 냉각: 얼어붙어요
  spider: ['cluster', '거미 지뢰망', '🕸️', 1.25, ['grinder']],     // 집속 + 톱날: 떨어진 자리마다 톱날 장판
  sky: ['heavy', '천공의 심판', '🏛️', 1, ['mortar']],             // 광폭 + 박격: 멀리 쏠수록 강해요
};
function bossSigHit(g, bi, hits) {   // 필살탄이 맞힌 적에게 효과 · 보스 회복 (hits: [[i, 피해]])
  const q = g.players[bi], ab = q.boss.ab, out = [], tot = hits.reduce((a, h) => a + h[1], 0);
  const heal = (f, why) => { const d = Math.min(q.maxHp - q.hp, Math.round(tot * f * bossHealF(q.boss.c))); if (d > 0) { q.hp += d; out.push({ i: bi, txt: `${why} +${d}`, heal: 1 }); } };
  hits.forEach(([i, d]) => { const p = g.players[i]; if (!p || p.hp <= 0) return;
    if (ab === 'sand' || ab === 'witch' || ab === 'abyss' || ab === 'kraken') { p.bind = 1; out.push({ i, txt: { sand: '🌪️ 모래에 파묻힘', witch: '🧪 저주 · 몸이 무거워요', abyss: '🕳️ 중력에 붙잡힘', kraken: '🦑 먹물 · 속박' }[ab] }); }
    if (ab === 'serpent') { p.thorn = { by: bi, left: 3 }; out.push({ i, txt: '🐍 맹독 · 3차례' }); }
    if (ab === 'sakura') { p.thorn = { by: bi, left: 2 }; out.push({ i, txt: '🌸 베인 상처 · 2차례' }); }
    if (ab === 'ghost') { p.frz = Math.max(p.frz || 0, 1); out.push({ i, txt: '👻 공포 · 다음 차례 이동 불가' }); }
    if (ab === 'spider') { p.bind = 1; out.push({ i, txt: '🕸️ 거미줄 · 속박' }); }
    if (ab === 'sky') { const e = Math.min(p.hp - 1, Math.round(p.maxHp * .06)); if (e > 0) { p.hp -= e; out.push({ i, txt: `🏛️ 천벌 -${e}` }); } }
    if (ab === 'storm') { const e = Math.min(p.hp - 1, Math.round(p.maxHp * .08)); if (e > 0) { p.hp -= e; out.push({ i, txt: `⚡ 감전 -${e}` }); } }
  });
  if (ab === 'grove') heal(.25, '🌿 세계수의 숨결');
  if (ab === 'witch') heal(.1, '🧪 흡수');
  if (ab === 'abyss') heal(.25, '🕳️ 흡수');
  if (ab === 'reaper') heal(.15, '🌙 영혼 수확');
  if (ab === 'neon') { q.shield = Math.round(q.maxHp * .12); out.push({ i: bi, txt: `💠 보호막 ${q.shield}` }); }
  return out;
}
const bossHealF = c => Math.min(1, .5 + .1 * ((c | 0) - 1));   // 보스 회복량 배율: 챕터 1은 절반 → 챕터 6부터 그대로
const BOSS_PH2 = { grove: ['뿌리 폭주', '2차례마다 덩굴이 따끔'], sand: ['초강풍', '바람이 더 세고 발이 묶여요'], serpent: ['맹독 중첩', '차례마다 독'], glacier: ['영구 동토', '매 차례 빙결'], flame: ['지옥불', '화상 피해 증가'], witch: ['맹독 저주', '체력 흡수 증가'], storm: ['연쇄 낙뢰', '낙뢰 두 번'], steel: ['장갑 과열', '3차례마다 약점 노출 (피해 +35%)'], neon: ['과부하 보호막', '보호막이 더 자주'], abyss: ['중력장', '이동력 감소'], kraken: ['촉수 폭주', '매 차례 속박'], reaper: ['그림자 습격', '이동 후 습격'], sakura: ['역습의 자세', '반격 30%'], ghost: ['망령 소환', '3차례마다 실체화 (그때 공격!)'], spider: ['빠른 수리', '2차례마다 수리'], sky: ['천벌', '차례마다 낙뢰'] };
const BOSS_AB_NAME = { sakura: '반격의 자세', ghost: '유령화', spider: '자가 수리', sky: '신성한 방패', grove: '생명의 뿌리', sand: '모래 폭풍', serpent: '탈피', glacier: '빙결 오라', flame: '업화', witch: '저주의 흡수', storm: '낙뢰', steel: '강철 장갑', neon: '드론 보호막', abyss: '공허 흡수', kraken: '촉수 속박', reaper: '그림자 이동' };
function bossAbility(r, g, q) {   // 👑 보스 특수 능력: 보스 차례가 시작될 때 (강철 장갑 · 공허 흡수의 피해 계산은 scaleDmg)
  const B = q.boss, bi = g.players.indexOf(q), tn = ++B.tn, fx = g.bossFx, col = B.col, nm = `${B.icon} ${BOSS_AB_NAME[B.ab] || ''}`;
  const foes = g.players.map((p, i) => (p.on && p.hp > 0 && !isBot(r, i) ? i : -1)).filter(i => i >= 0);
  const HF = bossHealF(B.c), heal = (amt, why) => { const d = Math.min(q.maxHp - q.hp, Math.round(amt * HF)); if (d > 0) { q.hp += d; fx.push({ i: bi, d, hp: q.hp, txt: `${why} +${d}`, c: '#7dffb5', fx: 'heal', col }); } return d; };
  const hurt = (i, amt, why, f2) => { const p = g.players[i], d = Math.min(p.hp - 1, Math.max(1, Math.round(amt))); if (d > 0) { p.hp -= d; fx.push({ i, d, hp: p.hp, txt: `${why} -${d}`, c: col, fx: f2, col, from: bi }); } return Math.max(0, d); };   // 능력 피해로는 쓰러지지 않아요
  q.bm = 1; B.vuln = false;
  if (!B.ph2 && q.hp <= bossGate(q)) {   // 🔥 각성: 체력이 절반에 닿으면 한 번 (보통은 쏜 직후 bossPhaseTick 이 먼저 각성시켜요)
    B.ph2 = true; B.sigEvery = 2; q.mods.dmg *= 1.15; B.p2n = 0; const P2 = BOSS_PH2[B.ab] || ['각성', ''];
    fx.push({ i: bi, txt: `${B.icon} 각성! ${P2[0]}`, c: col, fx: 'shed', col }); fx.push({ i: bi, txt: `필살탄이 2차례마다 · 피해 +15%${P2[1] ? ' · ' + P2[1] : ''}`, c: col, fx: 'shield', col });
  } else if (B.ph2) {   // ⚡ 충전 일격: 3차례마다 방벽을 두르고 충전 → 다음 차례까지 방벽을 못 부수면 필살탄이 ×1.7 · 부수면 일격이 막히고 보스가 휘청여요
    B.p2n++;
    if (B.charge) {
      B.charge = false;
      if (q.shield > 0) { B.strike = true; q.bm = 1.7; fx.push({ i: bi, txt: '⚡ 충전 일격! 방벽이 남아 있어요 · 피해 ×1.7', c: '#ffd34d', fx: 'bolt', col }); }
      else { q.bm = .6; fx.push({ i: bi, txt: '💥 방벽 파괴! 충전이 끊겨 보스가 휘청여요 · 피해 ×0.6', c: '#7dffb5', fx: 'shed', col }); }
      q.shield = 0;
    } else if (B.p2n % 3 === 0) { B.charge = true; q.shield = Math.round(q.maxHp * .1); fx.push({ i: bi, txt: `⚡ 충전 시작 · 다음 차례까지 방벽 ${q.shield}을 부수세요`, c: '#ffd34d', fx: 'shield', col, sh: q.shield }); }
  }
  if (B.ph2) switch (B.ab) {   // 각성 능력: 보스마다 하나씩
    case 'grove': heal(q.maxHp * .025, '🌳 뿌리 폭주'); if (tn % 2 === 0) foes.forEach(i => { g.players[i].thorn = { by: bi, left: 2 }; fx.push({ i, txt: '🌿 덩굴 · 2차례 따끔', c: col, fx: 'grab', col, from: bi }); }); break;
    case 'sand': { const w = (Math.random() < .5 ? -1 : 1) * (12 + Math.floor(Math.random() * 3)); g.nextWind = w; fx.push({ i: bi, txt: '🌪️ 모래 폭풍 · 초강풍', c: col, fx: 'sand', col, w }); if (tn % 2 === 0) foes.forEach(i => { g.players[i].bind = 1; fx.push({ i, txt: '🌪️ 모래에 발이 묶여요', c: col, fx: 'grab', col, from: bi }); }); break; }
    case 'serpent': foes.forEach(i => { const p = g.players[i]; if (!p.thorn) { p.thorn = { by: bi, left: 2 }; fx.push({ i, txt: '🐍 맹독 · 2차례', c: col, fx: 'grab', col, from: bi }); } }); break;
    case 'glacier': foes.forEach(i => { g.players[i].frz = Math.max(g.players[i].frz || 0, 1); fx.push({ i, txt: '❄️ 영구 동토 · 다음 차례 이동 불가', c: col, fx: 'freeze', col, from: bi }); }); break;
    case 'flame': foes.forEach(i => hurt(i, g.players[i].maxHp * .03, '🔥 지옥불', 'burn')); break;
    case 'witch': { let tot = 0; foes.forEach(i => { tot += hurt(i, g.players[i].maxHp * .03, '🧙 맹독', 'drain'); }); if (tot) heal(tot * .5, '🧙 흡수'); break; }
    case 'storm': if (foes.length) { const i = foes[Math.floor(Math.random() * foes.length)]; hurt(i, g.players[i].maxHp * .06, '⚡ 연쇄 낙뢰', 'bolt'); } break;
    case 'steel': if (tn % 3 === 0) { B.vuln = true; fx.push({ i: bi, txt: '🔩 장갑 과열! 이번 차례 받는 피해 +35%', c: '#ff8a5b', fx: 'burn', col }); } break;   // 대응: 약점이 드러난 차례에 몰아쳐요
    case 'neon': break;
    case 'abyss': foes.forEach(i => { g.players[i].bind = 1; fx.push({ i, txt: '🕳️ 중력장 · 이동력 감소', c: col, fx: 'grab', col, from: bi }); }); break;
    case 'kraken': foes.forEach(i => { g.players[i].bind = 1; fx.push({ i, txt: '🐙 촉수가 붙잡았어요', c: col, fx: 'grab', col, from: bi }); }); break;
    case 'reaper': if (tn % 2 === 1) { const px = foes.length ? g.players[foes[0]].x : W / 2; let x = q.x; for (let k = 0; k < 12; k++) { const c2 = Math.round(W * (.12 + Math.random() * .76)); if (Math.abs(c2 - px) > 600 && Math.abs(c2 - q.x) > 300) { x = c2; break; } } if (x !== q.x) { const ox = q.x; q.x = x; fx.push({ i: bi, txt: '🌙 그림자 이동', c: col, fx: 'blink', col, x, ox }); } } if (foes.length) hurt(foes[0], g.players[foes[0]].maxHp * .04, '🌙 그림자 습격', 'drain'); break;
    case 'sakura': break;   // 반격 30% (scaleDmg)
    case 'ghost': q.ghost = tn % 3 !== 0; fx.push({ i: bi, txt: q.ghost ? '👻 유령화 · 받는 피해 절반' : '👻 실체화! 지금이 기회예요', c: col, fx: 'shield', col }); break;   // 대응: 실체화된 차례에 공격
    case 'spider': if (tn % 2 === 0) { q.thorn = null; q.frz = 0; heal(q.maxHp * .05, '🕷️ 자가 수리'); } break;
    case 'sky': foes.forEach(i => hurt(i, g.players[i].maxHp * .04, '🏛️ 천벌', 'bolt')); break;
  }
  switch (B.ab) {
    case 'grove': heal(q.maxHp * .025, '🌳 생명의 뿌리'); break;   // 차례마다 체력 2.5% 회복
    case 'serpent': if (!B.shed && q.hp <= bossGate(q)) { B.shed = true; q.thorn = null; q.frz = 0; fx.push({ i: bi, txt: '🐍 탈피!', c: col, fx: 'shed', col }); heal(q.maxHp * .12, '🐍 새 비늘'); } break;   // 체력이 절반 아래로 떨어지면 한 번: 허물을 벗고 18% 회복 + 상태 이상 해제
    case 'sand': if (B.ph2) break; { const w = (Math.random() < .5 ? -1 : 1) * (8 + Math.floor(Math.random() * 3)); g.nextWind = w; fx.push({ i: bi, txt: '🌪️ 모래 폭풍 · 다음 차례 강풍', c: col, fx: 'sand', col, w }); break; }   // 다음 차례 바람이 거세져요
    case 'glacier': if (!B.ph2 && tn % 2 === 1) foes.forEach(i => { g.players[i].frz = Math.max(g.players[i].frz || 0, 1); fx.push({ i, txt: '❄️ 빙결 · 다음 차례 이동 불가', c: col, fx: 'freeze', col, from: bi }); }); break;   // 보스 차례 2번에 1번: 다음 차례에 얼어서 못 움직여요
    case 'flame': foes.forEach(i => hurt(i, g.players[i].maxHp * .05, '🔥 업화', 'burn')); break;   // 차례마다 모든 적 체력 -5%
    case 'witch': { let tot = 0; foes.forEach(i => { tot += hurt(i, g.players[i].maxHp * .06, '🧙 저주', 'drain'); }); if (tot) heal(tot * .5, '🧙 흡수'); break; }   // 체력 6%를 빼앗아 그만큼 회복
    case 'storm': if (foes.length) { const i = foes[Math.floor(Math.random() * foes.length)]; hurt(i, g.players[i].maxHp * .09, '⚡ 낙뢰', 'bolt'); } break;   // 무작위 적 하나에게 번개 (체력 -9%)
    case 'neon': if (!B.charge && tn % (B.ph2 ? 2 : 3) === 1) { q.shield = Math.round(q.maxHp * .1); fx.push({ i: bi, txt: `🛡️ 드론 보호막 ${q.shield}`, c: col, fx: 'shield', col, sh: q.shield }); } break;   // 보스 차례 3번에 1번: 최대 체력 10%만큼 피해를 먼저 막아요
    case 'abyss': if (q.voidAcc) { heal(q.voidAcc * .3, '🕳️ 공허 흡수'); q.voidAcc = 0; } break;   // 지난번에 준 피해의 절반 회복
    case 'kraken': if (!B.ph2 && tn % 2 === 0) foes.forEach(i => { g.players[i].bind = 1; fx.push({ i, txt: '🐙 촉수가 붙잡았어요', c: col, fx: 'grab', col, from: bi }); }); break;   // 보스 차례 2번에 1번: 다음 차례 이동력이 크게 줄어요
    case 'sakura': foes.forEach(i => { const p = g.players[i]; if (p._refl >= 1) hurt(i, p._refl, '⚔️ 반격', 'bolt'); p._refl = 0; }); break;   // 지난 차례에 나를 때린 만큼(15%)을 되돌려 베어요
    case 'ghost': if (B.ph2) break; q.ghost = tn % 2 === 1; if (q.ghost) fx.push({ i: bi, txt: '👻 유령화 · 받는 피해 절반', c: col, fx: 'shield', col }); break;   // 보스 차례 2번에 1번: 다음 보스 차례까지 반투명해져 받는 피해 절반
    case 'spider': if (!B.ph2 && tn % 3 === 0) { q.thorn = null; q.frz = 0; heal(q.maxHp * .08, '🕷️ 자가 수리'); } break;   // 3차례마다 다리를 고치며 회복 · 상태 이상 해제
    case 'sky': if (!B.shBroke && q.hp <= q.maxHp * .6) { B.shBroke = true; fx.push({ i: bi, txt: '🏛️ 신성한 방패가 깨졌어요', c: col, fx: 'shed', col }); } break;   // 체력 60% 이상일 땐 받는 피해 -30% (scaleDmg)
    case 'reaper': if (tn % 2 === 0) {   // 보스 차례 2번에 1번: 그림자 속으로 사라졌다가 다른 곳에 나타나요
      const px = foes.length ? g.players[foes[0]].x : W / 2; let x = q.x;
      for (let k = 0; k < 12; k++) { const c2 = Math.round(W * (.12 + Math.random() * .76)); if (Math.abs(c2 - px) > 600 && Math.abs(c2 - q.x) > 300) { x = c2; break; } }
      if (x !== q.x) { const ox = q.x; q.x = x; fx.push({ i: bi, txt: '🌙 그림자 이동', c: col, fx: 'blink', col, x, ox }); }
    } break;
  }
}
const ADV_REWARDS = {   // 보상 카드 종류 (k: 종류, 적용은 advPick)
  heal: () => ({ t: 'heal', icon: '🩹', name: '수리 키트', desc: '체력 60% 회복' }),
  maxhp: () => ({ t: 'maxhp', icon: '🛡️', name: '강화 장갑', desc: '최대 체력 +30 (그만큼 회복)' }),
  dmg: () => ({ t: 'dmg', icon: '💥', name: '고성능 화약', desc: '주는 피해 ×1.12 (계속 유지)' }),
};
function advReward(r, g) {   // 보상 스테이지: 카드 3장 (증강 1장은 꼭 · 나머지는 회복·장갑·화약·증강 강화 중에서)
  if (rooms.get(r.code) !== r || r.game !== g || !r.wave) return;
  const W = r.wave; W.n++; const hi = g.players.findIndex((p, i) => p.on && !isBot(r, i)), p = g.players[hi]; if (!p) return;
  const cards = [], have = W.carry.aug;
  const aug = FAUG.offer(p.tank, have, 2, [], true, false, ADV_LV_MAX);
  const add = a => cards.push({ t: 'aug', id: a.id, icon: a.icon, name: a.name, desc: FAUG.describe(a.id, FAUG.levelOf(have, a.id) + 1), lv: FAUG.levelOf(have, a.id) + 1, rarity: a.rarity || 'common' });
  if (aug[0]) add(FAUG.byId[aug[0]] || aug[0]);
  const pool = ['heal', 'maxhp', 'dmg'].sort(() => Math.random() - .5);
  cards.push(ADV_REWARDS[pool[0]]());
  if (aug[1] && Math.random() < .5) add(FAUG.byId[aug[1]] || aug[1]); else cards.push(ADV_REWARDS[pool[1]]());
  W.reward = { cards, hi, g };
  const sp = advSpec(r, W.n); g.wv = { ...g.wv, adv: { ...sp }, reward: true };
  const sl = r.slots[hi]; if (sl && sl.ws) send(sl.ws, { type: 'advReward', cards: cards.map(({ t, id, icon, name, desc, lv, rarity }) => ({ t, id, icon, name, desc, lv, rarity })), c: sp.c, s: sp.s });
  clearTimeout(W.rwTimer); W.rwTimer = setTimeout(() => advPick(r, hi, 0), 60000);   // 1분 안에 안 고르면 첫 카드
}
function advPick(r, i, k, sub) {
  const W = r.wave; if (!W || !W.reward || W.reward.hi !== i) return;
  const { cards, g } = W.reward, c = cards[Math.max(0, Math.min(cards.length - 1, k))], C = W.carry; W.reward = null; clearTimeout(W.rwTimer);
  if (c.t === 'aug') { const vs = FAUG.SUBS[c.id]; C.aug.push(vs ? (vs.includes(sub) ? sub : vs[Math.floor(Math.random() * vs.length)]) : c.id); }   // 🔮 원소 각인: 고른 원소 (안 골랐으면 무작위)
  else if (c.t === 'heal') C.frac = Math.min(1, C.frac + .6);
  else if (c.t === 'maxhp') { C.advHp = (C.advHp || 0) + 30; C.frac = Math.min(1, C.frac + .15); }
  else if (c.t === 'dmg') C.advDmg = (C.advDmg || 1) * 1.12;
  C.noHeal = false;
  const sl = r.slots[i]; if (sl && sl.ws) send(sl.ws, { type: 'advPicked', k });
  setTimeout(() => waveNext(r, g), 900);
}
const ADV_SWAP_N = 3, ADV_BOSS_DIE_MS = 3000;   // 👑 보스 전용 최후 연출 시간만큼 더 기다려요   // 🔁 보스 처치 후 탱크 교체: 후보 3대 + 그대로
function advTank(r, g) {   // 👑 보스 처치 뒤: ① 🧬 보스 특성 융합 → ② 짝수 챕터면 🔁 탱크 교체
  if (rooms.get(r.code) !== r || r.game !== g || !r.wave) return;
  const W = r.wave, hi = g.players.findIndex((p, i) => p.on && !isBot(r, i)), p = g.players[hi]; if (!p) return;
  const sp = advSpec(r, W.n), sl = r.slots[hi], trait = W.traitOffer; W.traitOffer = null;
  if (!trait && sp.c % 2 === 1) return advGo(r, g, 900);   // 고를 것이 없으면 바로 다음으로
  const pool = trait ? [] : KINDS.filter(k => k !== p.tank).sort(() => Math.random() - .5).slice(0, ADV_SWAP_N);
  const lost = W.carry.aug.filter(id => { const a = FAUG.byId[id]; return a && a.tank && a.tank !== 'all'; }).length;
  const BB = BOSS_BY[sp.boss];
  W.swap = { hi, g, pool, trait };
  if (sl && sl.ws) send(sl.ws, { type: 'advTank', turn: trait ? 'fuse' : 'swap', cur: p.tank, pool, trait, curTrait: advTrait(W.carry.aug), lost, c: sp.c, fboss: BB ? { name: BB.name, icon: BB.icon, col: BB.col } : null });
  clearTimeout(W.swTimer); W.swTimer = setTimeout(() => advSwap(r, hi, null), 45000);   // 45초 안에 안 고르면 그대로
}
const advTrait = aug => aug.find(id => FAUG.byId[id] && FAUG.byId[id].relic) || null;   // 지금 융합한 보스 특성 (한 개만)
function advGo(r, g, ms) {
  const nx = advSpec(r, r.wave.n + 1);
  setTimeout(() => (nx.kind === 'reward' ? advReward(r, g) : waveNext(r, g)), ms);
}
function advSwap(r, i, k) {
  const W = r.wave; if (!W || !W.swap || W.swap.hi !== i) return;
  const { g, pool, trait } = W.swap; W.swap = null; clearTimeout(W.swTimer);
  const sl = r.slots[i], C = W.carry;
  if (trait) {   // 🧬 특성 융합: 새 특성이 기존 특성을 대체해요
    const took = k === trait;
    if (took) C.aug = C.aug.filter(id => !(FAUG.byId[id] && FAUG.byId[id].relic)).concat(trait);
    if (sl && sl.ws) send(sl.ws, { type: 'advSwapped', k: took ? k : null, fz: took });
    const ms = took ? FUSE_ANI_MS : 900;   // 융합 연출이 끝난 뒤 다음으로
    if (advSpec(r, W.n).c % 2 === 0) return setTimeout(() => advTank(r, g), ms);
    return advGo(r, g, ms);
  }
  if (k && pool.includes(k) && sl) {
    sl.tank = k;
    const keep = [], conv = [];   // 전용 증강은 같은 등급의 공통 증강으로 바뀌어요 (단계는 그대로 이어가요)
    C.aug.forEach(id => { const a = FAUG.byId[id]; if (a && a.tank && a.tank !== k) conv.push(a); else keep.push(id); });
    conv.forEach(a => {
      const cand = FAUG.POOL.filter(b => !b.tank && !b.curse && (b.rarity || 'common') === (a.rarity || 'common') && FAUG.levelOf(keep, b.id) < FAUG.maxLv(b, ADV_LV_MAX));
      const b = cand[Math.floor(Math.random() * cand.length)]; if (b) keep.push(b.id);
    });
    C.aug = keep;
  }
  if (sl && sl.ws) send(sl.ws, { type: 'advSwapped', k: k && pool.includes(k) ? k : null });
  advGo(r, g, 900);
}
function waveReset(r) {   // 한 번의 도전이 끝났어요: 대기실로 돌아가면 1웨이브부터 다시 해요
  const W = r.wave, hi = r.slots.findIndex(s => s && !s.bot);
  if (hi >= 0 && W.orig) r.slots[hi].tank = W.orig;   // 랜덤으로 골랐던 탱크는 다시 '랜덤'으로
  W.n = 1; W.carry = null; W.traitOffer = null; W.orig = null; W.first = null; W.rw = {}; W.ths = null; W.bo = null; W.reward = null; W.swap = null; clearTimeout(W.rwTimer); clearTimeout(W.swTimer); waveBots(r);
}
function waveCarry(q, c) {   // 지난 웨이브의 증강 · 체력을 이어받아요
  q.aug = c.aug.slice(); q.mods = FAUG.calc(q.aug);
  q.ult = c.ult || 0; q.advHp = c.advHp || 0; q.advDmg = c.advDmg || 1; q.mods.dmg *= q.advDmg;   // 🗺️ 어드벤처 보상: 최대 체력 · 피해 보너스
  q.maxHp = 100 + q.mods.hp + q.advHp;
  q.hp = Math.max(1, Math.min(q.maxHp, Math.ceil(q.maxHp * Math.min(1, c.frac + (c.noHeal ? 0 : WAVE_HEAL)))));
  q.lastHp = q.hp; q.lostFrac = c.lost || 0; q.augTaken = c.taken || 0;
  if (q.tank === 'rail') q.charge = Math.max(q.charge || 0, q.mods.charge0);
}
function waveClear(r, g, animMs) {   // AI 를 모두 쓰러뜨렸어요 → 잠깐 결과를 보여주고 다음 웨이브
  const W = r.wave, hi = g.players.findIndex((p, i) => p.on && !isBot(r, i));
  clearTimeout(g.orderTimer); clearTimeout(g.augTimer); clearTimeout(g.introTimer); BOT.clearBots(g);
  g.recorded = true; g.winner = hi; g.wv = { n: W.n, clear: true, best: Math.max(W.best, W.n) };
  W.best = Math.max(W.best, W.n);
  const p = g.players[hi];
  { const d = p.lastHp - p.hp; if (d > 0) p.lostFrac += d / p.maxHp; p.lastHp = p.hp; }   // 마지막 한 방까지 깎인 양을 세고
  W.carry = { aug: p.aug.slice(), frac: p.hp / p.maxHp, lost: p.lostFrac, taken: p.augTaken, advHp: p.advHp || 0, advDmg: p.advDmg || 1, ult: p.ult || 0 };   // 피해 보상 증강 계산도 다음 웨이브로 이어가요
  if (r.slots[hi]) r.slots[hi].tank = p.tank;   // 랜덤 탱크도 이번 웨이브에 나온 탱크를 계속 써요
  if (W.adv && advSpec(r, W.n).kind === 'boss') { const nx = advSpec(r, W.n + 1), sp0 = advSpec(r, W.n), B = BOSS_BY[sp0.boss]; W.traitOffer = B && B.relic && advTrait(W.carry.aug) !== B.relic ? B.relic : null; g.wv.adv = { ...sp0, next: nx.kind, swap: true, trait: !!W.traitOffer };   // 🧬 보스 특성 융합 기회
 setTimeout(() => advTank(r, g), WAVE_SHOW_MS + animMs + ADV_BOSS_DIE_MS); return true; }   // 🔁 보스를 잡으면 탱크를 바꿀 수 있어요
  if (W.adv) { const nx = advSpec(r, W.n + 1); g.wv.adv = { ...advSpec(r, W.n), next: nx.kind }; if (nx.kind === 'reward') { setTimeout(() => advReward(r, g), WAVE_SHOW_MS + animMs); return true; } }   // 🗺️ 다음이 보상 스테이지면 전투 대신 보상 고르기
  setTimeout(() => waveNext(r, g), WAVE_SHOW_MS + animMs);
  return true;
}
function waveNext(r, g) {
  if (rooms.get(r.code) !== r || r.game !== g || !r.wave || !humans(r)) return;
  r.wave.n++; waveBots(r);
  newGame(r); toRoom(r, snapshot(r)); pushList();
}

// 연결 점검: 잠든 기기·끊긴 와이파이처럼 조용히 죽은 소켓을 찾아 정리해요 (그대로 두면 그 사람 차례에서 모두가 멈춰 있어요). 프록시의 유휴 연결 종료도 막아줘요.
const HEARTBEAT_MS = 20000;
setInterval(() => wss.clients.forEach(c => { if (c.isAlive === false) return c.terminate(); c.isAlive = false; c.drops = 0; try { c.ping(); } catch (e) {} }), HEARTBEAT_MS);   // drops: 도배로 버린 메시지 수는 20초마다 0으로 (예전엔 접속 내내 쌓여서 오래 하면 끊길 수 있었어요)
// ===== 랭크전: 홈의 '랭크전' → 내 티어에 맞는 AI 와 1:1 방을 바로 만들어요 → 15초 탱크 고르기 → 자동 시작 (사람과의 랭크전은 없어요) =====
const RANK_PICK = 15000;
function rankBotLevel(acc) {   // 배치고사 중에는 판마다 난이도가 달라요 (1판 쉬움 · 2판 보통 · 3판 어려움 · 4판 엑스퍼트 · 5판 인세인) / 랭크전 AI 난이도: 아이언·스틸 쉬움 · 골드·코발트 보통 · 다이아 어려움 · 오닉스 엑스퍼트 · 인페르노 이상 인세인
  if (acc && (acc.placed | 0) < TIERS.PLACEMENT) return TIERS.PLACE[acc.placed | 0].lv;
  const i = TIERS.tierOf(acc ? acc.rp : 0).i;
  return i >= 6 ? 'insane' : i === 5 ? 'expert' : i === 4 ? 'hard' : i >= 2 ? 'normal' : 'easy';
}
function rankVsBot(q) {   // AI 와 1:1 랭크전 (AI 는 솔로 방에서만 움직여서 솔로 방 모양으로 만들어요)
  const code = newCode(), nr = { code, slots: Array(MAX).fill(null), mapId: RANDOM_MAP, mode: 'ffa', game: null, solo: true, ranked: true, rankAt: Date.now() + RANK_PICK };
  rooms.set(code, nr);
  nr.hb = setInterval(() => { if (nr.game) BOT.turn(nr, nr.game); }, 800);
  send(q.ws, { type: 'rq', n: 0, found: true });
  join(q.ws, nr, q.name, q.icon);
  addBot(nr, rankBotLevel(q.ws.acc));
  const myRp = q.ws.acc ? q.ws.acc.rp | 0 : 0, bs = nr.slots.find(s => s && s.bot);   // 상대 AI 에게 내 티어 근처 점수를 보여줘요
  const pa = q.ws.acc && (q.ws.acc.placed | 0) < TIERS.PLACEMENT ? TIERS.PLACE[q.ws.acc.placed | 0] : null;   // 배치고사: 상대 AI 의 티어는 그 판의 난이도에 맞춰 보여줘요
  if (bs) bs.rankRp = pa ? pa.bot : Math.max(0, Math.min(myRp >= 2400 ? 9999 : 2399, myRp + Math.round((Math.random() * 2 - 1) * 60)));
  toRoom(nr, roomMsg(nr));
  nr.rankTimer = setTimeout(() => rankStart(nr), RANK_PICK);
}
function rankStart(r) {
  if (r.dead || !rooms.has(r.code) || r.game || !r.ranked) return;
  if (count(r) < 2) { r.ranked = false; r.rankAt = 0; toRoom(r, { type: 'error', msg: '상대가 나가서 랭크전이 취소됐어요' }); toRoom(r, roomMsg(r)); return; }
  newGame(r); toRoom(r, snapshot(r)); pushList();
}

// ===== 다시 접속: 연결이 끊겨 맡아 둔 자리(또는 죽은 연결이 아직 쥐고 있는 자리)를 새 연결로 넘겨줘요 =====
const GRACE_MS = 45000;
function resumeSeat(ws, a) {
  if (ws.room) return;
  for (const r of rooms.values()) {
    if (r.dead || r.tour || r.parent) continue;
    const i = r.slots.findIndex(s => s && !s.bot && s.acc === a.id && s.ws !== ws);
    if (i < 0) continue;
    const s = r.slots[i], old = s.ws;
    const stale = s.gone || !old || old.readyState !== 1 || Date.now() - (old.lastRx || 0) > 7000;   // 멀쩡히 살아 있는 다른 창이면 뺏지 않아요
    if (!stale) continue;
    clearTimeout(s.goneT); s.gone = 0; s.ws = ws; ws.room = r; ws.slot = i;
    if (old && old !== ws) { old.room = null; try { old.terminate(); } catch (e) {} }
    send(ws, { type: 'joined', code: r.code, you: i });
    if (r.game) send(ws, snapshot(r)); else send(ws, roomMsg(r));   // 게임 중이면 대기실 화면을 거치지 않아요 (거치면 전체화면이 풀려요)
    send(ws, { type: 'resumed', game: !!r.game });
    if (r.game) toRoom(r, { type: 'note', msg: `${s.name} 님이 다시 연결됐어요` });
    return;
  }
}

// ===== 계정 메시지: 접속하면 auth(토큰) → 없거나 틀리면 게스트 계정을 새로 만들어 토큰을 줘요 =====
function kickOthers(ws) {   // 같은 계정으로 접속해 있던 다른 기기의 연결을 끊어요 (토큰은 이미 폐기됐어요)
  if (!ws.acc) return;
  wss.clients.forEach(c => { if (c !== ws && c.acc && c.acc.id === ws.acc.id) { send(c, { type: 'error', msg: '다른 기기에서 로그아웃했어요' }); try { c.close(4001, 'revoked'); } catch (e) {} } });
}
async function accountMsg(ws, m) {
  const err = (op, msg) => send(ws, { type: 'accerr', op, msg });
  if (m.type === 'auth') {
    let a = await ACC.byToken(m.token), token = null;
    if (!a) {
      if (!ACC.allowGuest(ws.ip)) return send(ws, { type: 'error', msg: '새 계정을 너무 많이 만들었어요. 잠시 뒤에 다시 접속해 주세요' });
      const g = await ACC.createGuest(); a = g.acc; token = g.token;
    }
    ws.acc = a; ws.token = token || m.token;
    send(ws, { type: 'account', acc: ACC.pub(a), token, rank: await ACC.rankOf(a) });
    return resumeSeat(ws, a);
  }
  if (!ws.acc) return err(m.type, '계정 정보를 불러오는 중이에요. 잠시 뒤 다시 해 주세요');
  if (m.type === 'prof') return ACC.saveProfile(ws.acc, m.nick, ICONS.includes(fixIcon(m.icon)) ? fixIcon(m.icon) : '');
  if (m.type === 'logoutall') {   // 이 기기만 남기고 다른 기기의 로그인을 모두 풀어요
    await ACC.logoutOthers(ws.acc, ws.token); kickOthers(ws);
    return send(ws, { type: 'account', acc: ACC.pub(ws.acc), op: 'logoutall' });
  }
  if (m.type === 'logout') { if (!ACC.allowGuest(ws.ip)) return err('logout', '너무 자주 시도했어요. 잠시 뒤에 다시 해 주세요'); await ACC.logout(ws.token); const g = await ACC.createGuest(); ws.acc = g.acc; ws.token = g.token; return send(ws, { type: 'account', acc: ACC.pub(g.acc), token: g.token, op: 'logout' }); }
  // 로그인은 '틀린 횟수'로 따로 막아요(accounts.js · 아이디 10번 · 주소 20번). 성공한 로그인은 세지 않아서 한 공유기 뒤에서 여럿이 들어와도 괜찮아요.
  if (m.type === 'login') { const r = await ACC.login(m.user, m.pass, ws.ip); if (r.err) return err('login', r.err); ws.acc = r.acc; ws.token = r.token; return send(ws, { type: 'account', acc: ACC.pub(r.acc), token: r.token, op: 'login', rank: await ACC.rankOf(r.acc) }); }
  if (!ACC.allowTry(ws.ip)) return err(m.type, '너무 여러 번 시도했어요. 1분 뒤에 다시 해 주세요');
  if (m.type === 'link') { const r = await ACC.link(ws.acc, m.user, m.pass); return r.err ? err('link', r.err) : send(ws, { type: 'account', acc: ACC.pub(r.acc), op: 'link' }); }
  if (m.type === 'chpass') { const r = await ACC.changePass(ws.acc, m.old, m.pass, ws.ip, ws.token); if (r.err) return err('chpass', r.err); kickOthers(ws); return send(ws, { type: 'account', acc: ACC.pub(r.acc), op: 'chpass' }); }
}
['SIGTERM', 'SIGINT'].forEach(sig => process.on(sig, () => { try { ACC.store.flushNow(); TSTAT.flushNow(); } catch (e) {} process.exit(0); }));   // 서버가 꺼질 때 저장을 마무리해요

// ===== 보안 집계: 막은 일의 횟수를 모아서 10분마다 한 줄로 남겨요 (갑자기 늘면 공격이 들어온 거예요) =====
const SEC = {}, SEC_IP = new Map();
function sec(name, ip) {
  SEC[name] = (SEC[name] || 0) + 1;
  if (ip) { if (SEC_IP.size > 5000) SEC_IP.clear(); SEC_IP.set(ip, (SEC_IP.get(ip) || 0) + 1); }
}
setInterval(() => {
  const keys = Object.keys(SEC);
  if (keys.length) {
    const top = [...SEC_IP.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ip, n]) => `${ip}(${n})`).join(' ');
    console.log('[보안 10분]', keys.map(k => `${k}=${SEC[k]}`).join(' '), top ? '· 많이 걸린 주소: ' + top : '');
  }
  for (const k of keys) delete SEC[k]; SEC_IP.clear();
  const now = Date.now(); for (const [k, t] of joinFails) if (!t.some(x => now - x < 60000)) joinFails.delete(k);
}, 10 * 60000).unref();
ACC.setHook(sec);   // 계정 쪽(로그인 실패 · 잠금 · 게스트 제한)도 같은 집계에 모아요
// 방 코드 맞히기 제한: 같은 주소에서 1분에 10번 틀리면 잠시 막아요
const joinFails = new Map();
function joinBlocked(ip) { const now = Date.now(), t = (joinFails.get(ip) || []).filter(x => now - x < 60000); joinFails.set(ip, t); return t.length >= 10; }
function joinFail(ip) { const t = joinFails.get(ip) || []; t.push(Date.now()); joinFails.set(ip, t); sec('join_fail', ip); }
// ===== 보안: 접속 주소 · 출처 · 접속 수 · 메시지 속도 제한 =====
// 프록시(Render · Heroku · nginx 등) 뒤에서는 x-forwarded-for 의 '맨 왼쪽' 값을 누구나 위조할 수 있어요. 그래서 내 프록시가 덧붙인 '오른쪽에서 N번째' 값을 써요.
//   TRUST_PROXY_HOPS = 서버 앞에 있는 프록시 수 (기본 1 · 프록시 없이 직접 받으면 0 · Cloudflare 와 호스팅 프록시가 둘 다 있으면 2)
const TRUST_HOPS = process.env.TRUST_PROXY_HOPS === undefined ? 1 : Math.max(0, parseInt(process.env.TRUST_PROXY_HOPS, 10) || 0);
function clientIp(req) {
  const sock = (req && req.socket && req.socket.remoteAddress) || '?';
  if (!TRUST_HOPS) return sock;
  const list = String((req && req.headers['x-forwarded-for']) || '').split(',').map(x => x.trim()).filter(Boolean);
  return list.length ? list[Math.max(0, list.length - TRUST_HOPS)] : sock;
}
// 출처 확인: 다른 사이트의 페이지가 이 서버 소켓을 몰래 쓰는 걸 막아요 (브라우저는 Origin 을 위조할 수 없어요). Origin 이 없는 접속(앱 · 테스트 도구)은 통과해요.
//   ALLOWED_ORIGINS = 따로 허용할 주소들 (쉼표로 구분 · 예: https://my.game.com,https://www.game.com) · ORIGIN_CHECK=off 로 끌 수 있어요
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim().toLowerCase().replace(/\/$/, '')).filter(Boolean);
function originOk(req) {
  if (String(process.env.ORIGIN_CHECK || '').toLowerCase() === 'off') return true;
  const o = req.headers.origin; if (!o) return true;
  let u; try { u = new URL(o); } catch (e) { return false; }
  const hosts = [req.headers.host, req.headers['x-forwarded-host']].filter(Boolean).map(h => String(h).split(',')[0].trim().toLowerCase());
  return hosts.includes(u.host.toLowerCase()) || ALLOWED_ORIGINS.includes(String(o).toLowerCase().replace(/\/$/, '')) || ALLOWED_ORIGINS.includes(u.host.toLowerCase());
}
const MAX_CONN_IP = Math.max(1, parseInt(process.env.MAX_CONN_PER_IP, 10) || 20), MAX_CLIENTS = Math.max(10, parseInt(process.env.MAX_CLIENTS, 10) || 3000), MAX_ROOMS = Math.max(10, parseInt(process.env.MAX_ROOMS, 10) || 1500);
const ipConns = new Map();
// 토큰 버킷: 평소 움직이는 메시지(40ms 마다 move = 초당 25개)는 넉넉히 통과하고, 도배는 버려요. 방 만들기 · 로그인처럼 무거운 건 따로 더 엄격하게 막아요.
const HEAVY = new Set(['create', 'solo', 'join', 'rqjoin', 'auth', 'login', 'link', 'chpass', 'logout', 'logoutall', 'prof', 'start']);
function bucket(cap, perSec) { return { t: cap, at: Date.now(), cap, perSec }; }
function take(b) { const now = Date.now(); b.t = Math.min(b.cap, b.t + (now - b.at) * b.perSec / 1000); b.at = now; if (b.t < 1) return false; b.t--; return true; }
const roomsFull = () => { const f = rooms.size >= MAX_ROOMS; if (f) sec('rooms_full', ''); return f; };
const FULL_MSG = '지금 서버에 방이 너무 많아요. 잠시 뒤에 다시 해 주세요';
process.on('unhandledRejection', e => console.error('unhandledRejection', e && e.stack || e));   // 한 방의 오류가 서버 전체를 꺼뜨리지 않게 기록만 하고 계속 돌아가요
process.on('uncaughtException', e => console.error('uncaughtException', e && e.stack || e));
if (/^file:/.test(String(ACC.store.kind))) console.warn('[주의] 계정이 서버 폴더의 파일에 저장돼요. 재배포·재시작 때 디스크가 초기화되는 호스팅이면 계정이 사라져요 → UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 을 설정하세요.');
if (Number(process.env.WEB_CONCURRENCY) > 1 || process.env.NODE_APP_INSTANCE !== undefined) console.warn('[주의] 이 서버는 방 · 대기열 · 로그인 잠금을 메모리에 두는 한 대짜리 구조예요. 여러 프로세스/서버로 늘리면 방이 갈라지고 제한이 우회돼요 → 인스턴스 1개로 운영하세요.');
console.log(`[보안] 프록시 ${TRUST_HOPS}단 신뢰 · 주소당 최대 ${MAX_CONN_IP}연결 · 방 최대 ${MAX_ROOMS}개 · 출처 확인 ${String(process.env.ORIGIN_CHECK || '').toLowerCase() === 'off' ? '꺼짐' : '켜짐'}`);

wss.on('connection', (ws, req) => {
  ws.on('error', () => { sec('ws_error', ws.ip); });   // 소켓 오류(너무 큰 메시지 · 갑자기 끊김)가 처리되지 않은 예외로 서버를 꺼뜨리지 않게 해요
  ws.ip = clientIp(req);
  if (!originOk(req)) { sec('origin_reject', ws.ip); return ws.close(1008, 'origin'); }
  if (FORCE_HTTPS && TRUST_HOPS && protoOf(req) === 'http' && !isLocalHost(req.headers.host)) { sec('ws_not_secure', ws.ip); return ws.close(1008, 'https only'); }   // 암호화 없는 ws:// 접속은 받지 않아요
  const nIp = (ipConns.get(ws.ip) || 0) + 1;
  if (nIp > MAX_CONN_IP || wss.clients.size > MAX_CLIENTS) { sec('conn_cap', ws.ip); return ws.close(1013, 'busy'); }
  ipConns.set(ws.ip, nIp);
  ws.once('close', () => { const n = (ipConns.get(ws.ip) || 1) - 1; if (n > 0) ipConns.set(ws.ip, n); else ipConns.delete(ws.ip); });
  ws.rl = bucket(60, 40); ws.rlHeavy = bucket(8, .5); ws.drops = 0;
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  ws.room = null;
  send(ws, listMsg());

  ws.on('message', raw => {
    if (!take(ws.rl)) { sec('rate_drop', ws.ip); if (++ws.drops > 150) { sec('rate_kill', ws.ip); ws.terminate(); } return; }   // 너무 빠르게 보내면 버리고, 계속 도배하면 끊어요
    try { onMessage(raw); } catch (e) { console.error('message error', e && e.stack || e); }   // 한 사람의 이상한 메시지가 서버 전체를 멈추지 않게 해요
  });
  const onMessage = raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.type !== 'string' || m.type.length > 16) return;   // null · 숫자 · 배열 같은 건 여기서 걸러요 (예전엔 null 하나로 서버가 꺼질 수 있었어요)
    if (HEAVY.has(m.type) && !take(ws.rlHeavy)) { sec('heavy_limit', ws.ip); return send(ws, { type: 'error', msg: '너무 빨리 눌렀어요. 잠시 뒤 다시 해 주세요' }); }
    ws.isAlive = true; ws.lastRx = Date.now();
    if (m.type === 'tstat') { const now = Date.now(); if (now - (ws.lastTstat || 0) < 1000) return; ws.lastTstat = now; return send(ws, TSTAT.snapshot()); }   // 📊 탱크 승률 통계 요청
    if (m.type === 'ping') return send(ws, { type: 'pong' });   // 클라이언트 연결 점검 (iPad 등 절전에서 돌아왔을 때 소켓이 살아 있는지 확인해요)
    if (m.type === 'rqjoin') {   // 랭크전 대기열에 들어가요
      if (ws.room || !ws.acc) return send(ws, { type: 'error', msg: ws.room ? '방에서 나온 뒤 랭크전을 할 수 있어요' : '계정을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요' });
      if (roomsFull()) return send(ws, { type: 'error', msg: FULL_MSG });
      return rankVsBot({ ws, acc: ws.acc.id, name: ACC.cleanText(m.name || ws.acc.nick || '', 8) || '플레이어', icon: ICONS.includes(fixIcon(m.icon)) ? fixIcon(m.icon) : ICONS[0], at: Date.now() });   // 랭크전은 언제나 내 티어에 맞는 AI 와 1:1 (기다리지 않고 바로)
    }
    if (m.type === 'rqleave') return send(ws, { type: 'rq', n: 0, cancel: true });   // (대기열이 없어서 그냥 닫아요)
    if (ws.room && ws.room.ranked && ['mode', 'map', 'bot', 'start', 'team'].includes(m.type)) return;   // 랭크전 방: 모드 · 맵 · AI · 팀은 바꿀 수 없고, 시간이 되면 자동으로 시작해요
    if (['auth', 'link', 'login', 'logout', 'logoutall', 'chpass', 'prof'].includes(m.type)) { accountMsg(ws, m).then(() => { const r = ws.room; if (r && !r.game && rooms.has(r.code)) toRoom(r, roomMsg(r)); }).catch(e => { console.error('account', m.type, e.message); send(ws, { type: 'accerr', op: m.type, msg: '서버 오류로 처리하지 못했어요. 잠시 뒤 다시 해 주세요' }); }); return; }
    const r0 = ws.room;
    if (r0 && r0.tour) {   // 토너먼트 진행 중: 대기실 조작은 막고, 게임 조작은 내가 뛰는 경기방으로 보내요
      if (['start', 'mode', 'map', 'tank', 'team', 'bot'].includes(m.type)) return;
      if (m.type === 'watch') { const mt = r0.tour.matches.find(x => x.id === (m.id | 0) && x.state === 'live'); if (mt && !liveMatchOf(r0, ws.slot)) setWatch(r0, ws, mt); return; }
      if (m.type === 'tourinfo') return send(ws, tourMsg(r0));
    }
    const lm = r0 && r0.tour && liveMatchOf(r0, ws.slot);
    const r = lm ? lm.room : r0;
    const name = ACC.cleanText(m.name, 8) || '플레이어';
    const icon = ICONS.includes(fixIcon(m.icon)) ? fixIcon(m.icon) : ICONS[0];

    if ((m.type === 'create' || m.type === 'solo') && !r && roomsFull()) return send(ws, { type: 'error', msg: FULL_MSG });
    if (m.type === 'create' && !r) {
      const code = newCode();
      const nr = { code, slots: Array(MAX).fill(null), mapId: 0, mode: 'ffa', game: null };
      rooms.set(code, nr);
      join(ws, nr, name, icon);
    } else if (m.type === 'solo' && !r) {   // 솔로 모드: 나 + AI 1~5명 (개인전)
      const code = newCode();
      const nr = { code, slots: Array(MAX).fill(null), mapId: 0, mode: 'ffa', game: null, solo: true, tut: !!m.tutorial, wave: (m.wave || m.adv) && !m.tutorial ? { n: 1, best: 0, carry: null, orig: null, first: null, adv: !!m.adv, rw: {} } : null };   // adv: 🗺️ 어드벤처 (웨이브 구조 위에 스테이지·보상·보스)   // tut: 튜토리얼 연습 방 (AI 1명 · 로비 없이 바로 시작 · 점수 없음)
      rooms.set(code, nr);
      nr.hb = setInterval(() => { if (nr.game) BOT.turn(nr, nr.game); }, 800);   // 안전장치: 훅을 놓쳐도 AI 차례가 멈추지 않게
      ws.room = nr;
      join(ws, nr, name, icon);
      const n = nr.tut ? 1 : Math.max(1, Math.min(MAX - 1, (+m.bots | 0) || 1));
      if (nr.wave) waveBots(nr); else for (let k = 0; k < n; k++) addBot(nr, nr.tut ? 'easy' : m.level);
      if (nr.tut) nr.slots.forEach(s => { if (s) s.tank = 'basic'; });   // 연습은 기본탄 탱크끼리 (가장 알기 쉬워요)
      toRoom(nr, roomMsg(nr));
      if (nr.tut) { newGame(nr); toRoom(nr, snapshot(nr)); pushList(); }   // 바로 시작
    } else if (m.type === 'join' && !r) {
      if (joinBlocked(ws.ip)) return send(ws, { type: 'error', msg: '방 코드를 너무 여러 번 틀렸어요. 1분 뒤에 다시 해 주세요' });
      const jc = String(m.code || '').toUpperCase().slice(0, 8), t = /^[A-Z]{4}$/.test(jc) ? rooms.get(jc) : null;
      if (!t) { joinFail(ws.ip); return send(ws, { type: 'error', msg: '방을 찾을 수 없어요' }); }
      if (t.solo) return send(ws, { type: 'error', msg: '솔로 방에는 참가할 수 없어요' });
      if (t.ranked) return send(ws, { type: 'error', msg: '랭크전 방에는 코드로 들어갈 수 없어요' });
      if (t.game || t.tour || t.bo || t.sq) return send(ws, { type: 'error', msg: '이미 게임이 진행 중이에요' });
      if (TWO_MODES.includes(t.mode) && count(t) >= 2) return send(ws, { type: 'error', msg: '2명 전용 모드라 더 들어갈 수 없어요' });
      if (!t.slots.includes(null)) return send(ws, { type: 'error', msg: '방이 가득 찼어요' });
      if (t.kicked && (t.kicked.has('ip:' + ws.ip) || (ws.acc && t.kicked.has('id:' + ws.acc.id)))) return send(ws, { type: 'error', msg: '이 방에서 강퇴되어 다시 들어갈 수 없어요' });
      join(ws, t, name, icon);
    } else if (m.type === 'leave') {
      leave(ws); send(ws, listMsg());
    } else if (r && m.type === 'priv' && !r.game && !r.solo && !r.ranked && ws.slot === host(r)) {   // 비공개 방: 방 목록에 안 보이고 코드로만 들어와요
      r.priv = !!m.on; toRoom(r, roomMsg(r)); pushList();
    } else if (r && m.type === 'kick' && !r.game && !r.tour && !r.solo && !r.ranked && ws.slot === host(r) && Number.isInteger(m.slot) && m.slot !== ws.slot) {   // 강퇴 (방장만 · 게임 시작 전)
      const s = r.slots[m.slot];
      if (s && !s.bot && s.ws) {
        const tw = s.ws; r.kicked = r.kicked || new Set(); r.kicked.add('ip:' + tw.ip); if (tw.acc) r.kicked.add('id:' + tw.acc.id);
        send(tw, { type: 'kicked', msg: '방장이 나를 방에서 내보냈어요' }); clearTimeout(s.goneT); s.gone = 0;
        leave(tw); send(tw, listMsg());
      }
    } else if (r && m.type === 'map' && !r.game && ws.slot === host(r)) {
      r.mapId = Math.max(0, Math.min(RANDOM_MAP, (+m.id) | 0));
      toRoom(r, roomMsg(r)); pushList();
    } else if (r && m.type === 'teamon' && !r.game && !r.bo && !r.sq && !r.solo && !r.ranked && ws.slot === host(r) && TEAMABLE.includes(r.mode)) {   // 방장이 팀전 켜기 / 끄기
      r.teamOn = !!m.on; toRoom(r, roomMsg(r)); pushList();
    } else if (r && m.type === 'mode' && !r.game && !r.bo && !r.sq && !r.solo && ws.slot === host(r)) {
      const nm = ['team', 'escalation', 'laser', 'sniper', 'tournament', 'chaos', 'zero', 'bull', 'bo3', 'mirror', 'banpick', 'squad', 'bomb', 'disaster', 'ap', 'cosmic', 'glitch', 'brawl', 'custom'].includes(m.mode) ? m.mode : 'ffa';
      if (TWO_MODES.includes(nm) && count(r) > 2) return send(ws, { type: 'error', msg: TWO_MSG });
      const wasTeam = r.mode === 'team'; r.mode = nm;
      if (!TEAMABLE.includes(nm)) r.teamOn = false; else if (wasTeam) r.teamOn = true;   // 팀전에서 BO5 · 드래프트 · 카오스로 바꾸면 팀 구성을 그대로 이어가요
      if (r.mode === 'zero') r.slots.forEach(sl => { if (sl && !tankOk('zero', sl.tank)) sl.tank = 'random'; });   // 제로 포인트: 금지 탱크를 골라 둔 사람은 랜덤으로 바꿔요
        // chaos: 카오스 서든데스   // tournament: 3~6명 1:1 대진   // 에스컬레이션: 개인전 규칙 + 모두 쏠 때마다 포탄이 랜덤
      toRoom(r, roomMsg(r)); pushList();
    } else if (r && m.type === 'bot' && r.solo && !r.wave && !r.game && ws.slot === host(r)) {   // AI 추가 / 제거 / 난이도 / 탱크
      const sl = r.slots[m.slot | 0];
      if (m.op === 'add') { if (r.slots.includes(null)) addBot(r, m.level); }
      else if (sl && sl.bot && m.op === 'del') r.slots[m.slot | 0] = null;
      else if (sl && sl.bot && m.op === 'level' && LEVELS[m.level]) { sl.level = m.level; nameBots(r); }
      else if (sl && sl.bot && m.op === 'tank' && isTank(m.kind) && sl.level !== 'impossible') { if (!tankOk(r.mode, m.kind)) return send(ws, { type: 'error', msg: ZERO_TANK_MSG }); sl.tank = m.kind; }
      else return;
      toRoom(r, roomMsg(r));
    } else if (r && m.type === 'team' && !r.game && !r.solo) {
      // 본인 팀은 누구나, 다른 사람의 팀은 방장만 바꿀 수 있어요
      const target = Number.isInteger(m.slot) && ws.slot === host(r) ? m.slot : ws.slot;
      if (teamRoom(r) && r.slots[target]) { r.slots[target].team = m.team === 1 ? 1 : 0; toRoom(r, roomMsg(r)); }
    } else if (r && m.type === 'tank' && !r.game && isTank(m.kind)) {
      if (!tankOk(r.mode, m.kind)) return send(ws, { type: 'error', msg: ZERO_TANK_MSG });
      r.slots[ws.slot].tank = m.kind; toRoom(r, roomMsg(r));
    } else if (r && m.type === 'ready' && !r.game && !r.solo) {   // 준비 완료 / 취소
      const sl = r.slots[ws.slot]; if (sl) { sl.ready = !!m.on; toRoom(r, roomMsg(r)); }
    } else if (r && m.type === 'start' && !r.game && !r.tour && !r.sq && !(r.bo && r.bo.wait) && ws.slot === host(r) && count(r) >= 2) {
      if (!r.solo && !r.ranked && r.slots.some((s, i) => s && !s.bot && i !== host(r) && !s.ready)) return send(ws, { type: 'error', msg: '모든 참가자가 준비 완료를 눌러야 시작할 수 있어요' });
      r.slots.forEach(s => { if (s) s.ready = false; });   // 다음 판은 다시 준비해요
      if (r.wave) { r.wave.n = 1; r.wave.carry = null; r.wave.traitOffer = null; r.wave.first = null; r.wave.rw = {}; r.wave.ths = null; r.wave.bo = null; r.wave.reward = null; r.wave.orig = r.slots[host(r)].tank; waveBots(r); }   // 웨이브 서바이벌: 1웨이브부터 새로 시작
      if (teamRoom(r)) {
        const t0 = r.slots.filter(s => s && s.team === 0).length, t1 = r.slots.filter(s => s && s.team === 1).length;
        if (!t0 || !t1) return send(ws, { type: 'error', msg: '팀전은 양 팀에 최소 1명씩 필요해요' });
      }
      if (r.mode === 'tournament' && count(r) < 3) return send(ws, { type: 'error', msg: '토너먼트는 3명 이상부터 할 수 있어요' });
      if (TWO_MODES.includes(r.mode) && count(r) !== 2) return send(ws, { type: 'error', msg: TWO_MSG });
      r.bo = isBoMode(r.mode) ? { score: Array(MAX).fill(0), set: 1, used: Array.from({ length: MAX }, () => []), orig: r.slots.map(sl => sl && sl.tank) } : null;   // BO5: 세트 스코어 · 이미 쓴 탱크 · 끝나면 되돌릴 원래 탱크
      if (r.mode === 'squad') { sqPick(r); pushList(); return; }   // 드래프트: 탱크 편성부터
      if (r.mode === 'banpick') { boPick(r, null); pushList(); return; }   // 밴픽: 첫 세트도 금지 → 선택부터
      newGame(r); toRoom(r, snapshot(r)); pushList();
    } else if (r && m.type === 'landed') {
      const g = r.game;
      if (g && g.busy && !g.orderBusy && g.phase !== 'order' && g.phase !== 'augment' && g.phase !== 'swap' && g.phase !== 'trait' && (g.turn === ws.slot || (r.solo && isBot(r, g.turn)))) resolveShot(r, g);
    } else if (r && m.type === 'move') {
      const g = r.game, now = Date.now();
      if (!g || g.phase === 'order' || g.winner !== -1 || g.busy || g.turn !== ws.slot || g.frozen || g.fuel <= 0) return;
      const icy = onIce(g, g.players[ws.slot]);   // 얼음 위에서는 이동이 느려지고 연료를 더 써요
      if (now - (ws.lastMove || 0) < (icy ? ICE_GAP : 24)) return;   // 화면은 32ms 마다 보내요 (네트워크가 들쭉날쭉해도 걸음을 버리지 않게 여유를 둬요)
      ws.lastMove = now;
      doMove(r, ws.slot, m.dir > 0 ? 1 : m.dir < 0 ? -1 : 0);
    } else if (r && m.type === 'ofire') {   // 순서 정하기: 각자 동시에 조준을 확정해요 (모두 확정하거나 시간이 끝나면 한꺼번에 발사)
      orderFire(r, ws.slot, m.angle, m.power);
    } else if (r && m.type === 'botank') {   // BO5: 다음 세트 탱크
      boChoose(r, ws.slot, m.kind);
    } else if (r && m.type === 'sqset') {   // 드래프트: 탱크 편성 확정
      sqSet(r, ws.slot, m.kinds);
    } else if (r && m.type === 'sqswap') {   // 드래프트: 파괴된 뒤 다음 탱크
      sqSwap(r, ws.slot, m.kind);
    } else if (r && m.type === 'boban') {   // BO5 밴픽: 상대가 쓸 탱크 금지
      boBan(r, ws.slot, m.kind);
    } else if (r && m.type === 'draftpick') {   // 미러전: 드래프트에서 증강 가져가기
      draftPick(r, ws.slot, m.id);
    } else if (r && m.type === 'augRe') { rerollAug(r, ws.slot);
    } else if (r && m.type === 'aug') {   // 증강 선택
      pickAug(r, ws.slot, m.id);
    } else if (r && m.type === 'charge') {   // 레일건: 충전하면 이번 턴이 끝나요 (최대 3번)
      doCharge(r, ws.slot);
    } else if (r && m.type === 'cxset') {   // 🎛️ TANK LAB 에서 확정: 재배치(포인트 다시 나누기) · 전문화(능력치 하나 +단계) — 고른 증강이 남아 있을 때만 · 서버가 규칙을 다시 확인해요
      const g = r.game, p = g && g.players[ws.slot], at = p && p.cxPend ? p.cxPend.indexOf(m.k) : -1;
      if (p && g.mode === 'custom' && p.cxb && p.hp > 0 && at >= 0) {
        if (m.k === 'cx_realloc') { const c = FAUG.CX.clean({ dm: m.dm, df: m.df, mv: m.mv, uc: m.uc, el: p.cxb.el }); if (c) p.cxb = c; }
        else if (m.k === 'cx_spec') p.cxs = ['dm', 'df', 'mv', 'uc'].includes(m.s) ? m.s : ['dm', 'df', 'mv', 'uc'].sort((a, b) => p.cxb[b] - p.cxb[a])[0];
        p.cxPend.splice(at, 1); cxRefresh(g, p); toRoom(r, snapshot(r));
      }
    } else if (r && m.type === 'shell') {   // 🎛️ 커스텀: 쏠 포탄 바꾸기 (장전한 것 중에서 · 언제든 · 쏠 때 지금 고른 포탄이 나가요)
      const g = r.game, p = g && g.players[ws.slot];
      if (p && g.mode === 'custom' && p.tank === 'basic' && p.hp > 0) { const k = typeof m.k === 'string' && p.mods.loads.includes(m.k) && FAUG.LOADS[m.k] ? m.k : null; p.shell = k; toRoom(r, { type: 'shell', i: ws.slot, k }); }
    } else if (r && m.type === 'elem') {   // 엘리먼트: 쏠 원소 바꾸기 (언제든 · 쏠 때 지금 고른 원소가 나가요)
      const g = r.game, p = g && g.players[ws.slot];
      if (p && (p.tank === 'element' || p.tank === 'splitter') && p.hp > 0) { const n = p.tank === 'splitter' ? 2 : 4; p.elem = ((m.e | 0) % n + n) % n; toRoom(r, { type: 'elem', i: ws.slot, e: p.elem }); }   // 분열탄도 같은 메시지로 모드(0 분열 · 1 파열)를 바꿔요
    } else if (r && m.type === 'ultpv') {
      if (Date.now() - (ws.pvAt || 0) >= 100) { ws.pvAt = Date.now(); const v = ultPreview(r.game, ws.slot, m.angle, m.power); if (v) send(ws, v); }
    } else if (r && m.type === 'fire') {
      doFire(r, ws.slot, m.angle, m.power, !!m.sup, false, !!m.ult);
    } else if (r && m.type === 'advSwap') { advSwap(r, ws.slot, typeof m.k === 'string' ? m.k : null);
    } else if (r && m.type === 'advPick') {   // 🗺️ 어드벤처: 보상 카드 선택
      advPick(r, ws.slot, m.k | 0, m.sub);
    } else if (r && m.type === 'fuse') {   // ⚠ 시스템:오류: 융합할 두 장
      fuseMsg(r, ws.slot, m.pick);
    } else if (r && m.type === 'trait' && r.game && isBr(r.game)) {   // 🥊 난전: 특성(궁극기) 자유 선택
      const t = brawlTrait(r.game, ws.slot, m.id, m.cx); if (t) { toRoom(r, { type: 'trait', i: ws.slot, id: t, cx: r.game.players[ws.slot].cx || null }); if (r.game.phase === 'trait' && traitDone(r.game)) finishTraitPick(r, r.game); }
    } else if (r && m.type === 'ap') {
      apAct(r, ws.slot, m.act);
    }
  };

  ws.on('close', () => {   // 잠깐 끊긴 거면 자리를 GRACE_MS 동안 맡아 둬요 (같은 계정으로 다시 접속하면 그대로 이어서 해요)
    const r = ws.room, sl = r && r.slots[ws.slot];
    if (r && sl && sl.ws === ws && !sl.bot && sl.acc && !r.tour && !r.parent && rooms.has(r.code)) {
      sl.gone = Date.now(); clearTimeout(sl.goneT);
      sl.goneT = setTimeout(() => { if (r.slots[ws.slot] === sl && sl.ws === ws) { sl.gone = 0; leave(ws); } }, GRACE_MS);
      if (r.game) toRoom(r, { type: 'note', msg: `${sl.name} 님의 연결이 끊겼어요 · 잠시 기다려요` });
      return;
    }
    leave(ws);
  });
});

server.listen(process.env.PORT || 3000, () => console.log('fortress server up'));
