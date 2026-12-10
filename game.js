const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d', { alpha: false }), W = FMAP.W, H = FMAP.H, K = FMAP.K, TS = FMAP.TS, Z = 1.6, TGS = 1.9, VW = 2000, VH = 1200, MPP = 10;   // VW×VH: 카메라가 비추는 월드 범위, MPP: 1m = 10px
const COLORS = ['#3d8bff', '#ff3b5c', '#2fe86a', '#ffb41f', '#b86bff', '#2fe0d8'];   // 네온 배경에서 잘 보이는 밝은 색
const ICONS = [['🪖', '탱크'], ['🐸', '개구리'], ['🚀', '우주선'], ['🐱', '고양이'], ['🤖', '로봇'], ['🦖', '공룡']];
const MAPS = FMAP.MAPS, RANDOM = FMAP.PUBLIC;   // 일반 맵 개수 = '랜덤' 번호 (그 뒤는 레이저·스나이퍼 전용 맵)
let ws = null, wsUrl = '', pending = null, retry = null;
let me = -1, st = null, anim = null, boom = null, fresh = true, rooms = [], curGid = null, tourSt = null;
const aims = [90, 90, 90, 90], my = { angle: 90, power: 50 };
const TEAMC = ['#3d8bff', '#ff3b5c'], TEAMN = ['A팀', 'B팀'];   // 팀전에서는 팀 색으로 통일해요
function TM(o) { return !!o && (o.mode === 'team' || !!o.team); }   // 팀전인지: 팀전 모드이거나, BO5 · 드래프트 · 카오스에서 팀전을 켠 방
const pc = i => (st && TM(st) && st.teams && st.teams[i] != null ? TEAMC[st.teams[i]] : COLORS[i]);
const TANKS = [['basic', '기본탄', '균형 잡힌 포탄 · 정통으로 6발 맞으면 파괴'], ['incendiary', '소이탄', '착탄 지점이 3초간 불타요 · 불 위의 탱크는 0.5초마다 2 피해'], ['cluster', '집속탄', '작은 포탄 8발을 한 번에 · 흩어져 날아가요'], ['homing', '유도탄', '가까운 적을 추적 · 25% 불발 · 약한 피해'], ['heavy', '광폭탄', '크고 무거운 포탄 · 느리고 사거리 70% · 피해 약 2배(38) · 폭발 면적 6배'], ['pierce', '관통탄', '드릴탄이 땅에 박히면 중력 없이 들어온 방향 그대로 일직선으로 파고 들어가 바로 공격(최대 약 900 · 못 맞히면 터지지 않고 멈춰요) · 피해는 기본탄과 같음(17) · 맞은 적은 드릴로 2씩 3번 더 드르륵 갈아요 · 피격 범위가 넓어요'], ['laser', '레이저', '직선으로 날아가며 벽·맵 경계에 4번 반사 · 파워 무관 · 기본 피해 15, 튕길 때마다 +4 (최대 31) · 판정이 넓어요 · 화면을 드래그해 적을 찾을 수 있어요'], ['carpet', '융단 폭격', '가벼운 신호탄을 던져요(피해 없음) · 땅에서 조금 구르며 붉은 연기와 빛이 피어나고 · 잠시 뒤 위에서 미사일 3발이 수직으로 떨어져요 · 미사일 1발당 정통 20 · 스치면 13 피해'], ['bumper', '범퍼', '탱탱볼처럼 2번 튀며 좌우로 2개씩 쪼개져요 · 직격 20 · 한 번 튄 탄 12 · 가장 작은 탄 8'], ['sniper', '스나이퍼', '작고 가벼운 저격탄 · 중력을 거의 안 받아 곧고 빠르게 날아가요 · 탄이 작아 맞추기 어렵지만 · 직격 50(체력의 절반) 피해'], ['rail', '레일건', '최소 1번 충전해야 발사 가능 · 최대 3번 충전(턴 소모)할수록 사거리·범위·피해 UP · 벽을 관통하는 직선 빔 · 쏘면 충전 초기화 · 피해 8/13/21/32 · 조준 중 화면(시야) 이동 불가'], ['gravity', '중력탄', '광폭탄과 같은 사거리 · 떨어진 곳에 블랙홀 생성 · 범위 안의 탱크는 끌려와 폭파 피해 16'], ['electro', '일렉트로', '전기탄이 떨어진 자리 좁은 범위 안의 적은 감전 피해 14 · 감전된 탱크에서 가장 가까운 다른 탱크(나 제외)로 전기가 흘러 피해 8을 더 줘요 · 1대1이면 흘러갈 상대가 없어서 대신 하늘에서 번개가 내리쳐 피해 8을 더 줘요'], ['grinder', '그라인더', '포탄이 땅에 닿으면 톱니바퀴가 3초 동안 땅을 타고 앞으로 굴러가요 · 닿아 있는 동안 0.1초마다 3 피해(탱크당 최대 6번) · 높은 벽도 타고 올라가요'], ['frost', '냉각탄', '얼음 포탄 · 맞은 자리 주변 바닥이 3턴간 얼어요 · 얼음 위에 있던 탱크는 자기 다음 차례에 이동할 수 없어요(조준·발사는 가능) · 얼음 바닥 위에서는 이동이 느려지고 연료를 2배로 써요 · 피해 18'], ['vampire', '흡혈탄', '기본탄과 같은 피해(17) · 적에게 입힌 피해의 절반만큼 내 체력을 회복해요 · 맞히지 못하면 회복도 없어요'], ['water', '물폭탄', '맞은 자리에 물폭탄이 터져 주변에 반원형 물 범위(반경 180)가 3턴간 남아요 · 물 범위 안의 탱크가 포탄을 쏘면 30% 확률로 불발 · 피해 26'], ['shadow', '섀도우', '까만 포탄 · 착탄 자리에 어둠 영역이 4턴간 남아요 · 영역 안에 들어간 탱크는 시야가 가려져 화면이 까맣게 되고 자기 탱크만 보여요 · 밖에서는 영역 안의 탱크가 테두리만 보여요 · 피해 24'], ['explosive', '고폭탄', '바퀴가 없어 이동 불가(연료 0) · 대신 사거리가 맵 전체를 덮어요 · 피해 40 · 폭발도 더 커요'], ['intercept', '요격탄', '탄은 기본탄과 같아서 평소처럼 쏠 수 있어요 · 2턴마다(첫 차례 · 3번째 · 5번째…) 있는 자리에 요격 터렛을 설치해요 · 터렛은 다음 설치 때까지 남고, 적 포탄이 터렛 범위에 들어오면 35% 확률로 격추해요'], ['plasma', '플라즈마', '조준한 방향으로 15° 부채꼴 광역 플라즈마를 뿜어요 · 파워 무관 · 사거리가 맵 끝까지 닿지만 멀리서 맞을수록 피해가 줄어요 (가까이 34 → 맵 맨 끝 4) · 범위 안의 적을 모두 맞혀요 · 지형에 가려진 적은 맞지 않아요'], ['echo', '에코', '조준한 방향으로 30° 부채꼴 음파를 쏴요 · 파워 무관 · 플라즈마처럼 범위 안의 적을 모두 맞히지만 사거리가 더 짧고(약 2520) 멀수록 약해져요 (가장 가까이 28 → 사거리 끝 6) · 음파라서 벽(지형)을 그대로 통과해요'], ['mortar', '박격포', '플라즈마·에코의 반대 · 멀리 떨어진 적일수록 피해가 세져요 · 쏜 자리에서 가까이 떨어지면 약하고(6) 멀리 저격할수록 강해요 (거리 약 3000에서 최대 46) · 날아갈수록 포탄이 붉게 달아올라 세지는 게 보여요 · 폭발 범위가 넓은 곡사포'], ['element', '엘리먼트', '버튼 하나로 🔥불→💧물→🪨흙→🌪️바람을 돌려 골라 쏴요 · 🔥화염구 직격 30 + 양옆 불꽃 파편 · 💧해일탄 16 + 주변 적을 옆으로 밀어내요 · 🪨대지탄 18 + 땅 대신 흙더미가 솟아요 · 🌪️돌풍탄 22 · 바람 무시 · 착탄 지점에 회오리가 생겨 안에 있는 탱크가 공중에 떠요 (이동 불가 · 걷히면 추락 피해)'], ['splitter', '분열탄', '버튼(E)으로 두 모드를 바꿔 쏴요 · 💥분열: 3초 뒤 터지며 작은 탄 6발이 주변으로 흩어져 떨어져요 (폭발 16 + 작은 탄 각 8) · 🎇파열: 깜빡이며 날아가다 2.5초 뒤 큰 폭발 + 작은 탄 10발이 사방(360°)으로 쏘아져 나가요 (큰 폭발 20 + 작은 탄 각 6 · 맵 양끝 벽에 튕겨요) · 두 모드 모두 시간 전에는 땅에 닿아도 튕기고, 적 탱크에 닿으면 바로 터져요'], ['phoenix', '피닉스', '한 번 쓰러져도 부활해요 (딱 1회) · 부활하면 체력 40(고정)으로 일어나 화염탄(착탄 지점이 3초간 불타요 · 피해 ×1.5)을 쏴요 · 부활 전에는 기본탄을 써요'], ['cactus', '캑터스', '동그란 선인장 탄을 쏴요 · 폭발 피해 14 · 맞은 탱크에는 선인장이 박혀서 3차례 동안 자기 차례가 올 때마다 가시 피해 5 (가시로는 쓰러지지 않아요) · 다시 맞히면 박힌 차례가 처음부터 다시 세져요'], ['swap', '스왑', '맞힌 탱크와 내 자리가 뒤바뀌어요 · 상대를 불길·웅덩이·토네이도 속으로 보내거나, 위험한 자리에서 빠져나와요 · 폭발 피해 18'], ['random', '랜덤', '게임이 시작될 때 탱크 종류가 무작위로 정해져요 · 누가 뭘 골랐는지는 그때까지 비밀']];
const TN = Object.fromEntries(TANKS.map(t => [t[0], t[1]])); TN.burster = '파열탄'; TN.teleport = '텔레포트탄';   // 텔레포트탄: 보급에서만 나와요   // 파열탄: 분열탄의 두 번째 모드 (에스컬레이션에서도 나와요)
const ZERO_NO_TANKS = ['plasma', 'echo', 'rail', 'homing'];   // 제로 포인트에서 못 쓰는 탱크 (서버와 같아요)
const BURST_SEC = 2.5;   // 파열탄이 터지기까지 걸리는 시간(초) — 서버(server.js)의 BURST_SEC 와 같아야 해요
const zeroBan = k => st && st.mode === 'zero' && ZERO_NO_TANKS.includes(k);
TN.escalation = '에스컬레이션';
const ESC_DESC = '에스컬레이션 모드 · 모두 쏠 때마다 포탄 종류가 무작위로 바뀌어요 · 어떤 탄이 나갈지는 발사하는 순간 정해져요(레일건·요격탄 제외) · 탱크는 고를 수 없고 조준 점선도 없어요';
const PLASMA_HALF = 7.5 * Math.PI / 180, PLASMA_RANGE = Math.ceil(Math.hypot(FMAP.W, FMAP.H)), PLASMA_MIN = 4 / 34;   // 플라즈마: 부채꼴 반각(총 15°) / 사거리(px) / 최대 사거리에서의 피해 비율 (서버 PLASMA_* 와 같은 값)
const ECHO_HALF = 15 * Math.PI / 180, ECHO_RANGE = 2520, ECHO_MIN = 6 / 28;   // 에코: 부채꼴 반각(총 30°) / 사거리(px) / 사거리 끝에서의 피해 비율 (서버 ECHO_* 와 같은 값)
const RAIL_LEN = [1700, 2450, 3300, 4500], RAIL_WF = [1, 1.4, 1.9, 2.6], RAIL_MAX = 3, RAIL_AIM_MIN = -45;   // 레일건 충전 단계별 사거리(px) / 빔 반폭 배율(×탱크 피격 반경) — 서버(server.js RAIL_LV)와 같아야 해요

const ls = {
  get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
};
function el(tag, text, parent, css) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (css) e.style.cssText = css;
  parent.appendChild(e);
  return e;
}
let augState = null, augGot = new Set(), augTick = 0;   // 증강 선택 화면 상태
function show(v) {
  const was = !$('game').hidden;
  if (v !== 'game') closeAug();
  if (v !== 'game') { hideDefeat(); hideVictory(true); }
  ['menu', 'room', 'game'].forEach(x => { $(x).hidden = x !== v; });
  fitLobby();
  if (was && v !== 'game') exitFS();
}
let account = null;   // 지금 로그인된 계정 (서버가 보내 줘요)
const sendMsg = m => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

// ---------- 테마 / 입력 초기값 ----------
function setTheme(light) {
  document.body.classList.toggle('light', light);
  $('theme').textContent = light ? '🌙 다크' : '☀️ 라이트';
  ls.set('theme', light ? 'light' : 'dark');
}
$('theme').onclick = () => setTheme(!document.body.classList.contains('light'));
setTheme(ls.get('theme') === 'light');

ICONS.forEach(([e, n]) => { const o = el('option', `${e} ${n}`, $('icon')); o.value = e; });
$('name').value = ls.get('nick') || '여행자';
$('icon').value = ls.get('icon') || ICONS[0][0];
$('url').value = ls.get('url') || (location.protocol.startsWith('http') ? location.origin : '');
// ---------- 프로필 카드: 닉네임 · 탱크 아이콘 · 배너 (이 기기에 저장돼요) ----------
const BANNERS = [
  ['aurora', '오로라', 'linear-gradient(120deg,#0f3b6e,#1fd1a5 55%,#7dff6a)'],
  ['sunset', '노을', 'linear-gradient(120deg,#5b1a6b,#ff3b5c 55%,#ffb41f)'],
  ['ocean', '심해', 'linear-gradient(120deg,#04101e,#0a5a9c 55%,#2ef2ff)'],
  ['neon', '네온', 'linear-gradient(120deg,#12041f,#ff3df2 55%,#4dd2ff)'],
  ['forest', '숲', 'linear-gradient(120deg,#062014,#1d8a4a 55%,#c6ff6a)'],
  ['ember', '불꽃', 'linear-gradient(120deg,#2a0a06,#d2491a 55%,#ffe14a)'],
  ['steel', '강철', 'linear-gradient(120deg,#10131f,#4b556e 55%,#cfd9f5)'],
  ['galaxy', '은하', 'linear-gradient(120deg,#050a1f,#3a2a9c 55%,#b06bff)'],
];
const NICKS = ['번개', '불꽃', '포격수', '철갑', '돌격대', '저격수', '폭풍', '탱커', '여행자'];
let bannerId = ls.get('banner') || BANNERS[0][0];
if (!BANNERS.some(b => b[0] === bannerId)) bannerId = BANNERS[0][0];
function paintProfile() {
  const name = $('name').value.trim() || '여행자', b = BANNERS.find(x => x[0] === bannerId);
  $('pvName').textContent = name; $('pvIcon').textContent = $('icon').value;
  $('pvBanner').style.background = b[2]; $('pvBn').textContent = b[1] + ' 배너';
  [...$('avs').children].forEach(x => x.classList.toggle('on', x.textContent === $('icon').value));
  [...$('bns').children].forEach(x => x.classList.toggle('on', x.dataset.id === bannerId));
  if (account) paintProfileTier();   // 계정이 있으면 프로필 카드를 티어색으로
}
ICONS.forEach(([e, n]) => { const b = el('button', e, $('avs')); b.title = n; b.onclick = () => { $('icon').value = e; ls.set('icon', e); paintProfile(); }; });
BANNERS.forEach(([id, n, css]) => { const b = el('button', n, $('bns'), `background:${css}`); b.dataset.id = id; b.onclick = () => { bannerId = id; ls.set('banner', id); paintProfile(); }; });
$('name').oninput = () => { ls.set('nick', $('name').value.trim()); paintProfile(); };
$('dice').onclick = () => { $('name').value = (NICKS[Math.random() * NICKS.length | 0] + (Math.random() * 90 + 10 | 0)).slice(0, 8); ls.set('nick', $('name').value); paintProfile(); };
paintProfile();
const profile = () => {
  const name = $('name').value.trim() || '여행자';
  ls.set('nick', name); ls.set('icon', $('icon').value);
  if (account && (account.nick !== name || account.icon !== $('icon').value)) { account.nick = name; account.icon = $('icon').value; sendMsg({ type: 'prof', nick: name, icon: $('icon').value }); }   // 계정에도 닉네임 · 아이콘을 저장해요
  return { name, icon: $('icon').value };
};

// ---------- 서버 연결 ----------
function toWs(u) {
  u = u.trim().replace(/\/+$/, '');
  if (!u) return '';
  if (/^wss?:\/\//.test(u)) return u;
  if (/^https?:\/\//.test(u)) return u.replace(/^http/, 'ws');
  return (/^(localhost|127\.|192\.168\.)/.test(u) ? 'ws://' : 'wss://') + u;
}
function setConn(level, text) { $('conn').textContent = ['🔴 ', '🟡 ', '🟢 '][level] + text; }

// ---------- 연결 점검: iPad 가 절전·백그라운드에 갔다 오면 소켓이 조용히 죽어 있는 경우가 많아요 ----------
let lastRx = Date.now();
function probe() {   // 지금 연결이 살아 있는지 확인: 응답이 없으면 끊고 다시 연결해요
  if (!ws) return;
  if (ws.readyState > 1) { try { ws.onclose && ws.onclose(); } catch (e) {} return; }
  if (ws.readyState !== 1) return;
  const s = ws, t0 = Date.now(); try { s.send('{"type":"ping"}'); } catch (e) {}
  setTimeout(() => { if (ws === s && lastRx < t0) { try { s.close(); } catch (e) {} if (ws === s && s.onclose) s.onclose(); } }, 9000);   // 9초 안에 아무 응답도 없으면 죽은 연결이에요 (서버가 잠깐 바쁠 때 멀쩡한 연결을 끊지 않게 6초 → 9초)
}
setInterval(() => { if (document.visibilityState === 'visible' && ws && ws.readyState === 1) { if (Date.now() - lastRx > 12000) probe(); else try { ws.send('{"type":"ping"}'); } catch (e) {} } }, 8000);   // 주기적인 점검 겸 유휴 종료 방지
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { lastT = 0; probe(); } });
addEventListener('pageshow', e => { if (e.persisted) probe(); });
addEventListener('online', () => probe());
function connect() {
  clearTimeout(retry);
  const u = toWs($('url').value);
  if (!u) { setConn(0, '서버 URL을 입력해 주세요'); return; }
  wsUrl = u; ls.set('url', $('url').value.trim());
  if (ws) { ws.onclose = null; ws.close(); }
  setConn(1, '연결 중... (Render 무료 서버는 깨어나는 데 최대 1분 걸려요)');
  let s;
  try { s = new WebSocket(u); } catch (e) { setConn(0, '올바르지 않은 주소예요'); return; }
  ws = s;
  s.onopen = () => {
    if (ws !== s) return;
    setConn(2, '서버에 연결됨'); $('msg').textContent = '';
    if (lostAt) { anim = null; clearTimeout(recoWait); recoWait = setTimeout(() => { if (lostAt) recoGiveUp(); }, 5000); }   // 다시 붙었는데 서버가 자리를 못 찾으면(너무 늦었거나 서버가 다시 켜졌으면) 처음 화면으로
    sendMsg({ type: 'auth', token: ls.get('acc@' + u) });   // 계정: 저장된 토큰으로 로그인 (없으면 서버가 게스트 계정을 만들어 줘요)
    if (pending) { const p = pending; pending = null; sendMsg(p); }
  };
  s.onmessage = e => { if (ws !== s) return; lastRx = Date.now(); window.BOOT && BOOT.step('net'); let m; try { m = JSON.parse(e.data); } catch (er) { return; } try { onMsg(m); } catch (er) { console.error('onMsg', m && m.type, er); } };   // 메시지 하나를 처리하다 에러가 나도 다음 메시지는 계속 받아요
  s.onclose = () => {
    if (ws !== s) return;
    ws = null;
    if (st && me >= 0 && (lostAt || account)) {   // 방이나 게임 안이면: 화면은 그대로 두고 금방 다시 붙어요 (서버가 45초 동안 자리를 맡아 둬요)
      if (!lostAt) { lostAt = Date.now(); recoTry = 0; }
      if (Date.now() - lostAt < RECO_MS) { recoShow(true); setConn(1, '연결이 끊겼어요. 다시 연결하는 중...'); retry = setTimeout(connect, [400, 900, 1500, 2500][Math.min(3, recoTry++)]); return; }
      recoGiveUp(); return;
    }
    show('menu'); me = -1; st = null; anim = null; if (rqOn) rqShow(false);
    setConn(0, '연결이 끊겼어요. 다시 연결하는 중...');
    retry = setTimeout(connect, 2500);
  };
}
// ---------- 끊겼다 다시 붙기 ----------
const RECO_MS = 42000;
setTimeout(() => { const b = $('recox'); if (b) b.onclick = () => { if (ws) { try { ws.send('{"type":"leave"}'); } catch (e) {} } recoGiveUp(); $('msg').textContent = ''; }; }, 0);
let lostAt = 0, recoTry = 0, recoWait = null, recoTick = null;
function recoShow(on) {
  const o = $('reco'); o.hidden = !on; clearInterval(recoTick);
  if (on) { const f = () => { const left = Math.max(0, Math.ceil((RECO_MS - (Date.now() - lostAt)) / 1000)); $('recot').textContent = `다시 연결하는 중... (${left}초)`; }; f(); recoTick = setInterval(f, 500); }
}
function recoDone() { lostAt = 0; clearTimeout(recoWait); recoShow(false); setConn(2, '서버에 연결됨'); showBanner('다시 연결됐어요', '이어서 해요'); }
function recoGiveUp() {
  lostAt = 0; clearTimeout(recoWait); recoShow(false);
  show('menu'); me = -1; st = null; anim = null; if (rqOn) rqShow(false);
  $('msg').textContent = '연결이 오래 끊겨서 방에서 나왔어요';
  if (!ws) { setConn(0, '연결이 끊겼어요. 다시 연결하는 중...'); clearTimeout(retry); retry = setTimeout(connect, 1500); }
}
function act(m) {
  if (toWs($('url').value) !== wsUrl || !ws || ws.readyState > 1) { pending = m; connect(); $('msg').textContent = '서버에 연결하는 중이에요...'; return; }
  if (ws.readyState === 0) { pending = m; $('msg').textContent = '서버에 연결하는 중이에요...'; return; }
  sendMsg(m);
}
$('url').onchange = connect;

function onAccount(m) {
  if (m.type === 'accerr') { accMsg(m.msg, true); return; }
  if (m.token) ls.set('acc@' + wsUrl, m.token);
  account = m.acc; if (m.rank != null) myRank = m.rank;
  if (rqWant && ws && ws.readyState === 1) { rqWant = false; sendMsg({ type: 'rqjoin', ...profile() }); }   // 랭크전 버튼을 누른 채로 연결됐어요
  if (m.op === 'login' && account.nick) { $('name').value = account.nick; if (account.icon) $('icon').value = account.icon; ls.set('nick', account.nick); ls.set('icon', $('icon').value); paintProfile(); }
  else if (!account.nick) profile();   // 새 계정: 지금 닉네임 · 아이콘을 계정에 저장
  else if (account.nick !== ($('name').value.trim() || '여행자')) profile();
  accForm(null);
  accMsg({ link: '아이디를 연결했어요. 이제 다른 기기에서도 로그인할 수 있어요', login: '로그인했어요', logout: '로그아웃했어요 · 새 게스트 계정으로 바뀌었어요', chpass: '비밀번호를 바꿨어요 · 다른 기기에서는 로그아웃됐어요', logoutall: '이 기기만 남기고 다른 기기는 모두 로그아웃했어요' }[m.op] || '', false);
  paintAcc();
}
function onMsg(m) {
  if (m.type === 'account' || m.type === 'accerr') return onAccount(m);
  if (m.type === 'room' && st && st.tut) { tutLeave(true); return; }   // 튜토리얼 연습판은 끝나면 대기실 없이 메뉴로 돌아가요
  if (m.type === 'rp') return onRp(m);   // 티어 점수 결과
  if (m.type === 'rq') return onRq(m);   // 랭크전 대기열
  if (m.type === 'rooms') { rooms = m.rooms; renderRooms(); }
  else if (m.type === 'joined') me = m.you;
  else if (m.type === 'resumed') { recoDone(); }
  else if (m.type === 'note') { if (st && st.players) showBanner(m.msg); else { $('rmsg').textContent = m.msg; } }
  else if (m.type === 'error') { $('msg').textContent = m.msg; $('rmsg').textContent = m.msg; }
  else if (m.type === 'kicked') { me = -1; st = null; anim = null; show('menu'); $('msg').textContent = '🚪 ' + m.msg; }
  else if (m.type === 'state' && m.gid !== curGid) { anim = null; closeAug(); hideRank(); apply(m); }   // 다른 게임(토너먼트의 다음 경기 · 관전할 경기)으로 바뀌었어요: 이전 연출은 버려요
  else if (m.type === 'room' || m.type === 'state') { if (anim) anim.pending = m; else apply(m); }
  else if (m.type === 'tour') {   // 대진표 갱신: 경기 중인 사람에게는 자동으로 띄우지 않아요 (시작 배너로 상대를 알려줘요)
    tourSt = m; renderTour();
    const playing = m.matches.some(mt => mt.state === 'live' && mt.p.includes(me));
    if (m.show && (m.champ >= 0 || !playing)) openTour(m.champ >= 0 ? 0 : 5200);
  }
  else if (m.type === 'tstat') { tstat = m; if (!$('tstp').hidden) paintTstat(); }   // 📊 탱크 승률 통계가 왔어요
  else if (m.type === 'crate' && m.ev === 'pick') {   // 📦 누군가 보급 상자를 먹었어요
    [st, anim && anim.pending].forEach(t => { if (!t || !t.players) return; if (t.crate && t.crate.id === m.id) t.crate = null; const q = t.players[m.i]; if (q) { q.hp = m.hp; q.dbl = m.dbl ? 1 : 0; q.sup = m.sup || null; } });
    crateGot(m); ui();
  }
  else if (m.type === 'apfx') {   // ⚡ 행동력 사용 알림
    const q = st && st.players && st.players[m.i];
    if (q) { q.ap = m.ap; if (m.hp != null) q.hp = m.hp;
      const txt = m.act === 'move' ? '🛞 연료 충전' : m.act === 'fix' ? `🔧 +${m.heal}` : '⏭ 행동력 아껴 두기';
      FX.floats.push({ x: q.x, y: q.y - 120, t: 0, txt, big: false });
      try { m.act === 'fix' ? SFX.heal && SFX.heal(q.x) : SFX.tap && SFX.tap(); } catch (e) {} }
    ui();
  }
  else if (m.type === 'moved') {
    const t = anim ? anim.pending : st;
    if (t && t.players) { const p = t.players[m.i]; if (p.x !== m.x) SFX.move(m.i, m.x, m.i === me); else if (m.i === me && !(m.fuel > 0)) SFX.sputter(p.x); p.x = m.x; p.y = m.y; p.lift = m.lift || 0; t.fuel = m.fuel; }   // 엔진·궤도 소리 / 연료가 바닥나면 털털
    ui();
  }
  else if (m.type === 'turn') {   // 포탄이 끝나서 차례가 넘어갔어요 (애니메이션 중이면 끝난 뒤 적용될 상태에 반영)
    const t = anim ? anim.pending : st;
    if (t && t.players && m.healFx) { const hk = JSON.stringify(m.healFx) + m.turn; if (window.__hk !== hk) { window.__hk = hk; m.healFx.forEach(f => { const q = t.players[f.i]; if (!q) return; q.hp = f.hp; FX.floats.push({ x: q.x, y: q.y - 120, t: 0, txt: `${f.why} +${f.d}`, big: false, heal: true }); }); } }   // ⏳ 장기전 회복
    if (t && t.players && m.sh) m.sh.forEach((v, i) => { if (t.players[i]) t.players[i].sh = v; });
    if (t && t.players && m.bossFx) { const bk = JSON.stringify(m.bossFx) + m.turn; if (window.__bk !== bk) { window.__bk = bk; bossAbFx(m.bossFx, t); } }   // 👑 보스 특수 능력
    if (t && t.players && m.tor) {   // 🌪️ 회오리 목록 · 떠 있는 탱크 높이 · 걷힌 뒤 추락 피해
      t.tor = m.tor;
      if (m.lift) m.lift.forEach((h, i) => { const q = t.players[i]; if (q) { q.lift = h; if (t.terrain && q.on) q.y = t.terrain[q.x] - h; } });
      if (m.fall) m.fall.forEach(f => { const q = t.players[f.i]; if (!q) return; q.hp = f.hp; FX.floats.push({ x: q.x, y: q.y - 120, t: 0, txt: '🌪️-' + f.d, big: false }); SFX.fall(q.x); elFx('dust', q.x, t.terrain ? t.terrain[q.x] : q.y, 14); FX.shake = Math.max(FX.shake, 5); });
    }
    if (t && t.players) { if (m.chaosLeft !== undefined) t.chaosLeft = m.chaosLeft; if (m.natLeft !== undefined) t.natLeft = m.natLeft; if (m.cos !== undefined) t.cos = m.cos; if (m.fz !== undefined) t.fz = m.fz; if (m.glLeft !== undefined) t.glLeft = m.glLeft; if (m.bossPat !== undefined) t.bossPat = m.bossPat; if (m.rings) t.rings = m.rings; t.crate = m.crate || null; if (m.turn !== t.turn) t.turnSeqKey = (t.turnSeqKey || 0) + 1; t.tEnd = m.tleft != null ? performance.now() + m.tleft : 0; t.turn = m.turn; t.wind = m.wind; t.fuel = m.fuel; t.fuelMax = m.fuelMax; t.busy = false; t.frozen = !!m.frozen; if (m.ice) t.ice = m.ice; if (m.water) t.water = m.water; if (m.pools) t.pools = m.pools; if (m.ap) { m.ap.forEach((v, i) => { if (t.players[i]) t.players[i].ap = v; }); t.apCost = m.apCost; t.apFixed = !!m.apFixed; } if (m.dark) t.dark = m.dark; if (m.th) m.th.forEach((z, i) => { if (t.players[i]) t.players[i].th = z; }); if (m.prick) m.prick.forEach(f => { const q = t.players[f.i]; if (!q) return; q.hp = f.hp; prickFx(f, q); }); if (m.frz) m.frz.forEach((z, i) => { if (t.players[i]) t.players[i].frz = z; }); if (m.tk) m.tk.forEach((z, i) => { const q = t.players[i]; if (!q) return; const nt = m.tur && m.tur[i] ? m.tur[i] : null; if (nt && (!q.tur || q.tur.x !== nt.x || q.tur.y !== nt.y) && q.on && q.hp > 0) FX.floats.push({ x: nt.x, y: nt.y - 130, t: 0, txt: '🛡️ 요격 터렛 설치', big: false }); q.ticket = z; q.tur = nt; }); }
    hideRank();
    ui();
  }
  else if (m.type === 'fz') { if (st) st.fz = m.fz; if (anim && anim.pending) anim.pending.fz = m.fz; fzReopen = false; ui(); }   // ⚠ 시스템:오류: 누군가 융합할 두 장을 골랐어요
  else if (m.type === 'advReward') showAdvReward(m);
  else if (m.type === 'advTank') showAdvTank(m);
  else if (m.type === 'advSwapped') { setTimeout(() => { $('advtk').hidden = true; }, 700); }
  else if (m.type === 'advPicked') { setTimeout(() => { $('advrw').hidden = true; }, 700); }
  else if (m.type === 'nature') natureFx(m);   // 🌋 자연재해
  else if (m.type === 'burn') {   // 불길 틱: 체력/불길 갱신 (애니메이션 중이면 끝난 뒤 적용될 상태에 반영)
    const t = anim ? anim.pending : st;
    if (t && t.players) {
      if (!anim) m.hp.forEach((h, i) => { const p = t.players[i]; if (p && p.on && h < p.hp) FX.floats.push({ x: p.x, y: p.y - 120, t: 0, txt: '-' + (p.hp - h), big: false }); });
      if (!anim) m.hp.forEach((h, i) => { const p = t.players[i]; if (p && p.on && p.hp > 0 && h <= 0) killTank(i, t); });   // 불길에 쓰러지면 그 자리에서 폭발
      m.hp.forEach((h, i) => { if (t.players[i]) t.players[i].hp = h; });
      if (m.fires && m.fires.length) SFX.burn(m.fires[0].x);
      t.fires = m.fires; const now = performance.now(); t.fires.forEach(f => { f.at = now; });
    }
    ui();
  }
  else if (m.type === 'augment') { augGot = new Set(); closeTour(); openAug(m); }
  else if (m.type === 'augReroll') { if (augState && !augState.picked) { augState.offers = m.offers; augState.lvs = m.lvs || []; augState.rr = m.rr | 0; SFX.card(3); $('acards').classList.remove('rrl'); void $('acards').offsetWidth; $('acards').classList.add('rrl'); renderAug(); } }   // 🎲 다시 뽑기 결과   // 증강 선택 시작 (내 선택지)
  else if (m.type === 'augpicked') { augGot.add(m.i); updAug(); }
  else if (m.type === 'augdone') {   // 모두 골랐어요: 선택 화면을 닫고 각 탱크 위에 고른 증강을 잠깐 띄워요
    closeAug();
    const t = anim ? anim.pending : st;
    if (t && t.players) Object.entries(m.picks).forEach(([i, id]) => { const p = t.players[i], a = FAUG.byId[id], lv = m.lvs && m.lvs[i] > 1 ? m.lvs[i] : 0; if (p && a) FX.floats.push({ x: p.x, y: p.y - 150, t: 0, txt: a.icon + ' ' + a.name + (lv ? ' ⬆Lv.' + lv : ''), aug: (FAUG.RARITY.find(r => r.id === (a.rarity || 'common')) || {}).color || '#c9d3f2', big: a.rarity === 'legendary' || lv >= FAUG.LV_MAX }); });
  }
  else if (m.type === 'ofired') {   // 누군가 조준을 확정했어요
    const t = anim ? anim.pending : st;
    if (t && t.ofired) t.ofired[m.i] = true;
    ui();
  }
  else if (m.type === 'oshot') {   // 순서 정하기: 각자 자기 맵에서 쏜 결과 → 내 포탄만 내 맵에서 날아가고, 모두의 기록은 순위 카드로 보여줘요
    const vp = st && st.phase === 'order' && st.vp !== undefined ? st.vp : -1;
    const mine = m.shots.filter(s => s.by === vp);
    mine.forEach(sh => { aims[sh.by] = sh.angle; fireFx(sh.by, sh.angle); SFX.fire({ by: sh.by, kind: 'basic' }); });   // 순서 정하기 발사음
    orderMarks = [];
    if (!mine.length) { apply(m.state); showRank(m.ranks, m.seed); }
    else anim = { order: true, seed: !!m.seed, ranks: m.ranks, shells: mine.map(s => ({ path: s.path, impact: s.impact, by: s.by, boomed: false })), i: 0, pending: m.state, by: -1, kind: 'basic', dud: false };
    ui();
  }
  else if (m.type === 'elem') { if (st && st.players && st.players[m.i] && m.i !== me) { SFX.clack(st.players[m.i].x, false); st.players[m.i].elem = m.e; ui(); } }   // 다른 엘리먼트 탱크가 원소를 바꿨어요 (포탑 구슬 색)
  else if (m.type === 'chaos') showChaos(m);
  else if (m.type === 'bopick') openBoPick(m);   // BO5: 다음 세트 탱크 고르기
  else if (m.type === 'bopicked') { if (boP && (!m.stage || m.stage === boP.stage)) { boP.picked = m.picked; paintBoPick(); } }
  else if (m.type === 'draft') { augGot = new Set(); closeTour(); openDraft(m); }   // 미러전: 증강 드래프트 시작
  else if (m.type === 'draftpick') draftPicked(m);
  else if (m.type === 'sqpick') openSquad(m);   // 드래프트 모드: 탱크 편성
  else if (m.type === 'sqpicked') { if (boP && boP.stage === 'squad') { boP.picked = m.picked; paintSq(); } }
  else if (m.type === 'swap') openSwap(m);   // 내 탱크가 파괴됐어요: 다음 탱크 고르기
  else if (m.type === 'swapwait') { const nm = (m.who || []).map(i => st && st.players && st.players[i] ? st.players[i].name : '').filter(Boolean).join(', '); showBanner('💥 탱크 파괴!', `${nm}님이 다음 탱크를 고르는 중…`); }
  else if (m.type === 'swappicked') { if (boP && boP.stage === 'swap') { (boP.picked = boP.picked || []).push(m.i); paintSq(); } }
  else if (m.type === 'swapdone') { closeBoPick(); Object.keys(m.picks).forEach(i => revive(+i)); const nm = i => st && st.players && st.players[i] ? st.players[i].name : 'P' + (i + 1); showBanner('🎴 탱크 교체!', Object.entries(m.picks).map(([i, k]) => `${+i === me ? '나' : nm(+i)} → ${TN[k] || k}`).join(' · ')); }   // 카오스 서든데스: 모두에게 무작위 증강
  else if (m.type === 'charged') {   // 레일건 충전: 포구에 전기가 모이는 연출 (턴은 서버가 곧 넘겨요)
    const p = (st && st.players && st.players[m.by]);
    if (p) { SFX.charge(p.x, m.charge); (FX.charges = FX.charges || []).push({ i: m.by, lv: m.charge, t: 0 }); FX.floats.push({ x: p.x, y: p.y - 130, t: 0, txt: `⚡ 충전 ${m.charge}/${RAIL_MAX}`, big: m.charge >= RAIL_MAX }); }
  }
  else if (m.type === 'shot') { if (m.harm && m.res && m.res.length && st && st.players[m.by]) { const q = st.players[m.by]; FX.floats.push({ x: q.x, y: q.y - 150, t: 0, txt: '✨ 공명 · ' + m.res.join(' · '), big: true }); }
    if (m.tele) teleSched(m); if (m.swap) swapSched(m); if (m.cosHit) cosSched(m); aims[m.by] = m.angle; fireFx(m.by, m.angle); SFX.fire(m); if (m.esc && st && st.players && st.players[m.by]) { const q = st.players[m.by]; FX.floats.push({ x: q.x, y: q.y - 130, t: 0, txt: '🎲 ' + (TN[m.kind] || m.kind), big: false }); } anim = { shells: m.shells.map(s => ({ path: s.path, impact: s.impact, hit: s.hit ?? null, hd: s.hd || 0, boomed: false, gen: s.gen || 0, splits: s.splits || [], small: !!s.small, jumbo: !!s.jumbo, icpt: !!s.icpt, frag: !!s.frag, lz: !!s.lz, lbn: s.lbn || null, tgt: s.tgt ?? null, lock: !!s.lock, dual: !!s.dual, hk: s.k | 0, sub: !!s.sub, n0: s.n0 || 0, bnc: s.bnc || null })), i: 0, pending: m.state, el: m.el || null, lzr: m.lzr || null, by: m.by, kind: m.kind, dud: m.dud, wet: !!m.wet, carpet: m.carpet, beam: m.beam || 1, rail: m.rail || null, plasma: m.plasma || null, echo: m.echo || null, grav: m.grav || null, zone: m.zone || null, mo: m.mo || null, fz: m.fz || null, harm: !!m.harm, car: m.car || null, pay: m.pay || null, pays: m.pays || (m.pay ? [m.pay] : []), icpt: (m.icpt || []).map(e => ({ ...e, done: false })), bsig: m.bsig || null }; ui(); }
}

// ---------- 메뉴 ----------
$('create').onclick = () => act({ type: 'create', ...profile() });
// ---------- 솔로 모드 ----------
const LV = { easy: ['easy', '#5dffb0', '조준이 거칠고 바람을 잘 못 읽어요 · 처음 해보거나 연습할 때'], normal: ['normal', '#ffd23a', '꽤 정확하게 쏘고 위치도 잡아요 · 바람을 대체로 읽어요'], hard: ['hard', '#ff5a6a', '거의 정확한 조준 · 바람까지 계산하고 좋은 자리를 찾아 약한 적부터 노려요'], expert: ['expert', '#c04dff', '오차 거의 0 · 촘촘한 탐색 · 반격 위험까지 따져 자리를 잡고 다친 적을 끝까지 물고 늘어져요'], insane: ['insane', '#ff3fa4', 'expert보다 더 정밀한 조준 · 더 빨리 판단하고 약한 적을 집요하게 노려요 · 탱크는 마음대로 써요'], impossible: ['impossible', '#ff2d55', 'expert와 같은 실력 · 대신 스나이퍼나 레이저만 써서 맵 어디서든 정확하게 꽂아요'] };
let soloLv = LV[ls.get('soloLv')] ? ls.get('soloLv') : 'normal', soloN = Math.min(5, Math.max(1, +ls.get('soloN') || 1)), soloWave = ls.get('soloWave') === '1', soloAdv = ls.get('soloAdv') === '1';   // soloWave: 🌊 웨이브 서바이벌 · soloAdv: 🗺️ 어드벤처
function paintSolo() {
  $('swave').className = 'opt' + (soloWave ? ' on' : ''); $('sadv').className = 'opt' + (soloAdv ? ' on' : ''); $('sdiff').style.display = soloWave || soloAdv ? 'none' : ''; $('scrow').style.display = soloWave || soloAdv ? 'none' : 'flex';   // 웨이브에서는 AI 수 · 난이도가 웨이브에 맞춰 자동으로 정해져요
  $('sdiff').innerHTML = ''; $('scnt').innerHTML = '';
  Object.entries(LV).forEach(([k, [n, c, d]]) => { const b = el('button', null, $('sdiff')); b.className = 'opt' + (k === soloLv ? ' on' : ''); b.style.setProperty('--c', c); b.innerHTML = `<b style="color:${c}">${n}</b><span>${d}</span>`; b.onclick = () => { soloLv = k; ls.set('soloLv', k); paintSolo(); }; });
  [1, 2, 3, 4, 5].forEach(n => { const b = el('button', n + '명', $('scnt')); b.className = n === soloN ? 'on' : ''; b.onclick = () => { soloN = n; ls.set('soloN', String(n)); paintSolo(); }; });
}
$('swave').onclick = () => { soloWave = !soloWave; if (soloWave) soloAdv = false; ls.set('soloWave', soloWave ? '1' : '0'); ls.set('soloAdv', soloAdv ? '1' : '0'); paintSolo(); };
$('sadv').onclick = () => { soloAdv = !soloAdv; if (soloAdv) soloWave = false; ls.set('soloWave', soloWave ? '1' : '0'); ls.set('soloAdv', soloAdv ? '1' : '0'); paintSolo(); };
$('solo').onclick = () => { paintSolo(); $('sdlg').hidden = false; };
$('sx').onclick = () => { $('sdlg').hidden = true; };
$('sdlg').onclick = e => { if (e.target === $('sdlg')) $('sdlg').hidden = true; };
$('sgo').onclick = () => { $('sdlg').hidden = true; act({ type: 'solo', level: soloLv, bots: soloN, wave: soloWave, adv: soloAdv, ...profile() }); };
$('join').onclick = () => joinRoom($('code').value);
function joinRoom(code) { $('msg').textContent = ''; act({ type: 'join', code, ...profile() }); }

function renderRooms() {
  const box = $('rooms'); box.textContent = ''; $('rcnt').textContent = rooms.length ? rooms.length + '개' : '';
  if (!rooms.length) (box.innerHTML = '<div class="rempty"><div><svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#5a6aa0" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v8M8 12h8"></path></svg><span style="font-size:22px;font-weight:700;color:#cfd9f5">열린 방이 없어요</span><span style="font-size:15px">오른쪽 아래 방 만들기로 첫 방을 열어 보세요</span></div></div>');
  rooms.forEach(r => {
    const b = el('button', null, box), cap = r.mode === 'mirror' || r.mode === 'banpick' ? 2 : 6, full = r.count >= cap, dead = r.playing || full, col = dead ? '#ff8a6a' : TM(r) ? '#4dd2ff' : r.mode === 'escalation' ? '#ffb347' : r.mode === 'laser' ? '#7df3ff' : r.mode === 'sniper' ? '#c58cff' : r.mode === 'tournament' ? '#ffd23a' : r.mode === 'chaos' ? '#ff4d8a' : r.mode === 'mirror' ? '#d9a8ff' : r.mode === 'banpick' ? '#ff9f5a' : r.mode === 'squad' ? '#5ad6a0' : r.mode === 'bomb' ? '#ff6a3d' : r.mode === 'disaster' ? '#ff7a3a' : '#5dffb0';
    b.className = 'rc'; b.style.setProperty('--c', col);
    b.innerHTML = `<span class="blob"></span><span class="rt"><span class="cp pp">${r.team && r.mode !== 'team' ? '팀 ' : ''}${r.mode === 'team' ? '팀전' : r.mode === 'escalation' ? '에스컬레이션' : r.mode === 'laser' ? '레이저' : r.mode === 'sniper' ? '스나이퍼' : r.mode === 'tournament' ? '토너먼트' : r.mode === 'chaos' ? '카오스' : r.mode === 'zero' ? '제로 포인트' : r.mode === 'bull' ? '불스아이' : r.mode === 'bo3' ? 'BO5' : r.mode === 'mirror' ? '미러전' : r.mode === 'banpick' ? 'BO5 밴픽' : r.mode === 'squad' ? '드래프트' : r.mode === 'bomb' ? '폭탄 돌리기' : r.mode === 'disaster' ? '자연재해' : r.mode === 'cosmic' ? '코스믹' : r.mode === 'glitch' ? '시스템:오류' : r.mode === 'ap' ? '행동력' : '개인전'}</span><span class="st">${r.playing ? '게임 중' : full ? '가득 참' : r.count + ' / ' + cap}</span></span><span class="rcode">${esc(r.code)}</span><span class="rb"><span class="rh">${esc(r.host)}의 방</span><span class="chp"><i></i>${FMAP.DUEL[r.mode] !== undefined ? esc(MAPS[FMAP.DUEL[r.mode]].name) : r.map === RANDOM ? '랜덤 맵' : esc(MAPS[r.map].name)}</span></span>`;
    b.disabled = r.playing || r.count >= cap;
    b.onclick = () => joinRoom(r.code);
  });
}

// ---------- 대기실 ----------
function preview(c, id) {
  const x = c.getContext('2d');
  if (id === RANDOM) {
    x.fillStyle = '#0a1230'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff'; x.font = `700 ${c.height * .55 | 0}px 'Chakra Petch',sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', c.width / 2, c.height / 2);
    return;
  }
  const m = MAPS[id], TC = tcol(m), t = FMAP.terrain(id), sx = c.width / W, sy = c.height / H;
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#04050d'); g.addColorStop(1, m.sky[1]);
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter';
  [[.2, .3, TC.h + 150], [.75, .2, 355], [.5, .55, 285]].forEach(([px, py, hu]) => {
    const rg = x.createRadialGradient(c.width * px, c.height * py, 0, c.width * px, c.height * py, c.width * .45);
    rg.addColorStop(0, hsl(hu, 90, 52, .3)); rg.addColorStop(1, hsl(hu, 90, 40, 0)); x.fillStyle = rg; x.fillRect(0, 0, c.width, c.height);
  });
  x.globalCompositeOperation = 'source-over';
  const P = new Path2D(); P.moveTo(0, c.height);
  const E = new Path2D();
  for (let i = 0; i < W; i += 4) { P.lineTo(i * sx, t[i] * sy); i ? E.lineTo(i * sx, t[i] * sy) : E.moveTo(0, t[0] * sy); }
  P.lineTo(c.width, c.height);
  x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
  x.lineWidth = 7; x.strokeStyle = TC.glow(.2); x.stroke(E);
  x.globalCompositeOperation = 'source-over';
  const gf = x.createLinearGradient(0, 10, 0, c.height); gf.addColorStop(0, TC.top); gf.addColorStop(.5, TC.mid); gf.addColorStop(1, TC.bot);
  x.fillStyle = gf; x.fill(P);
  x.lineWidth = 1.4; x.strokeStyle = TC.lite(.6); x.stroke(E);
}
// ---- 대기실 (1280×720 디자인 무대) ----
const TANKC = { glitch: '#ff3b5c', swap: '#ff5fd2', cactus: '#6fd24a', teleport: '#c08aff', basic: '#fff6b0', incendiary: '#ff8a1e', cluster: '#ffd23a', homing: '#4dffe0', heavy: '#d0a15a', pierce: '#ff4d6a', laser: '#7df3ff', carpet: '#ff5a3c', bumper: '#7dff6a', sniper: '#c58cff', rail: '#4d7bff', gravity: '#b84dff', electro: '#d4ff3a', grinder: '#c4cfdf', random: '#c9d3ff' , frost: '#b4e6ff' , vampire: '#ff3b5c', water: '#4dc3ff', shadow: '#b07cff', explosive: '#ff7a45', intercept: '#5df0b4', plasma: '#ff5af0', echo: '#2fd6c4', mortar: '#a8c24a', escalation: '#ffb347', element: '#ff9d5c', splitter: '#ffcf4a', burster: '#ff3d8b', phoenix: '#ff6a2a' };   // 탱크 종류별 포인트 색
// ---------- 가벼운 모드: 프레임이 계속 느리면 번짐(shadowBlur) 효과를 꺼서 부드럽게 해요 (메인 화면 캔버스에만 적용) ----------
let LITE = false;
(() => {
  const P = CanvasRenderingContext2D.prototype, db = Object.getOwnPropertyDescriptor(P, 'shadowBlur'), dc = Object.getOwnPropertyDescriptor(P, 'shadowColor');
  if (!db || !dc || !db.set || !dc.set) return;
  Object.defineProperty(ctx, 'shadowBlur', { configurable: true, get() { return db.get.call(this); }, set(v) { db.set.call(this, LITE ? 0 : v); } });
  Object.defineProperty(ctx, 'shadowColor', { configurable: true, get() { return dc.get.call(this); }, set(v) { dc.set.call(this, LITE ? 'rgba(0,0,0,0)' : v); } });
})();
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const CROWN = w => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="currentColor" aria-label="방장" role="img"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"></path></svg>`;
function fitHome() {   // 메인 로비 무대도 같은 방식으로 화면에 맞춰요
  const r = $('menu'); if (r.hidden) return;
  const w = innerWidth, h = innerHeight, rot = h > w, sc = rot ? Math.min(h / 1280, w / 720) : Math.min(w / 1280, h / 720);
  const ox = (w - (rot ? 720 : 1280) * sc) / 2, oy = (h - (rot ? 1280 : 720) * sc) / 2;
  $('home').style.transform = rot ? `translate(${ox + 720 * sc}px,${oy}px) rotate(90deg) scale(${sc})` : `translate(${ox}px,${oy}px) scale(${sc})`;
}
function fitLobby() {   // 무대를 화면에 맞춰 키워요 (세로로 들고 있으면 가로로 눕혀요)
  fitHome();
  const r = $('room'); if (r.hidden) return;
  const w = innerWidth, h = innerHeight, rot = h > w, sc = rot ? Math.min(h / 1280, w / 720) : Math.min(w / 1280, h / 720);
  const ox = (w - (rot ? 720 : 1280) * sc) / 2, oy = (h - (rot ? 1280 : 720) * sc) / 2;
  $('lobby').style.transform = rot ? `translate(${ox + 720 * sc}px,${oy}px) rotate(90deg) scale(${sc})` : `translate(${ox}px,${oy}px) scale(${sc})`;
}
addEventListener('resize', fitLobby); addEventListener('orientationchange', fitLobby);
const tankSvg = (w, h, col, kind, style = '') => `<canvas class="tkc" data-k="${kind}" data-c="${col}" width="304" height="208" style="width:${w}px;height:${Math.round(w * 104 / 152)}px;${style}"></canvas>`;   // 게임 안의 탱크 그림(paintTank)을 그대로 써요
const drawTanks = root => root.querySelectorAll('canvas.tkc').forEach(c => tankThumb(c, c.dataset.k, c.dataset.c, 4));
const tankChip = (name, acc, css) => `<span style="display:flex;align-items:center;gap:8px;${css}"><span style="width:10px;height:10px;border-radius:50%;flex:none;background:${acc};box-shadow:0 0 8px ${acc}"></span>${esc(name)}</span>`;

// 내 탱크 / 맵 버튼은 한 번만 만들고, 선택 표시만 바꿔요
const tankBtns = TANKS.map(([k, n]) => {
  const b = el('button', null, $('tanks')); b.className = 'tk';
  b.innerHTML = tankSvg(58, 40, '#8e9bc4', k) + `<span>${esc(n)}</span>`;
  b.onclick = () => { if (zeroBan(k)) return; sendMsg({ type: 'tank', kind: k }); };
  return b;
});
// 끌어서 스크롤: 마우스로 끌어도, 터치로 끌어도 목록이 움직여요 (게임 화면은 터치 스크롤이 막혀 있어서 직접 움직여요)
// 6px 넘게 끌면 그건 스크롤이라 버튼이 눌리지 않아요 · 손을 떼면 관성으로 조금 더 미끄러져요
function dragScroll(el) {
  let sx = 0, sy = 0, st0 = 0, on = false, moved = false, lastP = 0, lastT = 0, v = 0, raf = 0, pid = null;
  // 로비/게임 화면은 세로로 들면 90° 돌아가 있어서, 그때는 화면의 가로 움직임이 목록의 세로 스크롤이에요
  const rotated = () => { if (el.closest('#lobby')) return innerHeight > innerWidth; const g = el.closest('#game'); return !!(g && g.classList.contains('force-land')); };
  const pos = e => rotated() ? -e.clientX : e.clientY;
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelAnimationFrame(raf); on = true; moved = false; pid = e.pointerId; sx = e.clientX; sy = e.clientY; lastP = pos(e); st0 = el.scrollTop; lastT = performance.now(); v = 0;
  });
  el.addEventListener('pointermove', e => {
    if (!on || e.pointerId !== pid) return;
    const dy = pos(e) - (rotated() ? -sx : sy);
    if (!moved && Math.abs(dy) > 12) { moved = true; try { el.setPointerCapture(pid); } catch (er) {} el.style.scrollSnapType = 'none'; }   // 손가락이 살짝 떨리는 정도(12px 이하)는 스크롤이 아니라 '누르기'예요
    if (moved) { const k = el.getBoundingClientRect().height / (el.offsetHeight || 1) || 1; el.scrollTop = st0 - dy / k; const now = performance.now(); v = (pos(e) - lastP) / Math.max(1, now - lastT) / k; lastP = pos(e); lastT = now; e.preventDefault(); }
  }, { passive: false });
  const end = e => {
    if (!on || (e && e.pointerId !== pid)) return; on = false;
    if (moved) { let vv = v * 16; const step = () => { if (Math.abs(vv) < .4) { el.style.scrollSnapType = ''; return; } el.scrollTop -= vv; vv *= .92; raf = requestAnimationFrame(step); }; step(); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);   // 끌기였으면 클릭 무시
  el.style.touchAction = 'none'; el.style.cursor = 'grab';
}
dragScroll($('tanks'));
setTimeout(() => { if ($('bpg')) dragScroll($('bpg')); }, 0);
// 탱크 칸 스크롤: 아래에 더 있으면 하단 그림자 표시
const tkFade = () => { const t = $('tanks'); $('tkfade').classList.toggle('off', t.scrollTop + t.clientHeight >= t.scrollHeight - 2); };
$('tanks').addEventListener('scroll', tkFade, { passive: true });
addEventListener('resize', () => setTimeout(tkFade, 50));
const mapCards = [];
for (const id of [...Array(RANDOM + 1).keys()].filter(k => k !== FMAP.MORPH).concat([FMAP.MORPH])) {   // 🌀 랜덤 지형은 '랜덤' 바로 옆(맨 끝)에
  const d = el('button', null, $('maps')); d.className = 'mp' + (id === FMAP.MORPH ? ' morph' : '');
  const c = el('canvas', null, d); c.width = 160; c.height = 88; preview(c, id);
  el('span', id === RANDOM ? '랜덤' : MAPS[id].name, d);
  d.onclick = () => { if (st && st.type === 'room' && me === st.host) sendMsg({ type: 'map', id }); };
  mapCards[id] = d;   // 번호(맵 id) 자리에 (순서는 화면 배치와 달라요)
}
$('copy').onclick = () => {
  const code = st ? st.code : '', done = () => { $('copyt').textContent = '복사됨'; setTimeout(() => { $('copyt').textContent = '복사'; }, 1500); };
  try { navigator.clipboard.writeText(code).then(done, done); } catch (e) { done(); }
};

let confirmKick = -1;
const rdyChip = i => (st.solo || st.ranked || !st.ready || i === st.host || (st.bots && st.bots[i]) ? '' : st.ready[i] ? '<span class="rdy y">✔ 준비 완료</span>' : '<span class="rdy n">준비 중…</span>');
const kickBtn = (i, team) => (me === st.host && i !== me && !(st.bots && st.bots[i]) && !st.solo && !st.ranked && st.names[i] ? `<button class="kickb${team ? ' t' : ''}" data-kick="${i}" title="이 사람을 방에서 내보내요">강퇴</button>` : '');
function slotCard(i, col, team) {   // 개인전(큰 카드) / 팀전(가로 카드) 참가자 한 칸
  const n = st.names[i], k = st.tanks[i] || 'basic', acc = TANKC[k] || '#fff6b0', tn = TN[k] || '기본탄', ico = esc(st.icons[i] || ''), host = i === st.host, mine = i === me;
  const bl = st.bots && st.bots[i], ctl = bl && me === st.host && !st.ranked && !st.wave;   // 랭크전 AI 는 바꿀 수 없어요   // bl: AI 의 난이도 (사람이면 null) / ctl: 방장은 AI 설정을 바꿀 수 있어요
  const nm = `${ico ? ico + ' ' : ''}${esc(n)}`, tr = st.rps && st.rps[i] != null ? tierOfRp(st.rps[i]) : null, ring = tr ? ` class="tring${tr.i === 8 ? ' apexring' : ''}"` : '', rcol = tr ? `--tc:${tr.col};` : '';   // 이름 테두리: 티어색 (APEX 는 무지개)
  if (!team) return `<div${ring} style="${rcol}position:relative;overflow:hidden;box-sizing:border-box;border-radius:20px;background:#0d1433;border:1px solid #2a3556;border-top:5px solid ${col};padding:16px 20px;display:flex;flex-direction:column">
    <div style="position:absolute;right:-50px;top:-70px;width:260px;height:260px;border-radius:50%;background:${col};opacity:.2;filter:blur(46px)"></div>
    <div style="position:relative;display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px">
      <span class="cp" style="font-weight:700;font-size:15px;color:${col};padding:3px 10px;border-radius:8px;border:1px solid ${col}">P${i + 1}</span>
      ${host ? `<span style="display:flex;align-items:center;gap:5px;font-size:14px;font-weight:700;color:#ffd23a">${CROWN(16)}방장</span>` : ''}
      ${bl ? `<span style="font-size:13px;font-weight:900;color:#04061a;background:${LV[bl][1]};padding:3px 10px;border-radius:999px;white-space:nowrap">🤖 AI · ${LV[bl][0]}</span>` : ''}
      ${st.rps && st.rps[i] != null ? tierChip(st.rps[i], false, st.pls && st.pls[i]) : ''}
      ${rdyChip(i)}
      ${mine ? `<span style="margin-left:auto;font-size:14px;font-weight:900;color:#04061a;background:${col};padding:3px 12px;border-radius:999px">나</span>` : ''}
      ${ctl ? `<span style="margin-left:auto;display:flex;gap:6px;flex:none"><button class="bt" data-bl="${i}" title="난이도 바꾸기">난이도 ▸ ${LV[({ easy: 'normal', normal: 'hard', hard: 'expert', expert: 'insane', insane: 'impossible', impossible: 'easy' })[bl]][0]}</button><button class="bt x" data-bd="${i}" title="AI 내보내기" aria-label="AI 내보내기">✕</button></span>` : ''}
    </div>
    <div style="position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center">${tankSvg(170, 116, TANKC[k] || col, k)}</div>
    <div style="position:relative;display:flex;align-items:center;justify-content:space-between;gap:4px 12px;flex-wrap:${n && n.length > 5 ? 'wrap' : 'nowrap'}">
      <span style="font-size:${!n || n.length <= 5 ? 26 : 22}px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;${n && n.length > 5 ? 'flex-basis:100%' : ''}">${nm}</span>
      ${ctl ? `<button data-bt="${i}" title="눌러서 탱크 바꾸기" style="cursor:pointer">${tankChip(tn + ' ▸', acc, 'padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid #3a4770;font-size:15px;font-weight:700;white-space:nowrap')}</button>` : tankChip(tn, acc, 'padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid #3a4770;font-size:15px;font-weight:700;white-space:nowrap')}
    </div>${kickBtn(i, 0)}</div>`;
  const t = st.teams[i], can = mine || me === st.host, dense = team === 2;
  return `<div${ring} style="${rcol}position:relative;overflow:hidden;box-sizing:border-box;border-radius:18px;background:#0d1433;border:1px solid #2a3556;border-left:6px solid ${col};padding:${dense ? '8px 14px' : '14px 16px'};display:flex;align-items:center;gap:14px">
    <div style="position:absolute;left:-40px;top:-50px;width:220px;height:220px;border-radius:50%;background:${col};opacity:.16;filter:blur(40px)"></div>
    ${tankSvg(dense ? 100 : 140, 0, col, k, 'position:relative;flex-shrink:0')}
    <div style="position:relative;flex:1;min-width:0;display:flex;flex-direction:column;gap:${dense ? 4 : 8}px">
      <div style="display:flex;align-items:center;gap:8px;min-width:0">
        <span style="font-size:${(dense ? 20 : 24) - (n && n.length > 8 ? 6 : n && n.length > 5 ? 3 : 0)}px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nm}</span>
        ${mine ? `<span style="font-size:13px;font-weight:900;color:#04061a;background:${col};padding:2px 10px;border-radius:999px;flex:none">나</span>` : ''}
        ${host ? `<span style="color:#ffd23a;display:flex;flex:none">${CROWN(18)}</span>` : ''}
        ${rdyChip(i)}
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${tankChip(tn, acc, 'font-size:14px;font-weight:700;color:#cfd9f5')}${st.rps && st.rps[i] != null ? tierChip(st.rps[i], true, st.pls && st.pls[i]) : ''}</div>
      <button data-sw="${i}" ${can ? '' : 'class="ro"'} style="align-self:flex-start;height:34px;padding:0 14px;display:flex;align-items:center;gap:6px;border-radius:10px;border:1px solid ${TEAMC[1 - t]};color:#eaf0ff;font-size:13px;font-weight:700;${can ? '' : 'opacity:.5'}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-3-3M17 17H4l3 3"></path></svg>${TEAMN[1 - t]}으로</button>
    </div>${kickBtn(i, 1)}</div>`;
}
function emptyCard(team, dense, slot) {
  if (!team && st.ranked) {   // 랭크전: 빈자리 대신 '나 VS 상대' 판 하나 + 나머지는 흐리게
    const mi = me, oi = st.names.findIndex((n, k) => n && k !== me), a = st.rps && st.rps[mi], b = oi >= 0 && st.rps ? st.rps[oi] : null;
    if (slot === st.names.findIndex(n => !n) && a != null) {
      const ta = tierOfRp(a), tb = b != null ? tierOfRp(b) : null, left = Math.max(0, Math.ceil(((st.rankAt || 0) - Date.now()) / 1000));
      return `<div class="rkvs" style="--ta:${ta.col};--tb:${tb ? tb.col : '#5a6aa0'}"><div class="rkt">🏆 랭크전 1:1</div><div class="rkrow">
        <div class="rkside">${emblemSvg(ta.key, ta.div, 62, { mini: true })}<b style="color:${ta.col}">${(st.pls && st.pls[mi] < 5) ? '배치 ' + st.pls[mi] + '/5' : ta.lh}</b><span>${a | 0} RP</span></div>
        <div class="rkv">VS</div>
        <div class="rkside">${tb ? `${emblemSvg(tb.key, tb.div, 62, { mini: true })}<b style="color:${tb.col}">${tb.lh}</b><span>${b | 0} RP</span>` : '<b>?</b>'}</div>
      </div><div class="rkleft">${left ? left + '초 뒤 시작' : '곧 시작해요'}</div></div>`;
    }
    return `<div style="box-sizing:border-box;border-radius:20px;background:#0a1029;border:1px solid #1d2647;opacity:.45"></div>`;
  }
  return team ? `<div style="box-sizing:border-box;border-radius:18px;background:#0d1433;border:1px solid #2a3556;padding:${dense ? '8px' : '14px'} 16px;display:flex"><div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:12px;border:2px dashed #34406a;color:#a9b8de"><span style="font-size:18px;font-weight:700;color:#cfd9f5">자리 비어 있음</span><span style="font-size:13px">방 코드 <b class="cp" style="letter-spacing:.14em;color:#9fe6ff">${esc(st.code)}</b></span></div></div>`
    : st.wave ? `<div style="box-sizing:border-box;border-radius:20px;background:#0a1029;border:1px solid #1d2647;opacity:.45"></div>`   // 웨이브 서바이벌: AI 는 웨이브가 정해줘요 (직접 추가 · 제거 불가)
    : st.solo ? `<div style="box-sizing:border-box;border-radius:20px;background:#0d1433;border:1px solid #2a3556;border-top:5px solid #2a3556;padding:16px 20px;display:flex;flex-direction:column"><button class="addai" data-badd="1"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v8M8 12h8"></path></svg><span style="font-size:20px;font-weight:700">AI 추가</span><span style="font-size:14px">눌러서 상대를 한 명 더 불러요</span></button></div>`
    : `<div style="box-sizing:border-box;border-radius:20px;background:#0d1433;border:1px solid #2a3556;border-top:5px solid #2a3556;padding:16px 20px;display:flex;flex-direction:column"><div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border-radius:14px;border:2px dashed #34406a;color:#a9b8de">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#5a6aa0" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v8M8 12h8"></path></svg>
      <span style="font-size:20px;font-weight:700;color:#cfd9f5">대기 중…</span><span style="font-size:14px">친구에게 방 코드 <b class="cp" style="letter-spacing:.14em;color:#9fe6ff">${esc(st.code)}</b> 를 알려주세요</span></div></div>`;
}

function renderRoom() {
  const solo = !!st.solo;
  $('rc').textContent = solo ? 'SOLO' : st.code;
  $('copy').style.display = solo ? 'none' : 'flex';
  { const pb = $('privb'), hostNow = me === st.host, canP = hostNow && !solo && !st.ranked; pb.style.display = solo || st.ranked ? 'none' : 'flex'; pb.classList.toggle('on', !!st.priv); pb.classList.toggle('ro', !canP);
    pb.innerHTML = st.priv ? '<i>🔒</i><span>비공개</span>' : '<i>🔓</i><span>공개</span>'; pb.onclick = () => { if (canP) sendMsg({ type: 'priv', on: !st.priv }); }; } $('mtabs').style.display = solo ? 'none' : 'flex';   // 솔로는 방 코드 · 팀전이 없어요
  const team = !solo && TM(st), isHost = me === st.host, filled = st.names.map((n, i) => n ? i : -1).filter(i => i >= 0), cnt = filled.length;
  // 모드 전환
  const fixm = !solo && (st.mode === 'escalation' || st.mode === 'laser' || st.mode === 'sniper') ? st.mode : null, escm = !!fixm || (!solo && (st.mode === 'mirror' || st.mode === 'bomb')), two = !solo && (st.mode === 'mirror' || st.mode === 'banpick'), tour = !solo && st.mode === 'tournament', chaos = !solo && st.mode === 'chaos', nm3 = !solo && ['zero', 'bull', 'bo3', 'mirror', 'banpick', 'squad', 'bomb', 'disaster', 'ap', 'cosmic', 'glitch'].includes(st.mode) ? st.mode : null, mdn = nm3 || (chaos ? 'chaos' : team ? 'team' : fixm === 'escalation' ? 'esc' : fixm === 'laser' ? 'laser' : fixm === 'sniper' ? 'sniper' : tour ? 'tour' : 'ffa');
  const canPick = isHost && !solo;   // 솔로에서는 개인전 고정 · 방장만 바꿀 수 있어요
  [['mffa', 'ffa'], ['mteam', 'team'], ['mesc', 'esc'], ['mlaser', 'laser'], ['msniper', 'sniper'], ['mtour', 'tour'], ['mchaos', 'chaos'], ['mzero', 'zero'], ['mbull', 'bull'], ['mbo3', 'bo3'], ['mmirror', 'mirror'], ['mbanpick', 'banpick'], ['msquad', 'squad'], ['mbomb', 'bomb'], ['mdisaster', 'disaster'], ['mapmode', 'ap'], ['mcosmic', 'cosmic'], ['mglitch', 'glitch']].forEach(([id, k]) => { const b = $(id); b.classList.toggle('on', mdn === k); b.classList.toggle('lock', !canPick); b.setAttribute('aria-selected', mdn === k); if (mdn === k) paintModeBtn(b); });
  $('mbtn').classList.toggle('lock', !canPick); $('mps').textContent = canPick ? '함께 할 규칙을 골라요 · 고르면 바로 바뀌어요' : '방장만 모드를 바꿀 수 있어요 · 지금 모드를 확인해요';
  // 참가자 / 팀 구성
  { const tb = $('mteamon'), able = !solo && !st.ranked && ['bo3', 'squad', 'chaos'].includes(st.mode), canT = able && me === st.host;   // 👥 BO5 · 드래프트 · 카오스는 팀전으로도 할 수 있어요
    tb.style.display = able ? 'flex' : 'none'; tb.classList.toggle('on', !!st.team); tb.classList.toggle('ro', !canT);
    tb.innerHTML = st.team ? '<i>👥</i><span>팀전 켜짐</span>' : '<i>👤</i><span>팀전 꺼짐</span>'; tb.onclick = () => { if (canT) sendMsg({ type: 'teamon', on: !st.team }); }; }
  $('ptitle').textContent = team ? '팀 구성' : '참가자';
  $('pcount').textContent = `${cnt} / 6`;
  $('psub').textContent = nm3 === 'glitch' ? '⚠️ 개인전 규칙 + 시스템 오류 · 모두 기본 탱크로 시작해요 · 매 차례 무작위 탄 5개가 나오고, 그중 2개를 골라 융합해서 그 한 발만 쏴요 · 비행이 특별한 탄(레이저·범퍼·분열·집속·관통·유도·스나이퍼)이 궤도를 맡고, 다른 탄은 착탄할 때 효과가 함께 터져요 · 예) 레이저 + 냉각 = 반사되다 맞은 자리가 얼어요 · 집속 + 유도 = 유도탄이 여러 발 · 체력 300 · 증강 수치 폭주 + 버그 효과 · 4차례마다 맵이 지지직거리며 다른 맵으로 바뀌어요' : nm3 === 'cosmic' ? '🌌 개인전 규칙 + 우주 · 중력이 낮아 포탄이 높이 오래 떠요 · 2차례마다 우주 이벤트: 🕳️ 블랙홀(포탄이 중심으로 휘고, 한가운데에 닿으면 삼켜져요) · ☄️ 운석 낙하 · 🛰️ 인공위성(맞히면 보급 상자나, 다음 내 차례에 가장 가까운 적 자리로 궤도 포격) · ☄️ 혜성(맞히면 파편이 비처럼 쏟아지고, 그냥 두면 땅에 추락해요)' : nm3 === 'ap' ? '⚡ 개인전 규칙 + 행동력 · 매 차례 행동력이 3씩 차요 (최대 6, 쓰지 않은 만큼 다음 차례로 넘어가요) · 🛞 이동 1: 연료 한 통 · 🎯 사격 2: 행동력이 2 이상 남아 있으면 같은 차례에 또 쏠 수 있어요 · 🔧 수리 2: 체력 +10 (차례당 1번) · ⏭ 차례 끝내기로 행동력을 아껴 두고 다음 차례에 두세 번 몰아 쏘세요!' : nm3 === 'disaster' ? '🌋 개인전 규칙 + 3차례마다 자연재해가 일어나요 · 🌪️ 맵 한가운데 토네이도(안의 탱크는 떠올라 못 움직이고, 지나가는 포탄은 바람 따라 위로 빨려 올라가요) · 🌍 지진(땅 모양이 크게 바뀌고 모두 피해) · 🌋 화산 분출(용암이 비탈을 따라 흘러내려 굳고, 용암탄이 쏟아져요) · ☄️ 유성우 · 🌊 해일(물이 휩쓸고 지나가며 탱크가 옆으로 미끄러지고, 파인 땅에 물이 고여요 · 물속에서 쏘면 50% 불발) · 재해도 잘 이용해 보세요! · 🛡️ 재해 피해를 줄여주는 재해 전용 증강도 나와요' : nm3 === 'bomb' ? '💣 포탄은 피해가 없어요 · 폭탄을 든 사람이 다른 탱크를 맞히면 폭탄이 그 탱크에게 넘어가요 · 폭탄을 든 사람이 못 맞힐 때마다 심지가 하나씩 타요(처음 3) · 넘겨도 심지는 그대로 이어져서, 다 타는 순간 들고 있던 사람이 폭발해서 탈락! · 탈락한 사람이 마지막에 쏜 탄과 가장 가까운 탱크가 폭탄을 이어받아요 · 마지막까지 남으면 승리' : nm3 === 'squad' ? '🎴 시작하면 탱크를 2~3개 편성해요 (맨 앞 탱크로 시작) · 탱크가 파괴되면 남은 탱크 중 하나를 골라 체력을 가득 채우고 이어 싸워요 · 증강은 공통 증강만 이어지고 전용 증강은 사라져요 · 모든 탱크가 파괴되면 탈락, 마지막까지 남으면 승리' : nm3 === 'mirror' ? '🪞 2명 전용 · 둘 다 같은 탱크(경기마다 랜덤)로 시작해요 · 증강은 같은 후보 카드를 번갈아 한 장씩 가져가요 (후공이 먼저 고르고, 체력 보상 땐 체력이 낮은 쪽이 먼저)' : nm3 === 'banpick' ? '🚫 2명 전용 · 세트마다 상대가 쓸 탱크 하나를 몰래 금지 → 공개 → 남은 탱크 중에서 선택 · 쓴 탱크는 다음 세트에 못 써요 · 먼저 3세트를 이기면 승리' : nm3 === 'zero' ? '💀 모두 체력 1 · 어떤 포탄이든 한 방만 맞으면 파괴 · 체력·방어 증강은 나오지 않아요 · 플라즈마·에코·레일건·유도탄 탱크는 쓸 수 없어요 · 마지막까지 살아남으면 승리' : nm3 === 'bull' ? '🏹 모두 똑같은 맵·거리·바람에서 목표물을 한 발씩 쏴요 · 3라운드 동안 목표물에서 떨어진 거리를 더해서 합계가 가장 짧은 사람이 우승! · 못 맞히면 벌점 거리가 더해져요' : nm3 === 'bo3' ? '🏅 개인전을 여러 세트 해요 · 이기면 1세트 승리 · 먼저 3세트를 이긴 사람이 최종 승리' : chaos ? '🃏 2턴마다 모두 증강을 골라요 · 선택지에 저주가 섞이고, 가끔은 전부 저주! · 마지막까지 살아남으면 승리' : tour ? '목표 맞추기로 대진 결정 · 1:1로 이기면 다음 라운드 · 상위 시드는 부전승(3명은 1등 · 5~6명은 8강 면제)' : team ? '아군에게는 피해가 없고, 상대 팀이 전멸하면 승리해요' : fixm === 'laser' ? '각자 싸워요 · 모두 레이저 탱크 · 레이저가 벽에 10번 튕겨요 · 한 방 맞으면 즉사 · 마지막까지 살아남은 1명이 승리해요' : escm ? '각자 싸워요 · 모두 쏠 때마다 포탄 종류가 무작위로 바뀌어요 · 마지막까지 살아남은 1명이 승리해요' : st.ranked ? '🏆 랭크전 · 내 티어에 맞춘 AI와 1:1 · 이기면 RP가 올라요' : solo ? 'AI들과 싸워서 마지막까지 살아남으면 승리해요 · AI 카드에서 난이도와 탱크를 바꿔요' : '각자 싸워서 마지막까지 살아남은 1명이 승리해요';
  if (solo && st.wave && st.adv) { const ab = +ls.get('advBest') || 0; $('ptitle').textContent = '🗺️ 어드벤처'; $('pcount').textContent = ab ? `최고 ${advLabel(ab)}` : '';
    $('psub').textContent = '🗺️ 챕터마다 스테이지 5개 · 1~4 스테이지는 몹 전투 (그중 한 곳은 보상 카드 3장 중 하나 고르기) · 5 스테이지는 거대 보스 · 보스는 차례마다 공격 패턴이 바뀌어요 · 증강과 체력은 다음 스테이지로 이어져요 · 보스를 잡으면 더 강한 다음 챕터가 끝없이 이어져요'; }
  else if (solo && st.wave) { const wb = Math.max(st.waveBest | 0, +ls.get('waveBest') || 0); $('ptitle').textContent = '🌊 웨이브 서바이벌'; $('pcount').textContent = wb ? `최고 ${wb}웨이브` : '';
    $('psub').textContent = '🌊 AI를 모두 쓰러뜨리면 다음 웨이브예요 · AI는 체력이 약해서 한두 방이면 쓰러져요 · 🌊 웨이브 전용 증강도 나와요 · 순서 정하기는 첫 웨이브에서만 해요 (선공/후공이 끝까지 유지돼요) · 웨이브를 클리어할 때마다 증강을 하나 고르고 체력을 조금 회복해요 · 체력바 두 칸(절반)이 깎일 때마다 증강을 하나 더 골라요 · 3웨이브마다 AI가 한 명씩 늘고, 2웨이브마다 더 강해져요 (최대 5명) · 내 탱크가 파괴되면 끝 · 점수(RP)는 오르내리지 않아요'; }
  $('vs').hidden = !team;
  const box = $('cards'), tc = [0, 1].map(k => filled.filter(i => st.teams[i] === k));
  if (!team) {
    box.style.cssText = 'flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:12px';
    box.innerHTML = st.names.map((n, i) => n ? slotCard(i, COLORS[i], 0) : emptyCard(0, false, i)).join('');
  } else {
    const rows = Math.max(3, tc[0].length, tc[1].length), dense = 2;   // 최대 6명 → 팀당 최소 3자리 (3 vs 3)
    box.style.cssText = 'flex:1;min-height:0;display:flex;align-items:stretch;gap:0';
    box.innerHTML = tc.map((m, k) => `<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:12px;margin:${k ? '0 0 0 38px' : '0 38px 0 0'}">
      <div style="display:flex;align-items:center;justify-content:space-between;height:44px;padding:0 18px;border-radius:14px;background:${hexA(TEAMC[k], .14)};border:1px solid ${TEAMC[k]}">
        <span style="font-size:22px;font-weight:900;color:${TEAMC[k]}">${TEAMN[k]}</span><span class="cp" style="font-size:18px;font-weight:700;color:#eaf0ff">${m.length}명</span></div>
      <div style="flex:1;min-height:0;display:grid;grid-template-rows:repeat(${rows},minmax(0,1fr));gap:${rows > 2 ? 8 : 12}px">
        ${m.map(i => slotCard(i, TEAMC[k], dense)).join('')}${Array(rows - m.length).fill(emptyCard(1, rows > 2)).join('')}</div></div>`).join('');
    box.querySelectorAll('[data-sw]').forEach(b => { const i = +b.dataset.sw; b.onclick = () => sendMsg({ type: 'team', slot: i, team: 1 - st.teams[i] }); });
  }
  box.querySelectorAll('[data-kick]').forEach(b => { b.onclick = e => { e.stopPropagation(); const i = +b.dataset.kick; if (confirmKick === i) { sendMsg({ type: 'kick', slot: i }); confirmKick = -1; } else { confirmKick = i; b.textContent = '정말 강퇴?'; setTimeout(() => { if (confirmKick === i) { confirmKick = -1; if (b.isConnected) b.textContent = '강퇴'; } }, 2500); } }; });
  drawTanks(box);
  box.querySelectorAll('[data-bl]').forEach(b => { const i = +b.dataset.bl; b.onclick = () => sendMsg({ type: 'bot', op: 'level', slot: i, level: ({ easy: 'normal', normal: 'hard', hard: 'expert', expert: 'insane', insane: 'impossible', impossible: 'easy' })[st.bots[i]] }); });
  box.querySelectorAll('[data-bd]').forEach(b => { b.onclick = () => sendMsg({ type: 'bot', op: 'del', slot: +b.dataset.bd }); });
  box.querySelectorAll('[data-bt]').forEach(b => { const i = +b.dataset.bt; b.onclick = () => { if (st.mode === 'escalation' || st.mode === 'laser' || st.mode === 'sniper' || (st.bots && st.bots[i]) === 'impossible') return; const ks = TANKS.map(t => t[0]).filter(k => !zeroBan(k)); let n = ks[(ks.indexOf(st.tanks[i]) + 1) % ks.length]; sendMsg({ type: 'bot', op: 'tank', slot: i, kind: n }); }; });
  box.querySelectorAll('[data-badd]').forEach(b => { b.onclick = () => sendMsg({ type: 'bot', op: 'add', level: soloLv }); });
  // 내 탱크
  const mk = st.tanks[me] || 'basic', macc = TANKC[mk] || TANKC.basic;
  $('tanks').style.opacity = escm ? .35 : ''; $('tanks').style.pointerEvents = escm ? 'none' : '';
  tankBtns.forEach((b, i) => { b.firstChild.dataset.c = TM(st) ? pc(me >= 0 ? me : 0) : (TANKC[TANKS[i][0]] || pc(me >= 0 ? me : 0));   // 팀전은 팀 색 · 나머지는 탱크 고유 색
  const ban = zeroBan(TANKS[i][0]), sel = !escm && !ban && TANKS[i][0] === mk, c = TANKC[TANKS[i][0]]; b.style.borderColor = sel ? c : '#2a3556'; b.style.background = sel ? hexA(c, .14) : '#0d1433'; b.classList.toggle('ban', ban); b.title = ban ? '제로 포인트에서는 쓸 수 없어요' : ''; });
  $('tdesc').style.cssText += `;background:${hexA(macc, .08)};border:1px solid ${hexA(macc, .35)}`;
  const td = st.mode === 'bomb' ? ['basic', '폭탄 돌리기', '모두 기본탄 탱크예요 · 탱크는 고를 수 없어요 · 포탄은 피해가 없고, 맞히면 폭탄이 넘어가요'] : st.mode === 'mirror' ? ['random', '미러전', '탱크는 고를 수 없어요 · 경기가 시작될 때 둘이 똑같은 탱크가 무작위로 정해져요 · 실력으로만 승부해요'] : fixm === 'sniper' ? ['sniper', '스나이퍼 모드', '모두 스나이퍼 탱크예요 · 탱크는 고를 수 없어요 · 작고 가벼운 저격탄이 곧고 빠르게 날아가요 · 한 발 직격이 체력의 절반(50)이에요 · 탄이 작아 맞추기 어려워요'] : fixm === 'laser' ? ['laser', '레이저 모드', '모두 레이저 탱크예요 · 탱크는 고를 수 없어요 · 레이저가 벽·맵 경계에 10번 반사돼요 · 한 방 맞으면 즉사해요 · 반사 증강은 나오지 않아요'] : escm ? ['escalation', '에스컬레이션', ESC_DESC.replace('에스컬레이션 모드 · ', '')] : TANKS.find(t => t[0] === mk);
  $('tdesc').innerHTML = `<span style="width:10px;height:10px;margin-top:6px;flex-shrink:0;border-radius:50%;background:${macc};box-shadow:0 0 8px ${macc}"></span><span style="font-size:14px;line-height:1.5;color:#e6ecff"><b style="color:${macc}">${esc(td[1])}</b> · ${esc(td[2])}</span>`;
  drawTanks($('tanks'));
  requestAnimationFrame(tkFade);
  // 맵
  const duelMap = FMAP.DUEL[st.mode];   // 레이저·스나이퍼 모드: 전용 맵이 자동으로 정해져요
  $('mapnote').textContent = duelMap !== undefined ? `전용 맵 '${MAPS[duelMap].name}' 자동 적용 · 탱크 사이에 벽이 있어서 시작하자마자 한 방에 끝나지 않아요` : isHost ? '눌러서 선택해요' : '방장이 선택해요';
  mapCards.forEach((d, i) => { const sel = duelMap === undefined && i === st.mapId; d.style.borderColor = sel ? '#ffe94a' : '#2a3556'; d.style.background = sel ? 'rgba(255,233,74,.1)' : '#0d1433'; d.style.opacity = duelMap !== undefined ? .35 : isHost || sel ? 1 : .6; d.style.pointerEvents = duelMap === undefined && isHost ? '' : 'none'; });
  // 하단 상태 + 시작
  const notReady = !solo && !st.ranked && st.ready ? filled.filter(i => i !== st.host && !(st.bots && st.bots[i]) && !st.ready[i]).length : 0;
  const bad = team && (!tc[0].length || !tc[1].length), few = tour && cnt < 3, badTwo = two && cnt !== 2, ok = cnt >= 2 && !bad && !few && !badTwo && !notReady;
  $('start').hidden = !isHost; $('start').disabled = !ok;
  { const rb = $('readyb'), on = !!(st.ready && st.ready[me]); rb.hidden = isHost || solo || !!st.ranked; rb.classList.toggle('on', on); rb.innerHTML = on ? '<i>✔</i><span>준비 완료!</span>' : '<span>준비</span>'; rb.onclick = () => sendMsg({ type: 'ready', on: !on }); }
  $('rmsg').textContent = solo && st.wave ? '1웨이브부터 시작해요. 지금 바로 시작할 수 있어요!' : solo ? (cnt < 2 ? 'AI를 한 명 이상 추가하면 시작할 수 있어요.' : `AI ${cnt - 1}명과 대결해요. 지금 바로 시작할 수 있어요!`) : cnt < 2 ? '2명 이상 모이면 시작할 수 있어요. 방 코드를 친구에게 알려주세요.' : bad ? '팀전은 A팀과 B팀에 최소 1명씩 있어야 시작할 수 있어요.' : few ? '토너먼트는 3명 이상 모여야 시작할 수 있어요.' : badTwo ? '미러전 · 밴픽은 정확히 2명일 때만 시작할 수 있어요.'
    : isHost ? (st.mode === 'mirror' ? '둘이 같은 탱크로 싸워요. 시작하면 순서 정하기 → 증강 드래프트!' : st.mode === 'banpick' ? '시작하면 먼저 서로 상대 탱크를 하나씩 금지해요.' : tour ? `${cnt}명 토너먼트! 시작하면 목표 맞추기로 대진을 정해요.` : team ? 'A팀과 B팀에 모두 참가자가 있어요. 시작할 수 있어요!' : `${cnt}명이 모였어요. 지금 바로 시작할 수 있어요!`) : '방장이 게임을 시작하길 기다리고 있어요.';
  $('ricon').innerHTML = ok ? '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5dffb0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M8 12.5l2.8 2.8L16 9.5"></path></svg>'
    : '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffb15c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 7.5v5.5M12 16.5v.01"></path></svg>';
  if (notReady && cnt >= 2 && !bad && !few && !badTwo) $('rmsg').textContent = isHost ? `참가자 ${notReady}명이 아직 준비 중이에요 · 모두 준비 완료를 누르면 시작할 수 있어요` : (st.ready && st.ready[me] ? '준비 완료! 방장이 시작하길 기다리는 중이에요' : '탱크를 고르고 준비를 눌러 주세요');
  if (st.ranked) {   // 랭크전 방: 시작 버튼 · 모드 · 맵 대신 자동 시작 안내
    $('start').hidden = true; $('mtabs').style.display = 'none';
    $('rmsg').textContent = `🏆 랭크전 · ${Math.max(0, Math.ceil((st.rankAt - Date.now()) / 1000))}초 뒤 자동으로 시작해요 · 탱크를 골라 두세요 (맵은 무작위)`;
  } else if (st.rated && !solo) $('rmsg').textContent += ' · 🏆 티어 점수가 걸린 판이에요';
  else if (st.rated && solo) $('rmsg').textContent += ' · 🏆 hard 이상이라 티어 점수가 걸려요';
}
setInterval(() => { if (st && st.type === 'room' && st.ranked && !$('room').hidden) renderRoom(); }, 1000);   // 랭크전 자동 시작까지 남은 초
$('mffa').onclick = () => sendMsg({ type: 'mode', mode: 'ffa' });
$('mteam').onclick = () => sendMsg({ type: 'mode', mode: 'team' });
$('mesc').onclick = () => sendMsg({ type: 'mode', mode: 'escalation' });
$('mlaser').onclick = () => sendMsg({ type: 'mode', mode: 'laser' });
$('msniper').onclick = () => sendMsg({ type: 'mode', mode: 'sniper' });
$('mtour').onclick = () => sendMsg({ type: 'mode', mode: 'tournament' });
$('mchaos').onclick = () => sendMsg({ type: 'mode', mode: 'chaos' });
$('mdisaster').onclick = () => sendMsg({ type: 'mode', mode: 'disaster' });
$('mapmode').onclick = () => sendMsg({ type: 'mode', mode: 'ap' });
$('mcosmic').onclick = () => sendMsg({ type: 'mode', mode: 'cosmic' });
$('mglitch').onclick = () => sendMsg({ type: 'mode', mode: 'glitch' });
$('apfix').onclick = () => { if (canAct()) sendMsg({ type: 'ap', act: 'fix' }); };
$('apend').onclick = () => { if (canAct()) sendMsg({ type: 'ap', act: 'end' }); };
$('mzero').onclick = () => sendMsg({ type: 'mode', mode: 'zero' });
function paintModeBtn(src) {   // 상단 버튼: 지금 모드의 아이콘 · 이름 · 한 줄 설명 · 색
  const b = $('mbtn'); b.querySelector('.mi').textContent = src.querySelector('.mi').textContent;
  b.querySelector('.mt b').textContent = src.querySelector('.mt b').textContent; b.querySelector('.mt em').textContent = src.querySelector('.mt small').textContent;
  b.style.setProperty('--c', getComputedStyle(src).getPropertyValue('--c').trim() || '#5dffb0');
}
const closeModes = () => { $('mpop').hidden = true; };
$('mbtn').onclick = () => { if (!$('mbtn').classList.contains('lock')) $('mpop').hidden = false; };
$('mpop').querySelector('.mx').onclick = closeModes;
$('mpop').onclick = e => { if (e.target.id === 'mpop') closeModes(); else if (e.target.closest('.mgr button')) setTimeout(closeModes, 160); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('mpop').hidden) closeModes(); });
$('mbull').onclick = () => sendMsg({ type: 'mode', mode: 'bull' });
$('mbo3').onclick = () => sendMsg({ type: 'mode', mode: 'bo3' });
$('mmirror').onclick = () => sendMsg({ type: 'mode', mode: 'mirror' });
$('mbanpick').onclick = () => sendMsg({ type: 'mode', mode: 'banpick' });
$('msquad').onclick = () => sendMsg({ type: 'mode', mode: 'squad' });
$('mbomb').onclick = () => sendMsg({ type: 'mode', mode: 'bomb' });
$('start').onclick = () => { enterFS(); sendMsg({ type: 'start' }); };
$('leave').onclick = () => { sendMsg({ type: 'leave' }); me = -1; st = null; show('menu'); };


// 순서 정하기: 모두 '자기만의 맵'에서 '자기만의 거리'의 목표물을 쏴요. 서버는 개인 맵의 위상(map, p, q)·내 자리·목표물 자리만 보내고, 화면은 그걸로 지형을 똑같이 만들어 내 맵만 보여줘요.
// (다른 사람 탱크는 자기 맵에 있으니 이 화면에는 그리지 않아요 → far 표시)
let omCache = null, inOV = false;
function orderView(m) {
  if (m.type !== 'state' || m.phase !== 'order' || !m.om) return m;
  const vp = me >= 0 && m.om[me] ? me : m.om.findIndex(o => o), o = vp >= 0 ? m.om[vp] : null;
  if (!o) return m;
  const key = m.gid + ':' + vp;
  if (!omCache || omCache.key !== key) omCache = { key, terrain: FMAP.terrain(o.map, [o.x], o.p, o.q) };
  const T = omCache.terrain;
  return { ...m, map: o.map, terrain: T, wind: o.wind, rings: [], target: { x: o.tx }, vp,
    players: m.players.map((p, i) => i === vp ? { ...p, x: o.x, y: T[o.x], far: false } : { ...p, far: true }) };
}
function apply(m) {
  if (m && m.players) m.players.forEach((q, k) => { if (q && q.on && q.hp > 0 && dying.has(k)) revive(k); });   // 체력이 다시 생긴 탱크는 '파괴됨' 표시를 지워요 (드래프트 탱크 교체 등)
  if (m && m.type === 'state' && m.players && st && st.type === 'state' && st.players && m.gid === curGid) m.players.forEach((q, k) => { const o = st.players[k]; if (q && o && q.on && (q.rvn | 0) > (o.rvn | 0)) phoenixRise(k, q); });   // 피닉스가 부활했어요 (이전 상태보다 부활 횟수가 늘었을 때 딱 한 번)
  m = orderView(m);
  { const ov = m.phase === 'order' && !!m.om; if (inOV && !ov) cam.snap = true; inOV = ov; }   // 개인 맵 → 진짜 맵으로 돌아올 땐 카메라·탱크 위치를 바로 옮겨요
  st = m;
  if (m.fires) { const now = performance.now(); m.fires.forEach(f => { f.at = now; }); }   // 남은 시간을 화면에서 줄여가요
  if (m.type === 'room') { cancelAnimationFrame(chaosRaf); chaosT.forEach(clearTimeout); $('chaos').hidden = true; }
  if (m.type === 'room') { closeBoPick(); iceSeen.clear(); fresh = true; curGid = null; tourSt = null; closeTour(); champT.forEach(clearTimeout); $('champ').hidden = true; show('room'); renderRoom(); return; }
  if (m.gid !== curGid) { if (m.gid) SFX.start(); curGid = m.gid; fresh = true; natFx = null; natZ = 1; iceSeen.clear(); thornT.length = 0; closeBoPick(); lastBombN = 0; }
  show('game');
  if (m.phase === 'order') { const n = performance.now(); m.goAt = n + m.orderGo; m.endAt = n + m.orderLeft; }
  m.tEnd = m.tleft != null ? performance.now() + m.tleft : 0;
  if (fresh) {
    fresh = false; ringFx.clear(); ringT0 = performance.now() + 2300; cam.snap = true; zm.on = m.phase === 'order' && me >= 0 && !!m.target; zm.t0 = performance.now(); zm.z = zm.on ? .5 : 1; if (m.tm && !m.tm.seed && m.phase !== 'intro') watchIntro(m); else startIntro(); hideRank(); orderMarks = []; resetDeathFx(); spv.mode = 'auto';
    m.players.forEach((p, i) => { aims[i] = (m.phase === 'order' && m.target && i === m.vp ? m.target.x > p.x : p.x < W / 2) ? 45 : 135; });
    my.angle = aims[me]; placeAim(); setPower(50); showFsPrompt();
  }
  bombAnnounce(m);
  checkEndFx(m);
  ui();
  if (tourSt && !$('tour').hidden) renderTour();   // 관전 버튼 상태(지금 보고 있는 경기)를 갱신
}

let lastBombN = 0;
function bombAnnounce(m) {   // 폭탄이 넘어가거나 터졌을 때 알려줘요 (같은 소식은 한 번만)
  if (m.type !== 'state' || !m.bomb) return;
  const ev = m.bomb.ev; if (!ev || ev.n <= lastBombN) return; lastBombN = ev.n;
  const nm = i => i === me ? '나' : m.players[i] ? m.players[i].name : 'P' + (i + 1);
  if (ev.boom != null) showBanner(`💥 ${nm(ev.boom)} 폭탄 폭발! 탈락`, ev.to >= 0 && m.players[ev.to] && m.players[ev.to].hp > 0 ? `💣 마지막 탄에 가장 가까운 ${nm(ev.to)}에게 폭탄이 넘어갔어요` : '');
  else if (ev.to !== ev.from) showBanner(`💣 ${nm(ev.from)} → ${nm(ev.to)}`, (ev.to === me ? '폭탄이 내게 왔어요! 다른 탱크를 맞혀서 넘겨요' : '폭탄이 넘어갔어요') + (m.bomb ? ` · 남은 심지 ${m.bomb.f}` : ''));
}
setInterval(() => {   // ⏱ 차례 제한시간 표시 (서버가 시간이 지나면 차례를 넘겨요)
  const el = $('tclock'); if (!el) return;
  const s = typeof st !== 'undefined' ? st : null;
  if (!s || !s.tEnd || s.winner !== -1 || s.busy || anim || s.phase !== 'play') { el.hidden = true; return; }
  const sec = Math.max(0, Math.ceil((s.tEnd - performance.now()) / 1000));
  if (el._end !== s.tEnd) { el._end = s.tEnd; el._tot = Math.max(1000, s.tEnd - performance.now()); }   // 이번 차례 전체 시간 (링이 줄어드는 비율)
  el.style.setProperty('--tp', Math.max(0, Math.min(1, (s.tEnd - performance.now()) / el._tot)).toFixed(3));
  el.hidden = false; $('tcn').textContent = sec; el.className = sec <= 5 ? 'low' : sec <= 10 ? 'mid' : '';
}, 250);
function canAct() {
  return st && st.type === 'state' && st.phase !== 'order' && me >= 0 && st.turn === me && st.winner === -1 && !anim && !st.busy && !augState && st.players[me].hp > 0;
}
// 순서 정하기: 시작 연출이 끝난 뒤 한 번만 조준을 확정할 수 있어요
function canOrderFire() {
  return st && st.type === 'state' && st.phase === 'order' && st.winner === -1 && me >= 0 && !anim && !augState && st.players[me].on && st.players[me].hp > 0 && !st.ofired[me] && performance.now() >= st.goAt - 100;
}
const isTurn = i => st.phase !== 'order' && st.turn === i && st.winner === -1;
function orderText() {
  const now = performance.now();
  if (now < st.goAt) return st.mode === 'bull' ? `🏹 불스아이 ${st.bullR ? st.bullR.round + '/' + st.bullR.rounds + ' 라운드 · ' : ''}준비...` : '🎯 순서 정하기 · 준비...';
  const left = Math.max(0, Math.ceil((st.endAt - now) / 1000)), tot = st.players.filter(p => p.on && p.hp > 0).length, done = st.players.filter((p, i) => p.on && p.hp > 0 && st.ofired[i]).length;
  return `🎯 ${me >= 0 && st.ofired[me] ? '확정 완료! 다른 사람 기다리는 중' : '내 목표물에 가장 가깝게!'} · ${done}/${tot} · ${left}초`;
}
setInterval(() => {   // 순서 정하기 카운트다운 + 시간이 끝나면 지금 조준으로 자동 확정
  if (!st || st.type !== 'state' || st.phase !== 'order' || anim) return;
  setInfo(orderText());
  $('fire').disabled = !canOrderFire();
  if (canOrderFire() && performance.now() >= st.endAt - 200) $('fire').onclick();
}, 100);
function renderOL() {   // 정해진 차례 표시 (왼쪽 위)
  const box = $('ol');
  if (!st || st.type !== 'state' || !st.order || st.phase === 'order') { box.textContent = ''; return; }
  box.innerHTML = st.order.map((i, n) => `<span class="oc${st.turn === i && st.winner === -1 ? ' cur' : ''}${st.players[i].hp <= 0 && !(st.players[i].rs || []).length ? ' dead' : ''}" style="--c:${pc(i)}"><i>${n + 1}</i>${esc(st.players[i].icon || '')} ${esc(st.players[i].name)}${st.mode === 'squad' ? ` 🎴${(st.players[i].hp > 0 ? 1 : 0) + (st.players[i].rs || []).length}` : ''}</span>`).join('');
}

let frzShown = false;
let infoKey = '', infoT = 0;
function setInfo(t) {   // 숫자(남은 초 · 인원)만 바뀐 건 새 소식이 아니에요 → 글자만 갱신하고 다시 띄우지 않아요
  const el = $('info'), key = String(t).replace(/[0-9]+/g, '#');
  if (el.dataset.t !== t) {   // 차례 안내 리본: 차례 문구는 크게(색으로 누구 차례인지), 나머지(스테이지 · 상태)는 작은 글씨로
    el.dataset.t = t; const seg = String(t).split(' · '), mi = Math.max(0, seg.findIndex(x => /차례|승리|클리어|무승부|시작|우승/.test(x)));
    el.dataset.tone = /내 차례|승리!|우승|클리어!/.test(t) ? 'me' : /의 차례/.test(t) ? 'foe' : 'mid';
    const pre = seg.slice(0, mi), post = seg.slice(mi + 1);
    el.innerHTML = (pre.length ? `<span class="is">${pre.map(esc).join('<i></i>')}</span><i class="id"></i>` : '') + `<b class="im">${esc(seg[mi])}</b>` + (post.length ? `<i class="id"></i><span class="is">${post.map(esc).join('<i></i>')}</span>` : '');
  }
  if (key === infoKey) return;
  infoKey = key; el.classList.add('on'); clearTimeout(infoT);
  infoT = setTimeout(() => el.classList.remove('on'), 2400);
}
let wasMyTurn = false;
function ui() {
  if (!st || st.type !== 'state') return;
  try { fzUi(); } catch (e) { console.error('fzUi', e); }
  { const myT = !anim && st.phase === 'play' && me >= 0 && st.turn === me && st.players[me] && st.players[me].hp > 0 && !st.busy; if (myT && !wasMyTurn) { SFX.myTurn(); if (st.frozen) setTimeout(() => SFX.frozen(st.players[me].x), 450); } wasMyTurn = myT; }   // 내 차례가 된 순간 무전 알림 (얼어 있으면 빠직)
  try { applyJoy(); } catch (e) { console.error('applyJoy', e); }
  const mine = me >= 0 && st.players[me].on && st.players[me].hp > 0;
  const ordering = st.phase === 'order';
  const rail = mine && !ordering && st.players[me].tank === 'rail', rc = rail ? (st.players[me].charge || 0) : 0;
  const apM = st.mode === 'ap' && !ordering, apC = st.apCost || { shot: 2, move: 1, fix: 2, max: 6 }, myAp = mine ? (st.players[me].ap || 0) : 0;
  $('fire').disabled = !(canAct() || canOrderFire()) || (rail && rc < 1 && !supUsing()) || (apM && myAp < apC.shot);   // ⚡ 행동력 모드: 사격은 행동력 2
  { const show = apM && mine && st.winner === -1, act = show && canAct(), pp = $('appip');
    pp.hidden = !show; $('apend').hidden = !act; $('apfix').hidden = !act || st.players[me].hp >= st.players[me].maxHp;
    if (show) pp.innerHTML = Array.from({ length: apC.max }, (_, k) => `<i class="${k < myAp ? 'on' : ''}${act && myAp >= apC.shot && k >= myAp - apC.shot && k < myAp ? ' cost' : ''}"></i>`).join('');
    $('apfix').disabled = !act || myAp < apC.fix || !!st.apFixed;
    $('game').classList.toggle('apshift', show && (!$('charge').hidden || !$('elem').hidden || !$('sup').hidden));
    const fb = $('fire').querySelector('b'); if (fb) { const h = apM && mine ? (myAp >= apC.shot ? '발사<small class="apc">⚡ 2</small>' : '⚡ 부족') : '발사'; if (fb.innerHTML !== h) fb.innerHTML = h; }
    $('mv').dataset.l = apM && act && !(st.fuel > 0) ? (myAp >= apC.move ? '밀면 ⚡1 → 연료' : '⚡ 부족') : '이동';
    if (act && apHintTurn !== st.turnSeqKey) { apHintTurn = st.turnSeqKey; setInfo(`⚡ 행동력 ${myAp} · 이동 패드를 밀면 ⚡1로 연료 · 발사 ⚡2 · 남긴 ⚡는 다음 차례로`); } }   // 레일건은 최소 1번 충전해야 발사할 수 있어요 (순서 정하기에서는 기본탄이라 제외)   // 레일건: 충전 버튼은 내 차례에 최대 3번까지
  const elT = mine && !ordering && (st.players[me].tank === 'element' || st.players[me].tank === 'splitter') && st.players[me].hp > 0; $('elem').hidden = !elT; if (elT) paintElemBtn();
  if (!$('supp').hidden) paintSupp();
  { const sb = $('sup'), sk = mine && !ordering && st.players[me].sup; sb.hidden = !sk; if (sk) { sb.classList.toggle('off', !supArmed); $('supn').textContent = supArmed ? (TN[sk] || sk) : '꺼짐'; } }   // 📦 보급탄 버튼
  $('charge').hidden = !rail; $('chg').textContent = `${rc}/${RAIL_MAX}`; $('charge').disabled = !(rail && canAct() && rc < RAIL_MAX);
  const myAug = mine && st.players[me].aug ? augGroups(st.players[me].aug).map(([id, n]) => FAUG.byId[id].icon + (LV_SUP[n] || '')).join('') : '';
  if (mine && !ordering && myMods().hiAngle && (my.angle < 70 || my.angle > 110)) { my.angle = Math.min(110, Math.max(70, my.angle)); aims[me] = my.angle; placeAim(); }   // 저주 '강제 고각'
  $('rd').textContent = mine ? `${ordering ? '순서 정하기' : (TN[st.players[me].tank] || '') + (st.players[me].tank === 'phoenix' ? (st.players[me].rv ? ' 🔥' : ' 🪶') : '') + (st.players[me].tank === 'element' ? ' ' + ELEM[elemOf(me)].e + ELEM[elemOf(me)].n : st.players[me].tank === 'splitter' ? ' ' + SMODE[smodeOf(me)].e + SMODE[smodeOf(me)].n : '')}${rail ? ' ⚡' + rc + '/' + RAIL_MAX : ''}${myAug ? ' ' + myAug : ''} · 각도 ${my.angle}° · 파워 ${my.power}` : '관전 중';
  if (mine && !ordering && st.players[me].tank === 'escalation') $('rd').textContent += ' · 점선은 기본탄 기준';
  if (mine && !ordering && st.players[me].dbl) $('rd').textContent += ' · ⚔️ 다음 발사 피해 2배';
  if (mine && !ordering && supUsing()) $('rd').textContent += ` · 📦 ${TN[st.players[me].sup] || ''} (점선은 기본탄 기준)`;
  updAugBtn();
  if (st.mode === 'glitch' && st.glLeft != null && !ordering && st.winner === -1) $('rd').textContent += ` · ${natFx ? '⚠ 맵 오류 중!' : st.glLeft <= 1 ? '⚠ 다음 차례에 맵 오류!' : '⚠ ' + st.glLeft + '차례 뒤 맵 오류'}`;
  if (st.mode === 'cosmic' && st.cos && !ordering && st.winner === -1) $('rd').textContent += ` · ${natFx ? '🌌 우주 이벤트 중!' : st.cos.next <= 1 ? '🌌 다음 차례에 우주 이벤트!' : '🌌 ' + st.cos.next + '차례 뒤 우주 이벤트'}`;
  if (st.mode === 'disaster' && st.natLeft != null && !ordering && st.winner === -1) $('rd').textContent += ` · ${natFx ? '🌋 재해 발생 중!' : st.natLeft <= 1 ? '⚠️ 다음 차례에 자연재해!' : '🌋 ' + st.natLeft + '턴 뒤 자연재해'}`;   // 다음 재해까지
  if (st.mode === 'chaos' && st.chaosLeft != null && !ordering && st.winner === -1) $('rd').textContent += ` · 🃏 ${st.chaosLeft <= 1 ? '다음 차례에 카오스!' : st.chaosLeft + '턴 뒤 카오스'}`;   // 다음 강제 증강까지
  const fp = !ordering && st.turn === me && st.winner === -1 ? Math.max(0, st.fuel) / (st.fuelMax || FMAP.FUEL) * 100 : 0;
  $('fuelf').setAttribute('stroke-dasharray', `${fp} 100`); $('fuelf').style.opacity = fp > 0 ? 1 : 0; $('fuelsvg').classList.toggle('low', fp > 0 && fp <= 20);
  let t;
  const tmm = st.tm && !st.tm.seed ? st.tm : null;
  if (st.winner !== -1 && tmm) t = (st.winner === me ? (tmm.final ? '🏆 우승!' : tmm.third ? '승리! 3위' : '승리! 결승 진출') : `${st.players[st.winner].name} 승리`) + (tmm.final ? '' : ' (잠시 후 대진표)');
  else if (st.winner !== -1 && st.wv && st.wv.adv) t = st.wv.clear ? `🗺️ ${st.wv.adv.c}-${st.wv.adv.s} 클리어! (잠시 후 ${st.wv.adv.next === 'reward' ? '보상' : st.wv.adv.next === 'boss' ? '보스전' : '다음 스테이지'})` : `🗺️ ${advLabel(st.wv.n - 1)}까지 클리어 (잠시 후 대기실로)`;
  else if (st.winner !== -1 && st.wv) t = st.wv.clear ? `🌊 웨이브 ${st.wv.n} 클리어! (잠시 후 웨이브 ${st.wv.n + 1})` : `🌊 ${st.wv.n - 1}웨이브까지 버텼어요 (잠시 후 대기실로)`;
  else if (st.winner !== -1) t = (st.winner === -2 ? '무승부' : TM(st) ? (st.winTeam === st.teams[me] ? '승리!' : `${TEAMN[st.winTeam]} 승리`) : st.winner === me ? '승리!' : `${st.players[st.winner].name} 승리`) + (st.bo && st.bo.win !== undefined && !st.bo.done ? ` · ${boLine(st)} (잠시 후 SET ${st.bo.set + 1})` : st.bo && st.bo.done ? ` · ${boLine(st)} (잠시 후 대기실로)` : ' (잠시 후 대기실로)');
  else if (ordering) t = orderText();
  else if (st.phase === 'intro') t = tmm ? `🏆 ${tmm.label} · 곧 시작해요` : '곧 시작해요';
  else t = st.turn === me ? '내 차례' : `${st.players[st.turn].name}의 차례`;
  if (tmm && !tmm.p.includes(me)) t = `👀 ${tmm.label} 관전 · ` + t;
  if (laserTurn()) t += ' · 드래그로 시야 이동';
  if (st.bo && st.winner === -1) t = `SET ${st.bo.set} · ` + t;
  if (st.adv && st.winner === -1) t = `🗺️ ${st.adv.c}-${st.adv.s}${st.adv.kind === 'boss' ? ' 👑 보스' : ''} · ` + t;
  else if (st.wv && st.winner === -1) t = `🌊 웨이브 ${st.wv.n} · ` + t;
  const frzMe = !ordering && st.winner === -1 && st.turn === me && !!st.frozen;
  if (!ordering && st.winner === -1 && st.turn === me && !st.frozen && mine && (st.ice || []).some(f => Math.hypot(st.players[me].x - f.x, st.players[me].y - f.y) < f.r)) t += ' · 🧊 얼음 위 (느림 · 연료 2배)';
  if (!ordering && st.winner === -1 && st.turn === me && mine && (st.water || []).some(f => Math.hypot(st.players[me].x - f.x, st.players[me].y - f.y) < f.r && !(TM(st) && me !== f.by && st.teams[me] === st.teams[f.by]))) t += ' · 💦 물 범위 안 (포탄 30% 불발)';
  else if (!ordering && st.winner === -1 && st.turn === me && mine && poolAt(st.players[me])) t += ' · 🌊 고인 물속 (포탄 50% 불발)';
  if (!ordering && st.winner === -1 && st.turn === me && mine && st.players[me].tank === 'intercept') t += st.players[me].tur ? ' · 🛡️ 요격 터렛 가동 중 (범위 안 적 포탄 35% 격추 · 2턴마다 새로 설치)' : ' · 🛡️ 요격 터렛 없음';
  if (!ordering && st.winner === -1 && st.frozen) t += st.turn === me ? ' · 🧊 얼어서 이동 불가' : ' · 🧊 얼어붙음';
  if (frzMe && !frzShown) { frzShown = true; showBanner('🧊 얼어붙었어요!', '이번 차례는 이동할 수 없어요 · 조준과 발사는 가능해요'); } else if (!frzMe) frzShown = false;
  setInfo(t); setWind(st.wind); renderOL(); $('tbtn').hidden = !tourSt;
}

// ---------- 가로 전체화면 ----------
const rootEl = document.documentElement;
const fsOK = !!(rootEl.requestFullscreen || rootEl.webkitRequestFullscreen);
const inFS = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function enterFS() {
  try { if (!inFS() && fsOK) await (rootEl.requestFullscreen || rootEl.webkitRequestFullscreen).call(rootEl); } catch (e) {}
  try { await screen.orientation.lock('landscape'); } catch (e) {}
  layout();
}
function exitFS() {
  try { screen.orientation.unlock(); } catch (e) {}
  try { if (inFS()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
}
function showFsPrompt() { $('fs').style.display = fsOK && !inFS() && !$('game').hidden ? 'flex' : 'none'; }
$('fs').onclick = () => { enterFS(); $('fs').style.display = 'none'; };
function onFsChange() { layout(); if (!$('game').hidden) showFsPrompt(); }
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);

// 접속하자마자 전체화면: 브라우저는 사용자 입력 없이는 전체화면을 허용하지 않아서,
// 화면을 처음 터치/클릭하거나 키를 누르는 순간 한 번만 전환해요. (Esc로 나가도 다시 강제하지 않아요)
(function () {
  const evs = ['pointerup', 'keydown'];
  const go = () => {
    evs.forEach(e => removeEventListener(e, go, true));
    if (fsOK && !inFS()) enterFS();
  };
  evs.forEach(e => addEventListener(e, go, true));
})();

// ---------- 앱으로 설치 (아이폰 사파리는 전체화면 API가 없어서, 홈 화면에 추가하면 주소창 없는 전체화면으로 열려요) ----------
const isStandalone = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
let deferredInstall = null;
function showInstHint() {
  const el = $('instp'); if (!el) return;
  let seen = false; try { seen = localStorage.getItem('instHintSeen') === '1'; } catch (e) {}
  if (isStandalone() || seen || inFS()) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = matchMedia('(pointer:coarse)').matches;
  if (!touch) return;
  if (deferredInstall) el.innerHTML = '📲 <b>앱으로 설치</b>하면 주소창 없이 전체화면으로 열려요<br><button class="ib" id="instgo">설치하기</button><button class="ix" id="instx" aria-label="닫기">✕</button>';
  else if (ios) el.innerHTML = '📲 전체화면으로 하려면 사파리 <b>공유 버튼(⬆︎) → 홈 화면에 추가</b> 후 그 아이콘으로 열어 주세요<button class="ix" id="instx" aria-label="닫기">✕</button>';
  else if (!fsOK) el.innerHTML = '📲 브라우저 메뉴(⋮)에서 <b>홈 화면에 추가</b>를 누르면 전체화면으로 열려요<button class="ix" id="instx" aria-label="닫기">✕</button>';
  else return;
  el.style.display = 'block';
  $('instx').onclick = () => { el.style.display = 'none'; try { localStorage.setItem('instHintSeen', '1'); } catch (e) {} };
  const go = $('instgo'); if (go) go.onclick = async () => { try { deferredInstall.prompt(); await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; el.style.display = 'none'; };
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; setTimeout(showInstHint, 1500); });
addEventListener('appinstalled', () => { const el = $('instp'); if (el) el.style.display = 'none'; });
setTimeout(showInstHint, 2500);
if (matchMedia('(display-mode: fullscreen)').addEventListener) matchMedia('(display-mode: fullscreen)').addEventListener('change', () => refitAll());

// 지형·배경 캐시의 최대 배율: 큰 화면에서 흐려 보이지 않도록 기기에 맞춰 올려요 (캐시 = 월드 5000×1500 × 배율²)
//  - 터치 기기: 1 (모바일 브라우저는 캔버스 면적 제한이 작아요)  - 데스크톱: 1.5  - 메모리 8GB 이상 데스크톱: 2
function sceneCap() {
  if (matchMedia('(pointer:coarse)').matches) return 1;
  return 1.25;
}

// 화면 방향/크기에 맞춰 레이아웃 갱신: 터치 기기에서 세로면 게임 화면을 돌려서 가로로 보여줘요
let QCAP = 1.5;   // 화면 캔버스 배율 상한 (프레임이 느리면 자동으로 낮춰요)
function layout() {
  const w = innerWidth, h = innerHeight, g = $('game');
  const rot = matchMedia('(pointer:coarse)').matches && h > w;
  g.classList.toggle('force-land', rot);
  g.style.setProperty('--sw', w + 'px');
  g.style.setProperty('--sh', h + 'px');
  g.style.setProperty('--ch', (rot ? w : h) + 'px');
  g.style.setProperty('--vh', ((rot ? w : h) / 100) + 'px'); g.style.setProperty('--vw', ((rot ? h : w) / 100) + 'px');   // 세로로 들어 돌린 화면: 게임 안 팝업들이 돌린 뒤의 가로·세로 길이를 쓰게 (예전엔 세로 화면 기준이라 탱크 고르기 창이 잘렸어요)
  const fit = Math.min((rot ? h : w) / VW, (rot ? w : h) / VH);
  const raw = Math.min(2.5, Math.max(.5, Math.round(fit * (devicePixelRatio || 1) * 4) / 4)), nv = Math.min(QCAP, raw), ns = Math.min(sceneCap(), raw);
  if (nv !== SV || cv.width !== Math.round(VW * nv)) { SV = nv; cv.width = Math.round(VW * SV); cv.height = Math.round(VH * SV); }   // 화면 캔버스 = 카메라가 비추는 범위
  if (ns !== S || sceneCv.width !== Math.round(W * ns)) {   // 월드 전체를 한 번 그려 두는 캐시 (메모리 때문에 배율 최대 1)
    S = ns; sceneCv.width = Math.round(W * S); sceneCv.height = Math.round(H * S); sceneKey = null;
  }
  placeAim();
}
addEventListener('resize', layout);
addEventListener('orientationchange', () => setTimeout(layout, 150));

// ---------- 조이스틱 (이동 / 조준 분리) ----------
function makePad(pad, onMove, resetOnEnd, opts = {}) {
  const knob = pad.querySelector('.knob'); let drag = false;
  const upd = e => {
    const r = pad.getBoundingClientRect(), Rm = opts.rm ? opts.rm(pad) : pad.offsetWidth / 2 * 0.7;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if ($('game').classList.contains('force-land')) [dx, dy] = [dy, -dx]; // 90° 회전 보정
    if (opts.horiz) dy = 0;                                                // 이동 조이스틱은 좌우로만
    const h = Math.hypot(dx, dy), k = Math.min(h, Rm) / (h || 1);
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    onMove(dx, dy, Rm, h);
  };
  pad.onpointerdown = e => { drag = true; pad.classList.add('on'); knob.classList.remove('snap'); pad.setPointerCapture(e.pointerId); upd(e); };
  pad.onpointermove = e => { if (drag) upd(e); };
  pad.onpointerup = pad.onpointercancel = () => {
    drag = false; pad.classList.remove('on');
    if (resetOnEnd) { knob.classList.add('snap'); knob.style.transform = ''; onMove(0, 0, 1, 0); }
  };
}

// ---------- 탱크별 조이스틱 디자인 ----------
// 탱크 포인트 색(TK.acc)으로 패널·노브·빛줄기·발사 버튼 색을 바꾸고, 노브 모양 · 노브 가운데 아이콘 · 발사 버튼 아이콘을 탱크마다 달리해요. 기본탄은 원래 민트 디자인 그대로예요.
var JOYT = null, joyKind = null, joyFi0 = null;
(function () {
  const poly = (n, ro, ri, rot = -90) => 'polygon(' + Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? ri : ro, a = (rot + k * 180 / n) * Math.PI / 180; return (50 + Math.cos(a) * r).toFixed(1) + '% ' + (50 + Math.sin(a) * r).toFixed(1) + '%'; }).join(',') + ')';
  const gear = n => 'polygon(' + Array.from({ length: n * 4 }, (_, k) => { const t = Math.floor(k / 4), q = k % 4, a = (t * 360 / n + [-.2, -.1, .1, .2][q] * 360 / n - 90) * Math.PI / 180, r = q === 0 || q === 3 ? 41 : 50; return (50 + Math.cos(a) * r).toFixed(1) + '% ' + (50 + Math.sin(a) * r).toFixed(1) + '%'; }).join(',') + ')';
  const SH = {
    circle: 'circle(50%)', hex: poly(3, 50, 50), oct: poly(4, 50, 50, -67.5), diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)',
    squircle: 'inset(3% round 32%)', shield: 'polygon(0 8%,50% 0,100% 8%,100% 56%,50% 100%,0 56%)',
    drop: 'polygon(50% 0,70% 28%,92% 54%,90% 80%,70% 98%,30% 98%,10% 80%,8% 54%,30% 28%)',
    flame: 'polygon(50% 0,64% 24%,90% 46%,88% 78%,68% 98%,32% 98%,12% 78%,10% 46%,36% 24%)',
    burst6: poly(6, 50, 38), star4: poly(4, 50, 24), spark8: poly(8, 50, 30), blast8: poly(8, 50, 40), plasma6: poly(6, 50, 33), snow: poly(6, 50, 36), gear: gear(10),
  };
  const st_ = c => `fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const ICON = {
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
  const FX = { incendiary: 'flick', electro: 'flick', laser: 'pulse', rail: 'pulse', gravity: 'pulse', plasma: 'pulse', echo: 'pulse', escalation: 'pulse', frost: 'pulse', intercept: 'pulse', explosive: 'flick', mortar: 'flick', swap: 'pulse', burster: 'pulse', grinder: '', phoenix: 'flick' };
  const SHAPE = { swap: 'oct', cactus: 'spark8', incendiary: 'flame', cluster: 'burst6', homing: 'oct', heavy: 'hex', pierce: 'diamond', laser: 'star4', carpet: 'squircle', bumper: 'circle', sniper: 'diamond', rail: 'hex', gravity: 'circle', electro: 'spark8', grinder: 'gear', frost: 'snow', vampire: 'drop', water: 'circle', shadow: 'circle', explosive: 'blast8', intercept: 'shield', plasma: 'plasma6', echo: 'squircle', mortar: 'hex', escalation: 'star4', element: 'circle', splitter: 'burst6', burster: 'blast8', phoenix: 'flame' };
  JOYT = { SH, ICON, FX, SHAPE };
})();
const joyRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const joyMix = (h, t, k) => { const c = joyRgb(h).map(v => Math.round(v + (t - v) * k)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
// ===== 🎮 조이스틱 2: 게임 분위기(밤하늘 네온)에 맞춘 탱크별 조이스틱 =====
// 노브: 까만 유리 퍽 + 탱크 색 네온 테두리(탱크마다 모양) + 빛나는 아이콘 · 조준 다이얼과 발사 버튼 둘레: 탱크 특징을 담은 네온 장식 고리가 천천히 돌아요
const JOY2 = (() => {
  const P = (n, ro, ri, rot = -90) => Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? ri : ro, a = (rot + k * 180 / n) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const pts = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  function shapeEl(css, s, attrs) {   // 기존 노브 모양(CSS clip-path)을 그대로 SVG 로 옮겨요 (반지름 s)
    if (!css || css.startsWith('circle')) return `<circle r="${s}" ${attrs}/>`;
    if (css.startsWith('inset')) { const w = s * 2 * .94; return `<rect x="${-w / 2}" y="${-w / 2}" width="${w}" height="${w}" rx="${w * .32}" ${attrs}/>`; }
    const m = css.match(/polygon\((.*)\)/); if (!m) return `<circle r="${s}" ${attrs}/>`;
    const a = m[1].split(',').map(t => t.trim().split(/\s+/).map(v => (parseFloat(v) - 50) / 50 * s));
    return `<polygon points="${pts(a)}" ${attrs}/>`;
  }
  // ---- 둘레 장식 (반지름 R, 색 c · 밝은 색 l) ----
  const ring = (R, n, fn) => Array.from({ length: n }, (_, k) => { const a = k / n * 360; return `<g transform="rotate(${a.toFixed(2)})">${fn(k, R)}</g>`; }).join('');
  const ORN = {
    ticks: (R, c, l) => ring(R, 36, (k, R) => `<line x1="0" y1="${-R}" x2="0" y2="${-R + (k % 3 ? 3 : 7)}" stroke="${k % 3 ? c : l}" stroke-width="${k % 3 ? 1 : 1.8}" stroke-linecap="round"/>`),
    ember: (R, c, l) => { const f = 2 * Math.PI * R / 300, d = [20, 4, 7, 4, 13, 4, 4, 4].map(v => (v * f).toFixed(2)).join(' ');   // 🔥 불길이 일렁이듯 길이가 제각각인 점선 고리 + 반대로 도는 불씨 점선 (글자가 뒤집혀 보이지 않아요)
      return `<g style="animation:joyspin 18s linear infinite reverse"><circle r="${R - 4}" fill="none" stroke="${l}" stroke-width="1" stroke-dasharray="1.5 5" stroke-linecap="round" opacity=".75"/></g><circle r="${R}" fill="none" stroke="${c}" stroke-width="1.8" stroke-dasharray="${d}" stroke-linecap="round"/>`; },
    wings: (R, c, l) => { const C = 2 * Math.PI * R, len = C * .27, P = C / 2, d = `${len.toFixed(2)} ${(P - len).toFixed(2)}`, len2 = C * .17, d2 = `${len2.toFixed(2)} ${(P - len2).toFixed(2)}`;   // 🔥 불사조: 좌우로 펼친 두 날개(굵은 호 + 안쪽 깃털 호) + 끝의 불씨
      return `<circle r="${R}" fill="none" stroke="${c}" stroke-width=".7" opacity=".35"/><circle r="${R}" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="${d}" stroke-dashoffset="${(len / 2).toFixed(2)}" stroke-linecap="round"/><circle r="${R - 4.2}" fill="none" stroke="${l}" stroke-width="1.3" stroke-dasharray="${d2}" stroke-dashoffset="${(len2 / 2).toFixed(2)}" stroke-linecap="round" opacity=".85"/>` + [0, 180].map(a => `<circle cx="${a ? -R : R}" cy="0" r="1.9" fill="${l}"/>`).join(''); },
    dots: (R, c, l) => ring(R, 18, (k, R) => `<circle cy="${-R}" r="${k % 3 ? 1.4 : 2.6}" fill="${k % 3 ? c : l}"/>`),
    chevrons: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1" opacity=".45"/>` + ring(R, 8, (k, R) => `<path d="M-2.4 ${-R - 2.6} L2.2 ${-R} L-2.4 ${-R + 2.6}" fill="none" stroke="${k % 2 ? c : l}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`),   // 추적 화살: 얇은 고리 위를 같은 방향으로 쫓아가는 작은 화살 8개
    lance: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1.2" opacity=".5"/><circle r="${R - 4}" fill="none" stroke="${c}" stroke-width=".8" stroke-dasharray="2 4" opacity=".6"/>` + ring(R, 3, (k, R) => `<path d="M-9 ${-R} H7 M3.2 ${-R - 2.8} L7.4 ${-R} L3.2 ${-R + 2.8}" fill="none" stroke="${l}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`),   // 관통탄: 고리를 따라 길게 꿰뚫는 창 3개
    rivets: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="3.4" stroke-dasharray="${(2 * Math.PI * R / 8 - 3).toFixed(2)} 3" opacity=".55"/>` + ring(R, 8, () => `<circle cy="${-R}" r="2.2" fill="${l}"/><circle cy="${-R}" r=".9" fill="#05070f"/>`),
    circuit: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="9 4 2 4" opacity=".8"/><circle r="${R - 4}" fill="none" stroke="${l}" stroke-width=".6" opacity=".5"/>` + ring(R, 4, (k, R) => `<rect x="-2.3" y="${-R - 2.3}" width="4.6" height="4.6" rx="1" fill="${l}"/><rect x="-.8" y="${-R - .8}" width="1.6" height="1.6" fill="#05070f"/>`),   // 광학 회로: 점선 고리 + 접점 4개 (바깥으로 삐져나오는 갈고리 없음)
    track: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1.1"/><circle r="${R - 4.5}" fill="none" stroke="${c}" stroke-width="1.1"/><circle r="${R - 2.25}" fill="none" stroke="${l}" stroke-width="3.4" stroke-dasharray="1.6 ${(2 * Math.PI * (R - 2.25) / 48 - 1.6).toFixed(2)}" opacity=".9"/>`,   // 가속 레일: 두 줄 레일 + 침목
    waves: (R, c, l) => { let d = ''; for (let k = 0; k <= 180; k++) { const a = k / 180 * Math.PI * 2, r = R + Math.sin(a * 12) * 2.2; d += (k ? 'L' : 'M') + (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2); } return `<path d="${d}Z" fill="none" stroke="${c}" stroke-width="1.4"/><circle r="${R - 4.5}" fill="none" stroke="${l}" stroke-width=".7" stroke-dasharray="1 3"/>`; },
    gear: (R, c, l) => `<circle r="${R - 1.5}" fill="none" stroke="${c}" stroke-width="1.2"/>` + ring(R, 16, (k, R) => `<rect x="-2" y="${-R - 2.5}" width="4" height="4.5" rx=".8" fill="${k % 2 ? c : l}"/>`),
    snow: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width=".8" stroke-dasharray="2 3"/>` + ring(R, 6, (k, R) => `<g transform="translate(0 ${-R})" stroke="${l}" stroke-width="1.1" stroke-linecap="round"><path d="M0 -4V4M-3.4 -2L3.4 2M-3.4 2L3.4 -2"/></g>`),
    trail: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width=".8" opacity=".4"/>` + [0, 120, 240].map(a => `<g transform="rotate(${a})">` + [0, 1, 2, 3, 4].map(j => { const t = (-90 + j * 9) * Math.PI / 180; return `<circle cx="${(Math.cos(t) * R).toFixed(2)}" cy="${(Math.sin(t) * R).toFixed(2)}" r="${(3 - j * .5).toFixed(2)}" fill="${j < 2 ? l : c}" opacity="${(1 - j * .15).toFixed(2)}"/>`; }).join('') + '</g>').join(''),   // 🩸 흡혈탄: 고리를 따라 흘러가는 핏방울 꼬리 3개 (방울이 점점 작아져요 · 뒤집혀 보이지 않아요)
    orbit: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="14 6" opacity=".9"/><circle r="${R - 4}" fill="none" stroke="${l}" stroke-width=".6" opacity=".6"/>` + ring(R, 3, () => `<circle cy="${-R}" r="2.4" fill="${l}"/>`),
    thorns: (R, c, l) => `<circle r="${R - 1}" fill="none" stroke="${c}" stroke-width="1.4"/>` + ring(R, 20, (k, R) => `<path d="M-1.3 ${-R + .5} L0 ${-R - (k % 2 ? 1.8 : 3.2)} L1.3 ${-R + .5}Z" fill="${k % 2 ? c : l}"/>`),   // 가시: 고리 밖으로 3px 안쪽까지만 (이전엔 5.5px 튀어나왔어요)
    split: (R, c, l) => ring(R, 8, (k, R) => `<circle cy="${-R}" r="2" fill="${l}"/><circle cx="-3.6" cy="${-R + 2}" r="1.1" fill="${c}"/><circle cx="3.6" cy="${-R + 2}" r="1.1" fill="${c}"/>`),
    dice: (R, c, l) => ring(R, 10, (k, R) => `<rect x="-2.6" y="${-R - 2.6}" width="5.2" height="5.2" rx="1.2" fill="none" stroke="${k % 2 ? c : l}" stroke-width="1.1" transform="rotate(${k * 9} 0 ${-R})"/>`),
    arc: (R, c, l) => { const C = 2 * Math.PI * R, gap = 17, dash = C / 4 - gap, gc = (dash + gap / 2) / R * 180 / Math.PI + 90;   // ⚡ 일렉트로: 고리에 틈 4개 · 틈마다 전기 아크가 이어지고, 안쪽 점선은 반대로 돌아요 (고리 밖으로 튀어나오지 않아요 · 스왑과 같은 결)
      return `<g style="animation:joyspin 16s linear infinite reverse"><circle r="${R - 4}" fill="none" stroke="${l}" stroke-width="1" stroke-dasharray="2 5" stroke-linecap="round" opacity=".75"/></g><circle r="${R}" fill="none" stroke="${c}" stroke-width="1.7" stroke-dasharray="${dash.toFixed(2)} ${gap}" stroke-linecap="round"/>` + Array.from({ length: 4 }, (_, k) => `<g transform="rotate(${(gc + k * 90).toFixed(2)})"><path d="M-7 ${-R + 2} L-3.5 ${-R - 2.6} L0 ${-R + 2.6} L3.5 ${-R - 2.6} L7 ${-R + 2}" fill="none" stroke="${l}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`).join(''); },
    target: (R, c, l) => `<circle r="${R}" fill="none" stroke="${c}" stroke-width="1"/><circle r="${R - 4}" fill="none" stroke="${c}" stroke-width=".6" opacity=".6"/>` + ring(R, 4, () => `<path d="M0 ${-R - 4} V${-R + 5}" stroke="${l}" stroke-width="1.8" stroke-linecap="round"/>`),
    swap: (R, c, l) => `<g style="animation:joyspin 9s linear infinite reverse"><circle r="${R}" fill="none" stroke="#4de8ff" stroke-width="1.6" stroke-dasharray="18 12" stroke-linecap="round"/></g><circle r="${R - 4}" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="18 12" stroke-linecap="round"/>` + ring(R, 4, (k, R) => `<path d="M-3 ${-R + 2} L0 ${-R - 2} L3 ${-R + 2}" fill="none" stroke="${k % 2 ? '#4de8ff' : l}" stroke-width="1.6" stroke-linecap="round"/>`),
    belt: (R, c, l) => { const C = 2 * Math.PI * R, seg = C / 30;   // 💣 포탄 탄띠: 칸이 나란히 이어진 굵은 띠 + 얇은 안쪽 고리
      return `<circle r="${R}" fill="none" stroke="${c}" stroke-width="3.4" stroke-dasharray="${(seg - 2.4).toFixed(2)} 2.4" opacity=".85"/><circle r="${R - 3.6}" fill="none" stroke="${l}" stroke-width=".6" opacity=".6"/>`; },
  };
  const SPEC = {   // 탱크마다: 장식 · 도는 속도(초, 음수 = 반대로) · 한 줄 설명
    basic: ['ticks', 60, '정밀 눈금'], incendiary: ['ember', 26, '일렁이는 불길'], cluster: ['dots', 40, '흩어지는 탄알'], homing: ['chevrons', 14, '추적 화살'],
    heavy: ['rivets', 90, '리벳 박힌 철판'], pierce: ['lance', 9, '꿰뚫는 창'], laser: ['circuit', 30, '광학 회로'], carpet: ['belt', 36, '줄지은 폭탄'],
    bumper: ['dots', -18, '통통 튀는 구슬'], sniper: ['target', 0, '조준경 십자'], rail: ['track', 8, '가속 레일'], gravity: ['orbit', -12, '빨려 드는 궤도'],
    electro: ['arc', 20, '전기 아크'], grinder: ['gear', 6, '도는 톱니'], frost: ['snow', 50, '눈꽃 결정'], vampire: ['trail', -30, '흐르는 핏방울'],
    water: ['waves', 22, '물결'], explosive: ['rivets', 40, '폭약 철판'], intercept: ['target', 16, '레이더 고리'], plasma: ['circuit', -14, '플라즈마 회로'],
    echo: ['waves', -10, '음파'], mortar: ['belt', -28, '포탄 탄띠'], shadow: ['orbit', 40, '그림자 궤도'], element: ['orbit', 18, '원소 궤도'],
    splitter: ['split', 24, '갈라지는 탄'], burster: ['thorns', 12, '가시 기뢰'], phoenix: ['wings', -20, '불사조 날개'], cactus: ['thorns', 34, '선인장 가시'],
    escalation: ['dice', 16, '주사위'], swap: ['swap', 14, '엇갈려 도는 차원 고리'],
  };
  let uid = 0;
  function knob(kind, css, ac, icon) {   // 노브 SVG (viewBox -50..50)
    const id = 'jk' + (++uid), dark = joyMix(ac, 0, .72), lite = joyMix(ac, 255, .5);
    return `<svg class="kv" viewBox="-50 -50 100 100" aria-hidden="true"><defs>
      <radialGradient id="${id}g" cx="50%" cy="32%" r="72%"><stop offset="0" stop-color="${joyMix(ac, 0, .35)}"/><stop offset=".55" stop-color="${dark}"/><stop offset="1" stop-color="#04060e"/></radialGradient>
      <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}c">${shapeEl(css, 44, '')}</clipPath></defs>
      ${shapeEl(css, 46, `fill="url(#${id}g)" stroke="${ac}" stroke-width="4.5" stroke-linejoin="round"`)}
      ${shapeEl(css, 37, `fill="none" stroke="${lite}" stroke-width="1" stroke-opacity=".45" stroke-linejoin="round"`)}
      <rect x="-50" y="-50" width="100" height="52" fill="url(#${id}h)" clip-path="url(#${id}c)"/>
      <g class="kic" transform="translate(-18 -18) scale(1.5)">${icon(lite)}</g></svg>`;
  }
  function orn(kind, ac, R = 47) {
    const s = SPEC[kind] || SPEC.basic, lite = joyMix(ac, 255, .55), f = ORN[s[0]] || ORN.ticks;
    const sp = s[1], an = sp ? `style="animation:joyspin ${Math.abs(sp)}s linear infinite${sp < 0 ? ' reverse' : ''}"` : '';
    return `<svg class="orn" viewBox="-54 -54 108 108" aria-hidden="true"><g ${an}>${f(R, ac, lite)}</g></svg>`;
  }
  return { SPEC, ORN, knob, orn, shapeEl };
})();
function joy2(kind) {   // 새 조이스틱 디자인을 입혀요 (노브 SVG + 조준 다이얼·발사 버튼 둘레 장식)
  try {
    const ac = kind === 'basic' || !TK[kind] ? '#5dffb0' : TK[kind].acc, css = JOYT.SH[JOYT.SHAPE[kind]] || JOYT.SH.circle, ic = JOYT.ICON[kind] || JOYT.ICON.basic;
    document.querySelectorAll('#mv .knob, #am .knob').forEach(k => { k.innerHTML = JOY2.knob(kind, css, ac, ic); });
    ['am', 'fire'].forEach(id => { const h = $(id); if (!h) return; const o = h.querySelector(':scope > .orn'); if (o) o.remove(); h.insertAdjacentHTML('afterbegin', JOY2.orn(kind, ac)); });
    $('game').setAttribute('data-joy2', kind);
  } catch (e) { console.error('joy2', e); }
}
function applyJoy() {   // 내 탱크 종류가 바뀔 때만 다시 칠해요
  if (!JOYT) return;
  const t = (st && st.players && me >= 0 && st.players[me] && st.players[me].tank) || 'basic', kind = TK[t] ? t : 'basic';
  if (kind === joyKind) return; joyKind = kind;
  const g = $('game'), S = g.style, fi = $('fire').querySelector('.fi'); if (joyFi0 == null) joyFi0 = fi.innerHTML;
  ['--ac', '--ac2', '--ac3', '--acd', '--acr', '--nr', '--nlr', '--neon', '--kshape', '--kmask', '--kin'].forEach(n => S.removeProperty(n));
  g.removeAttribute('data-fx'); fi.innerHTML = joyFi0;
  if (kind === 'basic') { joy2(kind); return; }   // 기본탄: 민트 색
  const ac = TK[kind].acc, ic = JOYT.ICON[kind], svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${ic('#000')}</svg>`;
  const rgb = joyRgb(ac).join(','), lite = joyMix(ac, 255, .45);
  S.setProperty('--ac', ac); S.setProperty('--ac2', joyMix(ac, 255, .72)); S.setProperty('--ac3', joyMix(ac, 0, .42)); S.setProperty('--acd', joyMix(ac, 0, .86));
  S.setProperty('--acr', rgb); S.setProperty('--nr', rgb); S.setProperty('--nlr', joyRgb(lite).join(',')); S.setProperty('--neon', lite);
  S.setProperty('--kshape', JOYT.SH[JOYT.SHAPE[kind]] || JOYT.SH.circle); S.setProperty('--kin', '23%');
  S.setProperty('--kmask', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  if (JOYT.FX[kind]) g.setAttribute('data-fx', JOYT.FX[kind]);
  fi.innerHTML = ic('currentColor');
  joy2(kind);
}

// 이동: 좌우로 밀면 이동 (턴마다 연료 한도 안에서)
let mvDir = 0;
makePad($('mv'), (dx, dy, Rm) => { mvDir = dx > Rm * 0.3 ? 1 : dx < -Rm * 0.3 ? -1 : 0; }, true, { horiz: true, rm: p => p.offsetHeight * 0.46 });
let kbDir = 0;   // 키보드 A/D 이동 방향
let apBuyAt = 0, apHintTurn = null, apFresh = false;   // apFresh: 이동 패드(또는 A/D)를 '새로' 누른 참 — 밀고 있는 도중에 연료가 떨어져도 저절로 또 사지 않아요
$('mv').addEventListener('pointerdown', () => { apFresh = true; });
addEventListener('keydown', e => { if ((e.code === 'KeyA' || e.code === 'KeyD') && !e.repeat) apFresh = true; });
setInterval(() => { if (!(mvDir || kbDir)) return; const want = apFresh; apFresh = false; if (want && st && st.mode === 'ap' && st.phase !== 'order' && canAct() && !(st.fuel > 0) && (st.players[me].ap || 0) >= ((st.apCost || {}).move || 1) && !st.frozen && !(st.players[me].lift > 0) && performance.now() - apBuyAt > 600) { apBuyAt = performance.now(); sendMsg({ type: 'ap', act: 'move' }); }   // ⚡ 행동력 모드: 연료가 없을 때 이동 패드를 밀면 행동력 1로 연료를 채워요
}, 60);
setInterval(() => { const d0 = mvDir || kbDir, d = st && myMods().rev && st.phase !== 'order' ? -d0 : d0; if (d && canAct() && st.fuel > 0) sendMsg({ type: 'move', dir: d }); else if (d && canAct() && st.players[me]) SFX.sputter(st.players[me].x); }, 32);   // 탱크 이동: 32ms 마다 한 걸음 (예전 40ms → 약 25% 빠르게)   // 연료가 없으면 털털털   // 저주 '거꾸로 조작'

// 조준: 방향 = 각도(0~180°), 당긴 거리 = 파워. 놓아도 값은 유지돼요.
const modsMemo = new Map();
const modsOf = p => { const k = (p && p.aug || []).join(','); let m = modsMemo.get(k); if (!m) { m = FAUG.calc(p && p.aug || []); modsMemo.set(k, m); } return m; };   // 가진 증강 효과 (저주 포함)
const myMods = () => modsOf(st && st.players && me >= 0 ? st.players[me] : null);
const aimRange = () => st && st.phase !== 'order' && myMods().hiAngle ? [70, 110] : (st && st.players && me >= 0 && st.players[me] && (st.players[me].tank === 'rail' || st.players[me].tank === 'plasma' || st.players[me].tank === 'echo' || st.players[me].tank === 'escalation') && st.phase !== 'order') ? [RAIL_AIM_MIN, 180 - RAIL_AIM_MIN] : [0, 180];   // 레일건은 수평 아래로도 쏠 수 있어요
makePad($('am'), (dx, dy, Rm, h) => {   // 조준 조이스틱: 각도만 담당
  if (me < 0) return;
  if (h < Rm * 0.2) { placeAim(); return; }  // 중앙 근처는 무시
  let ang = Math.atan2(-dy, dx) * 180 / Math.PI;
  if (ang < 0) { const [lo, hi] = aimRange(); ang = dx >= 0 ? Math.max(ang, lo) : Math.min(ang + 360, hi); }   // 수평 아래는 0°/180°에 붙여요 (레일건만 -45°~225° 까지)
  const na = Math.round(ang); if (na !== my.angle) SFX.aim();   // 포탑이 돌아가는 기계음
  my.angle = na;
  aims[me] = my.angle; placeAim(); ui();
}, false, { rm: p => p.offsetWidth * 0.27 });

// 파워 막대: 막대를 직접 터치/드래그해서 조절
function setPower(p, user) {
  const np = Math.max(10, Math.min(100, Math.round(p))); if (user && np !== my.power) SFX.aim('pw');   // 파워 조절도 조금 높은 기계음
  my.power = np;
  $('pw').dataset.l = '파워 ' + my.power;
  $('pwm').style.left = my.power + '%';
  $('pwf').style.clipPath = `inset(0 ${100 - my.power}% 0 0)`;
  ui();
}
(function () {
  const pw = $('pw'), hit = pw.querySelector('.pw-inner'); let drag = false;
  const upd = e => {
    const r = hit.getBoundingClientRect(), rot = $('game').classList.contains('force-land');
    const f = rot ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; // 화면을 돌린 경우 가로축 = 화면 세로
    setPower(f * 100, true);
  };
  pw.onpointerdown = e => { drag = true; pw.classList.add('on'); pw.setPointerCapture(e.pointerId); upd(e); };
  pw.onpointermove = e => { if (drag) upd(e); };
  pw.onpointerup = pw.onpointercancel = () => { drag = false; pw.classList.remove('on'); };
})();
function placeAim() {
  const pad = $('am'), d = pad.offsetWidth * 0.27, a = my.angle * Math.PI / 180;
  pad.querySelector('.knob').style.transform = `translate(${Math.cos(a) * d}px,${-Math.sin(a) * d}px)`;
  const dg = Math.round(my.angle) + '°'; if ($('amdeg').textContent !== dg) $('amdeg').textContent = dg;
  setBeam();
}
function setBeam() {
  const pad = $('am'), d = pad.offsetWidth * 0.27, b = $('beam');
  b.style.width = d + 'px'; b.style.transform = `rotate(${-my.angle}deg)`;
}

// ===== 📦 보급 상자 =====
let supArmed = true;   // 보급탄을 쏠 때 쓸지 (버튼으로 켜고 끌 수 있어요 · 새로 얻으면 켜져요)
const supUsing = () => !!(st && st.players && me >= 0 && st.players[me] && st.players[me].sup && supArmed);
function supKind() { return st && st.players && me >= 0 && st.players[me] && st.players[me].sup || null; }
function paintSupp() {   // 📦 보급탄 팝업 내용: 얻은 탄 · 사용 중인지에 따라 버튼이 달라져요
  const k = supKind(); if (!k) { closeSupp(); return; }
  const info = TANKS.find(t => t[0] === k), my_turn = st.phase !== 'order' && st.turn === me && st.winner === -1;
  $('spt').textContent = supArmed ? '보급탄 사용 준비 완료!' : '보급탄 획득!';
  $('spp').textContent = supArmed ? '다음 발사에 이 탄이 나가요' : '다른 탱크의 탄 한 발 · 한 번만 쓸 수 있어요';
  $('spn').textContent = TN[k] || k; $('spde').textContent = k === 'teleport' ? '피해는 없어요 · 포탄이 떨어진 자리로 내 탱크가 순간이동해요 · 탱크에 맞으면 그 옆에 내려요 · 벽 속으로는 못 가요' : info ? info[2] : '';
  const box = $('spc'); if (box.dataset.k !== k) { box.dataset.k = k; if (k === 'teleport') box.innerHTML = '<svg width="120" height="84" viewBox="-60 -42 120 84" aria-hidden="true"><defs><radialGradient id="tpg"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#e2c8ff"/><stop offset=".7" stop-color="#9a5cff"/><stop offset="1" stop-color="#4a1aa8" stop-opacity="0"/></radialGradient></defs><ellipse cx="0" cy="0" rx="44" ry="32" fill="url(#tpg)" opacity=".55"/><g fill="none" stroke="#c08aff" stroke-width="3" stroke-linecap="round"><path d="M0 -24A24 24 0 0 1 24 0"/><path d="M0 24A24 24 0 0 1 -24 0"/><path d="M-14 -11A16 16 0 0 1 11 -12" stroke="#fff"/><path d="M14 11A16 16 0 0 1 -11 12" stroke="#fff"/></g><circle r="6" fill="#fff"/></svg>'; else { box.innerHTML = tankSvg(120, 0, pc(me >= 0 ? me : 0), k); drawTanks(box); } }
  $('spuse').textContent = supArmed ? '✔ 사용 중 · 닫기' : '🚀 사용하기 (Q)'; $('spuse').classList.toggle('off', false);
  $('splater').textContent = supArmed ? '사용 취소' : '나중에'; $('splater').classList.toggle('off', supArmed);
  $('spst').textContent = supArmed ? (my_turn ? '조준하고 발사하면 보급탄이 나가요 · 기본 탄은 나가지 않아요' : '내 차례에 발사하면 보급탄이 나가요') : (my_turn ? '지금 사용하면 이번 발사부터 보급탄이 나가요' : '내 차례가 되면 사용할 수 있어요 · 나중에 📦 버튼으로 다시 열어요');
}
function openSupp() { if (!supKind()) return; $('supp').hidden = false; paintSupp(); }
function closeSupp() { const e = $('supp'); if (e) e.hidden = true; }
$('supp').querySelector('.spx').onclick = closeSupp;
$('supp').onclick = e => { if (e.target.id === 'supp') closeSupp(); };
$('spuse').onclick = () => {   // 사용하기: 다음 발사부터 보급탄 / 이미 장전됐으면 그냥 닫기
  if (!supKind()) return closeSupp();
  if (supArmed) { closeSupp(); return; }
  supArmed = true; SFX.tap && SFX.tap(); closeSupp(); ui();
  setInfo(`📦 ${TN[supKind()] || ''} 장전! 조준하고 발사하세요`);
};
$('splater').onclick = () => { if (supArmed) { supArmed = false; SFX.tap && SFX.tap(); ui(); } closeSupp(); };   // 나중에 / 사용 취소
$('sup').onclick = () => { if (!supKind()) return; SFX.tap && SFX.tap(); openSupp(); };
addEventListener('keydown', e => {   // Q: 팝업 열기 / 팝업이 열려 있으면 사용 · Esc: 닫기
  if ($('game').hidden || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
  if (e.code === 'Escape' && !$('supp').hidden) { closeSupp(); return; }
  if (e.code === 'KeyQ' && !e.repeat && supKind()) { e.preventDefault(); if ($('supp').hidden) openSupp(); else $('spuse').onclick(); }
});
const crateFx = new Map();   // id → { c: 상자 정보, born: 낙하 시작 시각, fall: 낙하 연출 여부, die: 사라지기 시작한 시각, got: 먹혔는지 }
const CR_FALL = 3200, CR_OUT = 520;
function crateY(x) { return st.terrain[clamp(Math.round(x), 0, W - 1)]; }
// 🌀 텔레포트: 포탄이 떨어지는 순간 출발 · 도착 두 곳에 포털이 열리고, 탱크는 미끄러지지 않고 바로 옮겨가요
const teleSnap = {};
function teleSched(m) {
  const s0 = m.shells && m.shells[0], ms = s0 ? s0.path.length * 1000 / 60 / FMAP.SHOT_SPEED : 600, T0 = m.tele;
  setTimeout(() => {
    const t = st && st.terrain; if (!t) return;
    const yAt = x => t[clamp(Math.round(x), 0, W - 1)];
    (FX.portals = FX.portals || []).push({ x: T0.from, y: yAt(T0.from), t: 0, out: true }, { x: T0.to, y: yAt(T0.to), t: 0, out: false });
    teleSnap[T0.i] = performance.now() + 4000;
    try { SFX.charge && SFX.charge(T0.to); SFX.heal && SFX.heal(T0.to); } catch (e) {}
    FX.floats.push({ x: T0.to, y: yAt(T0.to) - 150, t: 0, txt: '🌀 순간이동!', big: false });
  }, ms);
}
function swapSched(m) {   // 🔁 스왑: 포탄이 떨어지는 순간 두 탱크 자리에 차원문이 열리고, 서로 자리가 바뀌어요
  const s0 = m.shells && m.shells.find(s => s.impact) || m.shells[0], ms = s0 ? s0.path.length * 1000 / 60 / FMAP.SHOT_SPEED : 600, S = m.swap;
  setTimeout(() => {
    const t = st && st.terrain; if (!t) return;
    const yAt = x => t[clamp(Math.round(x), 0, W - 1)];
    (FX.portals = FX.portals || []).push({ x: S.ax, y: yAt(S.ax), t: 0, out: true, c1: '#ff5fd2', c2: '#4de8ff' }, { x: S.bx, y: yAt(S.bx), t: 0, out: false, c1: '#4de8ff', c2: '#ff5fd2' });
    (FX.swapArcs = FX.swapArcs || []).push({ ax: S.ax, bx: S.bx, ay: yAt(S.ax), by: yAt(S.bx), t: 0 });
    const now = performance.now(); teleSnap[S.a] = now + 4000; teleSnap[S.b] = now + 4000;
    try { SFX.swap ? SFX.swap(S.ax, S.bx) : (SFX.charge && SFX.charge(S.bx)); } catch (e) {}
    FX.floats.push({ x: S.bx, y: yAt(S.bx) - 150, t: 0, txt: '🔁 자리 바꾸기!', big: false });
    if (S.d) FX.floats.push({ x: S.ax, y: yAt(S.ax) - 110, t: 0, txt: '-' + S.d, big: false });
    if (S.heal) FX.floats.push({ x: S.bx, y: yAt(S.bx) - 110, t: 0, txt: '+' + S.heal, big: false });
    if (S.stun) FX.floats.push({ x: S.ax, y: yAt(S.ax) - 185, t: 0, txt: '😵 다음 차례 이동 불가', big: false });
  }, ms + 120);
}
function drawSwapArcs() {   // 두 자리를 잇는 분홍·하늘색 빛 다리 (서로 반대 방향으로 흘러요)
  FX.swapArcs = (FX.swapArcs || []).filter(q => q.t < 60);
  FX.swapArcs.forEach(q => {
    const u = q.t / 60, a = u < .25 ? u / .25 : 1 - (u - .25) / .75, mx = (q.ax + q.bx) / 2, h = Math.min(420, Math.abs(q.bx - q.ax) * .35 + 80), my = Math.min(q.ay, q.by) - h, ay = q.ay - 26 * TS, by = q.by - 26 * TS;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    [['#ff5fd2', 1], ['#4de8ff', -1]].forEach(([col, dir], k) => {
      ctx.strokeStyle = rgba(col, .75 * a); ctx.lineWidth = (5 - k * 1.5) * TS; ctx.setLineDash([26 * TS, 18 * TS]); ctx.lineDashOffset = dir * q.t * 6 * TS;
      ctx.beginPath(); ctx.moveTo(q.ax, ay); ctx.quadraticCurveTo(mx, my + k * 30, q.bx, by); ctx.stroke();
    });
    ctx.setLineDash([]); ctx.restore(); q.t += FS || 1;
  });
}
function drawPortals() {
  drawSwapArcs();
  FX.portals = (FX.portals || []).filter(q => q.t < 70);
  FX.portals.forEach(q => {
    const u = q.t / 70, a = u < .2 ? u / .2 : 1 - (u - .2) / .8, r = (24 + 26 * Math.sin(Math.min(1, u * 2.4) * Math.PI / 2)) * TS, cy = q.y - 26 * TS;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(q.x, cy, 0, q.x, cy, r * 1.6); g.addColorStop(0, `rgba(255,255,255,${.8 * a})`); g.addColorStop(.35, q.c1 ? rgba(q.c1, .55 * a) : `rgba(192,138,255,${.55 * a})`); g.addColorStop(1, q.c2 ? rgba(q.c2, 0) : 'rgba(90,30,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q.x, cy, r * 1.1, r * 1.6, 0, 0, 7); ctx.fill();
    ctx.translate(q.x, cy); ctx.scale(1, 1.45); ctx.rotate((q.out ? -1 : 1) * q.t * .18);
    ctx.strokeStyle = `rgba(230,210,255,${.95 * a})`; ctx.lineWidth = 3 * TS; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI * 2 / 3); if (q.c2) ctx.strokeStyle = rgba(k % 2 ? q.c2 : q.c1, .95 * a); ctx.beginPath(); ctx.arc(0, 0, r * .8, 0, 1.3); ctx.stroke(); }
    ctx.restore();
    if (q.t % 3 === 0 && a > .3) for (let k = 0; k < 2; k++) (FX.crate = FX.crate || []).push({ x: q.x + (Math.random() - .5) * r * 1.4, y: cy + (Math.random() - .5) * r * 2, vx: (Math.random() - .5) * 2, vy: -1.5 - Math.random() * 2, t: 0, l: 26, c: k ? '#c08aff' : '#ffffff' });
    q.t += FS || 1;
  });
}
function crateGot(m) {   // 상자를 먹은 순간: 팡! + 안에서 나온 것 안내
  const f = crateFx.get(m.id); if (f) { f.got = true; if (!f.die) f.die = performance.now(); }
  const q = st && st.players && st.players[m.i]; if (!q) return;
  const x = f ? f.c.x : q.x, y = crateY(x);
  for (let n = 0; n < 12; n++) (FX.crate = FX.crate || []).push({ x, y: y - 24, vx: (Math.random() - .5) * 7, vy: -3 - Math.random() * 5, t: 0, l: 34 + Math.random() * 14, c: n % 2 ? '#ffd23a' : '#7df3ff' });
  const txt = m.t === 'heal' ? `💚 회복 +${m.amt | 0}` : m.t === 'dbl' ? '⚔️ 다음 발사 피해 2배!' : m.t === 'aug' ? '🃏 증강 상자! 하나를 골라요' : `📦 ${TN[m.kind] || m.kind} 탄 획득!`;
  FX.floats.push({ x: q.x, y: q.y - 150, t: 0, txt, big: false, heal: m.t === 'heal' });
  try { if (m.t === 'heal') SFX.heal(q.x); else SFX.card(3); } catch (e) {}
  if (m.i === me && m.t === 'ammo') { supArmed = false; setTimeout(openSupp, 350); }   // 얻자마자 팝업: 바로 쓸지 나중에 쓸지 골라요
}
function drawCrate(now) {
  if (!st || !st.terrain) return;
  const cur = st.crate || null;
  if (cur) { const f = crateFx.get(cur.id); if (!f) { crateFx.set(cur.id, { c: cur, born: now, fall: !!cur.fresh, die: 0, got: false }); if (cur.fresh) { try { SFX.card(2); } catch (e) {} } } else { f.c = cur; f.die = 0; } }
  crateFx.forEach((f, id) => { if (!cur || cur.id !== id) { if (!f.die) f.die = now; else if (now - f.die > CR_OUT + 200) crateFx.delete(id); } });
  const u = 22 * TS;   // 상자 반쪽 크기
  crateFx.forEach(f => {
    const c = f.c, d = f.die ? clamp((now - f.die) / CR_OUT, 0, 1) : 0; if (d >= 1) return;
    if (c.x + 160 < VX0 || c.x - 160 > VX1) return;
    const gy = crateY(c.x), t = f.fall ? clamp((now - f.born) / CR_FALL, 0, 1) : 1;
    const y0 = Math.min(VY0 - 180, gy - 900), e = 1 - Math.pow(1 - t, 1.7);
    const sway = t < 1 ? Math.sin(now / 360) * 16 * (1 - t) : 0, y = y0 + (gy - y0) * e, x = c.x + sway, land = f.fall ? clamp((now - f.born - CR_FALL) / 420, 0, 1) : 1;
    if (f.fall && t >= 1 && !f.landed) { f.landed = true; try { SFX.thud(c.x); } catch (e2) {} elFx && elFx('dust', c.x, gy, 10); }
    const pul = .75 + .25 * Math.sin(now / 300), by = y - u;   // 상자 중심
    ctx.save(); ctx.globalAlpha = 1 - d; ctx.translate(x, by); ctx.scale(1 + d * .5, 1 + d * .5); ctx.translate(-x, -by);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // 빛 기둥 + 바닥 빛 (멀리서도 눈에 띄게)
    if (t >= 1) { const g1 = ctx.createLinearGradient(0, gy - 520, 0, gy); g1.addColorStop(0, 'rgba(255,214,90,0)'); g1.addColorStop(1, `rgba(255,214,90,${.22 * pul * land})`); ctx.fillStyle = g1; ctx.fillRect(c.x - 12, gy - 520, 24, 520); }
    const rg = ctx.createRadialGradient(x, by, 0, x, by, u * 3.2); rg.addColorStop(0, `rgba(255,200,70,${.45 * pul})`); rg.addColorStop(1, 'rgba(255,200,70,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, by, u * 3.2, 0, 7); ctx.fill();
    ctx.restore();
    if (t < 1 || land < 1) {   // 🪂 낙하산: 내려오는 동안 펼쳐져 있다가 착지하면 쪼그라들며 사라져요
      const k = t < 1 ? 1 : 1 - land, pr = u * 2.7 * k, py = by - u * 3.4 * (.55 + .45 * k) - (t >= 1 ? 0 : 0);
      ctx.save(); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(235,245,255,.75)';
      [-1, -.45, .45, 1].forEach(q => { ctx.beginPath(); ctx.moveTo(x + q * pr, py); ctx.lineTo(x + q * u * .8, by - u * .85); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(x - pr, py); ctx.quadraticCurveTo(x, py - pr * 1.05, x + pr, py); ctx.quadraticCurveTo(x + pr * .55, py + pr * .26, x, py + pr * .12); ctx.quadraticCurveTo(x - pr * .55, py + pr * .26, x - pr, py); ctx.closePath();
      const pg = ctx.createLinearGradient(x - pr, py - pr, x + pr, py); pg.addColorStop(0, '#ff6a8a'); pg.addColorStop(.5, '#ffe48a'); pg.addColorStop(1, '#5ab8ff'); ctx.fillStyle = pg; ctx.globalAlpha *= .92; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke(); ctx.restore();
    }
    const tilt = t < 1 ? Math.sin(now / 360 + 1) * .12 * (1 - t) : 0;   // 나무 상자 본체
    const sl = Math.atan2(crateY(c.x + u) - crateY(c.x - u), u * 2) * land;   // 지형 경사에 맞춰 기울여 착지
    ctx.save(); ctx.translate(x, y + 2 * land); ctx.rotate(tilt + sl); ctx.translate(0, -u);   // 바닥 접점을 기준으로 회전
    ctx.fillStyle = '#7a4a1c'; ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 3; ctx.shadowColor = '#ffb81f'; ctx.shadowBlur = 14 * pul;
    ctx.beginPath(); ctx.roundRect(-u, -u, u * 2, u * 2, 5); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-u, 0); ctx.lineTo(u, 0); ctx.moveTo(0, -u); ctx.lineTo(0, u); ctx.stroke();
    ctx.fillStyle = '#fff3c4'; ctx.font = `900 ${u * 1.15}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = 'rgba(60,30,0,.9)'; ctx.lineWidth = 4; ctx.strokeText('?', 0, 1); ctx.fillText('?', 0, 1);
    ctx.restore(); ctx.restore();
  });
  const fx = FX.crate || []; if (fx.length) {   // 먹었을 때 튀는 반짝이
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    fx.forEach(q => { const a = 1 - q.t / q.l; ctx.fillStyle = q.c; ctx.globalAlpha = Math.max(0, a); ctx.beginPath(); ctx.arc(q.x, q.y, 4.5 * a + 1, 0, 7); ctx.fill(); q.x += q.vx * FS; q.y += q.vy * FS; q.vy += .22 * FS; q.t += FS; });
    ctx.restore(); FX.crate = fx.filter(q => q.t < q.l);
  }
}
function drawDblAura(rp, alive, now) {   // ⚔️ 피해 2배를 들고 있는 탱크 주변에 붉은 오로라
  rp.forEach((p, i) => {
    if (!alive[i] || !p.dbl) return;
    if (p.x + 300 < VX0 || p.x - 300 > VX1) return;
    const cx = p.x, cy = p.y - 16 * TS, R = 95 * TS, pul = .8 + .2 * Math.sin(now / 260 + i);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g0 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5); g0.addColorStop(0, `rgba(255,50,60,${.5 * pul})`); g0.addColorStop(1, 'rgba(255,30,60,0)');
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(cx, cy, R * 1.5, 0, 7); ctx.fill();
    for (let k = 0; k < 6; k++) {   // 위로 흐르며 일렁이는 오로라 장막
      const ph = now / 900 + k * 1.9 + i, bx = cx + (k - 2.5) * R * .36, h = R * (1.5 + .5 * Math.sin(ph * 1.3)), w = R * .3;
      const gr = ctx.createLinearGradient(0, cy + R * .3, 0, cy - h); gr.addColorStop(0, 'rgba(255,60,70,0)'); gr.addColorStop(.25, `rgba(255,60,70,${.85 * pul})`); gr.addColorStop(.7, `rgba(255,130,90,${.45 * pul})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(bx - w, cy + R * .3);
      for (let t = 0; t <= 1.001; t += .125) ctx.lineTo(bx - w * (1 - t * .6) + Math.sin(ph + t * 4) * R * .16, cy + R * .3 - (h + R * .3) * t);
      for (let t = 1; t >= -.001; t -= .125) ctx.lineTo(bx + w * (1 - t * .6) + Math.sin(ph + t * 4 + 1) * R * .16, cy + R * .3 - (h + R * .3) * t);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });
}
function drawSupBadges(rp, alive) {   // 피해 2배 / 보급탄을 들고 있는 탱크 옆에 작은 표시
  rp.forEach((p, i) => {
    if (!alive[i] || !(p.dbl || p.sup)) return;
    const txt = (p.dbl ? '⚔️×2' : '') + (p.dbl && p.sup ? ' ' : '') + (p.sup ? '📦' : '');
    ctx.save(); ctx.translate(p.x + 34 * TS, p.y - 30 * TS); ctx.font = `bold ${13 * TGS}px sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(txt).width + 14, h = 17 * TGS;
    ctx.fillStyle = 'rgba(14,18,40,.82)'; ctx.strokeStyle = 'rgba(255,200,70,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(-4, -h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe48a'; ctx.fillText(txt, 3, 1); ctx.restore();
  });
}

// ===== ⚠ 시스템:오류: 탄 5장 중 2장을 골라 융합 =====
const FZ_FLY = ['laser', 'bumper', 'splitter', 'burster', 'cluster', 'pierce', 'homing', 'sniper'], FZ_PATH = ['pierce', 'homing', 'sniper'];
const FZ_DMG = { basic: 17, incendiary: 10, cluster: 5, homing: 12, heavy: 38, pierce: 17, laser: 15, bumper: 20, sniper: 50, gravity: 16, electro: 14, grinder: 3, frost: 18, vampire: 17, water: 26, explosive: 40, mortar: 46, shadow: 24, splitter: 16, burster: 20, cactus: 14, swap: 18 };
const FZ_INFO = {   // [아이콘, 궤도로 쓸 때, 효과로 쓸 때]
  incendiary: ['🔥', '', '불길이 타올라요'], cluster: ['🎆', '여러 발로 흩뿌려요', '파편 5개가 튀어요'], homing: ['🎯', '적을 끈질기게 쫓아가요 · 피해 2배', '어떤 궤도든 적을 쫓아가요 + 폭발'], heavy: ['🪨', '느리고 묵직하게', '큰 폭발 38'],
  pierce: ['⛏️', '땅을 파고들어요', '드릴로 갈아요 · 레이저는 땅을 뚫어요'], laser: ['🔦', '직선으로 반사돼요 · 언제나 궤도를 맡아요', ''], bumper: ['🏀', '튀면서 쪼개져요', '통통 튀는 파편'], sniper: ['🔭', '곧고 빠르게', '궤도가 가볍고 곧아져요 + 저격 피해'],
  gravity: ['🕳️', '', '블랙홀로 끌어당겨요'], electro: ['⚡', '', '감전 · 연쇄 번개'], grinder: ['⚙️', '', '톱니바퀴가 굴러요'], frost: ['❄️', '', '바닥이 얼어요'],
  vampire: ['🧛', '', '피해만큼 회복'], water: ['💧', '', '물 범위 · 불발'], explosive: ['💥', '맵 끝까지 날아가요', '궤도가 빨라져 멀리 + 강한 폭발'], mortar: ['🧨', '', '멀수록 세져요'],
  shadow: ['🌑', '', '어둠이 번져요'], splitter: ['✴️', '3초 뒤 분열', '분열 파편'], burster: ['🎇', '사방으로 파열', '큰 파열 폭발'], cactus: ['🌵', '', '가시가 박혀요'], swap: ['🔁', '', '맞힌 적과 자리 바꿈'],
};
function fzPlanC(pick) {   // 서버 fzPlan 과 같아요: 궤도 1개 + 효과 여러 개
  const rank = k => { const f = FZ_FLY.indexOf(k); return f < 0 ? 99 : f; };
  const r = pick.slice().sort((a, b) => rank(a) - rank(b) || (FZ_DMG[b] || 0) - (FZ_DMG[a] || 0));
  return { car: r[0], pays: r.slice(1), pay: r[1] };
}
// 🧬 조화 융합 설명 (어드벤처 탱크 융합 · 서버 HARM_* 와 같은 규칙)
const HM_NOUN = { laser: '광선', bumper: '바운서', splitter: '분열탄', burster: '파열탄', cluster: '산탄', pierce: '드릴탄', homing: '추적탄', sniper: '저격탄', heavy: '중포탄', explosive: '고폭탄', mortar: '곡사포탄', basic: '포탄', incendiary: '화염탄', frost: '빙결탄', water: '해일탄', shadow: '그림자탄', cactus: '가시탄', vampire: '흡혈탄', gravity: '중력탄', electro: '전격탄', grinder: '톱날탄', swap: '차원탄' };
const HM_ADJ = { incendiary: '불타는', frost: '얼어붙는', water: '물결치는', shadow: '그림자', cactus: '가시 돋친', vampire: '피를 빠는', gravity: '중력', electro: '전격', grinder: '톱날', swap: '차원', heavy: '묵직한', explosive: '폭렬', mortar: '포격', basic: '정밀', sniper: '저격', homing: '추적', pierce: '관통', cluster: '흩뿌리는', bumper: '튕기는', splitter: '갈라지는', burster: '터지는', laser: '광선' };
const HM_CAR = { laser: '직선 광선으로 반사되며 날아가요 · 빗나가도 끝에서 효과', bumper: '튕기며 여러 번 떨어져요', splitter: '공중에서 갈라져요', burster: '공중에서 크게 터져 흩어져요', cluster: '8발로 흩뿌려요', pierce: '땅을 파고들어요', homing: '적을 쫓아가요', sniper: '곧고 빠르게 날아가요', heavy: '묵직한 포물선', explosive: '큰 폭발', mortar: '멀리 쏠수록 강해요', basic: '균형 잡힌 포물선', incendiary: '불길을 남겨요', frost: '바닥을 얼려요', water: '물을 고이게 해요', shadow: '어둠을 깔아요', cactus: '가시를 박아요', vampire: '피해를 흡수해요', gravity: '블랙홀을 만들어요', electro: '전기장을 깔아요', grinder: '톱니를 굴려요', swap: '맞힌 적과 자리를 바꿔요' };
const HM_PAY = { incendiary: '폭발 자리에 불길이 번져요', frost: '폭발 자리가 얼어 적이 못 움직여요', water: '폭발 자리에 물이 고여 적 포탄이 불발', shadow: '폭발 자리에 어둠이 깔려요', cactus: '맞은 적 모두에게 가시가 박혀요', vampire: '이 한 발이 준 피해 일부를 흡수', heavy: '폭발 위력 ×1.45', explosive: '탄이 빨라지고 위력 ×1.35', mortar: '위력 ×1.3', basic: '위력 ×1.25', sniper: '궤도가 곧아지고 위력 ×1.3', homing: '적을 쫓아가요 · 위력 ×1.2', gravity: '착탄 자리 블랙홀이 적을 끌어당겨요', electro: '폭발 자리에 전기장', grinder: '폭발 자리에서 톱니가 굴러요', swap: '맞힌 적과 자리를 바꿔요', pierce: '맞힌 적을 드릴로 갈아요', cluster: '같은 탄 파편 5개가 함께 터져요', bumper: '같은 탄 파편이 튕겨 나가요', splitter: '같은 탄 파편 4개로 갈라져요', burster: '같은 탄 파편 4개로 갈라져요', laser: '터진 자리에서 가까운 적에게 광선이 꽂혀요' };
const HM_RES = [[['incendiary', 'explosive'], '네이팜', '불길 범위 ×1.6'], [['incendiary', 'heavy'], '용암 포탄', '불길 범위 ×1.4 · 위력 ×1.1'], [['frost', 'water'], '절대 영도', '2차례 동안 얼어붙어요'], [['electro', 'water'], '감전 해일', '전기장 피해 ×1.5'],
  [['gravity', 'heavy'], '붕괴', '위력 ×1.2'], [['gravity', 'explosive'], '특이점 폭발', '위력 ×1.2'], [['gravity', 'cluster'], '중력 산탄', '위력 ×1.15'], [['vampire', 'cactus'], '가시 흡혈', '흡수량 +20%'], [['vampire', 'heavy'], '피의 망치', '흡수량 +15%'], [['shadow', 'sniper'], '암살', '위력 ×1.25'],
  [['homing', 'cluster'], '군집 미사일', '위력 ×1.1'], [['incendiary', 'cluster'], '화염 산탄', '불길 범위 ×1.2'], [['frost', 'heavy'], '빙하 해머', '2차례 동안 얼어붙어요'], [['grinder', 'bumper'], '톱날 폭풍', '톱니 피해 ×1.4'], [['laser', 'pierce'], '관통 광선', '위력 ×1.2'], [['electro', 'laser'], '전자기 광선', '전기장 피해 ×1.3']];
function harmInfo(ks) {   // → { name, res: [[이름, 효과]], lines: [...] }
  const pl = fzPlanC(ks), res = HM_RES.filter(([pr]) => pr.every(k => ks.includes(k))).map(x => [x[1], x[2]]);
  const name = pl.pays.map(k => HM_ADJ[k] || TN[k]).join(' ') + ' ' + (HM_NOUN[pl.car] || TN[pl.car]);
  const lines = [HM_CAR[pl.car] || '', ...pl.pays.map(k => HM_PAY[k] || '')].filter(Boolean);
  return { name, res, lines, car: pl.car };
}
const fzName = k => (FZ_INFO[k] ? FZ_INFO[k][0] + ' ' : '') + (TN[k] || k);
const FZ_SYN = {   // 특별히 잘 어울리는 조합에 붙는 이름
  'laser+homing': '유도 레이저 · 빔이 적에게 휘어요', 'laser+pierce': '관통 레이저 · 땅을 뚫고 지나가요', 'cluster+homing': '유도 집속 · 여러 발이 모두 쫓아가요',
  'bumper+homing': '추적 범퍼 · 튀면서 적에게 휘어요', 'splitter+homing': '추적 시한폭탄', 'burster+homing': '추적 기뢰', 'homing+sniper': '정밀 유도 · 가볍고 곧게 추적',
  'heavy+gravity': '붕괴탄 · 큰 폭발 뒤 블랙홀', 'mortar+explosive': '초장거리 포격 · 멀리 갈수록 강해요', 'frost+water': '빙결 홍수', 'incendiary+explosive': '화염 폭풍',
  'vampire+cluster': '흡혈 파편', 'swap+homing': '추적 전이 · 맞힌 적과 자리 바꿈', 'gravity+electro': '전자기 붕괴',
};
const fzEst = (car, pays) => Math.round((FZ_DMG[car] || 15) * (car === 'homing' ? 2 : 1) + pays.reduce((t, k) => t + (FZ_DMG[k] || 10) * .6 * (pays.length > 1 ? .8 : 1) * (k === 'homing' ? 2 : 1), 0));   // 한 발 기준 대략적인 피해
const fzShort = k => (TN[k] || k).replace(/탄$/, '');
function fzLab() {
  const A = $('fzsA'), B = $('fzsB'), Cc = $('fzsC'), R = $('fzres'), over = !!(st.fz && st.fz.over);
  Cc.hidden = !over; $('fzopC').hidden = !over;
  const put = (el, k, role) => { el.classList.toggle('full', !!k); el.querySelector('.si').textContent = k ? (FZ_INFO[k] || ['❔'])[0] : '?'; el.querySelector('b').textContent = k ? TN[k] || k : role; };
  if (fzSel.length < 2) {
    const one = fzSel[0], fly = one && FZ_FLY.includes(one);
    put(A, fly ? one : null, '날아가는 방식'); put(B, one && !fly ? one : null, '터질 때 효과'); put(Cc, null, '효과 하나 더');
    R.classList.remove('on'); R.innerHTML = `<div class="rn">${one ? '하나 더 고르세요' : (over ? '2~3장을 고르면' : '두 장을 고르면') + '<br>결과가 보여요'}</div>`; return;
  }
  const { car, pays } = fzPlanC(fzSel), ci = FZ_INFO[car] || [];
  put(A, car); put(B, pays[0]); put(Cc, pays[1] || null, '효과 하나 더');
  const path = car === 'cluster' ? pays.find(k => FZ_PATH.includes(k)) : null;
  const syn = [...new Set(pays.flatMap(k => [FZ_SYN[car + '+' + k], FZ_SYN[k + '+' + car]]).concat(pays.length > 1 ? [FZ_SYN[pays[0] + '+' + pays[1]], FZ_SYN[pays[1] + '+' + pays[0]]] : []).filter(Boolean))];
  R.classList.add('on');
  R.innerHTML = `<div class="rn">${[car, ...pays].map(k => (FZ_INFO[k] || [''])[0]).join('')} ${fzShort(car)}·${pays.map(k => fzShort(k)).join('·')}탄${pays.length > 1 ? ' <i class="oc">3중 융합</i>' : ''}</div><ul>
    <li class="c">▸ <b>궤도</b> ${path ? fzShort(path) + '탄 여러 발로 흩뿌려요' : ci[1] || TN[car] + ' 궤도로 날아가요'}</li>
    ${pays.map(k => `<li class="p">▸ <b>효과</b> ${(FZ_INFO[k] || [])[2] || '추가 폭발'}</li>`).join('')}
    <li class="d">▸ <b>예상 피해</b> 한 발 약 ${fzEst(car, pays)}${path || car === 'cluster' ? ' (여러 발)' : ''}</li>
    ${syn.map(x => `<li class="x">✨ ${x}</li>`).join('')}</ul>`;
}
let fzSel = [], fzKey = null, fzReopen = false, fzHide = false;
function fzUi() {
  if ($('fzbox').classList.contains('fusing')) return;   // 융합 연출 중에는 그대로
  const box = $('fzbox'), chip = $('fzchip'), f = st.mode === 'glitch' && st.fz && st.fz.offer ? st.fz : null;
  const live = st.mode === 'glitch' && st.phase === 'play' && st.winner === -1 && f && !f.used && !anim && !natFx;
  const mineT = live && me >= 0 && st.turn === me && f.by === me && st.players[me] && st.players[me].hp > 0;
  if (f && f.key + f.offer.join() !== fzKey) { fzKey = f.key + f.offer.join(); fzSel = f.pick ? f.pick.slice() : []; fzReopen = false; fzHide = false; box.dataset.k = ''; }
  const show = mineT && $('aug').hidden && ((!f.pick && !fzHide) || fzReopen);
  if (show && box.hidden) SFX.card && SFX.card(5);
  box.hidden = !show;
  const MAX = f && f.over ? 3 : 2; box.classList.toggle('over', !!(f && f.over));
  if (show) { $('fzbox').querySelector('.fzt').textContent = f.over ? '⚡ 오버클럭 융합' : '⚠ 탄 융합'; $('fzbox').querySelector('.fzt').dataset.t = f.over ? '⚡ 오버클럭 융합' : '⚠ 탄 융합'; $('fzsub').innerHTML = f.over ? '<b class="ocb">이번 차례는 3장까지 합칠 수 있어요!</b>' : `카드 2장을 골라 한 발로 합쳐요 · ⚡ 오버클럭(3장 융합)까지 <b>${f.next}</b>차례`; }
  if (show && box.dataset.k !== fzKey + '|' + fzSel.join(',')) {
    box.dataset.k = fzKey + '|' + fzSel.join(',');
    $('fzc').innerHTML = f.offer.map((k, n) => {
      const o = fzSel.indexOf(k), I = FZ_INFO[k] || ['❔', '', ''], fly = FZ_FLY.includes(k);
      return `<button class="fzcard ${fly ? 'fly' : 'eff'}${o >= 0 ? ' on' : fzSel.length >= MAX ? ' dim' : ''}" data-k="${k}" style="--i:${n}"><span class="nb">${o + 1}</span><span class="rk">${fly ? '🛰 궤도형' : '💥 효과형'}</span><span class="ic"><span>${I[0]}</span></span><span class="an">${TN[k] || k}</span><ul>${I[1] ? `<li>▸ <b>궤도</b> ${I[1]}</li>` : ''}${I[2] ? `<li>▸ <b>효과</b> ${I[2]}</li>` : ''}</ul></button>`;
    }).join('');
    $('fzc').querySelectorAll('.fzcard').forEach(b => b.onclick = () => { const k = b.dataset.k, n = fzSel.indexOf(k); if (n >= 0) fzSel.splice(n, 1); else { if (fzSel.length >= MAX) fzSel.shift(); fzSel.push(k); } SFX.tap && SFX.tap(); fzUi(); });
    $('fzgo').disabled = fzSel.length < 2;
    fzLab();
  }
  const need = mineT && !f.pick && fzHide && !show, pk = live && f.pick;
  chip.hidden = !(pk || need) || show || !$('aug').hidden;
  chip.classList.toggle('need', !!need);
  if (need) { chip.innerHTML = '⚠ 탄 융합 고르기'; chip.disabled = false; }
  else if (pk) { chip.innerHTML = (f.pick.length > 2 ? '⚡ ' : '⚠ ') + f.pick.map(fzName).join(' + '); chip.disabled = !mineT; }
}
$('fzgo').onclick = () => {   // 융합: 슬롯이 하나로 빨려 들며 번쩍 → 창이 닫혀요
  if (fzSel.length < 2 || $('fzbox').classList.contains('fusing')) return;
  sendMsg({ type: 'fuse', pick: fzSel.slice() }); SFX.stamp && SFX.stamp(); SFX.nature && SFX.zap && SFX.zap(st.players[me].x);
  const b = $('fzbox'); b.classList.add('fusing');
  setTimeout(() => { b.classList.remove('fusing'); fzReopen = false; if (st.fz) st.fz.pick = fzSel.slice(); FX.flash = Math.max(FX.flash || 0, .18); ui(); }, 480);
};
addEventListener('keydown', e => {   // 1~5: 카드 선택 · Enter: 융합 · Esc: 맵 보기
  const b = $('fzbox'); if (b.hidden || e.repeat || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
  const n = '12345'.indexOf(e.key); if (n >= 0) { const c = $('fzc').querySelectorAll('.fzcard')[n]; if (c) { c.click(); e.preventDefault(); e.stopPropagation(); } }
  else if (e.key === 'Enter') { $('fzgo').click(); e.preventDefault(); e.stopPropagation(); }
  else if (e.key === 'Escape') { $('fzlater').click(); e.preventDefault(); }
}, true);
$('fzlater').onclick = () => { fzHide = true; fzReopen = false; ui(); };   // 잠깐 맵을 보고 다시 열어요 (위쪽 칩)
$('fzchip').onclick = () => { if (st && st.fz && st.fz.by === me && !st.fz.used) { fzReopen = true; fzHide = false; ui(); } };   // 쏘기 전이면 다시 고를 수 있어요

// 발사: 별도 버튼
$('fire').onclick = () => {
  if (canOrderFire()) {   // 순서 정하기: 조준 확정 (모두 확정하면 한꺼번에 발사돼요)
    sendMsg({ type: 'ofire', angle: my.angle, power: my.power });
    st.ofired[me] = true; ui(); return;
  }
  if (!canAct()) return;
  if (st.mode === 'glitch' && !supUsing() && !(st.fz && st.fz.by === me && st.fz.pick)) { fzReopen = true; fzHide = false; ui(); const b = $('fzbox'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }   // ⚠ 두 장을 골라야 쏠 수 있어요
  if (st.mode !== 'glitch' && st.players[me].tank === 'rail' && !(st.players[me].charge > 0) && !supUsing()) return;   // 충전 전에는 발사 불가 (보급탄을 쓰면 충전 없이도 쏠 수 있어요)
  sendMsg({ type: 'fire', angle: my.angle, power: my.power, sup: supUsing() });
  $('fire').disabled = true;
};

// 레일건 충전: 이번 턴을 쓰고 한 단계 강해져요 (최대 3번, 쏘면 초기화)
function paintElemBtn(sw) {   // 원소 버튼 모양을 지금 고른 원소로 (분열탄이면 분열 · 파열 모드)
  const sp = st && st.players && st.players[me] && st.players[me].tank === 'splitter', b = $('elem'), e = sp ? smodeOf(me) : elemOf(me), E = sp ? SMODE[e] : ELEM[e];
  b.title = sp ? '분열 ↔ 파열 바꾸기 (E)' : '원소 바꾸기 (E)'; b.querySelectorAll('.ed i').forEach((d, n) => { d.hidden = sp && n > 1; });
  b.style.setProperty('--ec', E.c); b.style.setProperty('--ec2', E.c2);
  b.querySelector('.ei').textContent = E.e; b.querySelector('b').textContent = E.n;
  b.querySelectorAll('.ed i').forEach((d, n) => d.classList.toggle('on', n === e));
  if (sw) { b.classList.remove('sw'); void b.offsetWidth; b.classList.add('sw'); }
}
$('elem').onclick = () => {   // 누를 때마다 다음 원소 (화면은 바로 바뀌고, 서버에도 알려요)
  if (!st || me < 0 || !st.players[me] || (st.players[me].tank !== 'element' && st.players[me].tank !== 'splitter')) return;
  const e = st.players[me].tank === 'splitter' ? (smodeOf(me) + 1) % 2 : (elemOf(me) + 1) % 4;
  st.players[me].elem = e; sendMsg({ type: 'elem', e }); SFX.clack(st.players[me].x, true);
  paintElemBtn(true); ui();
};
$('charge').onclick = () => {
  if (!canAct() || st.players[me].tank !== 'rail' || (st.players[me].charge || 0) >= RAIL_MAX) return;
  sendMsg({ type: 'charge' });
  $('charge').disabled = true; $('fire').disabled = true;
};

// ---------- 키보드 ----------
// A/D: 이동 · ←/→: 조준 각도 · W/S: 파워 · 스페이스: 발사 · C: 레일건 충전
const keys = new Set();
function kbStep() {
  kbDir = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  if (spectating()) {   // 관전: 방향키 · WASD 로 자유 시점
    const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0), ky = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    if (kx || ky) { if (spv.mode !== 'free') { spv.mode = 'free'; spv.x = cam.x; spv.y = cam.y; } spv.x = clamp(spv.x + kx * 28, 0, W - VW); spv.y = clamp(spv.y + ky * 28, 0, H - VH); }
    return;
  }
  if (!st || st.type !== 'state' || me < 0 || $('game').hidden) return;
  const da = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);   // 0°=오른쪽, 180°=왼쪽
  if (da) { const [lo, hi] = aimRange(), na = Math.max(lo, Math.min(hi, my.angle + da)); if (na !== my.angle) SFX.aim(); my.angle = na; aims[me] = my.angle; placeAim(); ui(); }
  const dp = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  if (dp) setPower(my.power + dp, true);
}
setInterval(kbStep, 40);
const KB = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyC', 'KeyM', 'KeyE'];
addEventListener('keydown', e => {
  if ($('game').hidden || !KB.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;   // 설정창 등에서 글자를 입력할 때는 게임 조작을 하지 않아요
  e.preventDefault();
  if (e.code === 'Space') { if (!e.repeat) $('fire').onclick(); return; }
  if (e.code === 'KeyM') { if (!e.repeat && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) SFX.setMuted(!SFX.muted); return; }   // 효과음 켜기/끄기
  if (e.code === 'KeyE') { if (!e.repeat && !$('elem').hidden) $('elem').onclick(); return; }
  if (e.code === 'KeyQ') { if (!e.repeat && !$('sup').hidden) $('sup').onclick(); return; }
  if (e.code === 'KeyC') { if (!e.repeat && !$('charge').hidden) $('charge').onclick(); return; }
  keys.add(e.code);
  if (!e.repeat) kbStep();   // 짧게 눌러도 한 칸은 움직이도록
});
addEventListener('keyup', e => { if (KB.includes(e.code)) { keys.delete(e.code); if (!$('game').hidden) e.preventDefault(); } kbDir = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); });
addEventListener('blur', () => { keys.clear(); kbDir = 0; });

// ---------- 렌더링: 네온 아케이드 ----------
// 어두운 밤하늘 + 레트로 네온 태양/능선 + 빛나는 지형, 림라이트 탱크, 색 있는 포탄 꼬리, 폭발 연출.
// 배경·지형은 한 번 그려 캐시하고(지형이 바뀔 때만 다시), 움직이는 것만 매 프레임 그려요.
function mixHex(a, b, t) {
  const pa = parseInt(a.replace('#', ''), 16), pb = parseInt(b.replace('#', ''), 16), m = k => Math.round((pa >> k & 255) * (1 - t) + (pb >> k & 255) * t);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
}
function shade(hex, f) { // f: -1(어둡게) ~ 1(밝게)
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16), t = f < 0 ? 0 : 255, k = Math.abs(f);
  const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function rgba(hex, a) {
  let h = hex.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function hexHue(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return h;
}
function hsl(h, s, l, a = 1) { return `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`; }
function tcol(th) {   // 맵의 네온 색 → 지형·배경 색 세트 (대기실 미리보기도 사용)
  if (th.cosmic) { const h = 268; return { h, h2: 190, top: hsl(266, 62, 52), mid: hsl(258, 58, 28), bot: hsl(248, 60, 9), rim: hsl(270, 100, 86), lite: a => hsl(268, 100, 88, a), glow: a => hsl(272, 100, 66, a), glow2: a => hsl(190, 100, 62, a) }; }   // 🌌 코스믹: 다른 맵처럼 진한 네온 지형 (보라 → 짙은 남색)
  const h = hexHue(th.neon);
  return { h, h2: h + 150, top: hsl(h, 100, 64), mid: hsl(h + 6, 92, 46), bot: hsl(h + 14, 80, 18),
    rim: hsl(h, 100, 84), lite: a => hsl(h, 100, 90, a), glow: a => hsl(h, 100, 60, a), glow2: a => hsl(h + 150, 100, 62, a) };
}
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;

const sceneCv = document.createElement('canvas'); sceneCv.width = W; sceneCv.height = H;
const bgCv = document.createElement('canvas');
let S = 1, SV = 1;   // 렌더 배율: 화면에 실제로 보이는 크기 × devicePixelRatio (선명도)
let sceneKey = null, bgKey = null, edgePath = null, twink = [], TC = null;
const FX = { booms: [], floats: [], muzzle: null, shake: 0, flash: 0, later: [], chunks: [], wrecks: [], rises: [] };
const dying = new Set();   // 방금 파괴돼서 화면에서 이미 사라진 탱크 (폭발 연출 중)
const cam = { x: 0, y: 0, snap: true };
// 순서 정하기 시작 연출: 목표물과 내 탱크가 함께 보이게 축소 → 내 탱크로 부드럽게 확대
const ZM_HOLD = 3700, ZM_EASE = 1300;   // 축소 유지(ms, 로딩 화면 포함) / 확대에 걸리는 시간(ms)
const zm = { on: false, t0: 0, z: 1, e: 1 };
let natZ = 1;   // 🌋 자연재해 중 맵 전체가 보이게 축소하는 배율 (1 = 평소, 작을수록 멀리서 봐요)
const natZoomMin = () => Math.min(1, VW / W, VH / H);   // 월드 전체가 한 화면에 들어오는 배율
let VX0 = 0, VX1 = VW, VY0 = 0, VY1 = VH;   // 이번 프레임에 실제로 보이는 월드 범위 (축소하면 VW×VH보다 넓어요)
const easeIO = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
function zoomMin() {   // 내 탱크와 목표물이 모두 들어오는 배율
  const p = st.players[me], tx = st.target.x, ty = st.terrain[tx];
  const zx = VW / (Math.abs(tx - p.x) + 700), zy = VH / (Math.abs(ty - p.y) + 800);
  return clamp(Math.min(zx, zy, .6), .3, .6);
}
let FS = 1;   // 이번 프레임이 60fps 프레임의 몇 배인지 (주사율이 달라도 같은 속도로 움직이게)
const vis = [], aimVis = [], pv = { a: 45, p: 50 };   // 탱크 화면 표시 위치 (서버 좌표를 부드럽게 따라가요)
const ptAt = (P, v) => { const n = P.length - 1; v = v < 0 ? 0 : v > n ? n : v; const i = v | 0, f = v - i, a = P[i], b = P[i < n ? i + 1 : i]; return f ? [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] : a; };   // 카메라 왼쪽 위 (월드 좌표)

// ----- 배경: 별 + 레트로 네온 태양 + 먼 능선 -----
function buildBg(th, id) {
  const W = 2000, H = 600;   // 배경은 2000×600 기준 좌표로 그리고 K배 확대해요
  bgCv.width = sceneCv.width; bgCv.height = sceneCv.height;
  const c = bgCv.getContext('2d'); c.setTransform(S * K, 0, 0, S * K, 0, 0);
  const rnd = seeded(777 + id * 131), T = tcol(th);
  if (th.cosmic) { buildSpaceBg(c, W, H, rnd); return; }
  if (th.adv && THEME_BG[th.adv]) { try { THEME_BG[th.adv](c, W, H, rnd, T); themeVignette(c, W, H); return; } catch (e) { console.error('themeBg', e); } }   // 🗺️ 어드벤처 테마 배경
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) {
    const x = rnd() * W, y = rnd() * H * .7, r = .5 + rnd() * 1.2, a = .25 + rnd() * .6;
    c.fillStyle = rnd() < .3 ? hsl(T.h, 100, 80, a) : `rgba(255,255,255,${a})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  twink = Array.from({ length: 28 }, () => ({ x: 20 + rnd() * (W - 40), y: 10 + rnd() * 300, r: 1 + rnd() * 1.2, ph: rnd() * 6.28, sp: .8 + rnd() * 1.6 }));
  // 네온 태양: 위는 보색, 아래는 맵 색. 아래쪽엔 레트로 가로 줄무늬
  const sx = 170 + rnd() * (W - 340), sy = 175, R = 105;
  const halo = c.createRadialGradient(sx, sy, R * .6, sx, sy, R * 3.2); halo.addColorStop(0, T.glow2(.28)); halo.addColorStop(1, T.glow2(0));
  c.fillStyle = halo; c.fillRect(0, 0, W, H);
  const sc = document.createElement('canvas'); sc.width = sc.height = Math.ceil(R * 2 * S * K);
  const s2 = sc.getContext('2d'); s2.setTransform(S * K, 0, 0, S * K, 0, 0);
  const sg = s2.createLinearGradient(0, 0, 0, R * 2);
  sg.addColorStop(0, hsl(T.h2, 100, 68)); sg.addColorStop(.55, hsl(T.h2 - 40, 100, 60)); sg.addColorStop(1, hsl(T.h, 100, 56));
  s2.fillStyle = sg; s2.beginPath(); s2.arc(R, R, R, 0, 7); s2.fill();
  s2.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 6; k++) s2.fillRect(0, R + k * R * .17, R * 2, 2 + k * 1.8);
  c.globalAlpha = .88; c.drawImage(sc, sx - R, sy - R, R * 2, R * 2); c.globalAlpha = 1;
  // 먼 능선 2겹 (어두운 실루엣 + 얇은 네온 윤곽)
  const ridge = (base, amp, fill, line) => {
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6], p = new Path2D(), ys = []; p.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) { const y = base - amp * (.55 + .3 * Math.sin(x / 150 + ph[0]) + .25 * Math.sin(x / 61 + ph[1]) + .12 * Math.sin(x / 23 + ph[2])); p.lineTo(x, y); ys.push(y); }
    p.lineTo(W, H); p.closePath(); c.fillStyle = fill; c.fill(p);
    c.lineWidth = 1.5; c.strokeStyle = line; c.beginPath(); ys.forEach((y, i) => i ? c.lineTo(i * 6, y) : c.moveTo(0, y)); c.stroke();
  };
  ridge(470, 160, hsl(T.h + 200, 55, 9), T.glow2(.35));
  ridge(525, 120, hsl(T.h + 200, 60, 6), T.glow(.45));
  const vg = c.createRadialGradient(W / 2, H / 2, H * .4, W / 2, H / 2, W * .72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
}

// 🗺️ 어드벤처 테마 배경 (코스믹처럼 테마마다 고유한 하늘·풍경) — 2000×600 설계 좌표
function themeVignette(c, W, H) { const vg = c.createRadialGradient(W / 2, H / 2, H * .4, W / 2, H / 2, W * .72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); }
function tbSky(c, W, H, stops) { const g = c.createLinearGradient(0, 0, 0, H); stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function tbStars(c, W, H, rnd, n, yMax, col = '255,255,255', amax = .7) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${col},${.15 + rnd() * amax})`; c.beginPath(); c.arc(rnd() * W, rnd() * H * yMax, .4 + rnd() * 1.1, 0, 7); c.fill(); } twink = Array.from({ length: Math.min(24, n / 6 | 0) }, () => ({ x: 20 + rnd() * (W - 40), y: 10 + rnd() * H * yMax * .8, r: .8 + rnd(), ph: rnd() * 6.28, sp: .8 + rnd() * 1.6 })); }
function tbGlow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function tbRidge(c, W, H, rnd, base, amp, fill, line, f = [150, 61, 23], step = 6) { const ph = [rnd() * 6, rnd() * 6, rnd() * 6], p = new Path2D(), ys = []; p.moveTo(0, H); for (let x = 0; x <= W; x += step) { const y = base - amp * (.55 + .3 * Math.sin(x / f[0] + ph[0]) + .25 * Math.sin(x / f[1] + ph[1]) + .12 * Math.sin(x / f[2] + ph[2])); p.lineTo(x, y); ys.push(y); } p.lineTo(W, H); p.closePath(); c.fillStyle = fill; c.fill(p); if (line) { c.lineWidth = 1.4; c.strokeStyle = line; c.beginPath(); ys.forEach((y, i) => (i ? c.lineTo(i * step, y) : c.moveTo(0, y))); c.stroke(); } return ys; }
function tbMoon(c, x, y, r, col = '#eef3ff', halo = 'rgba(220,235,255,.18)') { tbGlow(c, x, y, r * 4, halo); const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
// ── 풍경 엔진: 값 노이즈 + fBm 능선 · 경사에 따른 빛/그림자 · 대기 원근(먼 층일수록 하늘색에 묻힘) · 층 사이 안개 · 눈 덮인 봉우리 · 계단식 지층
function mkNoise(rnd) { const P = Array.from({ length: 1024 }, () => rnd()); return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return P[i & 1023] * (1 - u) + P[(i + 1) & 1023] * u; }; }
function fbm(n, x, oct = 5, ridged = false) { let v = 0, a = .5, f = 1, t = 0; for (let o = 0; o < oct; o++) { let q = n(x * f + o * 37.1); if (ridged) q = 1 - Math.abs(q * 2 - 1); v += q * a; t += a; a *= .5; f *= 2.03; } return v / t; }
function hex2(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function mixC(a, b, t) { const A = hex2(a), B = hex2(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
function mixA(a, b, t, al) { const A = hex2(a), B = hex2(b); return `rgba(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')},${al})`; }
// o: base(바닥 높이) amp(높이) sc(가로 크기) oct ridged sharp(봉우리 뾰족함) terr(계단 지층 칸수) col(몸 색) lit(빛 받는 면) dark(그늘 면) light(빛 방향 -1 왼쪽 / 1 오른쪽) rim(윤곽 빛) snow(눈 높이 0~1) fog(아래 안개 색) bump(추가 봉우리 [[x, 폭, 높이]])
const TB_LIFT = 75;
let TBOFF = null;
function tbOff(c) { const cv0 = c.canvas; if (!TBOFF) TBOFF = document.createElement('canvas'); if (TBOFF.width !== cv0.width || TBOFF.height !== cv0.height) { TBOFF.width = cv0.width; TBOFF.height = cv0.height; } return TBOFF; }
function tbLand(c, W, H, rnd, o) {
  const n = mkNoise(rnd), st = 2, ys = [], sh = o.sharp || 1, light = o.light || 1; o = { ...o, base: o.base - (o.lift ?? TB_LIFT) };   // 앞 지형에 가려지지 않게 풍경을 조금 위로
  for (let x = 0; x <= W + st; x += st) {
    let v = fbm(n, x / o.sc, o.oct || 5, o.ridged); v = Math.pow(v, sh);
    if (o.terr) { const q = v * o.terr, fl = Math.floor(q), fr = q - fl; v = (fl + Math.pow(fr, 6)) / o.terr; }
    let y = o.base - o.amp * v; if (o.bump) o.bump.forEach(([bx, bw, bh]) => { const d = (x - bx) / bw; y -= bh * Math.exp(-d * d * 2) * (o.bumpSharp ? Math.max(0, 1 - Math.abs(d) * .2) : 1); }); ys.push(y);
  }
  const top = Math.min(...ys), grad = c.createLinearGradient(0, top, 0, H); grad.addColorStop(0, o.col); grad.addColorStop(1, o.bot || o.col);
  const path = new Path2D(); path.moveTo(0, H); ys.forEach((y, i) => path.lineTo(i * st, y)); path.lineTo(W, H); path.closePath();
  c.fillStyle = grad; c.fill(path);
  if (o.lit || o.dark || o.snow != null) {   // 빛·그늘·눈: 실루엣을 조금씩 밀어 겹친 '띠'로 그려요 (세로 줄무늬 없이 부드럽게)
    const L = tbOff(c), g = L.getContext('2d'), Ld = o.light || 1, A = o.shadeA || .55, sx = (o.shadeX || 12), sy = (o.shadeY || 7);
    const band = (col, al, dx, dy, steps = 9, clipFn) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L.width, L.height); g.setTransform(c.getTransform()); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (clipFn) { g.save(); clipFn(g); } g.fillStyle = col; g.fill(path); if (clipFn) g.restore(); g.globalCompositeOperation = 'destination-out'; for (let k = 1; k <= steps; k++) { g.globalAlpha = 1 / (steps - k + 1); g.save(); g.translate(dx * k / steps, dy * k / steps); g.fill(path); g.restore(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = al; c.drawImage(L, 0, 0); c.restore(); };
    if (o.dark) band(o.dark, A, Ld * sx * 1.6, sy * .6);
    if (o.lit) band(o.lit, A, -Ld * sx, sy);
    if (o.snow != null) { const snowY = o.base - o.amp * o.snow, sc = gg => { gg.beginPath(); gg.moveTo(0, -50); for (let x = 0; x <= W; x += 20) gg.lineTo(x, snowY + n(x * .02 + 40) * 30 - 10); gg.lineTo(W, -50); gg.closePath(); gg.clip(); }; band('#eef6ff', .95, 0, (o.snowD || 30), 9, sc); band('#7a96c4', .5, Ld * sx * 1.4, 6, 9, sc); }
  }
  if (o.strata) { c.save(); c.clip(path); c.strokeStyle = o.strata; c.lineWidth = 1; for (let y = top + 6; y < H; y += 9 + n(y) * 8) { c.beginPath(); for (let x = 0; x <= W; x += 30) c.lineTo(x, y + (n(x * .01 + y) - .5) * 6); c.stroke(); } c.restore(); }
  if (o.rim) { c.lineWidth = o.rimW || 1.2; c.strokeStyle = o.rim; c.beginPath(); ys.forEach((y, i) => (i ? c.lineTo(i * st, y) : c.moveTo(0, y))); c.stroke(); }
  if (o.fog) { const fy = Math.max(...ys) - (o.fogH || 60); const g = c.createLinearGradient(0, fy - 40, 0, H); g.addColorStop(0, mixA(o.fog, o.fog, 0, 0)); g.addColorStop(1, mixA(o.fog, o.fog, 0, o.fogA || .45)); c.save(); c.clip(path); c.fillStyle = g; c.fillRect(0, fy - 40, W, H); c.restore(); }
  return ys;
}
function tbCloud(c, x, y, w, h, col, al, rnd, n = 14) { for (let k = 0; k < n; k++) { const px = x + (rnd() - .5) * w, py = y + (rnd() - .5) * h * .6, r = h * (.4 + rnd() * .6); const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, mixA(col, col, 0, al)); g.addColorStop(1, mixA(col, col, 0, 0)); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2); } }
// 하늘색 → 지평선색 사이를 층마다 섞어 대기 원근을 만들어요
function tbLayers(c, W, H, rnd, hz, far, near, layers) { layers.forEach((L, i) => { const t = layers.length > 1 ? i / (layers.length - 1) : 1, col = mixC(far, near, t); tbLand(c, W, H, rnd, { col, bot: mixC(far, near, Math.min(1, t + .15)), fog: hz, fogA: .35 * (1 - t) + .12, ...L }); }); }
const THEME_BG = {
  meadow(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#020c0b'], [.5, '#0a2a24'], [.8, '#1a4a3c'], [1, '#2a6a52']]); tbStars(c, W, H, rnd, 170, .55);
    const mx = 300 + rnd() * 1400; tbMoon(c, mx, 115, 40, '#e4fff0', 'rgba(190,255,220,.14)');
    tbCloud(c, mx + 160, 150, 500, 50, '#9fd8bf', .05, rnd, 18);
    const hills = [{ base: 420, amp: 190, sc: 620, oct: 4, lit: '#9af0c0', dark: '#021009', shadeA: .3 }, { base: 470, amp: 160, sc: 460, oct: 4, lit: '#86e4b0', dark: '#010b06', shadeA: .4 }, { base: 530, amp: 120, sc: 360, oct: 5, lit: '#6cd498', dark: '#010805', shadeA: .5 }];
    hills.forEach((L, i) => { const t = i / 2, ys = tbLand(c, W, H, rnd, { ...L, col: mixC('#2a6252', '#04140e', t), bot: mixC('#1d4a3e', '#020a07', t), fog: '#2a6a52', fogA: .3 * (1 - t) + .1, rim: `rgba(160,255,200,${.12 + t * .15})` });
      const tc = mixC('#1a4a3a', '#020a06', Math.min(1, t + .2)); for (let k = 0; k < 40 + i * 20; k++) { const x = rnd() * W, y = ys[Math.min(ys.length - 1, x / 2 | 0)] + 3, r = (5 + rnd() * 7) * (.7 + t * .6); if (rnd() < .5) continue; c.fillStyle = tc; for (let q = 0; q < 3; q++) { c.beginPath(); c.arc(x + (q - 1) * r * .6, y - r * (1 + (q === 1) * .5), r * (q === 1 ? 1 : .75), 0, 7); c.fill(); } } });
  },
  desert(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#140818'], [.4, '#4a1d30'], [.7, '#b2562e'], [1, '#f0a44a']]); tbStars(c, W, H, rnd, 50, .28);
    const sx = 400 + rnd() * 1200, sy = 330; tbGlow(c, sx, sy, 520, 'rgba(255,170,80,.32)');
    const sg = c.createLinearGradient(0, sy - 120, 0, sy + 120); sg.addColorStop(0, '#fff3c0'); sg.addColorStop(.6, '#ffb050'); sg.addColorStop(1, '#ff6a2a'); c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, 120, 0, 7); c.fill();
    for (let k = 0; k < 4; k++) tbCloud(c, rnd() * W, 180 + rnd() * 120, 600, 22, '#ffb27a', .07, rnd, 16);
    const pyr = [[300 + rnd() * 600, 120], [1100 + rnd() * 600, 90]];
    tbLand(c, W, H, rnd, { base: 470, amp: 50, sc: 700, oct: 3, col: '#6a3020', bot: '#55261a', fog: '#d88a48', fogA: .4 });
    pyr.forEach(([px, pw]) => { const pb = 395, ph = pw * .72; c.fillStyle = '#5a2a1c'; c.beginPath(); c.moveTo(px - pw, pb); c.lineTo(px, pb - ph); c.lineTo(px + pw * .2, pb); c.fill(); c.fillStyle = '#9a5532'; c.beginPath(); c.moveTo(px, pb - ph); c.lineTo(px + pw, pb); c.lineTo(px + pw * .2, pb); c.fill(); c.strokeStyle = 'rgba(40,15,8,.25)'; c.lineWidth = 1; for (let k = 1; k < 9; k++) { const yy = pb - ph * k / 9, hw = pw * (1 - k / 9); c.beginPath(); c.moveTo(px - hw, yy); c.lineTo(px + hw, yy); c.stroke(); } });
    tbLand(c, W, H, rnd, { base: 520, amp: 90, sc: 420, oct: 4, ridged: true, sharp: 1.6, col: '#7a3a1e', bot: '#4a1e10', lit: '#ffc070', dark: '#2a0e06', shadeA: .7, shadeK: 3, light: -1, rim: 'rgba(255,210,140,.45)', fog: '#c87038', fogA: .25 });
    tbLand(c, W, H, rnd, { base: 590, amp: 80, sc: 340, oct: 4, ridged: true, sharp: 1.8, col: '#5a2612', bot: '#2e1006', lit: '#ffb060', dark: '#1a0703', shadeA: .8, shadeK: 3, light: -1, rim: 'rgba(255,200,120,.5)' });
  },
  snow(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#030817'], [.55, '#0c1e3e'], [1, '#2a4a78']]); tbStars(c, W, H, rnd, 220, .6);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) { const y0 = 80 + k * 38, ph = rnd() * 6, col = k === 1 ? [140, 200, 255] : [90, 255, 180]; for (let x = 0; x < W; x += 3) { const y = y0 + Math.sin(x / 300 + ph) * 46 + Math.sin(x / 97 + ph) * 14, h = 90 + Math.sin(x / 150 + ph * 2) * 50, a = .05 + .05 * Math.sin(x / 40 + ph * 3) ** 2; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.25, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x, y, 3, h); } }
    c.globalCompositeOperation = 'source-over';
    tbLayers(c, W, H, rnd, '#3a5a88', '#30486e', '#0c1628', [
      { base: 450, amp: 260, sc: 300, oct: 6, ridged: true, sharp: 1.4, lit: '#c8dcff', dark: '#0a1426', shadeA: .35, shadeK: 2.2, snow: .55 },
      { base: 500, amp: 220, sc: 260, oct: 6, ridged: true, sharp: 1.5, lit: '#b8d0ff', dark: '#081020', shadeA: .45, shadeK: 2.2, snow: .5 },
      { base: 560, amp: 120, sc: 400, oct: 5, lit: '#a0bce8', dark: '#060c18', shadeA: .4 }]);
    for (let i = 0; i < 70; i++) { const x = rnd() * W, b = 500 + rnd() * 25, h = 20 + rnd() * 26; c.fillStyle = '#071020'; c.beginPath(); for (let k = 0; k < 3; k++) { const yy = b - h * (k / 3), w = h * .32 * (1 - k / 3.4); c.moveTo(x - w, yy); c.lineTo(x, yy - h * .45); c.lineTo(x + w, yy); } c.fill(); c.fillStyle = 'rgba(220,235,255,.5)'; c.beginPath(); c.moveTo(x - 2, b - h * .62); c.lineTo(x, b - h * .8); c.lineTo(x + 3, b - h * .62); c.fill(); }
  },
  volcano(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#0a0202'], [.55, '#2a0806'], [1, '#5c1708']]); tbStars(c, W, H, rnd, 30, .3, '255,180,140', .35);
    const vx = 500 + rnd() * 1000;
    for (let k = 0; k < 16; k++) tbCloud(c, vx + (rnd() - .5) * 140 + k * 26, 180 - k * 14, 160 + k * 16, 50 + k * 4, k < 4 ? '#ff7a40' : '#4a2a26', k < 4 ? .12 : .22, rnd, 6);
    tbGlow(c, vx, 250, 260, 'rgba(255,90,30,.3)');
    tbLand(c, W, H, rnd, { base: 470, amp: 90, sc: 500, oct: 5, col: '#2a0a06', bot: '#1c0604', fog: '#5c1708', fogA: .45, lit: '#ff6a30', dark: '#0a0201', shadeA: .2 });
    const ys = tbLand(c, W, H, rnd, { base: 540, amp: 40, sc: 300, oct: 6, col: '#1a0604', bot: '#0e0302', bump: [[vx, 230, 300]], lit: '#ff7a3a', dark: '#050100', shadeA: .5, shadeK: 1.2, rim: 'rgba(255,120,50,.35)' });
    const peak = Math.min(...ys), pi = ys.indexOf(peak);
    c.fillStyle = 'rgba(255,170,60,.95)'; c.beginPath(); c.ellipse(pi * 2, peak + 6, 34, 7, 0, 0, 7); c.fill(); tbGlow(c, pi * 2, peak, 90, 'rgba(255,140,40,.5)');
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) { let x = pi * 2 + (k - 2) * 12, y = peak + 6; c.strokeStyle = `rgba(255,${120 + k * 15},40,.8)`; c.lineWidth = 2.6 - k * .3; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 40; j++) { x += (k - 2) * 1.8 + (rnd() - .5) * 4; const yi = Math.max(0, Math.min(ys.length - 1, x / 2 | 0)); y = Math.max(y + 3, ys[yi] + 2); c.lineTo(x, y); if (y > 490) break; } c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    tbLand(c, W, H, rnd, { base: 590, amp: 50, sc: 260, oct: 5, col: '#100302', bot: '#070101', rim: 'rgba(255,100,40,.3)' });
  },
  coast(c, W, H, rnd) {
    const hz = 315; tbSky(c, W, H, [[0, '#020a15'], [.5, '#08283f'], [hz / H, '#1a4a6a'], [1, '#03141f']]); tbStars(c, W, H, rnd, 160, .5);
    const mx = 300 + rnd() * 1400; tbMoon(c, mx, 120, 38, '#e8f6ff', 'rgba(160,220,255,.2)');
    for (let k = 0; k < 6; k++) tbCloud(c, rnd() * W, 150 + rnd() * 120, 500, 30, '#7ab0d0', .06, rnd, 14);
    tbLand(c, W, H, rnd, { lift: 0, base: hz, amp: 60, sc: 260, oct: 5, col: '#0c2e48', bot: '#0c2e48', rim: 'rgba(160,220,255,.2)', bump: [[rnd() * W, 160, 40], [rnd() * W, 120, 30]] });
    const sea = c.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#0e3a58'); sea.addColorStop(1, '#021019'); c.fillStyle = sea; c.fillRect(0, hz, W, H - hz);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 70; k++) { const y = hz + 3 + k * k * .05 + k * 2, w = 30 + k * 4 + rnd() * 40, al = .3 * (1 - k / 70); c.fillStyle = `rgba(210,240,255,${al})`; c.fillRect(mx - w / 2 + (rnd() - .5) * (10 + k), y, w, 1 + k * .02); }
    for (let k = 0; k < 140; k++) { const y = hz + rnd() * (H - hz), w = 10 + rnd() * 50; c.fillStyle = `rgba(120,200,255,${.03 + rnd() * .05})`; c.fillRect(rnd() * W, y, w, 1); }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 2; i++) { const ix = 200 + rnd() * (W - 400), iw = 120 + rnd() * 100; c.fillStyle = '#04141f'; c.beginPath(); c.ellipse(ix, hz + 6, iw, 22, 0, Math.PI, 0); c.fill(); for (let t = 0; t < 3; t++) { const tx = ix + (t - 1) * iw * .4, th = 48 + rnd() * 26, lean = (rnd() - .5) * 18; c.strokeStyle = '#04141f'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(tx, hz); c.quadraticCurveTo(tx + lean * .4, hz - th / 2, tx + lean, hz - th); c.stroke(); for (let l = 0; l < 7; l++) { const a = Math.PI + l * .5, L2 = 18 + rnd() * 12; c.lineWidth = 2.2; c.beginPath(); c.moveTo(tx + lean, hz - th); c.quadraticCurveTo(tx + lean + Math.cos(a) * L2 * .6, hz - th - 8 + Math.sin(a) * 6, tx + lean + Math.cos(a) * L2, hz - th + 8); c.stroke(); } } }
  },
  canyon(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#180914'], [.45, '#55231a'], [.8, '#b85a2c'], [1, '#e08a40']]); tbStars(c, W, H, rnd, 40, .25);
    tbGlow(c, W * (.25 + rnd() * .5), 360, 460, 'rgba(255,150,80,.25)');
    for (let k = 0; k < 5; k++) tbCloud(c, rnd() * W, 160 + rnd() * 120, 600, 22, '#ffa070', .06, rnd, 14);
    tbLayers(c, W, H, rnd, '#c4682e', '#8a3c20', '#2a0d06', [
      { base: 470, amp: 200, sc: 420, oct: 4, terr: 3, lit: '#ffb070', dark: '#3a1408', shadeA: .5, rim: 'rgba(255,190,120,.3)', strata: 'rgba(255,190,130,.06)' },
      { base: 520, amp: 180, sc: 360, oct: 4, terr: 3, lit: '#ffa060', dark: '#2a0e05', shadeA: .6, rim: 'rgba(255,170,100,.35)', strata: 'rgba(255,170,110,.07)' },
      { base: 580, amp: 120, sc: 300, oct: 5, terr: 2, lit: '#e88a50', dark: '#1a0703', shadeA: .65, rim: 'rgba(255,150,90,.35)', strata: 'rgba(255,150,90,.08)' }]);
  },
  crystal(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#030108'], [.5, '#120822'], [1, '#26123f']]);
    for (let k = 0; k < 16; k++) tbGlow(c, rnd() * W, 260 + rnd() * 280, 80 + rnd() * 120, rnd() < .5 ? 'rgba(170,110,255,.1)' : 'rgba(90,220,255,.07)');
    c.save(); c.translate(0, H); c.scale(1, -1); tbLand(c, W, H, rnd, { base: H - 10, amp: 150, sc: 160, oct: 6, ridged: true, sharp: 2.4, col: '#0a0616', bot: '#05030c', lit: '#6a4aa0', dark: '#020105', shadeA: .35, rim: 'rgba(170,130,255,.25)' }); c.restore();   // 동굴 천장의 종유석
    tbLayers(c, W, H, rnd, '#2a1648', '#1e1036', '#07030f', [
      { base: 480, amp: 160, sc: 300, oct: 6, ridged: true, sharp: 1.6, lit: '#a080e0', dark: '#05020c', shadeA: .3, rim: 'rgba(190,150,255,.2)' },
      { base: 560, amp: 110, sc: 260, oct: 6, lit: '#8a70d0', dark: '#030108', shadeA: .4, rim: 'rgba(200,160,255,.3)' }]);
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = 395 + rnd() * 90, col = rnd() < .55 ? [190, 140, 255] : [120, 230, 255], sz = .6 + rnd() * .9; tbGlow(c, x, y - 14 * sz, 50 * sz, `rgba(${col},.16)`); for (let j = 0; j < 4; j++) { const a = (j - 1.5) * .32 + (rnd() - .5) * .2, L = (16 + rnd() * 30) * sz, w = (3 + rnd() * 4) * sz; c.save(); c.translate(x + (j - 1.5) * 5 * sz, y); c.rotate(a); const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, `rgba(${col},.95)`); g.addColorStop(.5, `rgba(${col.map(v => Math.min(255, v + 60))},.9)`); g.addColorStop(1, `rgba(${col.map(v => v * .4 | 0)},.9)`); c.fillStyle = g; c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * .7, -L * .78); c.lineTo(0, -L); c.lineTo(w * .7, -L * .78); c.lineTo(w, 0); c.fill(); c.restore(); } }
  },
  night(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#03020a'], [.55, '#170a2c'], [1, '#3a1446']]); tbStars(c, W, H, rnd, 460, .72, '255,238,250', .8);
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(W / 2, 200); c.rotate(.26);
    for (let k = 0; k < 14; k++) tbGlow(c, (rnd() - .5) * W * 1.6, (rnd() - .5) * 50, 80 + rnd() * 120, k % 3 ? 'rgba(255,180,235,.06)' : 'rgba(170,190,255,.05)');
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(255,232,250,${.08 + rnd() * .4})`; c.fillRect((rnd() - .5) * W * 2, (rnd() + rnd() + rnd() - 1.5) * 50, .9, .9); }
    c.fillStyle = 'rgba(20,6,30,.5)'; for (let k = 0; k < 30; k++) { c.beginPath(); c.ellipse((rnd() - .5) * W * 1.6, (rnd() - .5) * 18, 40 + rnd() * 90, 4 + rnd() * 6, 0, 0, 7); c.fill(); } c.restore();   // 은하수의 암흑 띠
    const mx = 200 + rnd() * 1600, my = 105; tbGlow(c, mx, my, 160, 'rgba(255,200,240,.14)'); c.fillStyle = '#fff2fb'; c.beginPath(); c.arc(mx, my, 32, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(mx + 13, my - 7, 28, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
    tbLayers(c, W, H, rnd, '#4a1a52', '#2a0f36', '#08030e', [
      { base: 460, amp: 200, sc: 320, oct: 5, ridged: true, sharp: 1.3, lit: '#d080d0', dark: '#05010a', shadeA: .35, rim: 'rgba(255,140,220,.3)' },
      { base: 530, amp: 140, sc: 380, oct: 5, terr: 2, lit: '#b070c0', dark: '#030107', shadeA: .45, rim: 'rgba(255,120,210,.35)' }]);
  },
  jungle(c, W, H, rnd) {   // 밀림 유적: 청록 노을 · 안개 낀 정글 능선 · 계단식 신전 · 늘어진 덩굴
    tbSky(c, W, H, [[0, '#02100c'], [.5, '#0c3428'], [.8, '#1e5a40'], [1, '#3a7a4a']]); tbStars(c, W, H, rnd, 70, .4);
    tbGlow(c, W * (.3 + rnd() * .4), 300, 420, 'rgba(160,255,190,.12)');
    for (let k = 0; k < 6; k++) tbCloud(c, rnd() * W, 200 + rnd() * 120, 600, 40, '#8fd0b0', .06, rnd, 14);
    tbLand(c, W, H, rnd, { base: 430, amp: 160, sc: 300, oct: 6, col: '#164a38', bot: '#103a2c', fog: '#3a7a4a', fogA: .45, lit: '#7ae0a8', dark: '#04140c', shadeA: .25, rim: 'rgba(140,255,200,.15)' });
    const tx = 400 + rnd() * 1200, tb = 330;   // 계단식 신전
    for (let k = 0; k < 6; k++) { const w = 250 - k * 36, h = 28; c.fillStyle = mixC('#2a5a48', '#143428', k / 6); c.fillRect(tx - w / 2, tb - (k + 1) * h, w, h); c.fillStyle = 'rgba(160,255,200,.12)'; c.fillRect(tx - w / 2, tb - (k + 1) * h, w, 2); }
    c.fillStyle = '#0e2a20'; c.fillRect(tx - 22, tb - 6 * 28 - 36, 44, 36); c.fillStyle = 'rgba(120,255,190,.8)'; c.fillRect(tx - 7, tb - 6 * 28 - 26, 14, 18); tbGlow(c, tx, tb - 6 * 28 - 18, 70, 'rgba(120,255,190,.3)');
    for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(120,255,190,.5)'; c.fillRect(tx - 90 + k * 44, tb - 40, 7, 7); }
    tbLand(c, W, H, rnd, { base: 500, amp: 150, sc: 220, oct: 6, col: '#0c2a1e', bot: '#06180f', fog: '#2a6a40', fogA: .25, lit: '#60c890', dark: '#020a06', shadeA: .4, rim: 'rgba(120,255,180,.22)' });
    for (let i = 0; i < 40; i++) { const x = rnd() * W, L = 20 + rnd() * 90; c.strokeStyle = 'rgba(8,30,18,.9)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + (rnd() - .5) * 20, L / 2, x + (rnd() - .5) * 12, L); c.stroke(); c.fillStyle = '#0a2416'; for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(x + (rnd() - .5) * 8, L * (j + 1) / 5, 3, 1.6, rnd(), 0, 7); c.fill(); } }
  },
  swamp(c, W, H, rnd) {   // 독안개 늪: 병든 초록빛 하늘 · 초록 달 · 앙상한 고목 · 고인 늪물 · 낮게 깔린 독안개
    const hz = 300; tbSky(c, W, H, [[0, '#06070a'], [.5, '#1a200e'], [hz / H, '#3a4418'], [1, '#0a0c04']]); tbStars(c, W, H, rnd, 60, .4, '220,255,180', .4);
    const mx = 300 + rnd() * 1400; tbMoon(c, mx, 120, 44, '#d8ff9a', 'rgba(200,255,120,.16)');
    tbLand(c, W, H, rnd, { lift: 0, base: hz, amp: 70, sc: 300, oct: 5, col: '#1a2410', bot: '#141c0c', rim: 'rgba(190,255,120,.15)' });
    const water = c.createLinearGradient(0, hz, 0, H); water.addColorStop(0, '#2a3412'); water.addColorStop(1, '#070904'); c.fillStyle = water; c.fillRect(0, hz, W, H - hz);
    c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 40; k++) { const y = hz + 4 + k * 5, w = 30 + k * 5; c.fillStyle = `rgba(210,255,150,${.18 - k * .004})`; c.fillRect(mx - w / 2 + (rnd() - .5) * 16, y, w, 1.2); } c.globalCompositeOperation = 'source-over';
    const tree = (x, b, h, w) => { c.strokeStyle = '#0a0d05'; c.lineCap = 'round'; const br = (x0, y0, a, L, wd, d) => { if (d > 5 || L < 4) return; const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; c.lineWidth = wd; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); br(x1, y1, a - .4 - rnd() * .4, L * (.6 + rnd() * .2), wd * .65, d + 1); br(x1, y1, a + .3 + rnd() * .4, L * (.55 + rnd() * .2), wd * .6, d + 1); }; br(x, b, -Math.PI / 2 + (rnd() - .5) * .2, h, w, 0); c.fillStyle = 'rgba(10,13,5,.5)'; c.fillRect(x - w * 2, b, w * 4, 2); };
    for (let i = 0; i < 9; i++) tree(rnd() * W, hz + 6 + rnd() * 20, 50 + rnd() * 50, 5 + rnd() * 3);
    for (let k = 0; k < 10; k++) tbCloud(c, rnd() * W, hz + 10 + rnd() * 40, 500, 30, '#a6ff3d', .05, rnd, 12);
  },
  neon(c, W, H, rnd) {   // 네온 도시: 보랏빛 밤하늘 · 겹겹의 빌딩 숲 · 색색 네온 간판과 창문 · 안테나 불빛
    tbSky(c, W, H, [[0, '#06010e'], [.5, '#1e0634'], [1, '#4a0c54']]); tbStars(c, W, H, rnd, 60, .35);
    tbGlow(c, W / 2, 520, 900, 'rgba(255,60,200,.15)');
    const NC = ['#ff3dd8', '#3df2ff', '#ffd23d', '#7d5aff', '#ff5a5a'];
    const city = (b, hMin, hMax, col, lit, sign) => { for (let x = -20; x < W;) { const w = 34 + rnd() * 90, h = hMin + rnd() * (hMax - hMin); c.fillStyle = col; c.fillRect(x, b - h, w, h + 300); if (rnd() < .3) { c.fillRect(x + w * .3, b - h - 20 - rnd() * 30, w * .4, 30); } for (let yy = b - h + 8; yy < b; yy += 7) for (let xx = x + 4; xx < x + w - 4; xx += 6) if (rnd() < lit) { c.fillStyle = rnd() < .5 ? 'rgba(255,220,160,.5)' : `${NC[rnd() * NC.length | 0]}66`; c.fillRect(xx, yy, 3, 2); }
      if (rnd() < sign) { const sc2 = NC[rnd() * NC.length | 0], sw = Math.min(w - 6, 20 + rnd() * 30), sh2 = 8 + rnd() * 14, sx2 = x + 3 + rnd() * (w - sw - 6), sy2 = b - h + 10 + rnd() * Math.max(10, h * .5); c.globalCompositeOperation = 'lighter'; tbGlow(c, sx2 + sw / 2, sy2 + sh2 / 2, sw, sc2 + '55'); c.globalCompositeOperation = 'source-over'; c.strokeStyle = sc2; c.lineWidth = 1.6; c.strokeRect(sx2, sy2, sw, sh2); c.fillStyle = sc2 + 'aa'; c.fillRect(sx2 + 3, sy2 + sh2 / 2 - 1, sw - 6, 2); }
      if (rnd() < .3) { c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + w / 2, b - h); c.lineTo(x + w / 2, b - h - 26); c.stroke(); c.fillStyle = '#ff3a5a'; c.beginPath(); c.arc(x + w / 2, b - h - 27, 1.8, 0, 7); c.fill(); }
      x += w + rnd() * 10; } };
    city(360, 120, 260, '#1a0a2e', .25, .2); city(420, 90, 220, '#12061f', .3, .35); city(480, 60, 170, '#0a0314', .35, .5);
  },
  deep(c, W, H, rnd) {   // 깊은 바다: 위에서 내려오는 빛줄기 · 떠도는 물고기 떼 · 흔들리는 해초 · 산호초 능선 · 멀리 고래 그림자
    tbSky(c, W, H, [[0, '#0a3a6a'], [.35, '#06204a'], [1, '#010818']]);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 7; k++) { const x = rnd() * W, w = 30 + rnd() * 90; c.save(); c.translate(x, -10); c.rotate((rnd() - .5) * .3); const g = c.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, 'rgba(150,220,255,.16)'); g.addColorStop(1, 'rgba(150,220,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-w / 3, 0); c.lineTo(w / 3, 0); c.lineTo(w, 480); c.lineTo(-w, 480); c.fill(); c.restore(); }
    for (let k = 0; k < 160; k++) { c.fillStyle = `rgba(180,230,255,${.05 + rnd() * .2})`; c.beginPath(); c.arc(rnd() * W, rnd() * H * .8, .6 + rnd() * 1.4, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    const wx = 200 + rnd() * 1600, wy = 170; c.fillStyle = 'rgba(4,20,46,.6)'; c.beginPath(); c.ellipse(wx, wy, 120, 26, -.05, 0, 7); c.fill(); c.beginPath(); c.moveTo(wx + 110, wy - 4); c.lineTo(wx + 170, wy - 30); c.lineTo(wx + 160, wy + 2); c.lineTo(wx + 175, wy + 24); c.closePath(); c.fill();   // 고래
    for (let s2 = 0; s2 < 3; s2++) { const fx = rnd() * W, fy = 120 + rnd() * 200; for (let k = 0; k < 18; k++) { const x = fx + (rnd() - .5) * 120, y = fy + (rnd() - .5) * 40; c.fillStyle = 'rgba(140,210,255,.35)'; c.beginPath(); c.ellipse(x, y, 4, 1.6, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x - 7, y - 2); c.lineTo(x - 7, y + 2); c.fill(); } }
    const ys = tbLand(c, W, H, rnd, { base: 470, amp: 160, sc: 260, oct: 6, col: '#0a2a4a', bot: '#061a30', fog: '#06204a', fogA: .4, lit: '#4aa0e0', dark: '#020a18', shadeA: .3, rim: 'rgba(120,200,255,.2)' });
    for (let i = 0; i < 30; i++) { const x = rnd() * W, b = ys[Math.min(ys.length - 1, x / 2 | 0)] + 4, L = 40 + rnd() * 110, ph = rnd() * 6; c.strokeStyle = rnd() < .5 ? 'rgba(20,90,60,.85)' : 'rgba(30,110,80,.75)'; c.lineWidth = 2 + rnd() * 2; c.beginPath(); c.moveTo(x, b); for (let y = 0; y < L; y += 6) c.lineTo(x + Math.sin(y / 18 + ph) * 6, b - y); c.stroke(); }
    const ys2 = tbLand(c, W, H, rnd, { base: 540, amp: 90, sc: 200, oct: 6, col: '#061a30', bot: '#020a14', lit: '#3a80c0', dark: '#01050c', shadeA: .4, rim: 'rgba(100,180,255,.25)' });
    for (let i = 0; i < 26; i++) { const x = rnd() * W, b = ys2[Math.min(ys2.length - 1, x / 2 | 0)] + 3, col = ['#ff6a8a', '#ffb04a', '#c080ff', '#5affd0'][rnd() * 4 | 0]; c.fillStyle = col + '99'; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(x + (j - 2) * 3, b - 4 - Math.abs(j - 2) * -2 - rnd() * 8, 2.4, 0, 7); c.fill(); } }
  },
  steel(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#04060b'], [.6, '#151b27'], [1, '#30384a']]);
    for (let k = 0; k < 10; k++) tbCloud(c, rnd() * W, 120 + rnd() * 200, 600, 40, '#5a6478', .08, rnd, 14);
    c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { const x = rnd() * W; c.save(); c.translate(x, 430); c.rotate(-.5 + rnd()); const g = c.createLinearGradient(0, 0, 0, -620); g.addColorStop(0, 'rgba(200,220,255,.12)'); g.addColorStop(1, 'rgba(200,220,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-80, -620); c.lineTo(80, -620); c.lineTo(6, 0); c.fill(); c.restore(); } c.globalCompositeOperation = 'source-over';
    const city = (b, hMin, hMax, col, win, haze) => { for (let x = -20; x < W;) { const w = 40 + rnd() * 110, h = hMin + rnd() * (hMax - hMin); const g = c.createLinearGradient(0, b - h, 0, b); g.addColorStop(0, col); g.addColorStop(1, haze); c.fillStyle = g; c.fillRect(x, b - h, w, h + 200); c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(x, b - h, 2, h); if (rnd() < .45) { const cx = x + w * (.2 + rnd() * .5), ch = 40 + rnd() * 90, cw = 8 + rnd() * 8; c.fillStyle = col; c.fillRect(cx, b - h - ch, cw, ch); for (let s2 = 0; s2 < 6; s2++) tbGlow(c, cx + cw / 2 + s2 * 12, b - h - ch - 16 - s2 * 26, 20 + s2 * 8, 'rgba(110,115,130,.18)'); } if (rnd() < .35) { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w * .5, b - h); c.lineTo(x + w * .5, b - h - 30); c.stroke(); c.fillStyle = 'rgba(255,50,50,.95)'; c.beginPath(); c.arc(x + w * .5, b - h - 31, 2.2, 0, 7); c.fill(); tbGlow(c, x + w * .5, b - h - 31, 16, 'rgba(255,40,40,.4)'); } for (let k = 0; k < win; k++) { c.fillStyle = rnd() < .2 ? 'rgba(255,200,120,.55)' : 'rgba(150,180,230,.12)'; c.fillRect(x + 4 + rnd() * (w - 10), b - h + 8 + rnd() * (h - 16), 3, 2); } x += w + rnd() * 18; } };
    city(400, 80, 220, '#1a2030', 8, '#2a3244'); city(460, 60, 170, '#0e121c', 12, '#141a26');
    tbLand(c, W, H, rnd, { base: 580, amp: 30, sc: 400, oct: 4, col: '#080b12', bot: '#05070b', rim: 'rgba(200,215,255,.25)' });
  },
  lava(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#0b0201'], [.5, '#3a0803'], [1, '#801d06']]); tbGlow(c, W / 2, 600, 760, 'rgba(255,90,20,.28)');
    for (let k = 0; k < 8; k++) tbCloud(c, rnd() * W, 100 + rnd() * 150, 500, 40, '#5a1a10', .2, rnd, 12);
    tbLand(c, W, H, rnd, { base: 500, amp: 260, sc: 140, oct: 4, ridged: true, sharp: 3.2, col: '#2a0704', bot: '#1a0402', lit: '#ff6a2a', dark: '#060100', shadeA: .35, shadeK: 1.5, fog: '#801d06', fogA: .4 });
    const ys = tbLand(c, W, H, rnd, { base: 550, amp: 300, sc: 110, oct: 4, ridged: true, sharp: 3.6, col: '#170403', bot: '#0c0201', lit: '#ff7a3a', dark: '#030000', shadeA: .5, shadeK: 1.5, rim: 'rgba(255,110,40,.35)' });
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 9; k++) { let i = rnd() * ys.length | 0; for (let s2 = 0; s2 < 40 && i > 0 && i < ys.length - 1; s2++) { if (ys[i - 1] < ys[i]) i--; else if (ys[i + 1] < ys[i]) i++; else break; } const fx = i * 2, top = ys[i] + 18, bot = Math.min(490, top + 70 + rnd() * 80); if (top > 450) continue; for (let yy = top; yy < bot; yy += 22) tbGlow(c, fx + Math.sin(yy / 30) * 4, yy, 24, 'rgba(255,110,30,.12)'); const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(255,230,140,.95)'); g.addColorStop(1, 'rgba(255,80,20,0)'); c.strokeStyle = g; c.lineCap = 'round'; c.lineWidth = 2 + rnd() * 2; c.beginPath(); c.moveTo(fx, top); for (let yy = top; yy <= bot; yy += 8) c.lineTo(fx + Math.sin(yy / 26 + k) * 4, yy); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    tbLand(c, W, H, rnd, { base: 590, amp: 40, sc: 260, oct: 5, col: '#0c0201', bot: '#050000', rim: 'rgba(255,120,40,.45)', rimW: 1.6 });
  },
  abyss(c, W, H, rnd) {
    tbSky(c, W, H, [[0, '#010005'], [.6, '#0b041e'], [1, '#1a0a36']]); tbStars(c, W, H, rnd, 140, .7, '210,190,255', .5);
    const vx = 600 + rnd() * 800, vy = 190; c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 900; k++) { const a = rnd() * 6.28 * 3, r = 20 + Math.pow(rnd(), .7) * 300, sp = a + r / 60; c.fillStyle = `rgba(${170 + rnd() * 60 | 0},${120 + rnd() * 60 | 0},255,${.05 + (1 - r / 320) * .25})`; c.fillRect(vx + Math.cos(sp) * r, vy + Math.sin(sp) * r * .5, 1.4, 1.4); }
    for (let k = 0; k < 6; k++) { c.save(); c.translate(vx, vy); c.rotate(k * 1.05); c.strokeStyle = `rgba(${180 + k * 8},${120 + k * 10},255,${.14 - k * .015})`; c.lineWidth = 14 - k * 2; c.beginPath(); for (let a = 0; a < 10; a += .08) { const r = 16 + a * 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .5); } c.stroke(); c.restore(); }
    tbGlow(c, vx, vy, 180, 'rgba(160,100,255,.25)'); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); c.ellipse(vx, vy, 24, 12, 0, 0, 7); c.fill();
    for (let i = 0; i < 7; i++) { const x = rnd() * W, y = 140 + rnd() * 260, w = 24 + rnd() * 60, n = mkNoise(rnd); c.fillStyle = '#100626'; c.beginPath(); c.moveTo(x - w, y); for (let k = 0; k <= 20; k++) { const t = k / 20, xx = x - w + 2 * w * t, d = Math.sin(t * Math.PI) * w * (.8 + n(k * .7) * .6); c.lineTo(xx, y + d); } c.lineTo(x + w, y); c.closePath(); c.fill(); c.fillStyle = '#2a1650'; c.fillRect(x - w, y - 3, w * 2, 4); c.strokeStyle = 'rgba(200,160,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - w, y - 3); c.lineTo(x + w, y - 3); c.stroke(); }
    tbLayers(c, W, H, rnd, '#2a1250', '#1a0a34', '#06020e', [
      { base: 500, amp: 120, sc: 300, oct: 6, ridged: true, sharp: 1.8, lit: '#9a70e0', dark: '#03010a', shadeA: .3, rim: 'rgba(185,140,255,.25)' },
      { base: 570, amp: 70, sc: 260, oct: 6, lit: '#8060c0', dark: '#020106', shadeA: .35, rim: 'rgba(185,140,255,.3)' }]);
  },
  storm(c, W, H, rnd) {
    const hz = 345; tbSky(c, W, H, [[0, '#02060a'], [.55, '#0a2230'], [hz / H, '#16404e'], [1, '#03141c']]);
    for (let k = 0; k < 40; k++) tbCloud(c, rnd() * W, 30 + rnd() * 220, 360, 50 + rnd() * 40, k % 3 ? '#1a3442' : '#2a4e5e', .25, rnd, 6);
    const lx = 200 + rnd() * (W - 400); c.globalCompositeOperation = 'lighter'; tbGlow(c, lx, 150, 260, 'rgba(125,243,255,.12)'); c.strokeStyle = 'rgba(200,250,255,.8)'; c.shadowColor = '#7df3ff'; c.shadowBlur = 16;
    const bolt = (x, y, n, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < n; j++) { x += (rnd() - .5) * 46; y += 24 + rnd() * 10; c.lineTo(x, y); if (w > 1.2 && rnd() < .25) { const sx = x, sy = y; c.stroke(); bolt(sx, sy, 3 + rnd() * 3 | 0, w * .5); c.beginPath(); c.moveTo(sx, sy); } } c.stroke(); };
    bolt(lx, 140, 11, 2.6); c.shadowBlur = 0; c.globalCompositeOperation = 'source-over';
    const sea = c.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, '#0e3646'); sea.addColorStop(1, '#020c12'); c.fillStyle = sea; c.fillRect(0, hz, W, H - hz);
    for (let r = 0; r < 6; r++) { const y0 = hz + r * 26, n = mkNoise(rnd); c.fillStyle = mixC('#123e4e', '#03141c', r / 6); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) { const v = fbm(n, x / (60 + r * 30), 3, true); c.lineTo(x, y0 - Math.pow(v, 2.2) * (10 + r * 6)); } c.lineTo(W, H); c.fill(); c.strokeStyle = `rgba(180,240,255,${.12 - r * .015})`; c.lineWidth = 1; c.stroke(); }
    const tx = 150 + rnd() * (W - 300); c.fillStyle = '#03101a'; c.beginPath(); c.moveTo(tx - 14, hz + 14); c.lineTo(tx - 8, hz - 96); c.lineTo(tx + 8, hz - 96); c.lineTo(tx + 14, hz + 14); c.fill(); c.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 4; k++) c.fillRect(tx - 10 + k * .8, hz - 70 + k * 22, 20 - k * 1.6, 6);
    c.globalCompositeOperation = 'lighter'; c.save(); c.translate(tx, hz - 102); c.rotate(-.3); const bg = c.createLinearGradient(0, 0, -500, 0); bg.addColorStop(0, 'rgba(255,240,180,.35)'); bg.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = bg; c.beginPath(); c.moveTo(0, 0); c.lineTo(-500, -50); c.lineTo(-500, 50); c.fill(); c.restore(); tbGlow(c, tx, hz - 102, 50, 'rgba(255,240,180,.5)'); c.globalCompositeOperation = 'source-over';
  },
};
function buildSpaceBg(c, W, H, rnd) {   // 🌌 코스믹 배경: 깊은 우주 · 은하수 띠 · 성운 · 고리 행성 · 작은 달 · 촘촘한 별
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#020109'); sky.addColorStop(.6, '#07061c'); sky.addColorStop(1, '#100b2a'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const neb = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 7; k++) neb(rnd() * W, 40 + rnd() * 330, 160 + rnd() * 260, [`rgba(150,60,220,.13)`, `rgba(40,110,230,.12)`, `rgba(230,70,150,.09)`, `rgba(60,200,220,.07)`][k % 4]);   // 성운
  c.save(); c.translate(W / 2, 210); c.rotate(-.32);   // 은하수: 비스듬한 빛의 띠
  const band = c.createLinearGradient(0, -110, 0, 110); band.addColorStop(0, 'rgba(180,170,255,0)'); band.addColorStop(.5, 'rgba(200,190,255,.14)'); band.addColorStop(1, 'rgba(180,170,255,0)'); c.fillStyle = band; c.fillRect(-W, -110, W * 2, 220);
  for (let i = 0; i < 900; i++) { const x = (rnd() - .5) * W * 2, y = (rnd() + rnd() + rnd() - 1.5) * 70, a = .15 + rnd() * .5; c.fillStyle = `rgba(230,225,255,${a})`; c.fillRect(x, y, rnd() < .9 ? .8 : 1.6, rnd() < .9 ? .8 : 1.6); }
  for (let k = 0; k < 10; k++) neb((rnd() - .5) * W * 1.6, (rnd() - .5) * 60, 60 + rnd() * 90, 'rgba(210,190,255,.06)');
  c.restore();
  for (let i = 0; i < 520; i++) { const x = rnd() * W, y = rnd() * H * .78, r = .4 + rnd() * 1.3, a = .3 + rnd() * .7, t = rnd(); c.fillStyle = t < .15 ? `rgba(160,200,255,${a})` : t < .25 ? `rgba(255,220,180,${a})` : `rgba(255,255,255,${a})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }   // 별
  c.globalCompositeOperation = 'source-over';
  twink = Array.from({ length: 40 }, () => ({ x: 20 + rnd() * (W - 40), y: 10 + rnd() * 330, r: 1 + rnd() * 1.4, ph: rnd() * 6.28, sp: .8 + rnd() * 1.6 }));
  // 고리 행성
  const px = 220 + rnd() * (W - 440), py = 150 + rnd() * 40, R = 78;
  c.save(); c.translate(px, py); c.rotate(-.35);
  c.strokeStyle = 'rgba(230,200,255,.35)'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, R * 2, R * .45, 0, Math.PI, Math.PI * 2); c.stroke();   // 고리 뒤쪽
  const pg = c.createLinearGradient(-R, -R, R, R); pg.addColorStop(0, '#f2b8ff'); pg.addColorStop(.5, '#a26bd8'); pg.addColorStop(1, '#2a1250'); c.fillStyle = pg; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
  c.save(); c.clip(); for (let k = -3; k <= 3; k++) { c.fillStyle = `rgba(255,255,255,${.05 + (k % 2 ? .04 : 0)})`; c.fillRect(-R, k * R * .26 - 4, R * 2, 8 + (k % 3) * 3); }   // 줄무늬
  const sh = c.createRadialGradient(-R * .4, -R * .4, R * .2, 0, 0, R * 1.1); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(5,0,20,.65)'); c.fillStyle = sh; c.fillRect(-R, -R, R * 2, R * 2); c.restore();
  c.strokeStyle = 'rgba(240,215,255,.55)'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, R * 2, R * .45, 0, 0, Math.PI); c.stroke();   // 고리 앞쪽
  c.strokeStyle = 'rgba(200,160,255,.3)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, R * 2.25, R * .52, 0, 0, Math.PI); c.stroke();
  c.restore();
  const mx = (px + W * .5 + rnd() * W * .3) % (W - 120) + 60, my = 70 + rnd() * 60, mr = 22;   // 작은 달
  const mg = c.createRadialGradient(mx - 6, my - 6, 2, mx, my, mr); mg.addColorStop(0, '#e9ecff'); mg.addColorStop(1, '#5b5f86'); c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
  c.fillStyle = 'rgba(60,60,100,.35)'; [[-6, 4, 5], [7, -3, 4], [2, 9, 3]].forEach(([a, b, r]) => { c.beginPath(); c.arc(mx + a, my + b, r, 0, 7); c.fill(); });
  // 먼 크레이터 능선 (회색 실루엣)
  const ridge = (base, amp, fill, line) => { const ph = [rnd() * 6, rnd() * 6], p = new Path2D(), ys = []; p.moveTo(0, H); for (let x = 0; x <= W; x += 6) { const y = base - amp * (.5 + .3 * Math.sin(x / 170 + ph[0]) + .2 * Math.sin(x / 47 + ph[1])); p.lineTo(x, y); ys.push(y); } p.lineTo(W, H); p.closePath(); c.fillStyle = fill; c.fill(p); c.lineWidth = 1.2; c.strokeStyle = line; c.beginPath(); ys.forEach((y, i) => i ? c.lineTo(i * 6, y) : c.moveTo(0, y)); c.stroke(); };
  ridge(480, 120, '#141026', 'rgba(170,140,255,.28)'); ridge(530, 90, '#0d0a1c', 'rgba(140,120,230,.35)');
  const vg = c.createRadialGradient(W / 2, H / 2, H * .4, W / 2, H / 2, W * .72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
}
// ----- 지형: 빛나는 본체 + 안쪽 등고선 + 네온 튜브 같은 윗선 -----
// x0~x1(설계 좌표)만 지정하면 그 구간만 다시 그려요. (포탄이 땅을 파낼 때마다 전체를 다시 그리면 뚝 끊겨요)
let sceneT = null, sceneMap = -1, edgeChunks = [];
function buildScene(th, T, id, x0, x1) {
  const W = 2000, H = 600;   // 지형 장식은 2000×600 기준 좌표(edgePath도 이 좌표)로 그리고 K배 확대해요
  const c = sceneCv.getContext('2d'); TC = tcol(th);
  if (bgKey !== id + '@' + S) { buildBg(th, id); bgKey = id + '@' + S; }
  const part = x0 !== undefined;
  const PAD = 45, MG = 32;                                  // PAD: 다시 그릴 여유, MG: 경계에서 빛이 끊기지 않게 경로를 더 길게 잡는 길이
  const px0 = part ? Math.max(0, Math.floor(x0 - PAD)) : 0, px1 = part ? Math.min(W, Math.ceil(x1 + PAD)) : W;
  const q0 = Math.max(0, px0 - MG), q1 = Math.min(W - 1, px1 + MG);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.save();
  if (part) {
    const sx = Math.floor(px0 * K * S), ex = Math.ceil(px1 * K * S);
    c.beginPath(); c.rect(sx, 0, ex - sx, sceneCv.height); c.clip();
    c.drawImage(bgCv, sx, 0, ex - sx, sceneCv.height, sx, 0, ex - sx, sceneCv.height);
  } else c.drawImage(bgCv, 0, 0);
  c.setTransform(S * K, 0, 0, S * K, 0, 0);
  const rnd = seeded(99 + id * 31);
  const Y = new Float32Array(W);   // 부드러운 윗선 (충돌 판정은 원본 T 그대로)
  for (let x = q0; x <= q1; x++) { let s = 0, n = 0; const cx = Math.round(x * K); for (let k = -5; k <= 5; k++) { const i = cx + k; if (i >= 0 && i < T.length) { s += T[i]; n++; } } Y[x] = s / n / K; }
  const fillP = new Path2D(); fillP.moveTo(q0, H + 4); fillP.lineTo(q0, Y[q0]);
  const edge = new Path2D(); edge.moveTo(q0, Y[q0]);
  for (let x = q0 + 1; x <= q1; x++) { fillP.lineTo(x, Y[x]); edge.lineTo(x, Y[x]); }
  fillP.lineTo(q1, H + 4); fillP.closePath();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.globalCompositeOperation = 'lighter';   // 바깥으로 번지는 빛
  [[46, .02], [32, .03], [20, .05], [11, .09], [6, .14]].forEach(([w, a]) => { c.lineWidth = w; c.strokeStyle = TC.glow(a); c.stroke(edge); });
  c.globalCompositeOperation = 'source-over';
  const gf = c.createLinearGradient(0, 110, 0, H);
  gf.addColorStop(0, TC.top); gf.addColorStop(.45, TC.mid); gf.addColorStop(1, TC.bot);
  c.fillStyle = gf; c.fill(fillP);
  c.save(); c.clip(fillP);
  c.globalCompositeOperation = 'lighter';
  [[26, .06], [12, .09]].forEach(([w, a]) => { c.lineWidth = w; c.strokeStyle = TC.lite(a); c.stroke(edge); });
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 520; i++) {   // 반짝 점 (난수 호출 순서는 항상 같게 유지해야 부분 재생성해도 모양이 같아요)
    const x = Math.floor(rnd() * W), r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
    if (x < q0 || x > q1) continue;
    const y = Y[x] + 4 + r1 * (H - Y[x]);
    c.fillStyle = r2 < .5 ? 'rgba(255,255,255,.16)' : TC.lite(.2); c.fillRect(x, y, 1 + r3 * 2, 1.4);
  }
  if (th.cosmic) {   // 🌌 땅속에 박힌 작은 크레이터 자국 · 별가루 (은은하게, 부분 재생성해도 모양이 같게 따로 정한 난수)
    const cr = seeded(4242 + id * 7);
    for (let i = 0; i < 70; i++) {
      const x = cr() * W, d = cr(), r = 3 + cr() * 9, sq = .38 + cr() * .15; if (x < q0 || x > q1) continue;
      const xi = clamp(Math.round(x), 0, W - 1), y = Y[xi] + 16 + d * (H - Y[xi]) * .55;
      c.fillStyle = 'rgba(10,4,30,.28)'; c.beginPath(); c.ellipse(x, y, r, r * sq, 0, 0, 7); c.fill();
      c.strokeStyle = TC.lite(.12); c.lineWidth = .8; c.beginPath(); c.ellipse(x, y + r * sq * .2, r, r * sq, 0, Math.PI * .1, Math.PI * .9); c.stroke();
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 160; i++) { const x = cr() * W, d = cr(), a = cr(); if (x < q0 || x > q1) continue; const xi = clamp(Math.round(x), 0, W - 1); c.fillStyle = a < .5 ? 'rgba(170,220,255,.22)' : 'rgba(230,190,255,.2)'; c.fillRect(x, Y[xi] + 8 + d * (H - Y[xi]) * .7, 1.2, 1.2); }
    c.globalCompositeOperation = 'source-over';
  }
  const bg = c.createLinearGradient(0, H - 110, 0, H); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = bg; c.fillRect(q0 - 2, H - 110, q1 - q0 + 4, 114);
  c.restore();
  c.lineWidth = 6; c.strokeStyle = TC.glow(.35); c.stroke(edge);   // 윗선: 네온 튜브
  c.lineWidth = 3; c.strokeStyle = TC.rim; c.stroke(edge);
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.95)'; c.stroke(edge);
  c.restore();
  // 숨쉬는 지형 빛용 윗선: 화면에 보이는 조각만 그릴 수 있게 250칸씩 나눠 둬요 (전체 경로를 매 프레임 그리면 무거워요)
  edgeChunks = [];
  for (let a = 0; a < W; a += 250) {
    const e = new Path2D(); let first = true;
    for (let x = a; x <= Math.min(W - 1, a + 250); x++) {
      let s2 = 0, n = 0; const cx = Math.round(x * K); for (let k = -5; k <= 5; k++) { const i = cx + k; if (i >= 0 && i < T.length) { s2 += T[i]; n++; } }
      const yy = s2 / n / K; first ? e.moveTo(x, yy) : e.lineTo(x, yy); first = false;
    }
    edgeChunks.push({ x0: a, x1: a + 250, p: e });
  }
  edgePath = edgeChunks;
}

// ----- 탱크: 종류마다 개성 있는 외형 -----
// 플레이어 색(차체)은 그대로 두고, 종류별로 실루엣·포신·장식·포인트 색을 달리해서 한눈에 알아봐요.
// 오른쪽을 보는 기준, 지면 접점 = (0,0). 왼쪽을 볼 땐 좌우 반전. (포신 길이·크기는 기존과 거의 같아서 판정은 그대로예요)
let C = ctx;   // 그리기 대상: 평소엔 게임 화면, 대기실 미리보기에서는 작은 캔버스
const TK = {   // acc/acc2: 종류별 포인트 색
  glitch:     { acc: '#ff3b5c', acc2: '#00f0ff' },   // ⚠ 시스템:오류 전용: 검은 단말기 차체 + 픽셀 계단 윤곽
  basic:      { acc: '#fff6b0', acc2: '#9aa6c2' },   // 균형형: 클래식
  incendiary: { acc: '#ff8a1e', acc2: '#ffe14a' },   // 화염: 연료통 + 불꽃 무늬
  cluster:    { acc: '#ffd23a', acc2: '#171a26' },   // 집속: 3연장 발사관 + 경고 줄무늬
  homing:     { acc: '#4dffe0', acc2: '#ff4d6a' },   // 유도: 레이더 + 미사일 레일
  heavy:      { acc: '#d0a15a', acc2: '#8e97ad' },   // 중장갑: 두꺼운 포신 + 장갑 스커트
  pierce:     { acc: '#ff4d6a', acc2: '#eef4ff' },   // 저격: 낮고 날렵한 차체 + 스파이크 포신
  laser:      { acc: '#7df3ff', acc2: '#d28bff' },   // 미래형: 부유 + 에너지 코어
  carpet:     { acc: '#ff5a3c', acc2: '#ffd9b0' },
  sniper:     { acc: '#c58cff', acc2: '#2a2f48' },   // 스나이퍼: 낮은 차체 + 위장 무늬 + 긴 포신과 조준경
  rail:       { acc: '#4d7bff', acc2: '#ffe14a' },   // 레일건: 길고 곧은 이중 레일 + 코일 + 등 뒤 축전기
  gravity:    { acc: '#b84dff', acc2: '#1a1030' },
  electro:    { acc: '#d4ff3a', acc2: '#4dd2ff' },   // 일렉트로: 등 위 테슬라 코일 + 두 갈래로 갈라진 포구
  vampire:    { acc: '#ff3b5c', acc2: '#2a0a18' },   // 흡혈: 박쥐 날개 + 송곳니 포구 + 피 문양
  frost:      { acc: '#b4e6ff', acc2: '#3f7dff' },
  water:      { acc: '#4dc3ff', acc2: '#e8fbff' },   // 물폭탄: 등 위 출렁이는 물통 + 물방울 문양 + 물방울 포구   // 냉각: 등 위 얼음 결정 + 눈꽃 문양 + 고드름 포구
  explosive:  { acc: '#ff7a45', acc2: '#ffe08a' },
  mortar:     { acc: '#a8c24a', acc2: '#ffe08a' },   // 박격포: 등 뒤 포탄 상자 + 굵고 짧은 포신 + 받침판
  echo:       { acc: '#2fd6c4', acc2: '#c9fff6' },   // 에코: 확성기처럼 벌어진 30° 포구 + 등 위 스피커 (음파가 퍼져 나가요)
  plasma:     { acc: '#ff5af0', acc2: '#6ee8ff' },   // 플라즈마: 등 위 유리 돔 속 플라즈마 코어 + 나팔처럼 벌어진 15° 포구
  intercept:  { acc: '#5df0b4', acc2: '#e8fff6' },   // 요격탄: 등 위 레이더 접시 + 요격 티켓이 있으면 빛나는 안테나 (포신·탄은 기본탄)   // 고폭탄: 바퀴 없는 고정 포대 + 받침판·버팀다리 + 긴 곡사포 포신 + 등 뒤 포탄 랙
  grinder:    { acc: '#c4cfdf', acc2: '#ff7a2a' },   // 그라인더: 경고 줄무늬 + 포구에 달린 회전 톱니바퀴   // 중력탄: 나팔 포구 + 머리 위에 떠 있는 작은 블랙홀
  bumper:     { acc: '#7dff6a', acc2: '#ff8ad8' },
  element:    { acc: '#ff9d5c', acc2: '#7ad8ff' },
  burster:    { acc: '#ff3d8b', acc2: '#ffe14a' },   // 파열탄: 등 위 가시 돋친 기뢰(깜빡이는 코어) + 포구 경고등
  splitter:   { acc: '#ffcf4a', acc2: '#ff5a3c' },   // 분열탄: 등 위 시한폭탄 탄창(시계 눈금) + 짧고 굵은 박격포   // 엘리먼트: 포탑 위 원소 구슬 4개 (지금 고른 원소가 크게 빛나요) + 4색 띠 포신   // 범퍼: 등에 스프링 + 통통 튀는 탱탱볼   // 융단 폭격: 등에 진 미사일 3발 + 짧은 신호탄 박격포
};
const poly = pts => { const q = new Path2D(); pts.forEach(([x, y], n) => n ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); return q; };
const TPK = {
  glitch: { hull: poly([[-22, -7], [-22, -11], [-19.5, -11], [-19.5, -13.5], [-17, -13.5], [-17, -15.5], [15, -15.5], [15, -13.5], [19.5, -13.5], [19.5, -11], [22, -11], [22, -7]]), turret: poly([[-12, -15.5], [-12, -20.5], [-9.5, -20.5], [-9.5, -24], [8.5, -24], [8.5, -20.5], [11.5, -20.5], [11.5, -15.5]]) },
  basic: { hull: new Path2D('M-21 -7L-21 -11.5L-17 -15.5L14 -15.5L22 -10.5L22 -7Z'), turret: new Path2D('M-12 -15.5L-10 -21L-4 -24.5L7 -24.5L14 -19.5L14 -15.5Z') },
  incendiary: { hull: poly([[-21, -7], [-21, -12], [-17, -15.5], [12, -15.5], [21, -11], [22, -7]]), turret: new Path2D('M-9 -15.5C-9 -24 -3 -26 3 -26C11 -26 14 -21 14 -15.5Z') },
  cluster: { hull: poly([[-22, -7], [-22, -15.5], [17, -15.5], [22, -11], [22, -7]]), turret: poly([[-13, -15.5], [-13, -25], [12, -25], [12, -15.5]]) },
  homing: { hull: poly([[-22, -7], [-22, -12], [-14, -14.5], [8, -14.5], [23, -9.5], [23, -7]]), turret: poly([[-9, -14.5], [-6, -20.5], [4, -20.5], [9, -14.5]]) },
  heavy: { hull: poly([[-23, -7], [-23, -12], [-19, -17], [16, -17], [24, -11.5], [24, -7]]), turret: poly([[-14, -17], [-12, -24], [-6, -27], [9, -27], [15, -22], [16, -17]]) },
  pierce: { hull: poly([[-21, -7], [-21, -11], [-12, -14], [14, -14], [24, -8.5], [24, -7]]), turret: poly([[-10, -14], [-6, -20.5], [8, -20.5], [16, -14]]) },
  carpet: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [22, -10.5], [22, -7]]), turret: poly([[-10, -15], [-8, -20.5], [4, -20.5], [9, -15]]) },
  bumper: { hull: poly([[-21, -7], [-21, -11.5], [-17, -15.5], [14, -15.5], [22, -10.5], [22, -7]]), turret: poly([[-12, -15.5], [-10, -21], [-4, -24.5], [7, -24.5], [14, -19.5], [14, -15.5]]) },
  sniper: { hull: poly([[-22, -7], [-22, -10.5], [-14, -13], [16, -13], [23, -9], [23, -7]]), turret: poly([[-9, -13], [-6, -19.5], [7, -19.5], [13, -13]]) },
  laser: { hull: poly([[-20, -10], [-17, -15], [13, -15], [21, -11], [20, -10]]), turret: poly([[-8, -15], [-5, -22], [6, -22], [10, -15]]) },
  rail: { hull: poly([[-22, -7], [-22, -11], [-15, -14], [15, -14], [23, -10], [23, -7]]), turret: poly([[-12, -14], [-9, -19.5], [8, -19.5], [13, -14]]) },
  electro: { hull: poly([[-22, -7], [-22, -11.5], [-16, -14.5], [14, -14.5], [22, -10.5], [22, -7]]), turret: poly([[-10, -14.5], [-8, -19.5], [4, -19.5], [9, -14.5]]) },
  grinder: { hull: poly([[-22, -7], [-22, -12.5], [-17, -15], [16, -15], [23, -9.5], [23, -7]]), turret: poly([[-12, -15], [-10, -20.5], [2, -20.5], [8, -15]]) },
  vampire: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [23, -10], [23, -7]]), turret: poly([[-11, -15], [-9, -20.5], [3, -20.5], [10, -15]]) },
  frost: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [22, -10.5], [22, -7]]), turret: poly([[-11, -15], [-9, -20.5], [3, -20.5], [9, -15]]) },
  water: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [22, -10.5], [22, -7]]), turret: poly([[-11, -15], [-9, -20.5], [3, -20.5], [9, -15]]) },
  echo: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [23, -10.5], [23, -7]]), turret: poly([[-12, -15], [-9, -20], [4, -20], [10, -15]]) },
  plasma: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [23, -10.5], [23, -7]]), turret: poly([[-12, -15], [-9, -20], [4, -20], [10, -15]]) },
  intercept: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [22, -10.5], [22, -7]]), turret: poly([[-11, -15], [-9, -20.5], [3, -20.5], [9, -15]]) },
  mortar: { hull: poly([[-21, -8], [-21, -13], [-17, -16], [15, -16], [22, -11], [22, -8]]), turret: poly([[-4, -16], [-2, -20], [10, -20], [12, -16]]) },
  explosive: { hull: poly([[-21, -7], [-21, -12.5], [-16, -15.5], [14, -15.5], [20, -12], [20, -7]]), turret: poly([[-11, -15.5], [-9, -21], [3, -21], [9, -15.5]]) },
  splitter: { hull: poly([[-22, -7], [-22, -12], [-17, -15.5], [15, -15.5], [22, -10.5], [22, -7]]), turret: poly([[-11, -15.5], [-9, -21], [4, -21], [9, -15.5]]) },
  burster: { hull: poly([[-22, -7], [-22, -12], [-17, -15.5], [15, -15.5], [22, -10.5], [22, -7]]), turret: poly([[-11, -15.5], [-9, -21], [4, -21], [9, -15.5]]) },
  element: { hull: poly([[-22, -7], [-22, -12], [-17, -15], [15, -15], [22, -10.5], [22, -7]]), turret: new Path2D('M-11 -15C-11 -23 -5 -25 1 -25C8 -25 11 -21 11 -15Z') },
  gravity: { hull: poly([[-21, -7], [-21, -12], [-16, -15.5], [14, -15.5], [22, -11], [22, -7]]), turret: new Path2D('M-10 -15.5C-10 -26 -2 -27 3 -27C10 -27 13 -22 13 -15.5Z') },
};
const HF = [.35, 0, -.5], TF = [.65, .2, -.25];   // 차체/포탑 명암
const rr = (x, y, w, h, r) => { C.beginPath(); C.roundRect ? C.roundRect(x, y, w, h, r) : C.rect(x, y, w, h); };
const lg = (y0, y1, stops) => { const g = C.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; };
const glow = (x, y, r, color, a) => {
  C.save(); C.globalCompositeOperation = 'lighter';
  const g = C.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  C.fillStyle = g; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); C.restore();
};
function paint(o, path, y0, y1, f) {
  C.fillStyle = lg(y0, y1, [[0, shade(o.col, f[0])], [.5, shade(o.col, f[1])], [1, shade(o.col, f[2])]]);
  C.fill(path); C.lineWidth = 1.3; C.strokeStyle = o.lite; C.stroke(path);
}
function tracks(o, x, w, h, r, xs) {
  rr(x, -h, w, h, r); C.fillStyle = '#0c0f19'; C.fill(); C.lineWidth = 1.3; C.strokeStyle = o.edge; C.stroke();
  xs.forEach(wx => {
    C.beginPath(); C.arc(wx, -h / 2, h * .37, 0, 7); C.fillStyle = '#171c2b'; C.fill(); C.lineWidth = 1; C.strokeStyle = rgba(o.col, .95); C.stroke();
    C.fillStyle = o.lite; C.fillRect(wx - .6, -h / 2 - .6, 1.2, 1.2);
  });
}
const lamp = (x, y, c) => { C.fillStyle = c || '#fff6b0'; C.fillRect(x, y, 2, 2); };
const beacon = (o, x, y, color) => { const bl = .55 + .45 * Math.sin(o.now / 280 + o.i * 2); glow(x, y, 6, color, bl); C.fillStyle = `rgba(255,255,255,${bl})`; C.beginPath(); C.arc(x, y, 1.3, 0, 7); C.fill(); };
const flame = (x, y, s) => { C.beginPath(); C.moveTo(x - s * .6, y); C.quadraticCurveTo(x - s * .8, y - s, x + s * .1, y - s * 2); C.quadraticCurveTo(x + s * .8, y - s, x + s * .6, y); C.closePath(); };
const STEEL = [[0, '#eef3ff'], [.5, '#9aa6c2'], [1, '#4b556e']];
function sawP(g, cx, cy, r, n, rot, d) {   // 원형 톱날 윤곽: 완만하게 솟았다가 뚝 떨어지는 갈고리 이빨 n개 (시계 방향으로 돌 때 이빨이 앞을 향해요)
  g.beginPath();
  const st = 2 * Math.PI / n, P = (a, q) => [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
  for (let k = 0; k < n; k++) {
    const a0 = rot + k * st, v = P(a0, r), c1 = P(a0 + st * .3, r + d * .1), tip = P(a0 + st * .88, r + d), nx = P(a0 + st, r);
    if (k === 0) g.moveTo(v[0], v[1]);
    g.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]); g.lineTo(nx[0], nx[1]);
  }
  g.closePath();
}
function gearP(g, cx, cy, r, n, rot, d) {   // 톱니바퀴 윤곽 경로: 반지름 r, 이빨 n개, 이빨 높이 d (탱크 장식과 땅 위 톱니바퀴가 같이 써요)
  g.beginPath();
  const w = Math.PI / n;
  for (let k = 0; k < n; k++) {
    const a0 = rot + k * 2 * w;
    [[a0 - w * .55, r], [a0 - w * .3, r + d], [a0 + w * .3, r + d], [a0 + w * .55, r]].forEach(([a, q], j) => { const x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; (k === 0 && j === 0) ? g.moveTo(x, y) : g.lineTo(x, y); });
  }
  g.closePath();
}

// ----- 엘리먼트: 원소 4가지 -----
const ELEM = [
  { k: 'efire', n: '불', e: '🔥', c: '#ff6a2a', c2: '#ffd36a' },
  { k: 'ewater', n: '물', e: '💧', c: '#3db8ff', c2: '#c8f0ff' },
  { k: 'eearth', n: '흙', e: '🪨', c: '#c8924a', c2: '#f0d29a' },
  { k: 'ewind', n: '바람', e: '🌪️', c: '#6fffc8', c2: '#e6fff6' },
];
const ELK = Object.fromEntries(ELEM.map((x, n) => [x.k, n]));
const elemOf = i => st && st.players && st.players[i] ? (st.players[i].elem | 0) % 4 : 0;
const SMODE = [{ k: 'splitter', n: '분열', e: '💥', c: '#ffcf4a', c2: '#fff1b8' }, { k: 'burster', n: '파열', e: '🎇', c: '#ff3d8b', c2: '#ffe14a' }];   // 분열탄의 두 모드 (players[i].elem: 0 분열 · 1 파열)
const smodeOf = i => st && st.players && st.players[i] ? (st.players[i].elem | 0) % 2 : 0;
const looksAs = (p, i) => p.tank === 'splitter' && smodeOf(i) ? 'burster' : p.tank;   // 파열 모드인 분열탄은 파열탄 모습으로 보여요
// 포신: 포신 축 기준 (+x가 앞쪽)
const BARREL = {
  glitch(o) {   // 검은 포신 위아래로 청록·자홍 신호선 + 플레이어 색 포구
    C.fillStyle = '#14131f'; C.fillRect(-2, -2.2, 25, 4.4); C.lineWidth = .8; C.strokeStyle = rgba(o.col, .9); C.strokeRect(-2, -2.2, 25, 4.4);
    C.fillStyle = 'rgba(0,240,255,.9)'; C.fillRect(1, -1.5, 19, .7); C.fillStyle = 'rgba(255,59,212,.85)'; C.fillRect(1, .8, 19, .7);
    for (let k = 0; k < 3; k++) { C.fillStyle = '#262338'; C.fillRect(5 + k * 5.5, -2.2, 1, 4.4); }   // 마디
    C.fillStyle = o.col; C.fillRect(21, -3, 4.6, 6); C.fillStyle = '#fff'; C.fillRect(24.6, -3, 1, 6);
  },
  burster(o) {   // 짧고 굵은 포신 + 나팔처럼 벌어진 포구 + 깜빡이는 경고등
    C.fillStyle = lg(-3.2, 3.2, STEEL); C.fillRect(-2, -3, 17, 6);
    C.fillStyle = '#2a2f44'; C.fillRect(4, -3.6, 2, 7.2);
    C.fillStyle = o.k.acc; C.beginPath(); C.moveTo(14, -3.6); C.lineTo(19.5, -5.6); C.lineTo(19.5, 5.6); C.lineTo(14, 3.6); C.closePath(); C.fill();
    C.fillStyle = '#111'; C.fillRect(18.6, -3, 1, 6);
    const bl = Math.sin(o.now / 140 + o.i) > 0 ? 1 : .25; glow(12, -5.4, 4, o.k.acc2, .7 * bl); C.fillStyle = `rgba(255,225,74,${bl})`; C.beginPath(); C.arc(12, -5.4, 1.1, 0, 7); C.fill();
  },
  splitter(o) {   // 짧고 굵은 박격포 + 포구 테
    C.fillStyle = lg(-3.2, 3.2, STEEL); C.fillRect(-2, -3, 18, 6);
    C.fillStyle = '#2a2f44'; C.fillRect(4, -3.6, 2, 7.2);
    C.fillStyle = o.k.acc; C.fillRect(15, -4.2, 4, 8.4);
    C.fillStyle = '#111'; C.fillRect(18.2, -2.4, 1, 4.8);
  },
  element(o) {   // 4색 띠를 두른 포신 + 지금 고른 원소 색으로 빛나는 포구
    const E = ELEM[o.th ? 0 : elemOf(o.i)];
    C.fillStyle = lg(-2.2, 2.2, STEEL); C.fillRect(-2, -2, 24, 4);
    ELEM.forEach((x, n) => { C.fillStyle = x.c; C.fillRect(3 + n * 4.2, -2.4, 2.4, 4.8); });
    C.fillStyle = '#2a2f44'; C.fillRect(21, -3.1, 4, 6.2);
    glow(25.5, 0, 7, E.c, .75); C.fillStyle = E.c2; C.beginPath(); C.arc(25.5, 0, 1.8, 0, 7); C.fill();
  },
  echo(o) {   // 확성기처럼 활짝 벌어진 포구(30°) + 포구 앞에서 퍼져 나가는 음파 고리
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 150 + o.i), ph = (o.now / 430 + o.i * .3) % 1;
    C.fillStyle = lg(-3, 3, [[0, '#e8fffb'], [.5, '#6e9f9a'], [1, '#1f3b3a']]); C.fillRect(-2, -3, 14, 6);
    C.fillStyle = k.acc; C.fillRect(4, -3.6, 1.5, 7.2);
    C.beginPath(); C.moveTo(11, -3); C.lineTo(25, -9.5); C.lineTo(25, 9.5); C.lineTo(11, 3); C.closePath();   // 벌어진 나팔
    C.fillStyle = '#12302e'; C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();
    C.beginPath(); C.moveTo(15, -2); C.lineTo(24, -6.8); C.lineTo(24, 6.8); C.lineTo(15, 2); C.closePath();
    C.fillStyle = lg(-7, 7, [[0, rgba(k.acc, .25 + .2 * pu)], [.5, rgba('#ffffff', .35 + .25 * pu)], [1, rgba(k.acc2, .2)]]); C.fill();
    C.lineCap = 'round';
    for (let n = 0; n < 3; n++) { const u = (ph + n / 3) % 1; C.strokeStyle = rgba(k.acc, (1 - u) * .85); C.lineWidth = 1.3; C.beginPath(); C.arc(24, 0, 3 + u * 11, -.85, .85); C.stroke(); }
  },
  plasma(o) {   // 15°로 나팔처럼 벌어지는 포구 + 감긴 코일 + 포구 안에서 일렁이는 플라즈마
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 140 + o.i);
    C.fillStyle = lg(-3.4, 3.4, [[0, '#f1e6ff'], [.5, '#8e7fb4'], [1, '#2f2650']]); C.fillRect(-2, -3.4, 17, 6.8);
    C.fillStyle = k.acc; C.fillRect(4, -4, 1.6, 8); C.fillRect(9, -4, 1.6, 8);
    C.beginPath(); C.moveTo(14, -3.4); C.lineTo(27, -7); C.lineTo(27, 7); C.lineTo(14, 3.4); C.closePath();   // 벌어진 주둥이 (총 약 30° 처럼 보이게 과장)
    C.fillStyle = '#1b1235'; C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();
    glow(24, 0, 11, k.acc, .35 + .4 * pu);
    C.beginPath(); C.moveTo(17, -2.2); C.lineTo(26, -5.2); C.lineTo(26, 5.2); C.lineTo(17, 2.2); C.closePath();
    C.fillStyle = lg(-5, 5, [[0, rgba(k.acc, .15 + .3 * pu)], [.5, rgba('#ffffff', .55 + .35 * pu)], [1, rgba(k.acc2, .2 + .3 * pu)]]); C.fill();
  },
  intercept(o) {   // 기본탄과 같은 포신 · 포구에 청록 띠만 달라요
    C.fillStyle = lg(-2, 2, STEEL); C.fillRect(-2, -1.8, 26, 3.6);
    C.fillStyle = '#2f364c'; C.fillRect(20.5, -2.9, 5, 5.8);
    C.fillStyle = o.k.acc; C.fillRect(25, -2.9, 1.1, 5.8); C.fillRect(14, -2.4, 1.4, 4.8);
  },
  basic(o) {
    C.fillStyle = lg(-2, 2, STEEL); C.fillRect(-2, -1.8, 26, 3.6);
    C.fillStyle = '#2f364c'; C.fillRect(20.5, -2.9, 5, 5.8);
    C.fillStyle = o.lite; C.fillRect(25, -2.9, 1.1, 5.8);
  },
  incendiary(o) {   // 화염 방사기 같은 나팔 주둥이 + 일렁이는 불꽃
    C.fillStyle = lg(-3, 3, [[0, '#ffc07a'], [.5, '#c4501a'], [1, '#4a1d0e']]); C.fillRect(-2, -2.7, 20, 5.4);
    C.fillStyle = '#2a1410'; C.fillRect(5, -3.2, 1.6, 6.4); C.fillRect(11, -3.2, 1.6, 6.4);
    C.fillStyle = o.k.acc; C.beginPath(); C.moveTo(17, -2.7); C.lineTo(24, -4.8); C.lineTo(24, 4.8); C.lineTo(17, 2.7); C.closePath(); C.fill();
    C.lineWidth = 1; C.strokeStyle = o.lite; C.stroke();
    C.fillStyle = '#1a0a06'; C.fillRect(23, -3.6, 1.4, 7.2);
    const f = .75 + .25 * Math.sin(o.now / 70 + o.i * 3), w = Math.sin(o.now / 50) * .9;
    glow(25, 0, 9, o.k.acc2, .55 * f);
    [[1, o.k.acc, .85], [.55, o.k.acc2, .95]].forEach(([s, c, a]) => {
      C.fillStyle = rgba(c, a); C.beginPath(); C.moveTo(24.2, -2.8 * s); C.quadraticCurveTo(24 + 7 * f * s, -1.2 * s, 24 + 10 * f * s, w * s); C.quadraticCurveTo(24 + 7 * f * s, 1.2 * s, 24.2, 2.8 * s); C.closePath(); C.fill();
    });
  },
  cluster(o) {   // 3연장 발사관
    [-3.8, 0, 3.8].forEach(y => {
      C.fillStyle = lg(y - 1.6, y + 1.6, STEEL); C.fillRect(-2, y - 1.6, 20, 3.2);
      C.fillStyle = '#2f364c'; C.fillRect(17.5, y - 2, 3, 4);
      C.fillStyle = o.lite; C.fillRect(20.5, y - 2, .9, 4);
    });
    C.fillStyle = o.k.acc; C.fillRect(5, -6.2, 2, 12.4); C.fillRect(12, -6.2, 2, 12.4);
  },
  homing(o) {   // 가는 레일 + 장착된 미사일 + 탐색 눈
    C.fillStyle = lg(-1.3, 1.3, STEEL); C.fillRect(-2, -1.3, 25, 2.6);
    C.fillStyle = '#2f364c'; C.fillRect(20, -2.2, 3.5, 4.4); C.fillRect(4, -3.2, 1.4, 2); C.fillRect(10, -3.2, 1.4, 2);
    glow(24.5, 0, 5, o.k.acc, .5 + .3 * Math.sin(o.now / 200));
    C.fillStyle = o.k.acc; C.beginPath(); C.arc(24.3, 0, 1.3, 0, 7); C.fill();
    C.save(); C.translate(3, -4.6);
    C.fillStyle = o.k.acc; [[-1, 1], [1, -1]].forEach(([s]) => { C.beginPath(); C.moveTo(0, s * 1.6); C.lineTo(-2.4, s * 3.6); C.lineTo(3, s * 1.6); C.closePath(); C.fill(); });
    rr(0, -1.6, 12, 3.2, 1.6); C.fillStyle = '#e9effc'; C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
    C.fillStyle = o.k.acc2; C.beginPath(); C.moveTo(11, -1.6); C.lineTo(16, 0); C.lineTo(11, 1.6); C.closePath(); C.fill();
    C.restore();
  },
  explosive(o) {   // 아주 긴 곡사포 포신: 굵은 포미 + 긴 포신 + 연기 배출기 + 포구 제퇴기
    C.fillStyle = lg(-3.6, 3.6, [[0, '#e1e8f8'], [.5, '#8a95b0'], [1, '#3d455c']]); C.fillRect(-4, -3.6, 18, 7.2);
    C.fillStyle = lg(-2.3, 2.3, STEEL); C.fillRect(13, -2.3, 26, 4.6);
    C.fillStyle = '#2f364c'; C.fillRect(23, -3.2, 4.2, 6.4);   // 연기 배출기
    C.fillStyle = o.k.acc; C.fillRect(8, -3.9, 1.8, 7.8); C.fillRect(14.5, -3, 1.2, 6);   // 포인트 띠
    C.fillStyle = '#2f364c'; C.fillRect(37, -3.6, 5.5, 7.2);   // 제퇴기
    C.fillStyle = '#10131d'; C.fillRect(38.7, -3.6, .9, 7.2); C.fillRect(40.6, -3.6, .9, 7.2);
    C.fillStyle = o.lite; C.fillRect(42, -3.6, 1.1, 7.2);
  },
  heavy(o) {   // 굵고 짧은 포신 + 제퇴기(머즐 브레이크)
    C.fillStyle = lg(-3.7, 3.7, [[0, '#e1e8f8'], [.5, '#8a95b0'], [1, '#3d455c']]); C.fillRect(-3, -3.7, 23, 7.4);
    C.fillStyle = o.k.acc; C.fillRect(6.5, -4.4, 2.4, 8.8); C.fillRect(13, -4.2, 1.6, 8.4);
    C.fillStyle = '#2f364c'; C.fillRect(18.5, -4.9, 7, 9.8);
    C.fillStyle = '#0a0c14'; C.fillRect(20.5, -4.9, 1, 9.8); C.fillRect(23, -4.9, 1, 9.8);
    C.fillStyle = o.lite; C.fillRect(25.5, -4.9, 1, 9.8);
  },
  pierce(o) {   // 나선 무늬 + 끝이 뾰족한 스파이크
    C.fillStyle = lg(-1.6, 1.6, [[0, '#ffffff'], [.5, '#b6c2dc'], [1, '#566079']]); C.fillRect(-2, -1.6, 24, 3.2);
    C.strokeStyle = o.k.acc; C.lineWidth = .9; C.beginPath(); for (let x = 2; x < 19; x += 4) { C.moveTo(x, -1.6); C.lineTo(x + 2.6, 1.6); } C.stroke();
    C.fillStyle = '#2f364c'; C.fillRect(20, -3.1, 2.4, 6.2);
    C.fillStyle = lg(-2.8, 2.8, [[0, '#ffffff'], [.5, '#dce6fa'], [1, '#8794b0']]);
    C.beginPath(); C.moveTo(22.4, -2.8); C.lineTo(32, 0); C.lineTo(22.4, 2.8); C.closePath(); C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
    glow(31.5, 0, 4.5, o.k.acc, .55 + .3 * Math.sin(o.now / 260));
  },
  sniper(o) {   // 아주 긴 가는 포신 + 제퇴기 + 위에 얹은 조준경(렌즈가 반짝여요)
    C.fillStyle = lg(-1.2, 1.2, STEEL); C.fillRect(-2, -1.2, 40, 2.4);
    C.fillStyle = '#2f364c'; C.fillRect(32, -2.1, 6, 4.2); C.fillStyle = '#0a0c14'; C.fillRect(34, -2.1, .8, 4.2); C.fillRect(36, -2.1, .8, 4.2);
    C.fillStyle = o.lite; C.fillRect(37.5, -2.1, 1, 4.2);
    rr(7, -6.4, 14, 3.4, 1.5); C.fillStyle = '#1b1f31'; C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();   // 조준경 몸통
    C.fillStyle = '#2f364c'; C.fillRect(9, -3.2, 1.6, 2.2); C.fillRect(17, -3.2, 1.6, 2.2);                              // 거치대
    const lp = .6 + .4 * Math.sin(o.now / 240 + o.i);
    glow(21.4, -4.7, 4.5, o.k.acc, .55 * lp + .15); C.fillStyle = rgba(o.k.acc, .85); C.fillRect(20.6, -6, 1.6, 2.6);   // 앞 렌즈
  },
  bumper(o) {   // 짧은 스프링 포신 + 끝에 물린 탱탱볼
    C.fillStyle = lg(-2.4, 2.4, STEEL); C.fillRect(-2, -2.4, 9, 4.8);
    C.strokeStyle = o.k.acc2; C.lineWidth = 1.3; C.beginPath(); C.moveTo(6, 0); for (let x = 8, s = -1; x <= 16; x += 2, s = -s) C.lineTo(x, s * 3.2); C.lineTo(17, 0); C.stroke();   // 스프링
    const bz = 1 + .06 * Math.sin(o.now / 140 + o.i), bg = C.createRadialGradient(20.2, -1.8, .8, 21, 0, 5.8 * bz);
    bg.addColorStop(0, '#f4ffe8'); bg.addColorStop(.35, o.k.acc); bg.addColorStop(1, '#23891f');
    glow(21, 0, 8, o.k.acc, .4); C.fillStyle = bg; C.beginPath(); C.arc(21, 0, 5.4 * bz, 0, 7); C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
    C.strokeStyle = 'rgba(255,255,255,.75)'; C.lineWidth = .9; C.beginPath(); C.arc(21, 0, 3.4, Math.PI * 1.05, Math.PI * 1.55); C.stroke();
  },
  carpet(o) {   // 짧고 가는 박격포 + 끝에 물린 붉은 신호탄
    C.fillStyle = lg(-2.2, 2.2, STEEL); C.fillRect(-2, -2.2, 15, 4.4);
    C.fillStyle = o.k.acc; C.fillRect(8, -3, 1.8, 6); C.fillStyle = '#2f364c'; C.fillRect(12, -3, 3, 6);
    const pu = .6 + .4 * Math.sin(o.now / 240 + o.i);
    glow(17, 0, 6, o.k.acc, .5 * pu + .2); C.fillStyle = o.k.acc; C.beginPath(); C.arc(16.8, 0, 2.2, 0, 7); C.fill(); C.fillStyle = '#fff'; C.beginPath(); C.arc(16.4, -.4, .8, 0, 7); C.fill();
  },
  laser(o) {   // 이중 레일 + 에너지 + 수정 렌즈
    const pu = .6 + .4 * Math.sin(o.now / 220 + o.i);
    C.fillStyle = lg(-4, 4, [[0, '#ecf0ff'], [.5, '#7b86ad'], [1, '#3a4066']]); C.fillRect(-2, -3.9, 19, 1.9); C.fillRect(-2, 2, 19, 1.9);
    C.fillStyle = rgba(o.k.acc, .35 + .45 * pu); C.fillRect(0, -2, 18, 4);
    C.fillStyle = '#242a4a'; C.fillRect(6, -4.6, 1.6, 9.2); C.fillRect(12, -4.6, 1.6, 9.2);
    glow(23, 0, 10, o.k.acc, .5 + .4 * pu);
    C.beginPath(); C.moveTo(17, 0); C.lineTo(21.5, -4.2); C.lineTo(27, 0); C.lineTo(21.5, 4.2); C.closePath();
    C.fillStyle = o.k.acc; C.fill(); C.lineWidth = .9; C.strokeStyle = '#ffffff'; C.stroke();
    C.fillStyle = '#ffffff'; C.beginPath(); C.moveTo(20, 0); C.lineTo(21.6, -1.8); C.lineTo(23.2, 0); C.lineTo(21.6, 1.8); C.closePath(); C.fill();
  },
  rail(o) {   // 길고 곧은 이중 레일 + 감긴 코일 (충전할수록 코일이 밝아지고 포구에 전기가 모여요)
    const e = Math.min(1, (o.charge || 0) / 3), pu = .6 + .4 * Math.sin(o.now / (260 - 130 * e) + o.i);
    C.fillStyle = lg(-4.4, 4.4, [[0, '#eef3ff'], [.5, '#7b86ad'], [1, '#2f3656']]); C.fillRect(-2, -4.4, 35, 2); C.fillRect(-2, 2.4, 35, 2);
    C.fillStyle = rgba(o.k.acc, .12 + .55 * e * pu); C.fillRect(0, -2.4, 32, 4.8);
    for (let x = 4; x < 29; x += 6) { C.fillStyle = '#171c36'; C.fillRect(x, -5.4, 2.4, 10.8); C.fillStyle = rgba(o.k.acc2, .25 + .75 * e); C.fillRect(x + .5, -5.4, 1.4, 10.8); }
    C.fillStyle = '#2f364c'; C.fillRect(31, -5.2, 3.4, 10.4); C.fillStyle = o.lite; C.fillRect(34, -5.2, 1, 10.4);
    glow(35, 0, 7 + 9 * e, o.k.acc, .25 + .6 * e * pu);
    if (e > 0) { C.fillStyle = '#fff'; C.beginPath(); C.arc(35.5, 0, 1.3 + 1.7 * e * pu, 0, 7); C.fill(); }
  },
  gravity(o) {   // 굵은 포신 끝에 소용돌이 나팔 + 보랏빛 중력 링
    const pu = .6 + .4 * Math.sin(o.now / 240 + o.i);
    C.fillStyle = lg(-3.4, 3.4, [[0, '#d9cff5'], [.5, '#6c5f94'], [1, '#2a2242']]); C.fillRect(-2, -3.4, 20, 6.8);
    C.fillStyle = o.k.acc; C.fillRect(5, -4, 1.8, 8); C.fillRect(11, -4, 1.8, 8);
    C.beginPath(); C.moveTo(17, -3.4); C.lineTo(24, -6.4); C.lineTo(24, 6.4); C.lineTo(17, 3.4); C.closePath(); C.fillStyle = '#1a1230'; C.fill(); C.lineWidth = 1; C.strokeStyle = o.k.acc; C.stroke();
    glow(24, 0, 9, o.k.acc, .35 + .35 * pu);
    C.fillStyle = '#05020b'; C.beginPath(); C.ellipse(24.2, 0, 2.4, 6, 0, 0, 7); C.fill(); C.lineWidth = .9; C.strokeStyle = rgba('#e0a8ff', .6 + .4 * pu); C.stroke();
  },
  electro(o) {   // 짧은 포신 끝이 두 갈래로 갈라진 방전 포구 (갈래 사이에서 전기가 튀어요)
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 120 + o.i);
    C.fillStyle = lg(-3, 3, [[0, '#eef3ff'], [.5, '#8d99b8'], [1, '#3a4260']]); C.fillRect(-2, -3, 17, 6);
    C.fillStyle = k.acc; C.fillRect(5, -3.6, 1.8, 7.2); C.fillRect(10, -3.6, 1.8, 7.2);
    [-1, 1].forEach(s => {   // 위·아래 두 갈래
      C.beginPath(); C.moveTo(13, s * 1.2); C.lineTo(18, s * 5.6); C.lineTo(28, s * 5.6); C.lineTo(28, s * 3.6); C.lineTo(20, s * 3.6); C.lineTo(15, s * -.2); C.closePath();
      C.fillStyle = '#2f364c'; C.fill(); C.lineWidth = .9; C.strokeStyle = k.acc; C.stroke();
      glow(28, s * 4.6, 5, k.acc, .5 * pu);
    });
    C.save(); C.globalCompositeOperation = 'lighter'; C.lineJoin = 'round';
    [[1.8, rgba(k.acc, .7 + .3 * pu)], [.8, '#ffffff']].forEach(([w, c]) => { C.lineWidth = w; C.strokeStyle = c; C.beginPath(); C.moveTo(28, -4.6); for (let j = 1; j < 6; j++) C.lineTo(28 + (Math.random() - .5) * 5, -4.6 + j * 9.2 / 6); C.lineTo(28, 4.6); C.stroke(); });
    C.restore();
  },
  grinder(o) {   // 굵고 짧은 포신 끝에 빙글빙글 도는 톱니바퀴
    const k = o.k, ph = o.now / 150 + o.i;
    C.fillStyle = lg(-3.6, 3.6, STEEL); C.fillRect(-2, -3.6, 21, 7.2);
    C.fillStyle = k.acc2; C.fillRect(5.5, -4.2, 2, 8.4); C.fillRect(11, -4.2, 2, 8.4);
    glow(23, 0, 10, k.acc2, .18 + .14 * Math.sin(ph));
    sawP(C, 23, 0, 5.4, 11, ph, 2.6); C.fillStyle = lg(-8, 8, [[0, '#dfe6f4'], [.5, '#8b97b3'], [1, '#444d68']]); C.fill(); C.lineWidth = .9; C.strokeStyle = '#1d2236'; C.stroke();
    C.beginPath(); C.arc(23, 0, 3, 0, 7); C.strokeStyle = k.acc2; C.lineWidth = 1; C.stroke();
    C.fillStyle = '#12151f'; C.beginPath(); C.arc(23, 0, 1.4, 0, 7); C.fill();
  },
  frost(o) {   // 서리 낀 포신 + 끝에 고드름 세 개
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 260 + o.i);
    C.fillStyle = lg(-3.2, 3.2, [[0, '#f2fbff'], [.5, '#9fd0ea'], [1, '#4a6f94']]); C.fillRect(-2, -3.2, 20, 6.4);
    C.fillStyle = k.acc2; C.fillRect(6, -3.8, 1.8, 7.6); C.fillRect(11, -3.8, 1.8, 7.6);
    C.fillStyle = '#2f4a6e'; C.fillRect(17, -4.4, 3, 8.8); C.fillStyle = k.acc; C.fillRect(19.2, -4.4, 1, 8.8);
    glow(27, 0, 8, k.acc, .22 * pu);
    [[-3.5, -2.2, 28], [-1.2, 0, 31], [1.2, 2.2, 28]].forEach(([a, b, tip]) => {   // 고드름
      C.beginPath(); C.moveTo(20, a); C.lineTo(tip, b); C.lineTo(20, a + 2.4); C.closePath();
      C.fillStyle = lg(-4, 4, [[0, '#ffffff'], [1, '#8fd4ff']]); C.fill(); C.lineWidth = .8; C.strokeStyle = '#e8fbff'; C.stroke();
    });
  },
  water(o) {   // 굵은 물대포 포신 + 끝에 맺힌 물방울
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 260 + o.i);
    C.fillStyle = lg(-3.4, 3.4, [[0, '#e6f8ff'], [.5, '#5fb8ee'], [1, '#1c4f8c']]); C.fillRect(-2, -3.4, 21, 6.8);
    C.fillStyle = k.acc2; C.fillRect(6, -3.9, 1.8, 7.8); C.fillRect(12, -3.9, 1.8, 7.8);
    C.fillStyle = '#1d3f6e'; C.fillRect(17, -4.6, 3.2, 9.2); C.fillStyle = k.acc; C.fillRect(19.4, -4.6, 1, 9.2);
    glow(26, 0, 8, k.acc, .22 * pu);
    C.beginPath(); C.arc(24.5, 0, 3.2 + .4 * pu, 0, 7); C.fillStyle = lg(-4, 4, [[0, '#ffffff'], [1, '#6cc8ff']]); C.fill(); C.lineWidth = .8; C.strokeStyle = '#e8fbff'; C.stroke();
  },
  vampire(o) {   // 송곳니 두 개가 달린 포구 + 핏빛 링
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 340 + o.i);
    C.fillStyle = lg(-3.4, 3.4, [[0, '#f4dfe4'], [.5, '#a07a88'], [1, '#4a2634']]); C.fillRect(-2, -3.4, 21, 6.8);
    C.fillStyle = k.acc; C.fillRect(7, -4, 1.8, 8); C.fillRect(12, -4, 1.8, 8);
    C.fillStyle = '#3a0f1e'; C.fillRect(18, -4.6, 4, 9.2); C.fillStyle = k.acc; C.fillRect(21, -4.6, 1, 9.2);
    glow(24, 0, 8, k.acc, .22 * pu);
    [-1, 1].forEach(s => {   // 위·아래 송곳니
      C.beginPath(); C.moveTo(22, s * 4.4); C.lineTo(30, s * 1.2); C.lineTo(22, s * 1.2); C.closePath();
      C.fillStyle = '#fff6f0'; C.fill(); C.lineWidth = .8; C.strokeStyle = '#7a2a3a'; C.stroke();
    });
    C.fillStyle = rgba(k.acc, .9); C.beginPath(); C.arc(23.5, 0, 1.3, 0, 7); C.fill();   // 핏방울
  },
};

// 차체 + 포탑 + 장식: 오른쪽 기준 (왼쪽을 볼 땐 바깥에서 좌우 반전)
const BODY = {
  glitch(o) {   // ⚠ 오류 탱크: 검은 단말기 차체 · 네온 픽셀 윤곽 · 옆구리 화면에 신호가 흘러요 · 포탑에 ⚠ 경고등 · 빨간 안테나 불빛
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    const dark = (path, y0, y1) => { C.fillStyle = lg(y0, y1, [[0, '#2a2740'], [.55, '#17152a'], [1, '#0d0c18']]); C.fill(path); C.lineWidth = 1.4; C.strokeStyle = o.col; C.stroke(path); };
    glow(0, -12, 26, o.col, .16);
    dark(o.tp.hull, -15.5, -7);
    // 옆구리 화면: 짧은 막대들이 한 칸씩 흘러가요
    rr(-14, -13.8, 20, 5.6, 1); C.fillStyle = '#05050c'; C.fill(); C.lineWidth = .7; C.strokeStyle = 'rgba(0,240,255,.7)'; C.stroke();
    const stp = Math.floor(o.now / 260) + o.i * 7;
    for (let r = 0; r < 2; r++) { let x = -12.8; for (let k = 0; x < 4.6 && k < 8; k++) { const h = ((stp + k * 3 + r * 5) * 2654435761 >>> 0) % 7, w = 1 + h * .45; if (h > 0) { C.fillStyle = (h + r) % 3 === 0 ? 'rgba(255,59,212,.85)' : 'rgba(0,240,255,.8)'; C.fillRect(x, -12.9 + r * 2.2, Math.min(w, 4.6 - x), 1.2); } x += w + .7; } }
    C.fillStyle = o.col; C.fillRect(9, -12.5, 2, 2); C.fillRect(12.5, -12.5, 2, 2);   // 작은 상태등
    dark(o.tp.turret, -24, -15.5);
    // ⚠ 경고등: 은은하게 숨 쉬듯 빛나요
    const bl = .55 + .45 * Math.sin(o.now / 420 + o.i);
    glow(-.5, -19.8, 7, '#ffb020', .35 * bl);
    C.beginPath(); C.moveTo(-.5, -22.6); C.lineTo(2.6, -17.4); C.lineTo(-3.6, -17.4); C.closePath(); C.fillStyle = `rgba(255,190,40,${.6 + .4 * bl})`; C.fill();
    C.fillStyle = '#14131f'; C.fillRect(-.95, -21.2, .9, 2.2); C.fillRect(-.95, -18.6, .9, .8);
    C.strokeStyle = '#d4dcf2'; C.lineWidth = .9; C.beginPath(); C.moveTo(-8, -24); C.lineTo(-10, -33); C.stroke();   // 안테나
    beacon(o, -10, -33, '#ff3b5c');
  },
  burster(o) {   // 등 위 가시 돋친 기뢰: 코어가 깜빡이고 가시가 천천히 돌아요
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.fillStyle = o.k.acc; for (let k = 0; k < 4; k++) { C.beginPath(); C.moveTo(-14 + k * 7, -13.5); C.lineTo(-11 + k * 7, -13.5); C.lineTo(-13 + k * 7, -9); C.lineTo(-16 + k * 7, -9); C.closePath(); C.fill(); }   // 경고 빗금
    lamp(19, -11.5);
    paint(o, o.tp.turret, -21, -15.5, TF);
    const cx = -8, cy = -27, R = 5.6, t = o.now / 1000, on = Math.sin(o.now / 170 + o.i * 1.7) > 0;
    glow(cx, cy, on ? 15 : 9, on ? '#ffffff' : o.k.acc, on ? .6 : .25);
    C.fillStyle = on ? '#fff3d0' : '#7d84a0';
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + t * .5; C.beginPath(); C.moveTo(cx + Math.cos(a - .24) * R * .8, cy + Math.sin(a - .24) * R * .8); C.lineTo(cx + Math.cos(a) * (R + 4.2), cy + Math.sin(a) * (R + 4.2)); C.lineTo(cx + Math.cos(a + .24) * R * .8, cy + Math.sin(a + .24) * R * .8); C.closePath(); C.fill(); }
    C.fillStyle = '#1a1d2c'; C.beginPath(); C.arc(cx, cy, R, 0, 7); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();
    C.fillStyle = on ? '#ffffff' : o.k.acc; C.beginPath(); C.arc(cx, cy, 2.3, 0, 7); C.fill();   // 깜빡이는 코어
  },
  splitter(o) {   // 등 위 둥근 시한폭탄 탄창: 시계 눈금 + 돌아가는 바늘 + 작은 탄 3개
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.fillStyle = o.k.acc; for (let k = 0; k < 4; k++) { C.beginPath(); C.moveTo(-14 + k * 7, -13.5); C.lineTo(-11 + k * 7, -13.5); C.lineTo(-13 + k * 7, -9); C.lineTo(-16 + k * 7, -9); C.closePath(); C.fill(); }   // 경고 빗금
    lamp(19, -11.5);
    paint(o, o.tp.turret, -21, -15.5, TF);
    const cx = -9, cy = -26, R = 6.4, t = o.now / 1000;
    C.fillStyle = '#1a1d2c'; C.beginPath(); C.arc(cx, cy, R, 0, 7); C.fill(); C.lineWidth = 1.3; C.strokeStyle = o.lite; C.stroke();
    C.strokeStyle = o.k.acc; C.lineWidth = .9; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; C.beginPath(); C.moveTo(cx + Math.cos(a) * R * .72, cy + Math.sin(a) * R * .72); C.lineTo(cx + Math.cos(a) * R * .92, cy + Math.sin(a) * R * .92); C.stroke(); }
    const ha = t * 2.2 - Math.PI / 2; C.strokeStyle = o.k.acc2; C.lineWidth = 1.2; C.beginPath(); C.moveTo(cx, cy); C.lineTo(cx + Math.cos(ha) * R * .7, cy + Math.sin(ha) * R * .7); C.stroke();
    C.fillStyle = '#c9ced8'; C.fillRect(cx - 1.2, cy - R - 2.6, 2.4, 2.6);   // 신관
    [[2, -24], [6, -23], [4, -27.5]].forEach(([x, y]) => { C.fillStyle = o.k.acc2; C.beginPath(); C.arc(x, y, 1.9, 0, 7); C.fill(); C.lineWidth = .6; C.strokeStyle = '#2a0a06'; C.stroke(); });   // 작은 탄
    beacon(o, cx, cy - R - 3, '#ff5a3c');
  },
  element(o) {   // 포탑 위 원소 구슬 4개: 지금 고른 원소가 가운데서 크게 빛나고, 나머지 셋은 둘레를 천천히 돌아요
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    ELEM.forEach((x, n) => { C.fillStyle = x.c; C.fillRect(-16 + n * 8, -12, 5, 2.2); });   // 차체 옆 4색 무늬
    lamp(19, -11.5);
    paint(o, o.tp.turret, -25, -15, TF);
    const cur = o.th ? (Math.floor(o.now / 700) % 4) : elemOf(o.i), cy = -31, t = o.now / 1400;
    C.strokeStyle = 'rgba(220,230,255,.55)'; C.lineWidth = .8; C.beginPath(); C.ellipse(0, cy, 9, 3.2, 0, 0, 7); C.stroke();   // 궤도
    const others = [0, 1, 2, 3].filter(n => n !== cur);
    others.forEach((n, j) => {   // 둘레를 도는 작은 구슬
      const a = t * 2 * Math.PI + j * 2.094, x = Math.cos(a) * 9, y = cy + Math.sin(a) * 3.2;
      C.fillStyle = ELEM[n].c; C.globalAlpha = Math.sin(a) > 0 ? 1 : .55; C.beginPath(); C.arc(x, y, 1.9, 0, 7); C.fill(); C.globalAlpha = 1;
    });
    const E = ELEM[cur], pul = .75 + .25 * Math.sin(o.now / 220);
    glow(0, cy, 11 * pul, E.c, .85);   // 가운데 큰 구슬
    const gg = C.createRadialGradient(-1.4, cy - 1.6, .3, 0, cy, 4.6); gg.addColorStop(0, '#fff'); gg.addColorStop(.35, E.c2); gg.addColorStop(1, E.c);
    C.fillStyle = gg; C.beginPath(); C.arc(0, cy, 4.4, 0, 7); C.fill(); C.lineWidth = .8; C.strokeStyle = 'rgba(255,255,255,.7)'; C.stroke();
    C.strokeStyle = '#d4dcf2'; C.lineWidth = 1.1; C.beginPath(); C.moveTo(0, -25); C.lineTo(0, cy + 4.4); C.stroke();   // 받침대
  },
  echo(o) {
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 190 + o.i), ph = (o.now / 520 + o.i * .37) % 1;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = '#0f2423'; C.fillRect(-23, -12.4, 46, 3.6);   // 스피커 그릴 + 새어 나오는 음파 빛
    for (let x = -20; x < 19; x += 4.6) { C.fillStyle = rgba(k.acc, .35 + .5 * pu * (.5 + .5 * Math.sin(x))); C.fillRect(x, -12, 2.2, 2.8); }
    C.restore();
    lamp(20, -11.5, '#c9fff6');
    paint(o, o.tp.turret, -20, -15, TF);
    rr(-19.5, -32, 14, 11.5, 2); C.fillStyle = '#1f3836'; C.fill(); C.lineWidth = .9; C.strokeStyle = o.edge; C.stroke();   // 등 위 스피커 상자
    const cx = -12.5, cy = -26.2;
    glow(cx, cy, 12, k.acc, .18 + .3 * pu);
    C.beginPath(); C.arc(cx, cy, 4.6, 0, 7); C.fillStyle = '#0b1a19'; C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();
    const cg = C.createRadialGradient(cx - .6, cy - .6, .3, cx, cy, 3.4); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.5, rgba(k.acc, .9)); cg.addColorStop(1, rgba(k.acc2, .3));
    C.fillStyle = cg; C.beginPath(); C.arc(cx, cy, 2 + .7 * pu, 0, 7); C.fill();   // 두근거리는 진동판
    C.lineCap = 'round'; C.lineWidth = 1;
    for (let n = 0; n < 2; n++) { const u = (ph + n / 2) % 1; C.strokeStyle = rgba(k.acc, (1 - u) * .8); C.beginPath(); C.arc(cx, cy, 6 + u * 5, -.75, .75); C.stroke(); }   // 스피커에서 퍼지는 음파
  },
  plasma(o) {
    const k = o.k, pu = .55 + .45 * Math.sin(o.now / 170 + o.i), ph = o.now / 260 + o.i;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = '#1a1030'; C.fillRect(-23, -12, 46, 2.6);   // 냉각 슬릿 + 새어 나오는 플라즈마 빛
    for (let x = -20; x < 20; x += 6) { C.fillStyle = rgba(k.acc, .45 + .45 * pu); C.fillRect(x, -11.7, 3.4, 2); }
    C.restore();
    lamp(20, -11.5, '#ffc0f8');
    paint(o, o.tp.turret, -20, -15, TF);
    rr(-9, -22, 9, 3, 1); C.fillStyle = '#3b2f66'; C.fill(); C.lineWidth = .9; C.strokeStyle = o.edge; C.stroke();   // 돔 받침
    const cx = -4.5, cy = -26;   // 등 위 유리 돔 속 플라즈마 코어
    glow(cx, cy, 13, k.acc, .3 + .35 * pu);
    C.beginPath(); C.arc(cx, cy, 5.6, 0, 7); C.fillStyle = 'rgba(40,20,70,.75)'; C.fill();
    const cg = C.createRadialGradient(cx - 1, cy - 1, .5, cx, cy, 5); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.4, rgba(k.acc, .95)); cg.addColorStop(1, rgba(k.acc2, .25));
    C.fillStyle = cg; C.beginPath(); C.arc(cx, cy, 4.2 + .6 * pu, 0, 7); C.fill();
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba('#ffffff', .8); C.lineWidth = .8;   // 코어 안에서 도는 플라즈마 줄기
    for (let n = 0; n < 2; n++) { C.beginPath(); C.arc(cx, cy, 2.8, ph * (n ? -1.4 : 1.1) + n * 2, ph * (n ? -1.4 : 1.1) + n * 2 + 2.2); C.stroke(); }
    C.restore();
    C.lineWidth = 1; C.strokeStyle = rgba('#efe0ff', .85); C.beginPath(); C.arc(cx, cy, 5.6, 0, 7); C.stroke();
    C.fillStyle = 'rgba(255,255,255,.55)'; C.beginPath(); C.ellipse(cx - 2.2, cy - 2.6, 1.6, .9, -.6, 0, 7); C.fill();   // 유리 반사광
  },
  intercept(o) {   // 등 위에서 빙글빙글 도는 레이더 접시 · 요격 티켓이 설치돼 있으면 접시가 환하게 빛나요
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 260 + o.i), ph = o.now / 420 + o.i, on = !!o.ticket;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc; C.fillRect(-23, -11.6, 46, 2.2); C.fillStyle = k.acc2; C.fillRect(-23, -9.2, 46, .9); C.restore();
    lamp(20, -11.5, '#d8fff0');
    paint(o, o.tp.turret, -20.5, -15, TF);
    C.strokeStyle = '#d4dcf2'; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-13, -20.5); C.lineTo(-13, -27.5); C.stroke();   // 레이더 기둥
    if (on) glow(-13, -29, 13, k.acc, .3 + .3 * pu);
    C.beginPath(); C.ellipse(-13, -29, 2 + 6.5 * Math.abs(Math.cos(ph)), 3.6, -.35, 0, 7);   // 접시 (돌면서 폭이 변해요)
    C.fillStyle = on ? lg(-33, -25, [[0, '#f4fffb'], [1, k.acc]]) : lg(-33, -25, [[0, '#cfd8e6'], [1, '#5b6785']]); C.fill(); C.lineWidth = .9; C.strokeStyle = on ? k.acc : '#8793ad'; C.stroke();
    C.fillStyle = on ? '#ffffff' : '#7c88a4'; C.beginPath(); C.arc(-13, -29, 1.3, 0, 7); C.fill();
  },
  basic(o) {
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.strokeStyle = shade(o.col, -.55); C.lineWidth = 1; C.beginPath(); C.moveTo(-8, -15); C.lineTo(-8, -8); C.moveTo(4, -15); C.lineTo(4, -8); C.stroke();
    lamp(20, -11.5);
    paint(o, o.tp.turret, -24.5, -15.5, TF);
    rr(-6, -27, 6.5, 2.8, 1); C.fillStyle = shade(o.col, -.25); C.fill(); C.stroke();   // 해치
    rr(5.2, -22.6, 5, 6.2, 1.5); C.fillStyle = shade(o.col, -.3); C.fill(); C.stroke();   // 포방패
    C.strokeStyle = '#d4dcf2'; C.lineWidth = .9; C.beginPath(); C.moveTo(-9, -24.5); C.lineTo(-12, -35); C.stroke();   // 안테나
    beacon(o, -12, -35, o.col);
  },
  incendiary(o) {
    const k = o.k;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    [[-22, -21.5, 8.5, 6.5, 3.2], [-14, -20, 6.5, 5, 2.4]].forEach(([x, y, w, h, r]) => {   // 등에 진 연료통
      rr(x, y, w, h, r); C.fillStyle = lg(y, y + h, [[0, '#ff9a5a'], [.5, '#d2491a'], [1, '#5a1c0c']]); C.fill(); C.lineWidth = 1; C.strokeStyle = '#ffd0a0'; C.stroke();
      C.fillStyle = '#2a1410'; C.fillRect(x + w * .45, y, 1.2, h);
    });
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.save(); C.clip(o.tp.hull);   // 차체 옆면 불꽃 무늬
    [-15, -5, 5, 15].forEach(x => { C.fillStyle = k.acc; flame(x, -7, 4.2); C.fill(); C.fillStyle = k.acc2; flame(x, -7, 2.2); C.fill(); });
    C.restore();
    lamp(20, -11.5, '#ffb060');
    paint(o, o.tp.turret, -26, -15.5, TF);
    C.fillStyle = '#2a1410'; C.fillRect(-5, -22.2, 9, 1.6); C.fillRect(-5, -19.4, 9, 1.6);   // 포탑 환기구
    glow(-.5, -20.5, 7, k.acc, .3 + .15 * Math.sin(o.now / 150));
    C.save(); C.globalCompositeOperation = 'lighter';   // 연료통에서 올라오는 불똥
    for (let n = 0; n < 4; n++) {
      const u = (o.now / 900 + n / 4) % 1;
      C.fillStyle = rgba(k.acc, (1 - u) * .9); C.beginPath(); C.arc(-17 + Math.sin(u * 7 + n * 2) * 3.5, -22 - u * 16, 1.6 * (1 - u) + .3, 0, 7); C.fill();
    }
    C.restore();
  },
  cluster(o) {
    const k = o.k;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.save(); C.clip(o.tp.hull);   // 경고 줄무늬
    for (let x = -26; x < 22; x += 8) { C.fillStyle = k.acc; C.fill(poly([[x, -7], [x + 4, -7], [x + 8, -11.5], [x + 4, -11.5]])); }
    C.restore();
    lamp(20, -11.5);
    paint(o, o.tp.turret, -25, -15.5, TF);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {   // 탄약 칸 8개 (집속탄 8발)
      C.beginPath(); C.arc(-8.2 + c * 6, -23 + r * 4.6, 1.7, 0, 7); C.fillStyle = '#10131f'; C.fill(); C.lineWidth = .9; C.strokeStyle = k.acc; C.stroke();
    }
    rr(-11, -27.2, 5, 2.4, 1); C.fillStyle = shade(o.col, -.25); C.fill(); C.lineWidth = 1.1; C.strokeStyle = o.lite; C.stroke();
    beacon(o, 9, -27, k.acc);
  },
  homing(o) {
    const k = o.k, mx = -2;
    C.strokeStyle = '#d4dcf2'; C.lineWidth = .9; C.beginPath(); C.moveTo(-16, -14.5); C.lineTo(-19, -25); C.stroke();   // 뒤 안테나
    beacon(o, -19, -25, k.acc);
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -14.5, -7, HF);
    const ln = new Path2D(); ln.moveTo(-19, -11); ln.lineTo(6, -11); ln.lineTo(20, -8.8);   // 청록 발광 라인
    C.strokeStyle = k.acc; C.lineWidth = 1.1; C.stroke(ln);
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(k.acc, .3); C.lineWidth = 3; C.stroke(ln); C.restore();
    lamp(21, -10, k.acc);
    paint(o, o.tp.turret, -20.5, -14.5, TF);
    const s = Math.cos(o.now / 520 + o.i);   // 돌아가는 레이더 접시
    C.strokeStyle = '#d4dcf2'; C.lineWidth = 1; C.beginPath(); C.moveTo(mx, -20.5); C.lineTo(mx, -25); C.stroke();
    C.save(); C.translate(mx, -27); C.rotate(-.35);
    C.beginPath(); C.ellipse(0, 0, 1.2 + 5.2 * Math.abs(s), 3.2, 0, 0, 7); C.fillStyle = '#c8d4ee'; C.fill(); C.lineWidth = .9; C.strokeStyle = o.edge; C.stroke();
    C.restore();
    const u = (o.now / 900 + o.i * .3) % 1;   // 퍼져나가는 탐색 전파
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(k.acc, .45 * (1 - u)); C.lineWidth = 1;
    C.beginPath(); C.arc(mx, -27, 4 + u * 12, Math.PI * 1.1, Math.PI * 1.9); C.stroke(); C.restore();
  },
  explosive(o) {   // 바퀴 없는 고정 포대: 땅에 박은 받침판 + 앞뒤 버팀다리(스페이드) + 등 뒤 포탄 랙
    const k = o.k;
    [[[-22, -5], [-31, 2.2], [-26.5, 2.2], [-15, -5]], [[22, -5], [31, 2.2], [26.5, 2.2], [15, -5]]].forEach(pts => {   // 버팀다리: 땅에 비스듬히 박혀요
      const leg = poly(pts); C.fillStyle = lg(-5, 2, [[0, '#7d87a6'], [1, '#2a3045']]); C.fill(leg); C.lineWidth = 1.2; C.strokeStyle = o.edge; C.stroke(leg);
    });
    const base = poly([[-26, 0], [-22, -7], [22, -7], [26, 0]]);   // 받침판 (바퀴·궤도 없음)
    C.fillStyle = lg(-7, 0, [[0, '#6b7390'], [1, '#232839']]); C.fill(base); C.lineWidth = 1.3; C.strokeStyle = o.edge; C.stroke(base);
    C.fillStyle = k.acc; C.fillRect(-17, -4.4, 6, 1.6); C.fillRect(-5, -4.4, 6, 1.6); C.fillRect(7, -4.4, 6, 1.6);   // 경고 줄무늬
    for (let n = 0; n < 3; n++) {   // 등 뒤 포탄 랙: 세워 둔 고폭탄 3발
      const x = -24 + n * 4.6;
      rr(x, -20.5, 3.4, 8, 1.2); C.fillStyle = '#c9d0e4'; C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
      C.fillStyle = k.acc; C.beginPath(); C.moveTo(x, -20.5); C.quadraticCurveTo(x + 1.7, -24.5, x + 3.4, -20.5); C.closePath(); C.fill();
      C.fillStyle = k.acc2; C.fillRect(x, -16.8, 3.4, 1.1);
    }
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.strokeStyle = shade(o.col, -.55); C.lineWidth = 1; C.beginPath(); C.moveTo(-8, -15); C.lineTo(-8, -8); C.moveTo(5, -15); C.lineTo(5, -8); C.stroke();
    lamp(17, -11.5, '#ffe08a');
    paint(o, o.tp.turret, -21, -15.5, TF);
    rr(5.5, -23, 5.5, 7.6, 1.6); C.fillStyle = shade(o.col, -.3); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();   // 두꺼운 포방패
    rr(-6, -23.6, 6.5, 2.6, 1); C.fillStyle = shade(o.col, -.25); C.fill(); C.stroke();   // 해치
    C.strokeStyle = '#d4dcf2'; C.lineWidth = .9; C.beginPath(); C.moveTo(-2, -23.6); C.lineTo(-3, -33); C.stroke();   // 안테나
    beacon(o, -3, -33, k.acc);
  },
  heavy(o) {
    const k = o.k;
    rr(-21, -25, 4.4, 9, 1); C.fillStyle = '#1b2030'; C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();   // 배기관
    for (let n = 0; n < 2; n++) {   // 검은 연기
      const u = (o.now / 800 + n / 2) % 1;
      C.fillStyle = `rgba(150,155,175,${.35 * (1 - u)})`; C.beginPath(); C.arc(-18.8 + Math.sin(u * 6 + n) * 2, -26 - u * 12, 1.8 + u * 3, 0, 7); C.fill();
    }
    tracks(o, -24, 48, 10, 4.5, [-18, -9, 0, 9, 18]);
    paint(o, o.tp.hull, -17, -7, HF);
    [-23, -12, -1, 10].forEach(x => {   // 측면 장갑 스커트 + 리벳
      rr(x, -11.5, 10.4, 8, 1.5); C.fillStyle = lg(-11.5, -3.5, [[0, '#a3adc6'], [.5, '#6d7791'], [1, '#383f55']]); C.fill(); C.lineWidth = 1; C.strokeStyle = '#d5dcee'; C.stroke();
      C.fillStyle = '#e7ecf8'; [[1.4, -10], [8, -10], [1.4, -5.4], [8, -5.4]].forEach(([dx, y]) => C.fillRect(x + dx, y, 1, 1));
    });
    C.strokeStyle = k.acc; C.lineWidth = 1.2; C.beginPath(); C.moveTo(-22, -13.8); C.lineTo(18, -13.8); C.stroke();   // 황동 띠
    lamp(21.5, -14, '#ffd98a');
    paint(o, o.tp.turret, -27, -17, TF);
    C.strokeStyle = shade(o.col, -.55); C.lineWidth = 1; C.beginPath(); C.moveTo(-7, -26); C.lineTo(-7, -17.5); C.stroke();
    C.fillStyle = k.acc; [-3, 2, 7].forEach(x => { C.beginPath(); C.arc(x, -24.8, .85, 0, 7); C.fill(); });   // 리벳
    rr(-5, -29.4, 8, 2.6, 1); C.fillStyle = shade(o.col, -.25); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();
  },
  pierce(o) {
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 260 + o.i), fin = poly([[-21, -13], [-25, -25], [-14, -14]]);
    C.fillStyle = shade(o.col, -.2); C.fill(fin); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke(fin);   // 꼬리 날개
    tracks(o, -23, 46, 7.5, 3.7, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -14, -7, HF);
    C.strokeStyle = k.acc2; C.lineWidth = 1; C.beginPath(); C.moveTo(-18, -11.2); C.lineTo(15, -11.2); C.stroke();   // 은색 줄
    const nose = poly([[22, -11.5], [30, -8.2], [22, -7.2]]);   // 차체 앞 스파이크
    C.fillStyle = k.acc2; C.fill(nose); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke(nose);
    paint(o, o.tp.turret, -20.5, -14, TF);
    rr(1.5, -19.2, 9, 2.4, 1.2); C.fillStyle = '#10131f'; C.fill();   // 붉은 스코프 눈
    glow(8, -18, 6, k.acc, .6 * pu); C.fillStyle = rgba(k.acc, .6 + .4 * pu); C.fillRect(5, -18.8, 5, 1.2);
  },
  sniper(o) {
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 300 + o.i);
    tracks(o, -23, 46, 7, 3.5, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -13, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc2; [[-15, -10.5, 3.2], [-6, -8.8, 2.4], [5, -11, 3.4], [14, -9, 2.4]].forEach(([x, y, r]) => { C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); }); C.restore();   // 위장 무늬
    C.strokeStyle = k.acc; C.lineWidth = 1; C.beginPath(); C.moveTo(-18, -13); C.lineTo(-18, -25); C.stroke();   // 안테나
    beacon(o, -18, -25.5, k.acc);
    lamp(20, -10.5, '#e6d2ff');
    paint(o, o.tp.turret, -19.5, -13, TF);
    glow(3, -16, 6, k.acc, .45 * pu); C.fillStyle = rgba(k.acc, .6 + .4 * pu); C.fillRect(0, -16.6, 5, 1.2);   // 포탑 눈
  },
  bumper(o) {
    const k = o.k, bn = Math.abs(Math.sin(o.now / 320 + o.i * 1.7));
    C.strokeStyle = k.acc2; C.lineWidth = 1.6; C.beginPath(); C.moveTo(-21, -15); for (let n = 0, s = -1; n < 6; n++, s = -s) C.lineTo(-21 + s * 3.2 + 3.2, -17 - n * 2.4); C.stroke();   // 등 뒤 스프링
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc; C.fillRect(-23, -11.6, 46, 2.2); C.fillStyle = k.acc2; for (let x = -19; x < 22; x += 8) { C.beginPath(); C.arc(x + 1.5, -10.5, 1.5, 0, 7); C.fill(); } C.restore();
    lamp(20, -11.5, '#d8ffc8');
    paint(o, o.tp.turret, -24.5, -15.5, TF);
    rr(5.2, -22.6, 5, 6.2, 1.5); C.fillStyle = shade(o.col, -.3); C.fill(); C.stroke();
    const by = -30 - bn * 3.2, bg = C.createRadialGradient(-5.8, by - 1.5, .6, -5, by, 4.6);   // 머리 위에서 통통 튀는 공
    bg.addColorStop(0, '#fff'); bg.addColorStop(.4, k.acc2); bg.addColorStop(1, '#b0328a');
    C.fillStyle = bg; C.beginPath(); C.arc(-5, by, 4, 0, 7); C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
  },
  carpet(o) {
    const k = o.k;
    for (let n = 0; n < 3; n++) {   // 등에 진 미사일 3발 (끝이 붉은 탄두)
      const mx = -21 + n * 6.2, my = -19 - n * 1.2;
      rr(mx - 2, my - 11, 4, 11, 1.4); C.fillStyle = lg(my - 11, my, [[0, '#f3f6ff'], [.5, '#aab4cc'], [1, '#5a6580']]); C.fill(); C.lineWidth = .8; C.strokeStyle = o.edge; C.stroke();
      C.fillStyle = k.acc; C.beginPath(); C.moveTo(mx - 2, my - 11); C.lineTo(mx, my - 15.5); C.lineTo(mx + 2, my - 11); C.closePath(); C.fill();
      C.fillStyle = k.acc; C.fillRect(mx - 3.4, my - 2.6, 1.4, 2.6); C.fillRect(mx + 2, my - 2.6, 1.4, 2.6);
    }
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc; C.fillRect(-23, -11.6, 46, 2.2); C.fillStyle = k.acc2; for (let x = -20; x < 22; x += 8) C.fillRect(x, -11.6, 3, 2.2); C.restore();
    lamp(20, -11.8, '#ffb090');
    paint(o, o.tp.turret, -20.5, -15, TF);
    rr(2, -19, 5, 2.6, 1); C.fillStyle = shade(o.col, -.3); C.fill(); C.stroke();
    beacon(o, 6, -23.5, k.acc);
  },
  laser(o) {
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 220 + o.i);
    [-14, 14].forEach(x => glow(x, -1, 9, k.acc, .5 * pu));   // 추진기 빛
    rr(-21, -10.5, 42, 5.5, 2.7); C.fillStyle = '#0c0f19'; C.fill(); C.lineWidth = 1.3; C.strokeStyle = o.edge; C.stroke();   // 부유 받침
    [-14, 14].forEach(x => {
      rr(x - 4.5, -6, 9, 5, 2); C.fillStyle = '#171c2b'; C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();
      C.fillStyle = rgba(k.acc, .5 + .4 * pu); C.fillRect(x - 3, -2, 6, 1.2);
    });
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(k.acc, .1 + .25 * pu); C.lineWidth = 1.5; C.beginPath(); C.moveTo(-18, -.6); C.lineTo(18, -.6); C.stroke(); C.restore();
    paint(o, o.tp.hull, -15, -10, [.5, .15, -.35]);
    const ln = new Path2D(); ln.moveTo(-16, -12.5); ln.lineTo(-7, -12.5); ln.lineTo(-4, -10.6); ln.lineTo(9, -10.6); ln.lineTo(13, -13);   // 회로 무늬
    C.strokeStyle = k.acc; C.lineWidth = 1; C.stroke(ln);
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(k.acc, .15 + .2 * pu); C.lineWidth = 3; C.stroke(ln); C.restore();
    lamp(18.5, -12.5, '#c8fbff');
    paint(o, o.tp.turret, -22, -15, TF);
    glow(-1, -18.5, 9, k.acc, .55 * pu);   // 에너지 코어
    C.fillStyle = '#ffffff'; C.beginPath(); C.arc(-1, -18.5, 1.9 + .6 * pu, 0, 7); C.fill();
    C.lineWidth = 1; C.strokeStyle = rgba(k.acc, .9); C.beginPath(); C.arc(-1, -18.5, 3.6, 0, 7); C.stroke();
    const cx = -9, cy = -30 + Math.sin(o.now / 420 + o.i) * 1.6, cr = poly([[cx, cy - 3.6], [cx + 2.4, cy], [cx, cy + 3.6], [cx - 2.4, cy]]);   // 떠다니는 수정
    glow(cx, cy, 8, k.acc2, .4 + .2 * pu);
    C.fillStyle = k.acc2; C.fill(cr); C.lineWidth = .8; C.strokeStyle = '#ffffff'; C.stroke(cr);
  },
  rail(o) {
    const k = o.k, ch = o.charge || 0, e = Math.min(1, ch / 3), pu = .6 + .4 * Math.sin(o.now / 200 + o.i);
    tracks(o, -23, 46, 7.5, 3.7, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -14, -7, HF);
    C.strokeStyle = rgba(k.acc, .5 + .5 * e); C.lineWidth = 1.2; C.beginPath(); C.moveTo(-19, -10.5); C.lineTo(20, -10.5); C.stroke();   // 전력선
    lamp(20, -11, '#bcd0ff');
    rr(-24, -24, 11, 10, 1.5); C.fillStyle = '#10142a'; C.fill(); C.lineWidth = 1; C.strokeStyle = o.edge; C.stroke();   // 등 뒤 축전기 3칸: 충전한 만큼 켜져요
    for (let n = 0; n < 3; n++) { const on = ch > n; if (on) glow(-21.5 + n * 3.4, -19, 4.5, k.acc2, .5 * pu + .2); C.fillStyle = on ? k.acc2 : '#2a3158'; C.fillRect(-23 + n * 3.4, -22.6, 2.4, 7.2); }
    paint(o, o.tp.turret, -19.5, -14, TF);
    glow(3, -17, 6, k.acc, (.25 + .5 * e) * pu); C.fillStyle = rgba(k.acc, .55 + .45 * pu); C.fillRect(0, -17.6, 6, 1.2);
    if (e > 0) {   // 충전된 만큼 차체 위로 푸른 전기 아크
      C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba('#cfe0ff', .35 + .5 * e); C.lineWidth = 1; C.lineJoin = 'round';
      for (let n = 0; n < ch; n++) { const sx = -10 + n * 9, ph = o.now / 45 + n * 7; C.beginPath(); C.moveTo(sx, -14); for (let j = 1; j <= 4; j++) C.lineTo(sx + j * 2.2 + Math.sin(ph + j * 2.3) * 2.2, -14 - j * 2.1 - Math.cos(ph * 1.3 + j) * 1.2); C.stroke(); }
      C.restore();
    }
  },
  gravity(o) {
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 260 + o.i), t = o.now / 700 + o.i;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15.5, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc2; C.fillRect(-23, -12, 46, 2.4); C.fillStyle = k.acc; for (let x = -19; x < 22; x += 9) C.fillRect(x, -12, 3.6, 2.4); C.restore();   // 보랏빛 줄무늬
    lamp(20, -11.5, '#e8c8ff');
    paint(o, o.tp.turret, -27, -15.5, TF);
    const bx = -3, by = -33 + Math.sin(o.now / 500 + o.i) * 1.2;   // 머리 위에 떠 있는 작은 블랙홀: 검은 구 + 기울어진 링 + 궤도를 도는 점
    glow(bx, by, 11, k.acc, .35 + .25 * pu);
    C.fillStyle = '#05020b'; C.beginPath(); C.arc(bx, by, 3.6, 0, 7); C.fill(); C.lineWidth = .9; C.strokeStyle = rgba('#e0a8ff', .8); C.stroke();
    C.save(); C.translate(bx, by); C.rotate(-.3); C.strokeStyle = rgba(k.acc, .85); C.lineWidth = 1; C.beginPath(); C.ellipse(0, 0, 8, 2.6, 0, 0, 7); C.stroke();
    C.fillStyle = '#fff'; C.beginPath(); C.arc(Math.cos(t * 3) * 8, Math.sin(t * 3) * 2.6, 1, 0, 7); C.fill(); C.restore();
  },
  electro(o) {
    const k = o.k, pu = .6 + .4 * Math.sin(o.now / 150 + o.i);
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -14.5, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = '#10142a'; C.fillRect(-23, -12.6, 46, 3.2);   // 번개 무늬 띠
    C.strokeStyle = k.acc; C.lineWidth = 1.2; C.beginPath(); C.moveTo(-23, -11); for (let x = -23, up = 1; x < 24; x += 5, up = -up) C.lineTo(x + 5, up > 0 ? -12.2 : -9.8); C.stroke(); C.restore();
    lamp(20, -11, '#f2ffb0');
    paint(o, o.tp.turret, -19.5, -14.5, TF);
    const cx = -3;   // 등 위 테슬라 코일: 기둥 + 고리 3개 + 꼭대기 구
    C.fillStyle = '#2a3158'; C.fillRect(cx - 1.3, -33, 2.6, 14);
    [[-22.5, 6.2], [-26.5, 5], [-30.2, 3.8]].forEach(([y, rx]) => { C.beginPath(); C.ellipse(cx, y, rx, 1.9, 0, 0, 7); C.fillStyle = lg(y - 2, y + 2, [[0, '#f0f4ff'], [.5, '#8d99b8'], [1, '#3a4260']]); C.fill(); C.lineWidth = .9; C.strokeStyle = k.acc; C.stroke(); });
    glow(cx, -35.5, 12, k.acc, .35 + .3 * pu);
    C.fillStyle = '#f6ffd0'; C.beginPath(); C.arc(cx, -35.5, 3.2, 0, 7); C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();
    C.save(); C.globalCompositeOperation = 'lighter'; C.lineWidth = 1; C.lineJoin = 'round';   // 꼭대기에서 사방으로 튀는 스파크
    for (let n = 0; n < 3; n++) { const a = Math.random() * 6.28, L = 6 + Math.random() * 7; C.strokeStyle = rgba(n ? k.acc2 : k.acc, .5 + .4 * pu); C.beginPath(); C.moveTo(cx, -35.5); C.lineTo(cx + Math.cos(a) * L * .5 + (Math.random() - .5) * 3, -35.5 + Math.sin(a) * L * .5); C.lineTo(cx + Math.cos(a) * L, -35.5 + Math.sin(a) * L); C.stroke(); }
    C.restore();
    for (let n = 0; n < 2; n++) { C.fillStyle = '#10142a'; C.fillRect(-20 + n * 5.5, -19.5, 4.5, 5.2); C.fillStyle = rgba(k.acc, .5 + .5 * pu); C.fillRect(-19.3 + n * 5.5, -18.8, 3.1, 3.8); }   // 등 뒤 축전기
  },
  grinder(o) {
    const k = o.k, ph = o.now / 220 + o.i;
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = '#14161f'; C.fillRect(-23, -12.4, 46, 2.8); C.fillStyle = k.acc2;   // 경고 줄무늬
    for (let x = -24; x < 24; x += 7) { C.beginPath(); C.moveTo(x, -9.6); C.lineTo(x + 3.5, -9.6); C.lineTo(x + 5.5, -12.4); C.lineTo(x + 2, -12.4); C.closePath(); C.fill(); }
    C.restore();
    lamp(20, -11.5, '#ffd0a0');
    paint(o, o.tp.turret, -20.5, -15, TF);
    rr(-21, -22.5, 3.2, 7.5, 1); C.fillStyle = '#3a4260'; C.fill(); C.lineWidth = .9; C.strokeStyle = o.edge; C.stroke();   // 배기관
    sawP(C, -7, -25, 4.8, 10, ph, 2.1); C.fillStyle = lg(-31, -19, [[0, '#e3e9f6'], [.5, '#8b97b3'], [1, '#444d68']]); C.fill(); C.lineWidth = .8; C.strokeStyle = '#1d2236'; C.stroke();   // 등 위에서 천천히 도는 톱니바퀴
    C.fillStyle = k.acc2; C.beginPath(); C.arc(-7, -25, 1.8, 0, 7); C.fill();
  },
  frost(o) {
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 300 + o.i);
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    [[-20.5, 5, 11], [-15.5, 5.6, 15.5], [-23, 3.4, 7]].forEach(([x, w, h]) => {   // 등 위 얼음 결정 (차체 뒤에 먼저)
      C.beginPath(); C.moveTo(x - w / 2, -14.5); C.lineTo(x - w * .15, -14.5 - h); C.lineTo(x + w / 2, -14.5); C.closePath();
      C.fillStyle = lg(-14.5 - h, -14.5, [[0, '#ffffff'], [.6, '#a8e0ff'], [1, '#4f8fd0']]); C.fill(); C.lineWidth = .9; C.strokeStyle = '#eaffff'; C.stroke();
    });
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull);   // 차체 윗선에 서리 + 눈꽃 문양
    C.fillStyle = 'rgba(236,251,255,.9)'; for (let x = -24; x < 22; x += 6) { C.beginPath(); C.moveTo(x, -15.5); C.lineTo(x + 6, -15.5); C.lineTo(x + 3, -15.5 + 2.6 + ((x * 7) & 3)); C.closePath(); C.fill(); }
    C.strokeStyle = k.acc; C.lineWidth = 1; C.lineCap = 'round'; C.beginPath();
    for (let a = 0; a < 3; a++) { const r = a * Math.PI / 3; C.moveTo(6 + Math.cos(r) * 4.2, -10.6 + Math.sin(r) * 4.2); C.lineTo(6 - Math.cos(r) * 4.2, -10.6 - Math.sin(r) * 4.2); }
    C.stroke(); C.restore();
    lamp(20, -11.5, '#cfeeff');
    paint(o, o.tp.turret, -20.5, -15, TF);
    glow(-1, -18, 7, k.acc, .2 + .12 * pu);
    C.save(); C.globalCompositeOperation = 'lighter';   // 결정에서 흘러내리는 냉기
    for (let n = 0; n < 4; n++) { const u = (o.now / 1200 + n / 4) % 1; C.fillStyle = rgba(k.acc, (1 - u) * .55); C.beginPath(); C.arc(-17 + Math.sin(u * 6 + n * 2) * 4, -18 + u * 12, 1.5 * (1 - u) + .4, 0, 7); C.fill(); }
    C.restore();
  },
  water(o) {
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 300 + o.i);
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    rr(-24, -28, 13, 13.5, 3); C.fillStyle = 'rgba(190,236,255,.22)'; C.fill();   // 등 위 물통 (출렁이는 물)
    C.save(); rr(-24, -28, 13, 13.5, 3); C.clip();
    const wy = -23 + Math.sin(o.now / 280 + o.i) * 1.4; C.fillStyle = lg(-24, -14.5, [[0, '#8fdcff'], [1, '#1f78d1']]); C.fillRect(-25, wy, 15, 15);
    C.fillStyle = 'rgba(255,255,255,.7)'; C.beginPath(); C.arc(-19 + Math.sin(o.now / 500 + o.i) * 2, wy + 4 + (o.now / 90 % 6), 1, 0, 7); C.fill();
    C.restore();
    rr(-24, -28, 13, 13.5, 3); C.lineWidth = 1; C.strokeStyle = '#d6f4ff'; C.stroke();
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull); C.fillStyle = k.acc; C.fillRect(-23, -11.6, 46, 2.2); C.fillStyle = k.acc2;
    for (let x = -17; x < 22; x += 8) { C.beginPath(); C.moveTo(x, -12.4); C.quadraticCurveTo(x + 2.2, -9.4, x, -8.2); C.quadraticCurveTo(x - 2.2, -9.4, x, -12.4); C.fill(); }   // 물방울 문양
    C.restore();
    lamp(20, -11.5, '#d8f6ff');
    paint(o, o.tp.turret, -20.5, -15, TF);
    glow(-1, -18, 7, k.acc, .18 + .12 * pu);
  },
  vampire(o) {
    const k = o.k, pu = .5 + .5 * Math.sin(o.now / 420 + o.i);
    tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
    const fl = Math.sin(o.now / 500 + o.i) * 1.8;   // 등 뒤로 펼쳐진 박쥐 날개 두 장 (뒤쪽은 작고 어둡게, 살짝 펄럭여요)
    [[.62, 4, 1, '#8a1535'], [.9, 0, 0, '#e0244c']].forEach(([sc, dx, dy, c0]) => {
      C.save(); C.translate(-9 + dx, -15.5 + dy); C.scale(sc, sc);
      C.beginPath(); C.moveTo(0, 0); C.lineTo(-6, -22 + fl); C.quadraticCurveTo(-12, -14 + fl * .7, -20, -18 + fl * .8); C.quadraticCurveTo(-16, -11 + fl * .4, -24, -8 + fl * .3); C.quadraticCurveTo(-15, -6, -8, -1); C.closePath();
      C.fillStyle = lg(-22, 0, [[0, c0], [1, '#4a0c22']]); C.fill(); C.lineWidth = 1.2; C.strokeStyle = '#ffc0cc'; C.stroke();
      C.lineWidth = .9; C.beginPath(); C.moveTo(0, 0); C.lineTo(-20, -18 + fl * .8); C.moveTo(0, 0); C.lineTo(-24, -8 + fl * .3); C.stroke();   // 날개 뼈대
      C.restore();
    });
    paint(o, o.tp.hull, -15, -7, HF);
    C.save(); C.clip(o.tp.hull);   // 차체에 핏빛 띠 + 핏방울
    C.fillStyle = k.acc2; C.fillRect(-23, -12.4, 46, 2.8);
    C.fillStyle = k.acc; for (let x = -20; x < 22; x += 8) { C.beginPath(); C.moveTo(x - 2, -12.4); C.lineTo(x + 2, -12.4); C.lineTo(x, -8 - ((x * 5) & 3)); C.closePath(); C.fill(); }
    C.restore();
    lamp(20, -11.5, '#ff8aa0');
    paint(o, o.tp.turret, -20.5, -15, TF);
    C.fillStyle = '#3a0f1e'; C.beginPath(); C.arc(-1, -17.8, 3.2, 0, 7); C.fill(); C.lineWidth = 1; C.strokeStyle = k.acc; C.stroke();   // 포탑의 붉은 눈
    glow(-1, -17.8, 8, k.acc, .25 + .2 * pu);
    C.fillStyle = '#fff6f0'; C.beginPath(); C.moveTo(-2.4, -16.6); C.lineTo(-1.6, -14.6); C.lineTo(-.8, -16.6); C.fill();
    C.beginPath(); C.moveTo(.8, -16.6); C.lineTo(1.6, -14.6); C.lineTo(2.4, -16.6); C.fill();
  },
};
// ===== 👑 보스 전용 탱크 (어드벤처 · 보스마다 고유한 차체·포신) =====
Object.assign(TK, {
  b_grove: { acc: '#9dff6a', acc2: '#ffe08a' }, b_sand: { acc: '#ffc24d', acc2: '#ff6a3d' }, b_glacier: { acc: '#c8f2ff', acc2: '#7fd0ff' }, b_flame: { acc: '#ff8a2a', acc2: '#ffe14a' },
  b_storm: { acc: '#7df3ff', acc2: '#e8fdff' }, b_steel: { acc: '#ff4d4d', acc2: '#dfe6f5' }, b_abyss: { acc: '#c39bff', acc2: '#ff7ad9' }, b_reaper: { acc: '#ff9ae6', acc2: '#fff3c8' },
});
Object.assign(TPK, {
  b_grove: { hull: new Path2D('M-23 -7L-23 -12C-20 -16 -12 -17 0 -17C12 -17 20 -16 23 -12L23 -7Z'), turret: new Path2D('M-13 -16C-15 -24 -8 -29 0 -29C9 -29 15 -24 13 -16Z') },
  b_sand: { hull: poly([[-24, -7], [-22, -12], [-16, -15], [-6, -16.5], [6, -16.5], [16, -15], [24, -11], [25, -7]]), turret: poly([[-11, -16], [-8, -22], [0, -24], [8, -22], [11, -16]]) },
  b_glacier: { hull: poly([[-24, -7], [-24, -14], [-18, -17], [17, -17], [24, -13], [24, -7]]), turret: poly([[-13, -17], [-10, -24], [-3, -27], [6, -26], [12, -22], [13, -17]]) },
  b_flame: { hull: poly([[-23, -7], [-23, -12], [-18, -16.5], [16, -16.5], [24, -11], [24, -7]]), turret: poly([[-12, -16.5], [-10, -23], [-4, -26], [6, -26], [12, -22], [13, -16.5]]) },
  b_storm: { hull: poly([[-25, -7], [-23, -13], [-14, -15.5], [14, -15.5], [22, -13], [27, -9], [25, -7]]), turret: poly([[-12, -15.5], [-10, -21], [6, -21], [11, -15.5]]) },
  b_steel: { hull: poly([[-25, -7], [-25, -15], [-20, -18], [19, -18], [25, -14], [25, -7]]), turret: poly([[-15, -18], [-15, -26], [-10, -29], [10, -29], [15, -25], [15, -18]]) },
  b_abyss: { hull: new Path2D('M-23 -7L-22 -12L-14 -16L14 -16L22 -12L23 -7Z'), turret: new Path2D('M-10 -16C-10 -27 10 -27 10 -16Z') },
  b_reaper: { hull: new Path2D('M-23 -7C-24 -13 -16 -17 -4 -17L12 -17C19 -16 23 -12 23 -7Z'), turret: new Path2D('M-11 -16C-13 -22 -8 -29 -1 -30C6 -30 11 -24 10 -16Z') },
});
const BSH = (path, y0, y1, stops, edge, w = 1.3) => { C.fillStyle = lg(y0, y1, stops); C.fill(path); if (edge) { C.lineWidth = w; C.strokeStyle = edge; C.stroke(path); } };
Object.assign(BODY, {
  b_grove(o) {   // 🌳 숲의 수호자: 이끼 낀 나무 차체 · 잎이 무성한 포탑 · 덩굴 · 초록 눈빛
    tracks(o, -24, 48, 9, 4.5, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -17, -7, [[0, '#7a5a34'], [.5, '#5a3e22'], [1, '#2e1e10']], '#1c1208');
    C.strokeStyle = 'rgba(30,18,8,.6)'; C.lineWidth = .8; for (let k = -18; k < 20; k += 5) { C.beginPath(); C.moveTo(k, -16); C.quadraticCurveTo(k + 2, -12, k - 1, -7.5); C.stroke(); }   // 나뭇결
    C.fillStyle = '#4fa83a'; for (let k = -20; k < 22; k += 3.2) { C.beginPath(); C.arc(k, -16.4 + Math.sin(k) * .6, 1.9, 0, 7); C.fill(); }   // 이끼
    C.strokeStyle = '#3c8a2c'; C.lineWidth = 1.2; C.beginPath(); C.moveTo(-20, -9); C.bezierCurveTo(-12, -14, -4, -8, 4, -12); C.bezierCurveTo(10, -15, 16, -9, 21, -12); C.stroke();   // 덩굴
    for (let k = 0; k < 6; k++) { const x = -18 + k * 7.5; C.fillStyle = '#6fd24a'; C.beginPath(); C.ellipse(x, -11 + (k % 2) * 2, 1.8, 1, k, 0, 7); C.fill(); }
    BSH(o.tp.turret, -29, -16, [[0, '#86e05a'], [.55, '#3f9a32'], [1, '#1f5a1a']], '#123a10');
    for (let k = 0; k < 9; k++) { const a = -Math.PI + k * Math.PI / 8, x = Math.cos(a) * 11, y = -21 + Math.sin(a) * 7.5; C.fillStyle = k % 2 ? '#5cc244' : '#7ee85a'; C.beginPath(); C.arc(x, y, 3.2, 0, 7); C.fill(); }   // 잎 뭉치
    const bl = .6 + .4 * Math.sin(o.now / 500); glow(-4, -21, 9, '#b4ff6a', .5 * bl); glow(4, -21, 9, '#b4ff6a', .5 * bl);
    C.fillStyle = '#e8ffb0'; C.beginPath(); C.ellipse(-4, -21, 1.8, 1.1, 0, 0, 7); C.ellipse(4, -21, 1.8, 1.1, 0, 0, 7); C.fill();   // 눈빛
    C.fillStyle = '#ffd86a'; [[-8, -26], [7, -27], [0, -29.5]].forEach(([x, y]) => { C.beginPath(); C.arc(x, y, 1.2, 0, 7); C.fill(); });   // 꽃
  },
  b_sand(o) {   // 🦂 모래 폭군: 마디진 전갈 등껍질 · 앞쪽 집게 · 붉은 눈
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    C.fillStyle = '#3a2410'; C.beginPath(); C.moveTo(20, -10); C.lineTo(29, -13); C.lineTo(31, -9); C.lineTo(27, -8); C.lineTo(30, -6); C.lineTo(24, -6); C.closePath(); C.fill();   // 집게
    C.fillStyle = '#c8862e'; C.beginPath(); C.moveTo(21, -10.4); C.lineTo(28.5, -12.6); C.lineTo(30, -9.4); C.lineTo(26, -8.6); C.closePath(); C.fill();
    BSH(o.tp.hull, -16.5, -7, [[0, '#f0b04a'], [.5, '#b8742a'], [1, '#5a3412']], '#3a200a');
    C.strokeStyle = 'rgba(70,35,10,.75)'; C.lineWidth = 1.1; for (let k = -16; k <= 16; k += 6.4) { C.beginPath(); C.moveTo(k, -16.3); C.quadraticCurveTo(k + 2.5, -12, k, -7.4); C.stroke(); }   // 마디
    C.fillStyle = 'rgba(255,230,160,.45)'; C.fillRect(-14, -15.6, 26, 1.2);
    BSH(o.tp.turret, -24, -16, [[0, '#ffd070'], [.6, '#c47e2c'], [1, '#6a3c14']], '#3a200a');
    C.fillStyle = '#ff3b2a'; glow(-2.5, -20, 6, '#ff4a2a', .6); glow(3, -20, 6, '#ff4a2a', .6); [-4, -1, 2, 5].forEach((x, k) => { C.beginPath(); C.arc(x, -20 + (k % 2) * .8, .9, 0, 7); C.fill(); });   // 눈 네 개
  },
  b_glacier(o) {   // 🧊 빙하 거인: 반투명 얼음 덩어리 차체 · 위로 솟은 수정 가시 · 차가운 김
    tracks(o, -24, 48, 9, 4.5, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -17, -7, [[0, 'rgba(220,245,255,.95)'], [.5, 'rgba(120,190,240,.9)'], [1, 'rgba(40,90,150,.95)']], '#e8f8ff', 1);
    C.strokeStyle = 'rgba(255,255,255,.55)'; C.lineWidth = .7; [[-18, -16, -10, -9], [-4, -16, 2, -10], [8, -17, 14, -11], [-12, -12, -4, -8]].forEach(([a, b, c2, d]) => { C.beginPath(); C.moveTo(a, b); C.lineTo(c2, d); C.stroke(); });   // 금
    BSH(o.tp.turret, -27, -17, [[0, 'rgba(240,252,255,.98)'], [.6, 'rgba(140,210,250,.92)'], [1, 'rgba(60,120,190,.95)']], '#f4fcff', 1);
    [[-9, -24, 7], [-2, -27, 10], [5, -26, 8], [10, -22, 5]].forEach(([x, y, h], k) => { C.fillStyle = k % 2 ? 'rgba(200,240,255,.95)' : 'rgba(160,220,255,.95)'; C.beginPath(); C.moveTo(x - 2.4, y + 1); C.lineTo(x, y - h); C.lineTo(x + 2.4, y + 1); C.closePath(); C.fill(); C.fillStyle = 'rgba(255,255,255,.7)'; C.beginPath(); C.moveTo(x - .6, y); C.lineTo(x, y - h + 1); C.lineTo(x + .5, y); C.fill(); });   // 수정 가시
    glow(0, -21, 14, '#bff0ff', .35 + .15 * Math.sin(o.now / 600)); C.fillStyle = '#ffffff'; C.beginPath(); C.arc(0, -21, 1.6, 0, 7); C.fill();
    for (let k = 0; k < 3; k++) { const t = ((o.now / 1400) + k / 3) % 1; C.fillStyle = `rgba(220,245,255,${.35 * (1 - t)})`; C.beginPath(); C.arc(-14 + k * 12, -8 - t * 12, 2 + t * 3, 0, 7); C.fill(); }   // 냉기
  },
  b_flame(o) {   // 🔥 화염 군주: 흑요석 차체에 용암 균열 · 뿔 달린 왕관 포탑 · 일렁이는 불꽃
    tracks(o, -24, 48, 9, 4.5, [-18, -9, 0, 9, 18]);
    const fl = .6 + .4 * Math.sin(o.now / 120);
    for (let k = 0; k < 5; k++) { const x = -14 + k * 7, h = 6 + 4 * Math.sin(o.now / 90 + k * 1.7); C.fillStyle = `rgba(255,${120 + k * 20},40,.55)`; C.beginPath(); C.moveTo(x - 3, -24); C.quadraticCurveTo(x, -26 - h * 1.5, x + 3, -24); C.fill(); }   // 등 뒤 불꽃
    BSH(o.tp.hull, -16.5, -7, [[0, '#3a2a2e'], [.5, '#1c1216'], [1, '#0a0608']], '#ff6a2a', .9);
    C.strokeStyle = `rgba(255,${130 + 60 * fl | 0},40,.95)`; C.lineWidth = 1.1; [[-19, -10, -12, -14, -6, -9], [-2, -15, 3, -11, 9, -14], [10, -9, 15, -13, 21, -10]].forEach(([a, b, c2, d, e, f]) => { C.beginPath(); C.moveTo(a, b); C.lineTo(c2, d); C.lineTo(e, f); C.stroke(); });   // 용암 균열
    glow(0, -11, 22, '#ff6a2a', .2 * fl);
    BSH(o.tp.turret, -26, -16.5, [[0, '#4a3438'], [.6, '#22161a'], [1, '#0c0709']], '#ff7a3a', .9);
    C.fillStyle = '#1a0e10'; [[-10, -23, -14, -31], [10, -23, 14, -31]].forEach(([x, y, tx, ty]) => { C.beginPath(); C.moveTo(x - 2, y); C.quadraticCurveTo(x, y - 5, tx, ty); C.quadraticCurveTo(x + 1, y - 3, x + 2.5, y); C.fill(); });   // 뿔
    C.fillStyle = '#ffd04a'; [-5, 0, 5].forEach((x, k) => { C.beginPath(); C.moveTo(x - 2, -25.5); C.lineTo(x, -29 - (k === 1) * 2); C.lineTo(x + 2, -25.5); C.fill(); });   // 왕관
    glow(0, -21, 7, '#ffb040', .7 * fl); C.fillStyle = '#fff2b0'; C.beginPath(); C.arc(0, -21, 1.8, 0, 7); C.fill();
  },
  b_storm(o) {   // ⚡ 폭풍 전함: 뱃머리 차체 · 레이더 돛대 · 테슬라 코일에서 튀는 전기
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -15.5, -7, [[0, '#3a5a6e'], [.5, '#1e3442'], [1, '#0c1820']], '#7df3ff', 1);
    C.fillStyle = 'rgba(125,243,255,.8)'; for (let k = -16; k < 18; k += 5) { C.beginPath(); C.arc(k, -11.5, .9, 0, 7); C.fill(); }   // 현창
    C.strokeStyle = 'rgba(255,255,255,.25)'; C.lineWidth = .8; C.beginPath(); C.moveTo(-22, -9.5); C.lineTo(25, -9.5); C.stroke();
    BSH(o.tp.turret, -21, -15.5, [[0, '#4a6e84'], [.6, '#22404e'], [1, '#0e1e28']], '#7df3ff', 1);
    C.strokeStyle = '#9fb8c8'; C.lineWidth = 1.3; C.beginPath(); C.moveTo(-6, -21); C.lineTo(-6, -32); C.stroke(); C.beginPath(); C.moveTo(-10, -29); C.lineTo(-2, -29); C.stroke();   // 돛대
    C.save(); C.translate(-6, -33); C.rotate(o.now / 400); C.strokeStyle = '#d8f6ff'; C.lineWidth = 1; C.beginPath(); C.moveTo(-3.5, 0); C.lineTo(3.5, 0); C.stroke(); C.restore();   // 레이더
    [[4, -21], [9, -18]].forEach(([x, y], k) => { C.fillStyle = '#c8d8e0'; C.fillRect(x - 1, y - 6, 2, 6); C.beginPath(); C.arc(x, y - 7, 1.8, 0, 7); C.fill(); });   // 코일
    if (((o.now / 70) | 0) % 4) { C.strokeStyle = 'rgba(190,250,255,.95)'; C.lineWidth = .9; C.beginPath(); C.moveTo(4, -28); for (let j = 1; j <= 4; j++) C.lineTo(4 + j * 1.25 + (Math.random() - .5) * 2, -28 + j * .8 + (Math.random() - .5) * 2.2); C.stroke(); glow(6.5, -26.5, 6, '#7df3ff', .5); }
  },
  b_steel(o) {   // 🗿 강철 거신: 리벳 박힌 두꺼운 장갑판 · 상자형 포탑 · 붉은 바이저 · 보조 포 두 문
    tracks(o, -25, 50, 9.5, 4.6, [-19, -9.5, 0, 9.5, 19]);
    BSH(o.tp.hull, -18, -7, [[0, '#dfe6f5'], [.45, '#8a95ae'], [1, '#3a4256']], '#20263a');
    C.strokeStyle = 'rgba(20,26,40,.6)'; C.lineWidth = .9; [-12, 0, 12].forEach(x => { C.beginPath(); C.moveTo(x, -17.6); C.lineTo(x, -7.4); C.stroke(); });   // 판 이음
    C.fillStyle = '#4a5268'; for (let x = -22; x <= 22; x += 4.4) { C.beginPath(); C.arc(x, -9, .8, 0, 7); C.fill(); C.beginPath(); C.arc(x, -16.4, .8, 0, 7); C.fill(); }   // 리벳
    C.fillStyle = '#ffd040'; C.fillRect(-23, -12.4, 6, 1.6); C.fillStyle = '#20263a'; for (let k = 0; k < 3; k++) C.fillRect(-22.4 + k * 2, -12.4, .9, 1.6);   // 경고 줄
    BSH(o.tp.turret, -29, -18, [[0, '#eef3ff'], [.5, '#9aa6c2'], [1, '#4b556e']], '#20263a');
    rr(-11, -25, 22, 3.4, 1.2); C.fillStyle = '#16090a'; C.fill(); const v = .6 + .4 * Math.sin(o.now / 300); C.fillStyle = `rgba(255,${60 + 40 * v | 0},60,.95)`; C.fillRect(-9 + ((o.now / 40) % 16), -24.2, 3, 1.8); glow(0, -23.3, 14, '#ff4040', .25 * v);   // 바이저
    C.fillStyle = '#5a6278'; C.fillRect(-14, -21, -6, 2.2); C.fillRect(-14, -18.6, -5, 1.6);   // 뒤 배기구
  },
  b_abyss(o) {   // 🌀 심연의 포대: 공허처럼 검은 차체에 보라 룬 · 떠 있는 고리 · 가운데 작은 블랙홀
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -16, -7, [[0, '#2a1a44'], [.5, '#140a24'], [1, '#06030c']], '#b98cff', 1);
    const rp = .5 + .5 * Math.sin(o.now / 500); C.strokeStyle = `rgba(200,160,255,${.5 + .4 * rp})`; C.lineWidth = .9;
    [-15, -7, 1, 9, 17].forEach((x, k) => { C.beginPath(); if (k % 2) { C.moveTo(x - 2, -9); C.lineTo(x, -14); C.lineTo(x + 2, -9); } else { C.arc(x, -11.5, 2, 0, 7); C.moveTo(x, -13.5); C.lineTo(x, -9.5); } C.stroke(); });   // 룬
    BSH(o.tp.turret, -23, -16, [[0, '#3a2460'], [.6, '#1a0e30'], [1, '#08040f']], '#c8a0ff', 1);
    C.save(); C.translate(0, -24); C.rotate(o.now / 900); C.strokeStyle = 'rgba(210,180,255,.85)'; C.lineWidth = 1.1; C.beginPath(); C.ellipse(0, 0, 13, 4, 0, 0, 7); C.stroke(); C.rotate(1.2); C.strokeStyle = 'rgba(255,120,220,.6)'; C.beginPath(); C.ellipse(0, 0, 11, 3, 0, 0, 7); C.stroke(); C.restore();   // 떠 있는 고리
    glow(0, -20, 12, '#b98cff', .45); C.fillStyle = '#000'; C.beginPath(); C.arc(0, -20, 3.4, 0, 7); C.fill(); C.strokeStyle = 'rgba(230,210,255,.9)'; C.lineWidth = .8; C.beginPath(); C.arc(0, -20, 3.6, 0, 7); C.stroke();
  },
  b_reaper(o) {   // 🌙 별의 사신: 망토 같은 곡선 차체 · 두건 포탑 속 두 눈 · 초승달 장식 · 반짝이는 별가루
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -17, -7, [[0, '#4a2050'], [.5, '#24102c'], [1, '#0c0410']], '#ff9ae6', .9);
    C.strokeStyle = 'rgba(255,170,230,.35)'; C.lineWidth = .8; for (let k = -16; k < 20; k += 6) { C.beginPath(); C.moveTo(k, -16); C.quadraticCurveTo(k - 3, -11, k + 1, -7.5); C.stroke(); }   // 망토 주름
    BSH(o.tp.turret, -30, -16, [[0, '#5a2a62'], [.6, '#2a1234'], [1, '#100614']], '#ff9ae6', .9);
    C.fillStyle = '#05010a'; C.beginPath(); C.ellipse(-.5, -20.5, 6.5, 4.8, 0, 0, 7); C.fill();   // 두건 속
    const bl = .6 + .4 * Math.sin(o.now / 380); glow(-2.5, -20.5, 6, '#ff7ad9', .6 * bl); glow(2, -20.5, 6, '#ff7ad9', .6 * bl); C.fillStyle = '#ffd6f4'; C.beginPath(); C.arc(-2.5, -20.5, 1, 0, 7); C.arc(2, -20.5, 1, 0, 7); C.fill();
    C.fillStyle = '#fff3c8'; C.beginPath(); C.arc(-1, -27, 3, 0, 7); C.fill(); C.fillStyle = '#2a1234'; C.beginPath(); C.arc(.3, -27.6, 2.6, 0, 7); C.fill();   // 초승달
    for (let k = 0; k < 4; k++) { const t = ((o.now / 1600) + k / 4) % 1, x = -18 + k * 11 + Math.sin(t * 6 + k) * 2, y = -10 - t * 18; C.fillStyle = `rgba(255,240,200,${.8 * (1 - t)})`; C.fillRect(x - .5, y - 1.5, 1, 3); C.fillRect(x - 1.5, y - .5, 3, 1); }   // 별가루
  },
});
Object.assign(BARREL, {
  b_grove(o) { C.strokeStyle = '#5a3e22'; C.lineWidth = 4.4; C.lineCap = 'round'; C.beginPath(); C.moveTo(-2, 0); C.quadraticCurveTo(10, -2, 24, 0); C.stroke(); C.strokeStyle = '#7a5a34'; C.lineWidth = 2; C.beginPath(); C.moveTo(-1, -.6); C.quadraticCurveTo(10, -2.4, 23, -.6); C.stroke(); C.fillStyle = '#3c2814'; [6, 12, 18].forEach((x, k) => { C.beginPath(); C.moveTo(x, -2); C.lineTo(x + 1.5, -4.5 - k % 2); C.lineTo(x + 2.5, -2); C.fill(); C.beginPath(); C.moveTo(x + 3, 2); C.lineTo(x + 4.5, 4.5); C.lineTo(x + 5.5, 2); C.fill(); }); C.fillStyle = '#6fd24a'; C.beginPath(); C.ellipse(24, -1, 3, 1.6, -.4, 0, 7); C.fill(); },
  b_sand(o) { for (let k = 0; k < 5; k++) { const x = k * 4.6, y = -Math.sin(k / 4 * Math.PI * .5) * 3; C.fillStyle = k % 2 ? '#c8862e' : '#e8a84a'; C.beginPath(); C.ellipse(x, y, 3, 2.6 - k * .15, 0, 0, 7); C.fill(); C.strokeStyle = '#5a3412'; C.lineWidth = .7; C.stroke(); } C.fillStyle = '#3a200a'; C.beginPath(); C.moveTo(21, -4.5); C.quadraticCurveTo(28, -6, 27, 0); C.lineTo(24, -1.5); C.closePath(); C.fill(); C.fillStyle = '#ff6a3d'; C.beginPath(); C.arc(26.6, -.4, .9, 0, 7); C.fill(); },
  b_glacier(o) { const g = C.createLinearGradient(0, -3, 0, 3); g.addColorStop(0, 'rgba(240,252,255,.95)'); g.addColorStop(1, 'rgba(90,160,220,.95)'); C.fillStyle = g; C.beginPath(); C.moveTo(-2, -3.2); C.lineTo(18, -2.4); C.lineTo(28, 0); C.lineTo(18, 2.4); C.lineTo(-2, 3.2); C.closePath(); C.fill(); C.strokeStyle = 'rgba(255,255,255,.8)'; C.lineWidth = .7; C.beginPath(); C.moveTo(0, -1); C.lineTo(24, -.3); C.stroke(); [6, 13].forEach(x => { C.fillStyle = 'rgba(200,240,255,.95)'; C.beginPath(); C.moveTo(x, -2.6); C.lineTo(x + 2, -6); C.lineTo(x + 3.4, -2.5); C.fill(); }); glow(28, 0, 5, '#c8f2ff', .5); },
  b_flame(o) { C.fillStyle = lg(-3.4, 3.4, [[0, '#4a3438'], [.5, '#1c1216'], [1, '#0a0608']]); C.fillRect(-2, -3.4, 24, 6.8); const fl = .6 + .4 * Math.sin(o.now / 110); [5, 11, 17].forEach(x => { C.fillStyle = `rgba(255,${140 + 60 * fl | 0},40,.95)`; C.fillRect(x, -3.4, 1.4, 6.8); }); C.fillStyle = '#1a0e10'; C.fillRect(21, -4.6, 5, 9.2); glow(26, 0, 8, '#ff7a2a', .6 * fl); C.fillStyle = '#ffd86a'; C.beginPath(); C.arc(26, 0, 1.6, 0, 7); C.fill(); },
  b_storm(o) { C.fillStyle = lg(-3, 3, STEEL); C.fillRect(-2, -3.6, 25, 2.4); C.fillRect(-2, 1.2, 25, 2.4); C.fillStyle = '#1e3442'; C.fillRect(-2, -1.2, 22, 2.4); if (((o.now / 60) | 0) % 3) { C.strokeStyle = 'rgba(190,250,255,.95)'; C.lineWidth = .8; C.beginPath(); C.moveTo(2, 0); for (let x = 4; x <= 22; x += 3) C.lineTo(x, (Math.random() - .5) * 2.4); C.stroke(); } glow(24, 0, 6, '#7df3ff', .55); },
  b_steel(o) { C.fillStyle = lg(-4, 4, STEEL); C.fillRect(-2, -4.2, 26, 3.6); C.fillRect(-2, .6, 26, 3.6); C.fillStyle = '#3a4256'; C.fillRect(22, -5, 4.4, 10); C.fillRect(8, -4.6, 1.6, 9.2); C.fillStyle = '#20263a'; C.beginPath(); C.arc(26.4, -2.4, 1.1, 0, 7); C.arc(26.4, 2.4, 1.1, 0, 7); C.fill(); },
  b_abyss(o) { C.fillStyle = lg(-2.6, 2.6, [[0, '#3a2460'], [1, '#08040f']]); C.fillRect(-2, -2.6, 22, 5.2); for (let k = 0; k < 3; k++) { const x = 6 + k * 6, s2 = 1 + .15 * Math.sin(o.now / 200 + k); C.strokeStyle = `rgba(200,160,255,${.85 - k * .15})`; C.lineWidth = 1; C.beginPath(); C.ellipse(x, 0, 1.6 * s2, 4.4 * s2, 0, 0, 7); C.stroke(); } glow(23, 0, 7, '#b98cff', .55); C.fillStyle = '#000'; C.beginPath(); C.arc(23, 0, 1.8, 0, 7); C.fill(); },
  b_reaper(o) { C.strokeStyle = '#2a1234'; C.lineWidth = 3; C.lineCap = 'round'; C.beginPath(); C.moveTo(-2, 0); C.lineTo(20, 0); C.stroke(); C.fillStyle = lg(-8, 2, [[0, '#fff3c8'], [1, '#ff9ae6']]); C.beginPath(); C.moveTo(19, -1); C.quadraticCurveTo(28, -9, 18, -11); C.quadraticCurveTo(24, -6, 17, 1); C.closePath(); C.fill(); glow(22, -6, 7, '#ff9ae6', .45); },
});
// ===== 👑 보스 전용 탱크 2 (밀림·늪·네온·심해) =====
Object.assign(TK, { b_serpent: { acc: '#3dffb0', acc2: '#ffd86a' }, b_witch: { acc: '#a6ff3d', acc2: '#e0bc6a' }, b_neon: { acc: '#ff3dd8', acc2: '#3df2ff' }, b_kraken: { acc: '#ff6a8a', acc2: '#5ae0ff' } });
const tentacle = (P, w0, w1, c0, c1, suck, n = 16) => {   // 🐙 굵기가 점점 가늘어지는 촉수 (3차 베지어 · suck: 빨판 방향 ±1)
  const pt = t => { const u = 1 - t; return [0, 1].map(j => u * u * u * P[0][j] + 3 * u * u * t * P[1][j] + 3 * u * t * t * P[2][j] + t * t * t * P[3][j]); };
  const L = [], R = [], S = [];
  for (let k = 0; k <= n; k++) { const t = k / n, a = pt(Math.max(0, t - .01)), b = pt(Math.min(1, t + .01)), c = pt(t), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, w = (w0 + (w1 - w0) * t) / 2; L.push([c[0] + nx * w, c[1] + ny * w]); R.push([c[0] - nx * w, c[1] - ny * w]); if (suck && k > 1 && k < n - 1 && k % 2 === 0) S.push([c[0] + nx * w * .55 * suck, c[1] + ny * w * .55 * suck, w * .42]); }
  C.beginPath(); L.forEach(([x, y], k) => k ? C.lineTo(x, y) : C.moveTo(x, y)); for (let k = R.length - 1; k >= 0; k--) C.lineTo(R[k][0], R[k][1]); C.closePath();
  const g = C.createLinearGradient(P[0][0], P[0][1], P[3][0], P[3][1]); g.addColorStop(0, c0); g.addColorStop(1, c1); C.fillStyle = g; C.fill(); C.lineWidth = .7; C.strokeStyle = 'rgba(40,6,18,.7)'; C.stroke();
  S.forEach(([x, y, r]) => { C.fillStyle = '#ffd0d8'; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); C.fillStyle = 'rgba(150,40,70,.7)'; C.beginPath(); C.arc(x, y, r * .45, 0, 7); C.fill(); });
};
Object.assign(TPK, {
  b_serpent: { hull: poly([[-23, -7], [-23, -12.5], [-19, -16.5], [17, -16.5], [24, -12], [24, -7]]), turret: new Path2D('M-13 -16.5C-16.5 -21 -14 -29 -6.5 -31.5C-3 -32.6 3 -32.6 6.5 -31.5C14 -29 16.5 -21 13 -16.5Z') },
  b_witch: { hull: poly([[-23, -7], [-23, -12], [-19.5, -15.5], [18, -15.5], [23, -11.5], [23, -7]]), turret: new Path2D('M-10.5 -15.5C-12.5 -18.5 -12.5 -23 -10.5 -25L10.5 -25C12.5 -23 12.5 -18.5 10.5 -15.5Z') },
  b_neon: { hull: poly([[-24, -7], [-24, -14], [-20, -17], [19, -17], [25, -12], [25, -7]]), turret: poly([[-13, -17], [-12, -24], [-6, -27], [8, -27], [13, -23], [13, -17]]) },
  b_kraken: { hull: new Path2D('M-23.5 -7L-23.5 -11C-22 -15.5 -16 -17.5 -6 -17.5L9 -17.5C18 -17.5 24 -14 24.5 -9.5L24.5 -7Z'), turret: new Path2D('M-10 -17.5C-12.5 -23 -9 -31 1 -31.5C11 -31 14 -23 11.5 -17.5Z') },
});
Object.assign(BODY, {
  b_serpent(o) {   // 🐍 유적의 뱀신: 비취 비늘 장갑에 금빛 계단 문양 · 뒤로 감긴 뱀 꼬리 · 코브라 후드 포탑(안경 무늬) · 금관과 비취 눈
    const bl = .6 + .4 * Math.sin(o.now / 520), sw = Math.sin(o.now / 700) * 1.2;
    C.lineCap = 'round'; const tail = () => { C.beginPath(); C.moveTo(-15, -14); C.bezierCurveTo(-27, -19, -33 + sw, -11, -27, -6); C.quadraticCurveTo(-23, -3.5, -21 + sw, -6.5); };
    tail(); C.strokeStyle = '#06301e'; C.lineWidth = 5.6; C.stroke(); tail(); C.strokeStyle = '#1c9a6a'; C.lineWidth = 4; C.stroke(); tail(); C.strokeStyle = 'rgba(160,255,215,.35)'; C.lineWidth = 1.2; C.stroke();
    tail(); C.setLineDash([1.2, 2.6]); C.strokeStyle = '#ffd86a'; C.lineWidth = 1.6; C.stroke(); C.setLineDash([]); C.lineCap = 'butt';   // 꼬리의 금빛 마디
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -16.5, -7, [[0, '#3ad69a'], [.4, '#17885e'], [1, '#08301f']], '#f2d38a', 1);
    C.save(); C.clip(o.tp.hull);
    C.strokeStyle = 'rgba(4,40,26,.38)'; C.lineWidth = .7; for (let r = 0; r < 2; r++) for (let x = -24 + r * 2; x < 26; x += 4) { C.beginPath(); C.arc(x, -15.6 + r * 2.4, 2, 0, Math.PI); C.stroke(); }   // 비늘
    C.fillStyle = lg(-12.6, -9.6, [[0, '#fff0b8'], [.5, '#e0b050'], [1, '#9a6a1e']]); C.fillRect(-24, -12.6, 49, 3);   // 금띠
    C.strokeStyle = '#5a3a0a'; C.lineWidth = .7; C.beginPath(); for (let x = -24; x < 26; x += 6) { C.moveTo(x, -10.2); C.lineTo(x, -11.8); C.lineTo(x + 2, -11.8); C.lineTo(x + 2, -10.9); C.lineTo(x + 4, -10.9); C.lineTo(x + 4, -12.2); } C.stroke();   // 계단 문양
    C.fillStyle = 'rgba(255,255,255,.22)'; C.fillRect(-20, -16.2, 38, .9);
    C.restore();
    [-12, 4].forEach(x => { C.fillStyle = '#c8902e'; C.beginPath(); C.arc(x, -11.1, 1.9, 0, 7); C.fill(); C.fillStyle = '#3dffb0'; C.beginPath(); C.arc(x, -11.1, 1.1, 0, 7); C.fill(); C.fillStyle = 'rgba(255,255,255,.8)'; C.fillRect(x - .6, -11.8, .6, .6); });   // 비취 보석
    BSH(o.tp.turret, -32, -16.5, [[0, '#46e6aa'], [.5, '#178a5e'], [1, '#0a3a26']], '#f2d38a', 1.1);
    C.save(); C.clip(o.tp.turret); C.strokeStyle = 'rgba(4,40,26,.35)'; C.lineWidth = .6; for (let y = -30; y < -17; y += 2.6) for (let x = -14 + ((y / 2.6) & 1) * 1.6; x < 15; x += 3.2) { C.beginPath(); C.arc(x, y, 1.5, 0, Math.PI); C.stroke(); } C.restore();
    C.save(); C.clip(o.tp.turret); C.strokeStyle = 'rgba(242,211,138,.75)'; C.lineWidth = .8; C.beginPath(); C.moveTo(-11.5, -17); C.bezierCurveTo(-13.5, -22, -11, -27.6, -4, -29.2); C.quadraticCurveTo(0, -30, 4, -29.2); C.bezierCurveTo(11, -27.6, 13.5, -22, 11.5, -17); C.stroke(); C.fillStyle = 'rgba(255,240,184,.85)'; [[-9.4, -23], [9.4, -23]].forEach(([x, y]) => { C.beginPath(); C.moveTo(x, y - 2); C.lineTo(x + .9, y); C.lineTo(x, y + 2); C.lineTo(x - .9, y); C.closePath(); C.fill(); }); C.restore();   // 후드 금테 · 마름모 문양
    C.fillStyle = lg(-25, -17, [[0, '#2fbf86'], [1, '#0c4a32']]); C.beginPath(); C.ellipse(0, -20.6, 6.4, 4.4, 0, Math.PI, 0); C.lineTo(6.4, -17); C.lineTo(-6.4, -17); C.closePath(); C.fill(); C.strokeStyle = 'rgba(242,211,138,.7)'; C.lineWidth = .7; C.stroke();   // 머리
    [-2.6, 2.6].forEach(x => { glow(x, -21.4, 6, '#3dffb0', .45 * bl); C.fillStyle = '#eafff4'; C.beginPath(); C.ellipse(x, -21.4, 1.5, .9, 0, 0, 7); C.fill(); C.fillStyle = '#062a1c'; C.fillRect(x - .25, -22.2, .5, 1.6); });   // 세로 동공 눈
    C.fillStyle = lg(-36, -31, [[0, '#fff0b8'], [1, '#c8902e']]); C.beginPath(); C.moveTo(-5, -31.8); C.lineTo(-3.6, -34.4); C.lineTo(-1.8, -32.4); C.lineTo(0, -36.2); C.lineTo(1.8, -32.4); C.lineTo(3.6, -34.4); C.lineTo(5, -31.8); C.closePath(); C.fill();   // 금관
    glow(0, -33.4, 5, '#3dffb0', .6 * bl); C.fillStyle = '#3dffb0'; C.beginPath(); C.arc(0, -33.2, .9, 0, 7); C.fill();
  },
  b_witch(o) {   // 🧙 늪지 마녀: 자두빛 장갑에 금빛 덩굴 장식 · 뒤쪽 빗자루 · 갑판 위 물약 병 · 끓어오르는 가마솥 포탑
    const t = o.now, bl = .6 + .4 * Math.sin(t / 480);
    C.fillStyle = '#7a5428'; C.save(); C.translate(-21, -11.5); C.rotate(-.12); C.fillRect(-2, -1, 7, 2);   // 빗자루
    for (let k = 0; k < 8; k++) { C.strokeStyle = k % 2 ? '#c8a050' : '#9a7434'; C.lineWidth = 1.1; C.beginPath(); C.moveTo(-1.5, 0); C.quadraticCurveTo(-6, (k - 3.5) * .9, -11 + (k & 1), (k - 3.5) * 1.8 + Math.sin(t / 400 + k) * .4); C.stroke(); }
    C.fillStyle = '#d8b46a'; C.fillRect(-2.4, -1.6, 1.6, 3.2); C.restore();
    tracks(o, -24, 48, 8.5, 4.2, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -15.5, -7, [[0, '#5e3a78'], [.45, '#33194a'], [1, '#12081c']], '#d8b46a', 1);
    C.save(); C.clip(o.tp.hull);
    C.strokeStyle = 'rgba(216,180,106,.85)'; C.lineWidth = .8; [-14, 0, 14].forEach(x => { C.beginPath(); C.moveTo(x - 6, -11); C.bezierCurveTo(x - 4, -14.5, x - 1, -14.5, x, -11.5); C.bezierCurveTo(x + 1, -8.5, x + 4, -8.5, x + 6, -12); C.stroke(); C.beginPath(); C.arc(x - 2.6, -12.6, .9, 0, 7); C.arc(x + 2.6, -10.2, .9, 0, 7); C.stroke(); });   // 금빛 덩굴 장식
    C.fillStyle = '#a6ff3d'; C.fillRect(-24, -8.4, 48, .9); C.fillStyle = 'rgba(255,255,255,.16)'; C.fillRect(-19, -15.1, 36, .8);
    C.restore();
    [[-17.2, '#a6ff3d', 1.9], [-14, '#c070ff', 1.4]].forEach(([x, c, r]) => {   // 물약 병
      C.fillStyle = 'rgba(30,20,40,.9)'; C.beginPath(); C.arc(x, -15.5 - r, r, 0, 7); C.fill(); C.fillStyle = c; C.beginPath(); C.arc(x, -15.5 - r, r, .15, Math.PI - .15); C.fill(); glow(x, -15.5 - r, r * 3, c, .35 * bl);
      C.fillStyle = 'rgba(30,20,40,.9)'; C.fillRect(x - .7, -15.5 - r * 2 - 1.6, 1.4, 1.8); C.fillStyle = '#b08850'; C.fillRect(x - .9, -15.5 - r * 2 - 2.6, 1.8, 1.1); C.fillStyle = 'rgba(255,255,255,.7)'; C.fillRect(x - r * .5, -15.5 - r * 1.5, .6, .9);
    });
    BSH(o.tp.turret, -25, -15.5, [[0, '#4a4458'], [.5, '#22202c'], [1, '#0a0910']], '#d8b46a', .9);   // 가마솥
    C.strokeStyle = 'rgba(255,255,255,.18)'; C.lineWidth = .8; C.beginPath(); C.moveTo(-9, -23.5); C.quadraticCurveTo(-10.8, -20, -9, -17); C.stroke();
    C.fillStyle = '#d8b46a'; C.font = '600 3.4px serif'; C.textAlign = 'center'; C.fillText('ᛟ ᛉ ᛞ', 0, -18.6);   // 룬
    C.lineWidth = 1.1; C.strokeStyle = '#8a7a9a'; C.beginPath(); C.arc(-12, -21, 1.8, Math.PI * .5, Math.PI * 1.5); C.stroke(); C.beginPath(); C.arc(12, -21, 1.8, -Math.PI * .5, Math.PI * .5); C.stroke();   // 손잡이
    rr(-12.4, -26.8, 24.8, 2.4, 1.2); C.fillStyle = lg(-26.8, -24.4, [[0, '#8a8498'], [1, '#2a2834']]); C.fill();   // 솥 테
    glow(0, -27.5, 16, '#a6ff3d', .35 * bl); C.fillStyle = lg(-28.4, -26, [[0, '#e4ffb0'], [1, '#6ad01a']]); C.beginPath(); C.ellipse(0, -26.9, 10.6, 1.5, 0, Math.PI, 0); C.fill();   // 끓는 물약
    for (let k = 0; k < 4; k++) { const ph = (t / 1100 + k * .27) % 1, x = -6 + k * 4 + Math.sin(ph * 6 + k) * 1.2, y = -27.5 - ph * 9, r = .7 + (1 - ph) * 1; C.strokeStyle = `rgba(200,255,140,${(1 - ph) * .9})`; C.lineWidth = .7; C.beginPath(); C.arc(x, y, r, 0, 7); C.stroke(); }   // 거품
  },
  b_neon(o) {   // 🤖 네온 군단장: 검은 장갑에 네온 회로 · 시선이 흐르는 바이저 · 어깨 미사일 포드
    tracks(o, -24, 48, 9, 4.5, [-18, -9, 0, 9, 18]);
    BSH(o.tp.hull, -17, -7, [[0, '#2a2438'], [.5, '#16121f'], [1, '#08060e']], '#ff3dd8', 1);
    const ph = (o.now / 600) % 1; C.strokeStyle = '#3df2ff'; C.lineWidth = .9; C.beginPath(); C.moveTo(-20, -10); C.lineTo(-12, -10); C.lineTo(-9, -14); C.lineTo(6, -14); C.lineTo(9, -10); C.lineTo(21, -10); C.stroke();   // 회로
    C.fillStyle = '#fff'; const px = -20 + ph * 41; C.beginPath(); C.arc(px, px < -12 || px > 9 ? -10 : -14, 1, 0, 7); C.fill();
    BSH(o.tp.turret, -27, -17, [[0, '#3a3250'], [.6, '#1c1628'], [1, '#0a0812']], '#ff3dd8', 1);
    rr(-10, -23.6, 21, 3.6, 1.6); C.fillStyle = '#05020a'; C.fill(); C.fillStyle = '#ff3dd8'; C.fillRect(-9 + ((o.now / 30) % 17), -22.8, 4, 2); glow(0, -21.8, 14, '#ff3dd8', .3);   // 바이저
    C.fillStyle = '#1c1628'; C.fillRect(-16, -26, 6, 7); C.strokeStyle = '#3df2ff'; C.lineWidth = .7; C.strokeRect(-16, -26, 6, 7); C.fillStyle = '#ffd23d'; for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { C.beginPath(); C.arc(-14.5 + k * 3, -24.2 + j * 3, .9, 0, 7); C.fill(); }   // 미사일 포드
  },
  b_kraken(o) {   // 🐙 심해의 크라켄: 놋쇠 리벳 잠수정 차체 · 빛나는 현창 · 뒤에서 휘감아 오르는 산호빛 촉수 · 문어 머리 포탑의 거대한 눈
    const t = o.now, w = Math.sin(t / 480), w2 = Math.sin(t / 560 + 1.3), bl = .6 + .4 * Math.sin(t / 600);
    tentacle([[-18, -10], [-30, -10], [-34 + w, -22], [-26 + w * 2, -26]], 4.6, .8, '#e04a6a', '#ff9aa8', 1);   // 뒤 촉수
    tentacle([[-16, -8], [-28, -4], [-34, -10 + w2], [-31 + w2, -15]], 3.8, .7, '#a82a4a', '#ff7a8e', -1);
    tracks(o, -23.5, 47, 8.5, 4.2, [-17.5, -8.8, 0, 8.8, 17.5]);
    BSH(o.tp.hull, -17.5, -7, [[0, '#2a7aa8'], [.45, '#134a72'], [1, '#061a30']], '#e0bc6a', 1);
    C.save(); C.clip(o.tp.hull);
    C.fillStyle = lg(-10.5, -7, [[0, '#b0884a'], [1, '#5a3e18']]); C.fillRect(-25, -10, 50, 1.4);   // 놋쇠 띠
    C.fillStyle = '#e0bc6a'; for (let x = -21; x <= 22; x += 3.6) { C.beginPath(); C.arc(x, -9.3, .45, 0, 7); C.fill(); }
    C.fillStyle = 'rgba(255,255,255,.2)'; C.fillRect(-18, -17.1, 34, .8);
    C.restore();
    [-14, -5, 15].forEach(x => { C.fillStyle = '#e0bc6a'; C.beginPath(); C.arc(x, -13.3, 2.4, 0, 7); C.fill(); C.fillStyle = '#04142a'; C.beginPath(); C.arc(x, -13.3, 1.7, 0, 7); C.fill(); glow(x, -13.3, 5, '#5ae0ff', .4 * bl); C.fillStyle = `rgba(150,240,255,${.6 + .3 * bl})`; C.beginPath(); C.arc(x - .4, -13.7, .7, 0, 7); C.fill(); });   // 현창
    BSH(o.tp.turret, -31.5, -17.5, [[0, '#ff7a8e'], [.45, '#c0304e'], [1, '#5a0e24']], '#ffc0c8', .9);   // 문어 머리
    C.save(); C.clip(o.tp.turret); C.fillStyle = 'rgba(255,255,255,.18)'; C.beginPath(); C.ellipse(-3, -27.5, 5, 2.4, -.4, 0, 7); C.fill(); C.restore();
    [[-7, -24, 1], [7.5, -26, .8], [-4, -29, .7], [9, -21, .7], [3.5, -29.8, .6]].forEach(([x, y, r], k) => { const p = .5 + .5 * Math.sin(t / 380 + k * 1.7); glow(x, y, 3.5, '#5ae0ff', .5 * p); C.fillStyle = `rgba(190,250,255,${.5 + .5 * p})`; C.beginPath(); C.arc(x, y, r, 0, 7); C.fill(); });   // 생물 발광 점
    C.fillStyle = '#e0bc6a'; C.beginPath(); C.arc(1.5, -22.2, 4.8, 0, 7); C.fill(); C.fillStyle = '#fff2c0'; C.beginPath(); C.arc(1.5, -22.2, 3.9, 0, 7); C.fill();   // 놋쇠 테 큰 눈
    const lk = Math.sin(t / 1300) * .9; C.fillStyle = lg(-26, -18.4, [[0, '#ffe07a'], [1, '#e08a1a']]); C.beginPath(); C.arc(1.5 + lk, -22.2, 3.2, 0, 7); C.fill();
    C.strokeStyle = 'rgba(150,70,10,.6)'; C.lineWidth = .4; for (let k = 0; k < 10; k++) { const a = k * .628; C.beginPath(); C.moveTo(1.5 + lk + Math.cos(a) * 1.3, -22.2 + Math.sin(a) * 1.3); C.lineTo(1.5 + lk + Math.cos(a) * 3, -22.2 + Math.sin(a) * 3); C.stroke(); } C.fillStyle = '#140804'; C.beginPath(); C.ellipse(1.5 + lk, -22.2, 2.3, .62, 0, 0, 7); C.fill(); C.fillStyle = 'rgba(255,255,255,.9)'; C.beginPath(); C.arc(.4 + lk, -23.5, .6, 0, 7); C.fill();   // 가로 동공
    glow(1.5, -22.2, 11, '#ffb040', .22 * bl);
    tentacle([[10, -8], [21, -9], [22 + w2 * .6, -17], [16, -19.5]], 3.4, .7, '#c0304e', '#ff9aa8', 1, 12);   // 앞 차체를 감싼 촉수
  },
});
Object.assign(BARREL, {
  b_serpent(o) { const bl = .6 + .4 * Math.sin(o.now / 520); C.fillStyle = lg(-3, 3, [[0, '#46e6aa'], [.5, '#178a5e'], [1, '#08301f']]); C.beginPath(); C.moveTo(-2, -3); C.lineTo(20, -2.4); C.lineTo(20, 2.4); C.lineTo(-2, 3); C.closePath(); C.fill(); C.strokeStyle = 'rgba(4,40,26,.4)'; C.lineWidth = .6; for (let x = 0; x < 19; x += 2.6) { C.beginPath(); C.arc(x, -.8, 1.4, 0, Math.PI); C.stroke(); } C.fillStyle = lg(-3, 3, [[0, '#fff0b8'], [.5, '#e0b050'], [1, '#9a6a1e']]); [2, 9, 16].forEach(x => C.fillRect(x, -3.1, 1.6, 6.2)); C.fillStyle = lg(-3.6, 3.6, [[0, '#46e6aa'], [1, '#0c4a32']]); C.beginPath(); C.moveTo(19.5, -2.8); C.quadraticCurveTo(25, -4.4, 28.5, -1.4); C.lineTo(24.5, -.4); C.lineTo(24.5, .4); C.lineTo(28.5, 1.4); C.quadraticCurveTo(25, 4.4, 19.5, 2.8); C.closePath(); C.fill(); C.strokeStyle = '#f2d38a'; C.lineWidth = .6; C.stroke(); C.fillStyle = '#fff'; C.beginPath(); C.moveTo(26.6, -1.2); C.lineTo(27.2, .1); C.lineTo(27.6, -1.1); C.moveTo(26.6, 1.2); C.lineTo(27.2, -.1); C.lineTo(27.6, 1.1); C.fill(); glow(23.4, -2, 4, '#3dffb0', .6 * bl); C.fillStyle = '#eafff4'; C.beginPath(); C.arc(23.4, -2, .7, 0, 7); C.fill(); },
  b_witch(o) { const bl = .6 + .4 * Math.sin(o.now / 480); C.fillStyle = lg(-2.2, 2.2, [[0, '#a07a48'], [.5, '#6a4824'], [1, '#2e1c0a']]); C.beginPath(); C.moveTo(-2, -2.2); C.quadraticCurveTo(9, -1.2, 20, -1.8); C.lineTo(20, 1.8); C.quadraticCurveTo(9, 2.6, -2, 2.2); C.closePath(); C.fill(); C.fillStyle = 'rgba(40,24,8,.6)'; [5, 13].forEach(x => { C.beginPath(); C.ellipse(x, .3, 1.2, .7, 0, 0, 7); C.fill(); }); C.strokeStyle = '#6ad01a'; C.lineWidth = .9; C.beginPath(); for (let x = -1; x <= 19; x += .5) { const y = Math.sin(x * .7) * 2.1; x < -.5 ? C.moveTo(x, y) : C.lineTo(x, y); } C.stroke(); C.fillStyle = '#a6ff3d'; [3.4, 12.4].forEach(x => { C.beginPath(); C.ellipse(x, -2.4, 1.1, .6, .6, 0, 7); C.fill(); }); C.strokeStyle = '#2e1c0a'; C.lineWidth = 1.1; C.beginPath(); C.moveTo(19.5, -1.6); C.quadraticCurveTo(23, -4.6, 25.5, -3); C.moveTo(19.5, 1.6); C.quadraticCurveTo(23, 4.6, 25.5, 3); C.stroke(); glow(24.5, 0, 9, '#a6ff3d', .55 * bl); C.fillStyle = lg(-3.4, 3.4, [[0, '#f0ffd0'], [.5, '#a6ff3d'], [1, '#3a8a0a']]); C.beginPath(); C.moveTo(21.5, 0); C.lineTo(24.5, -3.4); C.lineTo(27.8, 0); C.lineTo(24.5, 3.4); C.closePath(); C.fill(); C.fillStyle = 'rgba(255,255,255,.85)'; C.beginPath(); C.moveTo(23, -.4); C.lineTo(24.5, -2.4); C.lineTo(24.8, -.4); C.closePath(); C.fill(); },
  b_neon(o) { C.fillStyle = lg(-3, 3, [[0, '#3a3250'], [1, '#0a0812']]); C.fillRect(-2, -3, 25, 6); C.fillStyle = '#ff3dd8'; C.fillRect(0, -3, 22, .9); C.fillStyle = '#3df2ff'; C.fillRect(0, 2.1, 22, .9); for (let k = 0; k < 3; k++) { C.fillStyle = 'rgba(255,255,255,.6)'; C.fillRect(4 + k * 6 + ((o.now / 60) % 6), -.4, 2, .8); } glow(24, 0, 7, '#ff3dd8', .55); },
  b_kraken(o) { const t = o.now, bl = .6 + .4 * Math.sin(t / 600); C.fillStyle = lg(-3, 3, [[0, '#3a8ac0'], [.5, '#134a72'], [1, '#061a30']]); rr(-2, -3, 23, 6, 1.5); C.fill(); C.fillStyle = lg(-3.4, 3.4, [[0, '#f0d08a'], [.5, '#b0884a'], [1, '#5a3e18']]); [3, 11].forEach(x => C.fillRect(x, -3.3, 1.4, 6.6)); rr(20, -3.8, 5, 7.6, 1.2); C.fill(); C.fillStyle = '#04142a'; C.beginPath(); C.arc(25, 0, 2.2, 0, 7); C.fill(); glow(25, 0, 7, '#5ae0ff', .55 * bl); C.fillStyle = `rgba(190,250,255,${.6 + .4 * bl})`; C.beginPath(); C.arc(25, 0, 1, 0, 7); C.fill(); const ph = t / 500; C.lineCap = 'round'; for (let pass = 0; pass < 2; pass++) { C.strokeStyle = pass ? '#ff8a9c' : '#5a0e24'; C.lineWidth = pass ? 1.6 : 2.6; C.beginPath(); for (let x = 0; x <= 19; x += .5) { const y = Math.sin(x * .55 + ph) * 3.2 * (1 - x / 30); x ? C.lineTo(x, y) : C.moveTo(x, y); } C.stroke(); } C.lineCap = 'butt'; C.fillStyle = '#ffd0d8'; for (let x = 2; x < 18; x += 3.2) { const y = Math.sin(x * .55 + ph) * 3.2 * (1 - x / 30); C.beginPath(); C.arc(x, y, .5, 0, 7); C.fill(); } },
});

// o: { col, lite, edge, dir(±1), a(조준 라디안), tilt, now, i }
// 섀도우: 어둠에 녹아드는 스텔스 탱크 — 각진 암흑 차체 + 뒤로 휘어진 그림자 뿔 + 초승달 문장 + 찢어진 보랏빛 눈 + 등 뒤에서 일렁이는 그림자 촉수 + 초승달 뿔처럼 갈라진 포구 (플레이어 색은 아주 어둡게 남겨서 누구 탱크인지는 알아봐요)
TK.shadow = { acc: '#b07cff', acc2: '#14081f' };
TPK.shadow = {   // 어둠 속 테두리(drawTankOutline)도 이 윤곽을 그대로 써요
  hull: poly([[-22, -7], [-22, -10.5], [-15, -14.5], [11, -14.5], [24, -9.5], [24, -7]]),
  turret: poly([[-14, -14.5], [-10, -20], [-3, -24], [7, -24], [14.5, -19.5], [15, -14.5]]),
};
const SHF = [.1, -.35, -.72], STF = [.3, -.18, -.62];   // 섀도우 차체/포탑 명암
const CRES = new Path2D('M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z');   // 초승달
BARREL.shadow = function (o) {
  const k = o.k, pu = .55 + .45 * Math.sin(o.now / 300 + o.i);
  C.fillStyle = lg(-2, 2, [[0, '#7a68a8'], [.5, '#2b1f48'], [1, '#0d0719']]); C.fillRect(-2, -1.8, 23, 3.6);
  C.fillStyle = rgba(k.acc, .55 + .4 * pu); C.fillRect(5, -2.3, 1.2, 4.6); C.fillRect(11, -2.3, 1.2, 4.6); C.fillRect(16, -2.3, .9, 4.6);   // 빛나는 룬 띠
  [-1, 1].forEach(s => {   // 초승달 뿔처럼 위·아래로 갈라진 포구
    C.beginPath(); C.moveTo(18, s * 2.8); C.quadraticCurveTo(25, s * 3.4, 29, s * 7); C.quadraticCurveTo(26, s * 1.8, 21.5, s * .5); C.lineTo(18, s * .5); C.closePath();
    C.fillStyle = '#1a0f33'; C.fill(); C.lineWidth = .9; C.strokeStyle = k.acc; C.stroke();
  });
  glow(23, 0, 8, k.acc, .3 + .3 * pu);
  C.fillStyle = rgba('#efe0ff', .8 + .2 * pu); C.beginPath(); C.arc(22.5, 0, 1.5, 0, 7); C.fill();
  for (let n = 0; n < 3; n++) {   // 포구에서 새어 나오는 그림자 연기
    const u = (o.now / 900 + n / 3 + o.i * .21) % 1;
    C.fillStyle = rgba('#7a3cff', .4 * (1 - u)); C.beginPath(); C.arc(26 + u * 6, Math.sin(u * 7 + n * 2) * 2, 1 + u * 2.2, 0, 7); C.fill();
  }
};
BODY.shadow = function (o) {
  const k = o.k, now = o.now, pu = .55 + .45 * Math.sin(now / 330 + o.i), ph = now / 420 + o.i;
  for (let n = 0; n < 4; n++) {   // 땅 위로 깔리는 그림자 안개
    const u = (now / 1800 + n / 4 + o.i * .17) % 1;
    C.fillStyle = rgba('#5b2bd6', .32 * (1 - u)); C.beginPath(); C.ellipse(-20 - u * 12, -1.5 - u * 3, 5 + u * 6, 2 + u * 2, 0, 0, 7); C.fill();
  }
  [[-13, -17, 15, 1], [-9, -19, 21, .8], [-16, -15, 11, 1.2]].forEach(([x, y, L, sp], n) => {   // 등 뒤에서 일렁이는 그림자 촉수 세 가닥
    const w1 = Math.sin(ph * sp * 1.6 + n * 2.1) * 3.2, w2 = Math.sin(ph * sp * 1.3 + n * 1.3 + 1) * 4;
    C.beginPath(); C.moveTo(x, y);
    C.bezierCurveTo(x - L * .35, y - L * .3 + w1, x - L * .45 + w2, y - L * .75, x - L * .35 + w2 * 1.4, y - L);
    C.bezierCurveTo(x - L * .2 + w2, y - L * .7, x - L * .12 + w1, y - L * .3, x + 3, y + 1); C.closePath();
    C.fillStyle = lg(y - L, y, [[0, rgba('#8a4dff', 0)], [.5, rgba('#4a1fb0', .55)], [1, 'rgba(20,8,40,.9)']]); C.fill();
    C.lineWidth = .8; C.strokeStyle = rgba('#b07cff', .55); C.stroke();
  });
  for (let n = 0; n < 5; n++) {   // 피어오르는 보랏빛 불씨
    const u = (now / 1400 + n / 5 + o.i * .11) % 1;
    C.fillStyle = rgba('#d9b8ff', .8 * (1 - u)); C.beginPath(); C.arc(-14 - u * 8 + Math.sin(ph * 2 + n * 3) * 2.5, -18 - u * 20, .4 + 1.1 * (1 - u), 0, 7); C.fill();
  }
  tracks(o, -23, 46, 8.5, 4.2, [-17, -8.5, 0, 8.5, 17]);
  C.beginPath(); C.moveTo(-24, -8.2); C.lineTo(23, -8.2); C.lineTo(19, -4); C.lineTo(-20, -4); C.closePath();   // 각진 암흑 스커트
  C.fillStyle = '#120a22'; C.fill(); C.lineWidth = 1; C.strokeStyle = rgba(k.acc, .7); C.stroke();
  paint(o, o.tp.hull, -15, -7, SHF);
  C.save(); C.clip(o.tp.hull);
  C.strokeStyle = rgba(k.acc, .35); C.lineWidth = .8;   // 스텔스 패널 선
  C.beginPath(); C.moveTo(-8, -14.5); C.lineTo(-13, -7); C.moveTo(4, -14.5); C.lineTo(-1, -7); C.moveTo(15, -12.3); C.lineTo(11, -7); C.stroke();
  const sg = C.createLinearGradient(-20, 0, 22, 0); sg.addColorStop(0, rgba(k.acc, 0)); sg.addColorStop(.5, rgba(k.acc, .5 + .45 * pu)); sg.addColorStop(1, rgba('#efe0ff', .9));
  C.fillStyle = sg; C.fillRect(-22, -11.2, 46, 1.4);   // 차체를 가르는 보랏빛 빛줄기
  C.restore();
  glow(22, -9.6, 6, k.acc, .15 + .45 * pu); lamp(21, -10.3, '#efe0ff');
  [[[-9, -21], [-23, -29], [-15, -19.5]], [[-5, -23.5], [-15, -32], [-9, -22]]].forEach(pts => {   // 포탑 뒤로 휘어진 그림자 뿔
    C.beginPath(); pts.forEach(([x, y], n) => n ? C.lineTo(x, y) : C.moveTo(x, y)); C.closePath();
    C.fillStyle = '#150b28'; C.fill(); C.lineWidth = .9; C.strokeStyle = rgba(k.acc, .8); C.stroke();
  });
  paint(o, o.tp.turret, -24, -14.5, STF);
  C.save(); C.translate(-9.3, -23.5); C.scale(.36, .36);   // 포탑 위 초승달 문장
  C.shadowColor = k.acc; C.shadowBlur = 6; C.fillStyle = rgba(k.acc, .75 + .25 * pu); C.fill(CRES);
  C.shadowBlur = 0; C.lineWidth = 2; C.strokeStyle = rgba('#efe0ff', .7); C.stroke(CRES);
  C.restore();
  C.beginPath(); C.moveTo(2.5, -18.2); C.lineTo(12.5, -20.6); C.lineTo(11.2, -17.4); C.lineTo(4.5, -16.8); C.closePath(); C.fillStyle = '#0b0614'; C.fill();   // 비스듬히 찢어진 눈
  glow(8.5, -18.6, 9, k.acc, .3 + .35 * pu);
  C.beginPath(); C.moveTo(4, -18); C.lineTo(12, -20); C.lineTo(10.8, -18); C.lineTo(5.2, -17.4); C.closePath(); C.fillStyle = rgba('#e9d6ff', .85 + .15 * pu); C.fill();
};
// 피닉스: 불꽃 날개를 단 화염 탱크 — 부활 전엔 날개가 어둡게 가라앉아 있고, 부활하면 활활 타오르며 화염 포신으로 바뀌어요
TK.phoenix = { acc: '#ff6a2a', acc2: '#ffd23a' }; TPK.phoenix = TPK.incendiary;
BARREL.phoenix = function (o) { (o.rv ? BARREL.incendiary : BARREL.basic)(o); };
BODY.phoenix = function (o) {
  const t = o.now;
  if (!o.rv) {   // 부활 전: 잿빛 동체 · 접힌 채 식어 있는 깃털 · 꺼져 가는 불씨
    const flap = Math.sin(t / 460 + o.i) * 1.1;
    for (let n = 0; n < 4; n++) {
      const L = 10 + n * 4, rise = 2 + n * 3.5 + flap * (n + 1) * .4;
      const gr = C.createLinearGradient(-10, -19, -10 - L, -19 - rise); gr.addColorStop(0, '#6a4a3e'); gr.addColorStop(1, '#2e2220');
      C.fillStyle = gr; C.beginPath(); C.moveTo(-9, -18.5); C.quadraticCurveTo(-9 - L * .5, -19 - rise * 1.3, -9 - L, -16 - rise); C.quadraticCurveTo(-9 - L * .55, -17 - rise * .3, -9, -15.5); C.closePath(); C.fill();
    }
    const k0 = o.k, c0 = [o.col, o.lite, o.edge]; o.k = { acc: '#9a6e58', acc2: '#5e463a' }; o.col = '#5f5450'; o.lite = '#8a7b72'; o.edge = '#2e2624';   // 잿빛으로 식은 차체
    BODY.basic(o); o.k = k0; [o.col, o.lite, o.edge] = c0;
    C.save(); C.globalCompositeOperation = 'lighter';
    glow(-10, -19, 6, '#ff8a3a', .16 + .1 * Math.sin(t / 380 + o.i));
    for (let n = 0; n < 3; n++) { const f = .5 + .5 * Math.sin(t / (300 + n * 70) + n * 2 + o.i); C.fillStyle = `rgba(255,110,40,${.25 * f})`; C.beginPath(); C.arc(-6 + n * 6, -12 + (n % 2) * 3, 1.1, 0, 7); C.fill(); }   // 갈라진 틈의 불씨
    C.restore();
    return;
  }
  // 부활 뒤: 금빛 · 주황으로 타오르는 동체 + 활짝 편 불꽃 날개 + 꼬리 불길 + 불꽃 볏 + 피어오르는 불씨
  const k = o.k, flap = Math.sin(t / 130 + o.i);
  C.save(); C.globalCompositeOperation = 'lighter';
  const au = C.createRadialGradient(0, -14, 2, 0, -14, 34); au.addColorStop(0, `rgba(255,150,40,${.35 + .1 * flap})`); au.addColorStop(1, 'rgba(255,60,10,0)');   // 열기 오라
  C.fillStyle = au; C.beginPath(); C.arc(0, -14, 34, 0, 7); C.fill();
  for (let n = 0; n < 4; n++) {   // 꼬리 불길 (뒤쪽으로 흘러요)
    const f = .75 + .25 * Math.sin(t / 70 + n * 1.7 + o.i), L = (14 + n * 5) * f, yy = -9 - n * 2.4;
    const g = C.createLinearGradient(-14, yy, -14 - L, yy); g.addColorStop(0, 'rgba(255,230,140,.9)'); g.addColorStop(.5, 'rgba(255,120,30,.7)'); g.addColorStop(1, 'rgba(255,40,10,0)');
    C.fillStyle = g; C.beginPath(); C.moveTo(-13, yy - 2.4); C.quadraticCurveTo(-14 - L * .6, yy - 4 + Math.sin(t / 90 + n) * 2, -14 - L, yy); C.quadraticCurveTo(-14 - L * .6, yy + 3, -13, yy + 2.4); C.fill();
  }
  C.restore();
  for (let n = 5; n >= 0; n--) {   // 불꽃 날개: 깃털 6장이 부채처럼 위·뒤로 활짝 펴져서 크게 퍼덕여요
    const an = (28 + n * 19 + flap * 9) * Math.PI / 180, L = 15 + n * 2.6 + (n === 3 || n === 4 ? 5 : 0), bx = -6, by = -18;
    const tx = bx - Math.cos(an) * L, ty = by - Math.sin(an) * L, nx = -Math.sin(an) * 4.2, ny = Math.cos(an) * 4.2;
    const gr = C.createLinearGradient(bx, by, tx, ty); gr.addColorStop(0, '#fff3c0'); gr.addColorStop(.35, '#ffc23a'); gr.addColorStop(.8, '#ff6a1e'); gr.addColorStop(1, 'rgba(230,40,10,.35)');
    C.fillStyle = gr; C.strokeStyle = 'rgba(150,30,5,.55)'; C.lineWidth = .8;
    C.beginPath(); C.moveTo(bx, by); C.quadraticCurveTo((bx + tx) / 2 + nx, (by + ty) / 2 + ny, tx, ty); C.quadraticCurveTo((bx + tx) / 2 - nx * .5, (by + ty) / 2 - ny * .5, bx, by); C.fill(); C.stroke();
    C.save(); C.globalCompositeOperation = 'lighter'; C.fillStyle = `rgba(255,${150 + n * 15},40,.6)`; flame(tx, ty + 1, 2 + .9 * Math.sin(t / 60 + n * 1.3)); C.fill(); C.restore();   // 깃털 끝 불꽃
  }
  const c0 = [o.col, o.lite, o.edge]; o.col = '#ff6a1e'; o.lite = '#ffc04a'; o.edge = '#8a2408';   // 금빛 · 주황으로 타오르는 차체
  BODY.incendiary(o); [o.col, o.lite, o.edge] = c0;
  C.save(); C.globalCompositeOperation = 'lighter';
  glow(-1, -21, 18, k.acc, .4 + .18 * Math.sin(t / 110 + o.i));
  for (let n = 0; n < 5; n++) {   // 포탑 위 불꽃 볏 (가운데가 가장 높아요)
    const f = .7 + .3 * Math.sin(t / 75 + n * 2 + o.i), x = -8 + n * 4;
    C.fillStyle = n === 2 ? 'rgba(255,245,200,.95)' : rgba(n % 2 ? k.acc2 : k.acc, .85); flame(x, -25, (n === 2 ? 6.5 : n % 2 ? 5 : 3.6) * f); C.fill();
  }
  for (let n = 0; n < 7; n++) {   // 위로 피어오르는 불씨
    const ph = (t / 1100 + n * .143 + o.i * .37) % 1, x = -12 + n * 4 + Math.sin(t / 300 + n * 2) * 3, y = -16 - ph * 42;
    C.fillStyle = `rgba(255,${180 + (n % 3) * 25},${60 + (n % 2) * 40},${(1 - ph) * .9})`; C.beginPath(); C.arc(x, y, 1.6 * (1 - ph * .5), 0, 7); C.fill();
  }
  C.restore();
};
TK.escalation = { acc: '#ffb347', acc2: '#ff4d6a' }; TPK.escalation = TPK.basic; BARREL.escalation = BARREL.basic; BODY.escalation = BODY.basic;
TK.swap = { acc: '#ff5fd2', acc2: '#4de8ff' };   // 🔁 스왑: 분홍 + 하늘색 두 고리
TPK.swap = { hull: new Path2D('M-20 -7L-22 -11L-17 -15.5L16 -15.5L22 -11L20 -7Z'), turret: new Path2D('M-8 -15.5C-8 -23 -3.5 -26.5 2 -26.5C7.5 -26.5 12 -23 12 -15.5Z') };
TK.cactus = { acc: '#8fe35a', acc2: '#ff7ab8' };   // 🌵 캑터스: 선인장 초록 + 분홍 꽃
TPK.cactus = { hull: new Path2D('M-21 -7L-21 -12.5L-16 -16L15 -16L22 -11L22 -7Z'), turret: new Path2D('M-10 -16C-10 -24 -5 -27.5 1 -27.5C8 -27.5 12 -23 12 -16Z') };   // 에스컬레이션: 차체는 기본 탱크와 같고 포인트 색만 달라요
// ===== 탱크 외형 2판: 탱크마다 개성에 맞는 차대(바퀴·궤도·호버·다리·고정대) + 차체 + 포신 =====
// 기준: 오른쪽을 보는 탱크 · 땅이 y=0 · 위로 갈수록 y 가 작아져요 · 포신은 (8, -19.5) 에서 조준 방향으로 그려져요
// 차체 기본색은 플레이어 색(o.col) · 포인트 색은 탱크마다(o.k.acc / o.k.acc2)
(function () {
  const P = pts => { const p = new Path2D(); pts.forEach(([x, y], k) => k ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
  const dark = '#0c0f19', metal = '#232a40';
  const fillP = (p, fill, stroke, lw = 1.2) => { C.fillStyle = fill; C.fill(p); if (stroke) { C.lineWidth = lw; C.strokeStyle = stroke; C.stroke(p); } };
  const circ = (x, y, r, fill, stroke, lw = 1) => { C.beginPath(); C.arc(x, y, r, 0, 7); C.fillStyle = fill; C.fill(); if (stroke) { C.lineWidth = lw; C.strokeStyle = stroke; C.stroke(); } };
  const steel = (y0, y1) => lg(y0, y1, STEEL);
  const T = o => o.now / 1000;

  // ---------- 차대 ----------
  function trk(o, x, w, h, n, opt = {}) {   // 궤도: 마디가 보이는 고무 궤도 · 윗면 반사광 · 테두리 있는 보기륜 · 도는 구동륜
    const r = h / 2;
    rr(x, -h, w, h, r); C.fillStyle = lg(-h, 0, [[0, '#262c40'], [.45, '#10131e'], [1, '#05070d']]); C.fill(); C.lineWidth = 1.3; C.strokeStyle = o.edge; C.stroke();
    C.save(); rr(x, -h, w, h, r); C.clip();
    C.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < w; k += 2.6) C.fillRect(x + k, -h, 1.2, h);   // 궤도 마디
    C.fillStyle = 'rgba(255,255,255,.22)'; C.fillRect(x + r * .6, -h + .5, w - r * 1.2, .9);                // 윗면 반사광
    C.restore();
    for (let k = 0; k < n; k++) {
      const wx = x + r + (w - 2 * r) * (n === 1 ? .5 : k / (n - 1)), end = k === 0 || k === n - 1, wr = end ? r * .8 : r * .66;
      circ(wx, -r, wr, lg(-r - wr, -r + wr, [[0, '#3a4260'], [1, '#12162a']]), rgba(o.col, .95), 1.1);
      circ(wx, -r, wr * .55, lg(-r - wr, -r + wr, [[0, shade(o.col, .35)], [1, shade(o.col, -.45)]]));
      if (end && opt.sprocket !== false) { C.save(); C.translate(wx, -r); C.rotate(o.now / 400); C.fillStyle = o.lite; for (let j = 0; j < 6; j++) { C.rotate(Math.PI / 3); C.fillRect(wr * .3, -.45, wr * .55, .9); } C.restore(); }
      circ(wx, -r, wr * .18, '#e8eeff');
    }
    if (opt.skirt) { rr(x + 2, -h - 3, w - 4, 5, 2); C.fillStyle = lg(-h - 3, -h + 2, [[0, shade(o.col, .3)], [1, shade(o.col, -.5)]]); C.fill(); C.lineWidth = 1; C.strokeStyle = o.lite; C.stroke(); for (let k = 0; k < 5; k++) { const sx = x + 6 + k * (w - 12) / 4; C.fillStyle = rgba('#000', .35); C.fillRect(sx, -h - 2, 1, 3); circ(sx + 2.4, -h - .6, .6, o.lite); } }
  }
  function tires(o, xs, r, y = 0) {   // 큰 고무 바퀴 (장갑차)
    xs.forEach(x => { circ(x, y - r, r, '#141824', o.edge, 1.4); circ(x, y - r, r * .55, steel(y - r * 1.6, y), null); circ(x, y - r, r * .2, o.col); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + o.now / 500; C.fillStyle = '#2a3048'; C.fillRect(x + Math.cos(a) * r * .8 - .6, y - r + Math.sin(a) * r * .8 - .6, 1.2, 1.2); } });
  }
  function hover(o, x, w, col) {   // 호버: 바닥 추진기에서 빛이 뿜어져요 (바퀴 없음)
    const f = .6 + .4 * Math.sin(o.now / 90 + o.i);
    C.save(); C.globalCompositeOperation = 'lighter';
    const g = C.createLinearGradient(0, -5, 0, 3); g.addColorStop(0, rgba(col, .8 * f)); g.addColorStop(1, rgba(col, 0));
    C.fillStyle = g; [x + 6, x + w / 2, x + w - 6].forEach(cx => { C.beginPath(); C.moveTo(cx - 5, -4); C.lineTo(cx + 5, -4); C.lineTo(cx + 3, 2.5); C.lineTo(cx - 3, 2.5); C.fill(); });
    C.restore();
    rr(x, -7.5, w, 4, 2); C.fillStyle = metal; C.fill(); C.lineWidth = 1; C.strokeStyle = o.edge; C.stroke();
    [x + 6, x + w / 2, x + w - 6].forEach(cx => { rr(cx - 4, -5, 8, 2.2, 1); C.fillStyle = rgba(col, .6 + .4 * f); C.fill(); });
  }
  function legs(o, col) {   // 기계 다리 4개: 무릎이 꺾인 거미 다리 · 걸음에 맞춰 살짝 움직여요
    const t = o.now / 260 + o.i;
    [[-17, 1], [-8, -1], [8, 1], [17, -1]].forEach(([hx, ph], k) => {
      const lift = Math.max(0, Math.sin(t + k * 1.6)) * 1.4, kx = hx + (hx < 0 ? -5 : 5), ky = -11 - lift, fx = hx + (hx < 0 ? -3 : 3);
      C.lineCap = 'round'; C.strokeStyle = o.edge; C.lineWidth = 4.4; C.beginPath(); C.moveTo(hx, -9); C.lineTo(kx, ky); C.lineTo(fx, -lift * .4); C.stroke();
      C.strokeStyle = shade(o.col, -.15); C.lineWidth = 2.6; C.beginPath(); C.moveTo(hx, -9); C.lineTo(kx, ky); C.lineTo(fx, -lift * .4); C.stroke();
      circ(kx, ky, 1.8, col || o.lite); C.fillStyle = metal; C.fillRect(fx - 2.4, -1.4 - lift * .4, 4.8, 1.6);
    });
  }
  function outrig(o) {   // 고정대: 바퀴 대신 땅에 박은 지지대 4개 (움직일 수 없는 포대)
    [[-21, -12], [-9, -6], [9, 6], [21, 12]].forEach(([fx, hx]) => { C.strokeStyle = o.edge; C.lineWidth = 3.2; C.lineCap = 'round'; C.beginPath(); C.moveTo(hx, -8); C.lineTo(fx, -1.5); C.stroke(); C.strokeStyle = steel(-8, 0); C.lineWidth = 1.8; C.beginPath(); C.moveTo(hx, -8); C.lineTo(fx, -1.5); C.stroke(); C.fillStyle = metal; C.fillRect(fx - 3.5, -1.8, 7, 1.8); });
    rr(-14, -10.5, 28, 4.5, 1.5); C.fillStyle = metal; C.fill(); C.lineWidth = 1; C.strokeStyle = o.edge; C.stroke();
  }
  function springs(o, xs) {   // 스프링 바퀴: 공 바퀴가 코일 위에서 통통 튀어요
    xs.forEach((x, k) => {
      const b = Math.abs(Math.sin(o.now / 230 + k * 1.3 + o.i)) * 2.2, top = -12, bot = -6 + b * .3;
      C.strokeStyle = o.k.acc; C.lineWidth = 1.4; C.beginPath(); for (let j = 0; j <= 6; j++) { const y = top + (bot - top) * j / 6; C.lineTo(x + (j % 2 ? 2.6 : -2.6), y); } C.stroke();
      circ(x, -4.6 + b * .2, 4.6, lg(-9, 0, [[0, shade(o.k.acc2, .4)], [1, shade(o.k.acc2, -.4)]]), o.edge, 1.2);
      circ(x - 1.4, -6.2, 1.2, 'rgba(255,255,255,.7)');
    });
  }
  function gloss(o, path, y0, y1, seams) {   // 금속 광택: 윗부분 반사광 · 아랫부분 그늘 · 테두리 빛 · 이음선 · 리벳
    C.save(); C.clip(path);
    const h = y1 - y0;
    C.fillStyle = lg(y0, y0 + h * .45, [[0, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]); C.fillRect(-40, y0, 80, h * .45);
    C.fillStyle = lg(y1 - h * .35, y1, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,10,.35)']]); C.fillRect(-40, y1 - h * .35, 80, h * .35);
    if (seams) { C.strokeStyle = 'rgba(0,0,0,.28)'; C.lineWidth = .7; seams.forEach(sx => { C.beginPath(); C.moveTo(sx, y0); C.lineTo(sx - 1, y1); C.stroke(); }); C.strokeStyle = 'rgba(255,255,255,.12)'; seams.forEach(sx => { C.beginPath(); C.moveTo(sx + .8, y0); C.lineTo(sx - .2, y1); C.stroke(); }); }
    C.restore();
    C.save(); C.lineWidth = .8; C.strokeStyle = 'rgba(255,255,255,.32)'; C.setLineDash([]); C.clip(path); C.beginPath(); C.rect(-40, y0 - 2, 80, 2.6); C.clip(); C.stroke(path); C.restore();   // 윗면 테두리 빛
  }
  const HF2 = [.14, -.1, -.5], TF2 = [.26, -.02, -.42];   // 대비를 키운 명암 (윗면은 밝게, 아랫면은 깊게)
  const hullP = (o, path, y0, y1) => {
    paint(o, path, y0, y1, HF2);
    const h = y1 - y0, mid = y0 + h * .6;
    C.save(); C.clip(path);
    C.fillStyle = lg(mid, y1, [[0, shade(o.col, -.55)], [1, shade(o.col, -.8)]]); C.fillRect(-40, mid, 80, y1 - mid);   // 아래쪽 장갑 띠 (어두운 두 톤 도색)
    C.fillStyle = 'rgba(255,255,255,.06)'; for (let k = -24; k < 26; k += 3) C.fillRect(k, mid + 1.4, 1.4, y1 - mid - 1.6);   // 장갑 띠의 결
    C.save(); C.globalCompositeOperation = 'lighter'; const f = .7 + .3 * Math.sin(o.now / 500 + o.i);   // 두 톤 경계의 네온 선
    C.fillStyle = rgba(o.k.acc, .85 * f); C.fillRect(-40, mid - .55, 80, 1.1); C.fillStyle = rgba(o.k.acc, .25 * f); C.fillRect(-40, mid - 1.8, 80, 3.6); C.restore();
    C.restore();
    gloss(o, path, y0, y1, [-9, 4]);
    for (const rx of [-16, -12, 12, 16]) circ(rx, y0 + 1.8, .55, 'rgba(255,255,255,.6)');   // 리벳
    C.fillStyle = 'rgba(0,0,0,.45)'; for (let k = 0; k < 3; k++) C.fillRect(-19 + k * 2, y0 + 2.6, 1, Math.min(3, h * .3));   // 뒤쪽 환기구
  };
  const turP = (o, path, y0, y1) => {
    paint(o, path, y0, y1, TF2); gloss(o, path, y0, y1, null);
    C.save(); C.clip(path); C.fillStyle = 'rgba(0,0,0,.3)'; C.fillRect(-30, y1 - 1.8, 60, 1.8);   // 포탑 아래 그늘
    C.globalCompositeOperation = 'lighter'; C.fillStyle = rgba(o.k.acc, .5); C.fillRect(-30, y1 - 2.6, 60, .8); C.restore();   // 포탑 테두리 네온
  };

  const stripe = (x, y, w, h, c) => { C.fillStyle = c; C.fillRect(x, y, w, h); };
  const hazard = (x, y, w, h, c1 = '#ffd23a', c2 = '#14141c') => { C.save(); C.beginPath(); C.rect(x, y, w, h); C.clip(); C.fillStyle = c2; C.fillRect(x, y, w, h); C.fillStyle = c1; for (let k = -h; k < w; k += 5) { C.beginPath(); C.moveTo(x + k, y + h); C.lineTo(x + k + h, y); C.lineTo(x + k + h + 2.5, y); C.lineTo(x + k + 2.5, y + h); C.fill(); } C.restore(); };

  const B = {}, R = {};   // B: 차체 · R: 포신

  // 기본탄: 균형 잡힌 정통 전차 — 둥근 포탑 · 별 마크 · 포구 제퇴기
  B.basic = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -12], [-17, -15.5], [15, -15.5], [22, -10.5], [22, -8]]), -15.5, -8); lamp(19, -12.5); turP(o, new Path2D('M-11 -15.5C-11 -22 -6 -25 1 -25C9 -25 13 -21 13 -15.5Z'), -25, -15.5);
    C.fillStyle = o.k.acc; C.save(); C.translate(-3, -20); C.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.3 : 3, a = -Math.PI / 2 + k * Math.PI / 5; C.lineTo(Math.cos(a) * r, Math.sin(a) * r); } C.fill(); C.restore();
    C.strokeStyle = o.edge; C.lineWidth = 1; C.beginPath(); C.moveTo(-8, -27); C.lineTo(-10, -34); C.stroke(); };
  R.basic = o => { C.fillStyle = steel(-2.6, 2.6); C.fillRect(0, -2.4, 19, 4.8); C.fillStyle = '#2a2f44'; C.fillRect(5, -2.9, 1.6, 5.8); C.fillStyle = steel(-3.6, 3.6); C.fillRect(18, -3.4, 4, 6.8); C.fillStyle = dark; C.fillRect(19.2, -3.4, .8, 6.8); };

  // 소이탄: 화염방사 전차 — 등에 연료통 2개 · 넓은 노즐 · 점화 불꽃
  B.incendiary = o => { trk(o, -22, 44, 8.5, 5); hullP(o, P([[-20, -8], [-20, -13], [-14, -16], [16, -16], [22, -11], [22, -8]]), -16, -8);
    for (const x of [-19, -12.5]) { rr(x, -27, 6, 11.5, 3); C.fillStyle = lg(-27, -15.5, [[0, '#ff9a5a'], [.5, '#d8360c'], [1, '#6a1404']]); C.fill(); C.lineWidth = 1; C.strokeStyle = '#3a0a02'; C.stroke(); hazard(x + .5, -22, 5, 2.2); }
    C.strokeStyle = '#a8a8b8'; C.lineWidth = 1.4; C.beginPath(); C.moveTo(-9, -24); C.quadraticCurveTo(-3, -28, 2, -22); C.stroke();   // 연료관
    turP(o, P([[-6, -16], [-4, -22], [8, -22], [12, -16]]), -22, -16);
    for (let k = 0; k < 3; k++) { C.fillStyle = k === 1 ? o.k.acc2 : o.k.acc; flame(-4 + k * 7, -9.5, 2.2); C.fill(); C.fillStyle = 'rgba(255,240,180,.8)'; flame(-4 + k * 7, -9.5, 1); C.fill(); } };   // 차체 옆 불꽃 무늬
  R.incendiary = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 13, 4); C.fillStyle = '#3a3f54'; for (let k = 0; k < 3; k++) C.fillRect(3 + k * 3.4, -2.6, 1.2, 5.2);
    C.fillStyle = lg(-4, 4, [[0, '#ffb070'], [1, '#8a2a08']]); C.beginPath(); C.moveTo(13, -2.4); C.lineTo(20, -4.2); C.lineTo(20, 4.2); C.lineTo(13, 2.4); C.fill();
    C.save(); C.globalCompositeOperation = 'lighter'; const f = .7 + .3 * Math.sin(o.now / 60 + o.i); C.fillStyle = rgba(o.k.acc2, .9); C.save(); C.translate(21, 0); C.rotate(Math.PI / 2); flame(0, 0, 2.6 * f); C.fill(); C.restore(); glow(21, 0, 6, o.k.acc, .5); C.restore(); };

  // 집속탄: 다연장 로켓 — 포탑 대신 로켓 발사 상자(4×2)가 조준 방향으로 돌아가요
  B.cluster = o => { trk(o, -22, 44, 8.5, 5); hullP(o, P([[-21, -8], [-21, -14], [-18, -16], [18, -16], [22, -12], [22, -8]]), -16, -8); hazard(-18, -13.5, 30, 3);
    rr(2, -21, 12, 5.5, 1.5); C.fillStyle = metal; C.fill(); C.lineWidth = 1; C.strokeStyle = o.edge; C.stroke(); C.fillStyle = '#9aa6c2'; C.fillRect(-14, -21, 2, 5); };
  R.cluster = o => { rr(-4, -6.5, 22, 13, 2); C.fillStyle = lg(-6.5, 6.5, [[0, shade(o.col, .35)], [1, shade(o.col, -.45)]]); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const y = -3.2 + r * 6.4, x = 0 + c * 4.6; circ(x + 2, y, 2, dark); circ(x + 2, y, 1.1, c % 2 ? o.k.acc : '#ff4d4d'); }
    C.fillStyle = o.k.acc; C.fillRect(-4, -7.5, 22, 1.2); };

  // 유도탄: 레이더 장갑차 — 큰 바퀴 3개 · 등의 회전 레이더 · 미사일 레일
  B.homing = o => { tires(o, [-14, 0, 14], 5.2); hullP(o, P([[-22, -8], [-21, -14], [-14, -17], [14, -17], [23, -11], [22, -8]]), -17, -8);
    C.fillStyle = rgba(o.k.acc, .85); C.fillRect(-12, -13, 22, 1.5);
    C.save(); C.translate(-12, -22); const sw = Math.cos(o.now / 500 + o.i); C.scale(sw, 1); C.fillStyle = lg(-6, 6, [[0, '#e6f4ff'], [1, '#6a8ab0']]); C.beginPath(); C.ellipse(0, 0, 6.5, 4, 0, 0, 7); C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); C.restore();
    C.strokeStyle = o.edge; C.lineWidth = 1.6; C.beginPath(); C.moveTo(-12, -17); C.lineTo(-12, -21); C.stroke(); beacon(o, -12, -22, o.k.acc);
    turP(o, P([[0, -17], [2, -21], [12, -21], [14, -17]]), -21, -17); };
  R.homing = o => { C.fillStyle = metal; C.fillRect(-1, 1.8, 20, 2); C.fillStyle = '#eef3ff'; rr(1, -2.4, 16, 4.2, 2); C.fill(); C.fillStyle = '#ff4d4d'; C.beginPath(); C.moveTo(17, -2.4); C.lineTo(22, -.3); C.lineTo(17, 1.8); C.fill();
    C.fillStyle = o.k.acc; C.beginPath(); C.moveTo(2, -2.4); C.lineTo(-1, -4.6); C.lineTo(5, -2.4); C.fill(); C.beginPath(); C.moveTo(2, 1.8); C.lineTo(-1, 4); C.lineTo(5, 1.8); C.fill(); glow(20, -.3, 4, o.k.acc, .5 + .3 * Math.sin(o.now / 120)); };

  // 광폭탄: 육중한 중전차 — 넓은 궤도 + 옆 장갑판 · 볼트 박힌 상자 포탑 · 굵고 짧은 포신
  B.heavy = o => { trk(o, -25, 50, 10, 7, { skirt: true }); hullP(o, P([[-24, -10], [-24, -16], [-20, -19], [18, -19], [25, -13], [25, -10]]), -19, -10);
    turP(o, P([[-15, -19], [-13, -28], [10, -28], [15, -23], [15, -19]]), -28, -19); C.fillStyle = rgba('#000', .3); C.fillRect(-13, -24, 26, 1);
    for (let k = 0; k < 4; k++) circ(-11 + k * 6.5, -26, .9, o.lite); rr(-20, -33, 9, 5, 1); C.fillStyle = metal; C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); stripe(-19, -31, 7, 1.2, o.k.acc); };
  R.heavy = o => { C.fillStyle = steel(-4, 4); C.fillRect(0, -3.8, 17, 7.6); C.fillStyle = '#2a2f44'; C.fillRect(4, -4.4, 2.4, 8.8); C.fillRect(9, -4.4, 1.4, 8.8);
    rr(16, -5.2, 6, 10.4, 1.2); C.fillStyle = steel(-5, 5); C.fill(); C.fillStyle = dark; for (let k = 0; k < 3; k++) C.fillRect(17.2 + k * 1.6, -4.2, .8, 8.4); };

  // 관통탄: 굴착 전차 — 쐐기 차체 · 포신 자리에 회전하는 드릴
  B.pierce = o => { trk(o, -22, 44, 8.5, 5); hullP(o, P([[-21, -8], [-21, -13], [-16, -16], [10, -16], [23, -9], [22, -8]]), -16, -8); hazard(-18, -12, 18, 2.6, o.k.acc);
    turP(o, P([[-10, -16], [-7, -23], [6, -23], [11, -16]]), -23, -16); circ(-4, -19.5, 1.6, o.k.acc2); };
  R.pierce = o => { C.fillStyle = steel(-3, 3); C.fillRect(0, -2.6, 8, 5.2); C.save(); C.translate(8, 0); C.beginPath(); C.moveTo(0, -4.4); C.lineTo(15, 0); C.lineTo(0, 4.4); C.closePath(); C.fillStyle = lg(-4.4, 4.4, [[0, '#f4f7ff'], [.5, '#a8b4d0'], [1, '#4b556e']]); C.fill(); C.clip();
    const ph = (o.now / 60) % 4; C.strokeStyle = o.k.acc; C.lineWidth = 1.3; for (let k = -2; k < 6; k++) { const x = k * 4 + ph; C.beginPath(); C.moveTo(x, -5); C.lineTo(x + 3, 5); C.stroke(); } C.restore(); };

  // 레이저: 호버 고속정 — 낮은 쐐기 차체 · 빛 줄 · 끝에 프리즘 결정
  B.laser = o => { hover(o, -22, 44, o.k.acc); hullP(o, P([[-22, -7.5], [-19, -12], [10, -14], [24, -9], [22, -7.5]]), -14, -7.5);
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(o.k.acc, .85); C.lineWidth = 1; C.beginPath(); C.moveTo(-18, -10); C.lineTo(16, -11); C.stroke(); C.restore();
    turP(o, P([[-6, -13], [-2, -19], [10, -19], [13, -13]]), -19, -13); C.fillStyle = rgba(o.k.acc, .7); C.fillRect(0, -17.5, 8, 1.6); };
  R.laser = o => { C.fillStyle = steel(-1.6, 1.6); C.fillRect(0, -1.4, 17, 2.8); C.fillStyle = metal; for (let k = 0; k < 3; k++) C.fillRect(4 + k * 4, -2.4, 1.2, 4.8);
    const f = .6 + .4 * Math.sin(o.now / 100 + o.i); C.save(); C.translate(20, 0); C.rotate(o.now / 900); C.fillStyle = rgba(o.k.acc, .9); C.beginPath(); C.moveTo(0, -4); C.lineTo(3, 0); C.lineTo(0, 4); C.lineTo(-3, 0); C.fill(); C.fillStyle = 'rgba(255,255,255,.8)'; C.beginPath(); C.moveTo(0, -4); C.lineTo(1, 0); C.lineTo(-3, 0); C.fill(); C.restore(); glow(20, 0, 8, o.k.acc, .45 * f); };

  // 융단 폭격: 지휘 차량 — 앞은 바퀴 · 뒤는 궤도(하프트랙) · 안테나 3개 · 경광등
  B.carpet = o => { trk(o, -22, 26, 8, 4); tires(o, [14], 5); hullP(o, P([[-21, -8], [-21, -18], [-2, -18], [4, -14], [22, -13], [22, -8]]), -18, -8);
    C.fillStyle = rgba('#a8e0ff', .7); C.fillRect(-1, -16, 5, 3.4); C.fillStyle = o.k.acc; C.fillRect(-20, -12, 18, 1.6);
    [-18, -14, -10].forEach((x, k) => { C.strokeStyle = o.edge; C.lineWidth = 1; C.beginPath(); C.moveTo(x, -18); C.lineTo(x + (k - 1), -28 - k * 2); C.stroke(); });
    beacon(o, -6, -20, '#ff3a3a'); turP(o, P([[3, -14], [4, -19], [12, -19], [13, -14]]), -19, -14); };
  R.carpet = o => { C.fillStyle = steel(-2.4, 2.4); C.fillRect(0, -2.2, 12, 4.4); rr(11, -3.2, 5, 6.4, 1.4); C.fillStyle = '#ff5a3c'; C.fill(); C.fillStyle = dark; C.fillRect(15, -2, 1, 4); glow(16, 0, 5, '#ff5a3c', .4 + .3 * Math.sin(o.now / 150)); };

  // 범퍼: 통통 튀는 공 탱크 — 코일 스프링 공 바퀴 · 동글동글 거품 차체 · 공 포탑
  B.bumper = o => { springs(o, [-14, 0, 14]); hullP(o, new Path2D('M-20 -11C-22 -19 -12 -21 0 -21C12 -21 22 -19 20 -11C18 -8 -18 -8 -20 -11Z'), -21, -9);
    C.fillStyle = 'rgba(255,255,255,.35)'; C.beginPath(); C.ellipse(-8, -18, 6, 1.6, -.1, 0, 7); C.fill();
    const b = Math.sin(o.now / 230 + o.i) * .8; circ(2, -24 + b, 6.5, lg(-31, -17, [[0, shade(o.col, .5)], [1, shade(o.col, -.35)]]), o.lite, 1.2); circ(0, -26 + b, 1.8, 'rgba(255,255,255,.7)'); };
  R.bumper = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 12, 4); rr(11, -3, 3, 6, 1); C.fillStyle = metal; C.fill(); const b = Math.abs(Math.sin(o.now / 200 + o.i)) * 1.5; circ(17 + b, 0, 3.6, o.k.acc2, o.edge, 1); circ(16 + b, -1.2, 1, 'rgba(255,255,255,.8)'); };

  // 스나이퍼: 엎드린 저격 전차 — 아주 낮은 차체 · 위장망 · 길고 가는 포신 + 조준경 + 양각대
  B.sniper = o => { trk(o, -23, 46, 7, 6); hullP(o, P([[-22, -7], [-22, -11], [-18, -13], [18, -13], [23, -9], [23, -7]]), -13, -7);
    const leaf = ['#3a5a2a', '#5a7a34', '#2a4220']; for (let k = 0; k < 9; k++) { C.fillStyle = leaf[k % 3]; C.beginPath(); C.ellipse(-19 + k * 4.4, -13 + (k % 2) * 1.2, 3, 1.6, k * .5, 0, 7); C.fill(); }
    turP(o, P([[-6, -13], [-4, -18], [10, -18], [12, -13]]), -18, -13); circ(-14, -14, 1.2, '#ff3a3a'); };
  R.sniper = o => { C.fillStyle = steel(-1.3, 1.3); C.fillRect(0, -1.2, 32, 2.4); C.fillStyle = '#2a2f44'; C.fillRect(30, -1.8, 4, 3.6);
    rr(4, -5.6, 10, 2.8, 1.4); C.fillStyle = metal; C.fill(); circ(14, -4.2, 1.6, rgba(o.k.acc, .9)); C.fillStyle = o.edge; C.fillRect(7, -3, 1, 2);
    C.strokeStyle = metal; C.lineWidth = 1; C.beginPath(); C.moveTo(22, 1); C.lineTo(20, 5); C.moveTo(22, 1); C.lineTo(24, 5); C.stroke(); };

  // 레일건: 축전 전차 — 등에 충전 셀(충전 단계만큼 빛나요) · 두 줄 레일 포신
  B.rail = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -14], [-16, -17], [16, -17], [22, -12], [22, -8]]), -17, -8);
    for (let k = 0; k < 3; k++) { const on = (o.charge || 0) > k; rr(-19 + k * 5, -25, 4, 8, 1); C.fillStyle = on ? rgba(o.k.acc, .95) : '#1a2036'; C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); if (on) glow(-17 + k * 5, -21, 6, o.k.acc, .45); }
    turP(o, P([[-2, -17], [0, -23], [12, -23], [14, -17]]), -23, -17); };
  R.rail = o => { const c = Math.min(3, o.charge || 0); C.fillStyle = steel(-4, -1.6); C.fillRect(0, -4.2, 24, 2.2); C.fillStyle = steel(1.6, 4); C.fillRect(0, 2, 24, 2.2);
    C.save(); C.globalCompositeOperation = 'lighter'; C.fillStyle = rgba(o.k.acc, .25 + c * .22); C.fillRect(1, -2, 23, 4); C.restore();
    for (let k = 0; k < 4; k++) { rr(3 + k * 5, -5.2, 2.2, 10.4, 1); C.fillStyle = k < c + 1 ? '#c87a3a' : '#5a3a2a'; C.fill(); } };

  // 중력탄: 원반 호버 — 공중에 뜬 원반 차체 · 포탑 위 짐벌 고리 안에서 도는 검은 구슬
  B.gravity = o => { hover(o, -20, 40, o.k.acc); hullP(o, new Path2D('M-22 -10C-22 -14 -10 -16 0 -16C10 -16 22 -14 22 -10C22 -8 -22 -8 -22 -10Z'), -16, -8);
    const t = T(o), cx = -2, cy = -25; C.save(); C.translate(cx, cy); C.rotate(t * .8); C.strokeStyle = o.k.acc; C.lineWidth = 1.6; C.beginPath(); C.ellipse(0, 0, 9, 3.2, 0, 0, 7); C.stroke(); C.rotate(Math.PI / 2); C.strokeStyle = o.k.acc2; C.beginPath(); C.ellipse(0, 0, 9, 3.2, 0, 0, 7); C.stroke(); C.restore();
    glow(cx, cy, 14, o.k.acc, .35); circ(cx, cy, 4.6, '#05030c', rgba(o.k.acc, .9), 1.2); C.strokeStyle = o.edge; C.lineWidth = 2; C.beginPath(); C.moveTo(cx, -16); C.lineTo(cx, cy + 5); C.stroke(); };
  R.gravity = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 14, 4); for (let k = 0; k < 3; k++) { const s = (o.now / 400 + k / 3) % 1; C.strokeStyle = rgba(o.k.acc, 1 - s); C.lineWidth = 1.2; C.beginPath(); C.ellipse(14 + s * 6, 0, 1.4 + s, 3 + s * 2.2, 0, 0, 7); C.stroke(); } circ(14, 0, 2.2, '#05030c', o.k.acc); };

  // 일렉트로: 테슬라 전차 — 애자 위 테슬라 코일 · 사방으로 튀는 전기 · 구리 코일 포신
  B.electro = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -13], [-16, -16], [16, -16], [22, -11], [22, -8]]), -16, -8);
    hazard(-18, -12.5, 34, 2.4, o.k.acc); for (let k = 0; k < 3; k++) { rr(-15 + k * 2, -19 - k * 2.5, 6 - k * 2, 2.5, 1); C.fillStyle = '#e6eef8'; C.fill(); }
    circ(-12, -27, 3.4, lg(-30, -24, [[0, '#fff'], [1, o.k.acc]]), o.edge, 1);
    if (Math.sin(o.now / 70 + o.i * 3) > .2) { C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(o.k.acc, .95); C.lineWidth = 1.1; for (let k = 0; k < 3; k++) { const a = o.now / 50 + k * 2.1; C.beginPath(); C.moveTo(-12, -27); for (let j = 1; j <= 3; j++) C.lineTo(-12 + Math.cos(a) * j * 3 + Math.sin(o.now / 20 + j) * 1.4, -27 + Math.sin(a) * j * 3); C.stroke(); } C.restore(); }
    turP(o, P([[-1, -16], [1, -22], [12, -22], [14, -16]]), -22, -16); };
  R.electro = o => { C.fillStyle = steel(-2, 2); C.fillRect(0, -1.8, 19, 3.6); for (let k = 0; k < 6; k++) { rr(3 + k * 2.6, -3.4, 1.6, 6.8, .8); C.fillStyle = '#d8843a'; C.fill(); } circ(20, 0, 2.4, o.k.acc); glow(20, 0, 6, o.k.acc, .5 + .4 * Math.sin(o.now / 60)); };

  // 그라인더: 공사 중장비 — 노랑·검정 경고 도색 · 차체 앞에서 돌아가는 큰 톱날
  B.grinder = o => { trk(o, -22, 40, 8.5, 5); hullP(o, P([[-21, -8], [-21, -15], [-17, -18], [10, -18], [14, -12], [14, -8]]), -18, -8); hazard(-19, -14, 28, 3.4);
    sawP(C, 18, -10, 7, 10, o.now / 160, 2.4); C.fillStyle = steel(-19, -1); C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); circ(18, -10, 2.2, o.k.acc, o.edge);
    turP(o, P([[-12, -18], [-10, -23], [2, -23], [5, -18]]), -23, -18); beacon(o, -16, -25, '#ffb020'); };
  R.grinder = o => { C.fillStyle = steel(-3, 3); C.fillRect(0, -2.8, 14, 5.6); C.fillStyle = '#ffd23a'; C.fillRect(4, -3.2, 2, 6.4); C.fillRect(9, -3.2, 2, 6.4); rr(13, -3.6, 4, 7.2, 1); C.fillStyle = metal; C.fill(); };

  // 냉각탄: 설원 전차 — 앞쪽 눈 쟁기 · 차체에 서리 · 등에 얼음 결정 · 고드름 포신
  B.frost = o => { trk(o, -22, 42, 8.5, 5); hullP(o, P([[-21, -8], [-21, -13], [-16, -16], [15, -16], [20, -11], [20, -8]]), -16, -8);
    C.fillStyle = steel(-12, 0); C.beginPath(); C.moveTo(20, -12); C.quadraticCurveTo(27, -8, 24, 0); C.lineTo(20, 0); C.closePath(); C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke();
    C.fillStyle = 'rgba(230,248,255,.75)'; for (let k = 0; k < 7; k++) { C.beginPath(); C.moveTo(-19 + k * 5.4, -16); C.lineTo(-17 + k * 5.4, -16); C.lineTo(-18 + k * 5.4, -13.5 - (k % 2)); C.fill(); }
    turP(o, P([[-9, -16], [-7, -22], [6, -22], [10, -16]]), -22, -16);
    [[-15, 9], [-11, 13], [-7, 8]].forEach(([x, h]) => { C.fillStyle = lg(-16 - h, -16, [[0, '#ffffff'], [1, rgba(o.k.acc, .8)]]); C.beginPath(); C.moveTo(x - 2, -16); C.lineTo(x, -16 - h); C.lineTo(x + 2, -16); C.fill(); }); glow(-11, -24, 9, o.k.acc, .3); };
  R.frost = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 12, 4); C.fillStyle = lg(-3, 3, [[0, '#ffffff'], [1, o.k.acc]]); C.beginPath(); C.moveTo(11, -3.2); C.lineTo(22, 0); C.lineTo(11, 3.2); C.fill(); C.strokeStyle = 'rgba(255,255,255,.8)'; C.lineWidth = .8; C.beginPath(); C.moveTo(12, 0); C.lineTo(20, 0); C.stroke(); glow(20, 0, 5, o.k.acc, .4); };

  // 흡혈탄: 고딕 전차 — 가시 바퀴 · 등에 접힌 박쥐 날개 · 붉은 눈 · 송곳니 포구
  B.vampire = o => { trk(o, -22, 44, 8.5, 6); C.fillStyle = '#c8c8d8'; for (let k = 0; k < 9; k++) { C.beginPath(); C.moveTo(-20 + k * 5, -8.5); C.lineTo(-18.5 + k * 5, -11); C.lineTo(-17 + k * 5, -8.5); C.fill(); }
    const fl = Math.sin(o.now / 400 + o.i) * 1.5; C.fillStyle = lg(-30, -14, [[0, '#8a1030'], [1, '#2a0410']]); C.beginPath(); C.moveTo(-8, -16); C.lineTo(-14, -28 - fl); C.lineTo(-17, -22); C.lineTo(-21, -27 - fl); C.lineTo(-22, -19); C.lineTo(-26, -21 - fl * .5); C.lineTo(-20, -14); C.closePath(); C.fill(); C.strokeStyle = '#ff3a5a'; C.lineWidth = .8; C.stroke();
    hullP(o, P([[-21, -8], [-21, -13], [-16, -16], [16, -16], [22, -11], [22, -8]]), -16, -8); C.fillStyle = '#8a1030'; C.fillRect(-18, -12, 36, 1.6);
    turP(o, P([[-9, -16], [-7, -23], [-1, -25], [5, -23], [10, -16]]), -25, -16); for (const x of [-3, 2]) { glow(x, -20, 3.5, '#ff2a4a', .7); circ(x, -20, .9, '#ff5a7a'); } };
  R.vampire = o => { C.fillStyle = lg(-2.4, 2.4, [[0, '#8a8aa0'], [1, '#2a2a3a']]); C.fillRect(0, -2.2, 17, 4.4); C.fillStyle = '#8a1030'; C.fillRect(5, -2.6, 2, 5.2); C.fillStyle = '#f4f4ff'; C.beginPath(); C.moveTo(16, -2.4); C.lineTo(20, -1); C.lineTo(16, -.6); C.moveTo(16, 2.4); C.lineTo(20, 1); C.lineTo(16, .6); C.fill(); glow(18, 0, 4, '#ff2a4a', .35); };

  // 물폭탄: 소방 장갑차 — 큰 바퀴 · 등에 물탱크 드럼 · 물대포 노즐에서 물방울
  B.water = o => { tires(o, [-14, 0, 14], 5.2); hullP(o, P([[-22, -8], [-22, -15], [-18, -17], [16, -17], [23, -12], [22, -8]]), -17, -8);
    rr(-20, -26, 18, 9, 4.5); C.fillStyle = lg(-26, -17, [[0, '#c8f0ff'], [.5, o.k.acc], [1, '#0a3a6a']]); C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); C.fillStyle = 'rgba(255,255,255,.5)'; C.fillRect(-17, -24.5, 12, 1.2);
    for (let k = 0; k < 3; k++) { C.fillStyle = metal; C.fillRect(-19 + k * 7, -26.5, 1.4, 10); }
    turP(o, P([[0, -17], [2, -22], [12, -22], [14, -17]]), -22, -17); C.fillStyle = '#ff3a3a'; C.fillRect(-14, -14, 26, 1.4); };
  R.water = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 14, 4); C.fillStyle = '#c87a3a'; rr(13, -3, 6, 6, 1.5); C.fill(); C.fillStyle = metal; C.fillRect(18, -1.6, 3, 3.2);
    const d = (o.now / 500 + o.i) % 1; circ(21 + d * 2, 1 + d * 5, 1.2 * (1 - d * .5), rgba(o.k.acc, 1 - d)); };

  // 섀도우: 스텔스 거미 — 다리 4개로 걷는 각진 스텔스 차체 · 가장자리 보랏빛 · 날카로운 포신
  B.shadow = o => { legs(o, o.k.acc); const p = P([[-22, -10], [-15, -17], [12, -18], [24, -11], [12, -8], [-14, -8]]); C.fillStyle = lg(-18, -8, [[0, '#2a2440'], [1, '#0a0812']]); C.fill(p); C.lineWidth = 1.3; C.strokeStyle = rgba(o.k.acc, .9); C.stroke(p);
    C.strokeStyle = rgba(o.col, .8); C.lineWidth = 1; C.beginPath(); C.moveTo(-15, -17); C.lineTo(-5, -12); C.lineTo(12, -18); C.stroke();
    const tp = P([[-8, -17], [-3, -24], [8, -23], [12, -18]]); C.fillStyle = '#1a1628'; C.fill(tp); C.strokeStyle = rgba(o.k.acc, .9); C.stroke(tp); glow(3, -20.5, 5, o.k.acc, .5 + .3 * Math.sin(o.now / 300)); C.fillStyle = o.k.acc; C.fillRect(0, -21, 6, 1.2); };
  R.shadow = o => { const p = P([[0, -2.4], [16, -1.2], [22, 0], [16, 1.2], [0, 2.4]]); C.fillStyle = '#1a1628'; C.fill(p); C.strokeStyle = rgba(o.k.acc, .9); C.lineWidth = 1; C.stroke(p); glow(21, 0, 4, o.k.acc, .5); };

  // 고폭탄: 고정 포대 — 바퀴 없이 지지대 4개로 땅에 박혀 있어요 · 큰 곡사포
  B.explosive = o => { outrig(o); hullP(o, P([[-16, -10], [-16, -16], [-12, -19], [12, -19], [16, -16], [16, -10]]), -19, -10);
    hazard(-14, -14, 28, 2.6, o.k.acc); for (let k = 0; k < 3; k++) { rr(-15 + k * 4, -25, 3, 6, 1.5); C.fillStyle = lg(-25, -19, [[0, '#ffd06a'], [1, '#8a5a1a']]); C.fill(); C.fillStyle = '#ff3a3a'; C.fillRect(-15 + k * 4, -25, 3, 1.5); }
    circ(8, -19.5, 6, lg(-26, -14, [[0, shade(o.col, .4)], [1, shade(o.col, -.4)]]), o.lite, 1.2); };
  R.explosive = o => { C.fillStyle = steel(-3.4, 3.4); C.fillRect(0, -3.2, 27, 6.4); C.fillStyle = '#2a2f44'; for (let k = 0; k < 3; k++) C.fillRect(6 + k * 6, -3.8, 1.6, 7.6); rr(26, -4.4, 5, 8.8, 1.2); C.fillStyle = steel(-4.4, 4.4); C.fill(); C.fillStyle = dark; C.fillRect(30, -3.4, 1, 6.8); };
  // 박격포: 궤도 차체 + 등 뒤 포탄 상자(포탄 머리가 삐죽) + 굵고 짧은 포신 · 포신 뒤에 받침판
  B.mortar = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -13], [-17, -16], [15, -16], [22, -11], [22, -8]]), -16, -8);
    for (let k = 0; k < 3; k++) { rr(-19 + k * 6.6, -23, 5.6, 7, 1.2); C.fillStyle = lg(-23, -16, [[0, '#c9d48a'], [1, '#5a6428']]); C.fill(); C.lineWidth = 1; C.strokeStyle = o.edge; C.stroke(); circ(-16.2 + k * 6.6, -23.6, 1.7, o.k.acc2); }
    turP(o, P([[-3, -16], [-1, -20], [10, -20], [12, -16]]), -20, -16); circ(5, -19.5, 3.4, lg(-23, -16, [[0, shade(o.col, .4)], [1, shade(o.col, -.4)]]), o.lite, 1); };
  R.mortar = o => { C.fillStyle = o.k.acc; C.fillRect(-4, -5.4, 3, 10.8); C.fillStyle = steel(-4.2, 4.2); C.fillRect(-1, -4.2, 20, 8.4); C.fillStyle = '#2a2f44'; C.fillRect(5, -4.8, 1.8, 9.6); C.fillRect(11, -4.8, 1.2, 9.6);
    rr(18, -5.4, 4.4, 10.8, 1.4); C.fillStyle = steel(-5.4, 5.4); C.fill(); C.fillStyle = dark; C.fillRect(21.4, -3.8, 1, 7.6); };

  // 요격탄: 대공 전차 — 쌍열 포신 · 회전하는 대공 레이더 · 설치할 터렛 표시등
  B.intercept = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -13], [-16, -16], [16, -16], [22, -11], [22, -8]]), -16, -8);
    turP(o, P([[-6, -16], [-4, -23], [12, -23], [14, -16]]), -23, -16);
    C.save(); C.translate(-14, -24); C.rotate(o.now / 300); C.strokeStyle = o.k.acc; C.lineWidth = 1.4; C.beginPath(); C.moveTo(-5, 0); C.lineTo(5, 0); C.stroke(); C.fillStyle = o.k.acc; C.fillRect(-5, -1.4, 2, 2.8); C.fillRect(3, -1.4, 2, 2.8); C.restore(); C.strokeStyle = o.edge; C.lineWidth = 1.4; C.beginPath(); C.moveTo(-14, -16); C.lineTo(-14, -24); C.stroke();
    circ(9, -26, 1.6, o.ticket ? o.k.acc : '#3a4058'); if (o.ticket) glow(9, -26, 5, o.k.acc, .6); };
  R.intercept = o => { for (const y of [-3, 1.2]) { C.fillStyle = steel(y, y + 2); C.fillRect(0, y, 21, 1.9); C.fillStyle = metal; C.fillRect(19, y - .3, 3, 2.5); } C.fillStyle = metal; C.fillRect(2, -3.6, 3, 7.2); };

  // 플라즈마: 반응로 호버 — 차체 창으로 보이는 맥박치는 반응로 · 세 갈래 방출기
  B.plasma = o => { hover(o, -22, 44, o.k.acc); hullP(o, P([[-22, -7.5], [-20, -14], [-14, -16], [14, -16], [22, -11], [22, -7.5]]), -16, -7.5);
    const f = .6 + .4 * Math.sin(o.now / 150 + o.i); rr(-12, -14, 16, 4, 2); C.fillStyle = '#12061a'; C.fill(); C.save(); C.globalCompositeOperation = 'lighter'; C.fillStyle = rgba(o.k.acc, .5 + .5 * f); rr(-11, -13.2, 14 * f, 2.4, 1.2); C.fill(); C.restore();
    turP(o, new Path2D('M-8 -16C-8 -24 0 -26 4 -26C10 -26 13 -22 13 -16Z'), -26, -16); glow(3, -21, 8, o.k.acc, .4 * f); circ(3, -21, 2.6, rgba(o.k.acc, .95)); };
  R.plasma = o => { C.fillStyle = steel(-2.4, 2.4); C.fillRect(0, -2.2, 13, 4.4); C.fillStyle = metal; [-1, 1].forEach(s => { C.beginPath(); C.moveTo(12, s * 1.5); C.lineTo(20, s * 5.5); C.lineTo(21, s * 4.5); C.lineTo(14, s * .5); C.fill(); }); C.fillRect(12, -1, 9, 2);
    const f = .6 + .4 * Math.sin(o.now / 80 + o.i); glow(19, 0, 7, o.k.acc, .6 * f); circ(19, 0, 1.8, '#fff'); };

  // 에코: 음향 보행기 — 다리 4개 · 스피커 상자 차체(울리는 우퍼) · 나팔 포신에서 퍼지는 음파
  B.echo = o => { legs(o, o.k.acc); rr(-18, -21, 36, 12, 3); C.fillStyle = lg(-21, -9, [[0, shade(o.col, .3)], [1, shade(o.col, -.5)]]); C.fill(); C.lineWidth = 1.3; C.strokeStyle = o.lite; C.stroke();
    const pump = 1 + .08 * Math.sin(o.now / 70 + o.i); for (const [x, r] of [[-10, 4.4], [2, 3]]) { circ(x, -15, r * pump, '#111520', o.edge, 1); circ(x, -15, r * .45 * pump, rgba(o.k.acc, .9)); }
    C.fillStyle = rgba(o.k.acc, .8); for (let k = 0; k < 4; k++) C.fillRect(9 + k * 2, -18 + (k % 2), 1.2, 5 - (k % 2) * 2); };
  R.echo = o => { C.fillStyle = steel(-1.8, 1.8); C.fillRect(0, -1.6, 10, 3.2); C.fillStyle = lg(-6, 6, [[0, shade(o.k.acc, .4)], [1, shade(o.k.acc, -.4)]]); C.beginPath(); C.moveTo(9, -2); C.lineTo(19, -6.5); C.lineTo(19, 6.5); C.lineTo(9, 2); C.fill(); C.fillStyle = dark; C.beginPath(); C.ellipse(19, 0, 1.4, 6, 0, 0, 7); C.fill();
    for (let k = 0; k < 2; k++) { const s = (o.now / 700 + k / 2) % 1; C.strokeStyle = rgba(o.k.acc, .8 * (1 - s)); C.lineWidth = 1.2; C.beginPath(); C.arc(19, 0, 4 + s * 8, -.8, .8); C.stroke(); } };

  // 엘리먼트: 원소 전차 — 포탑 둘레를 4원소 구슬이 돌고, 지금 고른 원소 구슬이 크게 빛나요
  B.element = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -13], [-16, -15.5], [15, -15.5], [22, -10.5], [22, -8]]), -15.5, -8);
    turP(o, new Path2D('M-11 -15.5C-11 -23 -5 -25 1 -25C8 -25 11 -21 11 -15.5Z'), -25, -15.5);
    const cur = typeof elemOf === 'function' ? elemOf(o.i) | 0 : 0, t = T(o);
    ELEM.forEach((e, k) => { const a = t * 1.4 + k * Math.PI / 2, x = Math.cos(a) * 15, y = -22 + Math.sin(a) * 4.5, big = k === cur; if (Math.sin(a) < 0 && !big) C.globalAlpha = .55; glow(x, y, big ? 8 : 4, e.c, big ? .6 : .3); circ(x, y, big ? 2.8 : 1.8, e.c, e.c2, .8); C.globalAlpha = 1; }); };
  R.element = o => { const cur = typeof elemOf === 'function' ? ELEM[elemOf(o.i) | 0] : ELEM[0]; C.fillStyle = lg(-2, 2, [[0, '#d8b88a'], [1, '#6a4a2a']]); C.fillRect(0, -1.6, 16, 3.2); C.fillStyle = metal; C.fillRect(13, -3, 2, 6);
    C.save(); C.translate(19, 0); C.rotate(o.now / 600); C.fillStyle = cur.c; C.beginPath(); C.moveTo(0, -3.6); C.lineTo(3, 0); C.lineTo(0, 3.6); C.lineTo(-3, 0); C.fill(); C.restore(); glow(19, 0, 6, cur.c, .5); };

  // 분열탄: 마디 전차 — 차체에 분리되는 포드 3개 · 끝이 세 갈래로 갈라지는 포신
  B.splitter = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-22, -8], [-22, -12], [-17, -15.5], [15, -15.5], [22, -10.5], [22, -8]]), -15.5, -8);
    const t = T(o); for (let k = 0; k < 3; k++) { const gap = .5 + .5 * Math.sin(t * 2 + k), x = -18 + k * 6.5; rr(x, -21 - gap, 5.5, 5.5, 1.2); C.fillStyle = k === 1 ? o.k.acc2 : o.k.acc; C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke(); }
    turP(o, P([[-1, -15.5], [1, -21], [12, -21], [14, -15.5]]), -21, -15.5); };
  R.splitter = o => { C.fillStyle = steel(-2.2, 2.2); C.fillRect(0, -2, 11, 4); const sp = .6 + .4 * Math.sin(o.now / 300 + o.i); [-1, 0, 1].forEach(s => { C.save(); C.translate(11, 0); C.rotate(s * .22 * sp); C.fillStyle = steel(-1.2, 1.2); C.fillRect(0, -1.1, 10, 2.2); C.fillStyle = s ? o.k.acc : o.k.acc2; C.fillRect(8.5, -1.5, 2, 3); C.restore(); }); };

  // 에스컬레이션: 단계 전차 — 차체에 올라가는 화살표 · 늘어나는 망원 포신
  B.escalation = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -12], [-17, -15.5], [14, -15.5], [22, -10.5], [22, -8]]), -15.5, -8);
    for (let k = 0; k < 3; k++) { C.fillStyle = k === 2 ? o.k.acc2 : o.k.acc; C.beginPath(); C.moveTo(-17 + k * 7, -9.5); C.lineTo(-14 + k * 7, -13.5); C.lineTo(-11 + k * 7, -9.5); C.lineTo(-12.5 + k * 7, -9.5); C.lineTo(-14 + k * 7, -11.5); C.lineTo(-15.5 + k * 7, -9.5); C.fill(); }
    turP(o, P([[-11, -15.5], [-9, -22], [9, -22], [13, -15.5]]), -22, -15.5); };
  R.escalation = o => { const ext = 1.5 + 1.5 * Math.sin(o.now / 500 + o.i); C.fillStyle = steel(-3, 3); C.fillRect(0, -2.8, 9, 5.6); C.fillStyle = steel(-2.3, 2.3); C.fillRect(8, -2.2, 6 + ext, 4.4); C.fillStyle = steel(-1.7, 1.7); C.fillRect(13 + ext, -1.6, 6 + ext, 3.2); C.fillStyle = o.k.acc; C.fillRect(8, -2.6, 1, 5.2); C.fillRect(13 + ext, -2, 1, 4); };

  // ===== 3판: 집속탄 · 융단 폭격 · 범퍼 · 중력탄 · 섀도우 · 에코 · 플라즈마 · 고폭탄 =====
  // 집속탄: 다연장 로켓 차량 — 앞 운전석 + 뒤 유압 받침대 위 6연장 로켓 포드 (탄두가 보여요)
  B.cluster = o => { trk(o, -23, 46, 8.5, 6); hullP(o, P([[-22, -8], [-22, -15], [-6, -15], [-4, -13], [16, -13], [23, -10], [23, -8]]), -15, -8);
    const cab = P([[11, -13], [12, -20], [19, -20], [22, -13]]); turP(o, cab, -20, -13); C.fillStyle = lg(-19, -15, [[0, '#cfefff'], [1, '#3a6a9a']]); C.fill(P([[13, -15], [13.6, -18.6], [18.5, -18.6], [20.5, -15]]));
    for (let k = 0; k < 3; k++) { rr(-20 + k * 5, -19.5, 4.4, 4.5, 1); C.fillStyle = lg(-19.5, -15, [[0, '#7a8a5a'], [1, '#3a4428']]); C.fill(); C.strokeStyle = dark; C.lineWidth = .7; C.stroke(); C.fillStyle = '#ffd23a'; C.fillRect(-19.4 + k * 5, -17.6, 3.2, .8); }
    C.strokeStyle = steel(-20, -12); C.lineWidth = 2.4; C.beginPath(); C.moveTo(2, -13); C.lineTo(8, -19.5); C.stroke(); circ(8, -19.5, 2.4, metal, o.lite, 1); };
  R.cluster = o => { rr(-3, -7, 20, 14, 2.2); C.fillStyle = lg(-7, 7, [[0, shade(o.col, .25)], [.5, shade(o.col, -.15)], [1, shade(o.col, -.6)]]); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();
    C.fillStyle = 'rgba(255,255,255,.15)'; C.fillRect(-2, -6.4, 18, 1.4);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const y = -3.4 + r * 6.8, x = 4 + c * 5; circ(x, y, 2.5, dark); C.fillStyle = '#d8dce8'; C.fillRect(x + 1, y - 1.3, 8 - c * 2, 2.6); C.fillStyle = (r + c) % 2 ? '#ff4d4d' : o.k.acc; C.beginPath(); C.moveTo(x + 9 - c * 2, y - 1.3); C.lineTo(x + 11.5 - c * 2, y); C.lineTo(x + 9 - c * 2, y + 1.3); C.fill(); }
    hazard(-3, 6, 20, 1.6); };

  // 융단 폭격: 공습 관제 차량 — 큰 위성 접시 · 등에 접어 실은 공격 드론 · 신호탄 박격포
  B.carpet = o => { trk(o, -23, 46, 8.5, 6); hullP(o, P([[-22, -8], [-22, -14], [-18, -17], [16, -17], [23, -11], [23, -8]]), -17, -8);
    C.save(); C.translate(-9, -21); C.fillStyle = lg(-4, 3, [[0, '#d8e0f0'], [1, '#5a6480']]); C.beginPath(); C.moveTo(-11, 0); C.lineTo(0, -2.2); C.lineTo(11, 0); C.lineTo(0, 1.6); C.closePath(); C.fill();   // 접힌 드론 날개
    C.beginPath(); C.moveTo(-3, -.4); C.lineTo(-6, -4); C.lineTo(-4, -.4); C.fill(); C.fillStyle = '#2a3048'; rr(-4, -1.6, 9, 3, 1.5); C.fill(); C.fillStyle = rgba(o.k.acc, .9); C.fillRect(3, -.8, 1.6, 1.2); C.restore();
    C.strokeStyle = metal; C.lineWidth = 1.2; C.beginPath(); C.moveTo(-9, -17); C.lineTo(-9, -19.5); C.stroke();
    C.save(); C.translate(14, -24); C.rotate(-.5 + Math.sin(o.now / 900 + o.i) * .25); C.fillStyle = lg(-6, 6, [[0, '#eef3ff'], [1, '#7a86a8']]); C.beginPath(); C.ellipse(0, 0, 2.2, 6.5, 0, -Math.PI / 2, Math.PI / 2); C.fill(); C.strokeStyle = o.edge; C.lineWidth = .8; C.stroke();
    C.strokeStyle = '#9aa6c2'; C.beginPath(); C.moveTo(0, 0); C.lineTo(5, 0); C.stroke(); circ(5, 0, 1, '#ff3a3a'); C.restore();
    C.strokeStyle = metal; C.lineWidth = 1.6; C.beginPath(); C.moveTo(14, -17); C.lineTo(14, -24); C.stroke(); beacon(o, 19.5, -18.5, '#ff3a3a');
    turP(o, P([[1, -17], [3, -22], [11, -22], [12, -17]]), -22, -17); };
  R.carpet = o => { rr(0, -3.6, 11, 7.2, 1.6); C.fillStyle = steel(-3.6, 3.6); C.fill(); C.fillStyle = '#2a2f44'; C.fillRect(3, -4, 1.4, 8); rr(10, -4.6, 3, 9.2, 1); C.fillStyle = metal; C.fill();
    C.fillStyle = '#ff5a3c'; C.fillRect(12.4, -2.6, 2.4, 5.2); C.fillStyle = '#fff1c0'; C.fillRect(14.6, -1.2, 1, 2.4); glow(15, 0, 6, '#ff5a3c', .45 + .3 * Math.sin(o.now / 140)); };

  // 범퍼: 비치볼 탱크 — 줄무늬 큰 공 차체가 풍선 바퀴 두 개 위에서 출렁 · 아코디언 스프링 포
  B.bumper = o => { const b = Math.abs(Math.sin(o.now / 260 + o.i)) * 1.6;
    for (const x of [-12, 12]) { circ(x, -6, 6, lg(-12, 0, [[0, '#4a4f66'], [1, '#14172a']]), o.edge, 1.3); circ(x, -6, 3.2, lg(-9, -3, [[0, shade(o.k.acc2, .45)], [1, shade(o.k.acc2, -.3)]])); circ(x - 1.2, -7.4, .9, 'rgba(255,255,255,.7)'); }
    C.save(); C.translate(0, -18 - b); C.scale(1 + b * .02, 1 - b * .02);
    C.beginPath(); C.arc(0, 0, 11, 0, 7); C.save(); C.clip();
    const cs = [o.col, '#ffffff', o.k.acc2, '#ffffff', shade(o.col, -.2), '#ffd23a']; for (let k = 0; k < 6; k++) { C.fillStyle = cs[k]; C.beginPath(); C.moveTo(0, 0); C.arc(0, 0, 12, k * Math.PI / 3 + o.now / 1500, (k + 1) * Math.PI / 3 + o.now / 1500); C.fill(); }
    const sh = C.createRadialGradient(-4, -4, 1, 0, 0, 12); sh.addColorStop(0, 'rgba(255,255,255,.45)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,20,.45)'); C.fillStyle = sh; C.fillRect(-12, -12, 24, 24); C.restore();
    C.lineWidth = 1.3; C.strokeStyle = o.edge; C.stroke(); circ(0, 0, 2.6, '#fff', o.edge, 1); C.restore();
    C.strokeStyle = metal; C.lineWidth = 2; C.beginPath(); C.moveTo(-12, -6); C.lineTo(-5, -10); C.moveTo(12, -6); C.lineTo(5, -10); C.stroke(); };
  R.bumper = o => { const s = 1 + .15 * Math.sin(o.now / 180 + o.i); C.fillStyle = metal; C.fillRect(0, -2.2, 3, 4.4);
    for (let k = 0; k < 5; k++) { const x = 3 + k * 2.4 * s; C.fillStyle = k % 2 ? shade(o.k.acc, -.3) : o.k.acc; C.beginPath(); C.moveTo(x, -3.4); C.lineTo(x + 1.2 * s, -2.4); C.lineTo(x + 2.4 * s, -3.4); C.lineTo(x + 2.4 * s, 3.4); C.lineTo(x + 1.2 * s, 2.4); C.lineTo(x, 3.4); C.fill(); }
    const tx = 3 + 12 * s + 3; circ(tx, 0, 3.4, lg(-3.4, 3.4, [[0, shade(o.k.acc2, .4)], [1, shade(o.k.acc2, -.4)]]), o.edge, 1); circ(tx - 1, -1.2, .9, 'rgba(255,255,255,.8)'); };

  // 중력탄: 특이점 호버 — 두꺼운 고리 차체 한가운데 검은 특이점 · 주위를 도는 파편 · 세 갈래 수렴 포
  B.gravity = o => { hover(o, -18, 36, o.k.acc); const t = T(o), cx = 0, cy = -17;
    C.save(); C.translate(cx, cy); C.scale(1, .42); C.fillStyle = lg(-13, 13, [[0, shade(o.col, .3)], [.5, shade(o.col, -.2)], [1, shade(o.col, -.65)]]); C.beginPath(); C.arc(0, 0, 21, 0, 7); C.arc(0, 0, 9, 0, 7, true); C.fill('evenodd'); C.lineWidth = 2.4; C.strokeStyle = o.lite; C.beginPath(); C.arc(0, 0, 21, 0, 7); C.stroke();
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(o.k.acc, .8); C.lineWidth = 2; C.beginPath(); C.arc(0, 0, 15, t * 2, t * 2 + 4); C.stroke(); C.restore(); C.restore();
    glow(cx, cy - 2, 16, o.k.acc, .45); const ad = C.createRadialGradient(cx, cy - 2, 0, cx, cy - 2, 9); ad.addColorStop(0, '#000'); ad.addColorStop(.55, '#000'); ad.addColorStop(.7, rgba(o.k.acc2, .9)); ad.addColorStop(1, rgba(o.k.acc, 0)); C.fillStyle = ad; C.beginPath(); C.arc(cx, cy - 2, 9, 0, 7); C.fill();
    for (let k = 0; k < 6; k++) { const a = t * (1.6 + k * .2) + k, r = 12 + (k % 3) * 2.5, x = cx + Math.cos(a) * r, y = cy - 2 + Math.sin(a) * r * .38; if (Math.sin(a) < 0) C.globalAlpha = .5; C.fillStyle = k % 2 ? '#c8cde0' : o.k.acc2; C.fillRect(x - .9, y - .9, 1.8, 1.8); C.globalAlpha = 1; } };
  R.gravity = o => { C.fillStyle = steel(-2, 2); C.fillRect(0, -1.8, 9, 3.6); C.fillStyle = metal; [-1, 0, 1].forEach(sd => { C.beginPath(); C.moveTo(8, sd * 2.6 - 1); C.lineTo(18, sd * 1.2 - .6); C.lineTo(18, sd * 1.2 + .6); C.lineTo(8, sd * 2.6 + 1); C.fill(); });
    for (let k = 0; k < 3; k++) { const s = (o.now / 500 + k / 3) % 1; C.strokeStyle = rgba(o.k.acc, s); C.lineWidth = 1.1; C.beginPath(); C.arc(20, 0, 7 - s * 6, 0, 7); C.stroke(); } circ(20, 0, 2.2, '#000', o.k.acc, 1.2); };

  // 섀도우: 스텔스 전차 — 각진 면(패싯) 낮은 차체 · 반쯤 투명하게 일렁이는 광학 위장 · 보랏빛 모서리
  B.shadow = o => { const cl = .72 + .2 * Math.sin(o.now / 700 + o.i); C.save(); C.globalAlpha = cl;
    trk(o, -22, 44, 7.5, 5, { sprocket: false });
    const hull = P([[-23, -7.5], [-16, -15], [6, -16.5], [24, -9], [20, -7.5]]); C.fillStyle = lg(-16, -7, [[0, '#2c2648'], [1, '#08060f']]); C.fill(hull);
    C.fillStyle = 'rgba(255,255,255,.07)'; C.fill(P([[-16, -15], [6, -16.5], [0, -11]])); C.fillStyle = 'rgba(0,0,0,.35)'; C.fill(P([[-23, -7.5], [0, -11], [20, -7.5]]));
    C.strokeStyle = rgba(o.k.acc, .95); C.lineWidth = 1.2; C.stroke(hull); C.strokeStyle = rgba(o.col, .7); C.lineWidth = .8; C.beginPath(); C.moveTo(-16, -15); C.lineTo(0, -11); C.lineTo(6, -16.5); C.moveTo(0, -11); C.lineTo(24, -9); C.stroke();
    const tur = P([[-6, -16], [-1, -23], [11, -22.5], [14, -17]]); C.fillStyle = lg(-23, -16, [[0, '#3a3260'], [1, '#120e20']]); C.fill(tur); C.strokeStyle = rgba(o.k.acc, .95); C.lineWidth = 1.1; C.stroke(tur);
    C.globalCompositeOperation = 'lighter'; C.fillStyle = rgba(o.k.acc, .9); C.fillRect(2, -20.4, 7, 1); glow(5, -20, 6, o.k.acc, .4);
    const sy = ((o.now / 25) % 30) - 26; C.save(); C.clip(hull); C.fillStyle = rgba(o.k.acc, .25); C.fillRect(-24, sy, 48, 1.6); C.restore();   // 위장막이 훑고 지나가는 줄
    C.restore();
    for (let k = 0; k < 3; k++) { const ph = (o.now / 1400 + k / 3 + o.i * .2) % 1; C.fillStyle = `rgba(90,60,140,${.35 * (1 - ph)})`; C.beginPath(); C.arc(-20 - ph * 8, -8 - ph * 10, 2 + ph * 4, 0, 7); C.fill(); } };   // 뒤로 흩어지는 어둠 연기
  R.shadow = o => { const p = P([[0, -2.2], [12, -1.6], [15, -2.4], [24, -.6], [24, .6], [15, 2.4], [12, 1.6], [0, 2.2]]); C.fillStyle = lg(-2.4, 2.4, [[0, '#3a3260'], [1, '#0c0a16']]); C.fill(p); C.strokeStyle = rgba(o.k.acc, .9); C.lineWidth = .9; C.stroke(p);
    for (let k = 0; k < 3; k++) { C.fillStyle = dark; C.fillRect(16 + k * 2.4, -1, 1, 2); } glow(24, 0, 4, o.k.acc, .5); };

  // 에코: 음향 전차 — 포탑 대신 큰 우퍼 스피커 · 차체 옆 이퀄라이저 막대가 춤춰요 · 나팔 음파포
  B.echo = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -14], [-16, -17], [16, -17], [22, -12], [22, -8]]), -17, -8);
    rr(-19, -16, 14, 4.6, 1); C.fillStyle = '#0a0d18'; C.fill(); for (let k = 0; k < 7; k++) { const hgt = 1 + 3.2 * Math.abs(Math.sin(o.now / (120 + k * 23) + k * 1.3 + o.i)); C.fillStyle = hgt > 3.4 ? '#ff4d6a' : hgt > 2.4 ? '#ffd23a' : o.k.acc; C.fillRect(-18.3 + k * 1.9, -11.8 - hgt, 1.3, hgt); }
    rr(-5, -29, 16, 13, 2.5); C.fillStyle = lg(-29, -16, [[0, '#2a3048'], [1, '#0c0f1c']]); C.fill(); C.lineWidth = 1.2; C.strokeStyle = o.lite; C.stroke();
    const pump = 1 + .1 * Math.sin(o.now / 65 + o.i); circ(3, -22.5, 5.4, '#05070e', rgba(o.k.acc, .7), 1); circ(3, -22.5, 3.6 * pump, lg(-26, -19, [[0, '#3a4058'], [1, '#141828']])); circ(3, -22.5, 1.5 * pump, o.k.acc);
    for (let k = 0; k < 2; k++) { const s = (o.now / 600 + k / 2) % 1; C.strokeStyle = rgba(o.k.acc, .6 * (1 - s)); C.lineWidth = 1; C.beginPath(); C.arc(3, -22.5, 6 + s * 7, 0, 7); C.stroke(); } };
  R.echo = o => { C.fillStyle = steel(-2, 2); C.fillRect(0, -1.8, 8, 3.6); for (let k = 0; k < 3; k++) { C.fillStyle = o.k.acc; C.fillRect(2 + k * 2, -2.3, .8, 4.6); }
    C.fillStyle = lg(-7, 7, [[0, shade(o.k.acc, .45)], [.5, o.k.acc], [1, shade(o.k.acc, -.5)]]); C.beginPath(); C.moveTo(8, -2.2); C.quadraticCurveTo(15, -3, 20, -7.5); C.lineTo(20, 7.5); C.quadraticCurveTo(15, 3, 8, 2.2); C.fill(); C.strokeStyle = o.edge; C.lineWidth = .8; C.stroke();
    C.fillStyle = dark; C.beginPath(); C.ellipse(20, 0, 1.6, 7, 0, 0, 7); C.fill();
    for (let k = 0; k < 3; k++) { const s = (o.now / 650 + k / 3) % 1; C.strokeStyle = rgba(o.k.acc, .85 * (1 - s)); C.lineWidth = 1.3; C.beginPath(); C.arc(19, 0, 5 + s * 10, -.75, .75); C.stroke(); } };

  // 플라즈마: 반응로 전차 — 등에 투명 캡슐 반응로(안에서 플라즈마가 소용돌이) · 냉각 핀 · 방열 포신
  B.plasma = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -14], [-16, -17], [16, -17], [22, -12], [22, -8]]), -17, -8);
    for (let k = 0; k < 5; k++) { C.fillStyle = lg(-21, -17, [[0, '#8a96b8'], [1, '#3a4260']]); C.fillRect(-20 + k * 2.2, -21, 1.3, 4); }
    const f = .6 + .4 * Math.sin(o.now / 140 + o.i); rr(-9, -27, 9, 10, 4.5); C.fillStyle = 'rgba(20,10,40,.85)'; C.fill();
    C.save(); rr(-9, -27, 9, 10, 4.5); C.clip(); C.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { const a = o.now / 200 + k * 2.1; C.fillStyle = rgba(k === 1 ? o.k.acc2 : o.k.acc, .55); C.beginPath(); C.ellipse(-4.5 + Math.cos(a) * 2, -22 + Math.sin(a * 1.3) * 3, 3, 2, a, 0, 7); C.fill(); } C.restore();
    C.lineWidth = 1.2; C.strokeStyle = steel(-27, -17); rr(-9, -27, 9, 10, 4.5); C.stroke(); C.fillStyle = metal; C.fillRect(-10, -18, 11, 1.6); C.fillRect(-10, -28, 11, 1.6); glow(-4.5, -22, 12, o.k.acc, .35 * f);
    turP(o, new Path2D('M1 -17C1 -23 5 -24.5 8 -24.5C13 -24.5 15 -21 15 -17Z'), -24.5, -17); C.strokeStyle = rgba(o.k.acc, .8); C.lineWidth = 1; C.beginPath(); C.moveTo(0, -24); C.quadraticCurveTo(3, -27, 6, -23); C.stroke(); };
  R.plasma = o => { C.fillStyle = steel(-3, 3); C.fillRect(0, -2.8, 16, 5.6); for (let k = 0; k < 4; k++) { C.fillStyle = '#2a3048'; C.fillRect(3 + k * 3, -4.2, 1.4, 8.4); }
    C.save(); C.globalCompositeOperation = 'lighter'; C.fillStyle = rgba(o.k.acc, .55); C.fillRect(1, -.7, 15, 1.4); C.restore();
    rr(15, -4, 5, 8, 1.6); C.fillStyle = metal; C.fill(); const f = .6 + .4 * Math.sin(o.now / 70 + o.i); glow(21, 0, 8, o.k.acc, .6 * f); circ(21, 0, 2.4, rgba(o.k.acc2, .95)); circ(21, 0, 1, '#fff');
    if (Math.sin(o.now / 55 + o.i * 2) > .4) { C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(o.k.acc, .9); C.lineWidth = .8; C.beginPath(); C.moveTo(21, 0); C.lineTo(24, -2.5); C.lineTo(23, -.5); C.lineTo(26, -2); C.stroke(); C.restore(); } };

  // 고폭탄: 요새 포대 — 모래주머니로 쌓은 진지 + 콘크리트 받침 위 거대한 곡사포 (움직일 수 없어요)
  B.explosive = o => {
    const bag = (x, y, w) => { rr(x, y, w, 3.6, 1.8); C.fillStyle = lg(y, y + 3.6, [[0, '#d8c48a'], [1, '#8a7444']]); C.fill(); C.strokeStyle = '#5a4a28'; C.lineWidth = .7; C.stroke(); };
    for (let k = 0; k < 6; k++) bag(-24 + k * 8, -3.6, 8); for (let k = 0; k < 5; k++) bag(-20 + k * 8, -7, 8); bag(-24, -7, 4); bag(20, -7, 4); for (let k = 0; k < 2; k++) { bag(-23 + k * 4, -10.4, 4.4); bag(15 + k * 4, -10.4, 4.4); }
    const base = P([[-14, -7], [-14, -15], [-10, -18], [14, -18], [16, -15], [16, -7]]); hullP(o, base, -18, -7); hazard(-12, -10.4, 26, 2.2, o.k.acc);
    for (let k = 0; k < 3; k++) { rr(-20 + k * 3.4, -17, 2.8, 6.6, 1.4); C.fillStyle = lg(-17, -10, [[0, '#ffd06a'], [1, '#8a5a1a']]); C.fill(); C.fillStyle = '#ff3a3a'; C.fillRect(-20 + k * 3.4, -17, 2.8, 1.6); }
    C.fillStyle = steel(-24, -18); C.beginPath(); C.moveTo(2, -18); C.lineTo(6, -24); C.lineTo(10, -24); C.lineTo(14, -18); C.fill(); C.strokeStyle = o.edge; C.lineWidth = 1; C.stroke();
    circ(8, -19.5, 5, lg(-24.5, -14.5, [[0, shade(o.col, .3)], [1, shade(o.col, -.5)]]), o.lite, 1.2); circ(8, -19.5, 1.6, metal); };
  R.explosive = o => { C.fillStyle = steel(-4.2, 4.2); C.fillRect(0, -4, 22, 8); C.fillStyle = '#2a2f44'; C.fillRect(4, -4.6, 2.2, 9.2); C.fillRect(13, -4.6, 1.4, 9.2);
    C.fillStyle = steel(-3.4, 3.4); C.fillRect(21, -3.4, 7, 6.8); rr(27, -5.4, 6, 10.8, 1.4); C.fillStyle = steel(-5.4, 5.4); C.fill(); C.fillStyle = dark; for (let k = 0; k < 3; k++) C.fillRect(28 + k * 1.7, -4.4, .8, 8.8);
    C.fillStyle = 'rgba(255,255,255,.2)'; C.fillRect(0, -3.6, 33, 1.2); };

  // ===== 4판: 중력탄 · 범퍼 · 고폭탄 =====
  // 중력탄: 반중력 전차 — 포탑 위 수직 자이로 고리 안에 떠 있는 검은 구슬 · 차체 주위로 바위 조각이 둥실 떠올라요
  B.gravity = o => { trk(o, -22, 44, 8.5, 6); hullP(o, P([[-21, -8], [-21, -14], [-16, -17], [16, -17], [22, -12], [22, -8]]), -17, -8);
    const t = T(o);
    C.save(); C.globalCompositeOperation = 'lighter'; C.strokeStyle = rgba(o.k.acc, .5); C.lineWidth = .8; for (let k = 0; k < 3; k++) { const s = (t * .6 + k / 3) % 1; C.globalAlpha = 1 - s; C.beginPath(); C.ellipse(0, -8, 16 + s * 10, 2 + s * 2, 0, 0, 7); C.stroke(); } C.restore();   // 바닥 중력 물결
    turP(o, P([[-11, -17], [-9, -21], [5, -21], [8, -17]]), -21, -17);
    const cx = -2, cy = -30;
    C.strokeStyle = metal; C.lineWidth = 2.2; C.beginPath(); C.moveTo(cx - 6, -21); C.lineTo(cx - 3, cy + 5); C.moveTo(cx + 6, -21); C.lineTo(cx + 3, cy + 5); C.stroke();
    C.save(); C.translate(cx, cy); C.scale(Math.cos(t * 1.2), 1); C.strokeStyle = steel(-8, 8); C.lineWidth = 2.2; C.beginPath(); C.arc(0, 0, 7.5, 0, 7); C.stroke(); C.restore();
    C.save(); C.translate(cx, cy); C.scale(1, Math.cos(t * .9 + 1)); C.strokeStyle = o.k.acc; C.lineWidth = 1.4; C.beginPath(); C.arc(0, 0, 6, 0, 7); C.stroke(); C.restore();
    glow(cx, cy, 13, o.k.acc, .5); const g = C.createRadialGradient(cx - 1, cy - 1, 0, cx, cy, 3.8); g.addColorStop(0, '#2a2240'); g.addColorStop(.7, '#05030c'); g.addColorStop(1, rgba(o.k.acc2, .9)); circ(cx, cy, 3.8, g);
    for (let k = 0; k < 4; k++) { const x = [-19, -12, 13, 19][k], y = -21 - k % 2 * 4 + Math.sin(t * 1.8 + k * 1.7) * 2.2, r = .8 + k % 2 * .5;   // 떠오른 바위
      C.save(); C.translate(x, y); C.rotate(t * (k % 2 ? .8 : -.6) + k); C.fillStyle = lg(-2.5, 2.5, [[0, '#a89cc8'], [1, '#3a3050']]); C.beginPath(); C.moveTo(-2.4 * r, -1 * r); C.lineTo(-.6 * r, -2.4 * r); C.lineTo(2.2 * r, -1.4 * r); C.lineTo(2 * r, 1.6 * r); C.lineTo(-1.4 * r, 2 * r); C.closePath(); C.fill(); C.strokeStyle = rgba(o.k.acc, .8); C.lineWidth = .6; C.stroke(); C.restore(); } };
  R.gravity = o => { C.fillStyle = steel(-3, 3); C.fillRect(0, -2.8, 18, 5.6); for (let k = 0; k < 4; k++) { const on = (Math.floor(o.now / 120) + k) % 4 === 0; rr(3 + k * 3.6, -4, 2, 8, 1); C.fillStyle = on ? o.k.acc : '#3a3050'; C.fill(); if (on) glow(4 + k * 3.6, 0, 4, o.k.acc, .5); }
    circ(20.5, 0, 3.4, '#05030c', o.k.acc, 1.2); C.save(); C.translate(20.5, 0); C.rotate(o.now / 300); C.strokeStyle = rgba(o.k.acc2, .9); C.lineWidth = .9; C.beginPath(); C.ellipse(0, 0, 5.5, 1.6, 0, 0, 7); C.stroke(); C.restore(); };

  // 범퍼: 범퍼카 — 고무 범퍼 링이 차체를 둘러요 · 핀볼 별빛 전구가 돌아가며 켜지고 · 등의 스프링 안테나 공이 통통 · 핀볼 발사기 포
  B.bumper = o => { const t = o.now, b = Math.abs(Math.sin(t / 240 + o.i));
    for (const x of [-15, -5, 5, 15]) circ(x, -2.6, 2.6, '#141824', o.edge, .9);
    rr(-24, -10, 48, 7, 3.5); C.fillStyle = lg(-10, -3, [[0, '#3a3e50'], [.5, '#14161f'], [1, '#05060a']]); C.fill(); C.lineWidth = 1; C.strokeStyle = '#000'; C.stroke();   // 고무 범퍼
    C.fillStyle = o.k.acc; C.fillRect(-23, -7.2, 46, 1.4); C.fillStyle = 'rgba(255,255,255,.18)'; C.fillRect(-22, -9.4, 44, 1);
    hullP(o, new Path2D('M-19 -10C-19 -17 -12 -20 -2 -20C10 -20 18 -17 19 -10Z'), -20, -10);
    for (let k = 0; k < 7; k++) { const a = Math.PI + (k + .5) * Math.PI / 7, x = Math.cos(a) * 15, y = -10 + Math.sin(a) * 7.4, on = (Math.floor(t / 110) - k + 70) % 3 === 0; circ(x, y, 1.1, on ? '#fff6b0' : '#5a4a30'); if (on) glow(x, y, 4, o.k.acc2, .7); }
    C.fillStyle = '#ffd23a'; C.save(); C.translate(-2, -15); C.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.4 : 3.2, a = -Math.PI / 2 + k * Math.PI / 5; C.lineTo(Math.cos(a) * r, Math.sin(a) * r); } C.fill(); C.restore();
    C.strokeStyle = '#c8cde0'; C.lineWidth = .9; C.beginPath(); const sx = -12, top = -30 + b * 3; for (let j = 0; j <= 10; j++) C.lineTo(sx + (j % 2 ? 1.4 : -1.4), -19 + (top + 19) * j / 10); C.stroke();
    circ(sx, top - 2, 2.6, lg(top - 5, top + 1, [[0, shade(o.k.acc2, .5)], [1, shade(o.k.acc2, -.3)]]), o.edge, .8); circ(sx - .8, top - 2.8, .7, 'rgba(255,255,255,.8)'); };
  R.bumper = o => { const pull = (Math.sin(o.now / 400 + o.i) + 1) / 2;
    rr(0, -3.4, 18, 6.8, 3.4); C.fillStyle = lg(-3.4, 3.4, [[0, 'rgba(220,240,255,.55)'], [1, 'rgba(80,110,160,.45)']]); C.fill(); C.strokeStyle = o.lite; C.lineWidth = 1; C.stroke();   // 투명 발사관
    C.strokeStyle = '#c8cde0'; C.lineWidth = .9; C.beginPath(); const e = 4 + pull * 5; for (let j = 0; j <= 8; j++) C.lineTo(1 + e * j / 8, j % 2 ? -2.2 : 2.2); C.stroke();
    circ(e + 4, 0, 2.6, lg(-2.6, 2.6, [[0, '#ffffff'], [1, '#8a94b0']]), o.edge, .8);
    C.fillStyle = '#ff4d6a'; C.fillRect(-3, -1.2, 3, 2.4); rr(17, -4.2, 3, 8.4, 1); C.fillStyle = o.k.acc; C.fill(); };

  // 고폭탄: 열차포 — 짧은 선로 위 대차(바퀴는 선로에 고정) · 장갑 포가 · 맵 끝까지 닿는 거대한 포
  B.explosive = o => {
    for (let k = 0; k < 7; k++) { C.fillStyle = lg(-2, 0, [[0, '#7a5a3a'], [1, '#3a2a1a']]); C.fillRect(-24 + k * 8, -1.8, 4.5, 1.8); }   // 침목
    C.fillStyle = steel(-3.2, -1.8); C.fillRect(-26, -3.2, 52, 1.4);   // 선로
    for (const bx of [-14, 14]) { rr(bx - 9, -9.5, 18, 4.5, 1.2); C.fillStyle = metal; C.fill(); C.strokeStyle = o.edge; C.lineWidth = .9; C.stroke();
      for (const wx of [bx - 5, bx + 5]) { circ(wx, -5.2, 3, lg(-8, -2, [[0, '#4a5270'], [1, '#141828']]), o.edge, 1); C.save(); C.translate(wx, -5.2); C.rotate(o.now / 1500); C.strokeStyle = '#8a94b0'; C.lineWidth = .7; for (let j = 0; j < 3; j++) { C.rotate(Math.PI / 3); C.beginPath(); C.moveTo(-2.4, 0); C.lineTo(2.4, 0); C.stroke(); } C.restore(); circ(wx, -5.2, .8, '#c8cde0'); } }
    hullP(o, P([[-24, -9.5], [-24, -15], [-19, -18], [18, -18], [24, -14], [24, -9.5]]), -18, -9.5);
    hazard(-22, -12.6, 10, 2.2, o.k.acc); hazard(13, -12.6, 9, 2.2, o.k.acc);
    turP(o, P([[-6, -18], [-3, -26], [16, -26], [18, -18]]), -26, -18); C.fillStyle = 'rgba(0,0,0,.4)'; C.fillRect(-1, -24, 3, 1.2);
    for (let k = 0; k < 2; k++) { rr(-21 + k * 4, -25, 3.2, 7, 1.6); C.fillStyle = lg(-25, -18, [[0, '#ffd06a'], [1, '#8a5a1a']]); C.fill(); C.fillStyle = '#ff3a3a'; C.fillRect(-21 + k * 4, -25, 3.2, 1.6); }
    beacon(o, -10, -20, '#ffb020'); };
  R.explosive = o => { C.fillStyle = steel(-4.6, 4.6); C.fillRect(-2, -4.4, 12, 8.8); C.fillStyle = steel(-3.6, 3.6); C.fillRect(9, -3.4, 22, 6.8);
    C.fillStyle = '#2a2f44'; [3, 7, 15, 23].forEach(x => C.fillRect(x, -4.6, 1.4, 9.2)); C.fillStyle = 'rgba(255,255,255,.2)'; C.fillRect(-2, -4, 33, 1.1);
    rr(30, -5, 6, 10, 1.4); C.fillStyle = steel(-5, 5); C.fill(); C.fillStyle = dark; for (let k = 0; k < 3; k++) C.fillRect(31 + k * 1.7, -4, .8, 8);
    C.strokeStyle = metal; C.lineWidth = 1.6; C.beginPath(); C.moveTo(4, 4.4); C.lineTo(-2, 8); C.stroke(); };

  // ===== 5판: 범퍼 — 기존 전차 형태(궤도 · 차체 · 포탑) 그대로 + 앞뒤 고무 범퍼 · 스프링 안테나 공 · 탱탱볼 포 =====
  B.bumper = o => { const t = o.now, b = Math.abs(Math.sin(t / 240 + o.i));
    trk(o, -22, 44, 8.5, 6);
    hullP(o, P([[-21, -8], [-21, -12], [-17, -15.5], [15, -15.5], [22, -10.5], [22, -8]]), -15.5, -8);
    for (const [x, w] of [[-25, 5], [20, 5]]) { rr(x, -15, w, 8, 2.5); C.fillStyle = lg(-15, -7, [[0, '#3a3e50'], [.5, '#14161f'], [1, '#05060a']]); C.fill(); C.strokeStyle = '#000'; C.lineWidth = .8; C.stroke(); C.fillStyle = o.k.acc; C.fillRect(x + .6, -11.6, w - 1.2, 1.3); }   // 앞뒤 고무 범퍼
    for (let k = 0; k < 6; k++) { const on = (Math.floor(t / 130) + k) % 3 === 0, x = -15 + k * 5.6; circ(x, -12.4, .9, on ? '#fff6b0' : '#4a3a28'); if (on) glow(x, -12.4, 3.5, o.k.acc2, .6); }   // 차체 옆 전구
    turP(o, new Path2D('M-11 -15.5C-11 -22 -6 -25 1 -25C9 -25 13 -21 13 -15.5Z'), -25, -15.5);
    circ(1, -20, 2.8, lg(-23, -17, [[0, shade(o.k.acc2, .5)], [1, shade(o.k.acc2, -.3)]]), o.edge, .8); circ(.2, -20.8, .7, 'rgba(255,255,255,.8)');   // 포탑의 공 마크
    const sx = -7, top = -36 + b * 4; C.strokeStyle = o.k.acc; C.lineWidth = 1.2; C.beginPath(); for (let j = 0; j <= 10; j++) C.lineTo(sx + (j % 2 ? 1.8 : -1.8), -24 + (top + 24) * j / 10); C.stroke();   // 스프링 안테나
    circ(sx, top - 3, 3.4, lg(top - 6.5, top + .5, [[0, shade(o.k.acc2, .5)], [1, shade(o.k.acc2, -.35)]]), o.edge, 1); circ(sx - 1.1, top - 4.2, .9, 'rgba(255,255,255,.8)');
    C.save(); C.scale(1, .3); C.fillStyle = 'rgba(0,0,0,.2)'; C.beginPath(); C.arc(sx, -26 / .3 + 6, 3 - b, 0, 7); C.restore(); };
  R.bumper = o => { const s = 1 + .12 * Math.sin(o.now / 200 + o.i);
    C.fillStyle = steel(-2.4, 2.4); C.fillRect(0, -2.2, 9, 4.4); C.fillStyle = '#2a2f44'; C.fillRect(4, -2.7, 1.4, 5.4);
    C.strokeStyle = o.k.acc; C.lineWidth = 1.2; C.beginPath(); for (let j = 0; j <= 6; j++) C.lineTo(9 + j * 1.2 * s, j % 2 ? -2.6 : 2.6); C.stroke();   // 포신의 스프링 마디
    rr(9 + 7.2 * s, -3, 2.4, 6, 1); C.fillStyle = metal; C.fill();
    const bx = 9 + 7.2 * s + 5.6; circ(bx, 0, 3.4, lg(-3.4, 3.4, [[0, shade(o.k.acc2, .5)], [1, shade(o.k.acc2, -.4)]]), o.edge, 1); circ(bx - 1, -1.2, .9, 'rgba(255,255,255,.85)'); };

  // 캑터스: 사막 전차 — 모래색 흙받기 궤도 · 세로 골이 진 선인장 차체에 가시가 송송 · 둥근 통선인장 포탑 위에 분홍 꽃이 하늘하늘 · 옆으로 뻗은 선인장 팔 안테나
  const spineTuft = (x, y, a, n = 3, len = 2) => { C.strokeStyle = 'rgba(255,248,214,.9)'; C.lineWidth = .5; C.beginPath(); for (let k = 0; k < n; k++) { const b = a + (k - (n - 1) / 2) * .55; C.moveTo(x, y); C.lineTo(x + Math.cos(b) * len, y + Math.sin(b) * len); } C.stroke(); circ(x, y, .45, '#fff3c4'); };
  const cacGreen = (y0, y1) => lg(y0, y1, [[0, '#9be86a'], [.5, '#4fae3a'], [1, '#22641f']]);
  B.cactus = o => { const t = T(o);
    trk(o, -22, 44, 8.5, 6);
    C.fillStyle = lg(-9, -6, [[0, '#d9b77a'], [1, '#8a6a3a']]); rr(-23, -9.6, 46, 2.6, 1.3); C.fill();   // 모래색 흙받기
    const hp = P([[-21, -8], [-21, -12.5], [-16, -16], [15, -16], [22, -11], [22, -8]]);
    hullP(o, hp, -16, -8);
    C.save(); C.clip(hp); C.strokeStyle = 'rgba(0,30,0,.35)'; C.lineWidth = .9; for (let x = -16; x <= 16; x += 5) { C.beginPath(); C.moveTo(x, -16); C.quadraticCurveTo(x - .8, -12, x - .4, -8); C.stroke(); }
    C.strokeStyle = 'rgba(255,255,255,.14)'; for (let x = -15; x <= 17; x += 5) { C.beginPath(); C.moveTo(x, -15.6); C.quadraticCurveTo(x - .8, -12, x - .4, -8.4); C.stroke(); } C.restore();   // 선인장 골
    for (let x = -14; x <= 16; x += 5) spineTuft(x - .4, -16.2, -Math.PI / 2);   // 차체 윗면 가시
    spineTuft(-21.4, -11, Math.PI); spineTuft(22.4, -10, 0);
    // 선인장 팔 안테나 (포탑 뒤)
    const ax = -14, aw = 3.6; C.lineCap = 'round';
    C.strokeStyle = '#123a12'; C.lineWidth = aw + 1.6; C.beginPath(); C.moveTo(-7, -22); C.lineTo(ax, -22); C.lineTo(ax, -33); C.stroke();
    C.strokeStyle = cacGreen(-34, -20); C.lineWidth = aw; C.beginPath(); C.moveTo(-7, -22); C.lineTo(ax, -22); C.lineTo(ax, -33); C.stroke();
    C.strokeStyle = 'rgba(255,255,255,.3)'; C.lineWidth = .7; C.beginPath(); C.moveTo(ax - .8, -23); C.lineTo(ax - .8, -32.5); C.stroke();
    spineTuft(ax - 2, -28, Math.PI, 2, 1.8); spineTuft(ax + 2, -31, 0, 2, 1.8); spineTuft(ax, -34.6, -Math.PI / 2, 3, 1.8);
    // 통선인장 포탑
    const tp = new Path2D('M-10 -16C-10 -24 -5 -27.5 1 -27.5C8 -27.5 12 -23 12 -16Z');
    turP(o, tp, -27.5, -16);
    C.save(); C.clip(tp); C.strokeStyle = 'rgba(0,30,0,.4)'; C.lineWidth = .8; for (const dx of [-6, -1.5, 3.5, 8]) { C.beginPath(); C.moveTo(1 + dx * .25, -27.5); C.quadraticCurveTo(1 + dx * 1.15, -22, 1 + dx, -16); C.stroke(); } C.restore();
    for (const [x, y, a] of [[-6.5, -22, -2.4], [-1.5, -26, -1.8], [4, -26.4, -1.3], [9, -22.5, -.7]]) spineTuft(x, y, a, 3, 1.9);
    // 분홍 꽃 (살랑살랑)
    C.save(); C.translate(1, -28); C.rotate(Math.sin(t * 2 + o.i) * .12);
    for (let k = 0; k < 6; k++) { C.save(); C.rotate(k * Math.PI / 3 + t * .2); C.fillStyle = k % 2 ? o.k.acc2 : shade(o.k.acc2, .35); C.beginPath(); C.ellipse(0, -2.6, 1.5, 2.8, 0, 0, 7); C.fill(); C.restore(); }
    circ(0, 0, 1.4, '#ffe066'); C.restore();
    glow(1, -28, 6, o.k.acc2, .35);
  };
  R.cactus = o => { const t = o.now / 1000;
    C.fillStyle = steel(-3, 3); C.fillRect(-1, -3, 6, 6); C.fillStyle = '#2a2f44'; C.fillRect(3, -3.4, 1.2, 6.8);   // 쇠 고리
    const bp = new Path2D(); bp.roundRect ? bp.roundRect(4.5, -3.1, 16, 6.2, 3.1) : bp.rect(4.5, -3.1, 16, 6.2);
    C.fillStyle = lg(-3.1, 3.1, [[0, '#a6ee74'], [.5, '#4fae3a'], [1, '#1f5a1c']]); C.fill(bp); C.strokeStyle = '#123a12'; C.lineWidth = .9; C.stroke(bp);   // 초록 선인장 포신
    C.strokeStyle = 'rgba(0,30,0,.4)'; C.lineWidth = .7; C.beginPath(); C.moveTo(5.5, -1); C.lineTo(20, -1); C.moveTo(5.5, 1.2); C.lineTo(20, 1.2); C.stroke();   // 골
    for (let x = 7; x <= 18; x += 3.6) { spineTuft(x, -3.2, -Math.PI / 2, 2, 1.7); spineTuft(x + 1.8, 3.2, Math.PI / 2, 2, 1.7); }
    rr(19.6, -3.8, 3, 7.6, 1.2); C.fillStyle = lg(-3.8, 3.8, [[0, '#e6c88a'], [1, '#7a5a2a']]); C.fill(); C.strokeStyle = o.edge; C.lineWidth = .7; C.stroke();   // 모래색 포구
    const pf = .5 + .5 * Math.sin(t * 3 + o.i); circ(23.4, 0, 1.2 + .3 * pf, o.k.acc2); glow(23.4, 0, 4, o.k.acc2, .3 + .3 * pf);   // 포구의 꽃봉오리
  };

  B.swap = o => { const t = T(o), c1 = o.k.acc, c2 = o.k.acc2;   // 🔁 스왑: 매끈한 호버 차체 + 포탑 위에서 서로 엇갈려 도는 분홍·하늘색 차원 고리
    hover(o, -19, 38, c1);
    const hp = P([[-20, -7], [-22, -11], [-17, -15.5], [16, -15.5], [22, -11], [20, -7]]);
    hullP(o, hp, -15.5, -7);
    C.save(); C.clip(hp); C.globalCompositeOperation = 'lighter';   // 차체 옆면: 좌우로 오가는 두 색 빛
    const u = (Math.sin(t * 2 + o.i) + 1) / 2; C.fillStyle = rgba(c1, .55); C.fillRect(-18 + u * 22, -14, 10, 2); C.fillStyle = rgba(c2, .55); C.fillRect(14 - u * 22, -10.5, 10, 2); C.restore();
    const tp = new Path2D('M-8 -15.5C-8 -23 -3.5 -26.5 2 -26.5C7.5 -26.5 12 -23 12 -15.5Z');
    turP(o, tp, -26.5, -15.5);
    C.save(); C.translate(2, -31); C.lineWidth = 1.4;   // 엇갈려 도는 두 고리
    for (const [col, sp, ph] of [[c1, 1, 0], [c2, -1, Math.PI]]) { C.save(); C.rotate(sp * t * 1.6 + ph); C.scale(1, .42); C.strokeStyle = col; C.shadowColor = col; C.shadowBlur = 6; C.beginPath(); C.arc(0, 0, 6.5, 0, Math.PI * 1.5); C.stroke(); C.restore(); }
    C.shadowBlur = 0; const pf = .6 + .4 * Math.sin(t * 5 + o.i); circ(0, 0, 1.8, '#fff'); glow(0, 0, 6, c1, .35 * pf); glow(0, 0, 4, c2, .3 * pf); C.restore();
  };
  R.swap = o => { const t = o.now / 1000, c1 = o.k.acc, c2 = o.k.acc2;
    C.fillStyle = steel(-3, 3); C.fillRect(-1, -2.8, 18, 5.6); C.fillStyle = '#2a2f44'; C.fillRect(4, -3.2, 1.2, 6.4);
    for (let k = 0; k < 4; k++) { const x = 7 + k * 3.2, on = Math.floor(t * 6 + k) % 2; C.fillStyle = (k % 2 ? c2 : c1); C.globalAlpha = on ? 1 : .45; C.fillRect(x, -3.4, 1.8, 6.8); } C.globalAlpha = 1;   // 번갈아 빛나는 코일
    rr(17, -3.8, 4, 7.6, 1.5); C.fillStyle = lg(-3.8, 3.8, [[0, shade(c1, .3)], [1, shade(c2, -.3)]]); C.fill(); C.strokeStyle = o.edge; C.lineWidth = .7; C.stroke();
    const pf = .5 + .5 * Math.sin(t * 4 + o.i); glow(22, 0, 4, c1, .3 + .3 * pf); glow(22, 0, 3, c2, .3 * (1 - pf));
  };
  // 피닉스 · 파열탄은 이미 개성 있는 외형이라 그대로 써요
  const shadowUnder = o => { C.save(); C.scale(1, .22); const g = C.createRadialGradient(0, 0, 2, 0, 0, 28); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = g; C.beginPath(); C.arc(0, 0, 28, 0, 7); C.fill(); C.restore(); };   // 발밑 그림자
  const barrelShine = () => { C.save(); C.globalCompositeOperation = 'source-atop'; C.fillStyle = 'rgba(255,255,255,.18)'; C.fillRect(-2, -6, 40, 2.2); C.restore(); };
  Object.keys(B).forEach(k => { const f = B[k]; BODY[k] = o => { shadowUnder(o); f(o); }; });
  Object.keys(R).forEach(k => { const f = R[k]; BARREL[k] = o => { C.save(); C.shadowColor = 'rgba(0,0,0,.45)'; C.shadowBlur = 3; C.shadowOffsetY = 1.5; f(o); C.restore(); }; });
  window.TANK_LOOK_V2 = true;
})();
function paintTank(kind, o) {
  o.k = TK[kind]; o.tp = TPK[kind];
  C.save(); C.rotate(o.tilt); C.lineJoin = 'round'; C.lineCap = 'round';
  C.save(); C.translate(8 * o.dir, -19.5); C.rotate(-o.a - o.tilt); if (o.dir < 0) C.scale(1, -1); BARREL[kind](o); C.restore();   // 포신 (왼쪽을 볼 땐 위아래를 다시 뒤집어 장식이 위에 오게)
  C.save(); C.scale(o.dir, 1); BODY[kind](o); C.restore();
  C.restore();
}

const FZL = [];
function fzLayer(n, w, h) { for (let k = 0; k < n; k++) { if (!FZL[k]) FZL[k] = document.createElement('canvas'); if (FZL[k].width !== w || FZL[k].height !== h) { FZL[k].width = w; FZL[k].height = h; } } return FZL; }
function paintFused(kinds, o, cols) {   // 🧬 융합 탱크: 뒤쪽 내 차체 → 앞쪽 새 차체로 색과 모양이 부드럽게 녹아들어요 · 포신은 새 탱크 것 + 내 탱크 포신이 보조로 · 가운데에 두 색이 섞인 융합 코어
  const [b, f1, f2] = kinds, hx = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#8fa4ff');
  const c0 = hx(cols[0]), c1 = hx(cols[1]), mk = (k, c, tpK) => Object.assign({}, o, { col: c, lite: shade(c, .6), edge: shade(c, .35), k: TK[k], tp: TPK[tpK || k] });
  const now = o.now || 0, pul = .5 + .5 * Math.sin(now / 320);
  const ss = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  C.save(); C.rotate(o.tilt); C.lineJoin = 'round'; C.lineCap = 'round';
  // 포신: 뒤에 보조 포신(3중이면 세 번째 탱크 · 아니면 내 탱크) → 앞에 새 탱크의 주 포신
  const sub = f2 && BARREL[f2] ? f2 : b, subC = f2 ? hx(cols[2]) : c0;
  C.save(); C.translate(5 * o.dir, -24.5); C.rotate(-o.a - o.tilt); if (o.dir < 0) C.scale(1, -1); C.scale(.62, .62); BARREL[sub](mk(sub, mixHex(subC, c1, .25))); C.restore();
  C.save(); C.translate(8 * o.dir, -19.5); C.rotate(-o.a - o.tilt); if (o.dir < 0) C.scale(1, -1); BARREL[f1](mk(f1, mixHex(c1, c0, .15))); C.restore();
  // 차체: 한 대의 탱크로 — 아래(차체·궤도·옆 장식)는 내 탱크 · 위(포탑·위 장식)는 새 탱크 · 색은 두 탱크 색을 섞은 한 가족 색 (포탑과 차체 경계는 살짝 겹쳐 부드럽게)
  C.save(); C.scale(o.dir, 1);
  const tf = C.getTransform(), S = Math.max(1, Math.min(8, Math.hypot(tf.a, tf.b))), OX = 44, OY = 64, WW = 88, HH = 90;
  const cv = fzLayer(2, Math.ceil(WW * S), Math.ceil(HH * S)), keep = C;
  const layer = (n, kind, oo) => { const g = cv[n].getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, cv[n].width, cv[n].height); g.setTransform(S, 0, 0, S, OX * S, OY * S); C = g; try { BODY[kind](oo); } finally { C = keep; } return g; };
  const vmask = (g, y0, y1, up) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, up ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)'); gr.addColorStop(1, up ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = gr; g.fillRect(-OX, -OY, WW, HH); g.globalCompositeOperation = 'source-over'; };
  const hullC = mixHex(c0, c1, .22), topC = mixHex(c0, c1, .78);
  const gH = layer(0, b, mk(b, hullC)); vmask(gH, -21, -16.8, false);   // 내 탱크: 포탑 위는 지우고 차체만
  const gT = layer(1, f1, mk(f1, topC)); vmask(gT, -16.2, -14.6, true);  // 새 탱크: 차체는 지우고 포탑만
  BODY[b](mk(b, hullC)); BODY[f1](mk(f1, topC));   // 뒤: 두 탱크의 몸 전체 (튀어나온 장식 — 톱날·연료통·가시·안테나 — 가 함께 보여요)
  C.drawImage(cv[0], -OX, -OY, WW, HH); C.drawImage(cv[1], -OX, -OY, WW, HH);   // 앞: 내 차체 + 새 포탑이 한 몸으로
  { const k1 = TK[f2 || f1] || TK.basic; C.save(); C.globalCompositeOperation = f2 ? 'source-over' : 'lighter'; C.strokeStyle = rgba(hx(f2 ? cols[2] : k1.acc), f2 ? 1 : .55); C.shadowColor = f2 ? hx(cols[2]) : 'transparent'; C.shadowBlur = f2 ? 4 : 0; C.lineWidth = f2 ? 1.8 : 1.1; C.beginPath(); C.moveTo(-17, -12.5); C.lineTo(16, -12.5); C.stroke(); if (f2) { C.lineWidth = .9; C.beginPath(); C.moveTo(-15, -9.6); C.lineTo(14, -9.6); C.stroke(); } C.restore(); }   // 차체 옆줄: 새 탱크 포인트 색
  // 융합 코어: 두 탱크의 포인트 색이 소용돌이치는 작은 구
  const k0 = TK[b] || TK.basic, k1 = TK[f1] || TK.basic, k2 = f2 ? TK[f2] || TK.basic : null, cx = 1, cy = -16;   // 3중: 코어 빛은 세 번째 탱크 색
  C.save(); C.globalCompositeOperation = 'lighter';
  const g = C.createRadialGradient(cx, cy, 0, cx, cy, 4.5 + 1.5 * pul); g.addColorStop(0, `rgba(255,255,255,${.18 + .14 * pul})`); g.addColorStop(.4, rgba(k2 ? hx(cols[2]) : mixHex(hx(k0.acc), hx(k1.acc), .5), k2 ? .5 : .3)); g.addColorStop(1, 'rgba(0,0,0,0)');
  C.fillStyle = g; C.beginPath(); C.arc(cx, cy, 4.5 + 1.5 * pul, 0, 7); C.fill();
  const orb = k2 ? [hx(k0.acc), hx(k1.acc), hx(cols[2])] : [hx(k0.acc), hx(k1.acc)];
  for (let n = 0; n < orb.length; n++) { const an = now / 380 + n * Math.PI * 2 / orb.length; C.fillStyle = rgba(orb[n], .9); C.beginPath(); C.arc(cx + Math.cos(an) * 2.6, cy + Math.sin(an) * 1, .7, 0, 7); C.fill(); }
  C.restore();
  C.restore(); C.restore();
}
const fuseKinds = p => (p && p.fuse && p.fuse.length && !p.boss && st && st.mode !== 'glitch' ? p.fuse.filter(k => BODY[k] && BARREL[k]).slice(0, 2) : null);
function drawTank(p, i, deg, active) {
  const kind = p.boss && BOSS_LOOK[p.boss] ? BOSS_LOOK[p.boss][0] : st.mode === 'glitch' ? 'glitch' : TK[looksAs(p, i)] ? looksAs(p, i) : 'basic', k = TK[kind];   // ⚠ 시스템:오류: 모두 오류 탱크 · 🗺️ 보스는 고정된 모습
  const col = p.boss && BOSS_LOOK[p.boss] ? BOSS_LOOK[p.boss][1] : pc(i), a = deg * Math.PI / 180, dir = deg <= 90 ? 1 : -1, T = st.terrain, now = performance.now(), bcol = p.boss && BOSS_LOOK[p.boss] ? BOSS_LOOK[p.boss][1] : bodyCol(i, kind);
  const x0 = Math.max(0, Math.round(p.x - 14 * TS)), x1 = Math.min(W - 1, Math.round(p.x + 14 * TS));
  const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(T[x1] - T[x0], x1 - x0)));
  C = ctx;
  const gs0 = p.boss ? 2 : st.mode === 'chaos' ? modsOf(p).size : 1;   // 저주 '거대화' · 🗺️ 보스는 두 배
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(TS * gs0, TS * gs0);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.scale(1, .26);   // 발밑 네온 빛
  const ug = ctx.createRadialGradient(0, 0, 0, 0, 0, 40); ug.addColorStop(0, rgba(col, .6)); ug.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = ug; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
  if (kind === 'incendiary' || kind === 'laser' || kind === 'rail' || kind === 'plasma' || kind === 'gravity' || kind === 'electro' || kind === 'shadow' || kind === 'phoenix') {   // 종류 색이 살짝 섞인 두 번째 빛
    const u2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 30); u2.addColorStop(0, rgba(k.acc, .3)); u2.addColorStop(1, rgba(k.acc, 0));
    ctx.fillStyle = u2; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
  }
  if (active) { ctx.strokeStyle = rgba(col, .9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 32 + 5 * Math.sin(now / 240), 0, 7); ctx.stroke(); }   // 내 차례 링
  ctx.restore();
  const to = { col: bcol, lite: shade(bcol, .6), edge: shade(bcol, .35), dir, a, tilt, now, i, charge: p.charge || 0, ticket: p.ticket || 0, rv: phxLit(p, i, now) ? 1 : 0 };
  if (p.boss) bossAura(col, now);   // 👑 보스: 뒤에서 일렁이는 기운 + 왕관
  { const fk = fuseKinds(p); if (fk && fk.length && BODY[kind]) { paintFused([kind, ...fk], to, [bcol, ...fk.map(k => bodyCol(i, k))]); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const fg = ctx.createRadialGradient(0, -14, 0, 0, -14, 34); fg.addColorStop(0, `rgba(255,106,213,${.12 + .08 * Math.sin(now / 300)})`); fg.addColorStop(1, 'rgba(255,106,213,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, -14, 34, 0, 7); ctx.fill(); ctx.restore(); } else paintTank(kind, to); }
  if (kind === 'glitch' && ((now + i * 977) % 2600) < 90) {   // 아주 가끔: 차체 한 줄이 옆으로 살짝 밀렸다 돌아와요
    const yb = -24 + ((now / 90 | 0) * 7 + i * 5) % 16;
    ctx.save(); ctx.beginPath(); ctx.rect(-30, yb, 60, 3.5); ctx.clip(); ctx.translate(2.2 * dir, 0); ctx.globalAlpha = .9; paintTank(kind, to); ctx.restore();
  }
  if (p.th > 0 && p.hp > 0) { try { drawThorn(p, i, dir, tilt, now); } catch (e) { console.error('thorn', e); } } else thornT[i] = 0;   // 🌵 박힌 선인장
  if (isFrozen(p, i)) drawFrozenBlock(p, tilt, now, i);   // 얼어붙은 탱크: 얼음덩이
  ctx.restore();

  if (p.hp <= 35) {   // 다치면 연기, 많이 다치면 불꽃
    const t = now / 600;
    for (let n = 0; n < 3; n++) {
      const u = (t + n / 3) % 1;
      ctx.fillStyle = `rgba(70,74,92,${.55 * (1 - u)})`;
      ctx.beginPath(); ctx.arc(p.x - 4 * TS * dir + Math.sin(u * 6 + n) * 4 * TS, p.y - (24 + u * 20) * TS, (3 + u * 5) * TS, 0, 7); ctx.fill();
    }
    if (p.hp <= 15) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 3; n++) { ctx.fillStyle = `rgba(255,${120 + Math.random() * 90 | 0},40,${.5 + Math.random() * .4})`; ctx.beginPath(); ctx.arc(p.x - 6 * TS * dir + (Math.random() - .5) * 8 * TS, p.y - (18 + Math.random() * 8) * TS, (.8 + Math.random() * 1.6) * TS, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
}

// 대기실 탱크 선택 버튼용 작은 미리보기
function bodyCol(i, kind) {   // 탱크 차체 색: 팀전은 팀 색 · 나머지 모드는 탱크 고유의 색 (누가 누군지는 발밑 빛 · 이름표 색으로 구분해요)
  if (st && TM(st)) return pc(i);
  if (kind === 'glitch') return pc(i);   // 오류 탱크는 모두 같은 모양이라 윤곽을 플레이어 색으로
  return TANKC[kind] || pc(i);
}
function tankThumb(cnv, kind, col, k = 2) {
  const g = cnv.getContext('2d'); g.clearRect(0, 0, cnv.width, cnv.height);
  if (kind === 'random') {   // 랜덤: 기본 탱크 실루엣을 어두운 그림자로 칠하고 가운데에 ?
    C = g; C.save(); C.translate(cnv.width * (k > 2 ? .46 : .4), cnv.height - 7 * k); C.scale(k, k);
    paintTank('basic', { col: '#8e9bc4', lite: '#8e9bc4', edge: '#8e9bc4', dir: 1, a: .5, tilt: 0, now: 700, i: 0 });
    C.restore(); C = ctx;
    g.save(); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#1c2748'; g.fillRect(0, 0, cnv.width, cnv.height); g.restore();
    g.save(); g.font = `900 ${Math.round(cnv.height * .5)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, cnv.height * .03); g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = '#c9d3ff'; g.shadowColor = 'rgba(201,211,255,.7)'; g.shadowBlur = cnv.height * .08;
    const qx = cnv.width * (k > 2 ? .46 : .4), qy = cnv.height * .5; g.strokeText('?', qx, qy); g.fillText('?', qx, qy); g.restore();
    return;
  }
  C = g; C.save(); C.translate(cnv.width * (k > 2 ? .46 : .4), cnv.height - 7 * k); C.scale(k, k);
  C.save(); C.scale(1, .26);
  const ug = C.createRadialGradient(0, 0, 0, 0, 0, 40); ug.addColorStop(0, rgba(col, .6)); ug.addColorStop(1, rgba(col, 0));
  C.fillStyle = ug; C.beginPath(); C.arc(0, 0, 40, 0, 7); C.fill(); C.restore();
  const ks = String(kind).split('+'), bo = { col, lite: shade(col, .6), edge: shade(col, .35), dir: 1, a: .5, tilt: 0, now: 700, i: 0, th: true };
  if (ks.length > 1 && ks.every(x => BODY[x] && BARREL[x])) paintFused(ks, bo, [col, ...ks.slice(1).map(x => TANKC[x] || col)]); else paintTank(kind, bo);
  C.restore(); C = ctx;
}

// 이름표 + 체력바(25마다 1칸) + 내 차례 표시
function drawTagMini(p, i) {   // 🗺️ 어드벤처의 적·보스: 이름표 없이 얇은 체력 줄만 (화면을 덜 가려요)
  const mxHp = p.maxHp || 100, f = Math.max(0, Math.min(1, p.hp / mxHp)), w = p.boss ? 64 : 34, h = p.boss ? 3.4 : 2.6, col = p.boss && BOSS_LOOK[p.boss] ? BOSS_LOOK[p.boss][1] : (f > .6 ? '#ff6a7a' : f > .3 ? '#ffb03a' : '#ff4d4d');
  ctx.save(); ctx.translate(p.x, p.y - (p.boss ? 60 : 30) * TS - 4 * TGS); ctx.scale(TGS, TGS); ctx.globalAlpha = .85;
  rrect(-w / 2 - 1, -1, w + 2, h + 2, (h + 2) / 2); ctx.fillStyle = 'rgba(4,6,16,.7)'; ctx.fill();
  if (f > 0) { rrect(-w / 2, 0, w * f, h, h / 2); ctx.fillStyle = col; ctx.fill(); }
  ctx.restore();
}
function drawTag(p, i, active) {
  if (st && (st.adv || st.wv) && i !== me && !TM(st)) { drawTagMini(p, i); return; }
  const mxHp = p.maxHp || 100, col = pc(i), hpAbs = Math.max(0, Math.min(mxHp, p.hp)), hp = hpAbs / mxHp * 100, x = 0, y = 0, now = performance.now();
  ctx.save(); ctx.translate(p.x, p.y - (p.boss ? 66 : 36) * TS - 8 * TGS); ctx.scale(TGS, TGS);
  const tt = st.rps && st.rps[i] != null ? tierOfRp(st.rps[i]) : null, tOff = 0;   // 티어는 이름표 왼쪽 끝에 작은 엠블럼으로 붙어요 (따로 줄을 만들지 않아요)
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = `${TM(st) ? TEAMN[p.team][0] + ' ' : ''}${p.icon || ''} ${i === me ? '나' : p.name}`, w = Math.max(44, ctx.measureText(label).width + 16) + (tt ? 18 : 0), lx = tt ? 9 : 0;
  rrect(x - w / 2, y - 17, w, 15, 7.5); ctx.fillStyle = 'rgba(4,6,16,.8)'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = rgba(col, .95); ctx.stroke();
  if (st.rps && st.rps[i] != null) {   // 이름 테두리: 바깥에 티어색 한 줄 더 (골드부터 빛나고, APEX 는 무지개가 돌아요)
    const t = tierOfRp(st.rps[i]); ctx.save();
    rrect(x - w / 2 - 2.6, y - 19.6, w + 5.2, 20.2, 10.1);
    ctx.lineWidth = t.i >= 2 ? 1.8 : 1.3; ctx.strokeStyle = t.i === 8 ? `hsl(${(now / 12) % 360},100%,72%)` : t.col;
    if (t.i >= 2) { ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = t.i >= 5 ? 9 : 5; }
    ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = '#fff'; ctx.fillText(label, x + lx, y - 9);
  if (tt) {   // 인게임 티어: 이름표 왼쪽 끝에 엠블럼만 작게 붙여요 (티어 이름은 대기방 · 결과창에서 보여요)
    const im = emblemImg(tt.key, tt.div), ew = 34, ex = x - w / 2 - 12, tc = tt.i === 8 ? `hsl(${(now / 12) % 360},100%,72%)` : tt.col;
    ctx.save(); ctx.beginPath(); ctx.arc(ex + ew / 2, y - 9.5, 13, 0, 7); ctx.fillStyle = 'rgba(4,6,16,.92)'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = tc; ctx.stroke(); ctx.restore();
    if (im.complete && im.naturalWidth) { ctx.save(); if (tt.i >= 2) { ctx.shadowColor = tc; ctx.shadowBlur = 8; } ctx.drawImage(im, ex, y - 10.5 - ew / 2, ew, ew); ctx.restore(); }
  }
  if (false) {   // 인게임 티어: 이름표 바로 위에 엠블럼 + 티어 이름 (이름표보다 조금 크게)
    const pl = st.pls && st.pls[i] != null && st.pls[i] < 5, txt = pl ? '배치 중' : tt.label, im = emblemImg(tt.key, tt.div), ew = 28, cy = -33;
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(txt).width, tot = ew + 2 + tw + 12, x0 = x - tot / 2, tc = tt.i === 8 ? `hsl(${(now / 12) % 360},100%,72%)` : tt.col;
    rrect(x0 + ew / 2, cy - 10, tot - ew / 2, 20, 10); ctx.fillStyle = 'rgba(4,6,16,.85)'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = tc; ctx.stroke();
    if (im.complete && im.naturalWidth) { ctx.save(); if (tt.i >= 2) { ctx.shadowColor = tc; ctx.shadowBlur = 8; } ctx.drawImage(im, x0 - 2, cy - ew / 2, ew, ew); ctx.restore(); }
    ctx.fillStyle = tc; ctx.fillText(txt, x0 + ew - 2 + (tw + 16) / 2, cy + 1);
  }
  ctx.textBaseline = 'alphabetic';
  // 체력 25마다 1칸: 최대 체력이 100이면 4칸, 125면 5칸… (전체 너비는 그대로, 칸이 늘면 칸 폭이 좁아져요 · 25로 안 나눠떨어지면 마지막 칸이 짧아요)
  const seg = Math.max(1, Math.ceil(mxHp / 25 - 1e-6)), gap = seg > 6 ? 1.5 : 2, unit = (w - gap * (seg - 1)) / mxHp, hc = hp > 60 ? '#3dff7a' : hp > 30 ? '#ffd23a' : '#ff4d4d';
  const burn = phxLit(p, i, now), fireG = burn ? (() => { const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, '#d8320c'); g.addColorStop(.5, '#ff7a1e'); g.addColorStop(1, '#ffc23a'); return g; })() : null;
  if (st.mode !== 'bomb') for (let k = 0, sx = x - w / 2; k < seg; k++) {
    const cap = Math.min(25, mxHp - k * 25), sw = unit * cap, f = Math.max(0, Math.min(1, (hpAbs - k * 25) / cap));
    const pg = (x0, w0, h0) => { const sk = Math.min(1.8, w0 / 2); ctx.beginPath(); ctx.moveTo(x0 + sk, y + 1); ctx.lineTo(x0 + w0, y + 1); ctx.lineTo(x0 + w0 - sk, y + 1 + h0); ctx.lineTo(x0, y + 1 + h0); ctx.closePath(); };   // 25 체력 마디: 비스듬히 잘린 평행사변형 칸
    pg(sx, sw, 4.5); ctx.fillStyle = 'rgba(4,6,16,.82)'; ctx.fill();
    if (f > 0) { pg(sx, sw * f, 4.5); ctx.fillStyle = burn ? fireG : hc; ctx.fill(); pg(sx, sw * f, 1.6); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill(); }
    sx += sw + gap;
  }
  if (burn && st.mode !== 'bomb' && hpAbs > 0) {   // 부활한 피닉스: 녹아 흐르는 불빛 체력바 + 체력 끝에서 타오르는 불꽃 (도화선처럼)
    const fw = (w - gap * (seg - 1)) * hpAbs / mxHp + gap * Math.floor(hpAbs / 25 - 1e-6), ex = x - w / 2 + fw, ey = y + 3.2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const sh = ((now / 900) % 1) * (fw + 20) - 10;   // 바 위를 지나가는 은은한 빛
    const sg = ctx.createLinearGradient(x - w / 2 + sh - 10, 0, x - w / 2 + sh + 10, 0); sg.addColorStop(0, 'rgba(255,240,180,0)'); sg.addColorStop(.5, 'rgba(255,240,180,.45)'); sg.addColorStop(1, 'rgba(255,240,180,0)');
    rrect(x - w / 2, y + 1, fw, 4.5, 2); ctx.fillStyle = sg; ctx.fill();
    const x0 = x - w / 2, by = y + 2.2, t = now / 1000;
    const waveY = (xx, amp, sp, off) => by - amp * (.62 + .22 * Math.sin(xx * .16 + t * sp + off) + .16 * Math.sin(xx * .07 - t * sp * .6 + off * 2));   // 느린 사인파 두 개를 겹친 부드러운 물결
    for (const [amp, sp, off, c0, c1] of [[9, 1.1, i, 'rgba(255,120,30,.55)', 'rgba(255,60,10,0)'], [5.5, 1.6, i + 2, 'rgba(255,225,130,.75)', 'rgba(255,150,40,0)']]) {
      const g = ctx.createLinearGradient(0, by, 0, by - amp); g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, by);
      for (let xx = 0; xx <= fw; xx += 2) { const taper = Math.min(1, xx / 6, (fw - xx) / 6 + .25); ctx.lineTo(x0 + xx, by - (by - waveY(xx, amp, sp, off)) * Math.max(0, taper)); }
      ctx.lineTo(x0 + fw, by); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (p.tank === 'rail') {   // 레일건 충전 단계(최대 3) — 모두에게 보여요
    for (let n = 0; n < RAIL_MAX; n++) { const on = (p.charge || 0) > n, px = x + (n - 1) * 11; ctx.beginPath(); ctx.arc(px, y + 11, 3.6, 0, 7); ctx.fillStyle = on ? '#8fb0ff' : 'rgba(4,6,16,.8)'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = on ? '#ffffff' : 'rgba(143,176,255,.6)'; ctx.stroke(); }
  }
  if (st.mode === 'bomb' && st.bomb && st.bomb.h === i && p.hp > 0 && st.phase !== 'order') {   // 폭탄 돌리기: 폭탄을 든 탱크 위에 💣 + 남은 심지
    const pul = 1 + Math.sin(now / (st.bomb.f <= 1 ? 90 : 220)) * (st.bomb.f <= 1 ? .14 : .07);
    ctx.save(); ctx.translate(x, y - 42 - tOff); ctx.scale(pul, pul);
    ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = st.bomb.f <= 1 ? 22 : 12; ctx.fillText('💣', 0, 0);
    ctx.shadowBlur = 0; rrect(-12, 9, 24, 14, 7); ctx.fillStyle = st.bomb.f <= 1 ? '#ff3b3b' : '#ffb13a'; ctx.fill();
    ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = '#1a0a00'; ctx.fillText(String(st.bomb.f), 0, 16.5); ctx.restore();
    ctx.textBaseline = 'alphabetic';
  }
  if (st.phase === 'order' && st.ofired && st.ofired[i]) {   // 순서 정하기: 조준 확정 표시
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    rrect(x - 25, y - 38 - tOff, 50, 16, 8); ctx.fillStyle = 'rgba(30,200,110,.95)'; ctx.fill(); ctx.fillStyle = '#04210f'; ctx.fillText('✔ 확정', x, y - 30 - tOff); ctx.textBaseline = 'alphabetic';
  }
  if (active) {   // 위아래로 흔들리는 빛나는 화살표
    const bob = Math.sin(now / 200) * 3, ay = y - 30 - tOff + bob;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gg = ctx.createRadialGradient(x, ay + 4, 0, x, ay + 4, 16); gg.addColorStop(0, rgba(col, .7)); gg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, ay + 4, 16, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = shade(col, .55); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 7, ay); ctx.lineTo(x + 7, ay); ctx.lineTo(x, ay + 10); ctx.closePath(); ctx.stroke(); ctx.fill();
  }
  ctx.restore();
}

// ----- 조준 점선 미리보기 (궤적 앞부분만, 서버와 같은 물리) -----
const _ds = {};
function dotSprite(col) {   // 점 주변 빛: 그라데이션을 점마다 만들지 않고 한 번만 그려 재사용
  if (_ds[col]) return _ds[col];
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, rgba(col, .8)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return (_ds[col] = c);
}
function plasmaProf(x0, y0, aDeg, M, half = PLASMA_HALF, thru = false) {   // 플라즈마 부채꼴을 가르는 광선별로 지형(벽)에 막히는 거리 (서버 plasmaRay 와 같은 계산)
  const T = st.terrain, ty = x => T[Math.max(0, Math.min(W - 1, Math.floor(x)))], out = [];
  for (let k = 0; k <= M; k++) {
    const ang = aDeg * Math.PI / 180 + half - 2 * half * k / M, dx = Math.cos(ang), dy = -Math.sin(ang);
    let reach = PLASMA_RANGE;
    if (dx > 1e-6) reach = Math.min(reach, (W - 1 - x0) / dx); else if (dx < -1e-6) reach = Math.min(reach, -x0 / dx);
    if (dy < -1e-6) reach = Math.min(reach, -y0 / dy); else if (dy > 1e-6) reach = Math.min(reach, (H - 1 - y0) / dy);
    reach = Math.max(20, reach); let r = reach;
    if (!thru) for (let t = 40; t < reach; t += 16) if (y0 + dy * t >= ty(x0 + dx * t)) { r = t; break; }
    out.push(r);
  }
  return out;
}
function drawPreview(p, col) {
  // 에스컬레이션: 어떤 탄이 나갈지 모르지만 조준은 할 수 있게, 기본탄 궤도로 점선을 그려요 (탄 종류에 따라 실제 궤도는 조금 달라요)
  if (p.tank === 'rail') {   // 레일건: 벽을 관통하는 직선. 충전 단계에 따라 사거리·굵기가 커져요 (파워 무관)
    const lv = Math.max(0, Math.min(RAIL_MAX, p.charge || 0)), a = pv.a * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), WID = RAIL_WF[lv] * 20 * TS * FAUG.calc(p.aug || []).beam;
    const x0 = p.x, y0 = st.terrain[Math.floor(p.x)] - 20 * TS - (p.lift || 0), START = 30 * K, GP = 13 * K;
    let len = RAIL_LEN[lv]; if (dx > 1e-6) len = Math.min(len, (W - 1 - x0) / dx); else if (dx < -1e-6) len = Math.min(len, -x0 / dx); if (dy < -1e-6) len = Math.min(len, -y0 / dy);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt';
    ctx.strokeStyle = rgba(col, .06 + .02 * lv); ctx.lineWidth = WID * 2; ctx.beginPath(); ctx.moveTo(x0 + dx * START, y0 + dy * START); ctx.lineTo(x0 + dx * len, y0 + dy * len); ctx.stroke();   // 피격 범위(빔 굵기)
    ctx.strokeStyle = rgba(col, .35); ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(x0 - dy * WID + dx * len, y0 + dx * WID + dy * len); ctx.lineTo(x0 + dy * WID + dx * len, y0 - dx * WID + dy * len); ctx.stroke();   // 사거리 끝 표시
    for (let nl = START - GP + (performance.now() / 50) % GP; nl < len; nl += GP) {
      if (nl < START) continue;
      const al = Math.max(.18, 1 - nl / len * .75), qx = x0 + dx * nl, qy = y0 + dy * nl;
      ctx.fillStyle = rgba(col, .8 * al); ctx.beginPath(); ctx.arc(qx, qy, 5 * Z, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${al})`; ctx.beginPath(); ctx.arc(qx, qy, 1.8 * Z, 0, 7); ctx.fill();
    }
    ctx.restore(); return;
  }
  if (p.tank === 'echo') {   // 에코: 30° 부채꼴 · 사거리가 짧고 멀수록 옅어져요 · 음파라서 벽(지형)을 그대로 통과해요 (끊기지 않아요)
    const a = pv.a * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), nx = -dy, ny = dx, x0 = p.x, y0 = st.terrain[Math.floor(p.x)] - 20 * TS - (p.lift || 0), START = 30 * K, SEG = 24;
    const half = ECHO_HALF * FAUG.calc(p.aug || []).arc, R = ECHO_RANGE, ex = x0 + dx * R, ey = y0 + dy * R, pt = (k, r) => { const th = (-1 + 2 * k / SEG) * half, c = Math.cos(th) * r, s = Math.sin(th) * r; return [x0 + dx * c + nx * s, y0 + dy * c + ny * s]; };
    const outline = () => { ctx.beginPath(); ctx.moveTo(x0 + dx * START, y0 + dy * START); for (let k = 0; k <= SEG; k++) { const [x, y] = pt(k, R); ctx.lineTo(x, y); } ctx.closePath(); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createLinearGradient(x0, y0, ex, ey); gr.addColorStop(0, rgba(col, .26)); gr.addColorStop(1, rgba(col, .03));
    outline(); ctx.fillStyle = gr; ctx.fill();
    ctx.setLineDash([14 * Z, 12 * Z]); ctx.lineDashOffset = -performance.now() / 45; ctx.lineWidth = 2 * Z; ctx.strokeStyle = rgba(col, .55); outline(); ctx.stroke(); ctx.setLineDash([]);
    for (const fr of [.25, .5, .75]) {   // 거리 눈금 (피해가 줄어드는 정도)
      ctx.strokeStyle = rgba(col, .22); ctx.lineWidth = 1.5 * Z; ctx.beginPath();
      for (let k = 0; k <= SEG; k++) { const [x, y] = pt(k, R * fr); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.restore(); return;
  }
  if (p.tank === 'plasma') {   // 플라즈마: 15° 부채꼴. 멀어질수록 옅어져요 (피해도 그만큼 줄어요) · 파워 무관 · 지형(벽)에 가려지는 부분만 잘려요
    const a = pv.a * Math.PI / 180, dx = Math.cos(a), dy = -Math.sin(a), nx = -dy, ny = dx, x0 = p.x, y0 = st.terrain[Math.floor(p.x)] - 20 * TS - (p.lift || 0), START = 30 * K, SEG = 32;
    const pm = FAUG.calc(p.aug || []), half = PLASMA_HALF * pm.arc, prof = plasmaProf(x0, y0, pv.a, SEG, half, pm.thru), pt = (k, r) => { const th = (-1 + 2 * k / SEG) * half, c = Math.cos(th) * r, s = Math.sin(th) * r; return [x0 + dx * c + nx * s, y0 + dy * c + ny * s]; };
    const R = Math.max(START + 1, ...prof), ex = x0 + dx * R, ey = y0 + dy * R;
    const outline = () => { ctx.beginPath(); ctx.moveTo(x0 + dx * START, y0 + dy * START); for (let k = 0; k <= SEG; k++) { const [x, y] = pt(k, Math.max(START, prof[k])); ctx.lineTo(x, y); } ctx.closePath(); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createLinearGradient(x0, y0, ex, ey); gr.addColorStop(0, rgba(col, .26)); gr.addColorStop(1, rgba(col, .03));
    outline(); ctx.fillStyle = gr; ctx.fill();
    ctx.setLineDash([14 * Z, 12 * Z]); ctx.lineDashOffset = -performance.now() / 45; ctx.lineWidth = 2 * Z; ctx.strokeStyle = rgba(col, .55); outline(); ctx.stroke(); ctx.setLineDash([]);   // 부채꼴 가장자리 (벽에 막힌 곳은 거기서 끊겨요)
    for (const fr of [.25, .5, .75]) {   // 거리 눈금 (피해가 줄어드는 정도) · 벽 뒤에는 그려지지 않아요
      const RR = PLASMA_RANGE * fr; ctx.strokeStyle = rgba(col, .22); ctx.lineWidth = 1.5 * Z; ctx.beginPath(); let pen = false;
      for (let k = 0; k <= SEG; k++) { if (prof[k] < RR) { pen = false; continue; } const [x, y] = pt(k, RR); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
      ctx.stroke();
    }
    ctx.restore(); return;
  }
  if (p.tank === 'laser') {   // 레이저는 직선: 첫 번째 벽까지만 점선으로 보여줘요 (파워 무관)
    const a = pv.a * Math.PI / 180, T = st.terrain, LM = 900 * K / 2.5, GP = 13 * K; let dx = Math.cos(a), dy = -Math.sin(a);
    let x = p.x, y = T[Math.floor(p.x)] - 20 * TS - (p.lift || 0), len = 0, next = 30 * K - GP + (performance.now() / 50) % GP;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    while (len < LM) {
      const x0 = x, y0 = y, l0 = len;
      { let nx = x + dx * 4, ny = y + dy * 4; const rb = FMAP.ringBounce(st.rings, x, y, nx, ny, dx, dy); if (rb) { const L = Math.hypot(rb.vx, rb.vy) || 1; dx = rb.vx / L; dy = rb.vy / L; nx = rb.x; ny = rb.y; } x = nx; y = ny; len += 4; }
      if (x < 0 || x >= W || y < 0 || y >= T[Math.floor(x)]) break;   // 지형·맵 경계 모두 '벽'
      while (len >= next) {   // 점은 걸음 끝이 아니라 정확한 거리 위치에 찍어야 흐를 때 덜덜거리지 않아요
        const f = (next - l0) / 4, qx = x0 + (x - x0) * f, qy = y0 + (y - y0) * f, nl = next; next += GP; if (nl < 30 * K) continue;
        const al = Math.max(.15, 1 - nl / LM);
        ctx.fillStyle = rgba(col, .8 * al); ctx.beginPath(); ctx.arc(qx, qy, 5 * Z, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${al})`; ctx.beginPath(); ctx.arc(qx, qy, 1.8 * Z, 0, 7); ctx.fill();
      }
    }
    ctx.restore(); return;
  }
  const a = pv.a * Math.PI / 180, v = pv.p * 8 * K * (p.tank === 'heavy' || p.tank === 'gravity' ? Math.sqrt(.7) : p.tank === 'explosive' ? 1.35 : 1) * (st.phase === 'order' ? 1 : modsOf(p).vmul), dt = 1 / 120;
  const pm = FAUG.calc(p.aug || []), sn = p.tank === 'sniper', gs = sn ? .3 * pm.grav : 1;   // 스나이퍼탄: 중력 30%, 조준경 증강이면 점선이 더 길어져요   // (아래 루프: 링에 닿으면 점선도 같이 튕겨요)
  let x = p.x, y = st.terrain[Math.floor(p.x)] - 14 * TS - (p.lift || 0), vx = v * Math.cos(a), vy = -v * Math.sin(a), len = 0;
  const LMAX = (60 + pv.p * 1.1) * K * (sn ? pm.scope : 1), START = 30 * K, GAP = 13 * K;
  let next = START - GAP + (performance.now() / 50) % GAP;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let t = 0; t < 1200 && len < LMAX; t++) {
    vx += st.wind * 3 * K * dt * (p.tank === 'carpet' ? 1.6 : p.tank === 'element' && elemOf(me) === 3 ? 0 /* 돌풍탄은 바람을 안 받아요 */ : 1) * (st.phase === 'order' ? 1 : modsOf(p).windx); vy += 500 * K * dt * gs;
    let nx = x + vx * dt, ny = y + vy * dt; const rb = FMAP.ringBounce(st.rings, x, y, nx, ny, vx, vy);
    if (rb) { nx = rb.x; ny = rb.y; vx = rb.vx; vy = rb.vy; }
    const l0 = len, sl = Math.hypot(nx - x, ny - y);
    len += sl;
    while (len >= next) {   // 점을 정확한 거리 위치에 찍어서 흐를 때 걸음 단위로 덜덜거리지 않게 해요
      const f = sl ? (next - l0) / sl : 0, qx = x + (nx - x) * f, qy = y + (ny - y) * f, nl = next; next += GAP;
      if (nl < START) continue;
      const al = Math.max(.12, 1 - (nl - START) / (LMAX - START) * .88);
      ctx.globalAlpha = al; ctx.drawImage(dotSprite(col), qx - 7 * Z, qy - 7 * Z, 14 * Z, 14 * Z);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(qx, qy, (1.6 + al * 1.4) * Z, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    x = nx; y = ny;
  }
  ctx.restore();
}

// ----- 포탄: 쏜 사람 색의 꼬리 + 하얀 심지 -----
// 레이저: 쏘는 순간 길게 뻗는 곧은 광선. 머리가 끝에 닿으면 전체가 한꺼번에 가늘어지며 사라져요.
// 굵기가 일정한 빔(바깥 후광 → 색 광채 → 밝은 몸통 → 하얀 심지) + 머리/발사구/반사 지점의 섬광
const LZ_STOPS = [null, [255, 236, 170], [255, 200, 150], [255, 150, 140], [255, 140, 220]];   // 레이저 빔 색 단계 (0 = 내 색 · 은은한 파스텔 톤)
const LZ_RAMP = 220;   // 튕긴 뒤 다음 색으로 다 물들 때까지의 거리(px)
const hexRgb = h => { h = (h || '#ffffff').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const v = parseInt(h, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
function lzMix(base, L) {   // 세기 단계(소수) → 색 (단계 사이를 부드럽게 섞어요)
  const st = [base, ...LZ_STOPS.slice(1)], k = Math.max(0, Math.min(st.length - 1, Math.floor(L))), t = Math.max(0, Math.min(1, L - k)), a = st[k], b = st[Math.min(st.length - 1, k + 1)];
  return [0, 1, 2].map(c => Math.round(a[c] + (b[c] - a[c]) * t));
}
function drawLaser(an) {
  const P = an.path, n = P.length, hi = Math.min(an.i, n - 1), hf = hi | 0, TAIL = 36, col = shellCol(an), now = performance.now();
  const f = an.i < n ? 1 : Math.max(0, 1 - (an.i - (n - 1)) / TAIL);   // 끝난 뒤 사라지는 정도
  const w = (.3 + .7 * f) * (1 + .06 * Math.sin(now / 35));            // 살짝 일렁이는 굵기
  const flare = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.3, rgba(col, .75 * a)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hp = ptAt(P, hi);
  // 튕길 때마다 세지는 빔: 튕긴 뒤 LZ_RAMP px 동안 빔을 따라 색·굵기가 서서히 다음 단계로 물들어요 (내 색 → 연노랑 → 살구 → 산호 → 연자홍)
  const bn = (an.lbn || []).filter(k => k > 0 && k < n);
  if (!P.lv || P.lvN !== bn.length) {   // 점마다 '세기 단계'(소수)를 한 번만 계산해 둬요
    P.lv = new Array(n).fill(0); P.lvN = bn.length;
    let b = 0, d = 0;
    for (let k = 1; k < n; k++) {
      d += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
      if (bn.includes(k - 1)) { b++; d = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); }
      const u = Math.min(1, d / LZ_RAMP), e = u * u * (3 - 2 * u);   // 부드럽게 (smoothstep)
      P.lv[k] = b ? b - 1 + e : 0;
      if (bn.includes(k)) P.lv[k] = b;   // 튕긴 지점은 그 단계 끝
    }
  }
  const base = hexRgb(col), lvAt = x => { const k = Math.min(n - 1, Math.floor(x)), t = x - k; return k + 1 < n ? P.lv[k] + (P.lv[k + 1] - P.lv[k]) * t : P.lv[k]; };
  const cAt = (L, a) => { const c = lzMix(base, L); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  // 날아가는 모습: 경로 전체가 줄로 남는 대신, 빛나는 '광탄'이 꼬리를 끌며 날아가요 (꼬리는 머리 쪽이 굵고 밝고 뒤로 갈수록 가늘게 사라져요)
  //   지나간 길은 아주 옅은 잔상만 남고, 머리가 끝에 닿으면 꼬리가 끝점으로 빨려 들어가며 사라져요
  if (!P.cd) { P.cd = [0]; for (let k = 1; k < n; k++) P.cd[k] = P.cd[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); }
  const headD = P.cd[hf] + (hi > hf && hf + 1 < n ? Math.hypot(hp[0] - P[hf][0], hp[1] - P[hf][1]) : 0);
  const lvNow = bn.filter(k => k <= hi).length, TR = (260 + 70 * lvNow) * (an.beam || 1), tailD = headD - TR * f;   // 꼬리 길이: 튕길수록 길어져요
  // 지나간 길: 옅은 잔상 한 줄 (꼬리 뒤쪽만)
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.lineWidth = 5 * (an.beam || 1);
  for (let k0 = 1; k0 <= Math.min(hf, n - 1); k0 += 24) {   // 24 조각씩 한 줄로 이어 그려요 (구슬처럼 끊겨 보이지 않게)
    if (P.cd[k0 - 1] >= tailD) break;
    const k1 = Math.min(hf, n - 1, k0 + 24), dm = (P.cd[k0 - 1] + P.cd[k1]) / 2, ga = .07 * f * Math.max(0, 1 - (headD - dm) / 2600); if (ga < .005) continue;
    ctx.strokeStyle = cAt(P.lv[k0 - 1], ga); ctx.beginPath(); ctx.moveTo(P[k0 - 1][0], P[k0 - 1][1]);
    for (let k = k0; k <= k1 && P.cd[k - 1] < tailD; k++) ctx.lineTo(P[k][0], P[k][1]);
    ctx.stroke();
  }
  // 꼬리: 머리 쪽은 굵고 밝고 뒤로 갈수록 가늘어지는 매끈한 띠 (층마다 하나씩 · 이음매 없이)
  const tr = [];   // [x, y, u(0 꼬리끝 → 1 머리), 단계]
  if (TR * f > 1) {
    const at = d => { let lo = 1, h2 = Math.max(1, hf); while (lo < h2) { const m = (lo + h2) >> 1; if (P.cd[m] < d) lo = m + 1; else h2 = m; } const a = P[lo - 1], b = P[lo], sd = P.cd[lo] - P.cd[lo - 1] || 1, t = Math.max(0, Math.min(1, (d - P.cd[lo - 1]) / sd)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const d0 = Math.max(0, tailD);
    if (hf >= 1) tr.push([...at(d0), (d0 - tailD) / (TR * f), lvAt(Math.max(0, d0 > 0 ? hf : 0))]);
    for (let k = 1; k <= hf; k++) if (P.cd[k] > d0 + 2) tr.push([P[k][0], P[k][1], (P.cd[k] - tailD) / (TR * f), P.lv[k]]);
    tr.push([hp[0], hp[1], 1, lvAt(hi)]);
  }
  if (tr.length >= 2) {
    const sm = tr.map((q, k) => {   // 법선 (앞뒤 점으로 매끈하게)
      const a = tr[Math.max(0, k - 1)], b = tr[Math.min(tr.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    });
    const tl = tr[0], hd = tr[tr.length - 1], Lh = hd[3], Lt = tl[3];
    [[48, .2], [24, .5], [11, .8], [4.5, 1]].forEach(([lw, al], j) => {
      const hw = q => lw / 2 * w * (an.beam || 1) * (1 + .22 * q[3]) * (.08 + .92 * Math.pow(Math.max(0, q[2]), .8));
      ctx.beginPath();
      tr.forEach((q, k) => { const r = hw(q); k ? ctx.lineTo(q[0] + sm[k][0] * r, q[1] + sm[k][1] * r) : ctx.moveTo(q[0] + sm[k][0] * r, q[1] + sm[k][1] * r); });
      for (let k = tr.length - 1; k >= 0; k--) { const q = tr[k], r = hw(q); ctx.lineTo(q[0] - sm[k][0] * r, q[1] - sm[k][1] * r); }
      ctx.closePath();
      const g = ctx.createLinearGradient(tl[0], tl[1], hd[0], hd[1]), A = al * f * (j === 2 ? .85 : 1);
      if (j < 3) { g.addColorStop(0, cAt(Lt, 0)); g.addColorStop(.55, cAt((Lt + Lh) / 2, A * .45)); g.addColorStop(1, cAt(Lh, A)); }
      else { g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, `rgba(255,255,255,${A * .5})`); g.addColorStop(1, `rgba(255,255,255,${A})`); }
      ctx.fillStyle = g; ctx.fill();
    });
  }
  { // 꼬리를 따라 흩날리는 빛 알갱이
    const ptD = d => { let lo = 0, h2 = Math.min(hf + 1, n - 1); while (lo < h2) { const m = (lo + h2) >> 1; if (P.cd[m] < d) lo = m + 1; else h2 = m; } const k = Math.max(1, lo), a = P[k - 1], b = P[k], sd = P.cd[k] - P.cd[k - 1] || 1, t = Math.max(0, Math.min(1, (d - P.cd[k - 1]) / sd)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / sd, (b[1] - a[1]) / sd, P.lv[k]]; };
    for (let q = 0; q < 14; q++) {
      const seed = q * 97.13, ph = ((now / 420 + q / 14) % 1), d = headD - ph * TR * f * 1.1; if (d < 0 || d < tailD - 20) continue;
      const [x, y, ux, uy, L] = ptD(d), off = Math.sin(seed + now / 160) * (6 + ph * 22) * (an.beam || 1), a = (1 - ph) * .9 * f;
      ctx.fillStyle = cAt(L || 0, a); ctx.beginPath(); ctx.arc(x - uy * off, y + ux * off, 1.6 + 2.2 * (1 - ph), 0, 7); ctx.fill();
    }
  }
  ctx.lineCap = 'round';
  // 튕긴 순간: 커지는 충격파 고리 + 지금 피해 숫자가 떠요 (레이저 모드는 어차피 한 방이라 숫자는 생략)
  P.bseen = P.bseen || {};
  bn.forEach((k, j) => {
    if (k > hi) return;
    if (!P.bseen[k]) {
      P.bseen[k] = now; FX.shake = Math.max(FX.shake, 2 + j * 1.5);
      if (an.lzr && st.mode !== 'laser') FX.floats.push({ x: P[k][0], y: P[k][1] - 30, t: 0, txt: `⚡${an.lzr[0] + an.lzr[1] * (j + 1)}`, big: j >= 2 });
    }
    const e = (now - P.bseen[k]) / 620;
    if (e < 1) { ctx.strokeStyle = cAt(j + 1, .6 * (1 - e)); ctx.lineWidth = (4 + j * 1.5) * (1 - e) + 1; ctx.beginPath(); ctx.arc(P[k][0], P[k][1], 12 + e * (60 + j * 22), 0, 7); ctx.stroke(); }
    const fe = Math.max(.12, 1 - (now - P.bseen[k]) / 900);   // 튕긴 자리의 섬광도 잠깐 빛나고 은은하게 줄어요
    flare(P[k][0], P[k][1], (36 + j * 14) * (.5 + .5 * f) * (.6 + .4 * fe), .9 * f * fe);
  });
  if (!P.bends) {   // 꺾이는 지점은 한 번만 계산해 둬요
    P.bends = [];
    for (let k = 1; k < n - 1; k++) {
      const a = P[k - 1], b = P[k], c = P[k + 1], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      const dt = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
      if (Math.abs(Math.atan2(cr, dt)) > .15) P.bends.push(k);
    }
  }
  for (const k of P.bends) { if (k >= hi) break; if (!bn.includes(k) && P.cd && P.cd[k] > tailD) flare(P[k][0], P[k][1], 44 * (.5 + .5 * f), .9 * f); }   // 링 반사 등 (튕김 지점은 위에서 더 크게)
  if (an.i < 14) flare(P[0][0], P[0][1], 70 * (1 - an.i / 14) + 20, 1 - an.i / 18);   // 발사구 섬광
  if (an.i < n) {   // 머리: 진행 방향으로 늘어진 광탄 + 섬광 + 작은 십자 반짝임 (튕긴 만큼 커져요)
    const lv = lvNow, pt = hp, bk = ptAt(P, Math.max(0, hi - 4)), dx = pt[0] - bk[0], dy = pt[1] - bk[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    const bl = (30 + 8 * lv) * (an.beam || 1), bw = (1 + .2 * lv) * (an.beam || 1), hc = cAt(lv, 1);
    flare(pt[0], pt[1], 46 * (1 + .25 * lv), 1);
    ctx.lineCap = 'round';
    ctx.strokeStyle = cAt(lv, .55); ctx.lineWidth = 18 * bw; ctx.beginPath(); ctx.moveTo(pt[0] - ux * bl, pt[1] - uy * bl); ctx.lineTo(pt[0] + ux * 4, pt[1] + uy * 4); ctx.stroke();
    ctx.strokeStyle = hc; ctx.lineWidth = 10 * bw; ctx.beginPath(); ctx.moveTo(pt[0] - ux * bl * .8, pt[1] - uy * bl * .8); ctx.lineTo(pt[0] + ux * 3, pt[1] + uy * 3); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5 * bw; ctx.beginPath(); ctx.moveTo(pt[0] - ux * bl * .6, pt[1] - uy * bl * .6); ctx.lineTo(pt[0] + ux * 2, pt[1] + uy * 2); ctx.stroke();
    const len = (24 + 6 * Math.sin(now / 30)) * (1 + .2 * lv), ra = now / 260;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let k = 0; k < 2; k++) { const a = ra + k * Math.PI / 2, cx = Math.cos(a) * len, cy = Math.sin(a) * len; ctx.moveTo(pt[0] - cx, pt[1] - cy); ctx.lineTo(pt[0] + cx, pt[1] + cy); } ctx.stroke();
  }
  ctx.restore();
}

// 레일건: 쏘는 순간 직선으로 번쩍 뻗는 빔. 충전 단계가 클수록 굵고 길고 번개가 더 요동쳐요. 머리가 끝에 닿으면 전체가 한꺼번에 가늘어지며 사라져요.
function drawRail(an) {
  const P = an.path, n = P.length, lv = an.lv || 0, hi = Math.min(an.i, n - 1), hf = hi | 0, TAIL = 44 + lv * 8, col = shellCol(an), now = performance.now();
  const f = an.i < n ? 1 : Math.max(0, 1 - (an.i - (n - 1)) / TAIL), wid = RAIL_WF[lv] * 20 * TS * (an.wmul || 1), w = (.3 + .7 * f) * (1 + .05 * Math.sin(now / 30));
  const flare = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.3, rgba(col, .75 * a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hp = ptAt(P, hi);
  const trace = () => { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let k = 1; k <= hf; k++) ctx.lineTo(P[k][0], P[k][1]); if (hi > hf) ctx.lineTo(hp[0], hp[1]); };
  [[2.0, .14, col], [1.1, .4, col], [.5, .85, '#cfe0ff'], [.2, 1, '#ffffff']].forEach(([m, al, c]) => { trace(); ctx.strokeStyle = rgba(c, al * f); ctx.lineWidth = Math.max(2.5, wid * m * w); ctx.stroke(); });
  if (lv >= 1 && hi > 0) {   // 빔을 따라 튀는 번개
    const a = P[0], b = P[n - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, amp = wid * .55 * f;
    for (let r = 0; r < lv; r++) {
      ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
      for (let k = 1; k <= hf; k++) { const o = (Math.random() - .5) * 2 * amp; ctx.lineTo(P[k][0] + nx * o, P[k][1] + ny * o); }
      ctx.strokeStyle = `rgba(210,228,255,${.75 * f})`; ctx.lineWidth = 2.2; ctx.stroke();
    }
  }
  if (an.i < 16 + lv * 4) flare(P[0][0], P[0][1], (60 + wid * 1.4) * (1 - an.i / (22 + lv * 4)) + 20, 1 - an.i / (22 + lv * 4));   // 포구 섬광
  if (lv >= 2 && an.i < 24) { ctx.strokeStyle = rgba(col, .6 * (1 - an.i / 24)); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(P[0][0], P[0][1], 30 + an.i * 9, 0, 7); ctx.stroke(); }   // 충격 링
  if (an.i < n) { flare(hp[0], hp[1], 30 + wid * 1.6, 1); }   // 머리
  ctx.restore();
}

function drawEcho(an) {   // 에코: 포구에서 30° 부채꼴로 음파 고리가 퍼져 나가요. 지형(벽)을 그대로 통과하고, 멀수록 옅어져요(피해 감소) · 머리가 끝까지 가면 서서히 사라져요
  const P = an.path, n = P.length, hi = Math.min(an.i, n - 1), TAIL = 45, now = performance.now(), col = shellCol(an), ec = an.echo, half = ec.half || ECHO_HALF, MIN = ec.min != null ? ec.min : .2, RNG = ec.range || ECHO_RANGE;
  const f = an.i < n ? 1 : Math.max(0, 1 - (an.i - (n - 1)) / TAIL), a0 = P[0], b = P[n - 1], full = Math.hypot(b[0] - a0[0], b[1] - a0[1]) || 1, dx = (b[0] - a0[0]) / full, dy = (b[1] - a0[1]) / full, ang = Math.atan2(dy, dx);
  const L = full * Math.min(1, hi / (n - 1)), grow = Math.min(1, an.i / 8), SEG = 28;
  if (L < 4) return;
  const pt = (th, r) => [a0[0] + Math.cos(ang + th) * r, a0[1] + Math.sin(ang + th) * r];
  const alOf = r => f * grow * (1 - (1 - MIN) * Math.min(1, r / RNG));   // 거리에 따른 옅어짐 (피해 감소와 같은 비율)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const gr = ctx.createLinearGradient(a0[0], a0[1], a0[0] + dx * L, a0[1] + dy * L); gr.addColorStop(0, rgba(col, .3 * f * grow)); gr.addColorStop(1, rgba(col, .3 * f * grow * MIN));
  ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); for (let s = 0; s <= SEG; s++) { const [x, y] = pt((-1 + 2 * s / SEG) * half, L); ctx.lineTo(x, y); } ctx.closePath(); ctx.fillStyle = gr; ctx.fill();   // 바닥 부채꼴 (벽 위에도 그대로 겹쳐 그려져요)
  ctx.strokeStyle = rgba(col, .5 * f * grow); ctx.lineWidth = 1.6; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now / 40;
  ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(...pt(-half, L)); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(...pt(half, L)); ctx.stroke(); ctx.setLineDash([]);   // 부채꼴 양쪽 가장자리
  const WL = 130, ph = (now / 520) % 1;   // 음파 고리 간격 / 바깥으로 흘러가는 위상
  for (let j = 0; j * WL < L + WL; j++) {
    const r = (j + ph) * WL; if (r < 14 || r > L) continue;
    const al = alOf(r), w = 5.5 * (1 - Math.min(1, r / RNG) * .55);
    ctx.strokeStyle = rgba(col, al * .45); ctx.lineWidth = w * 2.2; ctx.beginPath(); ctx.arc(a0[0], a0[1], r, ang - half, ang + half); ctx.stroke();   // 번지는 빛
    ctx.strokeStyle = `rgba(255,255,255,${al * .9})`; ctx.lineWidth = w * .55; ctx.beginPath(); ctx.arc(a0[0], a0[1], r, ang - half, ang + half); ctx.stroke();   // 또렷한 고리
  }
  if (an.i < n) {   // 머리: 부채꼴 끝을 가로지르는 밝은 파면
    ctx.strokeStyle = `rgba(255,255,255,${.85 * alOf(L)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(a0[0], a0[1], L, ang - half, ang + half); ctx.stroke();
    ctx.strokeStyle = rgba(col, .6 * alOf(L)); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(a0[0], a0[1], L, ang - half, ang + half); ctx.stroke();
  }
  if (an.i < 22) { const u = an.i / 22, g = ctx.createRadialGradient(a0[0], a0[1], 0, a0[0], a0[1], 80 * (1 - u * .4)); g.addColorStop(0, `rgba(255,255,255,${.9 * (1 - u)})`); g.addColorStop(.35, rgba(col, .6 * (1 - u))); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a0[0], a0[1], 80, 0, 7); ctx.fill(); }   // 포구 섬광
  ctx.restore();
}

function drawPlasma(an) {   // 플라즈마: 포구에서 15° 부채꼴로 뿜어져 나가요. 지형(벽)에 막힌 광선만 거기서 멈추고 나머지는 끝까지 나아가요 · 머리가 끝까지 가면 서서히 사라져요 · 멀수록 옅어요(피해 감소)
  const P = an.path, n = P.length, hi = Math.min(an.i, n - 1), TAIL = 55, now = performance.now(), col = shellCol(an), pl = an.plasma, half = pl.half || PLASMA_HALF, tn = Math.tan(half), prof = pl.prof && pl.prof.length > 1 ? pl.prof : null, MIN = pl.min != null ? pl.min : .08;
  const f = an.i < n ? 1 : Math.max(0, 1 - (an.i - (n - 1)) / TAIL), a0 = P[0], b = P[n - 1], full = Math.hypot(b[0] - a0[0], b[1] - a0[1]) || 1, dx = (b[0] - a0[0]) / full, dy = (b[1] - a0[1]) / full, nx = -dy, ny = dx;
  const L = full * Math.min(1, hi / (n - 1)), grow = Math.min(1, an.i / 10), SEG = 40;
  if (L < 4) return;
  const at = (t, o) => [a0[0] + dx * t + nx * o, a0[1] + dy * t + ny * o];
  const pt = (th, r) => { const c = Math.cos(th) * r, s = Math.sin(th) * r; return [a0[0] + dx * c + nx * s, a0[1] + dy * c + ny * s]; };   // 포구에서 방향각 th · 거리 r 인 점
  const rad = th => { if (!prof) return L; const u = (th / half + 1) / 2 * (prof.length - 1), k = Math.max(0, Math.min(prof.length - 2, Math.floor(u))), w = Math.max(0, Math.min(1, u - k)); return Math.min(L, prof[k] * (1 - w) + prof[k + 1] * w); };   // 그 방향의 광선이 지금 닿아 있는 거리 (벽에 막히면 거기까지)
  const shape = m => { ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); for (let s = 0; s <= SEG; s++) { const th = (-1 + 2 * s / SEG) * half * m, r = rad(th) * (s > 0 && s < SEG ? 1 - .04 * (.5 + .5 * Math.sin(s * 1.9 - now / 80)) : 1), [x, y] = pt(th, r); ctx.lineTo(x, y); } ctx.closePath(); };   // 가장자리가 일렁여요
  const fall = (a) => { const g = ctx.createLinearGradient(a0[0], a0[1], a0[0] + dx * full, a0[1] + dy * full); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, a * MIN)); return g; };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  shape(1); ctx.fillStyle = fall(.5 * f * grow); ctx.fill();                                           // 바깥 부채꼴
  shape(.62); ctx.fillStyle = fall(.55 * f * grow); ctx.fill();                                        // 안쪽 더 밝은 부채꼴
  { const g = ctx.createLinearGradient(a0[0], a0[1], a0[0] + dx * full, a0[1] + dy * full); g.addColorStop(0, `rgba(255,255,255,${.95 * f})`); g.addColorStop(1, `rgba(255,255,255,${.12 * f})`); shape(.24); ctx.fillStyle = g; ctx.fill(); }   // 흰 중심 줄기
  shape(1); ctx.strokeStyle = rgba(col, .65 * f); ctx.lineWidth = 2.2; ctx.stroke();                   // 가장자리 빛
  if (prof) for (let s = 1; s < SEG; s += 3) {   // 벽에 부딪힌 광선 끝: 플라즈마가 땅에 튀어요
    const th = (-1 + 2 * s / SEG) * half, r = rad(th); if (r >= L - 6) continue;
    const [x, y] = pt(th, r), gr = 7 + 4 * Math.sin(now / 90 + s), g = ctx.createRadialGradient(x, y, 0, x, y, gr); g.addColorStop(0, `rgba(255,255,255,${.7 * f})`); g.addColorStop(.5, rgba(col, .45 * f)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, gr, 0, 7); ctx.fill();
  }
  for (let k = 0; k < 46; k++) {   // 바깥으로 흘러가는 플라즈마 알갱이 (벽 그림자 안으로는 들어가지 않아요)
    const u = (now / (900 + (k % 5) * 120) + k * .618) % 1, t = u * L, lat = (((k * 37) % 100) / 100 * 2 - 1) * t * tn * .92 + Math.sin(now / 160 + k) * 3, th = Math.atan2(lat, t);
    if (Math.hypot(t, lat) > rad(th) - 4) continue;
    const [x, y] = at(t, lat), r = (5 + (k % 4) * 3) * (.4 + u) * (1 - u * .35), al = (1 - u * .8) * .85 * f * (1 - (1 - MIN) * (t / full) * .8);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(.4, rgba(col, al * .7)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = `rgba(235,225,255,${.7 * f})`; ctx.lineWidth = 1.6;   // 부채꼴 안에서 튀는 방전
  for (let r = 0; r < 4; r++) {
    const th0 = ((((r * 53 + (now / 140 | 0) * 29) % 100) / 100) * 2 - 1) * half * .8, reach = Math.min(L * (.45 + .55 * (((now / 90 + r * 37) % 100) / 100)), rad(th0)); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]);
    for (let s = 1; s <= 7; s++) { const [x, y] = pt(th0, reach * s / 7), j = (Math.random() - .5) * 14 * (s < 7 ? 1 : 0); ctx.lineTo(x + nx * j, y + ny * j); }
    ctx.stroke();
  }
  if (an.i < n) {   // 머리: 부채꼴 끝을 가로지르는 밝은 파면 (벽에 막힌 광선은 빠져요)
    ctx.strokeStyle = `rgba(255,255,255,.85)`; ctx.lineWidth = 3; ctx.beginPath(); let pen = false;
    for (let s = 0; s <= SEG; s++) { const th = (-1 + 2 * s / SEG) * half; if (rad(th) < L - 2) { pen = false; continue; } const [x, y] = pt(th, L); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
    ctx.stroke();
    if (rad(0) >= L - 2) { const [cx, cy] = at(L, 0), w = Math.max(24, L * tn), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w); g.addColorStop(0, `rgba(255,255,255,.55)`); g.addColorStop(.4, rgba(col, .3)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, w, 0, 7); ctx.fill(); }
  }
  if (an.i < 22) { const u = an.i / 22, g = ctx.createRadialGradient(a0[0], a0[1], 0, a0[0], a0[1], 90 * (1 - u * .4)); g.addColorStop(0, `rgba(255,255,255,${.95 * (1 - u)})`); g.addColorStop(.35, rgba(col, .7 * (1 - u))); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a0[0], a0[1], 90, 0, 7); ctx.fill(); }   // 포구 섬광
  ctx.restore();
}

// 중력탄 블랙홀: 필드가 퍼지며 검은 구가 자라고, 빛줄기가 소용돌이치며 빨려 들어간 뒤 붕괴 폭발. (프레임 수는 서버 GRAV_FRAMES 와 같아요)
const GV = { form: 22, pullA: 18, boom: 108 };
function gravPull() {   // 끌려가는 탱크: 살짝 떠올라 가속하며 중심으로 미끄러져요
  const A = anim; if (!A || !A.grav || A.gt == null || !st) return;
  const u = clamp((A.gt - GV.pullA) / (GV.boom - GV.pullA), 0, 1), e = u * u * (3 - 2 * u) * .35 + u * u * u * .65;
  A.grav.moves.forEach(mv => {
    const x = mv.x0 + (mv.x1 - mv.x0) * e;
    vis[mv.i] = { x, y: st.terrain[clamp(Math.round(x), 0, W - 1)] - Math.sin(u * Math.PI) * 38 };
  });
}
function drawGrav(A) {
  const g = A.grav, t = A.gt, cx = g.cx, cy = g.cy, R = g.r, now = performance.now();
  const form = clamp(t / GV.form, 0, 1), fe = 1 - (1 - form) * (1 - form), dead = clamp((t - GV.boom) / 10, 0, 1), live = form * (1 - dead), PUR = '#b84dff';
  if (!A.gp) A.gp = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.283, o: Math.random(), s: .7 + Math.random() * .9, z: .7 + Math.random() * 1.5 }));
  ctx.save(); ctx.translate(cx, cy);
  if (live > 0) {
    const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, R * fe); fg.addColorStop(0, `rgba(70,10,110,${.32 * live})`); fg.addColorStop(.7, `rgba(50,8,90,${.14 * live})`); fg.addColorStop(1, 'rgba(40,6,70,0)');   // 중력장
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, R * fe, 0, 7); ctx.fill();
    ctx.setLineDash([18, 14]); ctx.lineDashOffset = -now / 35; ctx.strokeStyle = rgba(PUR, .5 * live); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * fe, 0, 7); ctx.stroke(); ctx.setLineDash([]);   // 범위 표시
  }
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const pin = clamp((t - 6) / 16, 0, 1) * (1 - dead);
  if (pin > 0) A.gp.forEach(q => {   // 빨려 들어가는 빛줄기 (가까울수록 빠르고 밝아요)
    const u = (q.o + t * q.s / 70) % 1, u0 = Math.max(0, u - .035), pos = uu => { const r = R * Math.pow(1 - uu, 1.7), ang = q.a + (1 - r / R) * 4.2 + t * .015; return [Math.cos(ang) * r, Math.sin(ang) * r * .62]; };
    const a = pos(u0), b = pos(u);
    ctx.strokeStyle = `rgba(226,176,255,${pin * (.2 + .7 * u)})`; ctx.lineWidth = q.z * (1 + u * 1.4); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  });
  const rc = 30 * live * (1 + .05 * Math.sin(now / 90));
  if (live > 0) {
    const hg = ctx.createRadialGradient(0, 0, rc * .8, 0, 0, rc * 3.6); hg.addColorStop(0, `rgba(170,70,255,${.75 * live})`); hg.addColorStop(1, 'rgba(120,30,200,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, rc * 3.6, 0, 7); ctx.fill();
    for (let k = 0; k < 3; k++) {   // 강착 원반: 기울어진 링 위로 밝은 호가 돌아요
      const rx = rc * (1.9 + k * .85), ry = rx * .3;
      ctx.save(); ctx.rotate(-.18); ctx.strokeStyle = rgba(PUR, (.55 - k * .14) * live); ctx.lineWidth = 3 - k * .6; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.stroke();
      ctx.setLineDash([rx * 1.1, rx * 4.4]); ctx.lineDashOffset = -now / (14 + k * 6) * (k % 2 ? -1 : 1); ctx.strokeStyle = `rgba(255,236,255,${.9 * live})`; ctx.lineWidth = 3.4 - k * .7; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#020006'; ctx.beginPath(); ctx.arc(0, 0, rc, 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(240,200,255,${.9 * live})`; ctx.lineWidth = 2.4; ctx.stroke();   // 사건의 지평선
    ctx.globalCompositeOperation = 'lighter';
  }
  if (t >= GV.boom) {   // 붕괴: 충격 링이 퍼져요
    const u = clamp((t - GV.boom) / 26, 0, 1);
    if (u < 1) { ctx.strokeStyle = `rgba(255,230,255,${(1 - u) * .85})`; ctx.lineWidth = 12 * (1 - u) + 1; ctx.beginPath(); ctx.arc(0, 0, 40 + u * R * .65, 0, 7); ctx.stroke(); }
  }
  ctx.restore();
}

const DRILL_FR = 50, DRILL_TICKS = [0, 16, 33];   // 드릴 갈기 길이(프레임) / 착탄 피해 → 드르륵 두 번 시점 (세 번째 드르륵은 끝날 때 결과와 함께)
function pierceFx(A, s, an) {   // 관통탄: 땅속을 드릴로 파고 지나가며 흙을 튀기고, 탱크에 닿으면 그 자리에서 2씩 3번 갈아요
  const L = s.path.length, idx = Math.min(A.i, L - 1), pt = ptAt(s.path, idx), q = ptAt(s.path, idx - 1.5);
  const ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]), under = underGround(pt[0], pt[1]);
  an.under = under;
  if (A.i < L) {
    if (under !== !!s.wasUnder && A.i > 2) { const sp = s.prevPt ? surfaceCross(s.prevPt, pt) : pt; drillBits(sp[0], sp[1] - 2, under ? ang : ang + Math.PI, 18, false); SFX.drill(sp[0]); FX.shake = Math.max(FX.shake, 3); }   // 땅 표면에서 흙이 튀어요   // 땅에 박힐 때 / 뚫고 나올 때 흙이 확 튀어요
    s.wasUnder = under; s.prevPt = pt;
    if (under) { drillBits(pt[0], pt[1], ang, 2, false); if (Math.random() < .25) drillBits(pt[0], pt[1], ang, 1, true); FX.shake = Math.max(FX.shake, 1.2); }
    return;
  }
  if (s.hit == null) return;
  an.grind = true;
  const f = (A.i - L) / FMAP.SHOT_SPEED;   // 갈기 시작 후 지난 프레임
  drillBits(pt[0], pt[1], ang, 3, true);
  s.ticks = s.ticks || 0;
  while (s.ticks < DRILL_TICKS.length && f >= DRILL_TICKS[s.ticks]) {   // 드르륵! 체력을 화면에서 먼저 2씩 깎아 보여줘요 (마지막 한 번은 결과가 올 때)
    s.ticks++;
    const p = st.players[s.hit], fin = A.pending && A.pending.players[s.hit] ? A.pending.players[s.hit].hp : 0;
    if (!p) continue;
    const amt = s.ticks === 1 ? s.hd : 2, nh = Math.max(fin, 1, p.hp - amt), d = p.hp - nh;   // 첫 번째는 착탄 피해(14), 그다음부터 드릴 2씩
    if (d > 0) { p.hp = nh; FX.floats.push({ x: p.x + (s.ticks === 1 ? 0 : (s.ticks - 2.5) * 16), y: p.y - 120, t: 0, txt: '-' + d, big: s.ticks === 1 }); }
    drillBits(pt[0], pt[1], ang, 14, true); SFX.grind(pt[0], 1); FX.shake = Math.max(FX.shake, 5); FX.flash = Math.max(FX.flash, .06);
  }
  FX.shake = Math.max(FX.shake, 2.2);
}

function shellCol(an) {   // 포탄 색: 팀전은 팀 색 · 나머지 모드는 쏜 탄 종류(=탱크)의 고유 색 (탱크 차체 색과 같아요)
  if (st && TM(st)) return pc(an.by) || '#ffffff';
  const k = an.kind === 'phoenix' && st && st.players[an.by] && st.players[an.by].rv ? 'phoenix' : an.kind;
  return TANKC[k] || TANKC[st && st.players[an.by] && st.players[an.by].tank] || pc(an.by) || '#ffffff';
}
function drawShell(an) {   // an: { path, i, by, kind, small, big }
  if (ELK[an.kind] != null) { drawElemShell(an); return; }   // 엘리먼트 원소탄
  if (an.kind === 'laser') { drawLaser(an); return; }
  if (an.kind === 'rail') { drawRail(an); return; }
  if (an.kind === 'echo' && an.echo) { drawEcho(an); return; }
  if (an.kind === 'plasma' && an.plasma) { drawPlasma(an); return; }   // 불발(물 범위)일 땐 평범한 포탄처럼 날아가요
  if (an.kind === 'splitter' || an.kind === 'burster') { drawSplitShell(an); return; }   // 분열탄: 시한폭탄 + 작은 탄 / 파열탄: 깜빡이는 가시 기뢰 + 작은 탄
  if (an.kind === 'homing' && !an.dud) { drawHomingShell(an); return; }   // 유도탄: 삼각형 두 개를 붙인 다트 (노린 탱크 색 테두리)
  const idx = Math.min(an.i, an.path.length - 1), pt = ptAt(an.path, idx), L = an.small ? 18 : 34;
  if (an.kind === 'shadow') {   // 섀도우: 까만 포탄 — 검은 연기 꼬리 + 또렷한 네온 보라 테두리·후광 (어두운 하늘에서도 확 보이게)
    ctx.save(); ctx.lineCap = 'round';
    for (let j = L - 1; j >= 0; j--) {
      const p0 = ptAt(an.path, idx - j - 1), p1 = ptAt(an.path, idx - j), f = 1 - j / L;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(190,110,255,${.5 * f})`; ctx.lineWidth = (3 + 14 * f) * Z; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();   // 네온 꼬리
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(4,2,10,${.9 * f})`; ctx.lineWidth = (1 + 8 * f) * Z; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();   // 검은 연기 속
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // 후광
    const sg = ctx.createRadialGradient(pt[0], pt[1], 3 * Z, pt[0], pt[1], 24 * Z); sg.addColorStop(0, 'rgba(200,130,255,.75)'); sg.addColorStop(.45, 'rgba(150,80,255,.3)'); sg.addColorStop(1, 'rgba(150,80,255,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(pt[0], pt[1], 24 * Z, 0, 7); ctx.fill(); ctx.restore();
    const pu = .8 + .2 * Math.sin(performance.now() / 90);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 5.6 * Z, 0, 7); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 6 * Z; ctx.strokeStyle = `rgba(176,110,255,${.45 * pu})`; ctx.stroke(); ctx.restore();   // 번지는 네온 빛
    ctx.shadowColor = '#c27dff'; ctx.shadowBlur = 14 * Z; ctx.lineWidth = 2.6 * Z; ctx.strokeStyle = '#dcb0ff'; ctx.stroke(); ctx.shadowBlur = 0;   // 또렷한 테두리
    ctx.lineWidth = .9 * Z; ctx.strokeStyle = 'rgba(255,240,255,.95)'; ctx.stroke();   // 가장 안쪽 하얀 선
    ctx.restore(); return;
  }
  let col = shellCol(an), red = 0, heat = 0;
  if (an.kind === 'mortar' && !an.dud && idx > 0) {   // 🔥 박격포: 멀리 날아갈수록(=피해가 세질수록) 가속이 붙어 은은하게 붉게 달아올라요 · 최대 피해 거리에서 시뻘겋게 · '종말 가속'이면 그 너머에서 하얗게
    const mo = an.mo || { far: 3000, over: 0 }, o = an.path[0], hd = Math.hypot(pt[0] - o[0], pt[1] - o[1]) / mo.far;
    heat = mo.over > 0 ? Math.min(1.5, hd) : Math.min(1, hd);
    const e = Math.min(1, heat), ee = e * e * (3 - 2 * e);
    col = mixHex(col, '#ff3b1f', ee * .9);
    if (heat > 1) col = mixHex(col, '#fff1c4', (heat - 1) / .5 * .85);
  }
  if (an.dud) {   // 불발: 날아가는 도중 점점 붉게 달아올라 깜빡여요
    red = Math.max(0, Math.min(1, (idx / Math.max(1, an.path.length - 1) - .12) / .5));
    col = mixHex(col, '#ff1f1f', red);
  }
  ctx.save();
  if (an.small || an.big || an.z) { const z = an.z || (an.small ? .55 : 1.6); ctx.translate(pt[0], pt[1]); ctx.scale(z, z); ctx.translate(-pt[0], -pt[1]); }   // 집속탄 소탄은 작게, 광폭탄은 크게   // 집속탄 소탄은 작게
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let j = L - 1; j >= 0; j--) {
    const p0 = ptAt(an.path, idx - j - 1), p1 = ptAt(an.path, idx - j), f = 1 - j / L;
    ctx.strokeStyle = rgba(col, .6 * f); ctx.lineWidth = (1 + 9 * f) * Z; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${.75 * f * f})`; ctx.lineWidth = (.5 + 2.2 * f) * Z; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
  }
  for (let k = 0; k < 5; k++) {   // 흩날리는 불티
    const q = ptAt(an.path, idx - Math.random() * 16);
    ctx.fillStyle = rgba(col, .4 + Math.random() * .5); ctx.beginPath(); ctx.arc(q[0] + (Math.random() - .5) * 12 * Z, q[1] + (Math.random() - .5) * 12 * Z, (.6 + Math.random() * 1.1) * Z, 0, 7); ctx.fill();
  }
  const hg = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 20 * Z); hg.addColorStop(0, SHAPE[an.kind] && idx > 0 ? rgba(col, .35) : 'rgba(255,255,255,.95)'); hg.addColorStop(.3, rgba(col, .5)); hg.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(pt[0], pt[1], 20 * Z, 0, 7); ctx.fill();
  if (heat > .05) {   // 달아오른 열기: 은은한 붉은 후광 + 꼬리에서 흩날리는 불티 (세질수록 크고 진하게)
    const nw = performance.now(), e = Math.min(1, heat), wh = Math.max(0, heat - 1) / .5, R2 = (16 + 16 * e + 10 * wh) * Z, fl = .85 + .15 * Math.sin(nw / 70);
    const g2 = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], R2); g2.addColorStop(0, `rgba(255,${(120 + 120 * wh) | 0},${(60 + 160 * wh) | 0},${(.12 + .3 * e) * fl})`); g2.addColorStop(1, 'rgba(255,40,10,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(pt[0], pt[1], R2, 0, 7); ctx.fill();
    for (let k = 0; k < Math.round(2 + 6 * e + 4 * wh); k++) { const q = ptAt(an.path, idx - 2 - Math.random() * 14); ctx.fillStyle = `rgba(255,${(90 + Math.random() * 120 + 60 * wh) | 0},40,${.3 + .5 * e})`; ctx.beginPath(); ctx.arc(q[0] + (Math.random() - .5) * 10 * Z, q[1] + (Math.random() - .5) * 10 * Z, (.6 + Math.random() * 1.3 * e) * Z, 0, 7); ctx.fill(); }
    if (e >= 1) { const pu = (nw / 520) % 1; ctx.strokeStyle = `rgba(255,${(150 + 100 * wh) | 0},90,${.5 * (1 - pu)})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.arc(pt[0], pt[1], (10 + 18 * pu) * Z, 0, 7); ctx.stroke(); }   // 최대 피해: 맥박처럼 퍼지는 열 고리
  }
  if (red > 0) { const fl = .5 + .5 * Math.sin(performance.now() / 45); ctx.fillStyle = `rgba(255,40,30,${red * (.25 + .35 * fl)})`; ctx.beginPath(); ctx.arc(pt[0], pt[1], (26 + 10 * fl) * Z, 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  if (!(SHAPE[an.kind] && idx > 0)) { ctx.fillStyle = red > 0 ? mixHex('#ffffff', '#ff5a4a', red) : '#fff'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4 * Z, 0, 7); ctx.fill(); }
  if (SHAPE[an.kind] && idx > 0 && !(an.kind === 'phoenix' && st.players[an.by] && st.players[an.by].rv)) {   // 탄마다 고유한 모양 (날아가는 방향을 향해요)
    const q = ptAt(an.path, idx - 1.5), ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]);
    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(ang); ctx.scale(Z, Z); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    SHAPE[an.kind](col, performance.now(), an, red); ctx.restore();
  }
  if (an.kind === 'incendiary' && idx > 0) {   // 소이탄: 날아가는 방향으로 불꽃 꼬리를 길게 끄는 불덩이 + 꼬리에서 위로 피어오르는 작은 불꽃들
    const q = ptAt(an.path, idx - 2), ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]), nw = performance.now(), fl = Math.sin(nw / 55), fl2 = Math.sin(nw / 80 + 2);
    const lick = (len, w, c0, c1, wob) => {   // 눈물방울 모양 불꽃: 앞이 둥글고 뒤가 뾰족하게 흔들려요 (오른쪽이 앞)
      ctx.beginPath(); ctx.moveTo(w * .9, 0);
      ctx.bezierCurveTo(w * .9, -w * 1.15, -len * .35, -w * 1.1 + wob, -len, wob * 1.4);
      ctx.bezierCurveTo(-len * .35, w * 1.1 + wob, w * .9, w * 1.15, w * .9, 0); ctx.closePath();
      const g = ctx.createLinearGradient(-len, 0, w, 0); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fill();
    };
    ctx.save(); ctx.lineJoin = 'round';
    for (let k = 0; k < 4; k++) {   // 지나온 자리에서 위로 일렁이며 올라가는 작은 불꽃 (불타는 느낌)
      const qk = ptAt(an.path, idx - 3 - k * 4.5), fk = Math.sin(nw / 70 + k * 1.7), s = (1 - k * .18) * Z * 1.2;
      ctx.save(); ctx.translate(qk[0] + fk * 2 * Z, qk[1] - 3 * Z); ctx.rotate(-Math.PI / 2 + fk * .25); ctx.scale(s, s);
      lick(11 + 2 * fk, 3.8, 'rgba(255,70,10,0)', `rgba(255,${130 + k * 25},30,${.9 - k * .15})`, 1.2 * fk); ctx.restore();
    }
    ctx.translate(pt[0], pt[1]); ctx.rotate(ang); ctx.scale(Z * 1.45, Z * 1.45);
    lick(26 + 3 * fl, 8.5, 'rgba(255,60,10,0)', 'rgba(255,90,20,.95)', 2.2 * fl);      // 바깥 붉은 불꽃
    lick(19 + 2 * fl2, 6.2, 'rgba(255,150,20,0)', 'rgba(255,170,40,1)', -1.8 * fl2);   // 주황 불꽃
    lick(11 + 1.5 * fl, 3.8, 'rgba(255,240,140,0)', 'rgba(255,250,200,1)', 1 * fl2);   // 노란 속불꽃
    ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(1.5, 0, 2.6, 0, 7); ctx.fill();   // 하얗게 달아오른 핵
    ctx.restore();
  }
  if (an.kind === 'gravity') {   // 중력탄: 빛을 빨아들이는 검은 구체 + 보랏빛 테두리와 기울어진 링
    ctx.fillStyle = '#06020e'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 5.6 * Z, 0, 7); ctx.fill(); ctx.lineWidth = 1.6 * Z; ctx.strokeStyle = '#d27bff'; ctx.stroke();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(190,120,255,.55)'; ctx.lineWidth = 1 * Z; ctx.beginPath(); ctx.ellipse(pt[0], pt[1], 9.5 * Z, 3.2 * Z, performance.now() / 300, 0, 7); ctx.stroke(); ctx.restore();
  }
  if (an.kind === 'pierce' && idx > 0) {   // 관통탄: 빙글빙글 도는 드릴 촉
    const q = ptAt(an.path, idx - 1.5), ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]);
    drawDrill(pt[0], pt[1], ang, col, an.grind ? 2.4 : an.under ? 1.6 : 1, an.grind ? 1.6 : an.under ? .8 : 0);
  }
  if (an.kind === 'vampire' && idx > 0) {   // 흡혈탄: 날아가는 방향을 향한 핏방울
    const q = ptAt(an.path, idx - 1.5), ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]);
    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(ang); ctx.scale(Z, Z);
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(2, -6.5, -6, -4.6); ctx.arc(-6, 0, 4.6, -Math.PI / 2, Math.PI / 2, true); ctx.quadraticCurveTo(2, 6.5, 10, 0); ctx.closePath();
    ctx.fillStyle = '#c4143a'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#ff8aa0'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,230,.8)'; ctx.beginPath(); ctx.ellipse(-3, -1.8, 2.2, 1.1, -.3, 0, 7); ctx.fill();
    ctx.restore();
  }
  if (an.kind === 'water') {   // 물폭탄: 통통한 물방울 + 하이라이트
    ctx.save(); ctx.translate(pt[0], pt[1]);
    ctx.fillStyle = '#7fd2ff'; ctx.beginPath(); ctx.arc(0, 0, 5.4 * Z, 0, 7); ctx.fill(); ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.2 * Z; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(-1.7 * Z, -1.9 * Z, 1.6 * Z, 0, 7); ctx.fill();
    ctx.restore();
  }
  if (an.kind === 'frost') {   // 냉각탄: 빙글빙글 도는 눈꽃 결정
    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.rotate(performance.now() / 260); ctx.lineCap = 'round';
    ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 1.5 * Z;
    for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9 * Z, 0); ctx.moveTo(5.5 * Z, 0); ctx.lineTo(8 * Z, 2.4 * Z); ctx.moveTo(5.5 * Z, 0); ctx.lineTo(8 * Z, -2.4 * Z); ctx.stroke(); }
    ctx.fillStyle = '#dff7ff'; ctx.beginPath(); ctx.arc(0, 0, 3.6 * Z, 0, 7); ctx.fill(); ctx.strokeStyle = '#7cc8ff'; ctx.lineWidth = 1 * Z; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ----- 특색 없던 탄들의 고유 모양: 오른쪽이 앞 · 크기 ±10 안팎 · 흰 테두리 + 플레이어 색으로 단순하게 -----
const SHAPE = (() => {   // 관통탄 촉과 같은 결: 플레이어 색 네온 + 하얀 테두리 + 은은한 빛 + 안쪽의 작은 움직임 하나
  const neon = (p, c, glowR = 14) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(2, 0, 0, 2, 0, glowR); g.addColorStop(0, rgba(c, .55)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(2, 0, glowR, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = rgba(c, .95); ctx.fill(p);
  };
  const rim = p => { ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.stroke(p); };
  const inner = (p, fn) => { ctx.save(); ctx.clip(p); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2; fn(); ctx.restore(); };
  const ph = (t, sp) => (t / 1000 * sp) % 1;
  return {
    basic(c, t) {   // 기본탄: 끝이 둥근 총알 · 띠가 뒤로 흘러요
      const p = new Path2D('M11 0C11 -3.8 7 -4.6 3 -4.6L-6 -4.6L-4 0L-6 4.6L3 4.6C7 4.6 11 3.8 11 0Z'); neon(p, c);
      inner(p, () => { const x = 6 - ph(t, 2.5) * 12; ctx.fillRect(x, -5, 2, 10); }); rim(p); },
    cluster(c, t, an) {   // 집속탄: 날개 달린 작은 로켓 (소탄은 동그란 폭탄 + 깜빡이는 점)
      if (an.small) { const p = new Path2D(); p.arc(0, 0, 4.2, 0, 7); neon(p, c, 9); rim(p); ctx.fillStyle = Math.sin(t / 60) > 0 ? '#fff' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, 7); ctx.fill(); return; }
      const p = new Path2D('M12 0L5 -3.6L-4 -3.6L-8 -7L-7 -3L-7 3L-8 7L-4 3.6L5 3.6Z'); neon(p, c);
      inner(p, () => { ctx.beginPath(); ctx.moveTo(5, -4); ctx.lineTo(5, 4); ctx.stroke(); }); rim(p);
      ctx.fillStyle = `rgba(255,220,120,${.6 + .4 * Math.sin(t / 30)})`; ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-12 - Math.random() * 3, 0); ctx.lineTo(-7, 2); ctx.fill(); },
    heavy(c, t) {   // 광폭탄: 묵직한 원 + 도는 십자 홈
      const p = new Path2D(); p.arc(0, 0, 7, 0, 7); neon(p, c, 18);
      inner(p, () => { ctx.save(); ctx.rotate(t / 180); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.arc(-2, -2, 2.2, 0, 7); ctx.fill(); }); rim(p); },
    bumper(c, t) {   // 범퍼: 탱탱볼 · 줄무늬가 굴러요
      const p = new Path2D(); p.arc(0, 0, 5.6, 0, 7); neon(p, c);
      inner(p, () => { ctx.save(); ctx.rotate(t / 120); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 6, 0, 0, 7); ctx.stroke(); ctx.restore(); }); rim(p); },
    sniper(c, t) {   // 스나이퍼: 길고 가는 바늘 탄
      const p = new Path2D('M16 0L2 -2.2L-10 -2.2L-12 0L-10 2.2L2 2.2Z'); neon(p, c, 12);
      inner(p, () => { const x = 12 - ph(t, 3) * 24; ctx.beginPath(); ctx.moveTo(x, -3); ctx.lineTo(x + 2, 3); ctx.stroke(); }); rim(p); },
    electro(c, t) {   // 일렉트로: 번개 모양 · 깜빡여요
      const p = new Path2D('M12 -1L2 -1L5 -6L-9 1L-1 1L-4 6Z'); neon(p, c, 15);
      if (Math.sin(t / 40) > -.3) inner(p, () => { ctx.fillRect(-10, -7, 24, 14); }); rim(p); },
    grinder(c, t) {   // 그라인더: 빙글빙글 도는 톱날
      ctx.save(); ctx.rotate(t / 70); const p = new Path2D(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 4.4 : 7.4; k ? p.lineTo(Math.cos(a) * r, Math.sin(a) * r) : p.moveTo(r, 0); } p.closePath();
      neon(p, c); inner(p, () => { ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill(); }); rim(p); ctx.restore(); },
    intercept(c, t) {   // 요격탄: 조준 마름모 + 가운데 십자
      const p = new Path2D('M10 0L0 -6L-8 0L0 6Z'); neon(p, c);
      inner(p, () => { const s = 1 + .3 * Math.sin(t / 90); ctx.beginPath(); ctx.moveTo(-4 * s, 0); ctx.lineTo(5 * s, 0); ctx.moveTo(0, -3.5 * s); ctx.lineTo(0, 3.5 * s); ctx.stroke(); }); rim(p); },
    escalation(c, t, an) {   // 에스컬레이션: 겹쳐진 꺾쇠 (>>>) · 앞에서부터 차례로 빛나요
      for (let k = 0; k < 3; k++) { const x = 8 - k * 6, p = new Path2D(`M${x} 0L${x - 6} -5.5L${x - 8.5} -5.5L${x - 2.5} 0L${x - 8.5} 5.5L${x - 6} 5.5Z`); const on = Math.floor(t / 110) % 3 === k;
        neon(p, c, k ? 0 : 14); if (on) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(p); } rim(p); } },
    phoenix(c, t) {   // 피닉스 (부활 전): 불씨 깃털 · 끝이 일렁여요
      const w = Math.sin(t / 70) * 1.2, p = new Path2D(`M11 0C6 -5 -3 -5.5 -10 ${-2 + w}C-5 -1 -5 1 -10 ${2 + w}C-3 5.5 6 5 11 0Z`); neon(p, c);
      inner(p, () => { ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-8, w * .6); ctx.stroke(); }); rim(p); },
    carpet(c) {   // 융단 폭격: 꼬리날개 달린 항공 폭탄
      const W2 = 'rgba(255,255,255,.95)', ink = '#0b1026', out = (lw = 1.3) => { ctx.lineWidth = lw; ctx.strokeStyle = W2; ctx.stroke(); }, fin = (x, y, sx, sy) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sx, y + sy); ctx.lineTo(x - sx * .2, y); ctx.closePath(); };
      ctx.fillStyle = ink; ctx.fillRect(-9, -4.5, 3, 9); ctx.fillStyle = c; ctx.fillRect(-9, -4.5, 3, 1.4); ctx.fillRect(-9, 3.1, 3, 1.4);
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.8, 0, 0, 7); ctx.fillStyle = '#dfe5f2'; ctx.fill(); out(); ctx.fillStyle = c; ctx.fillRect(-2, -3.6, 2, 7.2); ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(7, 0, 1.4, 0, 7); ctx.fill(); },
    mortar(c, t) {   // 박격포탄: 꼬리 날개가 달린 둥근 박격포탄 · 탄두 띠
      const p = new Path2D('M11 0C9 -4 5 -5.2 1 -5.2L-6 -5.2L-6 5.2L1 5.2C5 5.2 9 4 11 0Z'); neon(p, c, 15);
      inner(p, () => { ctx.fillRect(-2.5, -5.4, 2, 10.8); ctx.globalAlpha = .5 + .5 * Math.sin(t / 90); ctx.fillRect(4.5, -5.4, 1.6, 10.8); }); rim(p);
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-6, -5.2); ctx.lineTo(-11, -8.4); ctx.lineTo(-11, -2); ctx.lineTo(-6, -2); ctx.fill(); ctx.beginPath(); ctx.moveTo(-6, 5.2); ctx.lineTo(-11, 8.4); ctx.lineTo(-11, 2); ctx.lineTo(-6, 2); ctx.fill(); },
    explosive(c, t) {   // 고폭탄: 다른 탄보다 큼직한 포병 포탄 · 탄두 쪽 띠가 깜빡이고 꽁무니에 짧은 불꽃
      const p = new Path2D('M15 0C12.5 -4.2 8 -5.6 3 -5.6L-9 -5.6L-11.5 -3.8L-11.5 3.8L-9 5.6L3 5.6C8 5.6 12.5 4.2 15 0Z'); neon(p, c, 19);
      inner(p, () => { ctx.fillRect(-7.5, -6, 2.2, 12); ctx.globalAlpha = .5 + .5 * Math.sin(t / 70); ctx.fillRect(3.5, -6, 2.4, 12); }); rim(p);
      ctx.fillStyle = `rgba(255,${200 + (Math.random() * 40 | 0)},120,${.7 + .3 * Math.sin(t / 25)})`; ctx.beginPath(); ctx.moveTo(-11.5, -2.4); ctx.lineTo(-16 - Math.random() * 4, 0); ctx.lineTo(-11.5, 2.4); ctx.fill(); },
    swap(c, t) {   // 스왑탄: 하얀 핵 주위를 분홍·하늘색 두 점이 서로 반대로 돌아요
      const p = new Path2D(); p.arc(0, 0, 5.4, 0, 7); neon(p, c, 15); rim(p);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [col, sp] of [[c, 1], ['#4de8ff', -1]]) { const a = sp * t / 110; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.2, a, 0, Math.PI * 1.2); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.cos(a * 2) * 9, Math.sin(a * 2) * 3.6, 2, 0, 7); ctx.fill(); }
      ctx.restore(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, 7); ctx.fill(); },
    cactus(c, t) {   // 캑터스: 짧은 가시 6개가 돋은 동그란 선인장 공 · 골 하나가 굴러가요
      const G2 = '#6fd24a'; ctx.save(); ctx.rotate(t / 160);
      const p = new Path2D(); p.arc(0, 0, 5.8, 0, 7); neon(p, G2, 14);
      inner(p, () => { const x = 6 - ph(t, 2) * 12; ctx.beginPath(); ctx.ellipse(x * .4, 0, 1.6, 5.8, 0, 0, 7); ctx.stroke(); });
      rim(p);
      ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1.2; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6.4, Math.sin(a) * 6.4); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.stroke(); }
      ctx.restore(); },
    teleport(c, t) {   // 텔레포트탄 (보급): 소용돌이 포털 구슬 · 두 팔이 빙글빙글
      const C2 = '#c08aff', p = new Path2D(); p.arc(0, 0, 5.4, 0, 7); neon(p, C2, 16); rim(p);
      ctx.save(); ctx.rotate(t / 90); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5; for (let k = 0; k < 2; k++) { ctx.rotate(Math.PI); ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 1.6); ctx.stroke(); } ctx.restore();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, 7); ctx.fill(); },
    echo(c, t) {   // 에코: 겹쳐 퍼지는 음파 괄호
      const p = new Path2D(); p.arc(0, 0, 3.2, 0, 7); neon(p, c, 12); rim(p);
      for (let k = 0; k < 3; k++) { const u = (ph(t, 2) + k / 3) % 1, r = 5 + u * 7; ctx.strokeStyle = `rgba(255,255,255,${.9 * (1 - u)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(-2, 0, r, -.9, .9); ctx.stroke(); } },
  };
})();

// ----- 관통탄 드릴 -----
const underGround = (x, y) => { const xi = Math.floor(x); return xi >= 0 && xi < W && y > st.terrain[xi] + 3; };
function drawDrill(x, y, ang, col, spin = 1, jit = 0) {   // 관통탄 촉: 다른 포탄처럼 단순한 네온 화살촉 (플레이어 색 빛 + 하얀 심) · 안쪽 줄 두 개가 흘러서 도는 느낌만 살짝
  const ph = performance.now() / 1000 * 4 * spin % 1;
  ctx.save();
  ctx.translate(x + (Math.random() - .5) * jit * 2 * Z, y + (Math.random() - .5) * jit * 2 * Z); ctx.rotate(ang); ctx.scale(Z, Z);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(4, 0, 0, 4, 0, 16); g.addColorStop(0, rgba(col, .6)); g.addColorStop(1, rgba(col, 0));   // 은은한 빛
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(4, 0, 16, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  const tip = new Path2D('M15 0L-5 -5L-2 0L-5 5Z');   // 날렵한 화살촉
  ctx.fillStyle = rgba(col, .95); ctx.fill(tip);
  ctx.save(); ctx.clip(tip);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;   // 흘러가는 줄 2개 (회전하는 느낌)
  [0, .5].forEach(o => { const u = (ph + o) % 1, xx = -4 + 16 * u; ctx.beginPath(); ctx.moveTo(xx, -5); ctx.lineTo(xx + 3, 5); ctx.stroke(); });
  ctx.restore();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(tip);   // 하얀 테두리
  ctx.restore();
}
function drillBits(x, y, ang, n, spark) {   // 드릴이 튀기는 흙 부스러기(spark: 쇠를 갈 때 튀는 불꽃)
  const R = Math.random; FX.bits = FX.bits || [];
  for (let k = 0; k < n; k++) {
    const a = ang + Math.PI + (R() - .5) * (spark ? 2.6 : 1.7), v = (spark ? 3 + R() * 6 : 1.5 + R() * 3.5);
    FX.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (spark ? 1.5 : 1), t: 0, l: spark ? 14 + R() * 12 : 22 + R() * 18, s: spark ? 1 : 1.6 + R() * 2.6, c: R(), spark });
  }
  if (FX.bits.length > 500) FX.bits.splice(0, FX.bits.length - 500);
}
function surfaceCross(a, b) {   // 두 점 사이에서 땅 표면을 지나는 정확한 자리 (경로 점 간격이 넓어서 그냥 점을 쓰면 땅 속 깊이/공중에서 시작해요)
  const ua = underGround(a[0], a[1]); let lo = 0, hi = 1;
  for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (underGround(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m) === ua) lo = m; else hi = m; }
  const m = (lo + hi) / 2; return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m];
}
function drawTunnel(path, upto, al) {   // 드릴이 지나간 땅속 굴: 어두운 구멍 + 가장자리가 붉게 달아올라요 (굴은 땅 안쪽에만 그려서 땅 표면에서 정확히 시작해요)
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const seg = []; let x0 = Infinity, x1 = -Infinity, y1 = 0;
  for (let j = 1; j <= upto && j < path.length; j++) {
    const a = path[j - 1], b = path[j], ua = underGround(a[0], a[1]), ub = underGround(b[0], b[1]);
    if (!ua && !ub) continue;
    const c = ua !== ub ? surfaceCross(a, b) : null, A2 = ua ? a : c, B2 = ub ? b : c;   // 한쪽만 땅속이면 표면 교차점부터
    seg.push([A2, B2]); x0 = Math.min(x0, A2[0], B2[0]); x1 = Math.max(x1, A2[0], B2[0]); y1 = Math.max(y1, A2[1], B2[1]);
  }
  if (!seg.length) { ctx.restore(); return; }
  const xa = Math.max(0, Math.floor(x0 - 40)), xb = Math.min(W - 1, Math.ceil(x1 + 40));   // 땅(지형) 안쪽만 보이게 자르기
  ctx.beginPath(); ctx.moveTo(xa, y1 + 200); for (let x = xa; x <= xb; x++) ctx.lineTo(x, st.terrain[x]); ctx.lineTo(xb, y1 + 200); ctx.closePath(); ctx.clip();
  const line = w => { ctx.lineWidth = w * Z; ctx.beginPath(); seg.forEach(([a, b]) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }); ctx.stroke(); };
  ctx.strokeStyle = `rgba(255,90,60,${.35 * al})`; line(15);
  ctx.strokeStyle = `rgba(8,6,14,${.92 * al})`; line(11);
  ctx.strokeStyle = `rgba(40,30,50,${.6 * al})`; line(4);
  ctx.restore();
}

// ----- 효과: 폭발 / 포구 섬광 / 피해 숫자 -----
// 유도탄: 삼각형 두 개를 나란히 붙인 다트 — 테두리·꼬리는 노리는 탱크의 색. 듀얼이면 위·아래 삼각형이 한 발씩 나눠져 날아가요
// 날아가는 동안 노린 탱크 둘레에 같은 색 조준 링이 돌아요
const HTRI = [new Path2D('M13 -0.7L-9 -8.5L-5.5 -0.7Z'), new Path2D('M13 0.7L-9 8.5L-5.5 0.7Z')];   // 위 · 아래 삼각형 (가운데 틈으로 '두 개'인 게 보여요)
function drawHomingShell(an) {
  const L = an.path.length, idx = Math.min(an.i, L - 1), pt = ptAt(an.path, idx), q = ptAt(an.path, Math.max(0, idx - 1.2));
  const ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]), now = performance.now();
  const col = (an.tgt != null && st && st.players[an.tgt] && pc(an.tgt)) || shellCol(an), tris = an.dual ? [HTRI[an.hk ? 1 : 0]] : HTRI;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const tcol = col;
  for (let j = 12; j >= 1; j--) {   // 꼬리도 노린(상대) 탱크 색
    const p0 = ptAt(an.path, Math.max(0, idx - j - 1)), p1 = ptAt(an.path, Math.max(0, idx - j)), f = 1 - j / 13;
    ctx.strokeStyle = rgba(tcol, .55 * f); ctx.lineWidth = (1.5 + 4 * f) * Z * (an.dual ? .7 : 1); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
  }
  ctx.translate(pt[0], pt[1]); ctx.rotate(ang); ctx.scale(Z * 1.25, Z * 1.25);
  const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 20); gl.addColorStop(0, rgba(col, .45)); gl.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, an.dual ? (an.hk ? 4 : -4) : 0, 20, 0, 7); ctx.fill();
  const fl = .6 + Math.random() * .5;   // 꽁무니 분사 불꽃
  tris.forEach((t, n) => { const yy = (an.dual ? (an.hk ? 1 : -1) : (n ? 1 : -1)) * 4.2; ctx.fillStyle = 'rgba(255,230,160,.85)'; ctx.beginPath(); ctx.moveTo(-6.5, yy - 1.6); ctx.lineTo(-6.5 - 7 * fl, yy); ctx.lineTo(-6.5, yy + 1.6); ctx.closePath(); ctx.fill(); });
  ctx.globalCompositeOperation = 'source-over';
  tris.forEach(t => {
    const g = ctx.createLinearGradient(-9, 0, 13, 0); g.addColorStop(0, shade(col, -.6)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, .55));
    ctx.fillStyle = g; ctx.fill(t);
    ctx.lineWidth = 3.2; ctx.strokeStyle = rgba(col, .35); ctx.stroke(t);   // 바깥 번짐
    ctx.lineWidth = 1.5; ctx.strokeStyle = shade(col, .35); ctx.stroke(t);  // 상대 탱크 색(밝게) 테두리
  });
  ctx.restore();
}
function drawLockOn() {   // 유도탄이 날아가는 동안 노린 탱크에 조준 링
  const A = anim; if (!A || A.kind !== 'homing' || A.order) return;
  const seen = new Set(), now = performance.now();
  A.shells.forEach(s => {
    if (s.tgt == null || seen.has(s.tgt) || s.boomed || A.i >= s.path.length || !vis[s.tgt]) return;
    seen.add(s.tgt);
    const v = vis[s.tgt], col = pc(s.tgt), r = 26 * Z, a0 = now / 400;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineWidth = 2 * Z; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; ctx.beginPath(); ctx.arc(v.x, v.y - 12 * Z, r, a, a + .9); ctx.stroke(); }
    ctx.globalAlpha = .55 + .45 * Math.sin(now / 120); ctx.beginPath(); ctx.arc(v.x, v.y - 12 * Z, 3 * Z, 0, 7); ctx.fillStyle = col; ctx.fill();
    ctx.restore();
  });
}

// 파열탄: 가시 돋친 기뢰 — 터질 때가 가까울수록 점점 빨리 깜빡이고 조금씩 부풀어요 (깜빡임 횟수는 진행도로 정해서 끊기지 않아요)
const BLINK = new WeakMap();   // 시한 신관이 마지막으로 켜져 있었는지 (포탄 경로별)
function drawBurstCore(an, idx, pt, now) {
  const SP = BURST_SEC * 60 * FMAP.SHOT_SPEED, u = Math.min(1, idx / SP), on = ((4 * u + 10 * u * u) % 1) < .5, z = Z * 1.5 * (1 + .3 * u), col = u < .5 ? '#ff6a3c' : '#ff2e4d';
  if (on && !BLINK.get(an.path) && an.i < an.path.length) SFX.beep(pt[0], u, true); BLINK.set(an.path, on);   // 깜빡일 때마다 삐빅 (끝이 가까울수록 빠르고 높게)
  for (let j = 10; j >= 1; j--) { const p = ptAt(an.path, Math.max(0, idx - j * .8)), v = j / 10; ctx.fillStyle = `rgba(255,${on ? 150 : 90},120,${.25 * (1 - v)})`; ctx.beginPath(); ctx.arc(p[0], p[1], (2 + 4 * (1 - v)) * z, 0, 7); ctx.fill(); }
  ctx.translate(pt[0], pt[1]); ctx.scale(z, z);
  const gr = on ? 30 : 17, hg = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
  ctx.globalCompositeOperation = 'lighter'; hg.addColorStop(0, rgba(on ? '#ffffff' : col, on ? .75 : .3)); hg.addColorStop(1, rgba(col, 0)); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, gr, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = on ? '#fff3d0' : '#8a90a8';
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + now / 1500; ctx.beginPath(); ctx.moveTo(Math.cos(a - .25) * 6, Math.sin(a - .25) * 6); ctx.lineTo(Math.cos(a) * 12.5, Math.sin(a) * 12.5); ctx.lineTo(Math.cos(a + .25) * 6, Math.sin(a + .25) * 6); ctx.closePath(); ctx.fill(); }
  const bg = ctx.createRadialGradient(-2, -2.4, .5, 0, 0, 8); bg.addColorStop(0, '#6a7088'); bg.addColorStop(.6, '#262a3c'); bg.addColorStop(1, '#0e1020');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,240,210,.8)'; ctx.stroke();
  ctx.fillStyle = on ? '#ffffff' : col; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 7); ctx.fill();   // 깜빡이는 코어
}
// 분열탄: 둥근 시한폭탄 — 남은 시간만큼 줄어드는 링 + 숫자 + 빨라지는 깜빡임 / 작은 탄은 터진 뒤부터 보여요
function drawSplitShell(an) {
  const L = an.path.length, idx = Math.min(an.i, L - 1), pt = ptAt(an.path, idx), now = performance.now();
  ctx.save(); ctx.lineCap = 'round';
  if (an.sub) {   // 작은 탄
    if (idx < an.sn0) { ctx.restore(); return; }
    for (let j = 6; j >= 1; j--) { const p = ptAt(an.path, Math.max(an.sn0, idx - j * .6)), u = j / 6; ctx.fillStyle = `rgba(255,${(180 - 80 * u) | 0},60,${.5 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0], p[1], (3.5 - 2 * u) * Z, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 9 * Z); g.addColorStop(0, 'rgba(255,200,90,.8)'); g.addColorStop(1, 'rgba(255,90,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], 9 * Z, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ff6a3c'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4 * Z, 0, 7); ctx.fill(); ctx.lineWidth = 1 * Z; ctx.strokeStyle = '#ffe2a0'; ctx.stroke();
    ctx.restore(); return;
  }
  if (an.kind === 'burster') { drawBurstCore(an, idx, pt, now); ctx.restore(); return; }   // 파열탄 본체 (작은 탄은 위에서 같이 그려요)
  const SP = 3 * 60 * FMAP.SHOT_SPEED, left = Math.max(0, 1 - idx / SP), sec = Math.max(1, Math.ceil(left * 3 - 1e-6)), z = Z * 1.5;   // 3초 기준 남은 시간 (탱크에 닿아 일찍 터지면 거기서 끝나요)
  for (let j = 10; j >= 1; j--) { const p = ptAt(an.path, Math.max(0, idx - j * .8)), u = j / 10; ctx.fillStyle = `rgba(255,220,120,${.22 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0], p[1], (2 + 4 * (1 - u)) * z, 0, 7); ctx.fill(); }
  ctx.translate(pt[0], pt[1]); ctx.scale(z, z);
  const col = left > .5 ? '#ffd23a' : left > .2 ? '#ff9a2e' : '#ff3b3b', blink = Math.sin(now / (left > .5 ? 160 : left > .2 ? 90 : 45)) > 0;
  if (blink && !BLINK.get(an.path) && an.i < L) SFX.beep(pt[0], 1 - left, false); BLINK.set(an.path, blink);   // 시한폭탄 째깍 (남은 시간이 줄수록 빨라져요)
  ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, 20); hg.addColorStop(0, rgba(col, .45)); hg.addColorStop(1, rgba(col, 0)); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  const bg = ctx.createRadialGradient(-2.4, -2.6, .5, 0, 0, 8); bg.addColorStop(0, '#6a7088'); bg.addColorStop(.6, '#262a3c'); bg.addColorStop(1, '#0e1020');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, 7); ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,240,210,.9)'; ctx.stroke();   // 폭탄 몸통
  ctx.fillStyle = '#c9ced8'; ctx.fillRect(-1.6, -10.4, 3.2, 3.2);   // 신관
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();   // 남은 시간 링
  if (blink) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, -10.6, 2.6, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(String(sec), 0, .6);   // 3 · 2 · 1
  ctx.restore();
}

// 고폭탄: 진행 방향을 향한 길쭉한 포병 포탄 — 국방색 몸통 + 노란 경고 띠 + 구리 탄대 + 빨간 탄두 + 깜빡이는 신관
// 뒤로는 뜨거운 불꽃 꼬리와 회색 연기가 남고, 주황 후광과 밝은 테두리로 어두운 하늘에서도 또렷하게 보여요

// ===== 엘리먼트 원소탄: 날아가는 모습 · 착탄 연출 · 밀어내기/흙더미 연출 =====
const EL_FR = 46;   // 밀어내기·흙더미가 솟는 연출 프레임 (서버 EL_POST_MS 900ms 안에 끝나요)
const ROCK = Array.from({ length: 8 }, (_, k) => .72 + ((k * 37) % 11) / 30);   // 돌멩이 윤곽 (고정 모양)
function drawElemShell(an) {
  const L = an.path.length, idx = Math.min(an.i, L - 1);
  if (an.frag && idx < an.n0) return;   // 불꽃 파편은 원래 포탄이 착탄한 뒤부터 보여요
  const pt = ptAt(an.path, idx), q = ptAt(an.path, Math.max(0, idx - 1.5)), ang = Math.atan2(pt[1] - q[1], pt[0] - q[0]);
  const z = (an.frag ? .6 : 1) * Z, now = performance.now(), E = ELEM[ELK[an.kind]], k = an.kind, lo = an.frag ? an.n0 : 0;
  const tp = j => ptAt(an.path, Math.max(lo, idx - j));
  ctx.save(); ctx.lineCap = 'round';
  if (k === 'efire') {   // 🔥 이글거리는 불덩이 + 불꽃 꼬리
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 16; j >= 1; j--) { const p = tp(j * .55), u = j / 16, r = (10 - 6 * u) * z * (.8 + Math.random() * .4); ctx.fillStyle = `rgba(255,${(200 - 140 * u) | 0},${(60 - 40 * u) | 0},${.5 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0] + (Math.random() - .5) * 4 * z, p[1] + (Math.random() - .5) * 4 * z, r, 0, 7); ctx.fill(); }
    const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 16 * z); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.3, 'rgba(255,170,50,.95)'); g.addColorStop(.65, 'rgba(255,80,20,.5)'); g.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], 16 * z, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 4.5 * z, 0, 7); ctx.fill();
  } else if (k === 'ewater') {   // 💧 물방울 모양 탄 + 흩뿌려지는 물보라
    for (let j = 12; j >= 1; j--) { const p = tp(j * .6), u = j / 12, off = Math.sin(j * 1.7 + now / 90) * 5 * z; ctx.fillStyle = `rgba(120,210,255,${.55 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0] - Math.sin(ang) * off, p[1] + Math.cos(ang) * off, (3.6 - 2 * u) * z, 0, 7); ctx.fill(); }
    ctx.translate(pt[0], pt[1]); ctx.rotate(ang); ctx.scale(z, z);
    ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 18); gl.addColorStop(0, 'rgba(80,190,255,.5)'); gl.addColorStop(1, 'rgba(80,190,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#d8f6ff'); g.addColorStop(.5, '#3db8ff'); g.addColorStop(1, '#0a5fae');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(12, 0); ctx.bezierCurveTo(4, -3, -1, -7.5, -6, -6.5); ctx.arc(-6, 0, 6.5, -Math.PI / 2, Math.PI / 2, true); ctx.bezierCurveTo(-1, 7.5, 4, 3, 12, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(230,250,255,.9)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(-6, -2.6, 2.2, 1.2, -.4, 0, 7); ctx.fill();
  } else if (k === 'eearth') {   // 🪨 빙글빙글 도는 돌덩이 + 흙먼지 꼬리
    for (let j = 12; j >= 1; j--) { const p = tp(j * .7), u = j / 12; ctx.fillStyle = `rgba(170,130,80,${.35 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0], p[1], (3 + 7 * u) * z, 0, 7); ctx.fill(); }
    ctx.translate(pt[0], pt[1]); ctx.rotate(now / 110); ctx.scale(z, z);
    const P = ROCK.map((r, n) => [Math.cos(n / 8 * 6.283) * 9 * r, Math.sin(n / 8 * 6.283) * 9 * r]);
    const g = ctx.createLinearGradient(-9, -9, 9, 9); g.addColorStop(0, '#f0d29a'); g.addColorStop(.45, '#b07a3a'); g.addColorStop(1, '#4a2e14');
    ctx.fillStyle = g; ctx.beginPath(); P.forEach(([x, y], n) => n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,180,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P[5][0] * .5, P[5][1] * .5); ctx.lineTo(P[6][0] * .8, P[6][1] * .8); ctx.lineTo(P[7][0] * .4, P[7][1] * .4); ctx.stroke();
  } else {   // 🌪️ 소용돌이 바람탄 + 나선 꼬리
    ctx.globalCompositeOperation = 'lighter';
    for (let side = -1; side <= 1; side += 2) {
      ctx.strokeStyle = side < 0 ? 'rgba(110,255,200,.75)' : 'rgba(230,255,246,.6)'; ctx.lineWidth = 2.2 * z; ctx.beginPath();
      for (let j = 0; j <= 18; j++) { const p = tp(j * .6), off = Math.sin(j * .9 - now / 70) * 7 * z * (1 - j / 22) * side; const x = p[0] - Math.sin(ang) * off, y = p[1] + Math.cos(ang) * off; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.globalAlpha = 1; ctx.stroke();
    }
    ctx.translate(pt[0], pt[1]); ctx.rotate(-now / 60); ctx.scale(z, z);
    const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 16); gl.addColorStop(0, 'rgba(160,255,220,.55)'); gl.addColorStop(1, 'rgba(160,255,220,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
    for (let n = 0; n < 3; n++) { ctx.rotate(2.094); ctx.strokeStyle = n ? '#6fffc8' : '#ffffff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 4 + n * 2.6, 0, 3.6); ctx.stroke(); }
  }
  ctx.restore();
}
function elFx(type, x, y, n = 0, dir = 1) {   // 원소 착탄 입자
  const R = Math.random; FX.el = FX.el || [];
  if (type === 'ember') for (let k = 0; k < n; k++) FX.el.push({ t: 0, type, x, y, vx: (R() - .5) * 12, vy: -(2 + R() * 9), l: 30 + R() * 30, s: 1.5 + R() * 2.5 });
  if (type === 'dust') for (let k = 0; k < n; k++) FX.el.push({ t: 0, type, x: x + (R() - .5) * 40, y, vx: (R() - .5) * 5, vy: -(1 + R() * 4), l: 40 + R() * 30, s: 6 + R() * 10, c: R() });
  if (type === 'rock') for (let k = 0; k < n; k++) FX.el.push({ t: 0, type, x: x + (R() - .5) * 30, y, vx: (R() - .5) * 9, vy: -(4 + R() * 7), l: 40 + R() * 20, s: 2 + R() * 3, r: R() * 6 });
  if (type === 'wave') FX.el.push({ t: 0, type, x, y, l: 44 });
  if (type === 'shock') FX.el.push({ t: 0, type, x, y, l: 26 });   // 파열탄 충격파 고리
  if (type === 'gust') { FX.el.push({ t: 0, type: 'swirl', x, y, l: 40, dir }); for (let k = 0; k < 26; k++) FX.el.push({ t: -R() * 18, type, x: x - dir * (80 + R() * 220), y: y - 20 - R() * 160, dir, l: 34 + R() * 20, w: 40 + R() * 90, v: 14 + R() * 12 }); }
}
// ----- 👑 보스 특수 능력 연출: 떠오르는 글자 + 능력마다 다른 빛 (고리 · 번개 · 얼음 · 촉수 · 그림자 이동 …) -----
const BOSS_AB = {
  '숲의 수호자': ['🌳 생명의 뿌리', '자기 차례마다 체력 5% 회복'], '모래 폭군': ['🌪️ 모래 폭풍', '자기 차례마다 다음 차례 바람을 강풍으로'], '유적의 뱀신': ['🐍 탈피', '체력이 절반 아래로 떨어지면 한 번 허물을 벗고 18% 회복 · 상태 이상 해제'],
  '빙하 거인': ['❄️ 빙결 오라', '2차례마다 다음 차례에 얼려서 이동 불가'], '화염 군주': ['🔥 업화', '자기 차례마다 모든 적 체력 -5%'], '늪지 마녀': ['🧙 저주의 흡수', '자기 차례마다 체력 6%를 빼앗아 회복'],
  '폭풍 전함': ['⚡ 낙뢰', '자기 차례마다 무작위 적에게 번개 (체력 -9%)'], '강철 거신': ['🗿 강철 장갑', '받는 피해 -20%'], '네온 군단장': ['🛡️ 드론 보호막', '3차례마다 최대 체력 10%의 보호막'],
  '심연의 포대': ['🕳️ 공허 흡수', '준 피해의 절반을 다음 차례에 회복'], '심해의 크라켄': ['🐙 촉수 속박', '2차례마다 붙잡아 다음 차례 이동력 -65%'], '별의 사신': ['🌙 그림자 이동', '2차례마다 다른 곳으로 순간이동'],
};
const BOSS_SIGD = {   // 💥 보스 전용 필살탄 (3차례마다) · 시작 화면 소개
  '숲의 수호자': ['🌿 세계수의 가시', '맞힌 피해의 절반만큼 회복'], '모래 폭군': ['🌪️ 사막 폭풍탄', '맞으면 모래에 파묻혀 다음 차례 이동력 -65%'], '유적의 뱀신': ['🐍 뱀신의 독니', '맞으면 3차례 동안 맹독'],
  '빙하 거인': ['❄️ 만년빙 핵', '맞으면 다음 차례 이동 불가'], '화염 군주': ['☀️ 태양의 불씨', '피해 ×1.35 화염 폭격'], '늪지 마녀': ['🧪 저주의 독약', '속박 + 맞힌 피해의 40% 회복'],
  '폭풍 전함': ['⚡ 천둥 어뢰', '맞으면 감전 (체력 -8% 추가)'], '강철 거신': ['🔨 거신의 철퇴', '피해 ×1.4 일격'], '네온 군단장': ['💠 오버로드 레이저', '맞히면 보호막 12% 충전'],
  '심연의 포대': ['🕳️ 사건의 지평선', '속박 + 맞힌 피해의 절반 회복'], '심해의 크라켄': ['🦑 크라켄의 먹물', '맞으면 먹물에 속박'], '별의 사신': ['🌙 사신의 낫', '맞힌 피해의 60% 회복'],
};
FX.bab = [];
function bossAbFx(list, t) {
  list.forEach((f, n) => {
    const q = t.players[f.i]; if (!q) return;
    if (f.hp != null) q.hp = f.hp; if (f.sh != null) q.sh = f.sh;
    const src = f.from != null ? t.players[f.from] : null, col = f.col || f.c || '#ffd36b', y0 = q.y;
    if (f.x != null) { FX.bab.push({ t: 0, l: 46, type: 'blinkOut', x: f.ox, y: t.terrain ? t.terrain[f.ox] : q.y, col }); q.x = f.x; q.y = (t.terrain ? t.terrain[f.x] : q.y) - (q.lift || 0); FX.bab.push({ t: -16, l: 50, type: 'blinkIn', x: q.x, y: q.y, col }); }
    setTimeout(() => FX.floats.push({ x: q.x, y: q.y - (q.boss ? 170 : 130), t: 0, txt: f.txt, big: false, c: f.c }), n * 260);
    const T = { heal: 'heal', shed: 'shed', sand: 'sand', freeze: 'freeze', burn: 'burn', drain: 'drain', bolt: 'bolt', shield: 'shield', grab: 'grab', bind: 'grab' }[f.fx];
    if (T) FX.bab.push({ t: -n * 15, l: T === 'bolt' ? 34 : 56, type: T, x: q.x, y: q.y - (q.boss ? 40 : 18), sx: src ? src.x : null, sy: src ? src.y - 50 : null, col, w: f.w });
    if (T === 'bolt') { FX.shake = Math.max(FX.shake, 9); FX.flash = Math.max(FX.flash, .25); SFX.boom && SFX.boom(q.x, .8); }
    if (T === 'burn') elFx('ember', q.x, y0 - 10, 16);
    if (T === 'sand') elFx('dust', q.x, y0, 18);
    if (T === 'shed' || T === 'heal') SFX.card && SFX.card(1);
  });
}
// ----- 💥 보스 필살탄: 탄 머리에 보스 색 기운 + 돌아가는 문양(보스마다 모양이 달라요) + 꼬리 입자 · 착탄하면 폭발 고리와 효과 글자 -----
const SIG_SHAPE = { grove: 'leaf', sand: 'swirl', serpent: 'fang', glacier: 'crystal', flame: 'sun', witch: 'skull', storm: 'bolt', steel: 'gear', neon: 'hex', abyss: 'void', kraken: 'tentacle', reaper: 'moon' };
function sigGlyph(k, r, t) {   // 탄 머리를 감싸는 문양 (원점 기준 · 반지름 r)
  const sh = SIG_SHAPE[k] || 'hex'; ctx.beginPath();
  if (sh === 'hex' || sh === 'gear') { const n = sh === 'gear' ? 8 : 6; for (let j = 0; j <= n * (sh === 'gear' ? 2 : 1); j++) { const a = j * Math.PI * 2 / (n * (sh === 'gear' ? 2 : 1)) + t, rr = sh === 'gear' && j % 2 ? r * .78 : r; j ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } }
  else if (sh === 'crystal') { for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + t; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); } ctx.moveTo(r * .6, 0); ctx.arc(0, 0, r * .6, 0, 7); }
  else if (sh === 'sun') { for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6 + t; ctx.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); } ctx.moveTo(r * .62, 0); ctx.arc(0, 0, r * .62, 0, 7); }
  else if (sh === 'moon') { ctx.arc(0, 0, r, t, t + Math.PI * 1.3); ctx.arc(r * .35 * Math.cos(t + 2.2), r * .35 * Math.sin(t + 2.2), r * .78, t + Math.PI * 1.3, t, true); }
  else if (sh === 'bolt') { for (let j = 0; j < 3; j++) { const a = j * Math.PI * 2 / 3 + t; ctx.moveTo(Math.cos(a) * r * .4, Math.sin(a) * r * .4); ctx.lineTo(Math.cos(a + .35) * r * .8, Math.sin(a + .35) * r * .8); ctx.lineTo(Math.cos(a - .1) * r * .85, Math.sin(a - .1) * r * .85); ctx.lineTo(Math.cos(a + .2) * r * 1.25, Math.sin(a + .2) * r * 1.25); } }
  else if (sh === 'leaf' || sh === 'fang' || sh === 'tentacle' || sh === 'swirl') { const n = sh === 'swirl' ? 3 : 4; for (let j = 0; j < n; j++) { const a = j * Math.PI * 2 / n + t; ctx.moveTo(Math.cos(a) * r * .3, Math.sin(a) * r * .3); ctx.quadraticCurveTo(Math.cos(a + .9) * r * 1.1, Math.sin(a + .9) * r * 1.1, Math.cos(a + (sh === 'fang' ? .25 : 1.5)) * r * (sh === 'fang' ? 1.3 : 1), Math.sin(a + (sh === 'fang' ? .25 : 1.5)) * r * (sh === 'fang' ? 1.3 : 1)); } }
  else if (sh === 'skull') { ctx.arc(0, -r * .1, r * .75, 0, 7); ctx.moveTo(-r * .25 + r * .18, -r * .15); ctx.arc(-r * .25, -r * .15, r * .18, 0, 7); ctx.moveTo(r * .25 + r * .18, -r * .15); ctx.arc(r * .25, -r * .15, r * .18, 0, 7); }
  else if (sh === 'void') { for (let j = 0; j < 3; j++) { ctx.moveTo(r * (1 - j * .28), 0); ctx.ellipse(0, 0, r * (1 - j * .28), r * (1 - j * .28) * .45, t * (j % 2 ? -1 : 1), 0, 7); } }
  ctx.stroke();
}
function drawBossSig(s, A, now) {
  const B = A.bsig, col = B.col || '#ffd36b', n = s.path.length;
  if (A.i < n) {
    const idx = Math.min(A.i, n - 1), pt = ptAt(s.path, idx), t = now / 260;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 1; j <= 14; j++) { const p0 = ptAt(s.path, idx - j * 2), f = 1 - j / 15; ctx.globalAlpha = .5 * f; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p0[0] + Math.sin(j * 1.7 + t) * 4 * Z, p0[1] + Math.cos(j * 1.3 + t) * 4 * Z, (2 + 6 * f) * Z, 0, 7); ctx.fill(); }   // 꼬리 입자
    ctx.globalAlpha = 1; const g = ctx.createRadialGradient(pt[0], pt[1], 2 * Z, pt[0], pt[1], 34 * Z); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(.25, rgba(col, .6)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], 34 * Z, 0, 7); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(pt[0], pt[1]); ctx.strokeStyle = col; ctx.lineWidth = 2.2 * Z; ctx.shadowColor = col; ctx.shadowBlur = 12 * Z; sigGlyph(B.k, 15 * Z, t); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = .9 * Z; sigGlyph(B.k, 15 * Z, t);
    ctx.font = `${Math.round(13 * Z)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowBlur = 0; ctx.fillText(B.icon || '💥', 0, 1 * Z); ctx.restore();
  } else if (!A.bsigDone) {   // 착탄: 보스 색 고리 + 효과 글자
    A.bsigDone = true; const ip = s.path[n - 1];
    FX.bab.push({ t: 0, l: 40, type: 'shield', x: ip[0], y: ip[1], col }, { t: -6, l: 50, type: 'heal', x: ip[0], y: ip[1] - 20, col });
    FX.shake = Math.max(FX.shake, 10); FX.flash = Math.max(FX.flash, .2);
    (B.fx || []).forEach((f, k) => setTimeout(() => { const q = st && st.players && st.players[f.i]; if (q) FX.floats.push({ x: q.x, y: q.y - (q.boss ? 170 : 130), t: 0, txt: f.txt, big: false, c: f.heal ? '#7dffb5' : col }); }, 250 + k * 280));
  }
}
function drawBossAbFx() {
  if (!FX.bab.length) return;
  ctx.save();
  FX.bab = FX.bab.filter(f => {
    f.t += FS; if (f.t < 0) return true; if (f.t >= f.l) return false;
    const u = f.t / f.l, e = 1 - Math.pow(1 - u, 3), al = Math.min(1, (1 - u) * 1.6), c = f.col;
    ctx.globalAlpha = al; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 3; ctx.shadowColor = c; ctx.shadowBlur = 14;
    if (f.type === 'heal' || f.type === 'shed') {   // 위로 올라가는 빛 입자 + 퍼지는 고리
      ctx.beginPath(); ctx.ellipse(f.x, f.y + 30, 30 + e * 90, 10 + e * 26, 0, 0, 7); ctx.stroke();
      for (let k = 0; k < 10; k++) { const a = k * .628 + f.t * .05, r = 40 + (k % 3) * 18; ctx.globalAlpha = al * .9; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y + 30 - e * (80 + (k % 4) * 20), 3.2, 0, 7); ctx.fillStyle = f.type === 'shed' ? '#fff3b0' : '#9dffc4'; ctx.fill(); }
      if (f.type === 'shed') { ctx.globalAlpha = al * .5; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(f.x, f.y, 50 + e * 120 + k * 22, 0, 7); ctx.stroke(); } }
    } else if (f.type === 'freeze') {   // 얼음 결정이 둘러싸요
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + u * .6, r = 70 - e * 34; ctx.save(); ctx.translate(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * .6); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(4, 0); ctx.lineTo(0, 10); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fillStyle = '#e6f8ff'; ctx.fill(); ctx.restore(); }
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, 30 + e * 30, 0, 7); ctx.stroke();
    } else if (f.type === 'burn') {   // 발밑에서 치솟는 불꽃 고리
      ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y + 14, 20 + e * 60, 6 + e * 14, 0, 0, 7); ctx.stroke();
    } else if (f.type === 'drain' && f.sx != null) {   // 대상에서 보스로 빨려 가는 독빛 구슬
      for (let k = 0; k < 6; k++) { const v = Math.min(1, Math.max(0, e * 1.3 - k * .06)), x = f.x + (f.sx - f.x) * v, y = f.y + (f.sy - f.y) * v - Math.sin(v * Math.PI) * 90; ctx.beginPath(); ctx.arc(x, y, 6 - k * .7, 0, 7); ctx.fill(); }
    } else if (f.type === 'bolt') {   // 하늘에서 내리치는 번개
      const top = f.y - 900, R = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(Math.floor(f.t / 3) + 7); ctx.lineWidth = 5 * (1 - u) + 1.5; ctx.strokeStyle = '#eaffff'; ctx.beginPath(); ctx.moveTo(f.x + (R() - .5) * 60, top);
      for (let k = 1; k <= 10; k++) ctx.lineTo(f.x + (R() - .5) * 70 * (1 - k / 10), top + (f.y - top) * k / 10); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(f.x, f.y + 10, 20 + e * 70, 0, 7); ctx.stroke();
    } else if (f.type === 'shield') {   // 육각 보호막이 펼쳐져요
      ctx.lineWidth = 2.5; const r = 40 + e * 70; ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; k ? ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r) : ctx.moveTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r); } ctx.stroke(); ctx.globalAlpha = al * .15; ctx.fill();
    } else if (f.type === 'grab') {   // 땅에서 솟아 감는 촉수
      ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = '#ff7a8e'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(f.x + s * 46, f.y + 30); ctx.quadraticCurveTo(f.x + s * (60 - e * 30), f.y - 40 * e, f.x + s * (12 + 20 * (1 - e)), f.y - 30 * e); ctx.stroke(); }
    } else if (f.type === 'sand') {   // 회오리 모래 띠
      ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(f.x, f.y - k * 24, 30 + k * 16 + e * 30, 8 + k * 3, 0, f.t * .2 + k, f.t * .2 + k + 4.2); ctx.stroke(); }
    } else if (f.type === 'blinkOut' || f.type === 'blinkIn') {   // 그림자로 녹아 사라지고 · 나타나요
      const g2 = f.type === 'blinkOut' ? e : 1 - e; ctx.globalAlpha = al * .8; ctx.fillStyle = '#12051c'; ctx.beginPath(); ctx.ellipse(f.x, f.y - 30, 60 * (1 - g2 * .6) + 10, 70 * (1 - g2) + 6, 0, 0, 7); ctx.fill();
      ctx.lineWidth = 2; for (let k = 0; k < 8; k++) { const a = k * .785 + f.t * .08, r = 30 + g2 * 80; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y - 30 + Math.sin(a) * r * .7, 3, 0, 7); ctx.fill(); }
    }
    return true;
  });
  ctx.restore();
}
function drawElemFx() {
  if (!FX.el || !FX.el.length) return;
  ctx.save();
  FX.el = FX.el.filter(f => {
    f.t += FS; if (f.t >= f.l) return false; if (f.t < 0) return true;
    const u = f.t / f.l;
    if (f.type === 'ember') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,${(220 - 150 * u) | 0},60,${1 - u})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.s * Z * (1 - u * .5), 0, 7); ctx.fill(); f.x += f.vx * FS; f.y += f.vy * FS; f.vy += .35 * FS; f.vx *= Math.pow(.97, FS); }
    else if (f.type === 'dust') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(${150 + f.c * 50 | 0},${110 + f.c * 40 | 0},${70 + f.c * 30 | 0},${.45 * (1 - u)})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.s * Z * (.6 + u), 0, 7); ctx.fill(); f.x += f.vx * FS; f.y += f.vy * FS; f.vx *= Math.pow(.95, FS); f.vy *= Math.pow(.95, FS); }
    else if (f.type === 'shock') { ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = (2 + 10 * (1 - u)) * Z; ctx.strokeStyle = `rgba(255,${(210 - 120 * u) | 0},130,${.85 * (1 - u)})`; ctx.beginPath(); ctx.arc(f.x, f.y, 20 + 110 * (1 - (1 - u) * (1 - u)), 0, 7); ctx.stroke(); }
    else if (f.type === 'rock') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#7a5226'; ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.r + f.t * .2); ctx.fillRect(-f.s * Z, -f.s * Z, 2 * f.s * Z, 1.6 * f.s * Z); ctx.restore(); f.x += f.vx * FS; f.y += f.vy * FS; f.vy += .45 * FS; }
    else if (f.type === 'wave') {   // 💧 해일: 착탄 지점에서 양옆으로 물결 벽이 퍼져요 (밀어내는 범위 210px 까지)
      const r = 20 + 200 * (1 - (1 - u) * (1 - u)), h = 60 * Math.sin(Math.min(1, u * 1.6) * Math.PI) + 8;
      ctx.globalCompositeOperation = 'lighter';
      [-1, 1].forEach(d => {
        const wx = f.x + d * r, g = ctx.createLinearGradient(0, f.y - h, 0, f.y); g.addColorStop(0, `rgba(220,248,255,${.85 * (1 - u)})`); g.addColorStop(1, `rgba(40,150,255,${.45 * (1 - u)})`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(wx - d * 46, f.y); ctx.quadraticCurveTo(wx - d * 20, f.y - h * 1.05, wx + d * 4, f.y - h * .7); ctx.quadraticCurveTo(wx + d * 10, f.y - h * .35, wx + d * 16, f.y); ctx.closePath(); ctx.fill();
      });
      if (Math.random() < .6) [-1, 1].forEach(d => FX.water.push({ x: f.x + d * r, y: f.y - h * .7, vx: d * (2 + Math.random() * 4), vy: -(1 + Math.random() * 4), t: 0, l: 20 + Math.random() * 14, s: 2 + Math.random() * 3 }));
    }
    else if (f.type === 'swirl') {   // 🌪️ 착탄 자리에 회오리
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let n = 0; n < 5; n++) { const rr2 = (14 + n * 12) * (1 + u * .8), a0 = f.t * .35 * (1 + n * .15) * f.dir; ctx.strokeStyle = `rgba(${n % 2 ? 230 : 110},255,${n % 2 ? 246 : 200},${.75 * (1 - u)})`; ctx.lineWidth = 3 * Z * (1 - u * .6); ctx.beginPath(); ctx.ellipse(f.x, f.y - 30 - n * 16 * (1 + u), rr2, rr2 * .32, 0, a0, a0 + 3.8); ctx.stroke(); }
    }
    else if (f.type === 'gust') {   // 🌪️ 바람이 날아간 방향으로 휙 지나가는 바람 줄기
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const x = f.x + f.dir * f.v * f.t, al = Math.sin(u * Math.PI) * .7;
      ctx.strokeStyle = `rgba(200,255,235,${al})`; ctx.lineWidth = 2.2 * Z; ctx.beginPath(); ctx.moveTo(x, f.y); ctx.quadraticCurveTo(x - f.dir * f.w * .5, f.y - 6, x - f.dir * f.w, f.y + 2); ctx.stroke();
    }
    return true;
  });
  ctx.restore();
}
function elemImpact(A, s) {
  const [x, y] = s.impact, k = A.kind;
  if (k === 'efire') {
    if (s.frag) { spawnBoom(x, y, .75); elFx('ember', x, y, 12); FX.shake = Math.max(FX.shake, 4); }   // 불꽃 파편: 작은 폭발
    else { spawnBoom(x, y, 2.3); spawnBoom(x, y - 12, 1.2); elFx('ember', x, y, 40); FX.shake = Math.max(FX.shake, 13); FX.flash = Math.max(FX.flash, .2); }
  } else if (k === 'ewater') {
    waterBurst(x, y); waterBurst(x, y - 10); spawnBoom(x, y, .6); elFx('wave', x, y); FX.shake = Math.max(FX.shake, 8);
    if (A.el && A.el.push && A.el.push.moves.length) A.elt = 0;
  } else if (k === 'eearth') {
    spawnBoom(x, y, .6); elFx('dust', x, y, 22); elFx('rock', x, y, 14); FX.shake = Math.max(FX.shake, 10);
    if (A.el && A.el.mound) { A.elt = 0; A.elT0 = st.terrain; }
  } else if (k === 'ewind') {
    spawnBoom(x, y, 1.1); elFx('gust', x, y, 0, 1); elFx('gust', x, y, 0, -1); elFx('dust', x, y, 18); FX.shake = Math.max(FX.shake, 7);
    FX.floats.push({ x, y: y - 150, t: 0, txt: '🌪️ 회오리!', big: true });
  }
}
function elemPost(A) {   // 착탄 뒤 연출: 흙더미가 솟아오르고, 해일에 탱크가 밀려나요
  const u = clamp(A.elt / EL_FR, 0, 1);
  if (A.el.mound && A.elT0 && A.pending && A.pending.terrain) {
    const m = A.el.mound, T0 = A.elT0, T1 = A.pending.terrain, e = 1 - Math.pow(1 - clamp(u / .8, 0, 1), 3), arr = T0.slice();
    for (let x = Math.max(0, m.cx - m.r - 2); x <= Math.min(W - 1, m.cx + m.r + 2); x++) arr[x] = T0[x] + (T1[x] - T0[x]) * e;
    st.terrain = arr;
    if (u < .8) { elFx('dust', m.cx + (Math.random() - .5) * m.r * 1.6, arr[m.cx] + 10, 1); FX.shake = Math.max(FX.shake, 3); }
  }
  if (A.el.push && u < .85) FX.shake = Math.max(FX.shake, 2);
}
function elemPull() {   // 밀려나는 탱크 · 흙더미 위 탱크의 화면 위치
  const A = anim; if (!A || !A.el || A.elt == null || !st) return;
  const u = clamp(A.elt / EL_FR, 0, 1), e = 1 - Math.pow(1 - u, 3);
  if (A.el.push) A.el.push.moves.forEach(mv => {
    const x = mv.x0 + (mv.x1 - mv.x0) * e;
    vis[mv.i] = { x, y: st.terrain[clamp(Math.round(x), 0, W - 1)] - Math.sin(u * Math.PI) * 14 };
    if (u < .9 && Math.random() < .5) FX.water.push({ x, y: vis[mv.i].y + 4, vx: -Math.sign(mv.x1 - mv.x0) * (1 + Math.random() * 3), vy: -(1 + Math.random() * 3), t: 0, l: 18, s: 2 + Math.random() * 2 });
  });
  if (A.el.mound) { const m = A.el.mound; st.players.forEach((p, i) => { if (p.on && Math.abs(p.x - m.cx) <= m.r + 2 && vis[i]) vis[i] = { x: vis[i].x, y: st.terrain[clamp(Math.round(vis[i].x), 0, W - 1)] }; }); }
}
function spawnBoom(x, y, n = 1, red = false) {
  const R = Math.random;
  FX.booms.push({ x, y, t: 0, n, red,
    sparks: Array.from({ length: Math.round(24 * n) }, () => ({ a: R() * 6.283, v: (2 + R() * 5) * Math.sqrt(n), l: 18 + R() * 22 })),
    debris: Array.from({ length: red ? 0 : Math.round(10 * n) }, () => ({ a: -Math.PI * (.12 + R() * .76), v: 2.5 + R() * 5, s: 2 + R() * 3.2, r: R() * 6, w: (R() - .5) * .5, c: R() })),
    smoke: Array.from({ length: 7 }, () => ({ dx: (R() - .5) * 44 * n, v: .3 + R() * .6, s: 10 + R() * 14, d: R() * 8 })) });
  FX.shake = Math.max(FX.shake, (red ? 4 : 8) * n); FX.flash = Math.max(FX.flash, (red ? .12 : .2) * n);
}
// ----- 탱크 파괴: 그 자리에서 연쇄 폭발 + 파편 + 불타는 잔해, 내 탱크면 패배 연출 -----
function later(frames, fn) { FX.later.push({ t: frames, fn }); }
let endShown = false;
function resetDeathFx() { endShown = false; hideVictory(); dying.clear(); FX.later = []; FX.chunks = []; FX.wrecks = []; FX.rises = []; hideDefeat(); }
// ----- 증강 선택 화면 -----
const augGroups = ids => { const m = new Map(); (ids || []).forEach(id => m.set(id, (m.get(id) || 0) + 1)); return [...m].filter(([id]) => FAUG.byId[id]).map(([id, n]) => [id, FAUG.levelOf(ids, id)]); };   // [[증강 id, 단계]…] — 같은 증강은 한 칸으로 묶고 단계로 보여줘요
const lvCap = () => (augState && augState.cap) || (st && st.adv ? FAUG.LV_EXT : FAUG.LV_MAX);   // 🗺️ 어드벤처는 Lv.5 까지
const lvStars = n => { const c = Math.max(lvCap(), n); return '★'.repeat(Math.min(n, 3)) + (n > 3 ? '<i class="st5">' + '★'.repeat(n - 3) + '</i>' : '') + '☆'.repeat(Math.max(0, c - n)); };
const LV_SUP = ['', '', '²', '³'];
const augHl = s => String(s).split(/(×?[+\-]?\d+(?:\.\d+)?(?:%p|%)?)/).map((t, k) => k % 2 ? '<b class="n">' + esc(t) + '</b>' : esc(t)).join('');   // 설명 속 숫자를 강조
const augAmp = () => (st && st.mode === 'glitch' ? FAUG.GL_AMP : 1);   // ⚠ 시스템:오류: 증강 수치 폭주
function openAug(m) {
  SFX.card(3);   // 카드가 샥샥샥
  if (anim) return setTimeout(() => openAug(m), 200);   // 순서 정하기 연출이 끝난 뒤에 띄워요
  hideRank();
  augState = { cap: m.cap || 0, rr: m.rr | 0, glx: m.glx || null, offers: m.offers, lvs: m.lvs || [], picked: null, end: performance.now() + m.left, total: m.left, n: m.n || 0, who: m.who || [], why: m.why };
  const allCurse = m.why === 'chaos' && m.offers.length && m.offers.every(id => FAUG.byId[id] && FAUG.byId[id].curse);
  $('aug').querySelector('.ah span').textContent = m.why === 'chaos' ? (allCurse ? `😈 ${m.round || ''}번째 카오스 · 전부 저주! 그나마 나은 걸 골라요` : `🃏 ${m.round || ''}번째 카오스 · 증강 선택 (저주 주의!)`) : m.why === 'hit' ? '피해 보상 · 증강 선택' : m.why === 'crate' ? '📦 보급 증강 · 하나를 골라요' : '증강 선택';
  const gl = st && st.mode === 'glitch'; $('aug').classList.toggle('glitch', gl); if (gl) $('aug').querySelector('.ah span').textContent = '⚠ AUGMENT.EXE 오류 · 수치 폭주 ×' + FAUG.GL_AMP;
  $('aug').hidden = false; renderAug(); renderOwn();
  if (gl) glAugJitter();
  clearInterval(augTick); augTick = setInterval(tickAug, 100); tickAug();
}
function glAugJitter() {   // 증강 설명의 숫자가 가끔 깨진 글자로 지지직 바뀌었다가 돌아와요
  clearInterval(glAugJitter.t);
  const glyph = '█▓▒░#%&@$?!∆Ξ¥§', rnd = () => glyph[Math.floor(Math.random() * glyph.length)];
  glAugJitter.t = setInterval(() => {
    if ($('aug').hidden || !$('aug').classList.contains('glitch')) return clearInterval(glAugJitter.t);
    if (Math.random() < .3) {   // 카드 하나가 순간 다른 증강(이름·아이콘·등급)으로 깨져 보였다가 돌아와요 (실제 선택지는 그대로)
      const cards = [...$('acards').querySelectorAll('.acard:not(.sel):not(.gswap)')], c = cards[Math.floor(Math.random() * cards.length)];
      if (c) {
        const pool = FAUG.POOL.filter(a => !a.curse), o = pool[Math.floor(Math.random() * pool.length)], ic = c.querySelector('.ic span'), an = c.querySelector('.an'), rk = c.querySelector('.rk');
        const keep = [ic && ic.textContent, an && an.textContent, rk && rk.textContent];
        if (ic) ic.textContent = o.icon; if (an) an.textContent = Math.random() < .5 ? o.name : o.name.replace(/./g, ch => (Math.random() < .4 ? rnd() : ch)); if (rk) rk.textContent = ['ERR', 'NULL', '???', '0x1F'][Math.floor(Math.random() * 4)];
        c.classList.add('gswap');
        setTimeout(() => { if (ic) ic.textContent = keep[0]; if (an) an.textContent = keep[1]; if (rk) rk.textContent = keep[2]; c.classList.remove('gswap'); }, 110 + Math.random() * 170);
      }
    }
    const cards = [...$('acards').querySelectorAll('.acard')]; if (!cards.length) return;
    const card = cards[Math.floor(Math.random() * cards.length)], roll = Math.random();
    if (roll < .22) {   // 이름이 깨진 글자로
      const an = card.querySelector('.an'); if (!an || an.dataset.o) return; an.dataset.o = an.textContent;
      an.textContent = Math.random() < .3 ? ['ERR_0x' + (Math.random() * 4096 | 0).toString(16).toUpperCase(), 'NULL', '???', 'UNDEFINED', 'OVERFLOW'][Math.random() * 5 | 0] : [...an.dataset.o].map(c => (Math.random() < .45 ? rnd() : c)).join('');
      setTimeout(() => { an.textContent = an.dataset.o; delete an.dataset.o; }, 110 + Math.random() * 180); return;
    }
    if (roll < .36) {   // 아이콘이 엉뚱한 걸로
      const ic = card.querySelector('.ic span'); if (!ic || ic.dataset.o) return; ic.dataset.o = ic.textContent;
      ic.textContent = ['👾', '💀', '⚠️', '🧬', '☢️', '🌀', '❌', '🔣'][Math.random() * 8 | 0];
      setTimeout(() => { ic.textContent = ic.dataset.o; delete ic.dataset.o; }, 90 + Math.random() * 140); return;
    }
    if (roll < .42) { card.classList.remove('tear'); void card.offsetWidth; card.classList.add('tear'); setTimeout(() => card.classList.remove('tear'), 260); return; }   // 카드가 가로로 찢어졌다 붙어요
    const lis = [...card.querySelectorAll('.ad li, .bug')]; if (!lis.length) return;
    const li = lis[Math.floor(Math.random() * lis.length)];
    if (li.dataset.o) return; li.dataset.o = li.innerHTML;
    li.innerHTML = Math.random() < .35 ? li.innerHTML.replace(/\d+(\.\d+)?/g, () => String(Math.random() < .5 ? (Math.random() * 99).toFixed(1) : Math.floor(Math.random() * 999))) : li.innerHTML.replace(/(>[^<]*)/g, m => m.replace(/[0-9.×+]/g, c => (Math.random() < .6 ? rnd() : c)));   // 가끔 말도 안 되는 숫자로 튀어요
    li.classList.add('gx');
    setTimeout(() => { if (li.dataset.o) { li.innerHTML = li.dataset.o; delete li.dataset.o; li.classList.remove('gx'); } }, 90 + Math.random() * 160);
  }, 220);
}
function renderAug() {   // 카드는 한 번만 만들어요 (고른 뒤에 다시 만들지 않아서 깜빡이지 않아요)
  if (!augState) return;
  const R = FAUG.RARITY; let top = -1;
  $('acards').innerHTML = augState.offers.map((id, n) => {
    const a = FAUG.byId[id] || { icon: '❔', name: id, desc: '', tank: null }, sp = a.tank !== null, lv = a.curse ? 0 : Math.max(1, Math.min(lvCap(), (augState.lvs && augState.lvs[n]) | 0 || 1));   // lv: 이 카드를 고르면 되는 단계 (2 이상이면 강화)
    const ri = Math.max(0, R.findIndex(r => r.id === (a.rarity || 'common'))); top = Math.max(top, ri);
    const sparks = ri >= 2 && ri <= 3 ? Array.from({ length: ri === 3 ? 8 : 4 }, () => `<u class="sp" style="--x:${(8 + Math.random() * 84).toFixed(0)}%;--s:${(2 + Math.random() * 3).toFixed(1)}px;--d:${(1.8 + Math.random() * 1.8).toFixed(1)}s;--dl:${(Math.random() * 2).toFixed(1)}s;--h:${(50 + Math.random() * 70).toFixed(0)}px"></u>`).join('') : '';
    return `<button class="acard r${ri}${sp ? ' sp' : ''}${lv >= 2 ? ' lv' + Math.min(3, lv) : ''}${lv >= 4 ? ' tr' : ''}" data-id="${id}" style="--i:${n}">${sparks}${lv >= 2 ? '<span class="nr"></span>' : ''}<span class="ak">${n + 1}</span><span class="rk">${R[ri].name}</span><span class="ic"><span>${a.icon}</span></span><span class="an">${esc(a.name)}</span><span class="atr"><span class="at">${sp ? esc((TN[a.tank] || a.tank) + ' 전용') : '공통'}</span>${a.long ? '<span class="at lg">⏳ 장기전</span>' : a.wave ? '<span class="at wv">🌊 웨이브</span>' : ''}${lv ? `<span class="lvt${lv > 1 ? ' up' : ''}">${lv > 1 ? '⬆ 강화 ' : ''}${lvStars(lv)} Lv.${lv}${lv >= lvCap() ? ' MAX' : lv >= 4 ? ' 초월' : ''}</span>` : ''}</span><ul class="ad">${String(lv ? FAUG.describe(id, lv, augAmp()) : a.desc).split(' · ').map(t => '<li' + (t.startsWith('✨') ? ' class="b3"' : '') + '>' + augHl(t) + '</li>').join('')}</ul>${lv >= 2 && !augState.glx ? `<div class="acur">지금 Lv.${lv - 1} · ${esc(FAUG.describe(id, lv - 1, augAmp()))}</div>` : ''}${augState.glx && augState.glx[n] ? `<div class="bug">👾 BUG: ${augHl(FAUG.describeMods(augState.glx[n]))}</div>` : ''}<em class="pk">✔ 선택!</em></button>`;
  }).join('');
  $('acards').querySelectorAll('.acard').forEach(b => {
    const subs = FAUG.SUBS[b.dataset.id];
    if (subs) {   // 🔮 원소 각인: 카드 안의 원소 칩을 눌러 골라요 (카드만 두 번 누르면 무작위)
      const ul = b.querySelector('.ad'); if (ul) ul.outerHTML = `<div class="elp"><div class="elh">원소를 골라요</div><div class="elc">${subs.map(k => { const s2 = FAUG.byId[k]; return `<span class="elb" role="button" data-sub="${k}" title="${esc(s2.desc)}"><i>${s2.icon}</i><b>${esc(s2.name.split('· ')[1] || s2.name)}</b></span>`; }).join('')}</div><div class="eld"></div></div>`;
      b.querySelectorAll('.elb').forEach(c => { c.onclick = e => { e.stopPropagation(); pickAug(b.dataset.id, c.dataset.sub); }; c.onmouseenter = () => { const d = b.querySelector('.eld'); if (d) d.textContent = FAUG.byId[c.dataset.sub].desc; }; });
      b.onclick = () => { if (b.dataset.ask) return pickAug(b.dataset.id); b.dataset.ask = '1'; b.classList.add('elask'); const d = b.querySelector('.eld'); if (d) d.textContent = '원소를 눌러 골라요 (카드를 한 번 더 누르면 무작위)'; };
    } else b.onclick = () => pickAug(b.dataset.id);
  });
  const g = $('aglow'); g.dataset.r = Math.max(0, top); g.style.setProperty('--gc', top >= 0 ? R[top].color : '#7c9bff'); g.style.opacity = top >= 0 ? '' : '.5';
  markAug(); updAug(); augExtra();
}
function augExtra() {   // 🎲 다시 뽑기 버튼 · 지금 내 능력치 요약
  const b = $('areroll'), ok = augState && augState.rr > 0 && !augState.picked && !augState.draft;
  b.hidden = !(augState && (augState.rr > 0 || augState.rrUsed)) || !!augState.draft; b.disabled = !ok; b.querySelector('b').textContent = augState ? `${augState.rr}회` : '';
  const p = st && st.players && me >= 0 ? st.players[me] : null, box = $('astat');
  if (!p || !p.aug || !p.aug.length || (st && st.mode === 'glitch')) { box.innerHTML = ''; return; }
  const m = FAUG.calc(p.aug), x = v => '×' + (Math.round(v * 100) / 100), it = [];
  it.push(['❤️', '체력', `${Math.round(p.hp)}/${p.maxHp || '?'}`]);
  if (Math.abs(m.dmg - 1) > .005) it.push(['💥', '피해', x(m.dmg)]);
  if (Math.abs(m.taken - 1) > .005) it.push(['🛡️', '받는 피해', x(m.taken)]);
  if (Math.abs(m.rad - 1) > .005) it.push(['◎', '범위', x(m.rad)]);
  if (m.regen) it.push(['🔧', '턴 회복', '+' + m.regen]);
  if (m.bossDmg > 1.005) it.push(['🗡️', '보스 피해', x(m.bossDmg)]);
  if (m.bossTaken < .995) it.push(['🏰', '보스에게 받는', x(m.bossTaken)]);
  if (m.killHeal) it.push(['🩸', '처치 회복', '+' + m.killHeal]);
  box.innerHTML = '<span class="sh">내 능력치</span>' + it.map(([i, n, v]) => `<span><em>${i}</em>${n} <b>${v}</b></span>`).join('');
}
function rerollAug() { if (!augState || augState.picked || !(augState.rr > 0) || augState.draft) return; augState.rr--; augState.rrUsed = true; augExtra(); sendMsg({ type: 'augRe' }); }
function markAug() {   // 고른 카드는 커지고, 나머지는 흐려져요
  const d = augState && augState.draft;
  if (d) {   // 드래프트: 가져간 카드는 가져간 사람 이름표가 붙어요 (내가 가져간 카드는 커지고, 상대가 가져간 카드는 흐려져요)
    $('acards').querySelectorAll('.acard').forEach(b => {
      const by = d.taken[b.dataset.id], has = by !== undefined;
      b.classList.toggle('sel', has && by === me); b.classList.toggle('off', has && by !== me);
      let t = b.querySelector('.tkb');
      if (has && !t) { t = document.createElement('span'); t.className = 'tkb'; b.appendChild(t); }
      if (t) { const q = st && st.players && st.players[by]; t.textContent = `${q && q.icon ? q.icon + ' ' : ''}${by === me ? '내 카드' : q ? q.name : 'P' + (by + 1)}`; t.style.setProperty('--tc', pc(by)); }
    });
    return;
  }
  $('acards').querySelectorAll('.acard').forEach(b => { const sel = augState && augState.picked === b.dataset.id; b.classList.toggle('sel', !!sel); b.classList.toggle('off', !!(augState && augState.picked && !sel)); });
}
function renderOwn() {   // 지금까지 모은 내 증강
  const box = $('aown'), p = st && st.players && me >= 0 ? st.players[me] : null, R = FAUG.RARITY;
  box.innerHTML = p && p.aug ? augGroups(p.aug).map(([id, n]) => { const a = FAUG.byId[id], r = R.find(x => x.id === (a.rarity || 'common')) || R[0]; return `<i style="--rc:${r.color}" class="${n >= lvCap() ? 'mx' : ''}${n >= 4 ? ' tr' : ''}" title="${esc(a.name + (a.curse ? '' : ' Lv.' + n))}">${a.icon}${n > 1 ? `<b>${n}</b>` : ''}</i>`; }).join('') : '';
}
function updAug() {
  if (!augState) return;
  const d = augState.draft;
  if (d) {
    const nm = i => i === me ? '나' : st && st.players && st.players[i] ? st.players[i].name : 'P' + (i + 1), left = d.order.filter(i => !Object.values(d.taken).includes(i));
    $('await').textContent = d.turn === -1 ? '' : d.turn === me && !augState.picked ? '내 차례예요 · 카드 하나를 가져가세요' + (matchMedia('(hover:hover)').matches ? ' (1~' + augState.offers.length + ' 키로도 선택)' : '') : d.turn === me ? '' : `${nm(d.turn)}님이 고르는 중… ${left.length > 1 ? '(다음은 내 차례)' : ''}`;
    $('apl').innerHTML = d.order.map(i => { const q = st && st.players && st.players[i], done = Object.values(d.taken).includes(i); return q ? `<span class="pl${done ? ' dn' : ''}" style="--c:${pc(i)}">${d.turn === i ? '▶ ' : ''}${esc(q.icon || '')} ${i === me ? '나' : esc(q.name)} <em>${done ? '✔' : '…'}</em></span>` : ''; }).join('');
    return;
  }
  const total = augState.n || (st && st.players ? st.players.filter(p => p.on && p.hp > 0).length : 0), keys = matchMedia('(hover:hover)').matches;
  const wn = (augState.who || []).map(i => st && st.players && st.players[i] ? st.players[i].name : '').filter(Boolean).join(', ');
  $('await').textContent = !augState.offers.length ? (wn ? `${wn}님이 증강을 고르는 중…` : '다른 플레이어가 고르는 중…') : augState.picked ? `다른 플레이어를 기다리는 중 (${augGot.size}/${total})` : '증강 하나를 골라주세요' + (keys ? ' (1~' + augState.offers.length + ' 키로도 선택)' : '');
  $('apl').innerHTML = st && st.players && (augState.who || []).length > 1 ? augState.who.map(i => { const q = st.players[i]; return q ? `<span class="pl${augGot.has(i) ? ' dn' : ''}" style="--c:${pc(i)}">${esc(q.icon || '')} ${i === me ? '나' : esc(q.name)} <em>${augGot.has(i) ? '✔' : '…'}</em></span>` : ''; }).join('') : '';   // 누가 골랐는지
}
function tickAug() {
  if (!augState) return;
  const left = Math.max(0, augState.end - performance.now()), f = left / augState.total, sec = Math.ceil(left / 1000), tm = $('atm');
  $('aring').style.strokeDashoffset = 100 * (1 - f); $('aleft').textContent = sec;
  tm.dataset.lv = f > .5 ? 0 : f > .25 ? 1 : 2; tm.classList.toggle('urg', left > 0 && sec <= 3 && !augState.picked);   // 3초 남으면 두근두근
}
function pickAug(id, sub) {
  if (!augState || augState.picked || !augState.offers.includes(id)) return;
  const d = augState.draft;
  if (d) {   // 드래프트: 내 차례에 아직 안 가져간 카드만 고를 수 있어요
    if (d.turn !== me || id in d.taken) return;
    augState.picked = id; sendMsg({ type: 'draftpick', id }); updAug();
    try { navigator.vibrate && navigator.vibrate(20); } catch (e) {}
    return;
  }
  augState.picked = id; if (me >= 0) augGot.add(me); sendMsg({ type: 'aug', id: sub && FAUG.byId[sub] && FAUG.byId[sub].sub === id ? sub : id }); if (sub) { const cb = document.querySelector(`#acards .acard[data-id="${id}"] .elb[data-sub="${sub}"]`); if (cb) cb.classList.add('on'); } SFX.stamp(); markAug(); updAug(); augExtra(); $('atm').classList.remove('urg');
  const a = FAUG.byId[id]; try { navigator.vibrate && navigator.vibrate(a && a.rarity === 'legendary' ? [30, 40, 70] : 20); } catch (e) {}
}
addEventListener('keydown', e => {   // 숫자 키로 증강 선택
  if (!augState || augState.picked || $('aug').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n && augState.offers[+n[1] - 1]) { e.preventDefault(); pickAug(augState.offers[+n[1] - 1]); }
});
addEventListener('keydown', e => { if (e.code === 'KeyR' && augState && !$('aug').hidden && !e.ctrlKey && !e.metaKey) { e.preventDefault(); rerollAug(); } });
setTimeout(() => { const b = document.getElementById('areroll'); if (b) b.onclick = rerollAug; }, 0);
function openDraft(m) {   // 미러전 드래프트: 모두 같은 후보를 보고 번갈아 한 장씩 가져가요
  if (anim) return setTimeout(() => openDraft(m), 200);
  hideRank();
  augState = { offers: m.pool, lvs: m.lvs || [], picked: null, end: performance.now() + m.left, total: m.left, n: m.n || 0, who: m.order, why: m.why, draft: { taken: { ...m.taken }, turn: m.turn, order: m.order } };
  $('aug').querySelector('.ah span').textContent = m.why === 'hit' ? '🪞 드래프트 · 피해 보상' : '🪞 드래프트 · 같은 후보를 번갈아 가져가요';
  $('aug').hidden = false; renderAug(); renderOwn();
  clearInterval(augTick); augTick = setInterval(tickAug, 100); tickAug();
}
function draftPicked(m) {
  const d = augState && augState.draft; if (!d) return;
  d.taken[m.id] = m.by; d.turn = m.turn;
  if (m.by === me) augState.picked = m.id;
  if (m.turn !== -1) { augState.end = performance.now() + m.left; augState.total = m.left; }
  markAug(); updAug(); tickAug();
  if (m.by !== me) try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
}
function closeAug() { clearInterval(augTick); augState = null; const e = $('aug'); if (e) e.hidden = true; }
// ----- 카오스 서든데스: 강제 증강 룰렛 (모두의 슬롯이 돌다가 하나씩 멈춰요 · 저주는 분홍색으로 흔들려요) -----
let chaosRaf = 0, chaosT = [];
function showChaos(m) {
  const box = $('chaos'), ids = Object.keys(m.picks).map(Number).sort((a, b) => (b === me) - (a === me) || a - b);
  cancelAnimationFrame(chaosRaf); chaosT.forEach(clearTimeout); chaosT = [];
  box.querySelector('.cs').textContent = `${m.round}번째 카오스 · 모두에게 무작위 증강 1개! (저주도 나와요)`;
  const g = box.querySelector('.cg'); g.style.setProperty('--n', Math.min(ids.length, 3));
  const pool = FAUG.POOL.map(a => a.icon), nameOf = i => st && st.players && st.players[i] ? st.players[i].name : 'P' + (i + 1);
  g.innerHTML = ids.map((i, k) => `<div class="cc${i === me ? ' me' : ''}" data-i="${i}" style="--k:${k};--pc:${pc(i)}"><span class="tg"></span><div class="cn"><i></i>${esc(nameOf(i))}${i === me ? '<u>나</u>' : ''}</div><div class="rl spin"><span>❔</span></div><div class="an">…</div><div class="ad"></div></div>`).join('');
  box.classList.remove('out'); box.hidden = false;
  const stopAt = ids.map((_, k) => 1300 + k * 380), t0 = performance.now(), cards = [...g.children];
  let last = 0;
  const step = now => {   // 슬롯: 처음엔 빠르게, 멈출 때가 가까울수록 느리게 아이콘이 바뀌어요
    const t = now - t0;
    cards.forEach((c, k) => {
      if (c.classList.contains('done')) return;
      const left = stopAt[k] - t;
      if (left <= 0) {
        const a = FAUG.byId[m.picks[ids[k]]] || { icon: '❔', name: '?', desc: '' }, R = FAUG.RARITY.find(r => r.id === (a.rarity || 'common')) || FAUG.RARITY[0];
        c.style.setProperty('--rc', a.curse ? '#ff4d8a' : R.color);
        c.classList.add('done', a.curse ? 'bad' : 'good');
        c.querySelector('.rl').classList.remove('spin'); c.querySelector('.rl span').textContent = a.icon;
        c.querySelector('.an').textContent = a.name + (!a.curse && m.lvs && m.lvs[ids[k]] > 1 ? ' Lv.' + m.lvs[ids[k]] : ''); c.querySelector('.ad').textContent = a.curse ? a.desc : FAUG.describe(a, (m.lvs && m.lvs[ids[k]]) || 1, augAmp());
        c.querySelector('.tg').textContent = a.curse ? '😈 저주!' : `✨ ${R.name}`;
        if (ids[k] === me) { FX.shake = Math.max(FX.shake, a.curse ? 10 : 5); try { navigator.vibrate && navigator.vibrate(a.curse ? [60, 40, 60] : 25); } catch (e) {} }
        return;
      }
      const gap = left > 700 ? 60 : left > 300 ? 120 : 200;
      if (!c._n || now - c._n > gap) { c._n = now; c.querySelector('.rl span').textContent = pool[Math.floor(Math.random() * pool.length)]; }
    });
    if (cards.some(c => !c.classList.contains('done'))) chaosRaf = requestAnimationFrame(step);
  };
  chaosRaf = requestAnimationFrame(step);
  const ms = m.ms || 4200;
  chaosT.push(setTimeout(() => box.classList.add('out'), ms - 350));
  chaosT.push(setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, ms));
}
// ----- 🎒 내 증강 팝업 (화면 위 가운데 정보칸 대신) -----
function updAugBtn() {
  const hb = $('hb'), b = $('augbtn'); if (!st || !st.players) return;
  const p = me >= 0 ? st.players[me] : null, n = p && p.aug ? p.aug.length : 0, cur = p && p.aug ? p.aug.filter(id => FAUG.byId[id] && FAUG.byId[id].curse).length : 0;
  b.style.display = p && p.on ? '' : 'none';
  const cz = st.mode === 'chaos' && st.chaosLeft != null && st.phase !== 'order' && st.winner === -1 ? `<span class="cz">🃏${st.chaosLeft <= 1 ? '!' : st.chaosLeft}</span>` : '';
  const html = `🎒 증강 <span class="ac">${n}</span>${cz}`;
  if (b.innerHTML !== html) b.innerHTML = html;
  b.classList.toggle('curse', cur > 0);
  placeHB();
  if (!$('augp').hidden) renderAugPop();
}
function placeHB() {   // 🎒·🏆 버튼 줄을 왼쪽 체력 카드 바로 아래에 (카드 수가 바뀌면 다시)
  const hp = $('hpl').getBoundingClientRect(), gm = $('game').getBoundingClientRect();
  if (hp.height) $('hb').style.top = Math.round(hp.bottom - gm.top + 6) + 'px';
}
addEventListener('resize', () => setTimeout(placeHB, 50));
function augCard(id, lv = 1) {
  const a = FAUG.byId[id]; if (!a) return '';
  const R = FAUG.RARITY.find(r => r.id === (a.rarity || 'common')) || FAUG.RARITY[0];
  const lvTag = a.curse ? '' : `<em class="lv">${lvStars(lv)} Lv.${lv}${lv >= lvCap() ? ' MAX' : ''}</em>`;
  return `<div class="ag${a.curse ? ' cu' : ''}${lv >= lvCap() && !a.curse ? ' mx' : ''}" style="--rc:${a.curse ? '#ff4d8a' : R.color}"><div class="i">${a.icon}</div><div><b>${esc(a.name)}<em>${a.curse ? '😈 저주' : R.name}${a.tank ? ' · ' + esc(TN[a.tank] || '') + ' 전용' : ''}${a.wave ? ' · 🌊 웨이브 전용' : ''}</em>${lvTag}</b><span>${esc(a.curse ? a.desc : FAUG.describe(id, lv, augAmp()))}</span></div></div>`;
}
function renderAugPop() {
  const box = $('augp'), p = st && st.players && me >= 0 ? st.players[me] : null;
  if (!p) { box.hidden = true; return; }
  const tn = TN[p.tank] || '', extra = p.tank === 'element' ? ` · 지금 원소 ${ELEM[elemOf(me)].e}${ELEM[elemOf(me)].n}` : p.tank === 'splitter' ? ` · 지금 모드 ${SMODE[smodeOf(me)].e}${SMODE[smodeOf(me)].n}` : p.tank === 'rail' ? ` · 충전 ${p.charge | 0}/${RAIL_MAX}` : p.tank === 'escalation' ? ' · 조준 점선은 기본탄 기준' : p.tank === 'phoenix' ? (p.rv ? ' · 🔥 부활했어요 — 화염탄 사용 중' : ' · 🪶 부활 대기 (1회) — 지금은 기본탄') : '';
  const chaos = st.mode === 'chaos' && st.chaosLeft != null ? ` · 🃏 ${st.chaosLeft <= 1 ? '다음 차례에 카오스 증강!' : st.chaosLeft + '턴 뒤 카오스 증강'}` : '';
  const mine = augGroups(p.aug).map(([id, n]) => augCard(id, n)).join('');
  const others = st.players.map((q, i) => ({ q, i })).filter(({ q, i }) => q.on && i !== me).map(({ q, i }) =>
    `<div class="op" style="--pc:${pc(i)}"><span class="dt"></span><b>${esc(q.name)}</b> <small style="color:#8e9bc4">${esc(TN[q.tank] || '')}</small>${augGroups(q.aug).map(([id, n]) => { const a = FAUG.byId[id], R = FAUG.RARITY.find(r => r.id === (a.rarity || 'common')) || FAUG.RARITY[0]; return `<i style="--rc:${a.curse ? '#ff4d8a' : R.color}" title="${esc(a.name + (a.curse ? '' : ' Lv.' + n) + ' · ' + (a.curse ? a.desc : FAUG.describe(id, n, augAmp())))}">${a.icon}${n > 1 ? `<b>${n}</b>` : ''}</i>`; }).join('') || '<small style="color:#5a6aa0">증강 없음</small>'}</div>`).join('');
  box.innerHTML = `<div class="tp"><button class="x" aria-label="닫기">✕</button><h4>🎒 내 증강</h4><div class="sub">${esc(tn)}${extra}${chaos}</div>
    <div class="me"><canvas width="96" height="60" data-k="${p.tank}" data-c="${pc(me)}"></canvas><div><b>${esc(p.name)}</b><small>${esc(tn)} · 증강 ${(p.aug || []).length}개</small></div></div>
    ${mine ? `<div class="grid">${mine}</div>` : '<div class="none">아직 고른 증강이 없어요</div>'}
    ${others ? `<h5>다른 플레이어</h5>${others}` : ''}</div>`;
  const cv = box.querySelector('canvas'); try { tankThumb(cv, p.tank, pc(me), 1.6); } catch (e) {}
  box.querySelector('.x').onclick = () => { box.hidden = true; };
  box.onclick = e => { if (e.target === box) box.hidden = true; };
}
$('augbtn').onclick = () => { $('augp').hidden = false; renderAugPop(); };

function hideVictory(now) { const v = $('victory'); if (v) v.hidden = true; hideWaveClear(now); }
function hideWaveClear(now) {   // 다음 웨이브가 시작되면: 닫혀 있던 철문이 그 자리에서 열리며 사라져요 (now: 바로 숨기기)
  const v = $('wclr'); if (!v || v.hidden) return;
  if (now) { v.hidden = true; v.classList.remove('open'); return; }
  if (v.classList.contains('open')) return;
  clearTimeout(v._do); v.classList.add('open'); SFX.doors(2);
  clearTimeout(v._hd); v._hd = setTimeout(() => { v.hidden = true; v.classList.remove('open'); }, 560);
}
function showWaveClear(n, sub, o) {   // 🌊 웨이브 클리어 연출: 청록 파동 + 사선 띠 + 큰 웨이브 숫자 + CLEAR 도장 + 다음 웨이브 게이지
  hideDefeat(); hideVictory(true); SFX.win(); BGM.play('win');
  const v = $('wclr');
  v.querySelector('.wn em').textContent = o && o.label ? o.label : n; v.querySelector('.wv').textContent = sub || ''; v.querySelector('.wx').textContent = o && o.next ? o.next : `NEXT ▸ WAVE ${n + 1}`;
  v.querySelector('.ws').innerHTML = Array.from({ length: 28 }, (_, k) => `<i style="--a:${Math.round(k * 360 / 28 + Math.random() * 8)}deg;--l:${14 + Math.random() * 30};--t:${22 + Math.random() * 26};--d:${(.1 + Math.random() * .35).toFixed(2)}s"></i>`).join('');
  v.classList.remove('open'); clearTimeout(v._hd);
  v.hidden = true; void v.offsetWidth; v.hidden = false;
  SFX.doors(0); clearTimeout(v._dt); clearTimeout(v._do);
  v._dt = setTimeout(() => { if (v.hidden) return; FX.shake = Math.max(FX.shake, 10); FX.flash = Math.max(FX.flash, .3); SFX.doors(1); }, 440);   // 문이 맞물리는 순간: 쾅 + 흔들림
  v._do = setTimeout(() => { if (!v.hidden && !v.classList.contains('open')) SFX.doors(2); }, 3950);   // 다시 열려요
  clearTimeout(v._hd); v._hd = setTimeout(() => { if (!v.hidden) { v.hidden = true; v.classList.remove('open'); } }, 4600);
}

// 🗺️ 어드벤처 클리어 연출 (웨이브 서바이벌의 철문과는 다르게)
//   · 일반: 따뜻한 금빛 '모험 지도' — 챕터 길 위 다섯 칸, 지금 칸에 도장이 찍히고 탱크가 다음 칸으로 걸어가요
//   · 보스: 황금 빛줄기 + 보스 이름이 산산조각 + BOSS DEFEATED + 왕관 + 금화 비 + 챕터 정복 인장
let aclrT = [];
function advNodes(a) { return [1, 2, 3, 4, 5].map(k => (k === 5 ? 'boss' : k === a.rws ? 'reward' : 'mob')); }
const ADV_NI = { mob: '⚔️', reward: '🎁', boss: '👑' }, ADV_NL = { mob: '전투', reward: '보상', boss: '보스' };
function showAdvClear(a) {
  if (a.kind === 'boss' && a.relic && !a._d) { relicWait = true; clearTimeout(relicWaitT); relicWaitT = setTimeout(() => { relicWait = false; relicFlush(); }, 14000); }   // 유물 화면이 끝날 때까지 탱크 교체 창은 기다려요
  if (a.kind === 'boss' && !a._d) { aclrT.forEach(clearTimeout); aclrT = [setTimeout(() => showAdvClear({ ...a, _d: 1 }), 1700)]; return; }   // 보스 최후 연출을 먼저 보여주고
  hideDefeat(); hideVictory(true); aclrT.forEach(clearTimeout); aclrT = [];
  let v = $('aclr'); if (!v) { v = document.createElement('div'); v.id = 'aclr'; document.body.appendChild(v); }
  const boss = a.kind === 'boss', nodes = advNodes(a), cur = a.s, nx = a.next, T = (f, ms) => aclrT.push(setTimeout(() => { if (!v.hidden) f(); }, ms));
  const road = `<div class="ac-road${boss ? ' all' : ''}"><div class="ac-line"><i style="--p:${((cur - 1) / 4 * 100).toFixed(1)}%;--q:${(Math.min(cur, 4) / 4 * 100).toFixed(1)}%"></i></div>${nodes.map((k, i) => {
      const n = i + 1, st = n < cur ? 'done' : n === cur ? 'now' : n === cur + 1 ? 'next' : '';
      return `<div class="ac-n ${k} ${st}" style="--k:${i}"><b>${ADV_NI[k]}</b><span class="ac-ck">✔</span><small>${a.c}-${n}</small></div>`; }).join('')}
    ${boss ? '' : `<div class="ac-tk" style="--from:${((cur - 1) / 4).toFixed(3)};--to:${(Math.min(cur, 4) / 4).toFixed(3)}">${tankSvg(46, 0, pc(me), (st && st.players && st.players[me] && st.players[me].tank) || 'basic')}</div>`}</div>`;
  if (!boss) {   // 일반 스테이지: 얇은 선 위 다섯 점 · 작은 탱크가 다음 점으로 미끄러져요 (심플 · 고급)
    const TH = FMAP.ADV_TH, thOf = n => TH[n < 5 && a.ths && a.ths[n - 1] ? a.ths[n - 1] : FMAP.advTheme(a.c, n, n === 5 ? 'x' : null)] || TH.meadow, cth = TH[a.th] || thOf(cur), nth = nx === 'boss' ? null : thOf(cur + 1);
    const nxt = nx === 'reward' ? `🎁 보상 · ${nth.name}` : nx === 'boss' ? '👑 보스 출현' : `${nth.icon} ${nth.name}`;
    const dots = nodes.map((k, i) => { const n = i + 1; return `<b class="sd ${k}${n < cur ? ' done' : n === cur ? ' now' : n === cur + 1 ? ' next' : ''}" style="--k:${i}"><u>${n === 5 ? '👑' : k === 'reward' ? '🎁' : thOf(n).icon}</u></b>`; }).join('');
    v.className = 'mob2'; v.style.setProperty('--tc2', cth.neon);
    v.innerHTML = `<div class="ac-bg"></div><div class="ac-in">
      <div class="m2-ch">CHAPTER ${a.c} <i>·</i> ${a.c}-${cur}</div>
      <div class="m2-title">STAGE CLEAR</div>
      <div class="m2-sub">${cth.icon} ${esc(cth.name)} 돌파</div>
      <div class="m2-road" style="--from:${((cur - 1) / 4).toFixed(3)};--to:${(Math.min(cur, 4) / 4).toFixed(3)}"><div class="pl"><i></i></div>${dots}<div class="m2-tk">${tankSvg(34, 0, pc(me), (st && st.players && st.players[me] && st.players[me].tank) || 'basic')}</div></div>
      <div class="m2-next"><span>NEXT</span>${a.c}-${cur + 1} <i>·</i> ${nxt}</div></div>`;
    v.hidden = true; void v.offsetWidth; v.hidden = false; drawTanks(v);
    SFX.win(); BGM.play('win');
    T(() => { SFX.card && SFX.card(2); v.classList.add('walk'); }, 1100);   // 작은 탱크가 다음 점으로
    T(() => { SFX.stamp && SFX.stamp(); v.classList.add('arrive'); }, 2250);
    T(() => v.classList.add('out'), 3350);
    T(() => { v.hidden = true; v.className = ''; v.removeAttribute('style'); }, 3750);
    return;
  }
  const look = BOSS_LOOK[a.boss] || ['heavy', '#ffd36b'], th = BOSS_DIE[a.boss] || 'steel';
  const BV = { '숲의 수호자': ['잠듦', '🌳'], '모래 폭군': ['소멸', '🦂'], '빙하 거인': ['붕괴', '🧊'], '화염 군주': ['소멸', '🔥'], '폭풍 전함': ['침몰', '⚡'], '강철 거신': ['붕괴', '⚙️'], '심연의 포대': ['봉인', '🌀'], '별의 사신': ['퇴장', '🌙'], '유적의 뱀신': ['봉인', '🐍'], '늪지 마녀': ['소멸', '🧙'], '네온 군단장': ['정지', '🤖'], '심해의 크라켄': ['침몰', '🐙'] }, TH = BV[a.boss] || { steel: ['붕괴', '⚙️'], fire: ['소멸', '🔥'], abyss: ['봉인', '🌀'], storm: ['침몰', '⚡'] }[th];
  v.className = 'boss b-' + th + (BOSS_TK[a.boss] ? ' t-' + BOSS_TK[a.boss] : '');
  const rel = a.relic && FAUG.byId[a.relic];
  const parts = Array.from({ length: th === 'abyss' ? 40 : 46 }, () => { const R = Math.random; return th === 'abyss' ? `<i style="--a:${Math.round(R() * 360)}deg;--r0:${Math.round(40 + R() * 60)}vmax;--d:${(1.4 + R() * 1.4).toFixed(2)}s;--dl:${(1 + R() * 1.6).toFixed(2)}s;--s:${(.5 + R()).toFixed(2)}"></i>`
    : `<i style="--x:${(R() * 100).toFixed(1)}%;--d:${(1.6 + R() * 1.6).toFixed(2)}s;--dl:${(1.1 + R() * 1.4).toFixed(2)}s;--s:${(.6 + R() * .8).toFixed(2)};--r:${Math.round((R() - .5) * 1080)}deg;--w:${(R() - .5) * 30 | 0}vw"></i>`; }).join('');
  v.innerHTML = `<div class="ac-bg"></div><div class="ac-lb t"></div><div class="ac-lb b"></div><div class="ac-beam"></div><div class="ac-aura"></div><div class="ac-rings"><i style="--d:0s"></i><i style="--d:.18s"></i><i style="--d:.36s"></i><i style="--d:1.95s"></i></div><div class="ac-flare"></div>${th === 'storm' ? '<div class="ac-bolts"><b style="--x:18%;--dl:.9s"></b><b style="--x:76%;--dl:1.5s"></b><b style="--x:42%;--dl:2.2s"></b><b style="--x:88%;--dl:2.8s"></b></div>' : ''}<div class="ac-parts">${parts}</div>
    <div class="ac-in"><div class="ac-bname" style="--bc:${look[1]}">${[...(a.boss || 'BOSS')].map((ch, k) => `<i style="--k:${k};--dx:${Math.round((Math.random() - .5) * 260)}px;--dy:${Math.round(-40 - Math.random() * 160)}px;--rr:${Math.round((Math.random() - .5) * 140)}deg">${ch === ' ' ? '&nbsp;' : ch}</i>`).join('')}</div>
      <div class="ac-crown">👑</div>
      <div class="ac-btitle">${[...'BOSS DEFEATED'].map((ch, k) => `<i style="--k:${k}">${ch === ' ' ? '&nbsp;' : ch}</i>`).join('')}<b class="gl"></b></div><div class="ac-bsub">${TH[1]} ${esc(a.boss || '보스')} ${TH[0]}!</div>
      <div class="ac-seal"><span>CHAPTER</span><b>${a.c}</b><span>정복</span></div><div class="ac-prog"><div class="pl"><i></i></div>${[1, 2, 3, 4, 5].map(n => `<b class="pd${n === 5 ? ' bs' : ''}" style="--k:${n - 1}"></b>`).join('')}</div><div class="ac-pcap">CHAPTER ${a.c} <em>·</em> 5 / 5 STAGES CLEAR</div>
      <div class="ac-next">다음 ▸ 챕터 ${a.c + 1} · ${a.c % 2 === 1 ? '🧬 탱크 융합' : '🔁 탱크 교체'}</div></div>`;
  v.hidden = true; void v.offsetWidth; v.hidden = false; drawTanks(v);
  const quake = n => { v.style.setProperty('--qk', n + 'px'); v.classList.remove('quake'); void v.offsetWidth; v.classList.add('quake'); };   // 화면(오버레이) 전체가 쿵
  FX.flash = Math.max(FX.flash, .55); FX.shake = Math.max(FX.shake, 12); SFX.win(); BGM.play('win');
  T(() => { v.classList.add("shatter"); quake(14); FX.shake = Math.max(FX.shake, 14); SFX.doors && SFX.doors(1); SFX.boom && SFX.boom(innerWidth / 2, 2.6); }, 850);   // 보스 이름과 실루엣이 부서져요
  T(() => v.classList.add('s-beam'), 1250);                                                                        // 하늘에서 빛기둥
  T(() => { v.classList.add('crown'); quake(10); SFX.stamp && SFX.stamp(); }, 1500);                             // 왕관이 내려앉아요
  T(() => v.classList.add('title'), 1750);
  [0, 4, 8, 12].forEach((k, n) => T(() => { quake(4 + n * 2); SFX.clang && SFX.clang(innerWidth / 2, 20 + n * 8); }, 1800 + k * 55));   // 글자가 쾅쾅 박혀요
  T(() => { v.classList.add('gloss'); SFX.win(); }, 2550);
  T(() => { v.classList.add('sealed'); quake(12); SFX.stamp && SFX.stamp(); SFX.boom && SFX.boom(innerWidth / 2, 1.6); }, 2900);   // 챕터 정복 인장 쾅
  T(() => v.classList.add('road'), 3100);
  T(() => v.classList.add('out'), 4600);
  T(() => { v.hidden = true; v.className = ''; v.removeAttribute('style'); }, 5000);
  if (rel) T(() => showRelic(a, rel), 4650);   // 💎 보스 유물 획득 화면
}

let bossCallT = 0;
function bossCall(icon, tag, name, col, sig) {   // 👑 보스 차례 알림: 작고 얇은 리본 (보스 체력바 아래 · 2.4초 뒤 사라져요)
  let el = $('bosscall'); if (!el) { el = document.createElement('div'); el.id = 'bosscall'; document.body.appendChild(el); }
  el.style.setProperty('--bc', sig ? '#ffd23f' : col); el.className = sig ? 'sig' : '';
  el.innerHTML = `<span class="bc-ic">${esc(icon || '👑')}</span><span class="bc-tg">${esc(tag)}</span><b>${esc(name)}</b>`;
  void el.offsetWidth; el.classList.add('on'); clearTimeout(bossCallT); bossCallT = setTimeout(() => el.classList.remove('on'), 2400);
}

// ----- 💎 보스 유물 획득: 빛 입자가 모여들어 터지고 · 회전하는 문양 고리 속 보석 문장 · 유물 이름 · 효과 칩 -----
let relicWait = false, relicWaitT = 0, relicOn = false, relicTk = null, relicT = [];
function relicFlush() { if (relicWait || relicOn || !relicTk) return; const m = relicTk; relicTk = null; showAdvTank(m); }
function showRelic(a, rel) {
  let v = $('relic'); if (!v) { v = document.createElement('div'); v.id = 'relic'; document.body.appendChild(v); }
  relicT.forEach(clearTimeout); relicT = []; relicOn = true;
  const look = BOSS_LOOK[a.boss] || ['heavy', '#ffd36b'], col = look[1], seg = String(rel.desc || '').split(' · '), first = seg.length > 1 ? seg[0] : '', rest = seg.length > 1 ? seg.slice(1) : seg;
  const R = Math.random, parts = Array.from({ length: 34 }, (_, k) => `<i style="--a:${Math.round(k * 360 / 34 + R() * 8)}deg;--r0:${Math.round(34 + R() * 26)}vmin;--d:${(.55 + R() * .35).toFixed(2)}s;--dl:${(R() * .35).toFixed(2)}s;--s:${(.6 + R() * .9).toFixed(2)}"></i>`).join('');
  const sparks = Array.from({ length: 26 }, () => `<i style="--a:${Math.round(R() * 360)}deg;--r1:${Math.round(18 + R() * 30)}vmin;--d:${(.9 + R() * .8).toFixed(2)}s;--s:${(.5 + R()).toFixed(2)}"></i>`).join('');
  const ticks = Array.from({ length: 36 }, (_, k) => `<u style="--a:${k * 10}deg"></u>`).join('');
  v.style.setProperty('--rc', col);
  v.innerHTML = `<div class="rl-bg"></div><div class="rl-glow"></div><div class="rl-parts">${parts}</div><div class="rl-flash"></div><div class="rl-sparks">${sparks}</div>
    <div class="rl-in">
      <div class="rl-from">${tankSvg(58, 0, col, look[0])}<span>${esc(a.boss || '보스')}의 힘이 깃들어요</span></div>
      <div class="rl-gem"><div class="rl-ring r1">${ticks}</div><div class="rl-ring r2"></div><div class="rl-ring r3"></div><div class="rl-core"><span>${rel.icon || '💎'}</span><i class="sh"></i></div></div>
      <div class="rl-tag"><i></i>BOSS RELIC<i></i></div>
      <div class="rl-name">${[...(rel.name || '')].map((ch, k) => `<b style="--k:${k}">${ch === ' ' ? '&nbsp;' : esc(ch)}</b>`).join('')}</div>
      ${first ? `<div class="rl-sub">${esc(first)}</div>` : ''}
      <div class="rl-chips">${rest.map((x, k) => `<b style="--k:${k}">${esc(x)}</b>`).join('')}</div>
      <div class="rl-tap">화면을 누르면 계속</div>
    </div>`;
  v.hidden = true; void v.offsetWidth; v.hidden = false; v.className = 'in'; drawTanks(v);
  const T = (f, ms) => relicT.push(setTimeout(f, ms));
  SFX.card && SFX.card(3);
  T(() => { v.classList.add('burst'); FX.flash = Math.max(FX.flash, .4); SFX.boom && SFX.boom(innerWidth / 2, 1.4); SFX.stamp && SFX.stamp(); }, 750);
  T(() => { v.classList.add('name'); SFX.win(); }, 1150);
  T(() => v.classList.add('chips'), 1650);
  T(() => { v.classList.add('tap'); v.onclick = close; }, 2300);
  T(close, 6200);
  function close() { if (!relicOn) return; v.onclick = null; v.classList.add('out'); relicT.forEach(clearTimeout); relicT = [setTimeout(() => { v.hidden = true; v.className = ''; relicOn = false; relicWait = false; clearTimeout(relicWaitT); relicFlush(); }, 450)]; }
}

function showVictory(sub, small = 'VICTORY', big = '승리') {
  hideDefeat(); SFX.win(); BGM.play('win');
  $('victory').querySelector('small').textContent = small; $('victory').querySelector('.vt b').textContent = big;
  const v = $('victory'), cf = v.querySelector('.cf'), cols = ['#4da6ff', '#8fd3ff', '#2a7bff', '#bfe6ff', '#fff'];
  cf.innerHTML = Array.from({ length: 44 }, () => `<i style="--x:${Math.random() * 100}%;--w:${5 + Math.random() * 7}px;--c:${cols[Math.random() * 5 | 0]};--d:${2.2 + Math.random() * 1.8}s;--dl:${Math.random() * 1.2}s;--r:${(Math.random() - .5) * 1440}deg"></i>`).join('');
  v.querySelector('.vs').textContent = sub || '';
  v.hidden = true; void v.offsetWidth; v.hidden = false;
  FX.flash = Math.max(FX.flash, .35);
}
// ----- 토너먼트 우승: 화면 가득 CHAMPION + 왕관 + 불꽃놀이 + 팡파르 -----
let champT = [];
function showChampion(i, m) {
  const c = $('champ'), p = m.players[i] || {}, mine = i === me, col = pc(i);
  champT.forEach(clearTimeout); champT = [];
  hideVictory(); hideDefeat();
  c.querySelector('.cio').textContent = p.icon || '🪖'; c.querySelector('.cav').style.setProperty('--c', col);
  c.querySelector('.cword').innerHTML = [...'CHAMPION'].map((ch, k) => `<i style="--k:${k}">${ch}</i>`).join('');
  c.querySelector('.cname').textContent = mine ? `${p.name} (나)` : p.name || '';
  c.querySelector('.csub').textContent = mine ? '🎉 우승을 축하해요! 최강의 포병이에요!' : '🏆 토너먼트 우승!';
  const cols = ['#ffd23a', '#fff2a8', '#ff6a5e', '#4dd2ff', '#7dff9a', '#ff3df2', '#fff'];
  c.querySelector('.ccf').innerHTML = Array.from({ length: 70 }, () => `<i style="--x:${Math.random() * 100}%;--w:${5 + Math.random() * 8}px;--c:${cols[Math.random() * cols.length | 0]};--d:${2.4 + Math.random() * 2}s;--dl:${1.2 + Math.random() * 2.6}s;--r:${Math.random() * 900 - 450}deg"></i>`).join('');
  c.querySelector('.cdust').innerHTML = Array.from({ length: 40 }, () => `<i style="--x:${Math.random() * 100}%;--w:${2 + Math.random() * 4}px;--d:${2.6 + Math.random() * 2.4}s;--dl:${.6 + Math.random() * 2.5}s;--dx:${Math.random() * 80 - 40}px"></i>`).join('');   // 아래에서 위로 떠오르는 금가루
  const fws = c.querySelector('.fws'); fws.innerHTML = '';
  c.hidden = true; void c.offsetWidth; c.hidden = false;
  FX.flash = Math.max(FX.flash, .9); FX.shake = Math.max(FX.shake, 26);
  champT.push(setTimeout(() => { FX.shake = Math.max(FX.shake, 18); sfxChamp('slam'); }, 1250));   // 글자가 다 박히는 순간 쿵!
  for (let k = 0; k < 11; k++) champT.push(setTimeout(() => {   // 불꽃놀이: 화면 여기저기서 팡팡
    const fw = el('div', null, fws), fc = cols[Math.random() * 6 | 0], n = 34;
    fw.className = 'fw'; fw.style.cssText = `left:${10 + Math.random() * 80}%;top:${8 + Math.random() * 45}%;--c:${fc}`;
    fw.innerHTML = '<u></u>' + Array.from({ length: n }, (_, j) => { const a = j / n * Math.PI * 2, r = 100 + Math.random() * 90; return `<b style="--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r}px"></b>`; }).join('');
    sfxChamp('pop');
    setTimeout(() => fw.remove(), 1300);
  }, 800 + k * 380 + Math.random() * 120));
  sfxChamp('fanfare');
  champT.push(setTimeout(() => { c.hidden = true; }, 6100));
}
// 효과음: 따로 소리 파일 없이 브라우저에서 바로 만들어요 (iOS 는 첫 터치 뒤부터 소리가 나요)
let actx = null;
const audio = () => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running' && actx.state !== 'closed') actx.resume().catch(() => {}); } catch (e) { actx = null; } return actx; };   // 기본 설정 그대로 (버퍼를 키우는 설정은 일부 PC 크롬에서 소리가 안 나거나 깨져서 뺐어요)
// 소리 깨우기: 첫 터치에 켜고, 그 뒤에도 휴대폰이 소리를 멈춰 두면(전체 화면 전환 · 앱 전환 · iOS 'interrupted') 다음 터치 때 다시 켜요
// 📱 iPhone 대책: ① 무음 스위치(벨소리 끔)가 켜져 있으면 Web Audio 가 통째로 꺼져요 → 소리 종류를 '재생(playback)'으로 바꾸고, 소리 없는 <audio> 를 함께 틀어 두면 무음 모드에서도 들려요
//                ② 옛 iOS 는 터치 안에서 실제로 소리를 한 번 내야 잠금이 풀려요 → 1샘플짜리 빈 소리를 재생
let silentEl = null, unlocked = false;
function silentWav() {   // 0.5초짜리 무음 WAV (8kHz · 8bit)
  const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function iosAudioFix(a) {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}   // iOS 17+: 무음 스위치를 무시하고 재생
  try {
    if (!silentEl) { silentEl = new Audio(silentWav()); silentEl.loop = true; silentEl.setAttribute('playsinline', ''); silentEl.preload = 'auto'; silentEl.volume = 0.01; }
    if (silentEl.paused) { const p = silentEl.play(); if (p && p.catch) p.catch(() => {}); }   // 옛 iOS: 미디어가 재생 중이면 Web Audio 도 무음 모드에서 나와요
  } catch (e) {}
  if (!unlocked && a) { try { const src = a.createBufferSource(); src.buffer = a.createBuffer(1, 1, 22050); src.connect(a.destination); src.start(0); unlocked = true; } catch (e) {} }
}
const wakeAudio = () => { const a = audio(); if (!a) return; iosAudioFix(a); if (a.state !== 'running' && a.state !== 'closed') { try { const p = a.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, wakeAudio, { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden) { try { silentEl && silentEl.pause(); } catch (e) {} } else if (actx && actx.state !== 'running') wakeAudio(); });   // 화면을 벗어나면 무음 오디오도 멈춰요 (잠금 화면에 재생 표시가 남지 않게)
function sfxChamp(kind) {
  if (SFX.muted || SFX.volume <= 0) return;
  const a = actx; if (!a || a.state !== 'running') return;
  const t0 = a.currentTime + .02, out = a.createGain(); out.gain.value = .2 * SFX.volume; out.connect(a.destination);   // 설정창의 효과음 크기를 따라가요 (예전엔 연결이 주석 안에 들어가 있어서 소리가 안 났어요)
  const tone = (f, t, d, type = 'sawtooth', v = .5) => {   // 금관 느낌: 톱니파 + 저역 통과 필터 + 짧은 어택
    const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(3200, t + .08);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.setValueAtTime(v, t + d * .7); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + d + .05);
  };
  const noise = (t, d, v, hp) => {
    const b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), ch = b.getChannelData(0);
    for (let k = 0; k < ch.length; k++) ch[k] = (Math.random() * 2 - 1) * (1 - k / ch.length) ** 2;
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    s.buffer = b; g.gain.value = v; s.connect(f); f.connect(g); g.connect(out); s.start(t);
  };
  if (kind === 'fanfare') {   // 빠-빠-빠-빠아암! (C5 E5 G5 → C6 화음)
    [[523, 0, .16], [659, .16, .16], [784, .32, .16], [1047, .5, 1.4]].forEach(([f, t, d]) => tone(f, t0 + .45 + t, d));
    [523, 659, 784].forEach(f => tone(f, t0 + .95, 1.4, 'square', .16));
    tone(131, t0 + .95, 1.5, 'triangle', .6);
  } else if (kind === 'slam') { tone(65, t0, .5, 'sine', 1); noise(t0, .35, .7, 60); }
  else if (kind === 'pop') { noise(t0, .5, .5, 900); tone(200 + Math.random() * 300, t0, .08, 'square', .15); }
}

// ===== 포탄 효과음 (사실적인 포격음) =====
// 소리 파일 없이 Web Audio 로 그 자리에서 합성해요. 전자음(삐빅·뾰옹) 대신 잡음을 걸러 만든 '쾅 · 우르릉 · 흙 후드득' 위주이고,
// 야외 잔향(리버브)을 걸어 멀리 울려 퍼지게 해요. 화면 가운데 기준으로 좌우로 나뉘고, 화면 밖 먼 곳은 작고 먹먹하게 들려요.
// 🔊 버튼(또는 M 키)으로 켜고 끌 수 있고, 선택은 이 기기에 저장돼요.
const SFX = (() => {
  let bus = null, post = null, verb = null, white = null, brown = null, crush = null, voices = 0, muted = ls.get('fx_mute') === '1', vol = ls.get('fx_vol') === '' ? .8 : Math.max(0, Math.min(1, +ls.get('fx_vol') || 0));   // vol: 설정창의 효과음 크기 (0~1, 기본 80%)
  const last = {};
  const BUS = .85, POST = .8;   // 버스 크기 / 효과음 크기 100% 일 때의 최종 출력
  const R = (a, b) => a + Math.random() * (b - a), J = (v, p = .12) => v * (1 + (Math.random() * 2 - 1) * p);   // J: 같은 소리도 매번 조금씩 다르게
  const init = () => {
    const a = actx; if (!a || a.state !== 'running') return null;   // 소리가 아직 켜지지 않았거나 멈춰 있으면 아예 예약하지 않아요 (멈춘 동안 쌓인 소리가 한꺼번에 터지며 깨지던 원인)
    if (!bus) {
      const comp = a.createDynamicsCompressor();   // 폭발이 여러 개 겹쳐도 깨지지 않게 눌러 줘요 (리미터처럼 세게)
      comp.threshold.value = -12; comp.knee.value = 4; comp.ratio.value = 12; comp.attack.value = .004; comp.release.value = .22;
      post = a.createGain(); post.gain.value = POST * vol;   // 크기 조절은 컴프레서 뒤에서 (앞에서 줄이면 컴프레서가 다시 키워 버려요) · 0dB 를 넘지 않게
      bus = a.createGain(); bus.gain.value = BUS; bus.connect(comp); comp.connect(post); post.connect(a.destination);
      const n = a.sampleRate * 3;
      white = a.createBuffer(1, n, a.sampleRate); brown = a.createBuffer(1, n, a.sampleRate);
      const w = white.getChannelData(0), b = brown.getChannelData(0); let l = 0;
      let pk = 0; for (let k = 0; k < n; k++) { w[k] = (Math.random() * 2 - 1) * .9; l = (l + .02 * w[k]) / 1.02; b[k] = l; pk = Math.max(pk, Math.abs(l)); } for (let k = 0; k < n; k++) b[k] *= .9 / pk;   // 브라운 잡음: 낮게 깔리는 우르릉
      const ir = a.createBuffer(2, a.sampleRate * 1.8, a.sampleRate);   // 야외 잔향: 처음엔 빽빽하고 점점 흐려지는 메아리
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < d.length; k++) { const t = k / a.sampleRate; d[k] = (Math.random() * 2 - 1) * Math.pow(1 - t / 1.8, 3.2) * (t < .012 ? t / .012 : 1); } }
      verb = a.createConvolver(); verb.buffer = ir; const vlp = a.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 2200;
      const vg = a.createGain(); vg.gain.value = .4; verb.connect(vlp); vlp.connect(vg); vg.connect(bus);
    }
    return a;
  };
  const ok = (key, ms) => { const n = performance.now(); if (last[key] && n - last[key] < ms) return false; last[key] = n; return true; };   // 같은 소리가 너무 촘촘히 겹치지 않게
  function voice(x, vol = 1, life = 2, wet = .35) {   // 소리 하나: 위치(x)에 따라 좌우 · 거리 감쇠 · 잔향
    if (muted || vol <= 0 || document.hidden || voices > 22) return null;   // 동시에 너무 많으면 버벅이며 깨져서 줄였어요
    const a = init(); if (!a) return null;
    const g = a.createGain(); let v = vol, far = 0, head = g;
    if (!Number.isFinite(x) || !Number.isFinite(cam.x)) x = null;   // 위치가 이상한 값이면 가운데에서 들려요 (예전엔 여기서 오류가 나 소리가 멈췄어요)
    if (x != null) {
      const d = (x - (cam.x + VW / 2)) / (VW / 2); far = Math.max(0, Math.abs(d) - 1);
      v *= Math.max(.28, 1 - far * .45);
      if (far > 0) { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(700, 6000 - far * 4000); g.connect(lp); head = lp; }   // 멀수록 먹먹하게
      if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, d)) * .55; head.connect(p); head = p; }
    }
    head.connect(bus);
    const s = a.createGain(); s.gain.value = Math.min(1, wet + far * .25); head.connect(s); s.connect(verb);   // 멀리서 터질수록 잔향이 많아요
    g.gain.value = v; voices++; setTimeout(() => { voices--; }, life * 1000);
    return { a, out: g, t: a.currentTime + .03 };   // 살짝 뒤에 시작해야 첫 소리가 잘리지 않아요 (잘리면 '틱' 하고 깨져요)
  }
  function env(g, t, v, at, d, hold) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); if (hold) g.gain.setValueAtTime(v, t + hold); g.gain.exponentialRampToValueAtTime(.0006, t + d); }
  function nz(V, o) {   // 걸러낸 잡음: 쾅 · 쉭 · 촤악 · 우르릉의 재료
    if (!V) return;
    const { a, out } = V, t = V.t + (o.t || 0), d = o.d, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = o.brown ? brown : white; s.loop = true; s.playbackRate.value = o.rate || 1;
    f.type = o.ft || 'lowpass'; f.Q.value = o.q || .7; f.frequency.setValueAtTime(o.f0 || 2000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.fd || d));
    const n = f;   // (찌그러뜨리는 효과는 소리가 깨진 것처럼 들려서 뺐어요)
    env(g, t, o.v ?? .5, o.at || .002, d, o.hold);
    s.connect(f); n.connect(g); g.connect(out); s.start(t, Math.random() * 2); s.stop(t + d + .05);
  }
  function thump(V, o) {   // 낮은 충격파: 짧게 떨어지는 사인파 (귀보다 몸으로 느끼는 '쿵')
    if (!V) return;
    const { a, out } = V, t = V.t + (o.t || 0), d = o.d, os = a.createOscillator(), g = a.createGain();
    os.type = 'sine'; os.frequency.setValueAtTime(J(o.f0, .08), t); os.frequency.exponentialRampToValueAtTime(o.f1 || 30, t + (o.fd || d * .6));
    env(g, t, o.v ?? .7, o.at || .004, d); os.connect(g); g.connect(out); os.start(t); os.stop(t + d + .05);
  }
  function tone(V, o) {   // 맑은 음 하나 (레이저 빔의 음색처럼 꼭 필요한 곳에만 작게 써요)
    if (!V) return;
    const { a, out } = V, t = V.t + (o.t || 0), d = o.d, os = a.createOscillator(), g = a.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f0, t); if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1, t + (o.fd || d));
    env(g, t, o.v ?? .3, o.at || .003, d); os.connect(g); g.connect(out); os.start(t); os.stop(t + d + .05);
  }
  function ring(V, o) {   // 금속 · 얼음이 울리는 짧은 공명 (좁은 대역 잡음이라 전자음처럼 안 들려요)
    nz(V, { t: o.t, d: o.d || .2, ft: 'bandpass', f0: J(o.f, .06), q: o.q || 18, v: o.v ?? .5, at: .001 });
  }
  function buzz(V, o) {   // 떨리는 잡음: 세기가 rate(Hz)로 빠르게 출렁여요 — 전기 '지글지글', 음파 '웅웅웅'
    if (!V) return;
    const { a, out } = V, t = V.t + (o.t || 0), d = o.d, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), tg = a.createGain(), l = a.createOscillator(), lg = a.createGain();
    s.buffer = o.brown ? brown : white; s.loop = true; f.type = o.ft || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    const dp = o.depth ?? .5; tg.gain.value = 1 - dp / 2; l.frequency.value = o.rate || 30; lg.gain.value = dp / 2; l.connect(lg); lg.connect(tg.gain);
    env(g, t, o.v ?? .5, o.at || .01, d, o.hold);
    s.connect(f); f.connect(tg); tg.connect(g); g.connect(out); s.start(t, Math.random() * 2); s.stop(t + d + .05); l.start(t); l.stop(t + d + .05);
  }
  function formant(V, t0, d, fs, v) {   // 모음처럼 모양이 바뀌는 울림 (잡음을 좁은 대역으로 걸러 주파수를 움직여요)
    if (!V) return;
    const { a, out } = V, t = V.t + t0, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = brown; s.loop = true; f.type = 'bandpass'; f.Q.value = 9;
    f.frequency.setValueAtTime(fs[0], t); fs.slice(1).forEach((q, k) => f.frequency.exponentialRampToValueAtTime(q, t + d * (k + 1) / (fs.length - 1) * .85));
    env(g, t, v, .06, d, d * .35); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 2); s.stop(t + d + .05);
  }
  function debris(V, n, t0, span, o = {}) {   // 흙 · 돌 · 파편이 후드득 떨어져요
    for (let k = 0; k < n; k++) nz(V, { t: t0 + Math.pow(Math.random(), .7) * span, d: R(.03, .09), ft: 'bandpass', f0: R(o.lo || 700, o.hi || 2600), q: R(1.5, 4), v: R(.08, o.v || .22) });
  }

  // ---------- 폭발 ----------
  function boom(x, size = 1, key = 'boom') {   // 크기 1 ≈ 기본탄. 날카로운 '팍' → 거칠게 퍼지는 '콰앙' → 땅이 울리는 '우르릉' → 흙 후드득
    if (!ok(key + (size > 1.2 ? 'B' : 's'), size > 1.2 ? 80 : 60)) return;
    if (size > 1.2) try { BGM.duck(); } catch (e) {}   // 큰 폭발이면 BGM이 잠깐 작아져요
    const s = Math.min(3.6, size), V = voice(x, Math.min(1, .38 + .2 * s), 3, .28 + .05 * s);
    nz(V, { d: .05, ft: 'highpass', f0: J(1400), v: .9 });                                                    // 첫 '팍'
    nz(V, { d: .25 + .22 * s, f0: J(3800 + 600 * s), f1: J(140), fd: .18 + .12 * s, v: .95, dist: true });   // 폭음 몸통
    thump(V, { f0: 95 - 12 * Math.min(s, 3), f1: 28, d: .35 + .25 * s, v: .9 });                            // 쿵
    nz(V, { t: .02, d: .7 + .55 * s, brown: true, f0: J(520), f1: 70, v: .55 + .1 * s, at: .03 });           // 우르릉
    if (s > .8) debris(V, Math.round(3 + 2 * s), .12, .25 + .25 * s);
    if (s > 2) nz(V, { t: .05, d: 1.6 + .4 * s, brown: true, f0: 200, f1: 40, v: .45, at: .15, rate: .6 });  // 아주 큰 폭발: 길게 울리는 땅울림
  }
  function shot(x, o = {}) {   // 포구 발사음: 찢어지는 '탕' + 압력 '쿵' + 짧은 쉭
    const V = voice(x, o.vol || .85, 2.5, o.wet ?? .32), b = o.b || 1;
    nz(V, { d: .035, ft: 'highpass', f0: J(o.hp || 1800), v: .85 });
    nz(V, { d: .18 * b, f0: J(o.lp || 3200), f1: 220, v: .8, dist: true });
    thump(V, { f0: o.f0 || 120, f1: o.f1 || 38, d: .28 * b, v: .8 });
    nz(V, { t: .01, d: .45 * b, brown: true, f0: 400, f1: 80, v: .35 });
    return V;
  }

  // ---------- 발사 ----------
  function fire(m) {
    const p = st && st.players && st.players[m.by], x = p ? p.x : null, k = m.kind;
    if (k === 'laser') {   // 맑고 곧은 광선: '쮸우웅' 날카롭게 내려앉는 빔 + 날아가는 동안 '위이잉' 떨리는 빔 소리
      const V = voice(x, .8, 2, .35);
      nz(V, { d: .02, ft: 'highpass', f0: 4000, v: .6 });                                                      // 발사 순간 '찍'
      tone(V, { f0: 2800, f1: 700, fd: .22, d: .3, v: .14 });                                                   // 빔의 음색 (작게 깔려요)
      nz(V, { d: .3, ft: 'bandpass', f0: 3600, f1: 900, fd: .22, q: 18, v: .7 });                               // 쮸우웅
      buzz(V, { t: .05, d: .75, ft: 'bandpass', f0: 1900, f1: 1500, q: 5, v: .22, rate: 120, depth: .6, at: .04, hold: .35 });   // 위이잉 — 빔이 날아가는 동안
      thump(V, { f0: 150, f1: 70, d: .15, v: .35 });
    } else if (k === 'rail') {   // 전기가 모였다 벼락처럼 '콰직' — 충전 단계만큼 무겁게
      const lv = m.rail ? m.rail.lv | 0 : 1, V = voice(x, .9 + .08 * lv, 3.5, .45);
      nz(V, { d: .3, ft: 'bandpass', f0: 800, f1: 4000, q: 3, v: .25, at: .25, hold: .22 });                                     // 쉬이익 차오름
      nz(V, { t: .27, d: .04, ft: 'highpass', f0: 2500, v: 1 }); nz(V, { t: .27, d: .3 + .1 * lv, f0: 7000, f1: 300, v: .9, dist: true });   // 벼락
      thump(V, { t: .27, f0: 110, f1: 26, d: .5 + .15 * lv, v: 1 }); nz(V, { t: .3, d: 1.2 + .3 * lv, brown: true, f0: 600, f1: 60, v: .6, at: .05 });   // 천둥처럼 우르릉
    } else if (k === 'plasma') {   // 고에너지 방전: 짧게 '쯔잉' 모였다가 → '부우웅' 굵게 터져 나가며 전기가 지글지글 떨려요
      const V = voice(x, .9, 2.5, .3);
      nz(V, { d: .16, ft: 'bandpass', f0: 900, f1: 5000, q: 6, v: .35, at: .12 });                              // 모이는 소리
      nz(V, { t: .14, d: .025, ft: 'highpass', f0: 2500, v: .8 });                                              // 방전 '팍'
      thump(V, { t: .14, f0: 110, f1: 45, d: .45, v: .85 });                                                    // 밀려 나가는 '부웅'
      buzz(V, { t: .14, d: 1, f0: 1200, f1: 500, q: 1.4, v: .55, rate: 58, depth: .7, at: .02, hold: .35 });    // 지글지글 떨리는 플라즈마 줄기
      buzz(V, { t: .14, d: .9, brown: true, f0: 380, f1: 200, q: .8, v: .5, rate: 29, depth: .5, at: .03, hold: .3 });
      for (let j = 0; j < 7; j++) nz(V, { t: .2 + R(0, .7), d: R(.01, .03), ft: 'highpass', f0: R(3000, 6000), v: R(.15, .35) });   // 튀는 불꽃
    } else if (k === 'echo') {   // 음파 대포: 공기를 때리는 '쿵' → 낮게 울부짖는 '부오오옹' → 물결처럼 '웅-웅-웅' 퍼져 나가요
      const V = voice(x, .95, 3.5, .55);
      nz(V, { d: .03, f0: 1800, v: .6 });                                                                       // 공기를 때리는 순간
      thump(V, { f0: 62, f1: 38, d: 1.3, v: .95, fd: 1.1 });                                                    // 몸으로 느끼는 저음
      buzz(V, { d: 1.2, brown: true, f0: 260, f1: 160, q: 4, v: .7, rate: 5.5, depth: .55, at: .04, hold: .2 });   // 웅-웅-웅 (공기가 일렁여요)
      formant(V, .02, 1.1, [320, 780, 300], .35);                                                                // '부오오옹' 하고 모양이 바뀌는 울림
    } else if (k === 'carpet') {   // 신호탄 총: 가볍게 '퐁' + 불꽃이 쉬익
      const V = voice(x, .6, 2.5); nz(V, { d: .04, ft: 'highpass', f0: 1500, v: .5 }); thump(V, { f0: 160, f1: 80, d: .12, v: .5 }); nz(V, { t: .03, d: .9, ft: 'bandpass', f0: 2400, f1: 1500, q: .8, v: .3, at: .05 });
    } else if (k === 'sniper') {   // 고속 저격탄: 귀를 찢는 '탕!' + 멀리 울리는 메아리
      const V = shot(x, { hp: 2600, lp: 6000, f0: 150, f1: 50, b: .7, vol: 1, wet: .65 }); nz(V, { t: .005, d: .02, ft: 'highpass', f0: 5000, v: .9 });
    } else if (k === 'heavy' || k === 'gravity' || k === 'eearth' || k === 'mortar') shot(x, { hp: 900, lp: 1800, f0: 80, f1: 24, b: 2, vol: 1.05, wet: .45 });   // 곡사포: 땅이 흔들리는 '쿠웅'
    else if (k === 'explosive') shot(x, { hp: 1500, lp: 3500, f0: 100, f1: 28, b: 1.6, vol: 1.05, wet: .45 });
    else if (k === 'cluster') { const V = shot(x, { b: .9 }); for (let j = 1; j < 6; j++) nz(V, { t: j * .045 + R(0, .02), d: .05, ft: 'bandpass', f0: R(900, 1600), q: 1.2, v: .25 }); }   // 탄이 흩어지며 투두둑
    else if (k === 'homing') { const V = shot(x, { b: .8, vol: .7 }); nz(V, { t: .04, d: 1.1, ft: 'bandpass', f0: 1200, f1: 900, q: .7, v: .4, at: .08, hold: .6 }); }   // 로켓 모터가 쉬이익
    else if (k === 'pierce') { const V = shot(x, { b: .9 }); nz(V, { t: .05, d: .5, ft: 'bandpass', f0: 900, f1: 1600, q: 2, v: .25, at: .05 }); }
    else if (k === 'splitter' || k === 'burster') { const V = shot(x, { hp: 1000, lp: 2000, f0: 95, f1: 32, b: 1.2, wet: .4 }); ring(V, { t: .12, f: k === 'burster' ? 2300 : 1800, q: 25, v: .25, d: .12 }); }   // 박격포 '텅' + 신관이 철컥
    else if (k === 'bumper') { const V = shot(x, { b: .7, vol: .7 }); thump(V, { t: .02, f0: 200, f1: 130, d: .18, v: .4 }); }
    else if (k === 'incendiary' || k === 'efire') { const V = shot(x); nz(V, { t: .03, d: .7, ft: 'bandpass', f0: 700, f1: 400, q: .6, v: .45, at: .04, dist: true }); }   // 화르륵 불이 붙어 날아가요
    else if (k === 'water' || k === 'ewater') { const V = shot(x, { lp: 2200, b: .9 }); nz(V, { t: .02, d: .3, ft: 'bandpass', f0: 1200, f1: 500, q: 1.2, v: .35 }); }   // 출렁이는 물통
    else if (k === 'ewind') { const V = shot(x, { b: .8 }); nz(V, { t: .02, d: 1.2, ft: 'bandpass', f0: 500, f1: 1300, q: 1.8, v: .45, at: .15, hold: .4 }); }   // 휘이잉
    else if (k === 'electro') { const V = shot(x); arc(V, .05, .25, .6); }
    else shot(x);   // 기본탄 · 냉각탄 · 흡혈탄 · 물폭탄 · 섀도우 · 요격탄 · 그라인더 …
  }
  function arc(V, t0, span, v = .5) {   // 전기 방전: 불규칙하게 튀는 '파지직'
    for (let k = 0; k < 8; k++) nz(V, { t: t0 + R(0, span), d: R(.008, .03), ft: 'highpass', f0: R(2000, 6000), v: R(.2, v) });
    nz(V, { t: t0, d: span + .1, ft: 'bandpass', f0: 3500, q: 1, v: v * .3, at: .01 });
  }

  // ---------- 착탄 ----------
  function impact(A, s) {
    const k = A.kind, e = s.impact || s.path[s.path.length - 1], x = e && e[0];
    if (!s.impact) { if (A.dud) dud(x); return; }
    if (A.order) return boom(x, .8);
    if (k === 'gravity') return gravStart(x);
    if (A.zone) { boom(x, .5); return A.zone.kind === 'electro' ? zap(x, 1) : grind(x, 1); }
    if (k === 'splitter' || k === 'burster') {
      if (s.sub) return boom(x, k === 'burster' ? .5 : .6, 'sub');
      boom(x, k === 'burster' ? 2.4 : 1.8);
      if (k === 'burster') { const V = voice(x, .7); nz(V, { d: .9, ft: 'bandpass', f0: 2600, f1: 600, q: .6, v: .4, at: .01 }); }   // 파편이 사방으로 쉬이익
      return;
    }
    if (k === 'efire' || k === 'incendiary') { boom(x, s.frag ? .7 : k === 'efire' ? 2.2 : 1.3, s.frag ? 'sub' : 'boom'); return crackle(x, s.frag ? .3 : 1); }
    if (k === 'ewater' || k === 'water') return splash(x, k === 'ewater' ? 1.3 : 1);
    if (k === 'eearth') { boom(x, 1.5); const V = voice(x, .9, 3); nz(V, { t: .08, d: 1.4, brown: true, f0: 350, f1: 60, v: .8, at: .15 }); debris(V, 12, .2, 1.1, { lo: 300, hi: 1600, v: .3 }); return; }   // 땅이 솟으며 쿠르릉 + 돌 우수수
    if (k === 'ewind') { boom(x, .9); const V = voice(x, .8, 3); nz(V, { d: 1.8, ft: 'bandpass', f0: 350, f1: 900, q: 2.2, v: .55, at: .3, hold: .8 }); nz(V, { d: 1.8, brown: true, f0: 250, v: .4, at: .3, hold: .8 }); return; }   // 회오리바람이 휘몰아쳐요
    if (k === 'frost') { boom(x, .7); const V = voice(x, .85, 2.5, .45); nz(V, { d: .05, ft: 'highpass', f0: 4000, v: .8 }); for (let j = 0; j < 6; j++) ring(V, { t: R(0, .35), f: R(2500, 6500), q: 30, d: R(.08, .2), v: R(.15, .35) }); debris(V, 6, .05, .6, { lo: 3000, hi: 7000, v: .2 }); return; }   // 얼음이 쩌억 갈라지며 부서져요
    if (k === 'cactus') { boom(x, .85); const V = voice(x, .75, 2.2); thump(V, { t: .04, f0: 170, f1: 80, d: .3, v: .45 }); for (let j = 0; j < 12; j++) nz(V, { t: R(.05, .45), d: R(.008, .025), ft: 'highpass', f0: R(3500, 7000), v: R(.15, .4) }); nz(V, { t: .03, d: .35, ft: 'bandpass', f0: 2600, f1: 5200, q: 2, v: .3, at: .02 }); return; }   // 쑥 솟는 '퉁' + 가시가 사방으로 피융피융
    if (k === 'shadow') { boom(x, .8); const V = voice(x, .7, 3, .6); nz(V, { t: .1, d: 1.5, brown: true, f0: 160, f1: 400, v: .5, at: .7 }); return; }   // 낮게 웅웅 번지는 어둠
    if (k === 'laser') {   // 맞은 자리가 '치이익' 타 들어가요 · 탱크에 맞으면 철판이 달궈지며 '쩡' (반사될수록 세져서 더 크게)
      const b = Math.min(4, (s.lbn || []).filter(q => q > 0).length), V = voice(x, .55 + .08 * b, 1.6, .3);
      nz(V, { d: .025, ft: 'highpass', f0: 3500, v: .7 });
      nz(V, { d: .6 + .08 * b, ft: 'highpass', f0: 2500, f1: 4500, v: .3, at: .01, hold: .15 });               // 치이익
      for (let j = 0; j < 5 + b; j++) nz(V, { t: R(.02, .5), d: R(.008, .02), ft: 'highpass', f0: R(3000, 6000), v: R(.15, .35) });   // 타닥
      if (s.hit != null) { ring(V, { t: .01, f: 1250, q: 25, d: .5, v: .25 }); ring(V, { t: .01, f: 3100, q: 25, d: .35, v: .12 }); thump(V, { f0: 120, f1: 60, d: .2, v: .45 }); }
      return;
    }
    if (k === 'sniper') { boom(x, .8); const V = voice(x, .5); ring(V, { f: 1700, q: 14, d: .25, v: .25 }); return; }
    if (k === 'bumper') return boom(x, [1.6, 1.25, .95][s.gen || 0], 'bump');
    if (k === 'cluster') return boom(x, .6, 'sub');
    if (k === 'pierce') return boom(x, (s.hit == null ? 1 : .8) * (s.small ? .6 : 1));
    boom(x, { homing: 1.3, heavy: 3.4, explosive: 2, mortar: 2.4 }[k] || 1.5);
  }
  function prick(x) { const V = voice(x, .6, 1); for (let j = 0; j < 5; j++) nz(V, { t: j * .045 + R(0, .02), d: R(.01, .02), ft: 'highpass', f0: R(4000, 7000), v: R(.25, .45) }); ring(V, { t: .02, f: 1500, q: 18, d: .2, v: .18 }); }   // 따끔따끔
  function dud(x) { const V = voice(x, .55); thump(V, { f0: 140, f1: 70, d: .15, v: .5 }); nz(V, { d: .12, f0: 900, v: .35 }); nz(V, { t: .05, d: .6, ft: 'bandpass', f0: 1100, f1: 500, q: .8, v: .25, at: .05 }); debris(V, 4, .05, .2); }   // 털썩 + 피식 — 불발
  function crackle(x, n = 1) { const V = voice(x, .6, 2.5); for (let j = 0; j < Math.round(9 * n); j++) nz(V, { t: R(0, .9 * n + .1), d: R(.006, .025), ft: 'highpass', f0: R(1500, 5000), v: R(.15, .45) }); nz(V, { d: 1 * n + .3, brown: true, f0: 500, v: .35, at: .1 }); }   // 화르륵 타닥타닥
  function splash(x, n = 1) { boom(x, .7 * n); const V = voice(x, .9, 2.5); nz(V, { d: .08, f0: 1500, v: .7 }); nz(V, { t: .02, d: .7 * n, ft: 'bandpass', f0: 2000, f1: 600, q: .5, v: .7, at: .01 }); for (let j = 0; j < 9; j++) nz(V, { t: R(.15, .9), d: R(.015, .04), ft: 'bandpass', f0: R(1500, 4500), q: 3, v: R(.06, .18) }); }   // 촤아악 + 물방울 후두둑
  function zap(x, n = .6) { if (!ok('zap', 70)) return; const V = voice(x, .5 * n + .25, 1); arc(V, 0, .12, .6); }   // 파지직
  function grind(x, n = .6) { if (!ok('grind', 60)) return; const V = voice(x, .45 * n + .2, 1); nz(V, { d: .12, ft: 'bandpass', f0: R(2800, 4200), q: 6, v: .5 }); ring(V, { f: R(1800, 3200), q: 20, d: .1, v: .2 }); }   // 끼기긱 금속이 갈려요
  function gravStart(x) { const V = voice(x, .9, 4, .5); thump(V, { f0: 60, f1: 40, d: .4, v: .7 }); nz(V, { d: 2.4, brown: true, f0: 120, f1: 500, v: .7, at: .6, hold: 1.6 }); nz(V, { d: 2.4, ft: 'bandpass', f0: 300, f1: 1400, q: 2.5, v: .35, at: 1, hold: 1.6 }); }   // 공기와 흙이 빨려 들어가요
  function gravBoom(x) { boom(x, 3.2, 'grav'); }
  function thud(x) { if (!ok('thud', 60)) return; const V = voice(x, .55, 1, .2); thump(V, { f0: 110, f1: 60, d: .14, v: .7 }); nz(V, { d: .07, f0: 1200, v: .4 }); debris(V, 3, .02, .12, { v: .12 }); ring(V, { t: .003, f: 1400, q: 12, d: .08, v: .12 }); }   // 쇳덩이가 땅에 쿵 · 흙이 튀어요
  function boing(x, gen = 0) { if (!ok('boing', 45)) return; const V = voice(x, .55, 1, .2); thump(V, { f0: 170 - 25 * gen, f1: 90, d: .16, v: .7 }); nz(V, { d: .06, f0: 1500, v: .35 }); }   // 단단한 고무공이 땅을 퉁
  function ping(x, n = 1) {   // 레이저가 벽에 반사: 빛이 꺾이며 '쮱' — 반사될수록 세지니까 음이 한 단계씩 올라가요
    if (!ok('ping', 35)) return;
    const f = 1700 * Math.pow(1.19, n - 1), V = voice(x, .5 + .05 * n, 1, .35);
    nz(V, { d: .015, ft: 'highpass', f0: 4000, v: .5 });
    nz(V, { d: .22, ft: 'bandpass', f0: f * .8, f1: f * 1.5, fd: .06, q: 22, v: .6 });
    nz(V, { t: .01, d: .12, ft: 'highpass', f0: 5000, v: .15 });
  }
  function beep(x, u, burst) {   // 시한 신관: 분열탄은 태엽 '째깍', 파열탄은 도화선이 '칙' 튀어요
    if (!ok('beep', 45)) return;
    const V = voice(x, .25 + .3 * u, .6, .15);
    if (burst) nz(V, { d: .05, ft: 'bandpass', f0: 3500 + 1500 * u, q: 1.5, v: .5 });
    else { nz(V, { d: .012, ft: 'highpass', f0: 3000, v: .7 }); ring(V, { f: 2600 + 600 * u, q: 30, d: .05, v: .25 }); }
  }
  function whistle(x, sec) { const V = voice(x, .55, sec + .8, .3); nz(V, { d: sec + .05, ft: 'bandpass', f0: 2600, f1: 700, q: 9, v: .4, at: sec * .4, hold: sec * .9 }); nz(V, { d: sec + .05, ft: 'bandpass', f0: 1200, f1: 400, q: 2, v: .2, at: sec * .5, hold: sec * .9 }); }   // 쇄애액 — 미사일이 공기를 가르며 떨어져요
  function flare(x) { const V = voice(x, .5, 3); thump(V, { f0: 130, f1: 70, d: .1, v: .4 }); nz(V, { t: .05, d: 2, ft: 'bandpass', f0: 2200, f1: 1600, q: .7, v: .25, at: .2, hold: 1.4 }); for (let j = 0; j < 10; j++) nz(V, { t: R(.1, 1.8), d: .015, ft: 'highpass', f0: 3000, v: .2 }); }   // 치이익 · 연기를 뿜는 신호탄
  function drill(x) { if (!ok('drill', 130)) return; const V = voice(x, .55, 1.2, .2); nz(V, { d: .35, brown: true, f0: 800, f1: 200, v: .7 }); debris(V, 7, .02, .3, { lo: 400, hi: 1800 }); }   // 흙을 파고 들어가요
  function hit(x, kind, n = 1) {   // 레일 · 플라즈마 · 에코가 탱크를 지날 때
    if (kind === 'echo') { const V = voice(x, .65, 1.5, .4); thump(V, { f0: 75, f1: 40, d: .5, v: .8 }); buzz(V, { d: .55, brown: true, f0: 300, q: 3, v: .5, rate: 9, depth: .6 }); ring(V, { t: .02, f: 260, q: 20, d: .6, v: .3 }); ring(V, { t: .02, f: 590, q: 20, d: .45, v: .15 }); }   // 음파에 철판 전체가 '우웅' 떨려요
    else if (kind === 'plasma') { const V = voice(x, .65, 1.5, .25); nz(V, { d: .03, ft: 'highpass', f0: 3000, v: .7 }); buzz(V, { d: .45, ft: 'bandpass', f0: 2600, f1: 900, q: 1.2, v: .5, rate: 70, depth: .7 }); for (let j = 0; j < 6; j++) nz(V, { t: R(.03, .5), d: R(.008, .02), ft: 'highpass', f0: R(3500, 6500), v: R(.2, .4) }); thump(V, { f0: 130, f1: 70, d: .15, v: .4 }); }   // 철판이 지지직 녹아요
    else boom(x, .6 + .2 * n, 'rail');
  }
  function icpt(x, okk) { if (okk) { boom(x, 1.1, 'icpt'); const V = voice(x, .6); ring(V, { f: 1900, q: 16, d: .4, v: .35 }); } else { const V = voice(x, .5); nz(V, { d: .35, ft: 'bandpass', f0: 2200, f1: 700, q: 2, v: .4, at: .05 }); } }   // 탕 — 공중에서 격추 / 휙 — 빗나감
  function kill(x) {   // 탱크 파괴: 큰 폭발 → 탄약 유폭 → 철판 · 파편이 떨어져요
    boom(x, 3.3, 'kill');
    const V = voice(x, 1, 4, .5);
    [.18, .36, .55].forEach((t, j) => { nz(V, { t, d: .35, f0: 3000, f1: 200, v: .55 - .1 * j, dist: true }); thump(V, { t, f0: 85, f1: 30, d: .4, v: .6 - .12 * j }); });
    for (let j = 0; j < 7; j++) ring(V, { t: R(.6, 1.6), f: R(600, 2200), q: 22, d: R(.15, .35), v: R(.1, .22) });   // 쨍 · 덜컹 — 철판이 떨어져요
    debris(V, 10, .5, 1.3, { lo: 400, hi: 2000, v: .25 });
  }
  function rise(x) {   // 피닉스 부활: 재가 빨려 들어가는 '스으읍' → 점화 '훅' → 폭발 '콰앙' + 불사조 울음 → 날갯짓 '화르륵'
    const V = voice(x, .85, 3.4, .6); if (!V) return;
    nz(V, { d: .85, ft: 'bandpass', f0: 250, f1: 2600, fd: .8, q: 1.4, v: .38, at: .7 });                 // 재가 소용돌이치며 빨려 들어가요
    for (let k = 0; k < 8; k++) ring(V, { t: .25 + k * .07, f: 1400 + k * 260, q: 20, d: .06, v: .05 });  // 불씨 '틱틱'
    tone(V, { t: .55, f0: 60, f1: 180, d: .35, v: .22 });                                               // 점화 '훅'
    setTimeout(() => { try { boom(x, 1.5); crackle(x, 1.8); } catch (e) {} }, 880);                    // 불기둥 폭발
    tone(V, { t: .95, f0: 980, f1: 1650, d: .28, v: .11, type: 'sawtooth' });                           // 불사조 울음 (위로 치솟았다가)
    tone(V, { t: 1.2, f0: 1650, f1: 720, d: .55, v: .1, type: 'sawtooth' });                            //            (길게 내려와요)
    tone(V, { t: .97, f0: 1470, f1: 2400, d: .24, v: .05, type: 'triangle' });
    [1.25, 1.75].forEach(t => nz(V, { t, d: .45, ft: 'bandpass', f0: 500, f1: 1400, q: 1.2, v: .32, at: .15 }));   // 날갯짓 '화르륵'
    nz(V, { t: 2.1, d: 1, ft: 'highpass', f0: 3000, f1: 6000, v: .1, at: .3 });                          // 불씨가 흩날려요
  }
  function burn(x) { if (ok('burn', 450)) crackle(x, .35); }


  // ---------- 탱크 이동: 디젤 엔진 '부르릉' + 궤도 '철컥철컥' (움직이는 동안 계속 · 멈추면 꺼져요) ----------
  const eng = {};
  function move(i, x, mine) {
    if (muted || vol <= 0 || document.hidden) return;
    const a = init(); if (!a) return;
    const t = a.currentTime; let E = eng[i];
    if (!E) {
      const g = a.createGain(), o = a.createOscillator(), of = a.createBiquadFilter(), am = a.createOscillator(), amg = a.createGain(), og = a.createGain(), tr = a.createBufferSource(), tf = a.createBiquadFilter(), trg = a.createGain(), tam = a.createOscillator(), tamg = a.createGain(), pan = a.createStereoPanner ? a.createStereoPanner() : null;
      o.type = 'sawtooth'; o.frequency.value = J(46, .1); of.type = 'lowpass'; of.frequency.value = 260; of.Q.value = 3;   // 엔진 웅웅
      am.frequency.value = J(11, .1); amg.gain.value = .35; og.gain.value = .6; am.connect(amg); amg.connect(og.gain);   // 피스톤처럼 두두두
      tr.buffer = white; tr.loop = true; tf.type = 'bandpass'; tf.frequency.value = 1100; tf.Q.value = 2.5;
      tam.type = 'square'; tam.frequency.value = J(7, .1); tamg.gain.value = .5; trg.gain.value = .5; tam.connect(tamg); tamg.connect(trg.gain);   // 궤도가 철컥철컥
      o.connect(of); of.connect(og); og.connect(g); tr.connect(tf); tf.connect(trg); trg.connect(g);
      if (pan) { g.connect(pan); pan.connect(bus); } else g.connect(bus);
      g.gain.setValueAtTime(0, t); [o, am, tam].forEach(n => n.start(t)); tr.start(t, Math.random() * 2);
      E = eng[i] = { g, o, tam, pan, src: [o, am, tam, tr], T: 0 };
      const V = voice(x, mine ? .35 : .25, .6); thump(V, { f0: 70, f1: 45, d: .3, v: .5 });   // 시동이 걸리며 부릉
    }
    if (E.pan) E.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, (x - (cam.x + VW / 2)) / (VW / 2))) * .55, t, .05);
    E.g.gain.setTargetAtTime(mine ? .11 : .07, t, .06);
    E.o.frequency.setTargetAtTime(J(58, .04), t, .15); E.tam.frequency.setTargetAtTime(J(9, .05), t, .2);   // 달리는 동안 회전수가 올라가요
    clearTimeout(E.T); E.T = setTimeout(() => stopMove(i), 160);
  }
  function stopMove(i) {
    const E = eng[i]; if (!E || !actx) return; delete eng[i];
    const t = actx.currentTime; E.g.gain.cancelScheduledValues(t); E.o.frequency.setTargetAtTime(40, t, .1); E.g.gain.setTargetAtTime(0, t, .12);
    setTimeout(() => E.src.forEach(n => { try { n.stop(); } catch (e) {} }), 700);
  }
  function sputter(x) { if (!ok('sputter', 900)) return; const V = voice(x, .4, 1.2); [0, .14, .32].forEach((t, j) => { thump(V, { t, f0: 75, f1: 40, d: .12, v: .5 - .12 * j }); nz(V, { t, d: .08, f0: 600, v: .25 - .06 * j }); }); }   // 연료가 바닥나 털털털

  // ---------- 전투 알림 ----------
  function myTurn() {   // 내 차례: 무전기 '치익' + 짧은 확인음 두 번
    const V = voice(null, .45, 1.2, .1);
    nz(V, { d: .12, ft: 'bandpass', f0: 1800, q: 1.5, v: .35 }); nz(V, { t: .12, d: .02, ft: 'highpass', f0: 2500, v: .4 });
    [[.18, 988], [.3, 1319]].forEach(([t, f]) => nz(V, { t, d: .09, ft: 'bandpass', f0: f, q: 40, v: .9 }));
  }
  function start() {   // 전투 시작: 멀리서 울리는 포성 두 발 + 호루라기
    const V = voice(null, .6, 3, .6);
    [0, .5].forEach(t => { thump(V, { t, f0: 70, f1: 30, d: .8, v: .7 }); nz(V, { t, d: 1.1, brown: true, f0: 400, f1: 60, v: .5, at: .02 }); });
    nz(V, { t: 1.05, d: .55, ft: 'bandpass', f0: 2900, q: 25, v: .8, at: .02, hold: .4 }); nz(V, { t: 1.05, d: .55, ft: 'bandpass', f0: 3050, q: 25, v: .5, at: .02, hold: .4 });   // 삐이익 (두 음이 맞물려 떨려요)
  }
  function win() {   // 승리: 축포 연발 + 환호하듯 퍼지는 쉬익
    const V = voice(null, .7, 3.5, .55);
    [0, .25, .5, .9].forEach((t, j) => { thump(V, { t, f0: 90, f1: 40, d: .4, v: .6 }); nz(V, { t, d: .06, ft: 'highpass', f0: 1500, v: .6 }); nz(V, { t: t + .35, d: .9, ft: 'bandpass', f0: R(2500, 4000), f1: 1500, q: .7, v: .25, at: .02 }); for (let k = 0; k < 8; k++) nz(V, { t: t + .5 + R(0, .5), d: .012, ft: 'highpass', f0: 3500, v: R(.1, .3) }); });   // 팡 · 파사삭
  }
  function lose() {   // 패배: 내 탱크가 멈추며 엔진이 꺼지고 바람만 남아요
    const V = voice(null, .6, 3, .5);
    thump(V, { f0: 55, f1: 25, d: 1.6, v: .7 }); nz(V, { d: 2.2, brown: true, f0: 300, f1: 50, v: .5, at: .05 });
    [.5, .9, 1.4].forEach((t, j) => ring(V, { t, f: [700, 520, 380][j], q: 18, d: .5, v: .15 }));   // 식어 가는 철판이 '띵'
  }

  // ---------- 탱크 피격 · 회복 · 기타 ----------
  function clang(x, dmg) {   // 포탄에 맞은 탱크: 철판이 '깡' 울려요 (세게 맞을수록 낮고 크게)
    if (!ok('clang' + Math.round(x / 50), 120)) return;
    const k = Math.min(1, Math.max(0, (+dmg || 10) / 40)), V = voice(x, .45 + .35 * k, 1.5, .3);
    thump(V, { f0: 140 - 50 * k, f1: 60, d: .2, v: .6 });
    [1, 2.76, 5.4].forEach((h, j) => ring(V, { f: (380 - 120 * k) * h, q: 30, d: .6 - j * .15, v: (.35 - j * .1) * (.6 + .4 * k) }));
  }
  function heal(x) { const V = voice(x, 1, 1.5, .4); nz(V, { d: .9, ft: 'bandpass', f0: 500, f1: 2400, q: 3, v: 1, at: .2 }); nz(V, { d: .9, ft: 'bandpass', f0: 750, f1: 3600, q: 4, v: .6, at: .25 }); }   // 흡혈: 피가 빨려 드는 '스으읍'
  function charge(x, lv) {   // 레일건 충전: 축전기가 '위이잉' 차오르고 '딱' 잠겨요
    const V = voice(x, .55, 2, .3);
    nz(V, { d: .9, ft: 'bandpass', f0: 400 + 200 * lv, f1: 2500 + 900 * lv, q: 8, v: .45, at: .6, hold: .8 });
    nz(V, { d: .9, brown: true, f0: 200, v: .3, at: .5, hold: .8 });
    arc(V, .5, .35, .35); nz(V, { t: .9, d: .02, ft: 'highpass', f0: 2500, v: .6 }); ring(V, { t: .9, f: 1600 + 300 * lv, q: 20, d: .15, v: .2 });
  }
  function clack(x, mine) { if (!ok('clack', 80)) return; const V = voice(x, mine ? .35 : .2, .6, .1); nz(V, { d: .015, ft: 'highpass', f0: 2500, v: .6 }); thump(V, { t: .01, f0: 200, f1: 110, d: .07, v: .4 }); ring(V, { t: .05, f: 1500, q: 16, d: .08, v: .15 }); nz(V, { t: .09, d: .015, ft: 'highpass', f0: 3000, v: .4 }); }   // 탄을 바꿔 끼우는 '철-컥'
  function fall(x) { const V = voice(x, .7, 1.5); thump(V, { f0: 90, f1: 35, d: .35, v: .9 }); nz(V, { d: .2, f0: 1500, f1: 200, v: .5 }); debris(V, 6, .05, .4); ring(V, { t: .01, f: 420, q: 25, d: .4, v: .2 }); }   // 공중에서 떨어져 '쿵'
  function frozen(x) { const V = voice(x, .9, 1.5, .4); for (let k = 0; k < 5; k++) nz(V, { t: k * .09 + R(0, .04), d: .03, ft: 'bandpass', f0: R(2500, 5000), q: 6, v: R(.2, .4) }); nz(V, { d: .6, ft: 'highpass', f0: 5000, v: .12, at: .1 }); }   // 얼음에 묶여 '빠직빠직'

  // ---------- 화면 조작 ----------
  function card(n = 3) { const V = voice(null, .4, 1.2, .15); for (let k = 0; k < n; k++) nz(V, { t: k * .09, d: .14, ft: 'bandpass', f0: 2600, f1: 900, q: .9, v: .35, at: .01 }); }   // 증강 카드가 '샥샥샥' 펼쳐져요
  function doors(st) {   // 웨이브 클리어 철문: 0 닫히기 시작(유압 쉬익) · 1 맞물림(쾅 + 쇳소리) · 2 열림(쉬익 + 철컥)
    const V = voice(null, .5, 1.6, .2);
    if (st === 0) { nz(V, { d: .42, ft: 'bandpass', f0: 1800, f1: 600, q: 1.2, v: .35, at: .05 }); thump(V, { t: .05, f0: 70, f1: 50, d: .35, v: .25 }); }
    else if (st === 1) { thump(V, { f0: 95, f1: 42, d: .5, v: 1 }); nz(V, { d: .12, f0: 900, v: .6 }); nz(V, { t: .02, d: .45, brown: true, f0: 380, v: .4 }); ring(V, { t: .004, f: 620, q: 14, d: .7, v: .22 }); ring(V, { t: .01, f: 1310, q: 20, d: .45, v: .14 }); debris(V, 5, .03, .3, { v: .12 }); }
    else { nz(V, { d: .5, ft: 'bandpass', f0: 500, f1: 2000, q: 1.2, v: .3, at: .04 }); thump(V, { t: .02, f0: 140, f1: 90, d: .12, v: .45 }); ring(V, { t: .02, f: 980, q: 16, d: .25, v: .12 }); }
  }
  function nature(k) {   // 🌋 재해가 시작되는 소리
    if (k === 'quake') { const V = voice(null, .7, 3.4, .3); nz(V, { d: 2.8, brown: true, f0: 160, v: .9, at: .25, hold: 2 }); for (let j = 0; j < 7; j++) thump(V, { t: .15 + j * .34 + Math.random() * .1, f0: 70 + Math.random() * 20, f1: 38, d: .35, v: .55 }); debris(V, 14, .3, 2.6, { v: .1 }); }
    else if (k === 'tornado') { const V = voice(null, .6, 3.2, .3); nz(V, { d: 2.6, ft: 'bandpass', f0: 380, f1: 900, q: .8, v: .55, at: .5, hold: 1.6 }); nz(V, { t: .2, d: 2.2, ft: 'bandpass', f0: 1400, f1: 2400, q: 3, v: .22, at: .6, hold: 1.2 }); nz(V, { d: 2.4, brown: true, f0: 120, v: .4, at: .4, hold: 1.6 }); }
    else if (k === 'volcano') { const V = voice(null, .75, 4, .3); thump(V, { f0: 60, f1: 30, d: 1.2, v: 1 }); nz(V, { d: 3.2, brown: true, f0: 220, v: .8, at: .05, hold: 2.4 }); nz(V, { t: .05, d: .5, f0: 900, v: .5 }); debris(V, 18, .2, 3, { v: .12 }); }
    else if (k === 'tsunami') { const V = voice(null, .7, 4.2, .4); nz(V, { d: 3.6, brown: true, f0: 260, v: .85, at: .9, hold: 2 }); nz(V, { t: .4, d: 3, ft: 'bandpass', f0: 600, f1: 1800, q: .7, v: .45, at: 1.1, hold: 1.2 }); debris(V, 10, .8, 3.2, { v: .08 }); }
    else if (k === 'glitch') { const V = voice(null, .55, 3, .15); if (!V) return; for (let j = 0; j < 22; j++) { const t = j * .1 + Math.random() * .06; tone(V, { t, f0: 120 + Math.random() * 1800, f1: 80 + Math.random() * 2400, d: .03 + Math.random() * .07, v: .12, type: 'square' }); if (Math.random() < .5) nz(V, { t, d: .04 + Math.random() * .08, f0: 500 + Math.random() * 5000, v: .35 }); } thump(V, { t: 1.1, f0: 90, f1: 40, d: .5, v: .8 }); nz(V, { t: 1.08, d: .35, f0: 2600, v: .6 }); }
    else { const V = voice(null, .5, 2.4, .3); nz(V, { d: 1.8, ft: 'bandpass', f0: 3000, f1: 600, q: 4, v: .3, at: 1, hold: .6 }); nz(V, { d: 2, brown: true, f0: 140, v: .35, at: .8, hold: .8 }); }
  }
  function swap(xa, xb) {   // 🔁 자리 바꾸기: '슈웅↔' 엇갈리는 두 소리 + 맑은 차원 종소리
    const V = voice((xa + xb) / 2, .6, 2.2, .45); if (!V) return;
    tone(V, { t: 0, f0: 260, f1: 1300, d: .32, v: .16, type: 'sine' }); tone(V, { t: .03, f0: 1300, f1: 260, d: .32, v: .16, type: 'sine' });
    nz(V, { t: 0, d: .5, ft: 'bandpass', f0: 500, f1: 3200, q: 3, v: .25, at: .2 });
    [0, 4, 7].forEach((st2, j) => tone(V, { t: .3 + j * .06, f0: 880 * Math.pow(2, st2 / 12), d: .7, v: .08, type: 'triangle' }));
  }
  function killMark(n, kind) {   // 💀 처치 소리: KSND (웅장한 공통 바탕 + 탱크마다 다른 시그니처)
    const V = voice(null, .62, 4.6, .55); if (!V) return;
    try { KSND(V.a, V.out, V.t, n, kind); } catch (e) { console.error('ksnd', e); }
  }
  function stamp() { const V = voice(null, .28, 1, .2); thump(V, { f0: 120, f1: 60, d: .18, v: .7 }); nz(V, { d: .05, f0: 2000, v: .4 }); nz(V, { t: .02, d: .25, brown: true, f0: 500, v: .25 }); }   // 골랐어요 '쿵'
  function tap() { if (!ok('tap', 60)) return; const V = voice(null, .16, .3, .02); tone(V, { f0: 900, f1: 650, d: .05, v: .5, at: .004 }); thump(V, { f0: 220, f1: 140, d: .05, v: .3, at: .004 }); }   // 버튼 '톡' (날카로운 딸깍은 지지직처럼 들려서 둥글게 바꿨어요)

  // ---------- 은은한 바람 (게임 중 계속 · 바람 세기를 따라가요) ----------
  let amb = null;
  function ambient(on, w) {
    on = on && !muted && vol > 0 && !document.hidden;
    if (!on) { if (amb) { const A = amb; amb = null; const t = actx.currentTime; A.g.gain.cancelScheduledValues(t); A.g.gain.setTargetAtTime(0, t, .4); setTimeout(() => A.src.forEach(n => { try { n.stop(); } catch (e) {} }), 2500); } return; }
    const a = init(); if (!a) return;
    const aw = Math.min(10, Math.abs(w || 0)), t = a.currentTime;
    if (!amb) {   // 낮게 깔리는 바람(브라운 잡음) + 바람이 셀 때 휘이잉 우는 소리(좁은 대역)
      const g = a.createGain(), low = a.createBufferSource(), lf = a.createBiquadFilter(), hi = a.createBufferSource(), hf = a.createBiquadFilter(), hg = a.createGain(), pan = a.createStereoPanner ? a.createStereoPanner() : null;
      low.buffer = brown; low.loop = true; lf.type = 'bandpass'; lf.Q.value = .5; lf.frequency.value = 380;
      hi.buffer = white; hi.loop = true; hi.playbackRate.value = .5; hf.type = 'bandpass'; hf.Q.value = 7; hf.frequency.value = 900; hg.gain.value = 0;
      low.connect(lf); lf.connect(g); hi.connect(hf); hf.connect(hg); hg.connect(g);
      g.gain.value = 0; if (pan) { g.connect(pan); pan.connect(bus); } else g.connect(bus);
      low.start(t, Math.random() * 2); hi.start(t, Math.random() * 2);
      amb = { g, lf, hf, hg, pan, src: [low, hi] };
    }
    const gust = .55 + Math.random() * .9;   // 돌풍: 매번 세기가 조금씩 달라요
    amb.g.gain.setTargetAtTime((.035 + .007 * aw) * gust, t, .9);
    amb.lf.frequency.setTargetAtTime((260 + 45 * aw) * (.8 + .4 * Math.random()), t, 1.2);
    amb.hg.gain.setTargetAtTime(aw < 2 ? 0 : .18 * (aw / 10) * gust, t, 1);
    amb.hf.frequency.setTargetAtTime((650 + 70 * aw) * (.85 + .3 * Math.random()), t, 1.4);
    if (amb.pan) amb.pan.pan.setTargetAtTime(Math.sign(w || 0) * Math.min(.5, aw * .05), t, 1.5);   // 바람이 부는 쪽으로 살짝
  }

  // ---------- 조준 기계음: 포탑이 돌아가는 모터 '위잉' + 기어 '딸깍' ----------
  let servo = null, servoT = 0;
  function aim(kind = 'ang') {   // 조준 기계음: 부드러운 모터 '위이잉'만 (지지직거리던 기어 잡음과 딸깍 소리는 뺐어요)
    if (muted || vol <= 0 || document.hidden) return;
    const a = init(); if (!a) return;
    const t = a.currentTime, pw = kind === 'pw';
    if (!servo) {
      const g = a.createGain(), mo = a.createOscillator(), sub = a.createOscillator(), sg = a.createGain(), mf = a.createBiquadFilter(), ns = a.createBufferSource(), nf = a.createBiquadFilter(), ng = a.createGain();
      g.gain.value = 0;   // 처음부터 0 에서 시작해야 '틱' 하고 튀지 않아요
      mo.type = 'triangle'; mo.frequency.value = 110; sub.frequency.value = 55; sg.gain.value = .6;
      mf.type = 'lowpass'; mf.frequency.value = 520; mf.Q.value = .7;
      ns.buffer = brown; ns.loop = true; nf.type = 'lowpass'; nf.frequency.value = 500; ng.gain.value = .25;   // 낮고 부드러운 기계 울림
      mo.connect(mf); sub.connect(sg); sg.connect(mf); mf.connect(g); ns.connect(nf); nf.connect(ng); ng.connect(g); g.connect(bus);
      mo.start(t); sub.start(t); ns.start(t, Math.random() * 2);
      servo = { g, mo, sub, mf, src: [mo, sub, ns] };
    }
    servo.g.gain.setTargetAtTime(pw ? .05 : .07, t, .06);
    servo.mo.frequency.setTargetAtTime(pw ? 150 : 110, t, .12); servo.sub.frequency.setTargetAtTime(pw ? 75 : 55, t, .12); servo.mf.frequency.setTargetAtTime(pw ? 700 : 520, t, .12);
    clearTimeout(servoT); servoT = setTimeout(stopServo, 160);
  }
  function stopServo() {   // 손을 떼면 모터가 잦아들며 낮게 '툭'
    if (!servo || !actx) return;
    const S = servo; servo = null; const t = actx.currentTime;
    S.g.gain.cancelScheduledValues(t); S.g.gain.setTargetAtTime(0, t, .06); S.mo.frequency.setTargetAtTime(70, t, .08); setTimeout(() => S.src.forEach(n => { try { n.stop(); } catch (e) {} }), 500);
    const V = voice(null, .3, .4, .05); thump(V, { f0: 120, f1: 70, d: .09, v: .3, at: .006 });
  }
  function promoMech(big) {   // 승급 홀로그램: 톱니 → 투사기 켜짐 → 스캔 → 분해 → 한 줄씩 출력 → 실체화
    const V = voice(null, big ? .95 : .8, 4.2, .32); if (!V) return;
    [.08, .2, .32].forEach(t => { nz(V, { t, d: .3, ft: 'bandpass', f0: 600, f1: 1600, q: 3, v: .16, at: .05 }); thump(V, { t: t + .45, f0: 120, f1: 60, d: .07, v: .3 }); });   // 톱니바퀴가 굴러와 맞물려요
    [.15, .27, .36].forEach(t => tone(V, { t, f0: 110, f1: 110, d: .06, v: .14, type: 'square' }));   // 투사기 '지직' 깜빡임
    tone(V, { t: .4, f0: 90, f1: 220, d: 1.1, v: .16 }); buzz(V, { t: .45, d: 1, brown: true, f0: 400, f1: 700, rate: 60, v: .08 });   // 빛 기둥이 서며 '웅~'
    [.6, .7, .78].forEach((t, k) => ring(V, { t, f: 1800 + k * 500, q: 18, d: .05, v: .14 }));   // 옛 엠블럼 투사 '틱틱'
    tone(V, { t: .85, f0: 1320, f1: 1320, d: .07, v: .14, type: 'square' }); tone(V, { t: .93, f0: 1760, f1: 1760, d: .07, v: .12, type: 'square' });   // 조준 고정 '삐빅'
    nz(V, { t: .95, d: .6, ft: 'bandpass', f0: 900, f1: 3800, fd: .6, q: 9, v: .2, at: .05 }); nz(V, { t: 1.55, d: .6, ft: 'bandpass', f0: 3800, f1: 900, fd: .6, q: 9, v: .2, at: .05 });   // 스캔 빛줄기 '스이잉' 위아래
    for (let k = 0; k < 12; k++) tone(V, { t: .97 + k * .042, f0: 2400, f1: 2400, d: .015, v: .06, type: 'square' });   // 퍼센트 올라가는 '틱틱틱'
    [1.35, 1.47].forEach(t => nz(V, { t, d: .1, ft: 'bandpass', f0: 1500, f1: 4000, q: 2, v: .22, dist: true }));   // 글리치 '지직'
    nz(V, { t: 1.55, d: .5, ft: 'highpass', f0: 7000, f1: 1500, fd: .45, v: .25, at: .02 }); debris(V, big ? 14 : 10, 1.58, .45, { lo: 2500, hi: 6000, v: .1 });   // 분해 '사르륵'
    for (let k = 0; k < 11; k++) tone(V, { t: 2 + k * .055, f0: 440 * Math.pow(2, k / 7), f1: 440 * Math.pow(2, k / 7), d: .05, v: .09, type: 'square' });   // 한 줄씩 출력되는 '삐리리' 상승음
    thump(V, { t: 2.75, f0: 95, f1: 32, d: .5, v: .9 }); nz(V, { t: 2.75, d: .25, f0: 4500, f1: 400, v: .45 });   // 실체화 '쿵'
    [523, 659, 784, 1047].forEach((f, k) => ring(V, { t: 2.76 + k * .01, f, q: 30, d: 1.2, v: .13 }));   // 반짝이는 화음
    debris(V, big ? 10 : 6, 2.8, .5, { lo: 3000, hi: 7000, v: .08 });
    nz(V, { t: 2.7, d: .7, ft: 'bandpass', f0: 400, f1: 5000, fd: .5, q: 2, v: .3, at: .04 });   // 빛 기둥 '슈와앙'
    tone(V, { t: .55, f0: 300, f1: 900, d: .5, v: .06, type: 'triangle' });   // 링이 돌며 펼쳐지는 '위잉'
    for (let k = 0; k < (big ? 14 : 9); k++) ring(V, { t: 3 + k * .09 + Math.random() * .05, f: 2600 + Math.random() * 3000, q: 40, d: .35, v: .05 });   // 반짝이 '찰랑찰랑'
  }
  const setMuted = v => { muted = !!v; ls.set('fx_mute', muted ? '1' : ''); if (muted) { ambient(false); stopServo(); Object.keys(eng).forEach(stopMove); } paintSet(); };
  const setVolume = v => { vol = Math.max(0, Math.min(1, +v || 0)); ls.set('fx_vol', String(vol)); if (post && actx) post.gain.setTargetAtTime(POST * vol, actx.currentTime, .03); paintSet(); };
  return { get volume() { return vol; }, setVolume, killMark, swap, promoMech, ambient, aim, move, sputter, myTurn, start, win, lose, clang, heal, charge, clack, fall, frozen, card, stamp, tap, fire, impact, boom, dud, zap, grind, gravBoom, thud, boing, ping, beep, whistle, flare, drill, hit, icpt, kill, burn, rise, prick, doors, nature, get muted() { return muted; }, setMuted };
})();


// ===== 티어: 엠블럼 그리기 · 계정 티어 표시 · 랭크전 대기열 · 판 결과(RP 변화 · 승급 연출) =====
const TIER_LIST = [
  { key: 'iron', name: '아이언', col: '#e8b48a' }, { key: 'steel', name: '스틸', col: '#e4eaf4' }, { key: 'gold', name: '골드', col: '#ffd23a' }, { key: 'cobalt', name: '코발트', col: '#8fbcff' },
  { key: 'diamond', name: '다이아', col: '#bff6ff' }, { key: 'onyx', name: '오닉스', col: '#c3c8ff' }, { key: 'inferno', name: '인페르노', col: '#ff8a5c' }, { key: 'void', name: '보이드', col: '#d2a6ff' }, { key: 'apex', name: 'APEX', col: '#9ff6ff' },
];
const ROMAN = ['', 'I', 'II', 'III'];
function tierOfRp(rp) {   // 서버의 tiers.js 와 같은 규칙
  rp = Math.max(0, rp | 0);
  if (rp >= 2400) return { i: 8, key: 'apex', name: 'APEX', div: 0, label: 'APEX', lh: 'APEX', col: TIER_LIST[8].col, lo: 2400, hi: 2400 };
  const i = Math.floor(rp / 300), div = 1 + Math.floor((rp % 300) / 100), lo = rp - (rp % 100);
  return { i, key: TIER_LIST[i].key, name: TIER_LIST[i].name, div, label: TIER_LIST[i].name + ' ' + ROMAN[div], lh: TIER_LIST[i].name + chevIcon(div, TIER_LIST[i].col), col: TIER_LIST[i].col, lo, hi: lo + 100 };
}
function chevIcon(div, col) {   // 글자 옆에 붙는 작은 V자 계급장 (채운 V 개수 = 단계)
  const n = div; let o = '';
  for (let j = 2; j >= 0; j--) { const y = 1 + j * 5; o += `<path d="M1 ${y} L7 ${y + 4} L13 ${y} L13 ${y + 3} L7 ${y + 7} L1 ${y + 3} Z" fill="${j < n ? col : 'none'}" stroke="${col}" stroke-width="1" stroke-linejoin="round" opacity="${j < n ? 1 : .35}"/>`; }
  return `<svg class="chev" width="14" height="19" viewBox="0 0 14 19" aria-label="${ROMAN[div]}" style="display:inline-block;vertical-align:-3px;margin-left:5px">${o}</svg>`;
}
const EMB_T = {
  iron:    { c: ['#c98a5e', '#6e4a34', '#33241a'], rim: '#e8b48a', panel: '#160e09', panelHi: '#33221a', accent: '#e0a77c', glow: '#ff9a52', gem: '#e8b48a', shape: 'hex' },
  steel:   { c: ['#f6f9fd', '#9aa7bd', '#3f4b60'], rim: '#ffffff', panel: '#161d2a', panelHi: '#2c3648', accent: '#d4dcea', glow: '#c9d8f0', gem: '#e8f0ff', shape: 'shield' },
  gold:    { c: ['#fff4b0', '#ffc828', '#9a6406'], rim: '#fff8d6', panel: '#211502', panelHi: '#4a3006', accent: '#ffd23a', glow: '#ffcf3a', gem: '#ff5a5a', shape: 'shield', wing: .74, stars: 1 },
  cobalt:  { c: ['#cfe6ff', '#4d8bff', '#16267a'], rim: '#e6f3ff', panel: '#050c2c', panelHi: '#13286a', accent: '#8fbcff', glow: '#4d8bff', gem: '#7df3ff', shape: 'shield', wing: .84, stars: 2 },
  diamond: { c: ['#ffffff', '#9ff0ff', '#2a8fb8'], rim: '#ffffff', panel: '#031a26', panelHi: '#0c4660', accent: '#d8fbff', glow: '#8ff0ff', gem: '#ffffff', shape: 'shield', wing: .92, crystal: true },
  onyx:    { c: ['#8a90ad', '#23263a', '#04050b'], rim: '#e6e9ff', panel: '#020309', panelHi: '#1b1e30', accent: '#d6dbff', glow: '#8d96ff', gem: '#ff4d6d', shape: 'shield', wing: .96, stars: 2, shard: true },
  inferno: { c: ['#ffe08a', '#ff5a3c', '#6e0b18'], rim: '#ffe9b8', panel: '#1a0305', panelHi: '#4a0a10', accent: '#ff9a6c', glow: '#ff5a3c', gem: '#ffd23a', shape: 'shield', wing: 1, stars: 1, flame: true },
  void:    { c: ['#efd6ff', '#9a3dff', '#250842'], rim: '#f6e8ff', panel: '#08010f', panelHi: '#3a0f66', accent: '#d2a6ff', glow: '#b84dff', gem: '#ff5af0', shape: 'shield', wing: 1.08, stars: 3, orbit: true },
  apex:    { c: ['#7df3ff', '#ff5af0', '#ffd23a'], rim: '#ffffff', panel: '#05071a', panelHi: '#1c2160', accent: '#ffffff', glow: '#9ff6ff', gem: '#7df3ff', shape: 'diamond', wing: 1.12, crown: true },
};
const EMB_S = {
  shield:  { o: 'M80 6 L146 30 L140 100 Q134 146 80 174 Q26 146 20 100 L14 30 Z', i: 'M80 22 L130 40 L126 98 Q121 134 80 156 Q39 134 34 98 L30 40 Z', g: 'M80 22 L130 40 L127 74 Q80 58 33 74 L30 40 Z', ty: 0 },
  hex:     { o: 'M80 8 L146 46 L146 126 L80 164 L14 126 L14 46 Z', i: 'M80 24 L132 54 L132 118 L80 148 L28 118 L28 54 Z', g: 'M80 24 L132 54 L132 74 Q80 60 28 74 L28 54 Z', ty: 0 },
  diamond: { o: 'M80 34 L150 90 L80 170 L10 90 Z', i: 'M80 50 L130 92 L80 152 L30 92 Z', g: 'M80 50 L130 92 Q80 82 30 92 Z', ty: 10 },
};
let embN = 0;
// 엠블럼 SVG 문자열 (디자인 캔버스의 엠블럼과 같은 모양) · opt.mini: 리본 · 빛 장식을 뺀 작은 배지 · opt.spin: 고리가 돌아요
function chevrons(lv, id, t, y, k) {   // 단계(I·II·III)를 V자 계급장으로: 채워진 V 개수 = 단계 (I 1개 · II 2개 · III 3개)
  let o = '';
  for (let j = 2; j >= 0; j--) {
    const y0 = y + j * 22 * k, on = j < lv, w = 46 * k, d = 30 * k, th = 12 * k;
    o += `<path d="M${80 - w} ${y0} L80 ${y0 + d} L${80 + w} ${y0} L${80 + w} ${y0 + th} L80 ${y0 + d + th} L${80 - w} ${y0 + th} Z" fill="${on ? `url(#${id}b)` : 'rgba(255,255,255,.07)'}" stroke="${on ? t.rim : t.c[1]}" stroke-width="${2.5 * k}" stroke-linejoin="round" ${on ? '' : 'stroke-opacity=".45" stroke-dasharray="4 3"'}/>`;
  }
  return lv >= 3 ? `<g style="filter:drop-shadow(0 0 5px ${t.glow})">${o}</g>` : o;
}
function emblemSvg(key, div, size, opt = {}) {
  const t = EMB_T[key] || EMB_T.iron, sh = EMB_S[t.shape], apex = key === 'apex', lv = apex ? 3 : Math.max(1, Math.min(3, div || 1)), id = 'em' + (++embN);
  const mini = !!opt.mini, wing = t.wing ? t.wing * (0.86 + 0.07 * lv) : 0, h = Math.round(size * (mini ? 1 : apex ? 1.1 : 1.25));
  const vb = mini ? '-30 -24 220 214' : apex ? '-40 -34 240 262' : '-40 -34 240 300';
  const star = (d) => `<path d="${d}" fill="${t.rim}"/>`;
  const S1 = 'M80 30 L83.5 39 L93 39 L85.5 44.5 L88.5 54 L80 48 L71.5 54 L74.5 44.5 L67 39 L76.5 39 Z', S2a = 'M60 36 L63 43 L70 43 L64.5 47.5 L66.5 54 L60 50 L53.5 54 L55.5 47.5 L50 43 L57 43 Z', S2b = 'M100 36 L103 43 L110 43 L104.5 47.5 L106.5 54 L100 50 L93.5 54 L95.5 47.5 L90 43 L97 43 Z';
  const wingP = `<g transform="translate(22 84) scale(${wing}) translate(-22 -84)"><path d="M22 58 L-18 36 L-8 62 L-24 68 L-4 84 L-18 94 L0 104 L-8 116 L26 110 Z" fill="url(#${id}b)" stroke="${t.rim}" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 66 L-6 54 L4 72 L22 80 Z" fill="#fff" opacity=".28"/></g>`;
  const numeral = apex ? (opt.rank ? '#' + opt.rank : 'APEX') : ROMAN[div || 1];
  const ribbon = lv >= 3 ? t.c[1] : lv === 2 ? t.c[2] : '#0d1130', rText = lv >= 3 ? (['steel', 'gold', 'diamond'].includes(key) ? '#0a1a22' : '#fff') : t.rim;
  return `<svg width="${size}" height="${h}" viewBox="${vb}" aria-hidden="true" style="overflow:visible;display:block">
<defs><linearGradient id="${id}b" x1="0" y1="0" x2="${apex ? 1 : 0}" y2="1"><stop offset="0" stop-color="${t.c[0]}"/><stop offset=".5" stop-color="${t.c[1]}"/><stop offset="1" stop-color="${t.c[2]}"/></linearGradient>
<radialGradient id="${id}r" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${t.glow}" stop-opacity=".9"/><stop offset=".45" stop-color="${t.glow}" stop-opacity=".25"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}p" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${t.panelHi}"/><stop offset="1" stop-color="${t.panel}"/></radialGradient></defs>
${mini ? '' : `<circle cx="80" cy="92" r="${70 + 18 * lv}" fill="url(#${id}r)" opacity="${[0, .35, .6, .95][lv]}"/>`}
${!mini && lv >= 2 ? `<g fill="none" stroke="${t.glow}" opacity="${lv >= 3 ? .85 : .45}"><circle class="${opt.spin ? 'emr1' : ''}" cx="80" cy="92" r="98" stroke-width="2.5" stroke-dasharray="3 9" stroke-linecap="round"/>${lv >= 3 ? `<circle class="${opt.spin ? 'emr2' : ''}" cx="80" cy="92" r="112" stroke-width="3.5" stroke-dasharray="34 16 6 16"/>` : ''}</g>` : ''}
${t.wing ? wingP + `<g transform="translate(160 0) scale(-1 1)">${wingP}</g>` : ''}
${t.flame ? `<path d="M80 -18 C66 0 52 6 57 26 C48 19 46 10 48 0 C32 16 32 34 44 46 L116 46 C128 34 128 16 112 0 C114 10 112 19 103 26 C108 6 94 0 80 -18 Z" fill="#ffb02e" stroke="#ffe9a8" stroke-width="2"/><path d="M80 -2 C72 10 66 16 70 30 L90 30 C94 16 88 10 80 -2 Z" fill="#fff4c0"/>` : ''}
${t.orbit ? `<ellipse cx="80" cy="98" rx="86" ry="24" fill="none" stroke="${t.rim}" stroke-width="3.5" transform="rotate(-16 80 98)" opacity=".9"/>` : ''}
${!mini && lv >= 2 ? `<path d="${sh.o}" fill="none" stroke="${t.glow}" stroke-width="${lv >= 3 ? 14 : 8}" opacity="${lv >= 3 ? .55 : .35}" stroke-linejoin="round"/>` : ''}
<path d="${sh.o}" fill="url(#${id}b)" stroke="${t.rim}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="${sh.i}" fill="url(#${id}p)" stroke="${t.c[2]}" stroke-width="2"/>
<path d="${sh.g}" fill="#fff" opacity=".14"/>
${t.orbit ? `<ellipse cx="80" cy="98" rx="86" ry="24" fill="none" stroke="${t.rim}" stroke-width="3.5" stroke-dasharray="0 140 190 400" transform="rotate(-16 80 98)"/>` : ''}
${t.crystal ? `<g stroke-linejoin="round"><path d="M80 -20 L108 4 L80 40 L52 4 Z" fill="url(#${id}b)" stroke="#fff" stroke-width="2.5"/><path d="M52 4 L108 4 M66 4 L80 -20 L94 4 M66 4 L80 40 L94 4" fill="none" stroke="#fff" stroke-width="1.6" opacity=".8"/><path d="M80 -20 L94 4 L80 4 Z" fill="#fff" opacity=".6"/></g>` : ''}
${t.shard ? `<g stroke-linejoin="round" stroke="${t.rim}" stroke-width="2" transform="translate(80 14) scale(1.35) translate(-80 -14)"><path d="M80 -22 L95 8 L80 34 L65 8 Z" fill="url(#${id}b)"/><path d="M58 2 L70 14 L66 34 L50 20 Z" fill="#0b0d18"/><path d="M102 2 L110 20 L94 34 L90 14 Z" fill="#0b0d18"/><path d="M80 -22 L95 8 L80 8 Z" fill="#fff" opacity=".55" stroke="none"/><circle cx="80" cy="10" r="4" fill="${t.gem}" stroke="#fff" stroke-width="1.5"/></g>` : ''}
${t.crown ? `<path d="M42 30 L54 2 L67 22 L80 -8 L93 22 L106 2 L118 30 Z" fill="#ffc828" stroke="#fff6c8" stroke-width="2.5" stroke-linejoin="round"/><rect x="42" y="26" width="76" height="9" rx="3" fill="#ffb81f" stroke="#fff6c8" stroke-width="2"/><circle cx="54" cy="2" r="4.5" fill="#fff"/><circle cx="80" cy="-8" r="5.5" fill="#7df3ff"/><circle cx="106" cy="2" r="4.5" fill="#fff"/>` : ''}
<g transform="translate(0 ${sh.ty})" fill="${t.accent}"><rect x="48" y="96" width="64" height="20" rx="8"/><path d="M60 96 Q62 78 80 78 Q98 78 100 96 Z"/><rect x="94" y="82" width="38" height="7" rx="3" transform="rotate(-16 94 85)"/><g fill="${t.panel}"><circle cx="58" cy="112" r="3.2"/><circle cx="72" cy="112" r="3.2"/><circle cx="88" cy="112" r="3.2"/><circle cx="102" cy="112" r="3.2"/></g></g>
${t.stars === 1 || t.stars === 3 ? star(S1) : ''}${t.stars >= 2 ? star(S2a) + star(S2b) : ''}
${!mini && lv >= 2 && !apex ? `<path d="M14 30 L22 22 L30 30 L22 38 Z" fill="${t.gem}" stroke="#fff" stroke-width="2"/><path d="M130 30 L138 22 L146 30 L138 38 Z" fill="${t.gem}" stroke="#fff" stroke-width="2"/>` : ''}
${!mini && lv >= 3 && !apex && !t.flame && !t.crystal && !t.shard ? `<path d="M80 -6 L92 8 L80 22 L68 8 Z" fill="${t.gem}" stroke="#fff" stroke-width="2.5"/>` : ''}
${mini ? '' : apex ? `<path d="M18 172 L142 172 L152 186 L142 200 L18 200 L8 186 Z" fill="${ribbon}" stroke="${lv >= 2 ? t.rim : t.c[2]}" stroke-width="2.5" stroke-linejoin="round"/><text x="80" y="194" text-anchor="middle" font-family="'Chakra Petch',sans-serif" font-weight="700" font-size="20" letter-spacing="2" fill="${rText}">${numeral}</text>` : chevrons(lv, id, t, 172, 1)}
</svg>`;
}
const embImgs = {};
function emblemImg(key, div) {   // 캔버스(이름표)에 그릴 작은 배지 이미지 · 한 번 만들면 다시 써요
  const k = key + div;
  if (!embImgs[k]) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblemSvg(key, div, 64, { mini: true }).replace(/<svg /, '<svg xmlns="http://www.w3.org/2000/svg" ')); embImgs[k] = im; }
  return embImgs[k];
}
function tierChip(rp, small, pl) {   // 대기실 카드 · 설정창에 쓰는 '엠블럼 + 티어 이름' (pl: 배치고사 판수, 5 미만이면 '배치 n/5')
  const t = tierOfRp(rp), plc = pl != null && pl < 5;
  return `<span class="tchip${plc ? ' plc' : ''}" style="--tc:${t.col}" title="${rp | 0} RP">${emblemSvg(t.key, t.div, small ? 18 : 22, { mini: true })}<b>${plc ? '배치 ' + pl + '/5' : t.lh}</b>${small ? '' : `<i>${rp | 0}</i>`}</span>`;
}

// ----- 홈 프로필 카드: 티어 -----
function paintProfileTier() {
  const pc = $('pvBanner') && $('pvBanner').parentElement, box = $('pvTier'); if (!pc || !box) return;
  if (!account) { pc.classList.remove('tiered', 'apex'); box.hidden = true; return; }
  const t = tierOfRp(account.rp), placing = (account.placed | 0) < 5;
  pc.classList.add('tiered'); pc.classList.toggle('apex', t.i === 8); pc.style.setProperty('--tc', t.col);
  box.innerHTML = `${emblemSvg(t.key, t.div, 40, { mini: true })}<div class="tt"><b>${placing ? '배치고사 ' + (account.placed | 0) + '/5' : t.lh + (t.i === 8 && myRank ? ' #' + myRank : '')}</b><span>${account.rp | 0} RP</span></div>`;
  box.hidden = false;
}

// ----- 설정창 계정 칸: 지금 티어 -----
let myRank = 0;
function paintTier() {
  const box = $('acctier'); if (!box) return;
  if (!account) { box.innerHTML = ''; return; }
  const t = tierOfRp(account.rp), placing = 5 - (account.placed | 0);
  const pct = t.i === 8 ? 100 : Math.round((account.rp - t.lo) / 100 * 100);
  box.innerHTML = `<div class="tbox" style="--tc:${t.col}">${emblemSvg(t.key, t.div, 64)}
    <div class="tinfo"><div class="tname">${placing > 0 ? '배치고사 중' : t.lh}${t.i === 8 && myRank ? ` <span>#${myRank}</span>` : ''}</div>
    <div class="trp">${account.rp | 0} RP${t.i < 8 ? ` · 다음 단계까지 ${t.hi - account.rp}` : ''}</div>
    <div class="tbar"><i style="width:${placing > 0 ? (account.placed | 0) * 20 : pct}%"></i></div>
    <div class="tnote">${placing > 0 ? `배치고사 ${account.placed | 0}/5판 · 판마다 AI 난이도가 달라요 · 이길수록 높은 티어에서 시작해요` : account.guard ? `강등 보호 중 (${account.guard}판 버팀)` : 'AI와 하는 랭크전 · AI 솔로(어려움 이상)에서 점수가 움직여요'}</div></div></div>`;
}

// ----- 랭크전 대기열 -----
let rqWant = false, rqOn = false;
function fitOv(ov) {   // 작은 화면(핸드폰 가로)에서 팝업이 잘리지 않게 화면 안으로 줄여요
  const b = ov && ov.firstElementChild; if (!b || ov.hidden) return;
  b.style.transform = ''; const h = b.offsetHeight, w = b.offsetWidth; if (!h || !w) return;
  const k = Math.min(1, (innerHeight - 16) / h, (innerWidth - 16) / w);
  b.style.transform = k < 1 ? `scale(${k})` : '';
}
function setVh() { const h = (window.visualViewport && visualViewport.height) || innerHeight; document.documentElement.style.setProperty('--vh', (Math.min(h, innerHeight) / 100) + 'px'); }
setVh();
function refitAll() { setVh(); fitLobby(); try { layout(); } catch (e) {} ['rpov', 'rqov', 'tutp'].forEach(id => fitOv($(id))); }
// 아이폰은 화면을 돌린 직후 크기 값이 늦게 바뀌어서, 조금 뒤에 몇 번 더 맞춰요
const refitSoon = () => [60, 250, 600, 1200].forEach(t => setTimeout(refitAll, t));
addEventListener('resize', refitSoon); addEventListener('orientationchange', refitSoon);
if (window.visualViewport) visualViewport.addEventListener('resize', refitSoon);
function rqShow(on) {
  rqOn = on; $('rqov').hidden = !on; if (on) fitOv($('rqov'));
  if (on) { const t = account ? tierOfRp(account.rp) : null; $('rqme').innerHTML = account ? tierChip(account.rp) + ` <span>${account.rp | 0} RP</span>` : ''; $('rqn').textContent = 'AI 상대를 준비하는 중…'; $('rqs').textContent = '랭크전은 내 티어에 맞는 AI와 1:1로 붙어요'; }
}
$('rankbtn').onclick = () => {
  rqShow(true); rqWant = true;
  if (account && ws && ws.readyState === 1) { rqWant = false; sendMsg({ type: 'rqjoin', ...profile() }); }
  else act({ type: 'ping' });   // 연결부터: 계정을 받으면 바로 대기열에 들어가요
};
$('rqx').onclick = () => { rqWant = false; sendMsg({ type: 'rqleave' }); rqShow(false); };
function onRq(m) {
  if (m.found) { rqShow(false); return; }
  if (m.cancel) { rqShow(false); return; }
  if (!rqOn) return;
}

// ----- 판 결과: RP 변화 · 승급 연출 -----
let rpT = [];
function rpInfoLine(m) {
  const f = m.info || {};
  if (f.left) return '중간에 나가서 꼴찌 처리 · −10';
  return `${m.kind === 'ai' ? 'AI 솔로 · ' : f.n === 2 ? '1:1 · ' : '랭크 개인전 · '}${f.n}명 중 ${f.place}위${f.kills ? ` · 파괴 ${f.kills}` : ''}${m.kind === 'ai' && f.aiMul < 1 ? ` · 얻는 점수 ×${f.aiMul}` : ''}`;
}
function holoCode() {   // 스캔 중 옆에서 흘러내리는 데이터 글자
  const h = '0123456789ABCDEF'; let o = '';
  for (let k = 0; k < 26; k++) { let w = ''; for (let j = 0; j < 4; j++) w += h[Math.random() * 16 | 0]; o += w + '<br>'; }
  return `<div>${o}${o}</div>`;
}
function holoMotes(big) {   // 실체화 뒤 계속 떠오르는 반짝이
  return Array.from({ length: big ? 18 : 12 }, (_, k) => `<i style="--x:${Math.round(Math.random() * 220 - 110)}px;--s:${(.5 + Math.random()).toFixed(2)};animation-delay:${(2.8 + Math.random() * 2.2).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
}
function holoPix(big) {   // 옛 엠블럼이 분해될 때 위로 흩어지는 빛 조각
  return Array.from({ length: big ? 30 : 22 }, (_, k) => `<i style="--x:${Math.round(Math.random() * 160 - 80)}px;--y:${Math.round(Math.random() * 170 - 85)}px;--dx:${Math.round(Math.random() * 60 - 30)}px;--dy:${Math.round(-60 - Math.random() * 90)}px;--w:${3 + Math.round(Math.random() * 6)}px;animation-delay:${(1.55 + (k / (big ? 30 : 22)) * .4).toFixed(2)}s"></i>`).join('');
}
function gearSvg(r, n) {   // 톱니바퀴 (r: 반지름, n: 톱니 수)
  const pts = []; for (let k = 0; k < n * 4; k++) { const a = k / (n * 4) * Math.PI * 2, rr = (k % 4 === 1 || k % 4 === 2) ? r : r * .82; pts.push((r + Math.cos(a) * rr).toFixed(1) + ',' + (r + Math.sin(a) * rr).toFixed(1)); }
  return `<svg width="${r * 2}" height="${r * 2}" viewBox="0 0 ${r * 2} ${r * 2}" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="#262f52" stroke="#4a5784" stroke-width="2"/><circle cx="${r}" cy="${r}" r="${r * .5}" fill="none" stroke="#4a5784" stroke-width="2"/><circle cx="${r}" cy="${r}" r="${r * .16}" fill="#4a5784"/></svg>`;
}
function showRp(m) {
  rpT.forEach(clearTimeout); rpT = [];
  const ov = $('rpov'), tb = tierOfRp(m.before), ta = tierOfRp(m.after), up = m.delta >= 0, promo = m.promo, big = promo === 'tier' || promo === 'apex';
  const p0 = ta.i === 8 ? 100 : Math.max(0, Math.min(100, (Math.max(m.before, ta.lo) - ta.lo))), p1 = ta.i === 8 ? 100 : Math.max(0, Math.min(100, m.after - ta.lo));
  const lossFx = !promo && (m.delta < 0 || m.demo || /강등 보호/.test(m.note || '')), lsDemo = lossFx && m.demo;   // 감점 연출 · 강등 연출
  const pOld = tb.i === 8 ? 100 : Math.max(0, Math.min(100, m.before - tb.lo));   // 강등 전 티어에서의 막대 위치
  const fromP = promo ? 0 : lsDemo ? pOld : p0;
  const title = promo === 'apex' ? 'APEX 진입!' : promo === 'tier' ? '티어 승급!' : promo === 'div' ? '승급!' : m.demo ? '강등' : m.justPlaced ? '배치 완료!' : '';
  const sparks = promo ? Array.from({ length: big ? 36 : 24 }, (_, k) => `<i style="transform:rotate(${Math.round(k * 360 / (big ? 24 : 14) + Math.random() * 10)}deg)"><b style="background:${k % 3 === 2 ? '#ffd27a' : k % 3 ? '#c4cfdf' : ta.col};animation-name:${k % 2 ? 'rpsk2' : 'rpsk1'}"></b></i>`).join('') : '';   // 쇳조각 · 불똥
  ov.className = promo ? 'promo' + (big ? ' big' : '') : '';
  ov.style.setProperty('--tc', ta.col);
  ov.innerHTML = `${lossFx ? '<div class="lsflash"></div>' : ''}<div class="rpbox" role="dialog" aria-label="티어 점수 결과">
    ${promo ? `<div class="mhud"><i></i>HOLOGRAM SCAN // TIER UPGRADE<i></i></div><div class="rpstage mech holo">
        <div class="mg a"><div>${gearSvg(64, 12)}</div></div><div class="mg b"><div>${gearSvg(48, 10)}</div></div><div class="mg c"><div>${gearSvg(34, 8)}</div></div>
        <div class="hcode l">${holoCode()}</div><div class="hcode r">${holoCode()}</div>
        <div class="hring a"></div><div class="hring b"></div><div class="hring c"></div>
        <div class="hcone"></div><div class="hpad"><i></i><i></i></div><div class="hhalo"></div>
        <div class="rpold">${emblemSvg(tb.key, tb.div, 180)}</div>
        <div class="hpix">${holoPix(big)}</div>
        <div class="rpnew">${emblemSvg(ta.key, ta.div, 200, { spin: true, rank: m.rank })}</div>
        <div class="hlines"></div><div class="hline"></div>
        <div class="hbrk"><i></i><i></i><i></i><i></i><b></b></div>
        <div class="hscan"></div><div class="mscan"></div>
        <div class="horb"><i></i><i></i><i></i><i></i></div>
        <div class="hbeam"></div><div class="hflare h"></div><div class="hflare v"></div>
        <div class="hwave"></div><div class="hwave"></div><div class="hwave"></div>
        <div class="hmote">${holoMotes(big)}</div>
        <div class="rpflash"></div><div class="rpring"></div><div class="rpsparks">${sparks}</div></div>`
      : lossFx ? `<div class="rpstage still loss${lsDemo ? ' dm' : ''}">${lsDemo ? `<div class="lsold">${emblemSvg(tb.key, tb.div, 170)}</div>` : ''}<div class="rpnew">${emblemSvg(ta.key, ta.div, 170, { spin: true, rank: m.rank })}</div><div class="lsdelta">${m.delta < 0 ? '−' + Math.abs(m.delta) + ' RP' : '🛡️'}</div></div>`
      : `<div class="rpstage still"><div class="rpnew">${emblemSvg(ta.key, ta.div, 170, { spin: true, rank: m.rank })}</div></div>`}
    ${title ? `<div class="rptitle${m.demo ? ' down' : ''}">${title}</div>` : ''}
    <div class="rpsub">${promo || m.demo ? `${tb.lh} → ${ta.lh}` : ta.lh}${ta.i === 8 && m.rank ? ` · 전체 ${m.rank}위` : ''}</div>
    <div class="rppanel">
      <div class="rprow"><span>${esc(rpInfoLine(m))}</span><b class="${up ? 'g' : 'r'}"${lossFx ? ' id="lsdv"' : ''}>${lossFx ? '0 RP' : (up ? '+' : '') + m.delta + ' RP'}</b></div>
      <div class="rpbar"><i style="width:${fromP}%"></i><u style="left:${Math.min(fromP, p1)}%;width:0"></u></div>
      <div class="rprow s"><span>${lossFx ? `<span id="lsn">${m.before}</span>` : m.before} → ${m.after} RP</span><span>${m.placing > 0 ? `배치고사 ${5 - m.placing}/5` : m.note ? esc(m.note) : ta.i < 8 ? `다음 단계까지 ${ta.hi - m.after}` : ''}</span></div>
      ${m.placing > 0 && m.note ? `<div class="rprow s"><span>${esc(m.note)}</span></div>` : ''}
    </div>
    <button type="button" id="rpok">확인</button></div>`;
  ov.hidden = false; fitOv(ov);
  const bar = ov.querySelector('.rpbar i'), gain = ov.querySelector('.rpbar u');
  rpT.push(setTimeout(() => {   // 막대: 얻은 만큼 초록 · 잃은 만큼 빨강으로 늘어나요
    if (up) { gain.style.left = fromP + '%'; gain.style.width = Math.max(0, p1 - fromP) + '%'; }
    else if (!lsDemo) { bar.style.width = p1 + '%'; gain.style.left = p1 + '%'; gain.style.width = Math.max(0, p0 - p1) + '%'; gain.classList.add('r'); }
  }, promo ? 3200 : lossFx ? 900 : 400));
  if (lsDemo) rpT.push(   // 강등: 옛 단계 막대가 0 까지 줄고 → 새 단계 막대가 가득 찬 데서 시작해 내려가요
    setTimeout(() => { bar.style.width = '0%'; gain.style.left = '0%'; gain.style.width = pOld + '%'; gain.classList.add('r'); }, 900),
    setTimeout(() => { bar.style.transition = gain.style.transition = 'none'; bar.style.width = '100%'; gain.style.width = '0'; void bar.offsetWidth; bar.style.transition = gain.style.transition = ''; }, 1900),
    setTimeout(() => { bar.style.width = p1 + '%'; }, 2250));
  if (lossFx) {   // 점수 숫자가 줄어들고 · 화면이 흔들려요 (강등이면 새 엠블럼이 떨어질 때 한 번 더)
    const lsBox = ov.querySelector('.rpbox'), shake = () => { lsBox.classList.remove('lsk'); void lsBox.offsetWidth; lsBox.classList.add('lsk'); };
    rpT.push(setTimeout(() => {
      const n = $('lsn'), dv = $('lsdv'), t0 = performance.now(), run = () => {
        const k = Math.min(1, (performance.now() - t0) / 900);
        if (n) n.textContent = Math.round(m.before + (m.after - m.before) * k);
        if (dv) dv.textContent = (m.delta < 0 ? Math.round(m.delta * k) : 0) + ' RP';
        if (k < 1 && !ov.hidden) requestAnimationFrame(run);
      }; run();
    }, 900), setTimeout(shake, 500));
    try { rpT.push(setTimeout(() => SFX.stamp(), 500)); } catch (e) {}
    if (lsDemo) { rpT.push(setTimeout(shake, 2690)); try { rpT.push(setTimeout(() => SFX.stamp(), 2690)); } catch (e) {} }
  }
  try { if (promo) { SFX.promoMech(big); rpT.push(setTimeout(() => SFX.stamp(), 3050), setTimeout(() => SFX.win(), 3200)); } } catch (e) {}
  $('rpok').onclick = () => { ov.hidden = true; rpT.forEach(clearTimeout); };
  rpT.push(setTimeout(() => { ov.hidden = true; }, promo ? 9000 : lsDemo ? 8000 : 6500));
}
function onRp(m) {
  account = m.acc; myRank = m.rank || 0; paintAcc();
  rpT.forEach(clearTimeout); rpT = [];
  let waited = 0;
  const go = () => {   // 서버는 마지막 포탄을 쏜 직후에 결과를 보내요 → 화면의 포탄 연출이 끝나고 탱크가 부서진 뒤에야 티어 결과를 보여줘요
    if (anim && waited < 30000) { waited += 150; rpT = [setTimeout(go, 150)]; return; }
    rpT = [setTimeout(() => showRp(m), 2600)];   // 승리/패배 연출을 잠깐 보여 준 다음에 나와요
  };
  go();
}

// ----- 설정창: 계정 (게스트 → 아이디 연결 · 다른 기기 로그인 · 비밀번호 변경 · 로그아웃) -----
let accMode = null;
function accMsg(t, bad) { const e = $('accm'); if (!e) return; e.textContent = t || ''; e.className = 'note' + (t ? (bad ? ' bad' : ' good') : ''); }
function paintAcc() {
  if (!$('acct')) return;
  paintTier(); paintProfileTier();
  const on = ws && ws.readyState === 1;
  if (!account) { $('acct').textContent = on ? '계정 불러오는 중…' : '연결 전'; $('accs').textContent = '서버에 연결하면 계정이 자동으로 만들어져요'; $('accb').innerHTML = ''; return; }
  const g = account.stats || { games: 0, wins: 0 };
  if (account.guest) {
    $('acct').textContent = '🎟️ 게스트 계정';
    $('accs').textContent = `이 기기에서만 이어서 할 수 있어요 · ${g.games}판 ${g.wins}승 · 아이디를 연결하면 기록을 지킬 수 있어요`;
    $('accb').innerHTML = '<button type="button" data-m="link">아이디 연결</button><button type="button" data-m="login">다른 계정으로 로그인</button>';
  } else {
    $('acct').textContent = '✅ ' + account.user;
    $('accs').textContent = `아이디로 연결됨 · 다른 기기에서도 로그인할 수 있어요 · ${g.games}판 ${g.wins}승`;
    $('accb').innerHTML = '<button type="button" data-m="chpass">비밀번호 변경</button><button type="button" data-m="logoutall">다른 기기 로그아웃</button><button type="button" data-m="logout">로그아웃</button>';
  }
  $('accb').querySelectorAll('button').forEach(b => { b.onclick = () => { if (b.dataset.m === 'logout') { sendMsg({ type: 'logout' }); accMsg('', false); } else if (b.dataset.m === 'logoutall') { sendMsg({ type: 'logoutall' }); accMsg('처리하는 중…', false); } else accForm(b.dataset.m); }; });
}
function accForm(mode) {
  accMode = mode; const f = $('accf'); if (!f) return;
  f.hidden = !mode; $('accb').hidden = !!mode; if (!mode) return;
  accMsg('', false); $('au').value = mode === 'chpass' ? (account && account.user) || '' : ''; $('ap').value = ''; $('ap2').value = '';
  $('au').disabled = mode === 'chpass';
  $('apl').textContent = mode === 'chpass' ? '지금 비밀번호' : '비밀번호';
  $('ap2l').textContent = mode === 'chpass' ? '새 비밀번호' : '비밀번호 확인';
  $('ap').autocomplete = mode === 'login' || mode === 'chpass' ? 'current-password' : 'new-password'; $('ap2').autocomplete = 'new-password';
  $('ap2').hidden = $('ap2l').hidden = mode === 'login';
  $('accgo').textContent = { link: '연결하기', login: '로그인', chpass: '바꾸기' }[mode];
  const g = account && account.stats; $('accw').textContent = mode === 'login' && account && account.guest && g && g.games ? '⚠️ 지금 게스트 계정의 기록은 이 기기에서 볼 수 없게 돼요. 지키려면 먼저 아이디를 연결하세요.' : mode === 'link' ? '비밀번호는 서버에 원문 그대로 저장되지 않아요.' : '';
  (mode === 'chpass' ? $('ap') : $('au')).focus();
}
$('accx').onclick = () => accForm(null);
$('accf').onsubmit = e => {
  e.preventDefault();
  if (!ws || ws.readyState !== 1) return accMsg('서버에 연결되어 있지 않아요', true);
  const u = $('au').value.trim().toLowerCase(), p1 = $('ap').value, p2 = $('ap2').value;
  if (accMode !== 'chpass' && !/^[a-z0-9_]{3,16}$/.test(u)) return accMsg('아이디는 영어 소문자 · 숫자 · _ 로 3~16자예요', true);
  if (accMode === 'link' && p1 !== p2) return accMsg('비밀번호 확인이 맞지 않아요', true);
  if (accMode === 'login' ? !p1 : (accMode === 'chpass' ? p2 : p1).length < 8) return accMsg(accMode === 'login' ? '비밀번호를 입력해 주세요' : '비밀번호는 8자 이상이에요', true);   // 로그인은 예전에 만든 6~7자 비밀번호도 되니까 길이를 따지지 않아요
  accMsg('처리하는 중…', false);
  if (accMode === 'link') sendMsg({ type: 'link', user: u, pass: p1 });
  else if (accMode === 'login') sendMsg({ type: 'login', user: u, pass: p1 });
  else if (accMode === 'chpass') sendMsg({ type: 'chpass', old: p1, pass: p2 });
};
// ----- 설정창: 효과음 켜기/끄기 · 크기 (홈 화면과 게임 화면의 ⚙️ 버튼, M 키는 켜기/끄기만) -----
function paintSet() {
  const dg = $('adiag'); if (dg) dg.textContent = '오디오 상태: ' + (!actx ? '아직 안 켜짐 (화면을 한 번 눌러 주세요)' : ({ running: '재생 중', suspended: '멈춤 (화면을 눌러 주세요)', interrupted: '중단됨', closed: '닫힘' }[actx.state] || actx.state) + ' · ' + actx.sampleRate + 'Hz' + (actx.baseLatency ? ' · 지연 ' + Math.round(actx.baseLatency * 1000) + 'ms' : ''));   // 소리 문제를 알려 줄 때 이 줄을 보면 원인을 찾기 쉬워요
  const on = !SFX.muted, v = Math.round(SFX.volume * 100), t = $('fxon'), r = $('fxvol');
  if (!t) return;
  t.setAttribute('aria-checked', on ? 'true' : 'false'); t.querySelector('b').textContent = on ? '켜짐' : '꺼짐';
  r.value = v; r.disabled = !on; r.style.setProperty('--p', v + '%'); $('fxv').textContent = v + '%';
  $('setp').classList.toggle('off', !on);
  if (typeof BGM !== 'undefined') { const bo = !BGM.muted, bv = Math.round(BGM.volume * 100), bt = $('bgon'), br = $('bgvol'); bt.setAttribute('aria-checked', bo ? 'true' : 'false'); bt.querySelector('b').textContent = bo ? '켜짐' : '꺼짐'; br.value = bv; br.disabled = !bo; br.style.setProperty('--p', bv + '%'); $('bgv').textContent = bv + '%'; $('bgmsec').classList.toggle('off', !bo); }
  document.querySelectorAll('.setbtn').forEach(b => { b.classList.toggle('mute', !on); b.title = '설정' + (on ? '' : ' (효과음 꺼짐)'); });
}
const openSet = () => { $('setp').hidden = false; paintSet(); paintAcc(); accForm(null); $('fxon').focus(); clearInterval(openSet.t); openSet.t = setInterval(() => { if ($('setp').hidden) clearInterval(openSet.t); else paintSet(); }, 1000); };
const closeSet = () => { $('setp').hidden = true; };
// ===== 티어 안내 팝업 (홈 화면 '🏅 티어' 버튼 · 프로필 카드의 티어 배지) =====
function paintTierInfo() {
  const cur = account ? tierOfRp(account.rp) : null, placing = account && (account.placed | 0) < 5;
  const AI = ['easy', 'easy', 'normal', 'normal', 'hard', 'expert', 'insane', 'insane', 'insane'];
  const rows = TIER_LIST.map((tl, i) => {
    const apex = tl.key === 'apex', lo = i * 300, on = cur && cur.i === i && !placing;
    return `<div class="row${on ? ' cur' : ''}${apex ? ' apexrow' : ''}" style="--tc:${tl.col}">${emblemSvg(tl.key, apex ? 0 : 3, 34, { mini: true })}
      <div class="nm">${tl.name}${on ? '<em>나</em>' : ''}</div><div class="ai">랭크 AI · ${AI[i]}</div><div class="rg">${apex ? '2400 RP ~' : lo + ' ~ ' + (lo + 299)}</div></div>`;
  }).reverse().join('');
  let me = '';
  if (account) {
    const t = cur, pct = t.i === 8 ? 100 : Math.round((account.rp - t.lo));
    me = `<div class="me" style="--tc:${placing ? '#8fa8ff' : t.col}">${emblemSvg(t.key, t.div, 58, { mini: true })}<div class="mi">
      <b>${placing ? '배치고사 ' + (account.placed | 0) + '/5' : t.lh}${t.i === 8 && myRank ? ' #' + myRank : ''}</b>
      <span>${account.rp | 0} RP${placing ? ' · 5판 모두 난이도가 달라요 (easy → normal → hard → expert → insane)' : t.i < 8 ? ' · 다음 단계까지 ' + (t.hi - account.rp) + ' RP' : ' · 최고 티어'}</span>
      <div class="bar"><i style="width:${placing ? (account.placed | 0) * 20 : pct}%"></i></div></div></div>`;
  }
  const g = TIER_LIST[2];
  $('tierbody').innerHTML = `<div class="col">${me}
    <h5>티어 (9단계)</h5><div class="lad">${rows}</div></div>
    <div class="col"><h5>단계 · V자 계급장</h5>
    <div class="divs" style="--tc:${g.col}">
      <div class="d">${emblemSvg('gold', 1, 66)}<b>I</b>0~99</div>
      <div class="d">${emblemSvg('gold', 2, 66)}<b>II</b>100~199</div>
      <div class="d">${emblemSvg('gold', 3, 66)}<b>III</b>200~299</div>
    </div>
    <ul style="margin-top:6px"><li><i>${chevIcon(2, '#ffd23a')}</i><span>티어마다 <b>I → II → III</b> 세 단계가 있고, 한 단계는 <b>100 RP</b>예요. 채워진 V가 많을수록 높은 단계예요. III에서 100 RP를 더 모으면 다음 티어로 올라가요.</span></li></ul>
    <h5>점수 얻는 법</h5>
    <ul>
      <li><i>🏆</i><span><b>랭크전</b> · 내 티어에 맞춘 AI와 1:1 · 이기면 <span class="p">+25</span>, 지면 <span class="m">−20</span></span></li>
      <li><i>🤖</i><span><b>AI 솔로</b> (hard 이상) · 얻는 점수 × hard 0.6 · expert 0.8 · insane 0.9 · impossible 1 · 져도 점수가 깎이지 않아요 · 점수 상한은 없어요</span></li>
    </ul>
    </div><div class="col"><h5>추가 점수</h5><ul>
      <li><i>💥</i><span><b>파괴 보너스</b> · 한 대 부술 때마다 <span class="p">+2</span> (최대 +6)</span></li>
      <li><i>🚪</i><span><b>중간에 나가면</b> 꼴찌 점수에 <span class="m">−10</span> 더</span></li>
    </ul>
    <h5>보호 규칙</h5>
    <ul>
      <li><i>🎯</i><span><b>배치고사 5판</b> · 랭크전에서 판마다 AI 난이도가 달라요 (easy → normal → hard → expert → insane) · 이기면 100 · 200 · 300 · 400 · 500 RP, 지면 0 · 모두 이기면 오닉스 I 에서 시작해요 · 배치 중에는 AI 솔로로 점수를 받을 수 없어요</span></li>
      <li><i>🛡️</i><span><b>강등 보호</b> · 단계가 내려가기 전 <b>2판</b>, 티어가 내려가기 전 <b>3판</b>은 그 자리에서 버텨요</span></li>
      <li><i>🔰</i><span><b>아이언</b>은 잃는 점수 절반, <b>스틸</b>은 ×0.75</span></li>
    </ul>
    <h5>APEX</h5>
    <ul><li><i>👑</i><span><b>2400 RP</b>부터 APEX · 엠블럼에 <b>전체 순위</b>가 붙고, 이름 테두리가 무지개로 빛나요</span></li></ul></div>`;
}
function fitTier() {   // 가로 화면 그대로: 화면이 좁으면 통째로 줄이고, 높이가 모자라면 스크롤해요
  const b = $('tierp').querySelector('.tp2'), k = Math.min(1, (innerWidth - 20) / 1120);
  b.style.zoom = k; b.style.maxHeight = Math.floor(((window.visualViewport && visualViewport.height) || innerHeight) * .94 / k) + 'px';
}
addEventListener('resize', () => { if (!$('tierp').hidden) fitTier(); });
const openTier = () => { paintTierInfo(); $('tierp').hidden = false; fitTier(); $('tierp').querySelector('.tp2').scrollTop = 0; try { SFX.card(1); } catch (e) {} };
const closeTier = () => { $('tierp').hidden = true; };
$('tierh').onclick = openTier; $('pvTier').onclick = e => { e.stopPropagation(); openTier(); };
$('tierx').onclick = closeTier; $('tierok').onclick = closeTier;
$('tierp').onclick = e => { if (e.target === $('tierp')) closeTier(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tierp').hidden) { e.stopPropagation(); closeTier(); } });
// ===== 📊 탱크 승률 통계 팝업 =====
let tstat = null, tstMode = '*', tstSort = 'all';   // tstMode: '*' = 모든 모드 합계 · tstSort: 정렬 기준 (all 합계 · pvp 사람전 · ai AI전)
const TST_MODES = [['ffa', '일반전'], ['team', '팀전'], ['bo3', 'BO5'], ['squad', '드래프트'], ['chaos', '카오스'], ['tournament', '토너먼트'], ['bo3t', 'BO5 팀전'], ['squadt', '드래프트 팀전'], ['chaost', '카오스 팀전'], ['disaster', '자연재해']], TST_MIN = 5;   // TST_MIN: 이 판 수 이상 나온 탱크만 순위에 넣어요 (표본이 적으면 승률이 믿기 어려워요)
const tstSum = (bucket, mode) => {   // 탱크별 [승, 판] — mode '*' 이면 모든 모드를 더해요
  const out = {};
  (mode === '*' ? TST_MODES.map(x => x[0]) : [mode]).forEach(m => { const src = bucket && bucket[m]; if (!src) return; Object.keys(src).forEach(t => { const v = src[t]; if (!Array.isArray(v)) return; const o = out[t] = out[t] || [0, 0]; o[0] += v[0] | 0; o[1] += v[1] | 0; }); });
  return out;
};
function paintTstat() {
  $('tsttabs').innerHTML = [['*', '전체 모드'], ...TST_MODES].map(([k, n]) => `<button data-m="${k}" class="${k === tstMode ? 'on' : ''}">${n}</button>`).join('');
  $('tstflt').innerHTML = '<span class="fl">정렬 기준</span>' + [['all', '합계'], ['pvp', '👤 사람전'], ['ai', '🤖 AI전']].map(([k, n]) => `<button data-f="${k}" class="${k === tstSort ? 'on' : ''}">${n}</button>`).join('');
  const L = $('tstlist'), S = $('tstsum');
  if (!tstat) { S.innerHTML = ''; L.innerHTML = '<div class="empty">불러오는 중...</div>'; $('tstnote').textContent = ''; return; }
  const A = tstSum(tstat.all, tstMode), P = tstSum(tstat.pvp, tstMode), I = {};   // A: AI 가 낀 판까지 모두 · P: 사람끼리만 한 판 · I: AI 가 함께한 판 (= A − P)
  Object.keys(A).forEach(t => { const p = P[t] || [0, 0], g = A[t][1] - p[1]; if (g > 0) I[t] = [Math.max(0, A[t][0] - p[0]), g]; });
  const cols = { all: A, pvp: P, ai: I }, KEYS = ['all', 'pvp', 'ai'];
  const rows = TANKS.map(t => { const o = { k: t[0], n: t[1] }; let any = false; KEYS.forEach(c => { const v = cols[c][t[0]]; o[c] = v && v[1] > 0 ? { w: v[0], g: v[1], r: v[0] / v[1] } : null; if (o[c]) any = true; }); return any ? o : null; }).filter(Boolean);
  const top = c => { const l = rows.filter(x => x[c] && x[c].g >= TST_MIN).sort((a, b) => b[c].r - a[c].r || b[c].g - a[c].g)[0]; return l ? `${l.n}<em>${(l[c].r * 100).toFixed(1)}%</em>` : '<span class="none">집계 중</span>'; };
  const cnt = c => Object.keys(cols[c]).reduce((n, t) => n + cols[c][t][1], 0);
  S.innerHTML = `<div class="sm"><small>🏆 합계 1위</small><b>${top('all')}</b><small>집계 ${cnt('all')}건</small></div><div class="sm pv"><small>👤 사람전 1위</small><b>${top('pvp')}</b><small>집계 ${cnt('pvp')}건</small></div><div class="sm ai"><small>🤖 AI전 1위</small><b>${top('ai')}</b><small>집계 ${cnt('ai')}건</small></div>`;
  if (!rows.length) { L.innerHTML = `<div class="empty">아직 ${tstMode === '*' ? '' : TST_MODES.find(x => x[0] === tstMode)[1] + ' '}기록이 없어요<br>판이 끝날 때마다 여기에 쌓여요</div>`; $('tstnote').textContent = ''; return; }
  const sk = tstSort, ok = x => x[sk] && x[sk].g >= TST_MIN;
  const by = (a, b) => (b[sk] ? b[sk].r : -1) - (a[sk] ? a[sk].r : -1) || (b[sk] ? b[sk].g : 0) - (a[sk] ? a[sk].g : 0);
  const main = rows.filter(ok).sort(by), few = rows.filter(x => !ok(x)).sort(by);
  const cell = (v, c) => v ? `<span class="c ${c}${v.g < TST_MIN ? ' dim' : ''}"><b class="tpc${v.r < .5 ? ' lo' : ''}">${(v.r * 100).toFixed(1)}%</b><span class="bar"><i style="width:${Math.round(v.r * 100)}%"></i></span><small>${v.w}승 / ${v.g}판</small></span>` : `<span class="c ${c} none"><b class="tpc">–</b><span class="bar"></span><small>기록 없음</small></span>`;
  const row = (x, i, dim) => `<div class="tr"><span class="rk">${dim ? '·' : i + 1}</span><span class="nm">${x.n}</span>${cell(x.all, 'all')}${cell(x.pvp, 'pvp')}${cell(x.ai, 'ai')}</div>`;
  const hd = (c, n) => `<span class="${c === sk ? 'on' : ''}">${n}${c === sk ? ' ▼' : ''}</span>`;
  L.innerHTML = `<div class="tr hd"><span></span><span>탱크</span>${hd('all', '합계 승률')}${hd('pvp', '👤 사람전')}${hd('ai', '🤖 AI전')}</div>` + main.map((x, i) => row(x, i, false)).join('') + few.map(x => row(x, 0, true)).join('');
  $('tstnote').textContent = `👤 사람전 = 사람끼리만 한 판 · 🤖 AI전 = AI가 함께한 판 · ${TST_MIN}판 이상 나온 탱크만 순위에 넣고 흐린 칸은 판 수가 적어요${tstMode === '*' ? ' · 모든 모드를 합친 승률이에요 (웨이브 서바이벌 제외)' : ''}${tstMode === 'squad' || tstMode === 'squadt' ? ' · 드래프트는 편성한 탱크 모두에 한 판씩 세요' : ''}${tstMode === 'bo3' || tstMode === 'bo3t' ? ' · BO5 밴픽도 함께 세고 한 세트가 한 판이에요' : ''}`;
}
const tstFit = () => { const b = $('tstp').querySelector('.tp2'), k = Math.min(1, (innerWidth - 20) / 760); b.style.zoom = k; b.style.maxHeight = Math.floor(((window.visualViewport && visualViewport.height) || innerHeight) * .94 / k) + 'px'; };
addEventListener('resize', () => { if (!$('tstp').hidden) tstFit(); });
const openTstat = () => { paintTstat(); $('tstp').hidden = false; tstFit(); $('tstp').querySelector('.tp2').scrollTop = 0; sendMsg({ type: 'tstat' }); try { SFX.card(1); } catch (e) {} };
const closeTstat = () => { $('tstp').hidden = true; };
$('tstath').onclick = openTstat; $('tstx').onclick = closeTstat; $('tstok').onclick = closeTstat;
$('tstp').onclick = e => { if (e.target === $('tstp')) return closeTstat(); const b = e.target.closest('button[data-m],button[data-f]'); if (!b) return; if (b.dataset.m) tstMode = b.dataset.m; else tstSort = b.dataset.f; paintTstat(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tstp').hidden) { e.stopPropagation(); closeTstat(); } });
document.querySelectorAll('.setbtn').forEach(b => { b.onclick = openSet; });
$('setp').onclick = e => { if (e.target === $('setp')) closeSet(); };   // 바깥을 누르면 닫혀요
$('setx').onclick = closeSet; $('setok').onclick = closeSet;
$('fxon').onclick = () => { SFX.setMuted(!SFX.muted); if (!SFX.muted) SFX.boom(null, .7, 'set'); };   // 켤 때 '쿵' 하고 확인시켜 줘요
$('fxvol').oninput = e => SFX.setVolume(e.target.value / 100);
$('bgon').onclick = () => { BGM.setMuted(!BGM.muted); paintSet(); if (!BGM.muted) bgmScene(); };
$('bgvol').oninput = e => { BGM.setVolume(e.target.value / 100); paintSet(); };
$('fxvol').onchange = () => SFX.boom(null, 1, 'set');   // 손을 떼면 바뀐 크기로 한 번 들려줘요
$('fxtest').onclick = () => { audio(); SFX.fire({ by: -1, kind: 'basic' }); setTimeout(() => SFX.boom(null, 1.5, 'set'), 700); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('setp').hidden) { e.stopPropagation(); closeSet(); } });
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button'); if (b && !b.disabled && !['fire', 'elem', 'fxon', 'fxtest'].includes(b.id)) SFX.tap(); }, true);   // 버튼을 누를 때 작은 딸깍
setInterval(() => SFX.ambient(!$('game').hidden && !!st && !!st.players, windNow), 1600);   // 게임 화면에 있는 동안 바람 소리가 은은하게 (돌풍처럼 1.6초마다 세기가 출렁여요)
// ===== BGM: 파일 없이 게임 안에서 실시간으로 연주해요 =====
// 16분음표 단위로 조금 앞서 예약해 두는 방식이라 화면이 버벅여도 박자가 흔들리지 않아요.
// 곡: lobby(대기) · battle(전투, 판마다 조성·템포가 달라요) · select(증강·탱크 선택) · win · lose(짧은 마무리)
// 긴박 모드(setTense)는 전투 곡 위에 층을 더해요. 폭발 때 duck() 으로 잠깐 작아져요.
const BGM = (() => {
  let a = null, master = null, duckG = null, verb = null, wn = null, cur = null, timer = 0, tense = 0, muted = ls.get('bgm_mute') === '1', vol = ls.get('bgm_vol') === '' ? .6 : Math.max(0, Math.min(1, +ls.get('bgm_vol') || 0));   // 설정창: BGM 켜기/끄기 · 크기 (기본 60%)
  const G = .45;   // 효과음보다 확실히 작게 (BGM 크기 100% 일 때의 최대치)
  const M = n => 440 * Math.pow(2, (n - 69) / 12), R = (x, y) => x + Math.random() * (y - x), H = () => R(-.004, .004);   // H: 사람이 치듯 살짝 흔들리는 타이밍
  const LOOK = .6;   // 0.6초 앞까지 미리 예약해요 — 화면 전환처럼 잠깐 버벅여도 음악은 끊기지 않아요
  const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function init() {
    a = actx; if (!a || a.state !== 'running') return null;
    if (!master) {
      master = a.createGain(); master.gain.value = vol * G; duckG = a.createGain(); master.connect(duckG); duckG.connect(bgmOut(a));
      const ir = a.createBuffer(2, a.sampleRate * 2.8, a.sampleRate);   // 넓은 공간 잔향
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 2.6); }
      verb = a.createConvolver(); verb.buffer = ir; const vs = a.createGain(); vs.gain.value = .28; const vl = a.createBiquadFilter(); vl.type = 'lowpass'; vl.frequency.value = 3000;
      master.connect(vs); vs.connect(verb); verb.connect(vl); vl.connect(duckG);
      wn = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const w = wn.getChannelData(0); for (let k = 0; k < w.length; k++) w[k] = Math.random() * 2 - 1;
    }
    return a;
  }
  // ---------- 악기 ----------
  function env(g, t, v, at, d, rel) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + Math.max(at, d)); g.gain.exponentialRampToValueAtTime(.0005, t + d + rel); }
  function noise(dst, t, d, v, type, f, q = .8, at = .002, f1) {
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = wn; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0005, t + d);
    s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + d + .05);
  }
  function pad(dst, t, notes, d, v, lp = 800, at = 1) {   // 신스 패드: 살짝 어긋난 톱니파 두 개 + 한 옥타브 아래 사인파, 부드럽게 걸러요
    const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .4; f.connect(g); g.connect(dst);
    env(g, t, v, at, d, 1.6);
    notes.forEach(n => { [-7, 7].forEach(dt => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = M(n); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + d + 1.7); }); const s = a.createOscillator(); s.frequency.value = M(n - 12); const sg = a.createGain(); sg.gain.value = .5; s.connect(sg); sg.connect(f); s.start(t); s.stop(t + d + 1.7); });
    return f;
  }
  function bass(dst, t, n, d, v, lp = 380) {   // 두꺼운 베이스: 사인 + 삼각파, 툭 하고 시작해요
    const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp * 2.2, t); f.frequency.exponentialRampToValueAtTime(lp, t + .12); f.connect(g); g.connect(dst);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(v * .55, t + .15); g.gain.setValueAtTime(v * .55, t + d * .8); g.gain.exponentialRampToValueAtTime(.0005, t + d + .12);
    [['sine', 1, 1], ['triangle', 2, .35]].forEach(([ty, m, gv]) => { const o = a.createOscillator(), og = a.createGain(); o.type = ty; o.frequency.value = M(n) * m; og.gain.value = gv; o.connect(og); og.connect(f); o.start(t); o.stop(t + d + .2); });
  }
  function drum(dst, t, v, f0 = 62, d = .5) {   // 큰북: 낮게 떨어지는 '둥' + 가죽 때리는 소리
    const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f0 * 1.8, t); o.frequency.exponentialRampToValueAtTime(f0 * .7, t + .12); o.frequency.exponentialRampToValueAtTime(f0 * .55, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + .05);
    noise(dst, t, .07, v * .35, 'lowpass', 1200);
  }
  function snare(dst, t, v) { noise(dst, t, .17, v, 'bandpass', 1900, .7); noise(dst, t, .05, v * .5, 'highpass', 5500); const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + .06); env(g, t, v * .35, .002, .01, .07); o.connect(g); g.connect(dst); o.start(t); o.stop(t + .12); }   // 군악대 스네어
  function hat(dst, t, v, open) { noise(dst, t, open ? .28 : .045, v, 'highpass', 7500, .7); }
  function tom(dst, t, n, v) { drum(dst, t, v, M(n), .4); }
  function pluck(dst, t, n, v, dec = .45) {   // 아르페지오용 퉁기는 소리
    const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(3500, t); f.frequency.exponentialRampToValueAtTime(900, t + dec); f.connect(g); g.connect(dst);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + dec);
    [['triangle', 1, 1], ['sine', 2, .3]].forEach(([ty, m, gv]) => { const o = a.createOscillator(), og = a.createGain(); o.type = ty; o.frequency.value = M(n) * m; og.gain.value = gv; o.connect(og); og.connect(f); o.start(t); o.stop(t + dec + .05); });
  }
  function bell(dst, t, n, v) { [[1, 1, 3.2], [2.76, .35, 1.6], [5.4, .15, .8]].forEach(([m, gv, d]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = M(n) * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * gv, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + .05); }); }   // 멀리서 울리는 금속 종
  function trem(dst, t, n, d, v) {   // 떨리는 현악기 (긴박 모드)
    const f = a.createBiquadFilter(), g = a.createGain(), tg = a.createGain(), l = a.createOscillator(), lg = a.createGain();
    f.type = 'lowpass'; f.frequency.value = 2400; tg.gain.value = .55; l.frequency.value = 12; lg.gain.value = .45; l.connect(lg); lg.connect(tg.gain);
    f.connect(tg); tg.connect(g); g.connect(dst); env(g, t, v, .25, d, .5);
    [-9, 9].forEach(dt => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = M(n); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + d + .6); });
    l.start(t); l.stop(t + d + .6);
  }
  const echo = (tr, time, fb) => { if (tr.dl) return tr.dl; const d = a.createDelay(1), g = a.createGain(), w = a.createGain(), f = a.createBiquadFilter(); d.delayTime.value = time; g.gain.value = fb; w.gain.value = .5; f.type = 'lowpass'; f.frequency.value = 2200; d.connect(f); f.connect(g); g.connect(d); f.connect(w); w.connect(tr.g); return tr.dl = d; };
  const chordOf = (root, deg) => deg.map(x => root + x);

  // ---------- 곡 ----------
  const MINOR = { i: [0, 3, 7], VI: [-4, 0, 3], III: [3, 7, 10], VII: [-2, 2, 5], iv: [5, 8, 12], V: [7, 11, 14] };
  const TR = {
    lobby: {   // 대기 중인 기갑부대: 느리고 어두운 앰비언트
      name: '로비', bpm: 70,
      init(tr) { tr.root = 50; tr.prog = ['i', 'VI', 'III', 'VII']; tr.mode = '단조'; },
      step(tr, s, t, sp) {
        const bar = tr.bar, B = sp * 16;
        if (s === 0 && bar % 2 === 0) { const c = MINOR[tr.prog[(bar / 2) % 4]]; pad(tr.g, t, chordOf(tr.root + 12, c), B * 2, .055, 650, 1.6); bass(tr.g, t, tr.root - 12 + c[0] % 12, B * 2, .16, 220); }
        if (s === 0 && bar % 2 === 0) drum(tr.g, t + H(), .5, 52, 1.4);
        if (s === 10 && bar % 2 === 1 && Math.random() < .6) drum(tr.g, t + H(), .22, 58, .9);
        if (s === 6 && bar % 4 === 3 && Math.random() < .7) bell(tr.g, t, tr.root + 24 + [0, 3, 7, 10, 12][Math.floor(Math.random() * 5)], .05);
        if (s === 0 && Math.random() < .12) noise(tr.g, t + R(0, B), .4, .025, 'bandpass', 1600, 2, .05);   // 무전 잡음
      },
    },
    battle: {   // 포격 준비: 묵직한 행진 리듬 + 질주하는 베이스 (판마다 조성·템포가 달라요)
      name: '전투',
      init(tr) { tr.bpm = [92, 96, 100][Math.floor(Math.random() * 3)]; tr.root = [45, 47, 50, 52, 48][Math.floor(Math.random() * 5)]; tr.mode = '단조'; tr.A = ['i', 'i', 'VI', 'VII']; tr.Bp = ['i', 'iv', 'VI', 'V']; },
      step(tr, s, t, sp) {
        const bar = tr.bar, sec = Math.floor(bar / 4) % 2, c = MINOR[(sec ? tr.Bp : tr.A)[bar % 4]], r = tr.root + c[0], B = sp * 16, fill = bar % 8 === 7;
        if (s === 0) pad(tr.g, t, chordOf(tr.root + 12, c), B * .95, .035, 600, .3);
        const gal = [1, 0, .7, .6, 1, 0, .8, 0, 1, 0, .7, .6, 1, 0, .8, 0][s];   // 다다둥 다다둥 — 질주하는 베이스
        if (gal) bass(tr.g, t + H(), r - 12 + (s === 6 || s === 14 ? 12 : 0), sp * (gal === 1 ? 1.6 : .9), .2 * gal);
        if (!fill) {
          if (s === 0 || s === 8 || (sec && s === 6) || s === 14 && bar % 2) drum(tr.g, t + H(), s === 0 ? .7 : .5);
          if (s === 4 || s === 12) snare(tr.g, t + H(), .32);
          if ((s === 7 || s === 15) && Math.random() < .7) snare(tr.g, t + H(), .07);   // 고스트 노트
        } else {   // 8마디마다 북 연타 필인
          if (s < 8) { if (s % 2 === 0) drum(tr.g, t + H(), .55); if (s === 4) snare(tr.g, t, .3); }
          else { snare(tr.g, t + H(), .1 + .03 * (s - 8)); if (s % 2 === 0) tom(tr.g, t, r + 12 - (s - 8), .35); }
        }
        if (s === 0 && bar % 4 === 0) drum(tr.g, t, .55, 44, 1.4);   // 4마디마다 크게 울리는 큰북
        if (s === 0 && bar % 8 === 0) noise(tr.g, t, 1.6, .05, 'highpass', 6000, .5, .01);   // 심벌
        // 긴박 층 (tr.tg 크기로 켜고 꺼요)
        hat(tr.tg, t + H(), s % 4 === 2 ? .09 : s % 2 ? .035 : .055, s === 14);
        if (s % 4 === 2) drum(tr.tg, t + H(), .28, 75, .25);
        if (s === 0) { trem(tr.tg, t, tr.root + 24 + c[0], B * .95, .03); trem(tr.tg, t, tr.root + 24 + c[2], B * .95, .022); }
        if (s === 0 && bar % 2 === 1) trem(tr.tg, t, tr.root + 36 + c[1], B * .95, .012);
      },
    },
    select: {   // 작전 회의: 느리고 낮게 깔린 화음 + 시계처럼 일정한 맥박 + 생각하듯 띄엄띄엄 떨어지는 음 — 차분하게 집중할 수 있게
      name: '선택 화면', bpm: 64,
      init(tr) { tr.root = 50; tr.mode = '도리안'; tr.prog = [[0, 7, 14], [-4, 3, 10], [5, 9, 12], [-2, 5, 9]]; tr.motif = [[0, 14], [6, 12], [10, 10], [12, 7]]; echo(tr, 60 / 64 * .75, .38); },
      step(tr, s, t, sp) {
        const bar = tr.bar, B = sp * 16, c = tr.prog[Math.floor(bar / 2) % 4];
        if (s === 0 && bar % 4 === 0) pad(tr.g, t, [tr.root - 12, tr.root - 5], B * 4, .045, 320, 2.5);   // 바닥에 깔린 낮은 울림 (근음 + 5도)
        if (s === 0 && bar % 2 === 0) { pad(tr.g, t, chordOf(tr.root, c), B * 2, .03, 520, 1.8); bass(tr.g, t, tr.root - 24 + (c[0] + 12) % 12, B * 2, .09, 160); }
        if (s % 4 === 0) noise(tr.g, t + H(), .025, s === 0 ? .03 : .018, 'bandpass', 3200, 6);   // 째깍 — 시계처럼 일정한 맥박
        if (s === 0 || s === 3) drum(tr.g, t, s === 0 ? .14 : .08, 48, .35);   // 쿵-쿵 낮은 심장 박동
        if (bar % 2 === 1) tr.motif.forEach(([st, iv]) => { if (s === st) pluck(tr.dl, t + H(), tr.root + 12 + c[0] + iv, .05, 1.4); });   // 생각하듯 띄엄띄엄
        if (s === 8 && bar % 8 === 6) bell(tr.g, t, tr.root + 24 + c[2], .025);
      },
    },
    win: {   // 승리: 스네어 연타 → 장조 화음이 활짝
      name: '승리', once: 4.2,
      play(tr, t) {
        const root = 48;
        for (let k = 0; k < 24; k++) snare(tr.g, t + k * .045, .05 + .008 * k);
        const T = t + 1.1; drum(tr.g, T, .6, 50, 1.5); drum(tr.g, T, .3, 80, .6); noise(tr.g, T, 2.6, .08, 'highpass', 5000, .5, .005);
        pad(tr.g, T, [root + 12, root + 16, root + 19, root + 24], 2.2, .08, 2200, .02); bass(tr.g, T, root - 12, 2.4, .25, 400);
        [0, 4, 7, 12, 16].forEach((n, k) => bell(tr.g, T + .08 * k, root + 24 + n, .05));
      },
    },
    lose: {   // 패배: 낮은 화음이 가라앉으며 사라져요
      name: '패배', once: 5,
      play(tr, t) {
        const root = 50, f = pad(tr.g, t, [root, root + 3, root + 7], 3.4, .07, 900, .4); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + 4);
        [0, -2, -4, -5].forEach((n, k) => bass(tr.g, t + k * .85, root - 12 + n, .9, .2, 260));
        drum(tr.g, t + 3.4, .45, 46, 1.6);
      },
    },
  };

  function tick() {
    if (!cur || !cur.def.step) return;
    const sp = 60 / cur.bpm / 4, now = a.currentTime;
    while (cur.next < now - .03) { cur.step++; if (cur.step % 16 === 0) cur.bar++; cur.next += sp; }   // 화면이 오래 멈췄다면 놓친 박자는 건너뛰어요 (한꺼번에 몰아서 울리면 버벅이며 깨져요)
    while (cur.next < now + LOOK) { cur.def.step(cur, cur.step % 16, cur.next, sp); cur.step++; if (cur.step % 16 === 0) cur.bar++; cur.next += sp; }
  }
  function fadeOut(tr, sec = .8) { if (!tr) return; const t = a.currentTime; tr.g.gain.cancelScheduledValues(t); tr.g.gain.setTargetAtTime(0, t, sec / 3); setTimeout(() => { try { tr.g.disconnect(); } catch (e) {} }, sec * 1000 + 2500); }
  function play(name) {
    if (muted || !init()) return;
    const def = TR[name]; if (!def) return;
    if (cur && cur.name === name && !def.once) return;
    if (cur) fadeOut(cur);
    const t = a.currentTime + .08, tr = { name, def, bpm: def.bpm, step: 0, bar: 0, next: t, g: a.createGain(), tg: a.createGain() };
    tr.g.connect(master); tr.tg.connect(tr.g); tr.tg.gain.value = name === 'battle' ? tense : 0;
    tr.g.gain.setValueAtTime(0, a.currentTime); tr.g.gain.linearRampToValueAtTime(1, t + (def.once ? .02 : 1.2));
    def.init && def.init(tr);
    cur = tr;
    if (def.once) { def.play(tr, t); setTimeout(() => { if (cur === tr) cur = null; }, def.once * 1000); }
    else if (!timer) timer = setInterval(tick, 60);
    tick();
  }
  function stop() { if (cur) { fadeOut(cur, .6); cur = null; } }
  function setTense(on) { tense = on ? 1 : 0; if (cur && a) cur.tg.gain.setTargetAtTime(cur.name === 'battle' ? tense : 0, a.currentTime, .6); }
  function duck() { if (!duckG || !a) return; const t = a.currentTime; duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(.4, t, .03); duckG.gain.setTargetAtTime(1, t + .35, .35); }   // 폭발할 때 잠깐 작아졌다가 돌아와요
  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); ls.set('bgm_vol', String(vol)); if (master && a) master.gain.setTargetAtTime(vol * G, a.currentTime, .05); }
  function setMuted(v) { muted = !!v; ls.set('bgm_mute', muted ? '1' : ''); if (muted) stop(); }
  const info = () => cur ? { name: cur.def.name, key: cur.root != null ? KEYS[cur.root % 12] + ' ' + cur.mode : '', bpm: cur.bpm || 0, bar: cur.bar + 1, once: !!cur.def.once } : null;
  const playing = () => cur ? cur.name : null;
  return { play, stop, setTense, duck, setVolume, setMuted, info, playing, get tense() { return tense; }, get volume() { return vol; }, get muted() { return muted; } };
})();

// 소리 쪽에서 오류가 나도 게임은 절대 멈추지 않게 감싸 둬요
const safeWrap = o => Object.keys(o).forEach(k => { const d = Object.getOwnPropertyDescriptor(o, k); if (typeof d.value === 'function') { const f = d.value; o[k] = (...a) => { try { return f(...a); } catch (e) { console.warn('sound:', k, e); } }; } });
safeWrap(SFX); safeWrap(BGM);
const bgmOut = a => a.destination;
// ----- 화면에 맞춰 BGM 고르기: 홈·대기실 = 로비 · 증강/탱크 선택 = 선택 화면 · 게임 중 = 전투(내 체력 30% 이하 또는 여럿 중 둘만 남으면 긴박) · 끝나면 승리/패배 마무리 -----
let bgmGid = null, bgmEnd = null;
function bgmScene() {
  if (BGM.muted || document.hidden) { BGM.stop(); return; }
  if (!actx || actx.state !== 'running') return;   // 첫 터치 전에는 소리를 낼 수 없어요
  const inGame = !$('game').hidden && st && st.type === 'state' && st.players;
  if (!inGame) { bgmEnd = null; BGM.play('lobby'); return; }
  const ended = st.winner != null && st.winner !== -1;
  if (ended) { if (bgmEnd !== st.gid) { bgmEnd = st.gid; const pl = BGM.playing(); if (pl !== 'win' && pl !== 'lose') BGM.stop(); } return; }   // 마무리 곡이 끝나면 조용히
  if ((($('aug') && !$('aug').hidden) || !$('bop').hidden)) { BGM.play('select'); return; }
  if (bgmGid !== st.gid) { bgmGid = st.gid; if (BGM.playing() === 'battle') BGM.stop(); }   // 새 판: 조성·템포를 새로 뽑아요
  const p = me >= 0 && st.players[me], on = st.players.filter(q => q.on), alive = on.filter(q => q.hp > 0);
  BGM.setTense(st.phase === 'play' && ((p && p.on && p.hp > 0 && p.hp <= (p.maxHp || 100) * .3) || (on.length > 2 && alive.length === 2)));
  if (BGM.playing() !== 'battle' && BGM.playing() !== 'win' && BGM.playing() !== 'lose') BGM.play('battle');
}
setInterval(bgmScene, 700);
paintSet();
// ===== 🗺️ 어드벤처 =====
const BOSS_LOOK = { '강철 거신': ['b_steel', '#c9d3f2'], '화염 군주': ['b_flame', '#ff6a3d'], '심연의 포대': ['b_abyss', '#b98cff'], '폭풍 전함': ['b_storm', '#7df3ff'], '숲의 수호자': ['b_grove', '#6dff9a'], '모래 폭군': ['b_sand', '#ffc24d'], '빙하 거인': ['b_glacier', '#a8e6ff'], '별의 사신': ['b_reaper', '#ff7ad9'], '유적의 뱀신': ['b_serpent', '#3dffb0'], '늪지 마녀': ['b_witch', '#a6ff3d'], '네온 군단장': ['b_neon', '#ff3dd8'], '심해의 크라켄': ['b_kraken', '#2e8bff'] };   // 👑 보스 전용 탱크   // 보스 모습 (탄 패턴이 바뀌어도 모습은 그대로)
function bossAura(col, now) {   // 탱크 좌표계(×2 배율) 안에서: 뒤쪽에 일렁이는 기운 + 머리 위 왕관
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const pu = .85 + .15 * Math.sin(now / 300), g = ctx.createRadialGradient(0, -14, 4, 0, -14, 46 * pu);
  g.addColorStop(0, rgba(col, .35)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -14, 46 * pu, 0, 7); ctx.fill();
  for (let k = 0; k < 6; k++) { const a = now / 900 + k * Math.PI / 3, r = 30 + 4 * Math.sin(now / 200 + k); ctx.fillStyle = rgba(col, .5); ctx.beginPath(); ctx.arc(Math.cos(a) * r, -14 + Math.sin(a) * r * .5, 1.6, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.translate(0, -36 + Math.sin(now / 400) * 1.2);   // 왕관
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-7, -5); ctx.lineTo(-3.5, -2); ctx.lineTo(0, -7); ctx.lineTo(3.5, -2); ctx.lineTo(7, -5); ctx.lineTo(7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(0, -2, 1.2, 0, 7); ctx.fill();
  ctx.restore();
}
let bossPatKey = null, advIntroKey = null;
function advHud() {   // 보스 체력바(화면 위 가운데) · 보스 패턴 배너 · 스테이지 시작 배너
  const bb = $('bossbar'); if (!bb) return;
  { const fc = $('fusechip'), q = st && st.players && me >= 0 ? st.players[me] : null, f = q && q.fuse; fc.hidden = !(st && st.adv && f && f.length && st.winner === -1);   // 🧬 융합 중인 탱크 표시
    if (!fc.hidden) fc.style.top = '100px';
    if (!fc.hidden) { const k = q.tank + '|' + f.join(','); if (fc.dataset.k !== k) { fc.dataset.k = k; const hi = harmInfo([q.tank === 'splitter' && (q.elem | 0) % 2 ? 'burster' : q.tank, ...f]); fc.innerHTML = `🧬 <b>${esc(hi.name)}</b>` + (hi.res.length ? ` <em>✨ ${hi.res.map(x => esc(x[0])).join(' · ')}</em>` : '') + (f.length >= 2 ? ' <em>3중</em>' : ''); fc.title = hi.lines.join(' · '); } } }
  const bi = st && st.players ? st.players.findIndex(q => q && q.on && q.boss && q.hp > 0) : -1;
  bb.hidden = !(st && st.adv && bi >= 0 && st.winner === -1);
  if (!bb.hidden) { const q = st.players[bi], L = BOSS_LOOK[q.boss] || ['', '#ff3b5c']; bb.style.setProperty('--bc', L[1]); const sp = q.name.indexOf(' '); bb.querySelector('.bn').textContent = q.boss; bb.querySelector('.be').textContent = sp > 0 && q.name.slice(sp + 1) === q.boss ? q.name.slice(0, sp) : '👑'; bb.querySelector('.bh').textContent = `${Math.max(0, Math.ceil(q.hp))} / ${q.maxHp}`; const pf = Math.max(0, q.hp / q.maxHp * 100) + '%'; bb.querySelector('.bb i').style.width = pf; bb.querySelector('.bb s').style.width = pf; { const su = bb.querySelector('.bb u'); if (su) { const sf = Math.min(100 - q.hp / q.maxHp * 100, (q.sh || 0) / q.maxHp * 100); su.style.left = pf; su.style.width = Math.max(0, sf) + '%'; } bb.querySelector('.bp').dataset.ab = BOSS_AB[q.boss] ? BOSS_AB[q.boss][0] : ''; } bb.classList.toggle('low', q.hp / q.maxHp <= .3); bb.classList.toggle('fly', !!anim); if (bb._hp != null && q.hp < bb._hp) { bb.classList.remove('hit'); void bb.offsetWidth; bb.classList.add('hit'); } bb._hp = q.hp;
    bb.querySelector('.bp').textContent = st.bossPat && st.bossPat.i === bi ? `⚠ ${st.bossPat.name}` : ''; }
  if (st && st.adv && st.phase === 'play' && st.winner === -1) {
    const k = st.adv.n + ':' + (st.gid || ''); if (advIntroKey !== k) { advIntroKey = k; const a = st.adv; showBanner(a.kind === 'boss' ? `👑 ${a.c}-5 보스 · ${a.boss}` : `🗺️ 스테이지 ${a.c}-${a.s}`, a.kind === 'boss' ? '거대 보스가 나타났어요! 차례마다 공격 패턴이 바뀌어요' : a.s === 1 ? `챕터 ${a.c} 시작 · 몹을 모두 쓰러뜨리세요` : '몹을 모두 쓰러뜨리세요'); }
    const bp = st.bossPat; if (!bp || st.turn !== bp.i || anim) { if (!anim) bossPatKey = null; } else if (!bossPatKey) { bossPatKey = 1; const bl = BOSS_LOOK[bp.boss]; bossCall(bp.icon, bp.sig ? '필살탄' : '패턴', bp.name.replace('💥 ', ''), bl ? bl[1] : '#ff6a7a', !!bp.sig); if (bp.sig) { FX.flash = Math.max(FX.flash, .25); FX.shake = Math.max(FX.shake, 10); } else FX.shake = Math.max(FX.shake, 5); }   // 보스 차례가 시작될 때 한 번
  }
}
function showAdvReward(m) {   // 🎁 보상 스테이지: 카드 3장 중 하나
  hideWaveClear(true); hideAdvClear();
  const box = $('advrw'); box.hidden = false;
  box.querySelector('.art').textContent = `🎁 보상 스테이지 ${m.c}-${m.s}`;
  const RC = { common: '#c9d3f2', rare: '#4dd2ff', epic: '#c06bff', legendary: '#ffb62e' };
  box.querySelector('.arcs').innerHTML = m.cards.map((c, k) => `<button class="rwc" style="--rc:${c.t === 'aug' ? RC[c.rarity] || '#c9d3f2' : '#ffd23f'};--i:${k}" data-k="${k}"><span class="rk">${c.t === 'aug' ? (c.lv > 1 ? `⬆ 증강 강화 Lv${c.lv}` : '✨ 새 증강') : '🎁 보급품'}</span><span class="ri">${c.icon}</span><b>${c.name}</b><small>${c.desc}</small></button>`).join('');
  box.querySelectorAll('.rwc').forEach(b => b.onclick = () => { if (box.dataset.picked) return; box.dataset.picked = '1'; b.classList.add('on'); box.querySelectorAll('.rwc').forEach(x => { if (x !== b) x.classList.add('dim'); }); SFX.stamp && SFX.stamp(); sendMsg({ type: 'advPick', k: +b.dataset.k }); });
  delete box.dataset.picked; SFX.card && SFX.card(3);
}
function hideAdvClear() { const v = $('aclr'); if (v) { aclrT.forEach(clearTimeout); aclrT = []; v.hidden = true; v.className = ''; } }
function showAdvTank(m) {   // 👑 보스 처치 보상: 홀수 챕터 = 🧬 융합 턴 · 짝수 챕터 = 🔁 교체 턴
  if (relicWait || relicOn) { relicTk = m; return; }
  hideWaveClear(true); hideAdvClear();
  const box = $('advtk'), TD = Object.fromEntries(TANKS.map(t => [t[0], t[2]])); box.hidden = false; delete box.dataset.picked;
  const fu = m.fuse || [], fz = m.turn === 'fuse', N = k => esc(TN[k] || k), now = [m.cur, ...fu];
  box.classList.toggle('fz', fz);
  box.querySelector('.art').textContent = fz ? `🧬 챕터 ${m.c} 정복! 탱크 융합` : `🔁 챕터 ${m.c} 정복! 탱크 교체`;
  const FB = m.fboss, fromBoss = fz && FB && m.fpool.some(k => FB.pn && FB.pn[k]);
  box.querySelector('.ars').innerHTML = fz ? (fromBoss ? `<span class="fbt" style="--bc:${FB.col}">${FB.icon} ${esc(FB.name)}이(가) 쏜 탄의 힘을 흡수해요</span><br>` : '') + `지금 탱크 <b>${now.map(N).join(' + ')}</b>에 ${fromBoss ? '보스가 쏜 탄 중 하나를' : '새 탱크를 하나'} 융합해요 · 탱크·증강은 그대로, 쏠 때마다 두 탱크의 특성이 함께`
    : (m.fell === 'max' ? '이미 3중 융합이라 이번엔 교체 턴이에요 · ' : m.fell === 'no' ? `${N(m.cur)}은(는) 융합할 수 없어서 이번엔 교체 턴이에요 · ` : '') + (m.lost || fu.length ? `바꾸면 ${m.lost ? `전용 증강 <b>${m.lost}개</b>는 공통 증강으로` : ''}${m.lost && fu.length ? ' · ' : ''}${fu.length ? '융합은 풀려요' : ''}` : '다음 챕터에서 쓸 탱크를 골라요');
  const card = (k, kind, n) => {
    const keep = kind === 'keep', col = keep ? '#9fb3d9' : kind === 'fuse' ? '#f472b6' : '#5eead4';
    const look = kind === 'fuse' ? [...now, k].slice(0, 1).concat([...fu, k].slice(-2)).join('+') : keep && fu.length ? now.join('+') : k;   // 융합 미리보기: 내 차체 + 새 탱크 앞쪽·포신
    const name = kind === 'fuse' ? `${now.map(N).join(' + ')} <u>+ ${N(k)}</u>` : keep && fu.length ? now.map(N).join(' + ') : N(k);
    const hi = kind === 'fuse' ? harmInfo([...now, k]) : null;
    const desc = kind === 'fuse' ? `<span class="hmn">「${esc(hi.name)}」</span>${hi.res.map(([n, e]) => `<span class="hmr">✨ 공명 · ${esc(n)}: ${esc(e)}</span>`).join('')}${hi.lines.map(l => '· ' + esc(l)).join('<br>')}` : keep ? (fz ? '이번엔 융합하지 않아요' : '지금 탱크로 계속 싸워요') : esc(TD[k] || '');
    return `<button class="rwc tkw ${kind}" style="--rc:${col};--i:${n}" data-k="${keep ? '' : k}" data-f="${kind === 'fuse' ? 1 : ''}"><span class="rk">${keep ? '✔ 그대로' : kind === 'fuse' ? '🧬 융합' : '🔁 교체'}</span>${kind === 'fuse' && m.fboss && m.fboss.pn && m.fboss.pn[k] ? `<span class="fbp" style="--bc:${m.fboss.col}">${m.fboss.icon} ${esc(m.fboss.pn[k])}</span>` : ''}${tankSvg(130, 0, TANKC[String(look).split('+')[0]] || pc(me), look)}<b>${name}</b><small>${desc}</small></button>`;
  };
  box.querySelector('.arcs').innerHTML = `<div class="tkr">${card(m.cur, 'keep', 0)}${(fz ? m.fpool : m.pool).map((k, n) => card(k, fz ? 'fuse' : 'swap', n + 1)).join('')}</div>`;
  drawTanks(box);
  box.querySelectorAll('.rwc').forEach(b => b.onclick = () => { if (box.dataset.picked) return; box.dataset.picked = '1'; b.classList.add('on'); box.querySelectorAll('.rwc').forEach(x => { if (x !== b) x.classList.add('dim'); }); SFX.stamp && SFX.stamp(); sendMsg({ type: 'advSwap', k: b.dataset.k || null, fz: !!b.dataset.f }); });
  SFX.card && SFX.card(4);
}
function advLabel(n) { n = n | 0; if (n < 1) return '시작 전'; return `${Math.ceil(n / 5)}-${(n - 1) % 5 + 1}`; }
function advSaveBest(n) { const b = Math.max(+ls.get('advBest') || 0, n | 0); ls.set('advBest', String(b)); return b; }
function waveSaveBest(n) { const b = Math.max(+ls.get('waveBest') || 0, n | 0); ls.set('waveBest', String(b)); return b; }   // 웨이브 최고 기록은 이 기기에 저장해요
function checkEndFx(m) {   // 게임이 끝난 상태를 처음 받았을 때: 이긴 쪽이면 승리 연출
  if (endShown || m.winner === -1 || m.winner === undefined || me < 0) return;
  endShown = true;
  if (m.tm && m.tm.final && m.winner >= 0) return showChampion(m.winner, m);   // 토너먼트 결승: 보는 사람 모두에게 CHAMPION 연출
  const nmOf = i => m.players[i] ? (i === me ? '나' : m.players[i].name) : '?';
  if (m.wv && m.adv) {   // 🗺️ 어드벤처: 스테이지 클리어 (기록은 '몇 번째 스테이지까지 깼는지')
    const done = m.wv.clear ? m.wv.n : m.wv.n - 1; advSaveBest(done);
    if (m.wv.clear) { const a = m.wv.adv || m.adv; showAdvClear(a); return; }
    if (m.wv.clear) { const a = m.wv.adv || m.adv, nx = a.next; showWaveClear(m.wv.n, a.kind === 'boss' ? `👑 보스 ${a.boss || ''} 격파! 다음 챕터로` : nx === 'reward' ? '다음은 🎁 보상 스테이지' : nx === 'boss' ? '다음은 👑 보스전 · 준비하세요!' : '증강과 체력을 이어서 다음 스테이지로', { label: `STAGE ${a.c}-${a.s}`, next: nx === 'reward' ? 'NEXT ▸ 🎁 REWARD' : nx === 'boss' ? 'NEXT ▸ 👑 BOSS' : `NEXT ▸ STAGE ${a.s === 5 ? (a.c + 1) + '-1' : a.c + '-' + (a.s + 1)}` }); }
    return;
  }
  if (m.wv) {   // 🌊 웨이브 서바이벌: 웨이브 클리어 → 다음 웨이브로 / 내가 쓰러지면 기록 저장 (패배 화면은 killTank 가 보여줘요)
    const done = m.wv.clear ? m.wv.n : m.wv.n - 1; waveSaveBest(done);
    if (m.wv.clear) showWaveClear(m.wv.n, '클리어 보상으로 증강을 하나 고르고 체력을 조금 회복해요');
    return;
  }
  if (m.bo && m.bo.win !== undefined) {   // BO5: 세트가 끝났어요
    const sc = boLine(m);
    if (!m.bo.done) {
      const wn = TM(m) ? (m.winTeam >= 0 ? TEAMN[m.winTeam] : null) : (m.winner >= 0 ? nmOf(m.winner) : null), mine = TM(m) ? m.winTeam >= 0 && m.winTeam === m.teams[me] : m.winner === me;
      if (mine) showVictory(`${sc} · 잠시 후 다음 세트 탱크 선택`, `SET ${m.bo.set} WIN`, '세트 승리');
      else showBanner(wn ? `${wn} SET ${m.bo.set} 승리` : `SET ${m.bo.set} 무승부`, `${sc} · 잠시 후 다음 세트 탱크 선택`);
    } else if (TM(m) ? m.winTeam >= 0 && m.winTeam === m.teams[me] : m.winner === me) showVictory(`${sc} · ${m.bo.need}세트 선승!`, 'MATCH WIN', '최종 승리');
    else showBanner(`🏅 ${TM(m) ? TEAMN[m.winTeam] : nmOf(m.winner)} 최종 승리`, sc);
    return;
  }
  if (m.mode === 'bull' && m.bull) {   // 불스아이: 가장 가까웠던 사람
    const b = m.bull[0], d = b && b.dist != null ? (b.dist / MPP).toFixed(1) + 'm' : '';
    if (m.winner === me) showVictory(`3라운드 합계 ${d} · 가장 가깝게 맞혔어요!`, 'BULLSEYE');
    else showBanner(m.winner >= 0 ? `🏹 ${nmOf(m.winner)} 승리` : '🏹 아무도 못 맞혔어요', m.winner >= 0 ? `3라운드 거리 합계 ${d}` : '무승부');
    return;
  }
  const won = m.winner >= 0 && (TM(m) ? m.winTeam === m.teams[me] : m.winner === me);
  if (won) showVictory(m.tm && !m.tm.seed ? (m.tm.final ? '토너먼트 우승!' : m.tm.third ? '3위 확정!' : m.tm.sf ? '결승 진출!' : '다음 라운드 진출!') : TM(m) ? '우리 팀이 이겼어요!' : '마지막까지 살아남았어요!');
}
function hideDefeat() { const d = $('defeat'); if (typeof defT !== 'undefined') { defT.forEach(clearTimeout); defT = []; defUntil = 0; } if (d) { d.hidden = true; d.classList.remove('out'); } if (cv) cv.classList.remove('dead'); }
let defT = [], defUntil = 0;
function showDefeat(sub, brief) {   // brief: 게임이 계속돼요 → 잠깐 보여준 뒤 사라지고 관전으로 넘어가요
  SFX.lose(); BGM.play('lose');
  const d = $('defeat'); defT.forEach(clearTimeout); defT = []; d.classList.remove('out'); d.hidden = true; void d.offsetWidth;   // 애니메이션을 처음부터
  d.lastChild.lastChild.textContent = sub || '';
  d.hidden = false; defUntil = performance.now() + (brief ? 3300 : 1e9);
  defT.push(setTimeout(() => { if (dying.has(me)) cv.classList.add('dead'); }, 700));
  if (brief) {
    defT.push(setTimeout(() => { d.classList.add('out'); cv.classList.remove('dead'); }, 2500));
    defT.push(setTimeout(() => { d.hidden = true; d.classList.remove('out'); }, 3300));
  }
}
// ===== 피닉스 부활 연출 (약 2.8초) =====
// ① 재가 소용돌이치며 탱크로 빨려 들어가요 → ② 가운데에서 불씨가 점화 → ③ 불기둥 폭발 + 땅 위 충격파
// ④ 불꽃으로 된 불사조가 날개를 활짝 펴고 한 번 날갯짓 → ⑤ 불씨가 되어 흩날리며 사라져요
const easeO = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
function drawFeather(x0, y0, ang, len, wid, a, hot) {   // 불꽃 깃털 하나: 뿌리(하얀 노랑) → 끝(붉은색)으로 가늘어지는 잎사귀 모양
  const ca = Math.cos(ang), sa = Math.sin(ang), x1 = x0 + ca * len, y1 = y0 - sa * len, nx = -sa * wid, ny = -ca * wid;
  const mx = x0 + ca * len * .45, my = y0 - sa * len * .45;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, `rgba(255,250,215,${a})`); g.addColorStop(.3, `rgba(255,${200 + hot * 40 | 0},70,${a})`); g.addColorStop(.75, `rgba(255,100,30,${a * .85})`); g.addColorStop(1, 'rgba(220,40,10,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx, my + ny, x1, y1); ctx.quadraticCurveTo(mx - nx * .55, my - ny * .55, x0, y0); ctx.fill();
}
function drawPhoenix(x, y, S, open, a, t) {   // 불사조 실루엣: 날개뼈(앞 가장자리) 아래로 깃털이 늘어진 새 날개 · 몸통 · 머리와 볏 · 긴 꼬리깃
  if (a <= 0) return;
  const fl = k => Math.sin(t * .3 + k * 1.9) * .06, L = (p, q) => p + (q - p) * open;
  for (let k = 0; k < 5; k++) {   // 꼬리깃: 아래로 길게 늘어지며 살랑거려요
    const an = -Math.PI / 2 + (k - 2) * .2 + Math.sin(t * .12 + k) * .08;
    drawFeather(x, y - 10 * S, an, (70 - Math.abs(k - 2) * 12) * S, 6 * S, a * .85, .2);
  }
  for (const sd of [-1, 1]) {
    const sx = x + sd * 5 * S, sy = y - 32 * S;                                    // 어깨
    const cx = x + sd * L(14, 34) * S, cy = y - L(70, 78) * S;                     // 날개뼈가 휘는 곳
    const tx = x + sd * L(22, 92) * S, ty = y - L(86, 60) * S;                     // 날개 끝 (접히면 위로 · 펴지면 옆으로)
    const bone = u => [(1 - u) * (1 - u) * sx + 2 * (1 - u) * u * cx + u * u * tx, (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * cy + u * u * ty];
    for (let k = 9; k >= 0; k--) {   // 깃털: 몸 쪽은 아래로, 끝으로 갈수록 바깥쪽으로 길게
      const u = .12 + k / 9 * .88, [fx, fy] = bone(u);
      const down = L(-82, -78 + u * 62) * Math.PI / 180 + fl(k);                  // 아래쪽 각도 (오른쪽 날개 기준)
      const ang = sd > 0 ? down : Math.PI - down;
      drawFeather(fx, fy, ang, (20 + u * 46) * S * L(.7, 1), (5 + u * 2.5) * S, a * (k % 2 ? .95 : .8), 1 - u);
    }
    ctx.strokeStyle = `rgba(255,245,200,${a * .9})`; ctx.lineWidth = 3.2 * S; ctx.lineCap = 'round';   // 날개 앞 가장자리 (가장 뜨거운 선)
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
  }
  const bg = ctx.createLinearGradient(x, y, x, y - 46 * S);                        // 몸통 (아래가 좁은 물방울)
  bg.addColorStop(0, 'rgba(255,90,20,0)'); bg.addColorStop(.4, `rgba(255,170,50,${a})`); bg.addColorStop(1, `rgba(255,250,220,${a})`);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(x, y + 4 * S); ctx.quadraticCurveTo(x + 11 * S, y - 26 * S, x, y - 46 * S); ctx.quadraticCurveTo(x - 11 * S, y - 26 * S, x, y + 4 * S); ctx.fill();
  const hx = x + 2 * S, hy = y - 54 * S;                                            // 머리 · 부리 · 볏
  const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 8 * S); hg.addColorStop(0, `rgba(255,255,240,${a})`); hg.addColorStop(.6, `rgba(255,200,80,${a})`); hg.addColorStop(1, 'rgba(255,100,20,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 8 * S, 0, 7); ctx.fill();
  ctx.fillStyle = `rgba(255,236,150,${a})`; ctx.beginPath(); ctx.moveTo(hx + 4 * S, hy - 2 * S); ctx.lineTo(hx + 14 * S, hy + 1 * S); ctx.lineTo(hx + 4 * S, hy + 3 * S); ctx.fill();
  for (let k = 0; k < 3; k++) drawFeather(hx - 2 * S, hy - 4 * S, Math.PI * (.6 + k * .1) + fl(k + 30), (15 + k * 5) * S, 2.6 * S, a * .9, .6);
}
function drawRise(w) {
  const T = w.t, X = w.x, Y = w.y, C = Y - 14 * TS, R = Math.random;
  const P1 = 50, P2 = 54, P3 = 168;   // P1: 재 모임 끝 · P2: 폭발 순간 · P3: 끝
  ctx.save();
  if (T < P2) {   // ① 재 소용돌이 + ② 점화
    const u = T / P2;
    ctx.fillStyle = `rgba(20,14,12,${.35 * Math.min(1, u * 2)})`; ctx.beginPath(); ctx.ellipse(X, C, 34 * TS, 26 * TS, 0, 0, 7); ctx.fill();   // 탱크를 감싸는 잿빛 연기
    for (const p of w.ash) {
      const k = Math.min(1, u * p.sp), d = p.d * (1 - easeO(k)) * TS, an = p.a + k * 5;
      const hot = Math.min(1, Math.max(0, (k - .45) * 2));   // 가까워질수록 회색 재 → 붉은 불씨
      const ax = X + Math.cos(an) * d, ay = C + Math.sin(an) * d * .6;
      ctx.fillStyle = `rgba(${150 + hot * 105 | 0},${135 + hot * 30 | 0},${125 - hot * 85 | 0},${.9 * (1 - k * .25)})`;
      ctx.beginPath(); ctx.arc(ax, ay, (p.r + 1) * 1.8 * TS, 0, 7); ctx.fill();
      if (hot > 0) { ctx.fillStyle = `rgba(255,140,40,${.35 * hot})`; ctx.beginPath(); ctx.arc(ax, ay, (p.r + 1) * 4.5 * TS, 0, 7); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    const cu = Math.max(0, (T - 28) / (P2 - 28)), cr = (4 + cu * 22 + Math.sin(T * .9) * 2) * TS;   // 가운데 불씨가 점점 커지며 맥박쳐요
    if (cu > 0) { const g = ctx.createRadialGradient(X, C, 0, X, C, cr * 2.2); g.addColorStop(0, `rgba(255,255,220,${cu})`); g.addColorStop(.35, `rgba(255,170,50,${cu * .8})`); g.addColorStop(1, 'rgba(255,60,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, C, cr * 2.2, 0, 7); ctx.fill(); }
  } else {
    if (!w.boom) {   // ③ 폭발 순간
      w.boom = true; spawnBoom(X, C, 1.9); FX.flash = Math.max(FX.flash, .4); FX.shake = Math.max(FX.shake, 22);
    }
    const u = (T - P2) / (P3 - P2), f = 1 - u;
    ctx.globalCompositeOperation = 'lighter';
    const pu = Math.min(1, u * 5), pf = Math.max(0, 1 - u * 1.8), pw = (10 + 34 * pu) * TS * (1 - u * .6);   // 불기둥
    if (pf > 0) { const gr = ctx.createLinearGradient(0, Y, 0, Y - 230 * TS); gr.addColorStop(0, rgba('#fff2b0', .9 * pf)); gr.addColorStop(.35, rgba('#ff8a2a', .6 * pf)); gr.addColorStop(1, rgba('#ff3a10', 0)); ctx.fillStyle = gr; ctx.fillRect(X - pw / 2, Y - 230 * TS, pw, 230 * TS); }
    for (let k = 0; k < 2; k++) {   // 땅 위 충격파 고리 2겹
      const ku = Math.min(1, u * (2.4 - k * .7)), ka = Math.max(0, 1 - ku) * .9;
      ctx.strokeStyle = rgba(k ? '#ff7a2a' : '#ffd23a', ka); ctx.lineWidth = (5 - k * 2) * TS; ctx.beginPath(); ctx.ellipse(X, Y - 2 * TS, (14 + ku * (150 - k * 30)) * TS, (4 + ku * 20) * TS, 0, 0, 7); ctx.stroke();
    }
    const ou = easeO(u / .3), flap = u > .35 && u < .7 ? Math.sin((u - .35) / .35 * Math.PI) * .35 : 0;   // ④ 날개: 펴지고 → 한 번 퍼덕
    const pa = u < .08 ? u / .08 : u > .72 ? Math.max(0, 1 - (u - .72) / .22) : 1, rise = (8 + u * 40) * TS;
    const halo = ctx.createRadialGradient(X, C - (80 * TS + rise), 0, X, C - (80 * TS + rise), 210 * TS); halo.addColorStop(0, rgba('#ff9a30', .35 * pa)); halo.addColorStop(1, rgba('#ff3a10', 0));
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(X, C - (80 * TS + rise), 210 * TS, 0, 7); ctx.fill();
    drawPhoenix(X, C - rise + 30 * TS, 2.5 * TS, Math.max(0, ou - flap), pa, T);
    for (const p of w.s) {   // ⑤ 불씨: 날개 끝 쪽으로 퍼지며 위로 날아올라요
      const k = Math.max(0, (T - P2 - p.d) / (P3 - P2 - p.d)); if (k <= 0) continue;
      const yy = C - (30 + k * 300 * p.v) * TS, xx = X + (Math.sin(k * 5 + p.p) * 14 + p.dx * 1.8 * easeO(k * 1.4)) * TS, kf = 1 - k;
      ctx.fillStyle = rgba(p.r > .5 ? '#ffd23a' : '#ff7a2a', .95 * kf); ctx.beginPath(); ctx.arc(xx, yy, (1.6 + 3 * p.r) * kf * TS, 0, 7); ctx.fill();
    }
  }
  ctx.restore(); w.t += FS;
}
const phxShow = {};   // 피닉스: 부활 연출의 불기둥이 터지는 순간(0.9초 뒤)에 외관이 바뀌어요
const phxLit = (p, i, now = performance.now()) => !!(p && p.tank === 'phoenix' && p.rv && now >= (phxShow[i] || 0));
function phoenixRise(i, q) {
  phxShow[i] = performance.now() + 900;   // 피닉스 부활: 불기둥 + 바닥 불꽃 고리 + 치솟는 불씨
  const v = vis[i] || q, R = Math.random;
  SFX.rise(v.x);
  FX.rises.push({ x: v.x, y: v.y, i, t: 0, l: 168, boom: false,
    ash: Array.from({ length: 60 }, () => ({ a: R() * 6.283, d: 70 + R() * 90, sp: .8 + R() * .9, r: 1 + R() * 2.4, h: R() })),   // 소용돌이치며 모여드는 재
    s: Array.from({ length: 34 }, () => ({ v: .4 + R() * .9, dx: (R() - .5) * 120, p: R() * 6, r: R(), d: R() * 40 })) });      // 날아오르는 불씨
  const nm = i === me ? '내' : (q.name || 'P' + (i + 1));
  setTimeout(() => showBanner('🔥 불사조 부활!', `${nm} 피닉스가 최대 체력 ${q.maxHp}(으)로 일어났어요 · 이제 화염탄을 쏴요`), 950);   // 불기둥이 터지는 순간에 맞춰요
}
function revive(i) {   // 드래프트: 파괴된 뒤 다음 탱크로 다시 나왔어요 → '파괴됨' 표시를 지워야 새 탱크가 화면에 그려져요
  if (!dying.has(i)) return;
  dying.delete(i);
  if (i === me) hideDefeat();   // 회색 화면 · 패배 표시도 거둬요
}
// ===== 💀 처치 소리: 웅장한 공통 바탕(땅울림 · 금관 화음 · 합창 · 심벌 상승) + 탱크마다 다른 시그니처 소리 =====
// a: AudioContext · out: 내보낼 곳(잔향 포함) · t0: 시작 시각 · n: 연속 처치 · kind: 탱크 종류
function KSND(a, out, t0, n, kind) {
  let NB = KSND.nb; if (!NB || NB.sampleRate !== a.sampleRate) { NB = KSND.nb = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const R = Math.random, mt = s => Math.pow(2, s / 12);
  const G = (t, v, at, d, hold = 0) => { const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); if (hold) g.gain.setValueAtTime(v, t + at + hold); g.gain.exponentialRampToValueAtTime(.0004, t + at + hold + d); return g; };
  const pan = (node, p) => { if (!a.createStereoPanner || !p) { node.connect(out); return; } const s = a.createStereoPanner(); s.pan.value = p; node.connect(s); s.connect(out); };
  const osc = (type, f0, f1, t, d, v, o = {}) => { const s = a.createOscillator(), g = G(t, v, o.at || .004, d, o.hold); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1) s.frequency.exponentialRampToValueAtTime(f1, t + (o.fd || d)); if (o.det) s.detune.value = o.det;
    let n2 = s; if (o.lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + (o.lpd || d)); f.Q.value = o.q || .7; s.connect(f); n2 = f; }
    n2.connect(g); pan(g, o.pan); s.start(t); s.stop(t + (o.at || .004) + (o.hold || 0) + d + .05); return s; };
  const noise = (t, d, v, type, f0, f1, o = {}) => { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = G(t, v, o.at || .003, d, o.hold); s.buffer = NB; s.loop = true; s.playbackRate.value = o.rate || 1; f.type = type; f.Q.value = o.q || .8; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + (o.fd || d)); s.connect(f); f.connect(g); pan(g, o.pan); s.start(t, R()); s.stop(t + (o.at || .003) + (o.hold || 0) + d + .05); };
  // --- 악기 ---
  const brass = (f, t, d, v, at = .03) => { for (const det of [-9, 0, 9]) osc('sawtooth', f, 0, t, d, v / 3, { at, det, lp: 380, lp1: 2600, lpd: .12 }); osc('sine', f / 2, 0, t, d, v * .5, { at }); };   // 두툼한 금관 (필터가 확 열렸다 닫혀요)
  const choir = (f, t, d, v) => { for (const det of [-14, -5, 5, 14]) { const s = a.createOscillator(), g = G(t, v / 4, .35, d, .2), f1 = a.createBiquadFilter(), f2 = a.createBiquadFilter(), m = a.createGain(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = det;
    f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 5; f2.type = 'bandpass'; f2.frequency.value = 1180; f2.Q.value = 6; s.connect(f1); s.connect(f2); f1.connect(m); f2.connect(m); m.connect(g); g.connect(out); s.start(t); s.stop(t + .6 + d); } };   // '아—' 하는 합창
  const bell = (f, t, d, v, p) => { [[1, 1], [2.76, .45], [5.4, .25], [8.9, .12]].forEach(([k, w]) => osc('sine', f * k, 0, t, d / k ** .3, v * w, { pan: p })); };
  const boom = (t, v, f0 = 70) => { osc('sine', f0, 26, t, 1.6, v, { fd: .7 }); noise(t, .9, v * .55, 'lowpass', 260, 60); noise(t, .12, v * .4, 'lowpass', 4000, 600); };
  const swell = (t, d, v) => noise(t, .9, v, 'highpass', 5000, 9000, { at: d, q: .5 });   // 심벌이 '쉬이이—' 차오르다 터져요
  const whoosh = (t, d, f0, f1, v, p) => noise(t, d, v, 'bandpass', f0, f1, { at: d * .4, q: 1.4, pan: p });
  // --- 공통 바탕: 연속 처치가 쌓일수록 조가 올라가고, 짧은 팡파르 음이 늘어나요 ---
  const minor = ['vampire', 'shadow', 'gravity'].includes(kind);
  const root = 98 * mt([0, 2, 4, 5, 7, 9][Math.min(n, 6) - 1] || 9), third = minor ? 3 : 4, T = t0 + .02;
  boom(T, .9); swell(T - .02 + 0, .05, .08);
  const pick = Math.min(n - 1, 4), seq = [0, 7, 12, 7 + 12];
  for (let j = 0; j < pick; j++) brass(root * 2 * mt(seq[j % 4] - 12 + j), T + .02 + j * .085, .14, .16, .01);   // 처치 수만큼 빠른 팡파르
  const C = T + .04 + pick * .085;
  [0, third, 7, 12].forEach((s, j) => brass(root * mt(s), C, 1.5 + (n >= 5 ? .6 : 0), j ? .16 : .22));   // 웅장한 금관 화음
  choir(root * 2, C + .05, 1.4, .12); choir(root * 2 * mt(7), C + .05, 1.4, .08);
  noise(C, 2.2, .14, 'highpass', 6000, 3000, { at: .01 });   // 크래시 심벌
  osc('sine', 40, 30, C, 1.8, .5);                             // 바닥을 받치는 저음
  if (n >= 5) { bell(root * 8, C + .2, 2.4, .08); choir(root * 4, C + .25, 1.8, .07); osc('triangle', 30, 20, C, 2, .5); }   // 펜타: 종소리 + 높은 합창
  const S = C + .02;   // 시그니처 시작
  // --- 탱크마다 다른 소리 ---
  const sig = {
    basic() { noise(S, .5, .4, 'bandpass', 2300, 0, { q: 25 }); noise(S + .04, .45, .25, 'bandpass', 3500, 0, { q: 25 }); for (let j = 0; j < 6; j++) noise(T + j * .03, .05, .2, 'bandpass', 1800, 0, { q: 2 }); },   // 쇳소리 '쨍' + 스네어
    incendiary() { noise(S, 1.4, .5, 'lowpass', 500, 3000, { at: .15 }); for (let j = 0; j < 18; j++) noise(S + R() * 1.2, .02, .25, 'highpass', 3000, 0, { pan: R() * 2 - 1 }); },   // 불길이 확 + 타닥타닥
    cluster() { for (let j = 0; j < 8; j++) { const t = S + j * .05 + R() * .02; osc('sine', 900 + R() * 500, 200, t, .1, .2, { pan: Math.sin(j * 1.7) }); noise(t, .08, .25, 'lowpass', 2500, 400, { pan: Math.sin(j * 1.7) }); } },   // 사방에서 팡팡
    homing() { [0, .16, .28, .36, .42].forEach((d, j) => osc('square', 1700 + j * 120, 0, T + d, .05, .07)); osc('sine', 2600, 0, T + .48, .3, .1); whoosh(S, .6, 600, 3000, .35); },   // 삑 삑 삐빅 → 잠금 → 미사일
    heavy() { boom(S + .05, 1, 55); boom(S + .3, .7, 45); osc('sine', 48, 44, S, 2, .4, { det: 10 }); noise(S, 1.4, .25, 'bandpass', 220, 120, { q: 3 }); },   // 쿵—쿵 + 철판 신음
    pierce() { noise(T, .25, .5, 'bandpass', 7000, 1200, { q: 3, pan: -.6 }); noise(T + .12, .25, .5, 'bandpass', 5000, 900, { q: 3, pan: .6 }); osc('sine', 300, 90, S, .2, .5); },   // 휘익— 퍽
    laser() { osc('sawtooth', 3200, 400, T, .4, .12, { lp: 6000 }); [0, 4, 7, 11].forEach((s, j) => bell(1320 * mt(s), S + j * .06, 1.6, .05, j % 2 ? .5 : -.5)); },   // 쀼웅 + 프리즘 반짝
    carpet() { for (let j = 0; j < 3; j++) { osc('sine', 1800 - j * 120, 500, T + j * .14, .4, .08); boom(S + j * .18, .55, 80 - j * 8); } },   // 휘이익 ×3 → 쾅쾅쾅
    bumper() { [0, .22, .38, .5].forEach((d, j) => osc('sine', 220, 520 - j * 60, S + d, .18, .3 - j * .06, { fd: .06 })); },   // 띠용 띠용
    sniper() { noise(T, .06, .9, 'highpass', 2000, 0); for (let j = 1; j <= 5; j++) noise(T + j * .22, .3, .25 / j, 'bandpass', 1200, 400, { q: 1 }); },   // 탕! 산을 울리는 메아리
    rail() { osc('sawtooth', 180, 2400, T - .0, .4, .1, { lp: 4000, at: .35 }); noise(S, .1, .9, 'highpass', 1500, 0); osc('sine', 120, 0, S, 1.6, .25, { det: 6 }); osc('sine', 121.5, 0, S, 1.6, .2); },   // 위이잉 충전 → 콰직 → 웅—
    gravity() { noise(T, .7, .5, 'lowpass', 120, 3000, { at: .6 }); osc('sine', 30, 60, S, 1.8, .7); osc('sine', 61, 58, S, 2, .2, { det: -20 }); },   // 빨려 드는 역회전 소리 + 깊은 진동
    electro() { for (let j = 0; j < 14; j++) noise(T + j * .045 + R() * .02, .03, .4, 'bandpass', 2000 + R() * 2500, 0, { q: 3, pan: R() * 2 - 1 }); noise(S + .1, 1.6, .5, 'lowpass', 200, 60, { at: .08 }); },   // 지지직 + 천둥
    grinder() { osc('sawtooth', 900, 300, S, .9, .1, { lp: 3000 }); noise(S, .9, .3, 'bandpass', 4000, 1500, { q: 4 }); for (let j = 0; j < 12; j++) osc('sine', 4000 + R() * 2000, 0, S + R() * .8, .03, .06, { pan: R() * 2 - 1 }); },   // 끼이이익 + 불꽃 튀는 소리
    frost() { for (let j = 0; j < 7; j++) bell(1760 * mt([0, 3, 7, 12, 15, 19, 24][j]), S + j * .05, 1.8, .045, R() * 1.6 - .8); noise(T, .3, .4, 'highpass', 6000, 0); },   // 얼음이 쨍 + 수정 종소리
    vampire() { [0, .26, 1, 1.26].forEach(d => osc('sine', 60, 40, S + d * .55, .2, .55)); choir(root * mt(3) * 2, S, 1.6, .1); noise(S, 1.2, .2, 'bandpass', 900, 300, { q: 6, at: .4 }); },   // 두근 두근 + 어두운 합창
    water() { noise(S, .8, .6, 'bandpass', 2400, 300, { q: .8 }); for (let j = 0; j < 7; j++) osc('sine', 300 + R() * 200, 900 + R() * 500, S + .2 + j * .09, .08, .12, { pan: R() * 2 - 1 }); },   // 촤악 + 뽀글뽀글
    explosive() { boom(S, 1, 60); noise(S, 2, .45, 'lowpass', 1200, 150); for (let j = 0; j < 14; j++) noise(S + .2 + R() * 1.2, .05, .15, 'bandpass', 600 + R() * 1500, 0, { q: 3, pan: R() * 2 - 1 }); },   // 초대형 폭발 + 파편
    intercept() { [0, .5].forEach(d => { osc('sine', 1500, 0, T + d * .5, .5, .12); osc('sine', 1500, 0, T + d * .5 + .18, .4, .04); }); noise(S, .08, .7, 'highpass', 1800, 0); },   // 레이더 핑— + 격추
    plasma() { noise(S, 1.1, .3, 'highpass', 3000, 8000, { at: .1 }); osc('sawtooth', 200, 1600, S, .9, .12, { lp: 600, lp1: 6000, q: 6 }); },   // 치이익 + 날카롭게 솟는 공명
    echo() { for (let j = 0; j < 6; j++) osc('sine', 880, 820, S + j * .18, .3, .2 / (1 + j * .6), { pan: j % 2 ? .6 : -.6 }); },   // 소나 핑이 메아리치며 퍼져요
    shadow() { noise(T, 1.2, .25, 'bandpass', 3000, 600, { q: 4, at: .5 }); [0, 1, 6].forEach(s => osc('sawtooth', 55 * mt(s), 0, S, 1.6, .08, { lp: 400 })); },   // 속삭이는 바람 + 불길한 낮은 화음
    element() { noise(S, .3, .4, 'lowpass', 600, 3000); osc('sine', 400, 1000, S + .16, .12, .2); osc('sine', 80, 40, S + .3, .3, .6); whoosh(S + .44, .5, 1500, 4000, .3); },   // 불 · 물 · 땅 · 바람 차례로
    splitter() { noise(T, .08, .7, 'highpass', 2500, 0); [-5, 0, 7].forEach((s, j) => osc('triangle', 660, 660 * mt(s * 2), S, .5, .1, { pan: (j - 1) * .7 })); },   // 쩍 + 세 갈래로 갈라지는 음
    burster() { for (let j = 0; j < 12; j++) { const p = Math.sin(j / 12 * 6.28); noise(S + j * .025, .07, .3, 'lowpass', 3000, 500, { pan: p }); } bell(2200, S + .3, .8, .06); },   // 사방 연쇄 파열 + 팅
    phoenix() { choir(root * 2, S, 1.8, .1); osc('sawtooth', root * 2, root * 8, S, 1.4, .06, { lp: 2000, at: .2 }); osc('sine', 2400, 3800, S + .5, .18, .12); osc('sine', 2600, 4200, S + .72, .22, .1); noise(S, 1.4, .35, 'lowpass', 400, 2600, { at: .3 }); },   // 솟구치는 합창 + 새 울음 + 불길
    cactus() { osc('sine', 900, 500, T, .06, .4); noise(T, .05, .4, 'bandpass', 1200, 0, { q: 4 }); for (let j = 0; j < 10; j++) osc('sine', 3000 + j * 180, 0, S + j * .035, .07, .07, { pan: R() * 2 - 1 }); },   // 톡 + 가시가 촤르륵
    swap() { osc('sine', 300, 1200, T, .25, .14); osc('sine', 1200, 300, T + .02, .25, .14, { pan: .5 }); [0, 4, 7].forEach((s, j) => bell(880 * mt(s), S + j * .05, 1.2, .05, j % 2 ? .6 : -.6)); noise(S, .9, .25, 'bandpass', 400, 3000, { q: 3, at: .3 }); noise(S + .3, .9, .25, 'bandpass', 3000, 400, { q: 3 }); },   // 슈웅↔ 엇갈리는 소리 + 차원 종소리
    mortar() { osc('sine', 120, 50, T, .25, .7); noise(T, .2, .5, 'lowpass', 900, 200); osc('sine', 2400, 700, T + .1, .9, .09, { at: .05 }); boom(S + .3, .9, 58); noise(S + .3, 1.4, .3, 'lowpass', 1500, 120); for (let j = 0; j < 10; j++) noise(S + .45 + R() * .9, .04, .14, 'bandpass', 700 + R() * 1400, 0, { q: 3, pan: R() * 2 - 1 }); },   // 퉁! 포신 발사 → 휘이이— 떨어지는 소리 → 쿠웅 + 흙 후드득
    glitch() { for (let j = 0; j < 16; j++) { const t = T + j * .028 + R() * .01; osc('square', 200 + R() * 2200, 80 + R() * 1600, t, .03 + R() * .03, .05, { pan: R() * 1.4 - .7 }); if (j % 3 === 0) noise(t, .03, .22, 'bandpass', 1500 + R() * 5000, 0, { q: 6 }); } osc('square', 880, 55, S + .05, .5, .09, { lp: 2400, lp1: 300 }); osc('sine', 1760, 0, S + .55, .9, .06); osc('sine', 2637, 0, S + .62, .8, .04); },   // 삐리릭 데이터가 깨지는 소리 → 꺼지는 '뚜우' → 맑은 종료음
    escalation() { for (let j = 0; j < 9; j++) noise(T + j * .045, .03, .3, 'bandpass', 2500 + R() * 1500, 0, { q: 5, pan: R() - .5 }); [0, 4, 7, 12].forEach((s, j) => bell(1046 * mt(s), S + j * .07, 1, .06)); },   // 주사위 달그락 + 잭팟
  };
  (sig[kind] || sig.basic)();
}
// ===== 💀 처치 효과: 내가 탱크를 파괴하면 화면 아래 가운데에 내 탱크 특징을 담은 엠블럼이 '쾅' 하고 떠요 =====
// 연속 처치(이번 판)만큼 엠블럼 위 다이아 표식이 켜지고 소리도 한 단계씩 높아져요 · 탱크마다 아이콘 · 입자 · 테두리 · 소리가 달라요
const KFX_MS = 2300, KFX_LBL = ['', '파괴', '더블 킬', '트리플 킬', '쿼드라 킬', '펜타 킬'];
const KFX = {   // fx: 입자 종류 · ring: 테두리 움직임 · snd: 소리 색
  glitch:     { fx: 'pix',   ring: 'glitch', snd: 'glitch', tag: '강제 종료' },   // ⚠ 시스템:오류 전용
  basic:      { fx: 'spark', ring: 'spin',  snd: 'metal', tag: '정통 일격' },
  incendiary: { fx: 'ember', ring: 'flame', snd: 'fire',  tag: '불태워 버림' },
  cluster:    { fx: 'pop',   ring: 'spin',  snd: 'pop',   tag: '집중 포화' },
  homing:     { fx: 'spark', ring: 'lock',  snd: 'lock',  tag: '추적 완료' },
  heavy:      { fx: 'wave',  ring: 'pulse', snd: 'heavy', tag: '짓눌러 버림' },
  pierce:     { fx: 'shard', ring: 'spin',  snd: 'pierce',tag: '관통' },
  laser:      { fx: 'beam',  ring: 'spin',  snd: 'laser', tag: '광선 적중' },
  carpet:     { fx: 'ember', ring: 'pulse', snd: 'fire',  tag: '초토화' },
  bumper:     { fx: 'pop',   ring: 'pulse', snd: 'pop',   tag: '튕겨 맞힘' },
  sniper:     { fx: 'spark', ring: 'lock',  snd: 'pierce',tag: '원샷' },
  rail:       { fx: 'beam',  ring: 'spin',  snd: 'laser', tag: '레일 관통' },
  gravity:    { fx: 'orb',   ring: 'swirl', snd: 'void',  tag: '빨아들임' },
  electro:    { fx: 'bolt',  ring: 'spin',  snd: 'zap',   tag: '감전' },
  grinder:    { fx: 'spark', ring: 'saw',   snd: 'metal', tag: '갈아 버림' },
  frost:      { fx: 'snow',  ring: 'spin',  snd: 'ice',   tag: '얼려 버림' },
  vampire:    { fx: 'orb',   ring: 'pulse', snd: 'void',  tag: '흡수' },
  water:      { fx: 'bubble',ring: 'wave',  snd: 'water', tag: '물에 잠김' },
  explosive:  { fx: 'ember', ring: 'pulse', snd: 'heavy', tag: '대폭발' },
  mortar:     { fx: 'ember', ring: 'pulse', snd: 'heavy', tag: '불타는 낙하' },
  swap:       { fx: 'orb',   ring: 'swirl', snd: 'void',  tag: '자리 바꿔치기' },
  intercept:  { fx: 'spark', ring: 'radar', snd: 'lock',  tag: '격추' },
  plasma:     { fx: 'beam',  ring: 'pulse', snd: 'laser', tag: '플라즈마 소각' },
  echo:       { fx: 'wave',  ring: 'wave',  snd: 'echo',  tag: '공명 파괴' },
  shadow:     { fx: 'smoke', ring: 'swirl', snd: 'void',  tag: '그림자 습격' },
  element:    { fx: 'orb',   ring: 'spin',  snd: 'echo',  tag: '원소 폭주' },
  splitter:   { fx: 'shard', ring: 'spin',  snd: 'pop',   tag: '산산조각' },
  burster:    { fx: 'shard', ring: 'saw',   snd: 'pop',   tag: '파열' },
  phoenix:    { fx: 'feather', ring: 'flame', snd: 'fire', tag: '불사조 강림' },
  cactus:     { fx: 'spine', ring: 'saw',   snd: 'pop',   tag: '가시 박힘' },
  escalation: { fx: 'pop',   ring: 'spin',  snd: 'metal', tag: '운명의 주사위' },
};
const kfxCol = k => TANKC[k] || '#fff6b0';
// ---- 가운데 아이콘: 반지름 ~40 안에 그려요 (u: 0~1 등장 진행, T: 초) ----
const KICON = {
  glitch(c, k, u, T) {   // 오류 탱크 → 픽셀로 부서지며 사라지고 → '✕ 강제 종료' 창이 떠요
    const el = u * 900, P = [[-22, 10, 44, 8], [-19, 3, 38, 7], [-16, -1, 32, 4], [-11, -9, 22, 8], [-8, -12, 16, 3]];   // 계단 차체 (가로 줄 조각)
    if (el < 620) {
      const br = Math.max(0, (el - 260) / 360);   // 부서지는 정도
      P.forEach(([x, y, w, h], j) => { for (let q = 0; q < w; q += 4) { const sd = Math.sin(j * 31 + q * 7.3), dx = br * sd * 30, dy = br * (Math.cos(j * 13 + q) * 18 - 6); c.globalAlpha = 1 - br; c.fillStyle = (j + (q >> 2)) % 5 === 0 ? '#00f0ff' : k; c.fillRect(x + q + dx, y + dy, 3.4, h); } });
      c.globalAlpha = 1 - br; c.fillStyle = '#ffb020'; c.beginPath(); c.moveTo(0, -8); c.lineTo(4, -1); c.lineTo(-4, -1); c.closePath(); c.fill();
      c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); c.moveTo(4, -6); c.lineTo(22, -16); c.stroke(); c.globalAlpha = 1;
      if (el > 180 && el < 300) { c.fillStyle = 'rgba(0,240,255,.5)'; c.fillRect(-30, -4, 60, 3); c.fillStyle = 'rgba(255,59,212,.5)'; c.fillRect(-26, 6, 52, 2); }
      return;
    }
    const v = Math.min(1, (el - 620) / 180), sc = .7 + .3 * v;   // '✕' 오류 창
    c.save(); c.scale(sc, sc); c.globalAlpha = v;
    c.fillStyle = '#14131f'; c.fillRect(-28, -20, 56, 40); c.strokeStyle = k; c.lineWidth = 2.5; c.strokeRect(-28, -20, 56, 40);
    const g = c.createLinearGradient(-28, 0, 28, 0); g.addColorStop(0, '#ff3b5c'); g.addColorStop(1, '#ff3bd4'); c.fillStyle = g; c.fillRect(-28, -20, 56, 9);
    c.fillStyle = '#fff'; c.fillRect(19, -18.5, 6, 6);
    c.strokeStyle = '#ff3b5c'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-9, -4); c.lineTo(9, 13); c.moveTo(9, -4); c.lineTo(-9, 13); c.stroke();
    c.restore(); c.globalAlpha = 1;
  },
  basic(c, k, u, T) {   // 방패 + 가운데 포탄
    c.beginPath(); c.moveTo(0, -36); c.lineTo(30, -24); c.lineTo(26, 12); c.quadraticCurveTo(14, 30, 0, 38); c.quadraticCurveTo(-14, 30, -26, 12); c.lineTo(-30, -24); c.closePath();
    c.fillStyle = shade(k, -.55); c.fill(); c.lineWidth = 3.5; c.strokeStyle = k; c.stroke();
    c.fillStyle = k; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(10, -10, 9, 6); c.lineTo(9, 18); c.lineTo(-9, 18); c.lineTo(-9, 6); c.quadraticCurveTo(-10, -10, 0, -20); c.fill();
    c.fillStyle = '#fff'; c.globalAlpha = .7; c.fillRect(-4, -8, 3, 22); c.globalAlpha = 1;
  },
  incendiary(c, k, u, T) {   // 일렁이는 불꽃
    for (const [s, col] of [[1, k], [.62, '#ffd36a'], [.32, '#fff6d8']]) {
      const w = Math.sin(T * 9) * 3 * s;
      c.beginPath(); c.moveTo(0, 34 * s); c.bezierCurveTo(-30 * s, 20 * s, -24 * s, -6 * s, -6 * s + w, -38 * s); c.bezierCurveTo(-2 * s, -18 * s, 10 * s, -22 * s, 12 * s + w, -30 * s); c.bezierCurveTo(30 * s, -6 * s, 30 * s, 22 * s, 0, 34 * s);
      c.fillStyle = col; c.fill();
    }
  },
  cluster(c, k, u, T) {   // 가운데 포탄 + 퍼지는 작은 탄 8개
    const r = 10 + 20 * Math.min(1, u * 1.6);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + T * 1.5; c.fillStyle = i % 2 ? k : '#fff2b0'; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 6, 0, 7); c.fill(); }
    c.fillStyle = shade(k, -.4); c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 3; c.stroke();
  },
  homing(c, k, u, T) {   // 조준선 + 조여드는 화살표 4개 → 잠금
    const g = 34 - 14 * Math.min(1, u * 2);
    c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fillStyle = k; c.fill();
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.beginPath(); c.moveTo(0, -g - 12); c.lineTo(-7, -g - 2); c.lineTo(7, -g - 2); c.closePath(); c.fill(); c.restore(); }
    c.lineWidth = 2; c.beginPath(); c.moveTo(-38, 0); c.lineTo(-26, 0); c.moveTo(26, 0); c.lineTo(38, 0); c.moveTo(0, -38); c.lineTo(0, -26); c.moveTo(0, 26); c.lineTo(0, 38); c.stroke();
  },
  heavy(c, k, u, T) {   // 묵직한 육각 철판 + 리벳
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; c.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); } c.closePath();
    c.fillStyle = shade(k, -.45); c.fill(); c.lineWidth = 5; c.strokeStyle = k; c.stroke();
    c.fillStyle = k; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; c.beginPath(); c.arc(Math.cos(a) * 26, Math.sin(a) * 26, 3.5, 0, 7); c.fill(); }
    c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); c.fillStyle = shade(k, -.6); c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill();
  },
  pierce(c, k, u, T) {   // 고리를 꿰뚫고 지나가는 화살
    const x = -46 + 70 * Math.min(1, u * 2.2);
    c.strokeStyle = shade(k, -.3); c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 14, 30, 0, Math.PI * .5, Math.PI * 1.5); c.stroke();
    c.fillStyle = k; c.beginPath(); c.moveTo(x + 22, 0); c.lineTo(x + 4, -11); c.lineTo(x + 6, -4); c.lineTo(x - 24, -4); c.lineTo(x - 30, -10); c.lineTo(x - 26, 0); c.lineTo(x - 30, 10); c.lineTo(x - 24, 4); c.lineTo(x + 6, 4); c.lineTo(x + 4, 11); c.closePath(); c.fill();
    c.strokeStyle = k; c.beginPath(); c.ellipse(0, 0, 14, 30, 0, -Math.PI * .5, Math.PI * .5); c.stroke();
  },
  laser(c, k, u, T) {   // 프리즘 + 튕기는 광선
    c.beginPath(); c.moveTo(0, -30); c.lineTo(28, 22); c.lineTo(-28, 22); c.closePath(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = k; c.lineWidth = 4; c.shadowColor = k; c.shadowBlur = 12;
    const L = Math.min(1, u * 2); c.beginPath(); c.moveTo(-44, -6); c.lineTo(-12, 0); c.lineTo(10 + 30 * L, -24 * L); c.moveTo(-12, 0); c.lineTo(10 + 30 * L, 24 * L); c.stroke(); c.shadowBlur = 0; c.globalCompositeOperation = 'source-over';
  },
  carpet(c, k, u, T) {   // 줄지어 떨어지는 폭탄 3개
    for (let i = -1; i <= 1; i++) { const y = -30 + ((T * 70 + i * 22) % 60); c.save(); c.translate(i * 22, y); c.fillStyle = k; c.beginPath(); c.ellipse(0, 0, 7, 12, 0, 0, 7); c.fill(); c.fillStyle = shade(k, -.45); c.fillRect(-6, -16, 12, 5); c.restore(); }
    c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); c.moveTo(-38, 34); c.lineTo(38, 34); c.stroke();
  },
  bumper(c, k, u, T) {   // 통통 튀는 공 + 궤적
    const b = Math.abs(Math.sin(T * 6)), y = 24 - b * 44;
    c.strokeStyle = shade(k, -.2); c.setLineDash([4, 6]); c.lineWidth = 2.5; c.beginPath(); c.moveTo(-38, 24); c.quadraticCurveTo(-20, -40, 0, 24); c.quadraticCurveTo(20, -40, 38, 24); c.stroke(); c.setLineDash([]);
    c.fillStyle = k; c.beginPath(); c.ellipse(0, y, 12 + (1 - b) * 3, 12 - (1 - b) * 3, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.globalAlpha = .6; c.beginPath(); c.arc(-4, y - 4, 3.5, 0, 7); c.fill(); c.globalAlpha = 1;
  },
  sniper(c, k, u, T) {   // 스코프: 확대되며 가운데 맞춤
    const z = 1.4 - .4 * Math.min(1, u * 2);
    c.save(); c.scale(z, z); c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 28, 0, 7); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(-28, 0); c.lineTo(-6, 0); c.moveTo(6, 0); c.lineTo(28, 0); c.moveTo(0, -28); c.lineTo(0, -6); c.moveTo(0, 6); c.lineTo(0, 28); c.stroke();
    for (let i = 1; i <= 3; i++) { c.beginPath(); c.moveTo(-3, 6 + i * 6); c.lineTo(3, 6 + i * 6); c.stroke(); } c.fillStyle = '#ff4d6a'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); c.restore();
  },
  rail(c, k, u, T) {   // 두 레일 + 충전 코일 + 가로지르는 빔
    c.fillStyle = shade(k, -.4); c.fillRect(-34, -16, 68, 8); c.fillRect(-34, 8, 68, 8);
    for (let i = 0; i < 5; i++) { const on = (T * 8 + i) % 5 < 2.5; c.fillStyle = on ? '#cfe0ff' : k; c.fillRect(-28 + i * 13, -8, 6, 16); }
    if (u > .25) { c.globalCompositeOperation = 'lighter'; const a = Math.min(1, (u - .25) * 4); c.strokeStyle = `rgba(200,220,255,${a})`; c.shadowColor = k; c.shadowBlur = 16; c.lineWidth = 5; c.beginPath(); c.moveTo(-46, 0); c.lineTo(46, 0); c.stroke(); c.shadowBlur = 0; c.globalCompositeOperation = 'source-over'; }
  },
  gravity(c, k, u, T) {   // 빨아들이는 소용돌이
    for (let a = 0; a < 3; a++) { c.strokeStyle = a % 2 ? k : shade(k, .35); c.lineWidth = 3.5; c.beginPath(); for (let t = 0; t < 1; t += .02) { const r = 36 * (1 - t), an = t * 9 - T * 4 + a * 2.1; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.stroke(); }
    c.fillStyle = '#05010a'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 2; c.stroke();
  },
  electro(c, k, u, T) {   // 번개
    const j = Math.sin(T * 40) * 1.5;
    c.beginPath(); c.moveTo(8 + j, -38); c.lineTo(-18, 4); c.lineTo(-2, 4); c.lineTo(-10 - j, 38); c.lineTo(20, -6); c.lineTo(4, -6); c.lineTo(16, -38); c.closePath();
    c.fillStyle = k; c.shadowColor = k; c.shadowBlur = 18; c.fill(); c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  },
  grinder(c, k, u, T) {   // 도는 톱날
    c.save(); c.rotate(T * 7); c.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 26 : 36; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
    c.fillStyle = k; c.fill(); c.fillStyle = shade(k, -.5); c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fill(); c.fillStyle = k; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(Math.cos(i * 1.57) * 9, Math.sin(i * 1.57) * 9, 2.5, 0, 7); c.fill(); } c.restore();
  },
  frost(c, k, u, T) {   // 눈꽃
    c.strokeStyle = k; c.lineWidth = 4; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3 + T * .4); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -36); c.moveTo(0, -14); c.lineTo(-9, -22); c.moveTo(0, -14); c.lineTo(9, -22); c.moveTo(0, -25); c.lineTo(-7, -31); c.moveTo(0, -25); c.lineTo(7, -31); c.stroke(); c.restore(); }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill();
  },
  vampire(c, k, u, T) {   // 송곳니 + 빨려 드는 물방울
    c.fillStyle = shade(k, -.55); c.beginPath(); c.moveTo(-32, -16); c.quadraticCurveTo(0, -4, 32, -16); c.lineTo(28, -6); c.quadraticCurveTo(0, 6, -28, -6); c.closePath(); c.fill();
    c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 16, -8); c.lineTo(s * 8, -8); c.lineTo(s * 12, 14); c.closePath(); c.fill(); }
    const y = 28 - ((T * 40) % 30); c.fillStyle = k; c.beginPath(); c.moveTo(0, y - 10); c.quadraticCurveTo(8, y, 0, y + 6); c.quadraticCurveTo(-8, y, 0, y - 10); c.fill();
  },
  water(c, k, u, T) {   // 물방울 + 퍼지는 물결
    for (let i = 0; i < 2; i++) { const r = ((T * .8 + i * .5) % 1); c.strokeStyle = `rgba(160,230,255,${1 - r})`; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 26, 10 + r * 30, 3 + r * 8, 0, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(0, -36); c.bezierCurveTo(14, -16, 22, -2, 22, 8); c.arc(0, 8, 22, 0, Math.PI); c.bezierCurveTo(-22, -2, -14, -16, 0, -36); c.fillStyle = k; c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-8, 4, 4, 8, -.4, 0, 7); c.fill();
  },
  explosive(c, k, u, T) {   // 터지는 별
    const s = .7 + .3 * Math.min(1, u * 3) + Math.sin(T * 14) * .03;
    for (const [r, col] of [[38, k], [26, '#ffd36a'], [14, '#fff7e0']]) { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, rr = (i % 2 ? r * .55 : r) * s; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fillStyle = col; c.fill(); }
  },
  intercept(c, k, u, T) {   // 레이더 + 방패
    c.strokeStyle = shade(k, -.2); c.lineWidth = 2; for (const r of [14, 26, 36]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.save(); c.rotate(T * 4); const g = c.createLinearGradient(0, 0, 36, 0); g.addColorStop(0, k); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.globalAlpha = .7; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 36, -.6, 0); c.closePath(); c.fill(); c.restore(); c.globalAlpha = 1;
    c.fillStyle = '#ff4d6a'; c.beginPath(); c.arc(18, -16, 4, 0, 7); c.fill(); c.strokeStyle = '#ff4d6a'; c.lineWidth = 2; c.beginPath(); c.moveTo(12, -22); c.lineTo(24, -10); c.moveTo(24, -22); c.lineTo(12, -10); c.stroke();
  },
  plasma(c, k, u, T) {   // 빛나는 부채꼴
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(-30, 0, 0, -30, 0, 70); g.addColorStop(0, '#fff'); g.addColorStop(.3, k); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-30, 0); c.arc(-30, 0, 66, -.42 - Math.sin(T * 8) * .04, .42 + Math.sin(T * 8) * .04); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
    c.fillStyle = shade(k, -.4); c.beginPath(); c.arc(-30, 0, 9, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  },
  echo(c, k, u, T) {   // 퍼지는 음파 호
    for (let i = 0; i < 4; i++) { const r = 8 + ((T * 30 + i * 10) % 40); c.strokeStyle = k; c.globalAlpha = 1 - r / 48; c.lineWidth = 4; c.beginPath(); c.arc(-14, 0, r, -.7, .7); c.stroke(); } c.globalAlpha = 1;
    c.fillStyle = k; c.beginPath(); c.arc(-14, 0, 7, 0, 7); c.fill();
  },
  shadow(c, k, u, T) {   // 어둠 속 초승달 + 빛나는 눈
    c.fillStyle = '#1a0f2a'; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 3; c.stroke();
    c.fillStyle = k; c.beginPath(); c.arc(-4, -2, 26, -1.9, 1.9); c.arc(8, -2, 22, 1.7, -1.7, true); c.fill();
    const bl = Math.sin(T * 3) > .95 ? .2 : 1; c.fillStyle = '#fff'; c.shadowColor = k; c.shadowBlur = 10; c.beginPath(); c.ellipse(-12, 4, 5, 3 * bl, -.2, 0, 7); c.ellipse(6, 4, 5, 3 * bl, .2, 0, 7); c.fill(); c.shadowBlur = 0;
  },
  element(c, k, u, T) {   // 불·물·땅·바람 구슬 4개가 돌아요
    [['#ff6a2a', 0], ['#4dc3ff', 1], ['#b58a4a', 2], ['#e6fbff', 3]].forEach(([col, i]) => { const a = i * Math.PI / 2 + T * 2.2, x = Math.cos(a) * 22, y = Math.sin(a) * 22; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); });
    c.shadowBlur = 0; c.fillStyle = k; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill();
  },
  splitter(c, k, u, T) {   // 포탄이 셋으로 갈라져요
    const s = Math.min(1, u * 2.4);
    [-1, 0, 1].forEach(i => { c.save(); c.translate(0, 14); c.rotate(i * .62 * s); c.translate(0, -16 - 14 * s); c.fillStyle = i ? shade(k, .2) : k; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(7, -4, 6, 6); c.lineTo(-6, 6); c.quadraticCurveTo(-7, -4, 0, -12); c.fill(); c.restore(); });
    c.fillStyle = shade(k, -.4); c.beginPath(); c.arc(0, 24, 9, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 3; c.stroke();
  },
  burster(c, k, u, T) {   // 가시 기뢰
    c.save(); c.rotate(T * 2); c.fillStyle = k; for (let i = 0; i < 10; i++) { c.save(); c.rotate(i / 10 * Math.PI * 2); c.beginPath(); c.moveTo(-4, -18); c.lineTo(0, -36); c.lineTo(4, -18); c.fill(); c.restore(); }
    c.fillStyle = shade(k, -.35); c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.strokeStyle = k; c.lineWidth = 3; c.stroke(); c.restore();
    c.fillStyle = Math.sin(T * 12) > 0 ? '#fff' : k; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill();
  },
  phoenix(c, k, u, T) {   // 날개를 펼친 불사조
    const f = Math.sin(T * 5) * .12, s = .6 + .4 * Math.min(1, u * 2);
    for (const sd of [-1, 1]) { c.save(); c.scale(sd * s, s); c.rotate(-f); c.beginPath(); c.moveTo(4, 4); c.bezierCurveTo(20, -30, 44, -34, 44, -20); c.bezierCurveTo(36, -18, 40, -8, 32, -6); c.bezierCurveTo(30, 2, 22, 2, 18, 8); c.closePath();
      const g = c.createLinearGradient(0, 0, 44, -30); g.addColorStop(0, '#ffd36a'); g.addColorStop(1, k); c.fillStyle = g; c.fill(); c.restore(); }
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.ellipse(0, 4, 7, 15, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0, -14, 6, 0, 7); c.fill();
    c.fillStyle = k; c.beginPath(); c.moveTo(-6, 18); c.lineTo(0, 36); c.lineTo(6, 18); c.fill();
  },
  cactus(c, k, u, T) {   // 동그란 선인장 탄 (게임 속 탄과 같은 모양)
    c.fillStyle = k; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill(); c.strokeStyle = shade(k, -.45); c.lineWidth = 3; c.stroke();
    c.strokeStyle = shade(k, -.3); c.lineWidth = 2.5; for (const x of [-12, 0, 12]) { c.beginPath(); c.ellipse(x * .9, 0, 4, 24 - Math.abs(x) * .6, 0, 0, 7); c.stroke(); }
    c.strokeStyle = '#fff6d0'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); c.stroke(); }
    c.fillStyle = '#ff7ab6'; c.beginPath(); c.arc(0, -26, 6, 0, 7); c.fill();
  },
  swap(c, k, u, T) {   // 스왑: 분홍·하늘색 두 탱크 실루엣이 엇갈려 자리를 바꿔요
    const p = (Math.sin(T * 2.4) + 1) / 2, e = p * p * (3 - 2 * p), C2 = '#4de8ff';
    c.lineWidth = 3; c.setLineDash([5, 5]); c.lineDashOffset = -T * 30;
    c.strokeStyle = k; c.beginPath(); c.arc(0, 4, 26, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.strokeStyle = C2; c.beginPath(); c.arc(0, -4, 26, Math.PI * .08, Math.PI * .92); c.stroke(); c.setLineDash([]);
    const tank = (x, y, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - 12, y + 5); c.lineTo(x - 10, y - 2); c.lineTo(x + 10, y - 2); c.lineTo(x + 12, y + 5); c.closePath(); c.fill(); c.beginPath(); c.arc(x, y - 3, 5.5, Math.PI, 0); c.fill(); c.fillRect(x + 2, y - 7, 10, 2.4); };
    tank(-22 + 44 * e, 4 - Math.sin(e * Math.PI) * 18, k); tank(22 - 44 * e, 4 + Math.sin(e * Math.PI) * 10, C2);
  },
  mortar(c, k, u, T) {   // 박격포: 비스듬한 포신에서 솟은 포탄이 포물선을 그리며 점점 붉게 달아올라 내리꽂혀요
    c.save(); c.translate(-22, 26); c.rotate(-1); c.fillStyle = shade(k, -.35); c.fillRect(-5, -26, 10, 30); c.fillStyle = k; c.fillRect(-6.5, -28, 13, 5); c.restore();
    c.fillStyle = shade(k, -.5); c.fillRect(-34, 26, 26, 5);
    c.setLineDash([3, 5]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-14, 10); c.quadraticCurveTo(4, -52, 26, 22); c.stroke(); c.setLineDash([]);
    const p = Math.min(1, ((T * .55) % 1.25)), x = (1 - p) * (1 - p) * -14 + 2 * (1 - p) * p * 4 + p * p * 26, y = (1 - p) * (1 - p) * 10 + 2 * (1 - p) * p * -52 + p * p * 22, h = p * p * (3 - 2 * p);
    const col = `rgb(${255},${(230 - 190 * h) | 0},${(140 - 120 * h) | 0})`;
    c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, 8 + 14 * h); g.addColorStop(0, `rgba(255,80,30,${.2 + .5 * h})`); g.addColorStop(1, 'rgba(255,40,10,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 8 + 14 * h, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
    const ang = Math.atan2(2 * (1 - p) * (-52 - 10) + 2 * p * (22 + 52), 2 * (1 - p) * (4 + 14) + 2 * p * (26 - 4));
    c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; c.beginPath(); c.moveTo(9, 0); c.quadraticCurveTo(6, -5, 0, -5); c.lineTo(-6, -5); c.lineTo(-6, 5); c.lineTo(0, 5); c.quadraticCurveTo(6, 5, 9, 0); c.fill();
    c.fillStyle = k; c.beginPath(); c.moveTo(-6, -5); c.lineTo(-11, -8); c.lineTo(-11, 8); c.lineTo(-6, 5); c.fill(); c.restore();
    if (p >= .98) { c.fillStyle = 'rgba(255,200,120,.8)'; c.beginPath(); c.arc(26, 22, 12, 0, 7); c.fill(); }
  },
  escalation(c, k, u, T) {   // 굴러가는 주사위
    c.save(); c.rotate(Math.sin(T * 3) * .3); c.fillStyle = '#fff'; rrPath(c, -24, -24, 48, 48, 9); c.fill(); c.strokeStyle = k; c.lineWidth = 4; c.stroke();
    const n = 1 + (Math.floor(T * 6) % 6), P = { 1: [[0, 0]], 2: [[-10, -10], [10, 10]], 3: [[-12, -12], [0, 0], [12, 12]], 4: [[-11, -11], [11, -11], [-11, 11], [11, 11]], 5: [[-11, -11], [11, -11], [0, 0], [-11, 11], [11, 11]], 6: [[-11, -12], [11, -12], [-11, 0], [11, 0], [-11, 12], [11, 12]] }[n];
    c.fillStyle = k; P.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }); c.restore();
  },
};
function rrPath(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// ---- 입자 ----
function kfxSpawn(kind, n) {
  const S = KFX[kind] || KFX.basic, k = kfxCol(kind), P = [], R = Math.random, cnt = 26 + n * 8;
  for (let i = 0; i < cnt; i++) {
    const a = R() * Math.PI * 2, sp = 2 + R() * 4 + n * .4, q = { x: Math.cos(a) * 30, y: Math.sin(a) * 30, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: -R() * 10, l: 40 + R() * 40, r: 2 + R() * 3, a: R() * 7, va: (R() - .5) * .4, c: R() < .5 ? k : shade(k, .45), f: S.fx };
    if (S.fx === 'ember' || S.fx === 'feather') { q.vy = -1 - R() * 2.5; q.vx *= .5; q.c = R() < .5 ? '#ffd36a' : k; }
    if (S.fx === 'snow') { q.vx *= .45; q.vy *= .45; q.c = R() < .5 ? '#fff' : k; q.l += 30; }
    if (S.fx === 'bubble') { q.vy = -1 - R() * 2; q.vx *= .4; }
    if (S.fx === 'orb') { q.x = Math.cos(a) * (90 + R() * 40); q.y = Math.sin(a) * (90 + R() * 40); q.vx = q.vy = 0; q.l = 34 + R() * 20; }   // 바깥에서 가운데로 빨려 들어요
    if (S.fx === 'smoke') { q.vx *= .5; q.vy = q.vy * .4 - .8; q.r = 5 + R() * 6; q.c = R() < .6 ? '#241632' : k; }
    if (S.fx === 'pix') { q.vx *= .55; q.vy *= .55; q.r = 2 + R() * 4; q.c = ['#00f0ff', '#ff3bd4', '#ff3b5c', '#ffffff'][R() * 4 | 0]; q.t = -R() * 30 - 8; }   // 픽셀 조각: 오류 탱크가 부서진 뒤에 흩어져요
    if (S.fx === 'wave' && i > 3) continue;
    P.push(q);
  }
  return P;
}
function kfxParts(c, P, S) {
  for (const q of P) {
    q.t++; if (q.t < 0 || q.t > q.l) continue;
    const u = q.t / q.l, al = 1 - u;
    if (q.f === 'orb') { const k2 = Math.min(1, u * 1.3); const x = q.x * (1 - k2), y = q.y * (1 - k2); c.globalAlpha = al; c.fillStyle = q.c; c.beginPath(); c.arc(x, y, q.r * 1.3, 0, 7); c.fill(); continue; }
    if (q.f === 'wave') { c.globalAlpha = al * .8; c.strokeStyle = q.c; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 40 + u * 110, 0, 7); c.stroke(); continue; }
    q.x += q.vx; q.y += q.vy; q.a += q.va;
    if (q.f === 'spark' || q.f === 'beam') { q.vx *= .95; q.vy *= .95; c.globalAlpha = al; c.strokeStyle = q.c; c.lineWidth = q.f === 'beam' ? 3 : 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 4, q.y - q.vy * 4); c.stroke(); }
    else if (q.f === 'ember') { c.globalAlpha = al * (.6 + .4 * Math.sin(q.t * .6)); c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.r * (1 - u * .5), 0, 7); c.fill(); }
    else if (q.f === 'shard' || q.f === 'spine') { q.vy += .08; c.globalAlpha = al; c.fillStyle = q.c; c.save(); c.translate(q.x, q.y); c.rotate(q.f === 'spine' ? Math.atan2(q.vy, q.vx) : q.a); c.beginPath(); if (q.f === 'spine') { c.moveTo(7, 0); c.lineTo(-5, -1.5); c.lineTo(-5, 1.5); } else { c.moveTo(0, -5); c.lineTo(4, 4); c.lineTo(-4, 4); } c.fill(); c.restore(); }
    else if (q.f === 'snow') { c.globalAlpha = al; c.strokeStyle = q.c; c.lineWidth = 1.5; c.save(); c.translate(q.x, q.y); c.rotate(q.a); for (let j = 0; j < 3; j++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-q.r, 0); c.lineTo(q.r, 0); c.stroke(); } c.restore(); }
    else if (q.f === 'bubble') { c.globalAlpha = al; c.strokeStyle = '#d8f6ff'; c.lineWidth = 1.5; c.beginPath(); c.arc(q.x + Math.sin(q.t * .2) * 2, q.y, q.r + 1, 0, 7); c.stroke(); }
    else if (q.f === 'bolt') { c.globalAlpha = al * (q.t % 4 < 2 ? 1 : .3); c.strokeStyle = q.c; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + 6, q.y + 5); c.lineTo(q.x - 2, q.y + 9); c.lineTo(q.x + 4, q.y + 15); c.stroke(); }
    else if (q.f === 'smoke') { c.globalAlpha = al * .55; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.r * (1 + u), 0, 7); c.fill(); }
    else if (q.f === 'feather') { q.vx += Math.sin(q.t * .15) * .08; c.globalAlpha = al; c.fillStyle = q.c; c.save(); c.translate(q.x, q.y); c.rotate(Math.sin(q.t * .1) * .6); c.beginPath(); c.ellipse(0, 0, 2.5, 7, 0, 0, 7); c.fill(); c.restore(); }
    else if (q.f === 'pix') { c.globalAlpha = al * (q.t % 6 < 1 ? .3 : 1); c.fillStyle = q.c; const z = q.r * 2; c.fillRect(Math.round(q.x / 2) * 2 - z / 2, Math.round(q.y / 2) * 2 - z / 2, z, z); }
    else { q.vy += .05; c.globalAlpha = al; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.fill(); }   // pop
  }
  c.globalAlpha = 1;
}
// ---- 테두리 (탱크마다 움직임이 달라요) ----
function kfxRing(c, S, k, el, T) {
  const R = 54;
  c.lineWidth = 4; c.strokeStyle = k; c.shadowColor = k; c.shadowBlur = 14; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); c.shadowBlur = 0;
  c.lineWidth = 2; c.strokeStyle = shade(k, .4); c.globalAlpha = .7; c.beginPath(); c.arc(0, 0, R - 8, 0, 7); c.stroke(); c.globalAlpha = 1;
  c.save();
  if (S.ring === 'spin' || S.ring === 'lock') {
    c.rotate(S.ring === 'lock' ? Math.max(0, 1 - el / 600) * 3 : T * 1.2); c.strokeStyle = k; c.lineWidth = 5;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, R + 8, i * Math.PI / 2 + .2, i * Math.PI / 2 + 1.1); c.stroke(); }
  } else if (S.ring === 'pulse') {
    const p = (T * 1.6) % 1; c.globalAlpha = 1 - p; c.strokeStyle = k; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, R + 4 + p * 16, 0, 7); c.stroke();
  } else if (S.ring === 'flame') {
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, h = 8 + 6 * Math.sin(T * 10 + i * 1.7); c.fillStyle = i % 2 ? k : '#ffd36a'; c.beginPath(); c.moveTo(Math.cos(a - .12) * (R + 2), Math.sin(a - .12) * (R + 2)); c.lineTo(Math.cos(a) * (R + 2 + h), Math.sin(a) * (R + 2 + h)); c.lineTo(Math.cos(a + .12) * (R + 2), Math.sin(a + .12) * (R + 2)); c.fill(); }
  } else if (S.ring === 'saw') {
    c.rotate(T * 2.4); c.fillStyle = k; for (let i = 0; i < 20; i++) { c.save(); c.rotate(i / 20 * Math.PI * 2); c.beginPath(); c.moveTo(-4, -R - 1); c.lineTo(2, -R - 10); c.lineTo(4, -R - 1); c.fill(); c.restore(); }
  } else if (S.ring === 'swirl') {
    c.rotate(-T * 2); c.strokeStyle = k; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, R + 9, i * 2.09, i * 2.09 + 1.3); c.stroke(); c.beginPath(); c.arc(0, 0, R + 15, i * 2.09 + .6, i * 2.09 + 1.1); c.stroke(); }
  } else if (S.ring === 'wave') {
    c.strokeStyle = k; c.lineWidth = 3; c.beginPath(); for (let a = 0; a <= Math.PI * 2 + .01; a += .05) { const r = R + 9 + Math.sin(a * 10 + T * 6) * 3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
  } else if (S.ring === 'glitch') {   // 끊어진 디지털 테두리: 조각들이 제자리로 '착착' 맞춰져요 · 가끔 한 조각이 어긋나요
    for (let i = 0; i < 12; i++) {
      const a0 = i / 12 * Math.PI * 2 + .05, snap = Math.min(1, Math.max(0, (el - i * 25) / 220)), off = (1 - snap) * (i % 2 ? 18 : -18), jit = ((T * 7 | 0) + i * 5) % 23 === 0 ? 4 : 0;
      c.strokeStyle = i % 3 === 0 ? '#00f0ff' : k; c.lineWidth = 5; c.globalAlpha = snap;
      c.beginPath(); c.arc(off + jit, 0, R + 9, a0, a0 + .38); c.stroke();
    }
    c.globalAlpha = 1;
  } else if (S.ring === 'radar') {
    c.rotate(T * 3); c.strokeStyle = k; c.lineWidth = 2; for (let i = 0; i < 36; i++) { c.globalAlpha = (i / 36); c.beginPath(); c.moveTo(R + 4, 0); c.lineTo(R + (i % 3 ? 9 : 14), 0); c.stroke(); c.rotate(-Math.PI * 2 / 36); }
  }
  c.restore(); c.globalAlpha = 1;
}
// ---- 한 장면 그리기 (el: 시작 뒤 ms) ----
function kfxDraw(c, W0, kind, n, el, parts) {
  const S = KFX[kind] || KFX.basic, k = kfxCol(kind), T = el / 1000, ic = KICON[kind] || KICON.basic;
  c.clearRect(0, 0, W0, W0);
  const out = el > KFX_MS - 380 ? (el - (KFX_MS - 380)) / 380 : 0, pop = el < 260 ? 1 + .6 * Math.pow(1 - el / 260, 2) * (el < 130 ? 1 : -.25) : 1, sc = W0 / 220 * 1.22 * pop * (1 - out * .25);
  c.save(); c.translate(W0 / 2, W0 / 2 - 8 * W0 / 220); c.scale(sc, sc); c.globalAlpha = 1 - out;
  if (el < 320) { const f = el / 320; c.fillStyle = `rgba(255,255,255,${.55 * (1 - f)})`; c.beginPath(); c.arc(0, 0, 50 + f * 70, 0, 7); c.fill(); }   // 번쩍
  const bg = c.createRadialGradient(0, 0, 0, 0, 0, 62); bg.addColorStop(0, shade(k, -.62)); bg.addColorStop(1, 'rgba(6,8,22,.92)');
  c.fillStyle = bg; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.fill();
  kfxParts(c, parts, S); c.globalAlpha = 1 - out;
  kfxRing(c, S, k, el, T);
  c.save(); c.beginPath(); c.arc(0, 0, 50, 0, 7); c.clip(); ic(c, k, Math.min(1, el / 900), T); c.restore();
  // 연속 처치 표식: 위쪽 호 위의 다이아 (켜지는 건 하나씩 순서대로)
  const N = Math.max(5, n);
  for (let i = 0; i < Math.min(N, 9); i++) {
    const a = -Math.PI / 2 + (i - (Math.min(N, 9) - 1) / 2) * .26, x = Math.cos(a) * 76, y = Math.sin(a) * 76, on = i < n, lit = on && el > 140 + i * 90;
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); const z = lit && i === n - 1 ? 1 + .4 * Math.max(0, 1 - (el - 140 - i * 90) / 300) : 1; c.scale(z, z);
    c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 0); c.lineTo(0, 8); c.lineTo(-6, 0); c.closePath();
    c.fillStyle = lit ? (n >= 5 ? '#ffd23a' : k) : 'rgba(255,255,255,.12)'; if (lit) { c.shadowColor = c.fillStyle; c.shadowBlur = 10; } c.fill(); c.shadowBlur = 0;
    c.strokeStyle = lit ? '#fff' : 'rgba(255,255,255,.25)'; c.lineWidth = 1.2; c.stroke(); c.restore();
  }
  c.restore();
  if (kind === 'glitch' && (el < 420 || (el > 600 && el < 700))) {   // 처음과 부서지는 순간: 엠블럼이 가로로 찢겨 밀려요
    const I = el < 420 ? 1 - el / 420 : .6;
    c.save(); c.beginPath(); c.arc(W0 / 2, W0 / 2 - 8 * W0 / 220, W0 * .4, 0, 7); c.clip();   // 엠블럼 안쪽만 찢어요
    for (let q = 0; q < 6; q++) { const y = W0 * .15 + Math.random() * W0 * .65, h = 6 + Math.random() * 22; try { c.drawImage(c.canvas, 0, y, W0, h, (Math.random() - .5) * 34 * I, y, W0, h); } catch (e) {} }
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; for (let q = 0; q < 5; q++) { c.fillStyle = q % 2 ? `rgba(0,240,255,${.35 * I})` : `rgba(255,59,212,${.35 * I})`; c.fillRect(Math.random() * W0, Math.random() * W0, 30 + Math.random() * 120, 3 + Math.random() * 8); } c.restore();
  }
}
let kfxStreak = { gid: null, n: 0 }, kfxRaf = 0;
function killFx(victim, killer) {   // 내가 파괴했을 때만 · 같은 판에서 몇 번째 처치인지 세요
  if (killer !== me || victim === me || !st || !st.players || !st.players[me]) return;
  if (kfxStreak.gid !== curGid) kfxStreak = { gid: curGid, n: 0 };
  const n = ++kfxStreak.n, kind = st.mode === 'glitch' ? 'glitch' : KFX[st.players[me].tank] ? st.players[me].tank : 'basic';   // ⚠ 시스템:오류: 전용 처치 효과
  kfxShow(kind, n, st.players[victim] ? st.players[victim].name : '');
}
function kfxShow(kind, n, vname) {
  const box = $('kfx'); if (!box) return;
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), S = KFX[kind] || KFX.basic, k = kfxCol(kind);
  box.style.setProperty('--kc', k);
  box.querySelector('.kl').textContent = n >= 2 ? KFX_LBL[Math.min(5, n)] : S.tag;
  box.querySelector('.kv').textContent = (vname ? vname + ' 파괴' : '파괴') + (n >= 2 ? ` · ${S.tag}` : '');
  box.classList.remove('on'); void box.offsetWidth; box.classList.add('on'); box.hidden = false;
  SFX.killMark && SFX.killMark(n, kind);
  const parts = kfxSpawn(kind, n), t0 = performance.now();
  cancelAnimationFrame(kfxRaf);
  const step = () => {
    const el = performance.now() - t0;
    if (el > KFX_MS) { c.clearRect(0, 0, cv.width, cv.height); box.hidden = true; box.classList.remove('on'); return; }   // 약 2.3초 뒤 완전히 사라져요
    kfxDraw(c, cv.width, kind, n, el, parts); kfxRaf = requestAnimationFrame(step);
  };
  step();
}
function killTank(i, next) {
  if (!st || !st.players || !st.players[i] || dying.has(i)) return;
  dying.add(i);
  try { killFx(i, anim && !anim.order && anim.by >= 0 ? anim.by : null); } catch (e) { console.error('kfx', e); }   // 💀 내가 파괴했으면 처치 엠블럼
  const p = st.players[i], v = vis[i] || p, x = v.x, gy = v.y, y = gy - 12 * TS, col = pc(i), R = Math.random;
  if (p.boss) { bossDeath(p, x, gy); return; }   // 👑 보스: 보스마다 전용 최후
  spawnBoom(x, y, 2.8); SFX.kill(x);                      // 첫 폭발
  FX.flash = Math.max(FX.flash, .95); FX.shake = Math.max(FX.shake, 30);
  [[5, -22, -6, 1.5], [10, 24, -14, 1.7], [16, -8, -22, 1.4], [24, 0, -10, 3.2]].forEach(([f, dx, dy, n]) => later(f, () => {   // 연쇄 폭발 → 마지막은 큰 폭발
    spawnBoom(x + dx * TS, y + dy * TS, n); FX.shake = Math.max(FX.shake, 14 + n * 4);
    if (n > 3) FX.flash = Math.max(FX.flash, .5);
  }));
  for (let n = 0; n < 16; n++) {                           // 차체·포신 파편 (탱크 색)
    const a = -Math.PI * (.08 + R() * .84), v0 = 6 + R() * 11;
    FX.chunks.push({ x: x + (R() - .5) * 20 * TS, y: y + (R() - .5) * 10 * TS, vx: Math.cos(a) * v0, vy: Math.sin(a) * v0, r: R() * 6, w: (R() - .5) * .5,
      w2: (6 + R() * 12) * TS, h2: (3 + R() * 6) * TS, c: n % 3 === 0 ? shade(col, .5) : n % 3 === 1 ? col : shade(col, -.45), t: 0, l: 150 + R() * 60, fire: R() < .5 });
  }
  FX.wrecks.push({ x, y: gy, t: 0, l: 260, col });         // 타오르는 잔해
  if (i === me && !(next && next.players && next.players[i] && next.players[i].rs && next.players[i].rs.length)) {   // 드래프트: 예비 탱크가 남아 있으면 패배가 아니에요
    const goOn = next && next.winner === -1, setEnd = next && next.bo && next.bo.win !== undefined && !next.bo.done;
    showDefeat(next && next.wv && next.wv.over && next.adv ? `🗺️ ${advLabel(next.wv.n - 1)} 스테이지까지 클리어 · 최고 ${advLabel(advSaveBest(next.wv.n - 1))}` : next && next.wv && next.wv.over ? `🌊 ${next.wv.n - 1}웨이브까지 버텼어요 · 최고 ${waveSaveBest(next.wv.n - 1)}웨이브` : goOn ? (next.solo ? '탱크가 파괴됐어요 · 관전 모드' : TM(next) ? '탱크가 파괴됐어요 · 팀원을 응원하세요' : '탱크가 파괴됐어요 · 남은 경기를 관전해요') : setEnd ? `SET ${next.bo.set} 패배 · 다음 세트를 준비하세요` : '내 탱크가 파괴되었습니다', goOn || setEnd);
  }
}
// 👑 보스 전용 최후 (게임 안) — 강철 거신: 금이 가며 무너짐 · 화염 군주: 불기둥 · 심연의 포대: 블랙홀로 빨려듦 · 폭풍 전함: 번개 낙뢰 + 전자기 폭발
const BOSS_DIE = { '강철 거신': 'steel', '화염 군주': 'fire', '심연의 포대': 'abyss', '폭풍 전함': 'storm', '숲의 수호자': 'steel', '모래 폭군': 'fire', '빙하 거인': 'storm', '별의 사신': 'abyss', '유적의 뱀신': 'steel', '늪지 마녀': 'abyss', '네온 군단장': 'storm', '심해의 크라켄': 'abyss' };
const BOSS_TK = { '숲의 수호자': 'grove', '모래 폭군': 'sand', '빙하 거인': 'glacier', '별의 사신': 'reaper', '유적의 뱀신': 'serpent', '늪지 마녀': 'witch', '네온 군단장': 'neon', '심해의 크라켄': 'kraken' };   // 클리어 화면 색 테마 (새 보스)
function bossDeath(p, x, gy) {
  const kind = BOSS_DIE[p.boss] || 'steel', R = Math.random, S = 2, y = gy - 16 * TS * S, look = BOSS_LOOK[p.boss] || ['heavy', '#c9d3f2'], col = look[1];
  (FX.bdie = FX.bdie || []).push({ kind, x, y, gy, t: 0, l: 170, col, seed: R() * 6.28, bolts: [] });
  FX.flash = Math.max(FX.flash, .7); FX.shake = Math.max(FX.shake, 18); SFX.kill(x);
  const chunk = (n, c, sp, fire) => { for (let k = 0; k < n; k++) { const a = -Math.PI * (.05 + R() * .9), v0 = sp * (.5 + R()); FX.chunks.push({ x: x + (R() - .5) * 40 * TS, y: y + (R() - .5) * 20 * TS, vx: Math.cos(a) * v0, vy: Math.sin(a) * v0, r: R() * 6, w: (R() - .5) * .5, w2: (8 + R() * 18) * TS, h2: (4 + R() * 9) * TS, c: typeof c === 'function' ? c(k) : c, t: 0, l: 170 + R() * 60, fire }); } };
  if (kind === 'steel') {   // 금이 쩍쩍 → 철판이 무너져 내리고 → 땅을 울리는 먼지 파도
    [10, 22, 34].forEach((f, k) => later(f, () => { SFX.clang && SFX.clang(x, 30 + k * 10); FX.shake = Math.max(FX.shake, 8 + k * 4); }));
    later(52, () => { spawnBoom(x, y, 3.4); SFX.boom && SFX.boom(x, 2.2); FX.shake = Math.max(FX.shake, 34); FX.flash = Math.max(FX.flash, .6); chunk(26, k => k % 3 ? '#9aa3b8' : k % 2 ? '#d6dcec' : '#5b6378', 9, false); });
    later(80, () => { FX.shake = Math.max(FX.shake, 26); SFX.boom && SFX.boom(x, 1.6); });
  } else if (kind === 'fire') {   // 하얗게 달아오름 → 하늘까지 솟는 불기둥 → 불씨 비
    later(30, () => { SFX.boom && SFX.boom(x, 2.4); FX.flash = Math.max(FX.flash, .8); FX.shake = Math.max(FX.shake, 30); chunk(18, k => k % 2 ? '#ff7a2a' : '#3a1a10', 10, true); });
    [44, 60, 76].forEach(f => later(f, () => { spawnBoom(x + (R() - .5) * 60 * TS, y - R() * 80 * TS, 1.8, true); FX.shake = Math.max(FX.shake, 14); }));
  } else if (kind === 'abyss') {   // 공간이 일그러지며 블랙홀 → 파편이 빨려 들어가고 → 한 점으로 붕괴 → 보라 충격파
    later(96, () => { FX.flash = Math.max(FX.flash, .9); FX.shake = Math.max(FX.shake, 36); SFX.boom && SFX.boom(x, 2.6); });
  } else {   // 낙뢰 세 번 → 전자기 폭발
    [8, 26, 42].forEach((f, k) => later(f, () => { FX.flash = Math.max(FX.flash, .55); FX.shake = Math.max(FX.shake, 12); SFX.zap && SFX.zap(x, 1); }));
    later(62, () => { spawnBoom(x, y, 3); FX.flash = Math.max(FX.flash, 1); FX.shake = Math.max(FX.shake, 32); SFX.boom && SFX.boom(x, 2.2); chunk(20, k => k % 2 ? '#7df3ff' : '#2a3550', 10, false); });
  }
  FX.wrecks.push({ x, y: gy, t: 0, l: 320, col });
}
function drawBossDie(d) {
  const { x, y, gy, t, kind } = d, R = Math.random, S = TS * 1.7;
  ctx.save();
  if (kind === 'steel') {
    const crack = Math.min(1, t / 50);
    if (t < 56) {   // 빛나는 균열이 사방으로
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,220,150,${.9})`; ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 16; ctx.lineWidth = 3 * S;
      for (let k = 0; k < 9; k++) { let a = d.seed + k * .7, px = x, py = y; ctx.beginPath(); ctx.moveTo(px, py); const L = 120 * S * crack; for (let j = 1; j <= 5; j++) { a += Math.sin(k * 9 + j * 3) * .5; px += Math.cos(a) * L / 5; py += Math.sin(a) * L / 5 * .7; ctx.lineTo(px, py); } ctx.stroke(); }
      const g = ctx.createRadialGradient(x, y, 0, x, y, 70 * S * crack); g.addColorStop(0, `rgba(255,200,120,${.35 * crack})`); g.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 70 * S * crack, 0, 7); ctx.fill();
    }
    if (t > 52) {   // 땅을 따라 퍼지는 먼지 파도
      const u = Math.min(1, (t - 52) / 100), w = 300 * S * u;
      ctx.globalCompositeOperation = 'source-over';
      for (let k = -1; k <= 1; k += 2) for (let j = 0; j < 7; j++) { const px = x + k * w * (j / 7 + .1), r = (22 + j * 8) * S * (1 - u * .4); ctx.fillStyle = `rgba(150,140,130,${.45 * (1 - u) * (1 - j / 9)})`; ctx.beginPath(); ctx.arc(px, gy - r * .5, r, 0, 7); ctx.fill(); }
    }
  } else if (kind === 'fire') {
    if (t < 34) {   // 하얗게 달아오름
      const u = t / 34, g = ctx.createRadialGradient(x, y, 0, x, y, 80 * S); g.addColorStop(0, `rgba(255,250,220,${.9 * u})`); g.addColorStop(.4, `rgba(255,140,40,${.6 * u})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 80 * S * (.6 + .4 * u), 0, 7); ctx.fill();
    } else {   // 불기둥
      const u = Math.min(1, (t - 30) / 20), f = Math.max(0, 1 - (t - 110) / 60), H = 900 * S * u, W = (46 + 10 * Math.sin(t / 3)) * S;
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) { const w = W * (1 - k * .28), g = ctx.createLinearGradient(0, gy, 0, gy - H); g.addColorStop(0, `rgba(255,${240 - k * 60},${180 - k * 70},${(.85 - k * .15) * f})`); g.addColorStop(.6, `rgba(255,${120 - k * 30},20,${.5 * f})`); g.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, gy); for (let j = 0; j <= 12; j++) { const yy = gy - H * j / 12; ctx.lineTo(x - w * (1 - j / 16) + Math.sin(t / 4 + j + k) * 8 * S, yy); } for (let j = 12; j >= 0; j--) { const yy = gy - H * j / 12; ctx.lineTo(x + w * (1 - j / 16) + Math.sin(t / 5 + j * 1.3 + k) * 8 * S, yy); } ctx.fill(); }
      for (let k = 0; k < 14; k++) { const a = ((t * 3 + k * 37) % 200) / 200; ctx.fillStyle = `rgba(255,${180 + (k % 3) * 25},80,${(1 - a) * f})`; ctx.beginPath(); ctx.arc(x + Math.sin(k * 7 + t / 9) * (60 + a * 140) * S, gy - a * 600 * S, (2 + (k % 3)) * S, 0, 7); ctx.fill(); }
      const rg = Math.min(1, (t - 30) / 70);   // 땅을 따라 번지는 불의 고리
      ctx.strokeStyle = `rgba(255,120,30,${.7 * (1 - rg)})`; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.ellipse(x, gy, 260 * S * rg, 26 * S * rg, 0, 0, 7); ctx.stroke();
    }
  } else if (kind === 'abyss') {
    const grow = Math.min(1, t / 60), col = t < 96 ? 1 : Math.max(0, 1 - (t - 96) / 8), r = 46 * S * grow * col;
    if (t < 104) {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) { const a = t / 12 + k * 1.57; ctx.strokeStyle = `rgba(185,140,255,${.55 * grow})`; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.ellipse(x, y, (r + 30 * S) * (1 + k * .3) * (1 - ((t / 40 + k / 4) % 1) * .5), (r + 30 * S) * .4 * (1 + k * .3), a * .1, a, a + 3.6); ctx.stroke(); }
      for (let k = 0; k < 22; k++) { const ph = ((t * 1.6 + k * 29) % 100) / 100, a = k * 2.4 + ph * 4, rr = (220 * (1 - ph) + 10) * S; ctx.fillStyle = `rgba(${k % 2 ? 210 : 140},${k % 2 ? 180 : 110},255,${ph * grow})`; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .5, (1.5 + ph * 2) * S, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over'; const g = ctx.createRadialGradient(x, y, r * .2, x, y, r * 1.5); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.6, 'rgba(10,0,25,.95)'); g.addColorStop(1, 'rgba(60,20,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(220,190,255,${.8 * grow})`; ctx.lineWidth = 1.6 * S; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    }
    if (t > 96) {   // 보라 충격파
      const u = Math.min(1, (t - 96) / 60); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) { ctx.strokeStyle = `rgba(${k ? 255 : 190},${k ? 255 : 140},255,${(1 - u) * (k ? .6 : .9)})`; ctx.lineWidth = (k ? 3 : 10) * S * (1 - u * .6); ctx.beginPath(); ctx.arc(x, y, 420 * S * u * (k ? .85 : 1), 0, 7); ctx.stroke(); }
    }
  } else {
    [8, 26, 42].forEach((f, k) => { if (t >= f && t < f + 10) {   // 하늘에서 내리꽂는 번개
      const top = y - 1200 * S, a = (t - f) / 10; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(200,250,255,${1 - a})`; ctx.shadowColor = '#7df3ff'; ctx.shadowBlur = 20;
      for (let w = 0; w < 2; w++) { ctx.lineWidth = (w ? 2 : 7) * S; ctx.beginPath(); let px = x + (k - 1) * 30 * S, py = top; ctx.moveTo(px, py); const sd = d.seed + k * 13; for (let j = 1; j <= 14; j++) { py = top + (y - top) * j / 14; px = x + (k - 1) * 30 * S * (1 - j / 14) + Math.sin(sd + j * 2.7) * 26 * S; ctx.lineTo(px, py); } ctx.stroke(); }
      ctx.shadowBlur = 0; } });
    if (t < 64) {   // 차체를 휘감는 전기
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(160,245,255,.85)'; ctx.lineWidth = 1.6 * S;
      if ((t | 0) % 3) for (let k = 0; k < 5; k++) { let a = R() * 6.28, px = x, py = y; ctx.beginPath(); ctx.moveTo(px, py); for (let j = 0; j < 5; j++) { a += (R() - .5) * 1.4; px += Math.cos(a) * 14 * S; py += Math.sin(a) * 9 * S; ctx.lineTo(px, py); } ctx.stroke(); }
    }
    if (t > 62) {   // 전자기 폭발 고리
      const u = Math.min(1, (t - 62) / 50); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(125,243,255,${1 - u})`; ctx.lineWidth = 8 * S * (1 - u); ctx.beginPath(); ctx.arc(x, y, 380 * S * u, 0, 7); ctx.stroke();
      for (let k = 0; k < 10; k++) { const a = d.seed + k * .63, r0 = 380 * S * u; ctx.strokeStyle = `rgba(220,255,255,${(1 - u) * .8})`; ctx.lineWidth = 1.4 * S; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0 * .7, y + Math.sin(a) * r0 * .7); ctx.lineTo(x + Math.cos(a + .05) * r0, y + Math.sin(a + .05) * r0); ctx.stroke(); }
    }
  }
  ctx.restore();
}
function fireFx(by, deg) {
  const p = st && st.players && st.players[by]; if (!p) return;
  const dir = deg <= 90 ? 1 : -1, a = deg * Math.PI / 180;
  (FX.muzzles = FX.muzzles || []).push({ x: p.x + (8 * dir + Math.cos(a) * (p.tank === 'sniper' || p.tank === 'rail' ? 38 : 26)) * TS, y: p.y - (19.5 + Math.sin(a) * (p.tank === 'sniper' || p.tank === 'rail' ? 38 : 26)) * TS, a, t: 0, col: pc(by) });
  FX.shake = Math.max(FX.shake, 3);
}
function fxFromDiff(prev, next) {   // 포탄 결과로 체력이 깎인 탱크: 피해 숫자, 파괴되면 큰 폭발
  if (!prev || !prev.players || !next || !next.players) return;
  next.players.forEach((q, i) => {
    const o = prev.players[i]; if (!o || !o.on) return;
    const d = o.hp - q.hp;
    if (!Number.isFinite(d)) return;   // 순서 정하기처럼 체력 정보가 없는 상태는 건너뛰어요
    if (d < 0 && q.hp > 0) {   // 흡혈: 쏜 사람의 체력이 늘었어요 → 맞은 탱크에서 핏빛 구슬이 날아와요
      FX.floats.push({ x: o.x, y: o.y - 120, t: 0, txt: '+' + Math.round(-d), big: false, heal: true });
      next.players.forEach((v, j) => { const ov = prev.players[j]; if (j !== i && ov && ov.on && ov.hp > v.hp) for (let n = 0; n < 7; n++) (FX.drain = FX.drain || []).push({ x0: ov.x, y0: ov.y - 30, i, t: -n * 4, l: 38 }); });
    }
    if (d < 0 && q.hp > 0) SFX.heal(o.x);
    if (d <= 0) return;
    if (q.hp > 0) SFX.clang(o.x, d);   // 맞은 탱크의 철판이 깡
    FX.floats.push({ x: o.x, y: o.y - 120, t: 0, txt: '-' + Math.round(d), big: q.hp <= 0 });
    if (q.hp <= 0) killTank(i, next);
  });
}
function drawFx() {
  if (FX.later.length) { FX.later.forEach(q => { q.t -= FS; }); const ready = FX.later.filter(q => q.t <= 0); FX.later = FX.later.filter(q => q.t > 0); ready.forEach(q => q.fn()); }
  for (const w of FX.wrecks) {   // 불타는 잔해: 불꽃 + 검은 연기
    const f = Math.max(0, 1 - w.t / w.l);
    ctx.save();
    ctx.fillStyle = `rgba(14,12,22,${.7 * Math.min(1, f * 2)})`; ctx.beginPath(); ctx.ellipse(w.x, w.y - 3 * TS, 18 * TS, 5 * TS, 0, 0, 7); ctx.fill();   // 그을린 자국
    for (let n = 0; n < 6; n++) {
      const u = ((w.t + n * 17) % 90) / 90;
      ctx.fillStyle = `rgba(40,42,58,${.5 * (1 - u) * Math.min(1, f * 3)})`; ctx.beginPath(); ctx.arc(w.x + Math.sin(u * 5 + n * 2) * 10 * TS, w.y - (10 + u * 60) * TS, (4 + u * 11) * TS, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let n = 0; n < 5; n++) { ctx.fillStyle = `rgba(255,${110 + Math.random() * 100 | 0},40,${(.45 + Math.random() * .4) * Math.min(1, f * 3)})`; ctx.beginPath(); ctx.arc(w.x + (Math.random() - .5) * 22 * TS, w.y - (5 + Math.random() * 14) * TS, (1.2 + Math.random() * 3) * TS, 0, 7); ctx.fill(); }
    ctx.restore(); w.t += FS;
  }
  FX.wrecks = FX.wrecks.filter(w => w.t < w.l);
  if (FX.bdie && FX.bdie.length) { for (const d of FX.bdie) { try { drawBossDie(d); } catch (e) {} d.t += FS; } FX.bdie = FX.bdie.filter(d => d.t < d.l); }   // 👑 보스 전용 최후
  for (const w of FX.rises) drawRise(w);
  FX.rises = FX.rises.filter(w => w.t < w.l);
  for (const c of FX.chunks) {   // 날아가는 파편 (땅에 닿으면 튕겨요)
    const f = Math.min(1, (c.l - c.t) / 40);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.globalAlpha = Math.max(0, f);
    ctx.fillStyle = c.c; ctx.fillRect(-c.w2 / 2, -c.h2 / 2, c.w2, c.h2);
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(-c.w2 / 2, -c.h2 / 2, c.w2, c.h2);
    ctx.restore();
    if (c.fire && c.t < c.l - 30) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,${130 + Math.random() * 90 | 0},40,.7)`; ctx.beginPath(); ctx.arc(c.x - c.vx * .6, c.y - c.vy * .6, (2 + Math.random() * 3) * TS, 0, 7); ctx.fill(); ctx.restore(); }
    c.x += c.vx * FS; c.y += c.vy * FS; c.vy += .45 * FS; c.r += c.w * FS; c.t += FS;
    const gy = st && st.terrain ? st.terrain[Math.max(0, Math.min(W - 1, Math.round(c.x)))] : null;
    if (gy != null && c.y > gy - 2 && c.vy > 0) { c.y = gy - 2; c.vy *= -.35; c.vx *= .6; c.w *= .6; }
  }
  FX.chunks = FX.chunks.filter(c => c.t < c.l);
  for (const c of FX.charges || []) {   // 레일건 충전: 포구 주위로 빛줄기가 모여들고 링이 줄어들다 번쩍
    const q = vis[c.i] || (st && st.players && st.players[c.i]); if (!q) { c.t = 1e9; continue; }
    const deg = aimVis[c.i] ?? aims[c.i] ?? 90, dir = deg <= 90 ? 1 : -1, a = deg * Math.PI / 180, u = Math.min(1, c.t / 70), s = .8 + c.lv * .35, col = TK.rail.acc;
    const tx = q.x + (8 * dir + Math.cos(a) * 36) * TS, ty = q.y - (19.5 + Math.sin(a) * 36) * TS;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let n = 0; n < 12; n++) {
      const aa = n / 12 * 6.283 + c.t * .06, r0 = (1 - u) * (110 + (n % 3) * 35) * s + 6, r1 = r0 + 16 * s;
      ctx.strokeStyle = `rgba(190,215,255,${.25 + .6 * u})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx + Math.cos(aa) * r1, ty + Math.sin(aa) * r1); ctx.lineTo(tx + Math.cos(aa) * r0, ty + Math.sin(aa) * r0); ctx.stroke();
    }
    ctx.strokeStyle = rgba(col, .35 + .5 * u); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx, ty, (1 - u) * 90 * s + 10, 0, 7); ctx.stroke();
    const gr = 22 + 34 * u * s, g = ctx.createRadialGradient(tx, ty, 0, tx, ty, gr); g.addColorStop(0, `rgba(255,255,255,${.5 + .5 * u})`); g.addColorStop(.35, rgba(col, .6 * u + .2)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, gr, 0, 7); ctx.fill();
    ctx.restore();
    if (c.t < 66 && c.t + FS >= 66) { FX.flash = Math.max(FX.flash, .06 * c.lv); FX.shake = Math.max(FX.shake, 3 + c.lv * 2); }
    c.t += FS;
  }
  if (FX.charges) FX.charges = FX.charges.filter(c => c.t < 80);
  for (const m of FX.muzzles || []) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const f = 1 - m.t / 9, r = (8 + 14 * f) * Z;
    const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r); g.addColorStop(0, `rgba(255,255,255,${f})`); g.addColorStop(.4, rgba(m.col, .7 * f)); g.addColorStop(1, rgba(m.col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${.8 * f})`; ctx.lineWidth = 2 * Z; ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) { const aa = m.a + k * .35; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + Math.cos(aa) * 18 * Z * f, m.y - Math.sin(aa) * 18 * Z * f); ctx.stroke(); }
    ctx.restore(); m.t += FS;
  }
  if (FX.muzzles) FX.muzzles = FX.muzzles.filter(m => m.t <= 9);
  for (const b of FX.booms) {
    const t = b.t, n = b.n;
    ctx.save();
    b.smoke.forEach(s => {   // 연기
      const u = Math.max(0, t - s.d) / 40; if (u <= 0 || u >= 1) return;
      ctx.fillStyle = `rgba(26,28,44,${.45 * (1 - u)})`; ctx.beginPath(); ctx.arc(b.x + s.dx * u, b.y - 8 - s.v * (t - s.d) * 1.2, s.s * n * (.5 + u * 1.1), 0, 7); ctx.fill();
    });
    const u = Math.min(1, t / 22), r = (16 + 46 * (1 - (1 - u) * (1 - u))) * n, a = Math.max(0, 1 - u * u);   // 불덩이
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    if (b.red) { g.addColorStop(0, `rgba(255,220,210,${a})`); g.addColorStop(.25, `rgba(255,70,50,${.95 * a})`); g.addColorStop(.6, `rgba(220,20,20,${.75 * a})`); g.addColorStop(1, 'rgba(120,0,10,0)'); }
    else { g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.25, `rgba(255,236,120,${.95 * a})`); g.addColorStop(.55, `rgba(255,120,30,${.8 * a})`); g.addColorStop(.85, `rgba(220,40,70,${.45 * a})`); g.addColorStop(1, 'rgba(200,30,60,0)'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
    [[0, 1], [3, .6]].forEach(([d, k]) => {   // 충격파 링
      const v = (t - d) / 20; if (v <= 0 || v >= 1) return;
      ctx.strokeStyle = `rgba(255,255,255,${.8 * (1 - v) * k})`; ctx.lineWidth = (1 + 4 * (1 - v)) * Z;
      ctx.beginPath(); ctx.arc(b.x, b.y, (10 + 62 * Math.sqrt(v)) * n, 0, 7); ctx.stroke();
    });
    ctx.lineCap = 'round';
    b.sparks.forEach(s => {   // 불꽃
      if (t > s.l) return; const f = 1 - t / s.l, pos = k => [b.x + Math.cos(s.a) * s.v * (k - .02 * k * k), b.y + Math.sin(s.a) * s.v * (k - .02 * k * k) + .09 * k * k];
      const p1 = pos(t), p0 = pos(Math.max(0, t - 2));
      ctx.strokeStyle = b.red ? `rgba(255,${50 + (s.v * 17 | 0) % 50},40,${f})` : `rgba(255,${190 + (s.v * 17 | 0) % 60},100,${f})`; ctx.lineWidth = (.8 + 2 * f) * Z; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    });
    ctx.restore();
    if (t < 44) b.debris.forEach(d => {   // 흙 파편
      const f = 1 - t / 44;
      ctx.save(); ctx.translate(b.x + Math.cos(d.a) * d.v * t * .8, b.y + Math.sin(d.a) * d.v * t * .8 + .1 * t * t);
      ctx.rotate(d.r + d.w * t); ctx.scale(Z, Z); ctx.globalAlpha = Math.min(1, f * 1.6); ctx.fillStyle = hsl(TC ? TC.h : 150, 90, 42 + d.c * 26); ctx.fillRect(-d.s / 2, -d.s / 2, d.s, d.s * .7); ctx.restore();
    });
    b.t += FS;
  }
  FX.booms = FX.booms.filter(b => b.t < 46);
  if (FX.tunnels) { FX.tunnels.forEach(u => { drawTunnel(u.path, u.path.length - 1, Math.max(0, 1 - u.t / 90)); u.t += FS; }); FX.tunnels = FX.tunnels.filter(u => u.t < 90); }   // 드릴 굴은 천천히 메워져요
  if (FX.bits) {
    ctx.save();
    FX.bits.forEach(b => {
      const f = 1 - b.t / b.l;
      if (b.spark) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,${200 + (b.c * 55 | 0)},${120 + (b.c * 100 | 0)},${f})`; ctx.lineWidth = (.6 + 1.4 * f) * Z; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 1.8, b.y - b.vy * 1.8); ctx.stroke(); }
      else { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, f * 1.8); ctx.fillStyle = hsl(TC ? TC.h : 150, 70, 26 + b.c * 26); ctx.fillRect(b.x - b.s * Z / 2, b.y - b.s * Z / 2, b.s * Z, b.s * Z * .8); ctx.globalAlpha = 1; }
      b.x += b.vx * FS; b.y += b.vy * FS; b.vy += (b.spark ? .25 : .3) * FS; b.vx *= Math.pow(.97, FS); b.t += FS;
    });
    ctx.restore();
    FX.bits = FX.bits.filter(b => b.t < b.l);
  }
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  // 떠오르는 글자: 숫자(피해·회복)는 '팡' 하고 튀어 오르고, 문구(스왑 · 증강 · 요격 · 불발 등)는 네온 테두리 알약 배지로 톡 튀어나와 잠깐 머물다 사라져요
  const NUM = /^[^\p{L}]*[+-]\d+[^\p{L}]*$/u, msgCol = f => f.aug || f.c || (f.heal || /^\+/.test(f.txt) ? '#7dffb5' : /불발|실패|불가/.test(f.txt) ? '#ff7a6a' : /🔁/.test(f.txt) ? '#ff5fd2' : /🛡️/.test(f.txt) ? '#4dffe0' : /⚡/.test(f.txt) ? '#ffe14d' : /🌀/.test(f.txt) ? '#c08aff' : /🌪️/.test(f.txt) ? '#9fd8ff' : /🌵/.test(f.txt) ? '#8fe35a' : '#9fffd8');
  const msgs = [];
  FX.floats.forEach(f => {
    if (f.num === undefined) f.num = NUM.test(f.txt);
    if (f.num) {   // 피해 숫자: 크게 튀었다가 제자리로 · 위로 통통
      const u = f.t / 70, al = Math.min(1, (1 - u) * 2.2), pop = f.t < 8 ? 1 + .55 * (1 - f.t / 8) : 1, sz = (f.big ? 26 : 19) * TGS * pop;
      ctx.font = `900 ${sz}px 'Chakra Petch','Noto Sans KR',sans-serif`; ctx.lineWidth = 5 * TGS; ctx.strokeStyle = `rgba(14,0,8,${.85 * al})`;
      const y = f.y - 30 * TGS * (1 - (1 - u) * (1 - u)); ctx.strokeText(f.txt, f.x, y);
      const heal = f.heal || /^\+/.test(f.txt); ctx.fillStyle = heal ? `rgba(130,255,170,${al})` : f.big ? `rgba(255,80,80,${al})` : `rgba(255,236,150,${al})`;
      if (f.t < 10) { ctx.shadowColor = heal ? '#7dffb5' : '#ff5a4a'; ctx.shadowBlur = 12 * TGS; }
      ctx.fillText(f.txt, f.x, y); ctx.shadowBlur = 0; f.t += FS; return;
    }
    msgs.push(f);
  });
  msgs.forEach(f => {   // 문구 배지
    const L = 112;
    if (f.slot === undefined) { f.slot = msgs.filter(o => o !== f && o.slot !== undefined && Math.abs(o.x - f.x) < 160 && Math.abs(o.y - f.y) < 70 && o.t < L - 20).length; }   // 같은 자리에 겹치면 위로 한 칸씩
    const u = f.t / L, al = f.t < 6 ? f.t / 6 : u > .78 ? Math.max(0, (1 - u) / .22) : 1;
    const sc = f.t < 7 ? .55 + .6 * (f.t / 7) : f.t < 13 ? 1.15 - .15 * ((f.t - 7) / 6) : 1;   // 톡! 하고 커졌다가 제자리
    const col = msgCol(f), y = f.y - f.slot * 34 * TGS - 18 * TGS * Math.min(1, u * 1.6);
    ctx.save(); ctx.translate(f.x, y); ctx.scale(sc, sc); ctx.globalAlpha = al;
    ctx.font = `800 ${15 * TGS}px 'Noto Sans KR',sans-serif`;
    const w = ctx.measureText(f.txt).width + 24 * TGS, h = 28 * TGS, rx = h / 2;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, rx) : ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(8,11,32,.86)'; ctx.shadowColor = col; ctx.shadowBlur = 14 * TGS; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 1.6 * TGS; ctx.strokeStyle = col; ctx.stroke();
    if (f.t < 34) {   // 처음에 한 번 빛이 스윽 지나가요
      ctx.save(); ctx.clip(); const sx = -w / 2 - 30 * TGS + (w + 60 * TGS) * (f.t / 34), g = ctx.createLinearGradient(sx - 18 * TGS, 0, sx + 18 * TGS, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
    }
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(f.txt, 0, 1 * TGS); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = col; ctx.globalAlpha = al * .9; ctx.fillRect(-w / 2 + rx, h / 2 - 2.2 * TGS, w - rx * 2, 1.2 * TGS);   // 아래 색 줄
    ctx.restore(); f.t += FS;
  });
  FX.floats = FX.floats.filter(f => f.t < (f.num ? 70 : 112));
}

// ----- 시작 연출 / 안내 문구 / 순서 결과 카드 -----
const TIPS = ['💡 바람 방향을 보고 포탄이 휘는 것을 계산해 보세요', '💡 지형을 부수면 적의 발밑이 무너져요', '💡 화면 밖 적은 가장자리 화살표와 거리(m)로 알 수 있어요', '💡 탱크마다 포탄 성능이 달라요. 상대의 탱크를 확인하세요'];
let introT = [], rankT = 0, orderMarks = [], rankUntil = 0, ringT0 = 0;   // ringT0: 링이 하나씩 나타나기 시작하는 시각
// 🗺️ 어드벤처 스테이지 시작 화면 (철문 로딩 대신): 챕터·스테이지 · 다섯 칸 진행 · 이번 적 미리보기 · 내 상태 → 출격!
const BOSS_PATS = { '유적의 뱀신': ['뱀의 추적', '독니 가시', '유적 관통', '석상 붕괴'], '늪지 마녀': ['독물 투척', '독안개', '생명 흡수', '튀는 두꺼비'], '네온 군단장': ['네온 레이저', '미사일 포화', '드론 튕김', '조준 사격'], '심해의 크라켄': ['먹물 해일', '촉수 휘두르기', '소용돌이', '심해 압력'], '숲의 수호자': ['가시 덩굴', '벌떼 추적', '이슬 폭우'], '모래 폭군': ['모래 포격', '독침 분열', '사막 폭발'], '빙하 거인': ['눈보라', '빙하 낙하', '얼음 창'], '별의 사신': ['월식', '별똥 광선', '영혼 수확', '유성 추적'], '강철 거신': ['대지 강타', '집중 포화', '고폭 일격'], '화염 군주': ['화염 비', '용암 박격', '불꽃 산탄'], '심연의 포대': ['심연 붕괴', '심연 광선', '그림자 장막', '추적 탄두'], '폭풍 전함': ['뇌전 폭풍', '분열 기뢰', '정밀 저격', '튕기는 포탄'] };
// ----- 🗺️ 어드벤처 로딩 화면: 테마 풍경(실제 배경 그림) · 테마 날씨 입자 · 테마 문구가 바뀌는 로딩 바 -----
const AG_TXT = {
  meadow: ['바람이 풀잎을 쓸어요', ['언덕 위로 바람이 부는 중…', '반딧불이를 깨우는 중…', '풀숲에 탱크를 숨기는 중…']],
  desert: ['뜨거운 모래바람 속으로', ['모래 언덕을 쌓는 중…', '신기루를 걷어내는 중…', '포신의 모래를 터는 중…']],
  jungle: ['덩굴에 감긴 고대 유적', ['덩굴을 헤치는 중…', '유적의 돌문을 여는 중…', '밀림의 숨소리를 듣는 중…']],
  snow: ['숨결마저 얼어붙는 설원', ['눈보라를 뚫는 중…', '얼어붙은 궤도를 녹이는 중…', '설원에 발자국을 남기는 중…']],
  volcano: ['발밑에서 용암이 끓어요', ['용암 흐름을 살피는 중…', '불씨를 피하는 중…', '뜨거운 지면을 식히는 중…']],
  swamp: ['독안개가 짙게 깔린 늪', ['독안개를 헤치는 중…', '늪의 깊이를 재는 중…', '거품 소리를 피하는 중…']],
  coast: ['파도가 부서지는 해안', ['물보라를 헤치는 중…', '해안선을 따라 달리는 중…', '조수를 기다리는 중…']],
  canyon: ['붉은 절벽 사이의 협곡', ['절벽 끝을 확인하는 중…', '흙먼지를 가르는 중…', '메아리를 듣는 중…']],
  neon: ['비 내리는 네온의 거리', ['네온사인을 켜는 중…', '빗속 신호를 해독하는 중…', '도시 회로에 접속하는 중…']],
  crystal: ['빛이 갇힌 수정 동굴', ['수정 빛을 모으는 중…', '동굴 깊이 내려가는 중…', '반사광을 계산하는 중…']],
  deep: ['빛이 닿지 않는 바닷속', ['수압을 맞추는 중…', '물고기 떼를 지나는 중…', '심해로 잠수하는 중…']],
  night: ['별이 쏟아지는 고원', ['별자리를 읽는 중…', '유성우를 기다리는 중…', '달빛 아래 정렬하는 중…']],
  steel: ['강철의 요새가 문을 열어요', ['요새 방어선을 뚫는 중…', '톱니바퀴가 맞물리는 중…', '강철 문을 여는 중…']],
  lava: ['불타는 왕좌의 방', ['용암 강을 건너는 중…', '왕좌로 다가가는 중…', '불길을 견디는 중…']],
  abyss: ['모든 빛을 삼키는 틈', ['심연을 들여다보는 중…', '중력을 버티는 중…', '공허에 발을 딛는 중…']],
  storm: ['번개가 내리치는 바다', ['폭풍우를 뚫는 중…', '번개를 피하는 중…', '파도 위에 서는 중…']],
};
const agBgCache = {};
function agBgUrl(key) {   // 테마 배경 그림(게임과 같은 THEME_BG)을 작은 캔버스에 한 번 그려 두고 다시 써요
  if (agBgCache[key]) return agBgCache[key];
  const T0 = FMAP.ADV_TH[key]; if (!T0 || !THEME_BG[key]) return '';
  try {
    const cv2 = document.createElement('canvas'); cv2.width = 1200; cv2.height = 360; const c = cv2.getContext('2d'); c.setTransform(.6, 0, 0, .6, 0, 0);
    const th = { ...MAPS[0], neon: T0.neon, sky: T0.sky, adv: key };
    THEME_BG[key](c, 2000, 600, seeded(4242 + key.length * 97), tcol(th)); themeVignette(c, 2000, 600);
    return (agBgCache[key] = cv2.toDataURL('image/jpeg', .82));
  } catch (e) { console.error('agBg', e); return ''; }
}
function agFx(fx) {   // 테마 날씨 입자 (CSS 애니메이션)
  const R = Math.random, n = { mist: 7, star: 30, sparkle: 26, rain: 34, sand: 26 }[fx] || 24;
  return Array.from({ length: n }, () => `<i style="--x:${(R() * 100).toFixed(1)}%;--y:${(R() * 100).toFixed(1)}%;--d:${(1.2 + R() * 2.2).toFixed(2)}s;--dl:${(-R() * 3).toFixed(2)}s;--s:${(.5 + R()).toFixed(2)}"></i>`).join('') + (fx === 'star' ? '<b class="shoot"></b>' : '');
}
function startAdvIntro() {
  const a = st.adv, boss = a.kind === 'boss', look = boss ? BOSS_LOOK[a.boss] || ['heavy', '#ffd36b'] : null, tht = FMAP.ADV_TH[a.th] || null, col = boss ? look[1] : tht ? tht.neon : '#7df3ff';
  let v = $('advgo'); if (!v) { v = document.createElement('div'); v.id = 'advgo'; document.body.appendChild(v); }
  introT.forEach(clearTimeout); introT = []; $('intro').hidden = true;
  const foes = st.players.map((q, i) => (q.on && i !== me ? q : null)).filter(Boolean), mine = st.players[me] || {};
  const nodes = [1, 2, 3, 4, 5].map(n => { const k = n === 5 ? 'boss' : n === a.rws ? 'reward' : 'mob'; return `<b class="${k}${n < a.s ? ' done' : n === a.s ? ' now' : ''}" style="--k:${n - 1}"></b>`; }).join('');
  const fu = mine.fuse && mine.fuse.length ? harmInfo([mine.tank, ...mine.fuse]).name : null;
  const foeHtml = boss ? `<div class="ag-boss">${tankSvg(150, 0, col, look[0])}<div><div class="ag-bn">${esc(a.boss)}</div><div class="ag-bp">${(BOSS_PATS[a.boss] || []).map(x => `<span>${esc(x)}</span>`).join('')}</div>${BOSS_AB[a.boss] ? `<div class="ag-ab"><b>✨ ${esc(BOSS_AB[a.boss][0])}</b><span>${esc(BOSS_AB[a.boss][1])}</span></div>` : ''}${BOSS_SIGD[a.boss] ? `<div class="ag-ab sg"><b>💥 ${esc(BOSS_SIGD[a.boss][0])}</b><span>${esc(BOSS_SIGD[a.boss][1])}</span></div>` : ''}<div class="ag-sh">🛡️ 보호막 · 한 발에 체력의 18%가 넘는 피해는 크게 줄어요</div></div></div>`
    : `<div class="ag-foes">${foes.map(q => `<div class="ag-f">${tankSvg(86, 0, '#ff6a7a', q.tank || 'basic')}<small>${esc(TN[q.tank] || q.tank || '')}</small></div>`).join('')}</div><div class="ag-fc">적 ${foes.length}대 · 모두 쓰러뜨리면 클리어</div>`;
  v.className = boss ? 'boss' : ''; v.style.setProperty('--gc', col);
  const tk = a.th || 'meadow', TXT = AG_TXT[tk] || AG_TXT.meadow, bgu = agBgUrl(tk), fx = (tht && tht.fx) || 'firefly';
  v.innerHTML = `<div class="ag-scene" style="${bgu ? `background-image:url(${bgu})` : ''}"></div><div class="ag-fx fx-${fx}">${agFx(fx)}</div><div class="ag-bg"></div><div class="ag-grid"></div><div class="ag-load"><span class="lt">${TXT[1][0]}</span><div class="lb"><i></i></div></div><div class="ag-in">
    <div class="ag-ch">CHAPTER ${a.c}${a.loop ? ` <em>· ${a.loop + 1}회차</em>` : ''}</div>
    <div class="ag-t">${boss ? '<i>👑</i> BOSS' : 'STAGE'} <b>${a.c}-${a.s}</b></div>
    ${tht ? `<div class="ag-th"><i></i><span>${tht.icon} ${esc(tht.name)}</span><i></i></div><div class="ag-tag">${esc(TXT[0])}</div>` : ''}
    <div class="ag-prog"><div class="pl"><i style="--p:${((a.s - 1) / 4 * 100).toFixed(1)}%"></i></div>${nodes}</div>
    ${foeHtml}
    <div class="ag-me">❤️ ${Math.round(mine.hp || 0)} <span>·</span> 🎒 증강 ${(mine.aug || []).length}${fu ? ` <span>·</span> 🧬 ${esc(fu)}` : ''}</div>
    <div class="ag-go">${boss ? '보스 출현' : '출격'}</div></div>`;
  v.hidden = true; void v.offsetWidth; v.hidden = false; drawTanks(v);
  advIntroKey = a.n + ':' + (st.gid || '');   // 스테이지 시작 배너는 이 화면이 대신해요
  SFX.card && SFX.card(3);
  [650, 1300].forEach((ms, k) => introT.push(setTimeout(() => { const lt = v.querySelector('.ag-load .lt'); if (lt) { lt.classList.remove('sw'); void lt.offsetWidth; lt.textContent = TXT[1][k + 1]; lt.classList.add('sw'); } }, ms)));
  introT.push(setTimeout(() => { v.classList.add('go'); SFX.win && boss && SFX.stamp && SFX.stamp(); }, 1900));
  introT.push(setTimeout(() => { v.classList.add('out'); }, 2500));
  introT.push(setTimeout(() => { v.hidden = true; v.className = ''; cv.classList.remove('zoomin'); }, 2950));
}
function startIntro() {
  if (st && st.adv && st.adv.kind !== 'reward') { startAdvIntro(); return; }
  const el = $('intro'); introT.forEach(clearTimeout); introT = [];
  el.hidden = false; el.className = ''; void el.offsetWidth; el.className = 'load';   // 로딩 바 애니메이션을 처음부터 다시
  $('itip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  [['지형을 만드는 중…', 0], ['탱크를 배치하는 중…', 650], ['포탄을 장전하는 중…', 1300]].forEach(([t, d]) => introT.push(setTimeout(() => { $('isub').textContent = t; }, d)));
  introT.push(setTimeout(() => { $('isub').textContent = '전투 개시!'; el.className = 'open'; }, 2000));
  introT.push(setTimeout(() => { el.hidden = true; cv.classList.remove('zoomin'); const [t, sb] = introBanner(); showBanner(t, sb); }, 2950));
}
function introBanner() {   // 시작 연출 뒤에 뜨는 배너: 토너먼트는 대진 정하기 / 경기 이름
  const tm = st && st.tm;
  if (tm && tm.seed) return ['🏆 대진 정하기', '목표물에 가까운 순서대로 시드가 정해져요 · 시드 순서로 1:1 대진 · 모두 동시에 발사!'];
  if (tm) {
    const [a, b] = tm.p.map(i => st.players[i] ? st.players[i].name : '?'), mine = tm.p.includes(me);
    return [`🏆 ${tm.label}`, `${a} vs ${b} · ${mine ? (tm.final ? '이기면 우승!' : tm.third ? '이기면 3위!' : tm.sf ? '이기면 결승 진출!' : '이기면 다음 라운드 진출!') : '👀 관전 중'} · 시드가 높은 ${a}부터 쏴요`];
  }
  if (st && st.type === 'state' && st.phase !== 'order' && st.mode !== 'bull') {   // 순서 정하기를 건너뛴 판(웨이브 2부터 · 다시 접속 등): 순서 정하기 문구 대신 누구 차례부터인지 알려줘요
    const tp = st.players && st.players[st.turn], who = st.turn === me ? '내 차례부터' : tp ? `${tp.name}의 차례부터` : '';
    const T = st.bo ? `🏅 SET ${st.bo.set}` : { bomb: '💣 폭탄 돌리기', mirror: '🪞 미러전', disaster: '🌋 자연재해', ap: '⚡ 행동력', cosmic: '🌌 코스믹', zero: '💀 제로 포인트', team: '⚔️ 팀전', escalation: '🎲 에스컬레이션', laser: '🔦 레이저', sniper: '🔭 스나이퍼', chaos: '🃏 카오스' }[st.mode] || '⚔️ 전투 개시';
    return [T, `${st.bo ? boLine(st) + ' · ' : ''}${who ? who + ' 시작해요' : '전투 개시!'}`];
  }
  if (st && st.mode === 'bull') { const b = st.bullR || { round: 1, rounds: 3, miss: 2500 }; return [`🏹 불스아이 · ${b.round}/${b.rounds} 라운드`, `모두 같은 맵 · 거리 · 바람 · 라운드마다 한 발 · 목표물에서 떨어진 거리를 ${b.rounds}라운드 동안 더해 가장 짧은 사람이 우승! · 못 맞히면 +${Math.round(b.miss / MPP)}m`]; }
  if (st && st.mode === 'bomb') { const h = st.bomb && st.players[st.bomb.h]; return ['💣 폭탄 돌리기', `포탄은 피해가 없어요 · 폭탄을 든 사람이 맞히면 폭탄이 넘어가요 · 심지 ${st.bomb ? st.bomb.max : 3}칸 · 넘겨도 심지는 이어져요 · 다 타면 폭발! · 처음 폭탄: ${h ? (st.bomb.h === me ? '나' : h.name) : '?'}`]; }
  if (st && st.mode === 'mirror') { const mt = (st.players.find(p => p.on) || {}).tank; return ['🪞 미러전', `둘 다 ${TN[mt] || '같은'} 탱크 · 순서 정하기 → 증강 드래프트(후공이 먼저 골라요) · 실력으로 승부!`]; }
  if (st && st.bo) return [`🏅 SET ${st.bo.set}`, `${boLine(st)} · 먼저 ${st.bo.need}세트 이기면 최종 승리${st.mode === 'banpick' ? ' · 밴픽' : ''} · 순서 정하기부터!`];
  if (st && st.mode === 'glitch') return ['⚠️ 시스템:오류', '매 차례 무작위 탄 5개 중 2개를 골라 융합해서 쏴요 · 먼저 순서를 정해요'];
  if (st && st.mode === 'cosmic') return ['🌌 코스믹', '중력이 낮은 우주 · 2차례마다 블랙홀 · 운석 · 위성 · 혜성 · 먼저 순서를 정해요'];
  if (st && st.mode === 'ap') return ['⚡ 행동력', '매 차례 행동력 +3 · 이동 1 · 사격 2 · 수리 2(차례당 1번) · 아껴 두면 다음 차례에 몰아 쏘기 · 먼저 순서를 정해요'];
  if (st && st.mode === 'disaster') return ['🌋 자연재해', '3차례마다 토네이도 · 지진 · 화산 · 유성우 · 해일이 덮쳐요 · 먼저 순서를 정해요'];
  if (st && st.mode === 'zero') return ['💀 제로 포인트', '모두 체력 1 · 한 방만 맞아도 파괴! · 먼저 순서를 정해요'];
  return ['🎯 순서 정하기', '목표물에 가장 가깝게 쏜 순서대로 차례가 정해져요 · 모두 동시에 발사!'];
}
// ----- BO5: 세트 사이 탱크 고르기 -----
let boP = null, boT = 0;
function openBoPick(m) {
  boP = { ...m, end: performance.now() + m.left, mine: null };
  if ($('game').hidden) show('game');   // 밴픽 첫 세트: 대기실에서 바로 금지 화면이 떠요
  hideVictory(); hideDefeat(); $('banner').classList.remove('on');
  const ban = m.stage === 'ban';
  $('bop').classList.toggle('ban', ban);
  $('bpt').textContent = ban ? `🚫 SET ${m.set} · 상대가 못 쓰게 막을 탱크` : `🏅 SET ${m.set} · 내가 쓸 탱크 선택`;
  $('bpstep').hidden = !(st && st.mode === 'banpick');   // 밴픽: 지금이 금지 단계인지 선택 단계인지
  const col = pc(me >= 0 ? me : 0), list = ban ? m.banOpts || [] : m.kinds;
  $('bpg').innerHTML = TANKS.filter(([k]) => list.includes(k)).map(([k, n]) => `<button data-k="${k}" style="--c:${TANKC[k] || '#fff'}">${m.cur === k ? '<i>이번 세트</i>' : ''}${tankSvg(60, 41, TANKC[k] || col, k)}<span>${esc(n)}</span></button>`).join('');
  drawTanks($('bpg')); bindHover();
  $('bpg').querySelectorAll('button').forEach(b => { b.onclick = () => {
    if (b.classList.contains('used') || b.classList.contains('bn')) return;
    if (boP.stage === 'ban') { if (boP.mine) return; boP.mine = b.dataset.k; sendMsg({ type: 'boban', kind: b.dataset.k }); }   // 금지는 한 번 정하면 바꿀 수 없어요
    else { boP.mine = b.dataset.k; sendMsg({ type: 'botank', kind: b.dataset.k }); }
    paintBoPick(); }; });
  $('bop').hidden = false; paintBoPick();
  clearInterval(boT); boT = setInterval(() => {
    if (!boP) return clearInterval(boT);
    const left = Math.max(0, Math.ceil((boP.end - performance.now()) / 1000)); $('bpn').textContent = left; $('bpn').parentNode.classList.toggle('low', left <= 5);
    boP.tot = boP.tot || Math.max(1, (boP.end - performance.now()) / 1000); $('bpring').style.strokeDashoffset = (106.8 * (1 - Math.max(0, (boP.end - performance.now()) / 1000) / boP.tot)).toFixed(1);
  }, 200);
}
function paintBoPick() {
  if (!boP) return;
  const ban = boP.stage === 'ban', bn = boP.ban && boP.ban.me;   // bn: 상대가 나에게 건 금지 탱크
  $('bpg').querySelectorAll('button').forEach(b => {
    b.classList.toggle('used', !ban && boP.used.includes(b.dataset.k) && boP.used.length < boP.kinds.length);
    b.classList.toggle('bn', !ban && !!bn && b.dataset.k === bn); b.classList.toggle('sel', b.dataset.k === boP.mine);
  });
  const nm = k => TN[k] || k;
  if (ban) {
    $('bpp').textContent = '상대가 쓸 탱크 하나를 막아요 · 둘이 동시에 정하고 시간이 끝나면 공개돼요 · 정하면 바꿀 수 없어요 · 못 정하면 금지 없음';
    $('bpme').textContent = boP.mine ? `🚫 ${nm(boP.mine)} 금지! · 상대를 기다리는 중` : '상대가 다음 세트에 쓰지 못하게 막을 탱크를 골라요';
  } else {
    const opp = boP.ban && boP.ban.opp, o = k => (k && k !== 'none' ? nm(k) : '없음');
    $('bpp').textContent = boP.ban ? `🚫 공개! 상대가 막은 탱크: ${o(bn)} · 내가 막은 탱크: ${o(opp)} · 쓴 탱크 🔒는 못 써요` : '앞 세트에서 쓴 탱크는 🔒 다시 못 써요 · 시간 안에 안 고르면 남은 탱크 중 랜덤';
    $('bpme').textContent = boP.mine ? `✅ ${nm(boP.mine)} 선택 · 시작 전까지 바꿀 수 있어요` : `쓴 탱크 ${boP.used.length}개 잠김 · ${bn && bn !== 'none' ? nm(bn) + ' 금지 · ' : ''}다음 세트에 쓸 탱크를 골라요`;
  }
  const got = i => boP.picked.includes(i) || (i === me && boP.mine);
  $('bpst').innerHTML = boP.who.map(i => `<span class="bpc${got(i) ? ' ok' : ''}" style="--c:${pc(i)}">${got(i) ? '✔' : '…'} ${esc(i === me ? '나' : (st && st.players && st.players[i] ? st.players[i].name : 'P' + (i + 1)))}</span>`).join('');
  paintSide();
}
// ----- 드래프트 모드: 탱크 편성 (2~3개 · 맨 앞이 시작 탱크) / 파괴된 뒤 다음 탱크 고르기 -----
function bopTimer() {
  clearInterval(boT); boT = setInterval(() => {
    if (!boP) return clearInterval(boT);
    const left = Math.max(0, Math.ceil((boP.end - performance.now()) / 1000)); $('bpn').textContent = left; $('bpn').parentNode.classList.toggle('low', left <= 5);
    boP.tot = boP.tot || Math.max(1, (boP.end - performance.now()) / 1000); $('bpring').style.strokeDashoffset = (106.8 * (1 - Math.max(0, (boP.end - performance.now()) / 1000) / boP.tot)).toFixed(1);
  }, 200);
}
function openSquad(m) {
  boP = { stage: 'squad', kinds: m.kinds, min: m.min, max: m.max, who: m.who, picked: [], sel: [], sent: false, end: performance.now() + m.left };
  if ($('game').hidden) show('game');
  hideVictory(); hideDefeat(); $('banner').classList.remove('on');
  $('bop').classList.remove('ban'); $('bop').classList.add('sq');
  $('bpt').textContent = `🎴 탱크 편성 (${m.min}~${m.max}개)`;
  $('bpp').textContent = '싸울 탱크를 고르세요 · 누른 순서대로 1번이 시작 탱크예요 · 탱크가 파괴되면 남은 탱크로 이어 싸워요 · 공통 증강만 이어져요';
  const col = pc(me >= 0 ? me : 0);
  $('bpg').innerHTML = TANKS.filter(([k]) => m.kinds.includes(k)).map(([k, n]) => `<button data-k="${k}" style="--c:${TANKC[k] || '#fff'}">${tankSvg(60, 41, TANKC[k] || col, k)}<span>${esc(n)}</span></button>`).join('');
  drawTanks($('bpg')); bindHover();
  $('bpg').querySelectorAll('button').forEach(b => { tapBind(b, () => {
    if (!boP || boP.stage !== 'squad') return;
    const k = b.dataset.k, at = boP.sel.indexOf(k);
    if (at >= 0) boP.sel.splice(at, 1); else if (boP.sel.length < boP.max) boP.sel.push(k); else boP.sel.splice(boP.max - 1, 1, k);   // 가득 찼으면 마지막 칸을 바꿔요
    boP.sent = false; paintSq(); }); });
  $('bpok').hidden = false; $('bpok').onclick = () => { if (!boP || boP.sel.length < boP.min) return; sendMsg({ type: 'sqset', kinds: boP.sel }); boP.sent = true; paintSq(); };
  $('bop').hidden = false; paintSq(); bopTimer();
}
function openSwap(m) {
  boP = { stage: 'swap', kinds: m.options, who: m.who, picked: [], mine: null, end: performance.now() + m.left };
  hideVictory(); hideDefeat(); $('banner').classList.remove('on');
  $('bop').classList.remove('ban'); $('bop').classList.add('sq'); $('bpok').hidden = true;
  $('bpt').textContent = '💥 탱크 파괴! 다음 탱크 선택';
  const keep = (m.keep || []).map(id => FAUG.byId[id] ? FAUG.byId[id].icon : '').join(' ');
  $('bpp').textContent = `남은 탱크 중 하나로 체력을 가득 채우고 이어 싸워요 · 공통 증강만 이어져요${keep ? ' (이어지는 증강: ' + keep + ')' : ' (이어질 공통 증강이 없어요)'} · 시간이 지나면 랜덤`;
  const col = pc(me >= 0 ? me : 0);
  $('bpg').style.gridTemplateColumns = `repeat(${Math.min(3, m.options.length)},minmax(0,200px))`; $('bpg').style.justifyContent = 'center';
  $('bpg').innerHTML = TANKS.filter(([k]) => m.options.includes(k)).map(([k, n]) => `<button data-k="${k}" style="--c:${TANKC[k] || '#fff'}">${tankSvg(110, 76, TANKC[k] || col, k)}<span>${esc(n)}</span></button>`).join('');
  drawTanks($('bpg')); bindHover();
  $('bpg').querySelectorAll('button').forEach(b => { tapBind(b, () => { if (!boP || boP.stage !== 'swap' || boP.mine) return; boP.mine = b.dataset.k; sendMsg({ type: 'sqswap', kind: b.dataset.k }); paintSq(); }); });
  $('bop').hidden = false; paintSq(); bopTimer();
}
function paintSq() {
  if (!boP) return;
  const nm = k => TN[k] || k;
  if (boP.stage === 'squad') {
    $('bpg').querySelectorAll('button').forEach(b => { const n = boP.sel.indexOf(b.dataset.k); b.classList.toggle('sel', n >= 0); if (n >= 0) b.dataset.n = n + 1; else delete b.dataset.n; });
    $('bpok').disabled = boP.sel.length < boP.min;
    $('bpme').textContent = boP.sent ? `✅ 편성 확정 (${boP.sel.map(nm).join(' → ')}) · 다른 플레이어를 기다려요 · 바꾸려면 다시 고르고 확정` : boP.sel.length ? `${boP.sel.map(nm).join(' → ')} · ${boP.sel.length}/${boP.max}${boP.sel.length < boP.min ? ` (최소 ${boP.min}개)` : ' · 확정을 눌러요'}` : `탱크를 ${boP.min}~${boP.max}개 골라요`;
  } else {
    $('bpg').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.k === boP.mine));
    $('bpme').textContent = boP.mine ? `✅ ${nm(boP.mine)} 선택 · 잠시 후 이어 싸워요` : '이어 싸울 탱크를 골라요';
  }
  const got = i => boP.picked.includes(i) || (boP.stage === 'swap' && i === me && boP.mine);
  $('bpst').innerHTML = boP.who.map(i => `<span class="bpc${got(i) ? ' ok' : ''}" style="--c:${pc(i)}">${got(i) ? '✔' : '…'} ${esc(i === me ? '나' : (st && st.players && st.players[i] ? st.players[i].name : 'P' + (i + 1)))}</span>`).join('');
  paintSide();
}
function paintSide() {   // 오른쪽 패널: 고른(또는 마우스를 올린) 탱크 미리보기 + 드래프트 편성 칸
  if (!boP) return;
  const desc = k => (TANKS.find(t => t[0] === k) || [])[2] || '', pv = (k, tag) => k ? `<div class="pv" style="--c:${TANKC[k] || '#fff'}">${tag ? `<span class="tg${/금지/.test(tag) ? ' ban' : /선택/.test(tag) ? ' pick' : ''}">${tag}</span>` : ''}${tankSvg(150, 96, TANKC[k] || "#fff", k)}<b>${esc(TN[k] || k)}</b><p>${esc(desc(k))}</p></div>` : `<div class="pv empty">탱크에 마우스를 올리거나 눌러서 살펴봐요</div>`;
  let h = '';
  if (boP.stage === 'squad') {
    const show = boP.hov || boP.sel[0];
    const pvh = pv(show, boP.hov && !boP.sel.includes(boP.hov) ? '미리보기' : boP.sel.includes(show) ? (boP.sel.indexOf(show) + 1) + '번' : '');
    h = `<h6>내 편성 · ${boP.sel.length}/${boP.max} (1번이 먼저 출전)</h6>`;
    for (let n = 0; n < boP.max; n++) { const k = boP.sel[n];
      h += k ? `<div class="slot on" style="--c:${TANKC[k] || '#fff'}"><em>${n + 1}</em>${tankSvg(52, 34, TANKC[k] || '#fff', k)}<span>${esc(TN[k] || k)}</span><button data-rm="${n}" title="빼기">✕</button></div>`
             : `<div class="slot emp"><em>${n + 1}</em><span>${n < boP.min ? '꼭 골라요' : '선택 (비워도 돼요)'}</span></div>`; }
    h += pvh;   // 편성 칸을 먼저 보여주고, 그 아래에 미리보기
  } else {
    const bnK = boP.ban && boP.ban.me, k = boP.hov || boP.mine, tag = boP.stage === 'ban' ? (boP.mine && k === boP.mine ? '🚫 금지할 탱크' : '미리보기 · 누르면 금지') : k && k === bnK ? '🚫 상대가 금지함' : boP.mine && k === boP.mine ? '✅ 내가 선택함' : k ? '미리보기' : '';
    h = pv(k, tag);
    if (boP.stage !== 'ban' && boP.used && boP.used.length) h += `<h6>앞 세트에서 쓴 탱크 🔒</h6><div class="slot"><span>${boP.used.map(u => esc(TN[u] || u)).join(' · ')}</span></div>`;
  }
  $('bpsv').innerHTML = h; drawTanks($('bpsv'));
  $('bpsv').querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { boP.sel.splice(+b.dataset.rm, 1); boP.sent = false; paintSq(); }; });
}
function bindHover() {   // 마우스를 올리면 미리보기 (터치는 제외: 터치에서 hover 때문에 화면이 바뀌면 iOS 가 첫 탭의 클릭을 무시해요)
  $('bpg').querySelectorAll('button').forEach(b => {
    b.onpointerenter = e => { if (e.pointerType !== 'mouse' || !boP) return; boP.hov = b.dataset.k; paintSide(); };
    b.onpointerleave = e => { if (e.pointerType !== 'mouse' || !boP) return; boP.hov = null; paintSide(); };
  });
}
function tapBind(b, fn) {   // 탱크 칸 누르기: 마우스는 click · 터치는 손을 뗄 때 바로 (끌기/스크롤 처리나 iOS 때문에 click 이 사라져도 눌려요) · 두 번 실행되지 않게 막아요
  let d = null, last = 0;
  const go = () => { const n = performance.now(); if (n - last < 500) return; last = n; fn(); };
  b.onclick = go;
  b.onpointerdown = e => { d = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, id: e.pointerId }; };
  b.onpointerup = e => { if (d && d.id === e.pointerId && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) go(); d = null; };
  b.onpointercancel = () => { d = null; };
}
function closeBoPick() { boP = null; clearInterval(boT); $('bop').hidden = true; $('bpstep').hidden = true; $('bop').classList.remove('sq', 'ban'); $('bpok').hidden = true; $('bpg').style.gridTemplateColumns = ''; $('bpg').style.justifyContent = ''; }
function boLine(m) {   // BO5 스코어 한 줄: 2명이면 '나 2 : 1 B', 여럿이면 '나 2 · B 1 · C 0'
  if (!m || !m.bo) return '';
  const ids = m.players.map((p, i) => i).filter(i => m.players[i].on), nm = i => i === me ? '나' : m.players[i].name;
  if (TM(m) && m.teams) { const sc = k => { const i = ids.find(x => m.teams[x] === k); return i == null ? 0 : m.bo.score[i]; }; return `${TEAMN[0]} ${sc(0)} : ${sc(1)} ${TEAMN[1]}`; }   // 팀전 BO5: 'A팀 2 : 1 B팀'
  return ids.length === 2 ? `${nm(ids[0])} ${m.bo.score[ids[0]]} : ${m.bo.score[ids[1]]} ${nm(ids[1])}` : ids.map(i => `${nm(i)} ${m.bo.score[i]}`).join(' · ');
}
function watchIntro(m) {   // 이미 진행 중인 경기를 관전하러 들어왔어요: 로딩 연출 없이 바로 보여줘요
  introT.forEach(clearTimeout); introT = []; $('intro').hidden = true; cv.classList.remove('zoomin');
  const [a, b] = m.tm.p.map(i => m.players[i] ? m.players[i].name : '?');
  showBanner(`👀 ${m.tm.label} 관전`, `${a} vs ${b}`);
}

// ----- 토너먼트 대진표 -----
let tourAutoT = 0;
const tName = i => { const f = tourSt && tourSt.info && tourSt.info[i]; return f ? `${f.icon || ''} ${f.name}` : '?'; };
// 세로형 대진표: 아래(준결승) → 가운데(결승) → 위(우승). 좌표는 560×340 무대 기준이에요.
const TSTG = { W: 720, H: 426, leaf: 344, fin: 212, top: 72, lx: [90, 270, 450, 630], fx: [180, 540], cx: 360 };
const TSTG6 = { W: 760, H: 566, q: 490, leaf: 344, fin: 212, top: 72, lx: [96, 278, 460, 642], fx: [187, 551], cx: 369 };   // 5~6명: 8강까지 4단 대진표
let curStage = TSTG, curRk = false;
const tourSeen = new Map();   // 이미 보여준 경기 결과 (처음 볼 때만 승리/패배 애니메이션)
function tourAd(key) {   // 결과를 처음 본 시각 → 다시 그려도 애니메이션이 이어지게 음수 지연값
  if (!tourSeen.has(key)) return null;
  const e = (performance.now() - tourSeen.get(key)) / 1000;
  return e < 2.6 ? -e : null;
}
function renderTour() {
  const T = tourSt, box = $('tour');
  $('tbtn').hidden = !T || !st || st.type !== 'state';
  if (!T) { box.hidden = true; return; }
  const third = T.matches.find(mt => mt.third), core = T.matches.filter(mt => !mt.third);   // 3.4위전은 결승 앞에 따로 치러요 (대진표 맨 아래 칸)
  const big = core.length >= 4, visible = !box.hidden, S = big ? TSTG6 : TSTG, seedOf = i => T.seeds.indexOf(i) + 1;
  const SH = S.H + (third ? 150 : 0);   // 3.4위전 칸만큼 무대를 늘려요
  curStage = third ? Object.assign({}, S, { H: SH }) : S;
  const inLive = T.matches.some(mt => mt.state === 'live' && mt.p.includes(me));
  const fin = T.matches.find(mt => mt.final), semis = core.filter(mt => !mt.final);
  // 결과를 처음 보는 경기는 지금 시각을 기록 (보이는 상태일 때만 → 닫혀 있었다면 열 때 애니메이션)
  if (visible) T.matches.forEach(mt => { if (mt.state === 'done' && !tourSeen.has(T.key + mt.id)) tourSeen.set(T.key + mt.id, performance.now()); });
  const adOf = mt => (mt ? tourAd(T.key + mt.id) : null);
  // 결승 자리: 서버가 아직 안 채웠어도 끝난 준결승의 승자는 미리 올려요
  const finP = fin.p.map((q, k) => q >= 0 ? q : fin.from && fin.from[k] != null && T.matches[fin.from[k]].state === 'done' ? T.matches[fin.from[k]].winner : -1);
  const finSrc = k => fin.from && fin.from[k] != null ? T.matches[fin.from[k]] : null;
  const nmFs = n => { let w = 0; for (const c of String(n)) w += c.charCodeAt(0) > 255 ? 1 : .58; return Math.max(10, Math.min(17, Math.floor(880 / Math.max(w, 1)) / 10)); };   // 이름이 카드 밖으로 안 나가게 글자 크기를 맞춰요
  const card = (i, x, y, mt, opt = {}) => {
    if (i == null || i < 0) return `<div class="pf tbd" style="left:${x}px;top:${y}px;--i:${opt.i || 0}s"><div class="av">?</div><div class="tx"><span class="nm">${opt.tbd || '미정'}</span></div></div>`;
    const f = T.info[i] || { name: '?', icon: '' }, res = mt && mt.state === 'done' ? (mt.winner === i ? 'win' : 'lose') : '', ad = adOf(mt);
    const cls = ['pf', res, mt && mt.state === 'live' ? 'live' : '', ad != null && res ? 'a' : '', opt.up != null ? 'up' : ''].filter(Boolean).join(' ');
    const adv = ad != null && res ? ad : opt.up;
    return `<div class="${cls}" style="left:${x}px;top:${y}px;--c:${pc(i)};--i:${opt.i || 0}s${adv != null ? `;--ad:${adv}s` : ''}">
      <div class="av">${esc(f.icon || '🪖')}</div><div class="tx"><span class="nm" title="${esc(f.name)}" style="font-size:${nmFs(f.name)}px">${esc(f.name)}</span><span class="sd">#${seedOf(i)} 시드${i === me ? '<u>나</u>' : ''}</span>${f.tank && TN[f.tank] ? tankSvg(66, 0, pc(i), f.tank, 'display:block;justify-self:end') : f.tank ? `<span class="tkn" style="--tc:${TANKC[f.tank] || '#8e9bc4'}"><i></i>${esc(f.tank === 'escalation' ? '에스컬' : f.tank)}</span>` : ''}</div>
      ${res === 'win' ? `<span class="bd">${mt.final ? 'CHAMP' : mt.third ? '3RD' : 'WIN'}</span>` : res === 'lose' ? '<span class="stp">LOSE</span>' : opt.tag ? `<span class="bd" style="top:-18px;color:#04210f;background:linear-gradient(180deg,#b8ffe0,#5dffb0)">${opt.tag}</span>` : ''}</div>`;
  };
  const vsTag = (mt, x, y) => `<div class="vs${mt.state === 'live' ? ' lv' : ''}" style="left:${x}px;top:${y}px">VS</div>`;
  const label = (mt, x, y) => `<div class="ml" style="left:${x}px;top:${y}px"><b>${esc(mt.label)}</b> · ${mt.state === 'live' ? '<span style="color:#5dffb0">● LIVE 진행 중</span>' : mt.state === 'done' ? '종료' : mt.state === 'ready' ? '곧 시작' : '대기'}</div>`;
  // 연결선: 아래 칸 위쪽 → 꺾여서 → 위 칸 아래쪽. 승자 쪽 선은 승자 색으로 그려져요
  const lines = [];
  const seg = (x1, y1, x2, y2, mid, on, col, ad, d = 0) => {
    const dpath = `M${x1} ${y1} V${mid} H${x2} V${y2}`, len = Math.abs(y1 - mid) + Math.abs(x2 - x1) + Math.abs(mid - y2);
    lines.push(`<path class="ln${on ? ' on' : ''}${on && ad != null ? ' a' : ''}" d="${dpath}" style="--c:${col || '#2c3760'};--l:${len};--d:${d}s${ad != null ? `;--ad:${ad}s` : ''}"/>`);
  };
  let html = '';
  // 맨 위: 우승
  const champ = T.champ >= 0 ? T.champ : -1, fad = adOf(fin);
  html += `<div class="tier" style="top:${S.top - 34}px">CHAMPION</div><div class="tier" style="top:${S.fin - 65}px">FINAL</div>${semis.length || T.bye >= 0 ? `<div class="tier" style="top:${S.leaf - 65}px">SEMI-FINAL</div>` : ''}${big ? `<div class="tier" style="top:${S.q - 65}px">QUARTER-FINAL</div>` : ''}`;
  html += `<div class="tchp${champ >= 0 ? ' on' : ''}" style="left:${S.cx}px;top:${S.top}px"><div class="rays"></div><div class="tro">🏆</div>${card(champ, 75, 44, null, { tbd: '우승자는?', up: champ >= 0 && fad != null ? fad : null })}</div>`;
  if (champ >= 0 && fad != null) for (let k = 0; k < 26; k++) {   // 우승 확정 순간 색종이
    const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 120, c = ['#ffd23a', '#5dffb0', '#4dd2ff', '#ff3df2', '#fff'][k % 5];
    html += `<i class="cf" style="left:${S.cx}px;top:${S.top}px;background:${c};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 30}px;--r:${Math.random() * 720 - 360}deg;--dl:${Math.random() * .25}s;--ad:${fad}s"></i>`;
  }
  // 결승 ↔ 우승 연결선
  S.fx.forEach((x, k) => seg(x, S.fin - 48, S.cx, S.top + 58, (S.fin - 48 + S.top + 58) / 2, fin.state === 'done' && fin.winner === finP[k], finP[k] >= 0 ? pc(finP[k]) : null, fad, .45));
  // 가운데: 결승
  html += label(fin, S.cx, S.fin - 44) + vsTag(fin, S.cx, S.fin);
  S.fx.forEach((x, k) => { const src = finSrc(k), sad = adOf(src); html += card(finP[k], x, S.fin, fin, { i: .08, tbd: '준결승 승자', up: src && src.state === 'done' && sad != null ? sad : null }); });
  // 아래: 준결승 (3명이면 왼쪽은 부전승)
  if (big) {   // 5~6명: 8강 → 준결승 → 결승. 부전승 시드는 8강 없이 준결승에서 합류해요
    const sfs = T.matches.filter(mt => mt.sf), qfs = core.filter(mt => !mt.final && !mt.sf);
    const pOf = (mt, k) => { const q = mt.p[k]; if (q >= 0) return q; const f = mt.from && mt.from[k]; return f != null && T.matches[f].state === 'done' ? T.matches[f].winner : -1; };
    sfs.forEach((mt, j) => {
      const ad = adOf(mt);
      [0, 1].forEach(k => {
        const x = S.lx[j * 2 + k], q = pOf(mt, k), src = mt.from && mt.from[k] != null ? T.matches[mt.from[k]] : null, sad = adOf(src);
        seg(x, S.leaf - 48, S.fx[j], S.fin + 48, (S.leaf + S.fin) / 2, mt.state === 'done' && q >= 0 && mt.winner === q, q >= 0 ? pc(q) : null, ad, .45);
        html += card(q, x, S.leaf, mt, { i: .16, tbd: '8강 승자', tag: mt.from && mt.from[k] == null ? '부전승' : null, up: src && src.state === 'done' && sad != null ? sad : null });
      });
      html += vsTag(mt, S.fx[j], S.leaf) + label(mt, S.fx[j], S.leaf + 52);
    });
    qfs.forEach(mt => {
      const sfm = sfs.find(s => s.from && s.from.includes(mt.id)); if (!sfm) return;
      const j = sfs.indexOf(sfm), k = sfm.from.indexOf(mt.id), sx = S.lx[j * 2 + k], ad = adOf(mt);
      [-1, 1].forEach((d, n) => {
        const x = sx + d * 88, q = mt.p[n];
        seg(x, S.q - 48, sx, S.leaf + 48, S.leaf + 76, mt.state === 'done' && mt.winner === q, pc(q), ad, .45);
        html += card(q, x, S.q, mt, { i: .24 });
      });
      html += vsTag(mt, sx, S.q) + label(mt, sx, S.q + 52);
    });
  } else {
  const leafMatches = semis.length === 2 ? [[semis[0], 0], [semis[1], 1]] : semis.length === 1 ? [[semis[0], 1]] : [];
  leafMatches.forEach(([mt, side]) => {
    const xs = S.lx.slice(side * 2, side * 2 + 2), ad = adOf(mt);
    xs.forEach((x, k) => {
      seg(x, S.leaf - 48, S.fx[side], S.fin + 48, (S.leaf + S.fin) / 2, mt.state === 'done' && mt.winner === mt.p[k], pc(mt.p[k]), ad, .45);
      html += card(mt.p[k], x, S.leaf, mt, { i: .16 });
    });
    html += vsTag(mt, S.fx[side], S.leaf) + label(mt, S.fx[side], S.leaf + 52);
  });
  if (T.bye >= 0) {
    seg(S.fx[0], S.leaf - 48, S.fx[0], S.fin + 48, (S.leaf + S.fin) / 2, true, pc(T.bye), null);
    html += card(T.bye, S.fx[0], S.leaf, null, { i: .16 }) + `<div class="ml" style="left:${S.fx[0]}px;top:${S.leaf + 52}px"><b>부전승</b> · 결승 직행</div>`;
  }
  }
  if (third) {   // 🥉 3.4위전: 준결승 패자끼리 · 결승보다 먼저
    const y3 = S.H + 70, lq = k => { const q = third.p[k]; if (q >= 0) return q; const src = T.matches[third.from[k]]; if (src && src.state === 'done') { const x = src.p.find(v => v >= 0 && v !== src.winner); return x == null ? -1 : x; } return -1; };
    html += `<div class="tier" style="top:${S.H - 2}px">3.4위전 (결승 전에 치러요)</div>` + vsTag(third, S.cx, y3) + label(third, S.cx, y3 + 52);
    [0, 1].forEach(k => { html += card(lq(k), S.fx[k], y3, third, { i: .2, tbd: '준결승 패자' }); });
  }
  const PL = ['🏆 챔피언', '🥈 2등', '🥉 3등', '4등'], rk = T.places && T.places.some(q => q >= 0) ? `<div class="rk">${T.places.map((q, k) => q >= 0 ? `<span class="r${k}"><b>${PL[k]}</b>${esc(tName(q))}${q === me ? ' <u>나</u>' : ''}</span>` : '').join('')}</div>` : '';   // 끝나면 최종 순위
  curRk = !!rk;
  // 아래 버튼: 경기가 없는 사람은 진행 중인 경기를 관전할 수 있어요
  const watching = mt => st && st.tm && !st.tm.seed && st.tm.id === mt.id && !mt.p.includes(me);
  const foot = inLive ? '' : T.matches.filter(mt => mt.state === 'live').map(mt => watching(mt) ? `<span class="wn">👀 ${esc(mt.label)} 관전 중</span>` : `<button class="wb" data-w="${mt.id}">👀 ${esc(mt.label)} 관전하기</button>`).join('');
  const sub = T.champ >= 0 ? (T.champ === me ? '🎉 우승했어요! 잠시 후 대기실로 돌아가요' : `${esc((T.info[T.champ] || {}).name || '')} 우승! 잠시 후 대기실로 돌아가요`) : inLive ? '경기 중이에요 · 이기면 다음 라운드로!' : '경기가 없는 동안 진행 중인 경기를 관전할 수 있어요';
  box.innerHTML = `<div class="tp"><button class="x" aria-label="닫기">✕</button><h4>🏆 토너먼트 대진표</h4><div class="ts">${sub}</div>
    <div class="tw"><div class="stg" style="width:${S.W}px;height:${SH}px"><svg viewBox="0 0 ${S.W} ${SH}" width="${S.W}" height="${SH}">${lines.join('')}</svg>${html}</div></div>
    ${rk}${foot ? `<div class="ft">${foot}</div>` : ''}</div>`;
  try { drawTanks(box); } catch (e) {}
  fitTour();
  box.querySelector('.x').onclick = closeTour;
  box.onclick = e => { if (e.target === box) closeTour(); };
  box.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { sendMsg({ type: 'watch', id: +b.dataset.w }); closeTour(); }; });
}
function fitTour() {   // 무대(560×340)를 화면에 맞게 키우고 줄여요
  const tw = $('tour').querySelector('.tw'); if (!tw) return;
  const bx = $('tour'), bw = bx.clientWidth || innerWidth, bh = bx.clientHeight || innerHeight, k = Math.min((bw * .96 - 40) / curStage.W, (bh * .96 - 92 - (curRk ? 36 : 0)) / curStage.H, 1.35);
  tw.style.width = curStage.W * k + 'px'; tw.style.height = curStage.H * k + 'px';
  tw.firstChild.style.transform = `scale(${k})`;
}
addEventListener('resize', () => { if (!$('tour').hidden) fitTour(); });
function openTour(auto) { clearTimeout(tourAutoT); if (!tourSt) return; $('tour').hidden = false; renderTour(); if (auto) tourAutoT = setTimeout(closeTour, auto); }
function closeTour() { clearTimeout(tourAutoT); $('tour').hidden = true; }
$('tbtn').onclick = () => openTour(0);
function showBanner(t, sub) {
  const b = $('banner'), m = String(t).match(/^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)\s*(.*)$/u);
  const ic = m ? m[1] : '⚡', tt = m ? m[2] : t;
  const BC = { '🎯': '#ffd23a', '🏹': '#ffd23a', '🏆': '#ffd23a', '🏅': '#ffd23a', '👑': '#ffd23a', '🔥': '#ff8a2a', '💥': '#ff8a2a', '💀': '#ff4d6a', '⚠️': '#ff4d6a', '🚫': '#ff4d6a', '❄️': '#9fe6ff', '🧊': '#9fe6ff', '💧': '#5ab8ff', '🌀': '#b88aff', '🪞': '#c8b8ff', '✨': '#7df3ff', '⚡': '#7df3ff', '🛡️': '#5df0b4', '💚': '#5df0b4', '❤️': '#ff6a8a' };
  b.style.setProperty('--bc', BC[ic] || '#7df3ff');
  b.querySelector('.bi em').textContent = ic; b.querySelector('b').textContent = tt; b.querySelector('.bt span').textContent = sub || '';
  b.classList.toggle('nosub', !sub);
  b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
}
function setOrderMarks(shots) { orderMarks = shots.filter(s => s.impact).map(s => ({ x: s.impact[0], y: s.impact[1], by: s.by })); }
function showRank(ranks, seed) {
  const box = $('rank'); clearTimeout(rankT); rankUntil = performance.now() + 3800;
  box.innerHTML = (st && st.mode === 'bull' ? `<h4>🏹 불스아이 ${st.bullR ? st.bullR.round + '/' + st.bullR.rounds + ' 라운드' : ''}${st.bullR && st.bullR.round >= st.bullR.rounds ? ' · 최종 합계 순위' : ' 결과'}</h4>` : seed ? '<h4>🏆 시드가 정해졌어요!</h4>' : '<h4>🏁 차례가 정해졌어요!</h4>') + ranks.map((r, n) => {
    const p = st.players[r.i], d = r.dist == null ? '실패' : (r.dist / MPP).toFixed(1) + 'm', td = r.td ? `<small style="opacity:.65;font-weight:500;margin-right:8px">목표 ${Math.round(r.td / MPP)}m</small>` : '';
    return `<div class="rw${n ? '' : ' first'}" style="--c:${pc(r.i)};--n:${n}"><span class="no">${seed ? '#' : ''}${n + 1}</span><span class="nm">${esc(p.icon || '')} ${esc(r.i === me ? p.name + ' (나)' : p.name)}</span><span class="ds">${td}${d}${r.tot != null ? `<small style="opacity:.8;font-weight:700;margin-left:8px;color:#ffd23a">합계 ${(r.tot / MPP).toFixed(1)}m</small>` : ''}</span></div>`;
  }).join('');
  box.hidden = false; rankT = setTimeout(hideRank, 3800);
}
function hideRank() { clearTimeout(rankT); $('rank').hidden = true; rankUntil = 0; orderMarks = []; }

// 튕김 링: 하얀 네온의 얇은 링. 포탄이 닿으면 반사돼요 (판정은 서버·조준선과 같은 선)
// 링은 몇 턴 뒤에 사라지고 다른 자리에 새로 나타나요 → 화면에서는 나타나는/사라지는 연출을 위해 id별로 상태를 따로 들고 있어요
const ringFx = new Map();   // id → { g: 링 정보, born: 나타나기 시작한 시각, die: 사라지기 시작한 시각 }
const RING_IN = 700, RING_OUT = 550;
function syncRings(now) {
  const cur = new Set((st.rings || []).map(g => g.id));
  (st.rings || []).forEach((g, n) => { if (!ringFx.has(g.id)) ringFx.set(g.id, { g, born: Math.max(now, ringT0) + n * 170, die: 0 }); else { const f = ringFx.get(g.id); f.g = g; f.die = 0; } });
  ringFx.forEach((f, id) => { if (!cur.has(id)) { if (!f.die) f.die = now; else if (now - f.die > RING_OUT) ringFx.delete(id); } });
}
function drawRings(now) {
  syncRings(now);
  if (anim && anim.shells && st.rings) anim.shells.forEach(s => {   // 포탄이 링에 닿는 순간 번쩍
    if (anim.i >= s.path.length) return; const q = ptAt(s.path, anim.i);
    st.rings.forEach(g => { if (Math.abs(Math.hypot(q[0] - g.x, q[1] - g.y) - g.r) < 30) g.flash = now; });
  });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  let n = 0;
  ringFx.forEach(f => {
    const g = f.g; n++;
    if (g.x + g.r + 60 < VX0 || g.x - g.r - 60 > VX1) return;
    const b = clamp((now - f.born) / RING_IN, 0, 1), d = f.die ? clamp((now - f.die) / RING_OUT, 0, 1) : 0;
    if (b <= 0 || d >= 1) return;
    const s = (1 - Math.pow(1 - b, 3)) * (1 - d), r = g.r * (1 - Math.pow(1 - b, 3) + Math.sin(b * Math.PI) * .12) * (1 + d * .25);   // 나타날 땐 팟 커지고, 사라질 땐 살짝 커지며 흐려져요
    const fl = Math.max(0, 1 - (now - (g.flash || 0)) / 380), pul = .75 + .25 * Math.sin(now / 520 + n * 1.7);
    ctx.save();   // 땅에 박힌 링은 땅 아래쪽을 가려서 꽂혀 있는 것처럼 보여요
    const T = st.terrain, gy = xx => T[clamp(Math.round(xx), 0, W - 1)], xa = g.x - g.r * 1.3, xb = g.x + g.r * 1.3;
    ctx.beginPath(); ctx.moveTo(xa, g.y - g.r * 2); for (let xx = xa; xx <= xb; xx += 8) ctx.lineTo(xx, gy(xx)); ctx.lineTo(xb, g.y - g.r * 2); ctx.closePath(); ctx.clip();
    [[26, .05], [15, .1], [8, .18]].forEach(([w, a]) => { ctx.lineWidth = w + fl * 14; ctx.strokeStyle = `rgba(200,238,255,${(a * pul + fl * .35) * s})`; ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, 7); ctx.stroke(); });
    ctx.lineWidth = 4.6 + fl * 3; ctx.strokeStyle = `rgba(255,255,255,${.95 * s})`; ctx.beginPath(); ctx.arc(g.x, g.y, r, 0, 7); ctx.stroke();
    const an = now / 1100 + n * 2.1;   // 링을 따라 도는 작은 불빛
    ctx.fillStyle = `rgba(255,255,255,${.9 * s})`; ctx.beginPath(); ctx.arc(g.x + Math.cos(an) * r, g.y + Math.sin(an) * r, 5, 0, 7); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

// 목표물: 땅에 꽂힌 깃발 + 과녁 링 + 하늘로 뻗는 빛기둥
function drawTarget() {
  const tx = st.target.x, ty = st.terrain[tx], now = performance.now();
  if (tx < VX0 - 250 || tx > VX1 + 250) return;
  const pul = (now / 1100) % 1, R = 170;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const bg = ctx.createLinearGradient(0, ty - 800, 0, ty); bg.addColorStop(0, 'rgba(255,233,74,0)'); bg.addColorStop(1, 'rgba(255,233,74,.32)');
  ctx.fillStyle = bg; ctx.fillRect(tx - 18, ty - 800, 36, 800);
  [1, .68, .36].forEach((k, n) => { ctx.lineWidth = 7; ctx.strokeStyle = n % 2 ? 'rgba(255,255,255,.85)' : 'rgba(255,70,90,.9)'; ctx.beginPath(); ctx.ellipse(tx, ty - 3, R * k, R * k * .26, 0, 0, 7); ctx.stroke(); });
  ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,233,74,${1 - pul})`; ctx.beginPath(); ctx.ellipse(tx, ty - 3, R * (.3 + pul * .9), R * (.3 + pul * .9) * .26, 0, 0, 7); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 150); ctx.stroke();
  const wv = Math.sin(now / 260) * 8;
  ctx.fillStyle = '#ff3b5c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx, ty - 150); ctx.lineTo(tx + 70, ty - 128 + wv); ctx.lineTo(tx, ty - 104); ctx.closePath(); ctx.fill(); ctx.stroke();
  const lk = Math.min(1 / zm.z, 2.4);   // 축소 중엔 글씨도 같이 키워서 잘 보이게
  ctx.save(); ctx.translate(tx, ty - 172); ctx.scale(lk, lk);
  ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,6,16,.9)'; ctx.strokeText('🎯 내 목표물', 0, 0); ctx.fillStyle = '#ffe94a'; ctx.fillText('🎯 내 목표물', 0, 0); ctx.restore();
  if (now < rankUntil) orderMarks.forEach(o => {   // 각자 포탄이 떨어진 자리
    const col = pc(o.by), p = st.players[o.by];
    ctx.fillStyle = rgba(col, .95); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(o.x, o.y - 6, 12, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 26px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(p.icon || '●', o.x, o.y - 26);
  });
  ctx.restore();
}

// ----- 일렉트로 · 그라인더 장판: 서버가 미리 계산한 경로(A.zone.path)를 A.zt(ms)에 맞춰 따라가요 -----
function zonePos(A) {
  const z = A.zone, P = z.path, u = clamp(A.zt / z.step, 0, P.length - 1), i = u | 0, a = P[i], b = P[Math.min(P.length - 1, i + 1)], f = u - i;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
// 일렉트로: 전기탄이 터지면 땅 위로 반구형 전기장이 퍼지고(지형 아래는 가려져요), 번개는 지면을 타고 흘러요. 감전된 탱크에서 가장 가까운 다른 탱크까지도 땅을 따라 이어져요
function elStroke(pts, col, w, a) {   // 번개 한 줄 (넓은 빛 + 색 + 하얀 심지)
  const path = () => { ctx.beginPath(); pts.forEach((q, k) => k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); };
  path(); ctx.strokeStyle = rgba(col, .22 * a); ctx.lineWidth = w * 4; ctx.stroke();
  path(); ctx.strokeStyle = rgba(col, .65 * a); ctx.lineWidth = w * 1.6; ctx.stroke();
  path(); ctx.strokeStyle = `rgba(255,255,255,${.9 * a})`; ctx.lineWidth = Math.max(1, w * .6); ctx.stroke();
}
function elGround(xa, xb, lift, amp, col, w, a) {   // 지면을 따라 흐르는 번개: 땅 높이 + 살짝 위에서 지글거려요 (양 끝은 땅에 붙어요)
  const T = st.terrain, gy = xx => T[clamp(Math.round(xx), 0, W - 1)], L = Math.abs(xb - xa);
  if (L < 2) return;
  const n = Math.max(3, Math.min(90, L / 10 | 0)), pts = [];
  for (let k = 0; k <= n; k++) { const u = k / n, xx = xa + (xb - xa) * u; pts.push([xx, gy(xx) - lift - Math.random() * amp * Math.sin(u * Math.PI)]); }
  elStroke(pts, col, w, a);
}
function drawElectro(A) {
  const z = A.zone, t = A.zt, [x, y] = zonePos(A), COL = TK.electro.acc, R = z.R || 110;
  const T = st.terrain, gy = xx => T[clamp(Math.round(xx), 0, W - 1)];
  const fade = clamp((z.ms - t) / 350, 0, 1), open = clamp(t / 260, 0, 1), eo = 1 - Math.pow(1 - open, 3);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (x + R * 2 > VX0 && x - R * 2 < VX1) {
    ctx.save();   // 지형 위쪽만 보이게 잘라요 → 전기장이 언덕·골짜기 모양을 그대로 따라가요
    const xa = x - R * 1.4, xb = x + R * 1.4;
    ctx.beginPath(); ctx.moveTo(xa, gy(xa)); for (let xx = xa; xx <= xb; xx += 6) ctx.lineTo(xx, gy(xx)); ctx.lineTo(xb, gy(xb)); ctx.lineTo(xb, y - R * 2.5); ctx.lineTo(xa, y - R * 2.5); ctx.closePath(); ctx.clip();
    const gg = ctx.createRadialGradient(x, y, 0, x, y, R * 1.15); gg.addColorStop(0, rgba(COL, .5 * fade)); gg.addColorStop(.7, rgba(COL, .16 * fade)); gg.addColorStop(1, rgba(COL, 0));
    ctx.fillStyle = gg; ctx.fillRect(xa, y - R * 2.5, xb - xa, R * 2.5 + 400);   // 반구형 빛
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, R * eo), 0, 7); ctx.strokeStyle = rgba(COL, .85 * fade * (1 - open * .45)); ctx.lineWidth = 3; ctx.stroke();   // 퍼져 나가는 고리 (지형에 잘려 반원)
    ctx.restore();
    ctx.beginPath(); for (let xx = x - R * eo; xx <= x + R * eo; xx += 6) xx === x - R * eo ? ctx.moveTo(xx, gy(xx) - 2) : ctx.lineTo(xx, gy(xx) - 2);   // 지면이 달아오른 띠
    ctx.strokeStyle = rgba(COL, .5 * fade); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = `rgba(255,255,255,${.6 * fade})`; ctx.lineWidth = 1.6; ctx.stroke();
    if (t < 700) for (let k = 0; k < 4; k++) { const d = Math.random() < .5 ? -1 : 1; elGround(x, x + d * R * eo * (.45 + Math.random() * .55), 3, 14, COL, 1.4, fade); }   // 지면을 타고 번지는 스파크
  }
  z.hits.forEach(h => {
    if (t < h.t || t > h.t + 900) return;
    const a = clamp(1 - (t - h.t - 450) / 380, 0, 1) * fade || 0, hy = gy(h.x);
    if (h.bolt) {   // 1대1: 하늘에서 번개가 감전된 탱크 위로 내리쳐요 (지그재그 + 곁가지)
      const bt = clamp(1 - (t - h.t) / 520, 0, 1), top = Math.min(VY0, hy - 700) - 60, pts = [[h.x + (Math.random() - .5) * 60, top]];
      for (let k = 1; k < 9; k++) { const u = k / 9; pts.push([h.x + (Math.random() - .5) * 70 * (1 - u * .8), top + (hy - 12 - top) * u]); }
      pts.push([h.x, hy - 12]);
      if (bt > 0) { elStroke(pts, COL, 4.5, bt); for (let b = 0; b < 2; b++) { const p0 = pts[3 + b * 2], br = [p0]; for (let k = 1; k < 4; k++) br.push([p0[0] + (b ? 1 : -1) * k * (14 + Math.random() * 14), p0[1] + k * (16 + Math.random() * 12)]); elStroke(br, COL, 2, bt * .8); } elGround(h.x - 50, h.x + 50, 3, 10, COL, 1.8, bt); }
    } else if (h.from == null) elGround(x, h.x, 6, 16, COL, 2.2, Math.min(1, a + .35));   // 착탄 지점 → 감전된 탱크 (땅을 타고)
    else { const L = Math.abs(h.x - h.fx), u = clamp((t - h.t) / clamp(L / 5, 160, 520), 0, 1); elGround(h.fx, h.fx + (h.x - h.fx) * u, 7, 22, COL, 2.6, Math.min(1, a + .35)); }   // 감전된 탱크 → 가장 가까운 탱크 (땅을 타고 뻗어가요)
    const g = ctx.createRadialGradient(h.x, hy - 14, 0, h.x, hy - 14, 46); g.addColorStop(0, rgba(COL, .7 * a)); g.addColorStop(1, rgba(COL, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, hy - 14, 46, 0, 7); ctx.fill();   // 맞은 탱크가 번쩍
  });
  ctx.globalCompositeOperation = 'source-over'; ctx.restore();
}
// 그라인더: 땅을 타고 굴러가는 톱니바퀴 (굴러간 거리에 맞춰 돌고, 멈추면 제자리에서 갈아요)
function drawGrinder(A, dtMs) {
  const z = A.zone, t = A.zt, [x, y] = zonePos(A), R = z.r, ACC = TK.grinder.acc2, d = z.dir;
  const moved = A.zlx == null ? 0 : Math.hypot(x - A.zlx, y - A.zly); A.zlx = x; A.zly = y;
  A.zr = (A.zr || 0) + (moved > .4 ? moved / R : .13 * clamp(dtMs / 16.7, 0, 3));   // 굴러간 만큼 돌고, 멈추면 제자리에서 갈아요 (항상 앞쪽으로 도는 방향)
  if (x + R * 3 < VX0 || x - R * 3 > VX1) return;
  const fade = clamp((z.ms - t) / 300, 0, 1), grow = .55 + .45 * clamp(t / 200, 0, 1), rot = A.zr;
  const T = st.terrain, gy = xx => T[clamp(Math.round(xx), 0, W - 1)], xa = x - R * 2.2, xb = x + R * 2.2;
  for (let k = 0; k < 2; k++) if (Math.random() < .8) {   // 땅이 갈리는 앞쪽에서 불꽃·흙이 튀어요
    const fx = x + d * R * (.55 + Math.random() * .4); drillBits(fx, gy(fx) - 2, d > 0 ? 0 : Math.PI, 1, k === 0);
  }
  FX.shake = Math.max(FX.shake, 2.5);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(xa, y - R * 3); for (let xx = xa; xx <= xb; xx += 6) ctx.lineTo(xx, gy(xx)); ctx.lineTo(xb, gy(xb)); ctx.lineTo(xb, y - R * 3); ctx.closePath(); ctx.clip();   // 땅 아래는 가려서 반쯤 박힌 것처럼
  ctx.globalAlpha = fade; ctx.translate(x, y); ctx.scale(d * grow, grow);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(0, 0, R * .5, 0, 0, R * 1.9); gg.addColorStop(0, rgba(ACC, .35)); gg.addColorStop(1, rgba(ACC, 0)); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, 7); ctx.fill(); ctx.restore();
  sawP(ctx, 0, 0, R - 9, 12, rot * d, 9);   // 갈고리형 톱니 12개 (d 로 뒤집었으니 회전도 d 를 곱해 앞쪽으로 돌게)
  const g = ctx.createRadialGradient(-R * .3, -R * .3, R * .1, 0, 0, R * 1.2); g.addColorStop(0, '#4a5270'); g.addColorStop(1, '#171b2b');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.strokeStyle = '#c4cfdf'; ctx.stroke();   // 어두운 강철 몸통 + 밝은 날 테두리
  ctx.beginPath(); ctx.arc(0, 0, R * .17, 0, 7); ctx.fillStyle = '#05060b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ACC; ctx.stroke();   // 가운데 구멍
  ctx.restore();
  ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.lineJoin = 'round';   // 갈라진 땅: 어두운 홈 + 달아오른 가장자리
  ctx.beginPath(); for (let xx = xa; xx <= xb; xx += 6) xx === xa ? ctx.moveTo(xx, gy(xx) + 1) : ctx.lineTo(xx, gy(xx) + 1);
  ctx.strokeStyle = 'rgba(8,6,14,.85)'; ctx.lineWidth = 5; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(ACC, .55); ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
function drawZone(A, dtMs) { if (A.zone.kind === 'electro') drawElectro(A); else drawGrinder(A, dtMs); }

// ----- 융단 폭격: 신호탄 → 붉은 연기·빛 → 수직 미사일 3발 -----
function carpetFocus(A) {
  const c = A.carpet, P = c.path, n = P.length, rest = P[n - 1];
  if (c.landIdx < 0 || A.i < c.landIdx) return ptAt(P, Math.min(A.i, n - 1));
  return [rest[0], rest[1] - 120];   // 구르는 동안과 미사일이 떨어지는 동안 신호탄 자리를 비춰요
}
function drawCarpet(A) {
  const c = A.carpet, P = c.path, n = P.length, i = A.i, now = performance.now();
  if (i < n) drawShell({ path: P, i, by: A.by, kind: 'basic', small: true });   // 작고 가벼운 탄: 작은 꼬리
  if (c.landIdx >= 0 && i >= c.landIdx) {
    const fp = ptAt(P, Math.min(i, n - 1)), age = i - c.landIdx, it = Math.min(1, age / 24), pu = .75 + .25 * Math.sin(now / 130);
    if (!A.landed) { A.landed = true; spawnBoom(P[c.landIdx][0], P[c.landIdx][1], .5, true); SFX.flare(P[c.landIdx][0]); }   // 땅에 닿는 순간 먼지
    ctx.save();
    for (let k = 0; k < 18; k++) {   // 피어오르는 붉은 연기
      const u = (now / 1500 + k / 18) % 1, x = fp[0] + Math.sin(k * 2.1 + u * 4) * 16 * u + st.wind * u * 9, y = fp[1] - u * 300, r = (7 + u * 30) * (.6 + .4 * it);
      ctx.fillStyle = `rgba(190,30,30,${.5 * (1 - u) * it})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createLinearGradient(0, fp[1] - 520, 0, fp[1]); bg.addColorStop(0, 'rgba(255,60,40,0)'); bg.addColorStop(1, `rgba(255,70,45,${.45 * it * pu})`);
    ctx.fillStyle = bg; ctx.fillRect(fp[0] - 9 * it, fp[1] - 520, 18 * it, 520);   // 하늘로 뻗는 붉은 빛줄기
    const gr = ctx.createRadialGradient(fp[0], fp[1], 0, fp[0], fp[1], 120 * it * pu);
    gr.addColorStop(0, 'rgba(255,200,170,.95)'); gr.addColorStop(.3, 'rgba(255,70,45,.55)'); gr.addColorStop(1, 'rgba(255,40,30,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(fp[0], fp[1], 120 * it * pu, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ff5a3c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(fp[0], fp[1], 9, 0, 7); ctx.fill(); ctx.stroke();   // 신호탄 본체
    ctx.restore();
  }
  if (!c.missiles.length) return;
  const t0 = c.path.length + c.glow;
  c.missiles.forEach((m, k) => {
    const start = t0 + k * c.gap, p = (i - start) / c.fall, warn = Math.min(1, Math.max(0, (i - c.path.length) / 30));
    if (p < 1 && warn > 0) {   // 떨어질 자리 경고 링 + 점선
      const gy = st.terrain[m.x], bl = .5 + .5 * Math.sin(now / 90 + k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,70,50,${.8 * warn * bl})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(m.x, gy - 3, 48, 13, 0, 0, 7); ctx.stroke();
      ctx.setLineDash([16, 14]); ctx.strokeStyle = `rgba(255,120,90,${.35 * warn})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(m.x, Math.max(0, gy - 1400)); ctx.lineTo(m.x, gy); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    if (p > 0 && !m.wh) { m.wh = true; SFX.whistle(m.x, c.fall / (60 * FMAP.SHOT_SPEED)); }   // 휘이이 — 떨어지기 시작
    if (p >= 1) { if (!m.boomed) { m.boomed = true; spawnBoom(m.x, m.y1, 1.8); SFX.boom(m.x, 1.8, 'msl'); } return; }
    if (p <= 0) return;
    const y = m.y0 + (m.y1 - m.y0) * Math.pow(p, 1.7);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createLinearGradient(0, y - 220, 0, y); tg.addColorStop(0, 'rgba(255,90,40,0)'); tg.addColorStop(1, 'rgba(255,170,80,.85)');
    ctx.fillStyle = tg; ctx.fillRect(m.x - 13, y - 300, 26, 300);   // 위쪽으로 길게 늘어난 불꽃 꼬리
    ctx.restore();
    ctx.save(); ctx.translate(m.x, y); ctx.scale(1.9, 1.9); ctx.lineJoin = 'round';
    ctx.fillStyle = '#e8edf8'; ctx.strokeStyle = '#6b7690'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-6, -34, 12, 30); ctx.fill(); ctx.stroke();   // 몸통 (아래를 향해요)
    ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(0, 12); ctx.lineTo(6, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-13, -42); ctx.lineTo(-6, -22); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, -34); ctx.lineTo(13, -42); ctx.lineTo(6, -22); ctx.closePath(); ctx.fill();   // 꼬리 날개
    ctx.restore();
  });
}

// ----- 카메라: 지금 차례인 탱크(포탄이 날아가는 동안엔 포탄)를 부드럽게 따라가요 -----
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 레이저는 아주 멀리까지 날아가니까, 내 차례에 화면을 드래그해서 적을 찾아볼 수 있어요. (두 번 탭하면 내 탱크로 돌아와요)
const look = { x: 0, y: 0, drag: null, tap: 0 };
// 관전 시점: auto = 차례·포탄을 따라가요 · player = 고른 탱크를 따라가요 · free = 드래그한 자리에 머물러요 (자유 시점)
const spv = { mode: 'auto', who: -1, x: 0, y: 0, drag: false };
const spectating = () => !!(st && st.type === 'state' && st.players && st.winner === -1 && st.phase !== 'order' && !$('game').hidden && (me < 0 || !st.players[me] || !st.players[me].on || st.players[me].hp <= 0));
function specCycle(d) {   // 살아있는 탱크를 차례로 따라가요
  const al = st.players.map((p, i) => (p.on && p.hp > 0 ? i : -1)).filter(i => i >= 0); if (!al.length) return;
  const k = spv.mode === 'player' ? al.indexOf(spv.who) : -1;
  spv.who = al[((k < 0 ? (d > 0 ? -1 : 0) : k) + d + al.length) % al.length]; spv.mode = 'player'; specHud(true);
}
function specHud(force) {   // 관전 막대 · 조작 버튼 숨기기 (매 프레임)
  const on = spectating() && performance.now() > defUntil, el = $('spec');
  $('game').classList.toggle('spec', spectating());
  if (el.hidden === on) el.hidden = !on;
  if (!on) { if (!spectating()) { spv.mode = 'auto'; spv.drag = false; } return; }
  if (spv.mode === 'player' && !(st.players[spv.who] && st.players[spv.who].hp > 0)) spv.mode = 'auto';
  const t = spv.mode === 'free' ? '🖐️ 자유 시점' : spv.mode === 'player' ? `${st.players[spv.who].icon || ''} ${st.players[spv.who].name}` : `자동 · ${st.players[st.turn] ? st.players[st.turn].name + '의 차례' : ''}`;
  const sc = $('sct'); if (force || sc.textContent !== t) { sc.textContent = t; sc.style.setProperty('--c', spv.mode === 'player' ? pc(spv.who) : spv.mode === 'free' ? '#ffd23a' : '#5dffb0'); }
  $('spa').classList.toggle('on', spv.mode === 'auto');
}
$('spl').onclick = () => specCycle(-1); $('spr').onclick = () => specCycle(1);
$('spa').onclick = () => { spv.mode = 'auto'; specHud(true); };
const laserTurn = () => canAct() && (st.players[me].tank === 'laser' || st.players[me].tank === 'plasma' || st.players[me].tank === 'echo');   // 레일건은 너프로 시야 이동(드래그)을 쓸 수 없어요
cv.addEventListener('pointerdown', e => {
  if (!laserTurn() && !spectating()) return;
  look.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dist: 0 }; cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  const d = look.drag; if (!d || d.id !== e.pointerId) return;
  let dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.dist += Math.hypot(dx, dy);
  if ($('game').classList.contains('force-land')) [dx, dy] = [dy, -dx];   // 90° 회전 보정 (조이스틱과 동일)
  const sc = Math.min(cv.clientWidth / VW, cv.clientHeight / VH) || 1;   // 화면 1px = 월드 1/sc px
  if (spectating()) {   // 관전: 드래그하면 자유 시점 (그 자리에 머물러요)
    if (spv.mode !== 'free') { if (d.dist < 8) return; spv.mode = 'free'; spv.x = cam.x; spv.y = cam.y; }
    spv.drag = true; spv.x = clamp(spv.x - dx / sc, 0, W - VW); spv.y = clamp(spv.y - dy / sc, 0, H - VH); return;
  }
  look.x -= dx / sc; look.y -= dy / sc;
});
const endLook = e => {
  const d = look.drag; if (!d || d.id !== e.pointerId) return;
  look.drag = null; spv.drag = false;
  if (e.type === 'pointerup' && d.dist < 10 && spectating()) { const now = performance.now(); if (now - look.tap < 350) { spv.mode = 'auto'; look.tap = 0; specHud(true); } else look.tap = now; return; }
  if (e.type === 'pointerup' && d.dist < 10) { const now = performance.now(); if (now - look.tap < 350) { look.x = look.y = 0; look.tap = 0; } else look.tap = now; }
};
cv.addEventListener('pointerup', endLook); cv.addEventListener('pointercancel', endLook);
let cosZ = 1, cosWant = null;   // 🌌 코스믹: 하늘 물체를 담으려고 살짝 축소한 정도
function updateCam() {
  cosWant = null;
  let fx = W / 2, fy = H / 2, k = .1;
  if (FX.bdie && FX.bdie.length) { const d = FX.bdie[FX.bdie.length - 1]; fx = d.x; fy = d.y - (d.kind === 'fire' ? 140 : 40) * TS; k = .14; }   // 👑 보스 최후를 비춰요
  else if (anim && anim.carpet) { const f = carpetFocus(anim); fx = f[0]; fy = f[1]; k = .22; }
  else if (anim && anim.zone && anim.zt != null) { const f = zonePos(anim); fx = f[0]; fy = f[1] - 50; k = .18; }   // 장판이 나아가는 동안은 장판을 따라가요
  else if (natFx && natFocus()) { const f = natFocus(); fx = f[0]; fy = f[1]; k = .03; }   // 🌋 재해가 일어나는 곳을 천천히 비춰요
  else if (anim) { const pts = anim.shells.filter(s => anim.i < s.path.length).map(s => ptAt(s.path, anim.i)), L0 = anim.shells[0].path, use = pts.length ? pts : [L0[L0.length - 1]]; fx = use.reduce((t, q) => t + q[0], 0) / use.length; fy = use.reduce((t, q) => t + q[1], 0) / use.length; k = .22; }
  else {
    const ord = st.phase === 'order' && st.winner < 0 && me >= 0, ti = st.winner >= 0 ? st.winner : ord ? me : st.turn, p = vis[ti] ? { ...st.players[ti], x: vis[ti].x, y: vis[ti].y } : st.players[ti];
    if (p && p.on) { fx = p.x; fy = p.y - 20 * TS; }
    if (ord && st.target && p && p.on) { fx = p.x + clamp(st.target.x - p.x, -700, 700); fy = (p.y + st.terrain[st.target.x]) / 2 - 20 * TS; }   // 내 탱크가 화면 안에 남는 범위에서 목표물 쪽으로 비춰요
  }
  if (spectating() && spv.mode === 'player' && !anim && st.players[spv.who]) { const p = vis[spv.who] || st.players[spv.who]; fx = p.x; fy = p.y - 20 * TS; k = .12; }   // 관전: 고른 탱크를 따라가요
  let tx = clamp(fx - VW / 2, 0, W - VW), ty = clamp(fy - VH * .6, 0, H - VH);
  if (st.mode === 'cosmic' && st.cos && !anim && !natFx) {   // 🌌 근처 하늘에 위성·혜성이 있으면 화면을 위로 올려 같이 보여줘요 (내 탱크는 조작 버튼 위에 남게)
    const c = st.cos; let top = Infinity; const chk = (x, y, m) => { if (x > tx - 300 && x < tx + VW + 300) top = Math.min(top, y - m); };
    if (c.sat) chk(c.sat.x, c.sat.y, 200);
    if (c.comet) { const P = FX.comPos || c.comet; chk(P.x, P.y, 220); }
    if (top < ty) { ty = clamp(Math.max(top, fy - VH * .74), 0, H - VH); k = Math.min(k, .06); }
    if (top < fy - VH * .74 && !laserTurn() && !spectating()) cosWant = { z: clamp(VH / (fy + VH * .26 - top), .78, 1), top, cx: tx + VW / 2 };   // 탱크가 깊은 골짜기에 있으면 살짝 축소해서 둘 다 담아요
  }
  if (spectating() && spv.mode === 'free') { tx = clamp(spv.x, 0, W - VW); ty = clamp(spv.y, 0, H - VH); k = spv.drag ? .6 : .25; }   // 자유 시점: 포탄이 날아가도 그대로
  if (laserTurn()) {   // 드래그한 만큼 시야를 옮겨요 (월드 밖으로는 못 나가요)
    look.x = clamp(look.x, -tx, W - VW - tx); look.y = clamp(look.y, -ty, H - VH - ty);
    tx += look.x; ty += look.y; if (look.drag) k = .45;
  } else { look.x = look.y = 0; if (!spectating()) look.drag = null; }   // 관전 중엔 드래그(자유 시점)를 끊지 않아요
  if (zm.on && (!st.target || st.phase !== 'order' || me < 0 || anim)) zm.on = false;
  if (zm.on) {   // 축소: 내 탱크~목표물 중간을 중심으로 → 확대하면서 중심이 내 탱크 쪽으로 이동
    const el = performance.now() - zm.t0, u = clamp((el - ZM_HOLD) / ZM_EASE, 0, 1), e = easeIO(u), zmin = zoomMin();
    const pme = vis[me] || st.players[me], ttx = st.target.x, tty = st.terrain[ttx];
    const f0x = (pme.x + ttx) / 2, f0y = (pme.y + tty) / 2 - 20 * TS;
    const fx2 = f0x + (fx - f0x) * e;
    zm.z = zmin + (1 - zmin) * e; zm.e = e;
    const hw = VW / (2 * zm.z), hh = VH / (2 * zm.z);
    const cx = W > 2 * hw ? clamp(fx2, hw, W - hw) : W / 2;
    // 세로: 축소 중엔 월드 전체 높이 중앙 쪽, 확대 후엔 원래 카메라 높이(ty)에 맞춰요
    const cy0 = clamp(f0y, Math.min(hh, H / 2), Math.max(H - hh, H / 2)), cy1 = ty + VH / 2;
    const cy = cy0 + (cy1 - cy0) * e;
    cam.x = cx - VW / 2; cam.y = cy - VH / 2; cam.snap = false;
    if (u >= 1) { zm.on = false; zm.z = 1; cam.x = tx; cam.y = ty; }
    return;
  }
  { // 🌋 재해가 일어나는 동안엔 카메라를 멀리 빼서 맵 전체가 보이게 해요 (끝나면 부드럽게 원래 시점으로)
    const zf = natZoomMin(), natT = natFx ? zf : 1;
    natZ += (natT - natZ) * (1 - Math.pow(1 - .07, FS)); if (Math.abs(natT - natZ) < .003) natZ = natT;
    if (natZ < .999) {
      const bl = clamp((1 - natZ) / Math.max(.01, 1 - zf), 0, 1), ncx = tx + VW / 2, ncy = ty + VH / 2;   // bl: 0 = 평소 카메라 · 1 = 월드 한가운데
      zm.z = natZ; cam.x = ncx + (W / 2 - ncx) * bl - VW / 2; cam.y = ncy + (H / 2 - ncy) * bl - VH / 2; cam.snap = false;
      return;
    }
  }
  { const zt = cosWant ? cosWant.z : 1; cosZ += (zt - cosZ) * (1 - Math.pow(.94, FS)); if (Math.abs(zt - cosZ) < .002) cosZ = zt; }
  if (cosZ < .999) {   // 축소한 만큼 화면 위쪽이 하늘 물체에 맞춰지게
    const hw = VW / (2 * cosZ), hh = VH / (2 * cosZ), top = cosWant ? cosWant.top : ty + VH / 2 - hh, cxw = cosWant ? cosWant.cx : tx + VW / 2;
    const cxT = W > 2 * hw ? clamp(cxw, hw, W - hw) : W / 2, cyT = clamp(top + hh, Math.min(hh, H / 2), Math.max(H - hh, H / 2));
    const kk = 1 - Math.pow(1 - Math.min(k, .08), FS); zm.z = cosZ; cam.x += (cxT - VW / 2 - cam.x) * kk; cam.y += (cyT - VH / 2 - cam.y) * kk; cam.snap = false; return;
  }
  zm.z = 1;
  if (cam.snap) { cam.x = tx; cam.y = ty; cam.snap = false; }
  else { const kk = 1 - Math.pow(1 - k, FS); cam.x += (tx - cam.x) * kk; cam.y += (ty - cam.y) * kk; }
}

// ----- 화면 밖 상대: 가장자리에 방향 화살표 + 내 탱크로부터의 거리(m) -----
function drawOffscreen() {
  if (blind) return;   // 시야가 가려지면 화면 밖 탱크 표시도 안 보여요
  if (!st || st.type !== 'state' || st.winner !== -1 || zm.on || natZ < .999) return;   // 축소 중엔 다 보여서 화살표가 필요 없어요
  const mine = me >= 0 && st.players[me].on && st.players[me].hp > 0;
  const ref = mine ? st.players[me] : { x: cam.x + VW / 2, y: cam.y + VH / 2 };
  const L = 110, R = VW - 110, T = 170, B = VH - 560, cx = VW / 2, cy = VH / 2;   // 컨트롤(파워/조준)·상단 표시줄을 피하는 안쪽 사각형
  const placed = [];
  ctx.setTransform(SV, 0, 0, SV, 0, 0);
  const items = [];
  st.players.forEach((p, i) => { if (i === me || !p.on || p.hp <= 0 || p.far) return; items.push({ x: p.x, y: p.y - 20 * TS, col: pc(i), i, label: `${p.icon || ''} ${Math.round(Math.hypot(p.x - ref.x, p.y - ref.y) / MPP)}m` }); });
  if (st.mode === 'cosmic' && st.cos) {   // 🌌 화면 밖 우주 물체도 가장자리에 표시해요
    const c = st.cos, d = (x, y) => Math.round(Math.hypot(x - ref.x, y - ref.y) / MPP) + 'm';
    if (c.sat) items.push({ x: c.sat.x, y: c.sat.y, col: '#7df3ff', i: 8, label: `🛰️ ${d(c.sat.x, c.sat.y)}` });
    if (c.comet) { const P = FX.comPos || c.comet; items.push({ x: P.x, y: P.y, col: '#9fe6ff', i: 9, label: `☄️ ${d(P.x, P.y)}` }); }
    if (c.bh) items.push({ x: c.bh.x, y: c.bh.y, col: '#b98cff', i: 10, label: `🕳️ ${d(c.bh.x, c.bh.y)}` });
  }
  if (st.phase === 'order' && st.target) { const ty = st.terrain[st.target.x]; items.push({ x: st.target.x, y: ty - 60, col: '#ffe94a', i: 7, label: `🎯 ${Math.round(Math.hypot(st.target.x - ref.x, ty - ref.y) / MPP)}m` }); }
  items.forEach(it => {
    const zz = zm.z || 1, i = it.i, sx = (it.x - cam.x - VW / 2) * zz + VW / 2, sy = (it.y - cam.y - VH / 2) * zz + VH / 2;
    if (sx > -20 && sx < VW + 20 && sy > 40 && sy < VH + 20) return;   // 화면 안에 조금이라도 보이면 표시하지 않아요 (보이는 탱크 위에 화살표가 겹쳐 가리던 문제)
    const dx = sx - cx, dy = sy - cy;
    const tx = dx ? (dx > 0 ? R - cx : L - cx) / dx : Infinity, ty = dy ? (dy > 0 ? B - cy : T - cy) / dy : Infinity;
    const t = Math.min(tx, ty), x = cx + dx * t, ang = Math.atan2(dy, dx);
    let y = cy + dy * t;
    for (let n = 0, hit = true; hit && n < 6; n++) { hit = false; for (const q of placed) if (Math.abs(q.x - x) < 130 && Math.abs(q.y - y) < 34) { y = q.y + 34; hit = true; } }   // 같은 쪽 화살표끼리 겹치지 않게 아래로 밀어요
    placed.push({ x, y });
    const col = it.col;
    ctx.save(); ctx.translate(x, y); ctx.scale(.72, .72);   // 작게 (화면을 덜 가려요)
    ctx.save(); ctx.rotate(ang); ctx.globalAlpha = .75 + .25 * Math.sin(performance.now() / 260 + i);
    ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -20); ctx.lineTo(-4, 0); ctx.lineTo(-14, 20); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.restore();
    const label = it.label;
    ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(label).width + 24, ca = Math.cos(ang), sa = Math.sin(ang);
    const ox = -ca * (36 + w / 2 * Math.abs(ca)), oy = -sa * (36 + 17 * Math.abs(sa));
    rrect(ox - w / 2, oy - 17, w, 34, 17); ctx.fillStyle = 'rgba(4,6,16,.85)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = rgba(col, .95); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(label, ox, oy + 1);
    ctx.restore();
  });
  ctx.textBaseline = 'alphabetic';
}

// ----- 풍속: 중앙 상단 게이지 (방향·세기에 따라 차오르고, 세기에 따라 색·흐르는 속도가 변해요) + 화면에 흩날리는 바람 줄기 -----
let windNow = 0;
function setWind(w) {
  const a = Math.abs(w), el = $('wind'), lv = a >= 7 ? 2 : a >= 4 ? 1 : 0, dir = w < 0 ? -1 : w > 0 ? 1 : 0;
  if (w !== windNow) { windNow = w; el.classList.remove('chg'); void el.offsetWidth; el.classList.add('chg'); }   // 바람이 바뀌면 톡 튀어나와요
  el.dataset.lv = lv; el.dataset.dir = dir;
  el.style.setProperty('--wv', a / 10); el.style.setProperty('--wsp', (1.7 - a * .12).toFixed(2) + 's');
  $('wt').textContent = a;
}
// 바람 줄기: 바람 방향으로 흐르는 얇은 선 (세기가 셀수록 많고 길고 빨라요 · 포탄 뒤에 그려져서 시야를 안 가려요)
const windGrad = new Map();   // 바람 줄무늬 그라데이션 재사용 (매 프레임 새로 만들면 느려져요)
function drawWindFx(now) {
  const w = st.wind || 0, a = Math.abs(w); if (!a) return;
  const n = 8 + a * 3, dir = w < 0 ? -1 : 1, rngX = VX1 - VX0, rngY = VY1 - VY0, sp = (.05 + a * .035) * dir;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const col = a >= 7 ? '255,150,110' : a >= 4 ? '255,230,140' : '170,255,225';
  for (let k = 0; k < n; k++) {
    let u = (k * .6180339 + now / 1000 * sp * (.6 + (k % 5) * .18)) % 1; if (u < 0) u += 1;
    const x = VX0 + u * rngX, y = VY0 + (((k * .7548776) % 1) * .8 + .04) * rngY + Math.sin(now / 650 + k * 1.7) * 9;
    const len = (26 + (k % 4) * 13) * (.5 + a * .12) * K, al = Math.sin(u * Math.PI) * (.1 + a * .028);
    const gk = col + '|' + Math.round(len) + '|' + dir; let g = windGrad.get(gk);
    if (!g) { g = ctx.createLinearGradient(0, 0, -dir * len, 0); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(1, `rgba(${col},0)`); if (windGrad.size > 80) windGrad.clear(); windGrad.set(gk, g); }
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = al; ctx.strokeStyle = g; ctx.lineWidth = (1.2 + (k % 3) * .5) * K * 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-dir * len, 0); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

// ----- 상단 체력 카드: 모든 플레이어의 체력을 화면 위에 계속 보여줘요 (왼쪽 = 나·같은 편, 오른쪽 = 상대) -----
const hpUI = { sig: '', cards: [] };
function hpHud() {
  const L = $('hpl'), R = $('hpr');
  if (!st || st.type !== 'state' || !st.players || $('game').hidden) { if (hpUI.sig) { L.textContent = ''; R.textContent = ''; hpUI.sig = ''; hpUI.cards = []; } return; }
  const team = TM(st) && st.teams, ps = st.players, idx = ps.map((p, i) => i).filter(i => ps[i].on);
  const wvc = !!st.wv && !team && me >= 0, nFoe = idx.filter(i => i !== me).length;   // 🌊 웨이브·어드벤처: 적이 많아서 오른쪽에 작은 줄로 모아요 (화면을 덜 가려요)
  const sig = [me, st.mode, st.bo ? 'bo' : '', wvc ? 'wv' + Math.min(nFoe, 4) : '', idx.map(i => (ps[i].boss ? 'B' : '') + i + ':' + ps[i].name + '|' + (ps[i].icon || '') + '|' + (team ? st.teams[i] : '')).join(',')].join('#');
  if (sig !== hpUI.sig) {   // 참가자가 바뀔 때만 다시 만들어요
    hpUI.sig = sig; hpUI.cards = [];
    const half = Math.ceil(idx.length / 2), others = idx.filter(i => i !== me), mineSide = i => me >= 0 ? (team ? (i === me || st.teams[i] === st.teams[me]) : (i === me || others.indexOf(i) < half - 1)) : idx.indexOf(i) < half;
    const left = wvc ? [me] : idx.filter(mineSide).sort((a, b) => (b === me) - (a === me)), right = wvc ? idx.filter(i => i !== me && !(st.adv && ps[i].boss)) : idx.filter(i => !mineSide(i));
    R.classList.toggle('cmp', wvc); R.classList.toggle('many', wvc && nFoe >= 4);
    const mk = (box, list) => { box.textContent = ''; list.forEach(i => {
      const d = document.createElement('div'); d.className = 'hc' + (i === me ? ' me' : '') + (wvc && i !== me ? (ps[i].boss ? ' boss' : ' mini') : ''); d.style.setProperty('--c', pc(i));
      d.innerHTML = `<div class="hn"><i></i><span>${esc(ps[i].icon || '')}</span><b>${i === me ? '나' : esc(ps[i].name)}</b><em></em></div><div class="hb"><s class="ht"></s><s class="hf"></s></div>${st.bo ? `<div class="bo"><b></b><span>${'<i></i>'.repeat(st.bo.need)}</span></div>` : ''}`;
      box.appendChild(d); hpUI.cards[i] = { d, bo: d.querySelector('.bo'), num: d.querySelector('i'), em: d.querySelector('em'), ht: d.querySelector('.ht'), hf: d.querySelector('.hf'), hp: -1, cls: '' };
    }); };
    mk(L, left); mk(R, right);
    placeHB();
  }
  idx.forEach(i => {
    const c = hpUI.cards[i], p = ps[i]; if (!c) return;
    const mx = p.maxHp || 100, hp = Math.max(0, Math.min(mx, Math.round(p.hp))), pct = hp / mx * 100;
    if (mx !== c.mx) { c.mx = mx; c.d.style.setProperty('--seg', (2500 / mx) + '%'); c.hp = -2; }   // 최대 체력이 바뀌면 눈금(칸) 간격도 다시 맞춰요
    if (hp !== c.hp) {
      if (c.hp >= 0 && hp < c.hp) { c.d.classList.remove('hit'); void c.d.offsetWidth; c.d.classList.add('hit'); }   // 맞으면 카드가 흔들려요
      c.hp = hp; c.hf.style.width = pct + '%'; c.ht.style.width = pct + '%'; c.em.textContent = st.mode === 'zero' ? (hp > 0 ? '1 HIT' : 'OUT') : hp;
      c.d.dataset.lv = pct > 60 ? 0 : pct > 30 ? 1 : 2;
    }
    if (st.mode === 'bomb') {   // 폭탄 돌리기: 체력 대신 💣 + 남은 심지
      const hb = c.d.querySelector('.hb'); if (hb) hb.style.display = 'none';
      const own = st.bomb && st.bomb.h === i && hp > 0, t = hp <= 0 ? 'OUT' : own ? '💣 ' + st.bomb.f : '';
      if (c.em.textContent !== t) c.em.textContent = t; c.d.style.boxShadow = own ? '0 0 16px #ff6a3d' : ''; c.d.style.borderColor = own ? '#ff6a3d' : '';
    }
    const ordering = st.phase === 'order', cls = (st.turn === i && st.winner === -1 && !ordering ? 'turn ' : '') + (hp <= 0 ? 'dead' : '');
    const brn = phxLit(p, i) && hp > 0; if (brn !== c.brn) { c.brn = brn; c.d.classList.toggle('burn', brn); }
    if (cls !== c.cls) { c.cls = cls; c.d.classList.toggle('turn', cls.includes('turn')); c.d.classList.toggle('dead', cls.includes('dead')); }
    if (c.bo && st.bo) {   // BO5: 이긴 세트 수 (점 + 숫자) · 늘어나면 반짝
      const sc = st.bo.score[i] | 0;
      if (c.sc !== sc) { if (c.sc != null && sc > c.sc) { c.bo.classList.remove('up'); void c.bo.offsetWidth; c.bo.classList.add('up'); } c.sc = sc; c.bo.firstChild.textContent = sc; [...c.bo.lastChild.children].forEach((e, k) => e.classList.toggle('on', k < sc)); c.bo.classList.toggle('mp', sc === st.bo.need - 1); }
    }
    const n = !ordering && st.order ? st.order.indexOf(i) + 1 : 0, t = n > 0 ? String(n) : '';   // 정해진 차례 번호
    if (c.num.textContent !== t) { c.num.textContent = t; c.num.style.display = t ? '' : 'none'; }
  });
}

// ----- 소이탄 불길: 땅 위에서 타오르는 불꽃 (남은 수명이 줄면 약해져요) -----
// ----- 냉각탄: 얼음 바닥 / 얼음 파편 / 얼어붙은 탱크 -----
const iceSeen = new Map();   // 얼음 id → 처음 보인 시각 (처음 나타날 때만 번져 나가는 연출)
FX.frost = [];
function frostBurst(x, y) {   // 착탄: 얼음 파편이 튀고 서리 고리가 퍼져요
  const R = Math.random;
  for (let k = 0; k < 30; k++) FX.frost.push({ x, y: y - 4, vx: (R() - .5) * 11, vy: -(2 + R() * 7), t: 0, l: 34 + R() * 28, s: 3 + R() * 5, r: R() * 6, w: (R() - .5) * .4 });
  FX.frost.push({ ring: true, x, y, t: 0, l: 30 });
  FX.shake = Math.max(FX.shake, 5);
}
function drawDrainFx() {   // 흡혈: 맞은 탱크에서 쏜 탱크로 날아가는 핏빛 구슬
  if (!FX.drain || !FX.drain.length || !st || !st.players) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  FX.drain = FX.drain.filter(f => {
    f.t += FS; if (f.t >= f.l) return false; if (f.t < 0) return true;
    const u = f.t / f.l, e = u * u * (3 - 2 * u), tp = st.players[f.i]; if (!tp) return false;
    const x = f.x0 + (tp.x - f.x0) * e, y = f.y0 + (tp.y - 30 - f.y0) * e - Math.sin(u * Math.PI) * 50, r = 7 * (1 - u * .4);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4); g.addColorStop(0, 'rgba(255,230,235,.95)'); g.addColorStop(.35, 'rgba(255,59,92,.8)'); g.addColorStop(1, 'rgba(255,59,92,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, 7); ctx.fill();
    return true;
  });
  ctx.restore();
}
// ----- 물폭탄: 물 범위(바닥에 퍼진 물 + 돔 + 거품) / 착탄 물보라 -----
const waterSeen = new Map();   // 물 범위 id → 처음 보인 시각 (처음 나타날 때만 번져 나가는 연출)
FX.water = [];
function waterBurst(x, y) {   // 착탄: 물방울이 사방으로 튀고 물결 고리가 퍼져요
  const R = Math.random;
  for (let k = 0; k < 28; k++) FX.water.push({ x, y: y - 4, vx: (R() - .5) * 10, vy: -(2 + R() * 7), t: 0, l: 30 + R() * 26, s: 2 + R() * 4 });
  FX.water.push({ ring: true, x, y, t: 0, l: 30 });
  FX.shake = Math.max(FX.shake, 4);
}
function drawWaterFx() {
  if (!FX.water.length) return;
  ctx.save();
  FX.water = FX.water.filter(f => {
    f.t += FS; if (f.t >= f.l) return false;
    const u = f.t / f.l;
    if (f.ring) { ctx.strokeStyle = `rgba(150,220,255,${.8 * (1 - u)})`; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(f.x, f.y - 3, 20 + u * 130, 6 + u * 34, 0, 0, 7); ctx.stroke(); return true; }
    f.x += f.vx * FS; f.y += f.vy * FS; f.vy += .35 * FS;
    ctx.globalAlpha = Math.min(1, (1 - u) * 1.6); ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, 7);
    ctx.fillStyle = '#9fe0ff'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#e8fbff'; ctx.stroke(); ctx.globalAlpha = 1;
    return true;
  });
  ctx.restore();
}
const ICPT_R = 280;   // 요격 범위 반경(px) — 서버(server.js ICPT_R)와 같아야 해요
const icptFx = [];    // 요격 연출: { x0, y0, x1, y1, ok, t0 }
function drawIntercept(now) {   // 요격 티켓이 설치된 요격탄 탱크: 요격 범위를 은은한 돔 + 돌아가는 점선 + 레이더 스윕으로 보여줘요
  if (!st || !st.players) return;
  st.players.forEach((p, i) => {
    if (!p.on || p.hp <= 0 || p.tank !== 'intercept' || !p.tur) return;
    const cx = p.tur.x, cy = p.tur.y - 10 * TS;
    const IR = p.icr || ICPT_R;
    if (cx + IR < VX0 || cx - IR > VX1) return;
    const pu = .5 + .5 * Math.sin(now / 500 + i), a = now / 700 + i * 2;
    ctx.save();
    const gr = ctx.createRadialGradient(cx, cy, IR * .15, cx, cy, IR);
    gr.addColorStop(0, 'rgba(93,240,180,0)'); gr.addColorStop(.8, `rgba(93,240,180,${.04 + .03 * pu})`); gr.addColorStop(1, `rgba(93,240,180,${.14 + .06 * pu})`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, IR, 0, 7); ctx.fill();
    ctx.setLineDash([18, 14]); ctx.lineDashOffset = -now / 40; ctx.lineWidth = 3; ctx.strokeStyle = `rgba(93,240,180,${.5 + .25 * pu})`;
    ctx.beginPath(); ctx.arc(cx, cy, IR, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(93,240,180,.10)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, IR, a - .55, a); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(p.tur.x, p.tur.y); ctx.scale(TS, TS); ctx.lineJoin = 'round';   // 요격 터렛: 받침 + 둥근 포탑 + 적을 노리듯 흔들리는 포신
    ctx.fillStyle = '#16302b'; ctx.strokeStyle = '#5df0b4'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-11, -6); ctx.lineTo(11, -6); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -6, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(0, -12); ctx.rotate(-Math.PI / 2 + Math.sin(now / 650 + i) * .55);
    ctx.fillStyle = '#5df0b4'; ctx.fillRect(2, -2, 17, 4); ctx.fillStyle = '#e8fff6'; ctx.fillRect(15, -2.6, 5, 5.2); ctx.restore();
    ctx.fillStyle = `rgba(232,255,246,${.55 + .45 * pu})`; ctx.beginPath(); ctx.arc(0, -8, 2.2, 0, 7); ctx.fill();
    ctx.restore();
  });
}
function drawIcptFx(now) {   // 요격 순간: 탱크에서 포탄까지 번쩍이는 줄 + 터지는 고리 (성공=청록 / 실패=주황)
  for (let k = icptFx.length - 1; k >= 0; k--) {
    const f = icptFx[k], u = (now - f.t0) / 450;
    if (u >= 1) { icptFx.splice(k, 1); continue; }
    const c = f.ok ? '93,240,180' : '255,170,90', e = 1 - u, m = Math.min(1, u * 3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${c},${.9 * e})`; ctx.lineWidth = 5 * e + 1;
    ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x0 + (f.x1 - f.x0) * m, f.y0 + (f.y1 - f.y0) * m); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${e})`; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(f.x1, f.y1, (f.ok ? 56 : 28) * u + 8, 0, 7); ctx.lineWidth = 4 * e + .5; ctx.strokeStyle = `rgba(${c},${e})`; ctx.stroke();
    ctx.restore();
  }
}
function drawTankOutline(p, i, deg) {   // 어둠 속 탱크: 검은 바탕 위에 차체·포탑·포신의 테두리 선만 보여요 (색 채움·이름표·장식은 없어요)
  const kind = TK[looksAs(p, i)] ? looksAs(p, i) : 'basic', tp = TPK[kind] || TPK.basic, col = pc(i), a = deg * Math.PI / 180, dir = deg <= 90 ? 1 : -1, T = st.terrain;
  const x0 = Math.max(0, Math.round(p.x - 14 * TS)), x1 = Math.min(W - 1, Math.round(p.x + 14 * TS)), tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(T[x1] - T[x0], x1 - x0)));
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(TS, TS); ctx.rotate(tilt); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.globalAlpha = .9;
  ctx.save(); ctx.scale(dir, 1); ctx.stroke(tp.hull); ctx.stroke(tp.turret); ctx.restore();
  ctx.translate(8 * dir, -19.5); ctx.rotate(-a - tilt); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.restore();
}
// 어둠 영역 그림: 납작한 검은 원 대신, 천천히 소용돌이치는 보랏빛 먹구름
// ① 가장자리를 따라 부드러운 연기 덩어리 여러 개가 일렁이며 경계를 흐리게 · ② 가운데는 탱크가 안 보일 만큼 짙은 어둠
// ③ 안쪽에서 천천히 도는 소용돌이 결 · ④ 경계에서 바깥으로 피어오르는 연기 자락 · ⑤ 떠다니는 보랏빛 불씨
function drawShadowCloud(f, R, fade, now) {
  const t = now / 1000, sd = (f.id || 1) * 7.13;
  ctx.save();
  const gyx = x => (st && st.terrain ? st.terrain[Math.max(0, Math.min(W - 1, Math.round(x)))] : 1e9);
  { // 물폭탄처럼 땅 위쪽만: 땅속으로 들어간 부분은 잘라서, 구름 밑면이 지형을 따라 바닥에 붙어요
    const xa = f.x - R * 1.4, xb = f.x + R * 1.4; ctx.beginPath(); ctx.moveTo(xa, f.y - R * 3);
    for (let x = xa; x <= xb; x += 6) ctx.lineTo(x, gyx(x) + 2);
    ctx.lineTo(xb, f.y - R * 3); ctx.closePath(); ctx.clip();
  }
  const puff = (x, y, r, a, c = '6,2,16') => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(.55, `rgba(${c},${a * .75})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const N = 14;
  for (let k = 0; k < N; k++) {   // ① 가장자리 연기 덩어리 (위치 · 크기가 천천히 숨 쉬듯 바뀌어요)
    const an = k / N * Math.PI * 2 + Math.sin(t * .25 + k + sd) * .12, wob = 1 + .07 * Math.sin(t * .7 + k * 1.9 + sd);
    const rr2 = R * (.66 + .06 * Math.sin(t * .5 + k * 2.3)) * wob, x = f.x + Math.cos(an) * rr2, y = f.y + Math.sin(an) * rr2;
    puff(x, y, R * (.42 + .06 * Math.sin(t * .9 + k)), .82 * fade);
  }
  puff(f.x, f.y, R * .95, .97 * fade);   // ② 가운데 짙은 어둠
  puff(f.x, f.y, R * .7, .9 * fade, '0,0,6');
  ctx.globalCompositeOperation = 'lighter';
  const rim = ctx.createRadialGradient(f.x, f.y, R * .55, f.x, f.y, R * 1.08); rim.addColorStop(0, 'rgba(90,40,170,0)'); rim.addColorStop(.7, `rgba(110,50,200,${.16 * fade})`); rim.addColorStop(1, 'rgba(90,40,170,0)');   // 경계에 은은한 보랏빛
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(f.x, f.y, R * 1.08, 0, 7); ctx.fill();
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {   // ③ 안쪽 소용돌이 결
    const r0 = R * (.28 + k * .17), st0 = t * (.35 - k * .08) * (k % 2 ? -1 : 1) + k * 2 + sd;
    ctx.strokeStyle = `rgba(150,90,255,${(.09 - k * .02) * fade})`; ctx.lineWidth = (10 - k * 2) * Z; ctx.shadowColor = 'rgba(140,80,255,.5)'; ctx.shadowBlur = 14 * Z;
    for (const off of [0, Math.PI]) { ctx.beginPath(); for (let j = 0; j <= 16; j++) { const u = j / 16, an = st0 + off + u * 2.2, rr3 = r0 * (1 + u * .35); j ? ctx.lineTo(f.x + Math.cos(an) * rr3, f.y + Math.sin(an) * rr3) : ctx.moveTo(f.x + Math.cos(an) * rr3, f.y + Math.sin(an) * rr3); } ctx.stroke(); }   // 바깥으로 풀려 나가는 나선
    ctx.shadowBlur = 0;
  }
  for (let k = 0; k < 10; k++) {   // ⑤ 떠다니는 불씨
    const ph = (t * .12 + k * .1 + sd) % 1, an = k * 2.4 + sd + t * .1, rr2 = R * (.2 + .7 * ((k * .37) % 1));
    const x = f.x + Math.cos(an) * rr2, y = f.y + Math.sin(an) * rr2 * .8 - ph * 30 * Z, a = Math.sin(ph * Math.PI) * .7 * fade;
    ctx.fillStyle = `rgba(190,140,255,${a})`; ctx.beginPath(); ctx.arc(x, y, (1.4 + (k % 3) * .7) * Z, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let x = f.x - R * 1.15; x <= f.x + R * 1.15; x += 14 * Z) {   // ⑥ 바닥에 깔려 지형을 타고 번지는 어둠 안개 (땅에 맞닿은 밑면)
    const d = Math.abs(x - f.x) / (R * 1.15); if (d >= 1) continue;
    const gy0 = gyx(x), sw = Math.sin(t * .8 + x / 40 + sd) * 4 * Z;
    const a = (1 - d * d) * .55 * fade; if (gy0 > f.y + R * 1.2) continue;
    const g = ctx.createRadialGradient(x, gy0 - 6 * Z + sw, 0, x, gy0 - 6 * Z + sw, (26 + 10 * (1 - d)) * Z); g.addColorStop(0, `rgba(8,3,20,${a})`); g.addColorStop(1, 'rgba(8,3,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, gy0 - 6 * Z + sw, (26 + 10 * (1 - d)) * Z, 0, 7); ctx.fill();
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';   // 땅 위에 닿은 경계선에 보랏빛 번짐
  ctx.beginPath(); let on = false;
  for (let x = f.x - R; x <= f.x + R; x += 6) { const gy0 = gyx(x); if (Math.hypot(x - f.x, gy0 - f.y) < R) { on ? ctx.lineTo(x, gy0) : ctx.moveTo(x, gy0); on = true; } else on = false; }
  ctx.strokeStyle = `rgba(130,70,230,${.22 * fade})`; ctx.lineWidth = 7 * Z; ctx.shadowColor = 'rgba(140,80,255,.7)'; ctx.shadowBlur = 12 * Z; ctx.stroke(); ctx.restore();
  for (let k = 0; k < 7; k++) {   // ④ 경계에서 위로 피어오르는 연기 자락
    const ph = (t * .18 + k / 7 + sd) % 1, an = -Math.PI / 2 + (k - 3) * .38 + Math.sin(t * .3 + k) * .1;
    const x = f.x + Math.cos(an) * R * (.85 + ph * .25), y = f.y + Math.sin(an) * R * (.85 + ph * .3) - ph * 26 * Z;
    puff(x, y, R * (.16 + ph * .12), .5 * (1 - ph) * fade, '10,4,24');
  }
  ctx.restore();
}
let blind = false;   // 내 탱크가 어둠 영역 안에 있어서 시야가 가려진 상태
const darkSeen = new Map();   // 어둠 영역 id → 처음 보인 시각 (처음 나타날 때만 번져 나가는 연출)
function drawNeonRim() {   // 어둠 속 시야: 지형 채움·배경은 가려지고 윗선 네온 튜브만 남아요 (buildScene의 윗선과 같은 굵기·색)
  if (!TC || !edgePath) return;
  const vx0 = VX0 / K - 20, vx1 = VX1 / K + 20, strokeAll = () => edgePath.forEach(e => { if (e.x1 >= vx0 && e.x0 <= vx1) ctx.stroke(e.p); });
  ctx.save(); ctx.scale(K, K); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  [[30, .04], [18, .07], [10, .12]].forEach(([w, a]) => { ctx.lineWidth = w; ctx.strokeStyle = TC.glow(a); strokeAll(); });   // 번지는 빛
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = 6; ctx.strokeStyle = TC.glow(.35); strokeAll();
  ctx.lineWidth = 3; ctx.strokeStyle = TC.rim; strokeAll();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.95)'; strokeAll();
  ctx.restore();
}
function drawDark(rp, alive) {   // 섀도우 어둠 영역: 밖에서 보면 영역이 검게 칠해지고 그 안의 탱크는 테두리만 보여요 · 영역 안에 들어간 탱크의 주인은 시야가 가려져 화면이 까매지고 지형 윗선 네온 테두리와 자기 탱크만 보여요 (관전 중엔 원래대로)
  blind = false;
  if (!st || !st.dark || !st.dark.length) return;
  const now = performance.now(), mp = me >= 0 && alive[me] && !spectating() ? rp[me] : null;   // 관전 중에는 시야 차단 없이 원래대로 보여요
  let mineIn = false;
  ctx.save();
  st.dark.forEach(f => {
    if (mp && Math.hypot(mp.x - f.x, mp.y - 10 - f.y) < f.r) mineIn = true;
    if (f.x + f.r * 1.3 < VX0 || f.x - f.r * 1.3 > VX1) return;
    if (!darkSeen.has(f.id)) darkSeen.set(f.id, now);
    const g0 = Math.min(1, (now - darkSeen.get(f.id)) / 500), R = Math.max(2, f.r * (1 - Math.pow(1 - g0, 3))), fade = f.left <= 1 ? .6 : 1;
    drawShadowCloud(f, R, fade, now);
  });
  ctx.restore();
  if (mineIn && !isTurn(me)) mineIn = false;   // 상대 차례에는 시야 차단 없이 원래대로 보여요 (내 차례에만 가려져요)
  if (!mineIn) rp.forEach((p, i) => { if (alive[i] && st.dark.some(f => Math.hypot(p.x - f.x, p.y - 10 - f.y) < f.r)) drawTankOutline(p, i, aimVis[i] ?? aims[i]); });   // 밖에서 보면 어둠 속 탱크는 테두리만 보여요
  if (mineIn) {
    blind = true;
    ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(VX0 - 80, VY0 - 80, VX1 - VX0 + 160, VY1 - VY0 + 160); ctx.restore();   // 시야 차단: 지형·다른 탱크·배경이 전부 가려져요
    drawNeonRim();   // 단, 지형 윗선의 네온 테두리만은 보여요
    drawTank(mp, me, aimVis[me] ?? aims[me], isTurn(me)); drawTag(mp, me, isTurn(me));
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `bold ${22 * Z}px sans-serif`; ctx.lineWidth = 5 * Z; ctx.strokeStyle = '#000'; ctx.fillStyle = 'rgba(176,124,255,.95)';
    ctx.strokeText('어둠 속 · 시야 차단', mp.x, mp.y - 110 * Z); ctx.fillText('어둠 속 · 시야 차단', mp.x, mp.y - 110 * Z); ctx.restore();
  }
}
// ===== 🌋 자연재해 연출: 서버가 보낸 재해(ev)를 시간에 맞춰 보여줘요 · 끝나면 서버가 최종 상태를 다시 보내요 =====
let natFx = null;
const NAT_TXT = {
  glitchmap: ['⚠ MAP.EXE 손상', '지형 데이터가 덮어써지고 있어요 · 새 맵으로!'],
  tornado: ['🌪️ 토네이도 발생!', '맵 한가운데 · 안의 탱크는 떠올라 이동 불가 · 지나가는 포탄은 위로 빨려 올라가요'],
  quake: ['🌍 지진!', '땅이 크게 출렁이며 모양이 바뀌어요 · 모두 피해'],
  volcano: ['🌋 화산 분출!', '용암이 흘러내리며 식어 땅이 솟아요 · 용암탄 주의!'],
  meteor: ['☄️ 유성우!', '하늘에서 운석이 떨어져요'],
  tsunami: ['🌊 해일!', '물이 휩쓸고 지나가요 · 휩쓸린 탱크는 옆으로 미끄러져요 · 고인 물속에서는 포탄 50% 불발'],
};
const NAT_LEN = { morph: 1500, glitchmap: 2200, tornado: 2600, quake: 3200, volcano: 6200, meteor: 3600, tsunami: 5200 }, NAT_FLY = { volcano: 700, meteor: 750 };
function natureFx(m) {
  if (anim) { setTimeout(() => natureFx(m), 120); return; }   // 다른 화면에서 아직 포탄이 날아가는 중이면 끝난 뒤에
  if (!st || st.type !== 'state' || (m.gid && m.gid !== curGid)) return;
  const ev = m.ev, now = performance.now();
  natFx = { ev, t0: now, done: new Set(), T0: st.terrain.slice(), parts: [], step: -1 };
  if (ev.k === 'cosmic') { showBanner(ev.title, ev.sub || ''); SFX.nature(ev.list && ev.list.length ? 'meteor' : 'tornado'); if (ev.cos) st.cos = ev.cos; if (ev.spawn) (FX.cosSpawn = FX.cosSpawn || []).push({ ...ev.spawn, t0: now + (ev.spawn.t || 0) }); }
  else if (ev.k === 'morph') { bossCall('🌀', '지형 변화', '땅이 꿈틀거려요', '#c78bff', false); SFX.nature('quake'); }   // 매 차례라서 큰 배너 대신 작은 리본
  else { showBanner(...NAT_TXT[ev.k]); SFX.nature(ev.k === 'glitchmap' ? 'glitch' : ev.k); }
  if (ev.k !== 'morph') FX.flash = Math.max(FX.flash, .25);
  if (ev.k === 'tornado') {   // 바로 생겨나요 (생겨나는 연출은 drawTornado 가 해요)
    st.tor = (st.tor || []).filter(z => z.by >= 0).concat([{ id: 'nat' + ev.n, x: ev.x, y: st.terrain[ev.x], r: ev.r, left: ev.turns, by: -1 }]);
    (ev.lift || []).forEach(i => { const q = st.players[i]; if (q && q.on) { const h = ev.liftH || 70; q.lift = h; q.y = st.terrain[q.x] - h; } });
  }
  ui();
}
function natFocus() {   // 카메라가 비출 곳: 재해마다 한 곳만 정해서 천천히 옮겨 가요 (예전엔 착탄 지점마다 휙휙 옮겨 다녀서 어지러웠어요)
  const f = natFx, ev = f.ev;
  if (f.focus !== undefined) return f.focus;
  let r = null;
  if (ev.k === 'cosmic') { const it = (ev.list && ev.list[0]) || ev.spawn; r = it ? [it.x, Math.min(it.y, st.terrain[clamp(Math.round(it.x), 0, W - 1)]) - 120] : null; }
  else if (ev.k === 'tornado') r = [ev.x, st.terrain[ev.x] - 200];             // 깔때기 가운데
  else if (ev.k === 'volcano') r = [ev.v[0], ev.v[1] - 140];              // 분화구 (용암탄이 떨어지는 곳마다 따라가지 않아요)
  else if (ev.k === 'meteor' && ev.list && ev.list.length) { const xs = ev.list.map(b => b.x); r = [(Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...ev.list.map(b => b.y)) - 60]; }   // 운석이 떨어지는 범위 한가운데
  // 지진 · 해일: 지금 보던 화면 그대로 (해일은 물이 화면을 지나가요)
  return (f.focus = r);
}
function natCrater(cx, cy, rad) {   // 서버와 같은 구덩이 (최종 지형은 끝난 뒤 서버 상태로 맞춰요)
  const T = st.terrain.slice();
  for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(W - 1, Math.ceil(cx + rad)); x++) { const dy = Math.sqrt(Math.max(0, rad * rad - (x - cx) ** 2)); if (T[x] <= cy + dy) T[x] = Math.min(H, Math.round(cy + dy)); }
  st.terrain = T;
  st.players.forEach(q => { if (q && q.on && Math.abs(q.x - cx) <= rad + 2) q.y = T[q.x] - (q.lift || 0); });   // 발밑이 파이면 내려앉아요
}
function natRaise(T, cx, R, h) {   // 서버와 같은 '용암이 굳어 쌓이는' 모양
  const top = Math.round(H * .14);
  for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, Math.ceil(cx + R)); x++) { const u = Math.abs(x - cx) / R; if (u < 1) T[x] = Math.max(top, Math.round(T[x] - h * Math.pow(1 - u * u, 1.6))); }
}
const LAVA = { R: 46, H: 30, rise: 420 };   // 용암탄 언덕 · 흘러온 용암이 다 쌓이기까지(ms)
function lavaThick(ev, el) {   // 지금 시각의 칸별 용암 두께 (도착한 칸부터 차오르고, 칸 사이는 부드럽게)
  const out = [];
  for (const [x, th, t] of ev.flow) { const u = Math.min(1, (el - t) / LAVA.rise); if (u > 0) out.push([x, th * u * (2 - u), t]); }
  return out;
}
function natLavaTerrain(f, el) {   // 지금 시각의 지형: 원래 땅 + 흘러내려 쌓인 용암 + 떨어진 용암탄 언덕
  const ev = f.ev, T = f.T0.slice(), top = Math.round(H * .14), L = lavaThick(ev, el);
  for (let k = 0; k < L.length; k++) {
    const [x, th] = L[k], nx = L[k + 1], hw = nx && nx[0] - x <= 6 ? nx[0] - x : 2.5;
    for (let xx = Math.round(x - 2.5); xx < Math.round(x + hw); xx++) { if (xx < 0 || xx >= W) continue; const u = nx && nx[0] - x <= 6 ? Math.max(0, (xx - x) / (nx[0] - x)) : 0, t2 = nx && u > 0 ? th * (1 - u) + nx[1] * u : th; T[xx] = Math.max(top, Math.round(f.T0[xx] - t2)); }
  }
  ev.bombs.forEach(b => { if (el >= b.t) natRaise(T, b.x, LAVA.R, LAVA.H); });
  return T;
}
function natHits(hits) {
  (hits || []).forEach(h => {
    const q = st.players[h.i]; if (!q) return;
    if (h.d > 0) FX.floats.push({ x: q.x, y: q.y - 120, t: 0, txt: '-' + h.d, big: h.d >= 20 });
    const was = q.hp; q.hp = h.hp;
    if (was > 0 && h.hp <= 0) killTank(h.i, st); else if (h.d > 0) SFX.clang(q.x, h.d);
  });
  ui();
}
function natStep(now) {   // 시간에 맞춰 착탄 · 지형 변화
  const f = natFx; if (!f) return;
  const ev = f.ev, el = now - f.t0;
  if (ev.k === 'glitchmap') {   // ⚠ 가장 심하게 지지직거릴 때 맵이 통째로 바뀌어요
    if (el < 2000) FX.shake = Math.max(FX.shake, 2 + 4 * Math.max(0, 1 - Math.abs(el - 1100) / 900));
    if (el > 1100 && f.step < 0) {
      f.step = 1; const T = ev.terr.slice(), yAt = x => T[clamp(Math.round(x), 0, W - 1)];
      st.map = ev.map; st.terrain = T; st.pools = [];
      st.players.forEach(q => { if (q && q.on) q.y = T[q.x] - (q.lift || 0); });
      ['fires', 'ice', 'water', 'tor'].forEach(k => (st[k] || []).forEach(z => { z.y = yAt(z.x); }));
      FX.flash = Math.max(FX.flash, .55);
    }
  }
  if (ev.k === 'morph') {   // 🌀 땅이 몇 번에 나눠 꿈틀거리며 새 모양으로 (배경을 매 프레임 다시 그리지 않게 8단계로)
    const S = 8, k = Math.min(S, Math.floor(el / 130) + 1);
    if (el < 1200) FX.shake = Math.max(FX.shake, 2.2);
    if (k > f.step) {
      f.step = k; const u = k / S, e = u * u * (3 - 2 * u), A = f.T0, B = ev.terr, T = new Array(W);
      for (let x = 0; x < W; x++) T[x] = Math.round(A[x] + (B[x] - A[x]) * e + (k < S ? Math.sin(x / 90 + k * 1.3) * 14 * Math.sin(u * Math.PI) : 0));
      st.terrain = T; st.pools = []; const yAt = x => T[clamp(Math.round(x), 0, W - 1)];
      st.players.forEach(q => { if (q && q.on) q.y = T[q.x] - (q.lift || 0); });
      ['fires', 'ice', 'water', 'tor'].forEach(kk => (st[kk] || []).forEach(z => { z.y = yAt(z.x); }));
      for (let j = 0; j < 10; j++) { const x = Math.random() * W; f.parts.push({ x, y: T[Math.round(x)] - 2, vx: (Math.random() - .5) * 1.6, vy: -1 - Math.random() * 2, t: 0, life: 40 + Math.random() * 30, r: 6 + Math.random() * 9, dust: true }); }
    }
  }
  if (ev.k === 'quake') {
    if (el < 2600) FX.shake = Math.max(FX.shake, 6 * Math.sin(Math.min(1, el / 2600) * Math.PI) + 1.5);   // 흔들림은 은은하게
    if (el < 2600 && Math.random() < .5) { const x = Math.random() * W; f.parts.push({ x, y: st.terrain[Math.round(x)] - 2, vx: (Math.random() - .5) * 2, vy: -1 - Math.random() * 2, t: 0, life: 45 + Math.random() * 30, r: 6 + Math.random() * 10, dust: true }); }   // 흔들리는 동안 흙먼지
    if (el > 1100 && f.step < 0) {   // 가장 세게 흔들릴 때 땅 모양을 한 번에 바꿔요 (배경을 한 번만 다시 그려서 끊김이 없어요 · 예전엔 12번 다시 그려 휴대폰에서 버벅였어요)
      f.step = 1; const T = ev.terr.slice();
      st.terrain = T; if (ev.poolsAfter) st.pools = ev.poolsAfter; st.players.forEach(q => { if (q && q.on) q.y = T[q.x] - (q.lift || 0); });
      for (let j = 0; j < 46; j++) { const x = Math.random() * W; f.parts.push({ x, y: T[Math.round(x)] - 2, vx: (Math.random() - .5) * 2.4, vy: -1 - Math.random() * 3, t: 0, life: 55 + Math.random() * 40, r: 9 + Math.random() * 16, dust: true }); }   // 흙먼지가 확 일어 바뀌는 순간을 덮어요
    }
    if (el > 1250 && !f.done.has('hit')) { f.done.add('hit'); natHits(ev.hits); }
  }
  if (ev.k === 'volcano') {
    const E = ev.erupt || 800, vx = ev.v[0], vy = () => (f.T || st.terrain)[vx], CM = E + 3900;   // CM: 용암이 다 쌓인 뒤 지형을 한 번에 확정
    if (el < E) FX.shake = Math.max(FX.shake, .8 + 2.2 * el / E);   // 우르릉: 점점 세게 흔들리다가
    else if (el < E + 400) FX.shake = Math.max(FX.shake, 6);       // 쾅! 분출
    else if (el < E + 2400) FX.shake = Math.max(FX.shake, 1.2 * (1 - (el - E - 400) / 2000) + .3);
    if (el >= E && !f.done.has('erupt')) { f.done.add('erupt'); FX.flash = Math.max(FX.flash, .45); spawnBoom(vx, vy() - 10, 1.3); SFX.boom(vx, 1.4);
      for (let j = 0; j < 40; j++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.1, sp = 6 + Math.random() * 10; f.parts.push({ x: vx, y: vy() - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 50 + Math.random() * 40, r: 2 + Math.random() * 3.5, lava: true }); } }
    const key = Math.floor(el / 60) + ':' + ev.bombs.filter(b => el >= b.t).length;   // 용암이 흘러가는 동안 조금씩 · 용암탄이 떨어질 때마다 지형을 새로
    if (key !== f.lkey && !f.cm) { f.lkey = key; const T = natLavaTerrain(f, el); f.T = T; st.players.forEach(q => { if (q && q.on) q.y = T[q.x] - (q.lift || 0); }); }   // 흐르는 동안은 용암을 위에 덧그리기만 해요 (배경은 그대로 → 끊김 없음)
    if (el >= CM && !f.cm) { f.cm = el; const T = natLavaTerrain(f, el); f.T = T; st.terrain = T; if (ev.poolsAfter) st.pools = ev.poolsAfter; st.players.forEach(q => { if (q && q.on) q.y = T[q.x] - (q.lift || 0); }); }   // 다 굳으면 지형을 한 번만 바꿔요
    (ev.flowHits || []).forEach((h, j) => { if (el >= (h.t || E + 500) && !f.done.has('fh' + j)) { f.done.add('fh' + j); natHits([h]); const q = st.players[h.i]; if (q) for (let k = 0; k < 10; k++) f.parts.push({ x: q.x + (Math.random() - .5) * 30, y: q.y, vx: (Math.random() - .5) * 3, vy: -2 - Math.random() * 3, t: 0, life: 30 + Math.random() * 20, r: 2 + Math.random() * 2, lava: true }); } });
    const act = el < E ? 0 : Math.max(0, 1 - (el - E) / 3200);   // 분출 세기: 처음이 가장 세고 점점 잦아들어요
    if (Math.random() < act * 1.2) for (let j = 0; j < 1 + 3 * act; j++) { const a = -Math.PI / 2 + (Math.random() - .5) * (.5 + .6 * act), sp = 3 + Math.random() * 8 * act + 2; f.parts.push({ x: vx + (Math.random() - .5) * 10, y: vy() - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 36 + Math.random() * 30, r: 1.6 + Math.random() * 3, lava: true }); }   // 분화구에서 솟는 용암 분수
    if (el < E + 4200 && Math.random() < (el < E ? .25 : .6)) { const w = (st.wind || 0) / 40; f.parts.push({ x: vx + (Math.random() - .5) * 30, y: vy() - 20, vx: w + (Math.random() - .5) * 1.2, vy: (el < E ? -1 : -2.6) - Math.random() * 1.5, t: 0, life: 150 + Math.random() * 70, r: (el < E ? 10 : 20) + Math.random() * 22, smoke: true }); }   // 연기·화산재 기둥 (바람 따라 기울어요)
  }
  if (ev.k === 'tsunami') {
    (ev.hits || []).forEach((h, j) => {
      const q = st.players[h.i]; if (!q) return;
      if (el >= h.t && !f.done.has('h' + j)) { f.done.add('h' + j); natHits([h]); FX.shake = Math.max(FX.shake, 3); }
      const dur = 450 + Math.abs(h.x1 - h.x0) * 2.4;   // 물살에 실려 옆으로 미끄러져요: 처음엔 물살만큼 빠르게, 점점 느려지며 멈춰요
      if (el >= h.t && el < h.t + dur) {
        const u = (el - h.t) / dur, e = 1 - Math.pow(1 - u, 2.4), x = clamp(Math.round(h.x0 + (h.x1 - h.x0) * e), 0, W - 1);
        q.x = x; q.y = st.terrain[x] - (q.lift || 0);
        if (Math.random() < 1 - u) for (let k = 0; k < 2; k++) f.parts.push({ x: x - ev.dir * (14 + Math.random() * 10), y: q.y - 4, vx: ev.dir * (1 + Math.random() * 2) * (1 - u) - ev.dir * .5, vy: -1.5 - Math.random() * 2.5 * (1 - u), t: 0, life: 18 + Math.random() * 14, r: 1.2 + Math.random() * 2, spray: true });   // 미끄러지는 탱크 뒤로 물보라
      } else if (el >= h.t + dur && q.x !== h.x1) { q.x = h.x1; q.y = st.terrain[h.x1] - (q.lift || 0); }
    });
    if (el > ev.t0 + 300 && el < ev.t0 + ev.ms) FX.shake = Math.max(FX.shake, 1);
    if (!f.done.has('pool')) { f.done.add('pool'); st.pools = (ev.pools || []).map(z => ({ ...z })); (st.pools || []).forEach(z => poolSeen.set(z.id, performance.now())); }   // 웅덩이는 해일이 지나간 자리부터 보여요 (drawPools)
  }
  const L = ev.k === 'volcano' ? ev.bombs : ev.k === 'meteor' || ev.k === 'cosmic' ? ev.list : null;
  if (L) L.forEach((b, j) => {
    if (el < b.t || f.done.has(j)) return; f.done.add(j);
    const big = ev.k === 'meteor' || ev.k === 'cosmic';
    if (b.style === 'orbital' || b.style === 'comet') { FX.flash = Math.max(FX.flash, .4); spawnBoom(b.x, b.y, b.style === 'comet' ? 2.2 : 1.8); SFX.boom(b.x, 1.8); }
    spawnBoom(b.x, b.y, big ? 1.5 : .6); SFX.boom(b.x, big ? 1.5 : .7); FX.shake = Math.max(FX.shake, big ? 7 : 3.5);
    if (big) natCrater(b.x, b.y, b.style === 'comet' ? 115 : b.style === 'orbital' ? 72 : 55); natHits(b.hits);   // 운석은 구덩이 · 용암탄은 그 자리에 굳어 언덕 (지형은 위에서 쌓아요)
    for (let q = 0; q < (big ? 26 : 14); q++) { const a = -Math.PI * Math.random(), sp = 3 + Math.random() * 6; f.parts.push({ x: b.x, y: b.y - 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, t: 0, life: 40 + Math.random() * 30, r: 2 + Math.random() * 3, lava: !big, ember: big }); }
  });
  if (L) L.forEach((b, j) => { const fly = NAT_FLY[ev.k]; if (el >= b.t - fly && !f.done.has('w' + j)) { f.done.add('w' + j); if (ev.k === 'meteor') SFX.whistle(b.x, fly / 1000); } });
  if ((el > (ev.k === 'volcano' ? 8400 : (ev.ms || NAT_LEN[ev.k]) + 900) && !f.parts.length) || el > (ev.k === 'volcano' ? 8400 : (ev.ms || NAT_LEN[ev.k]) + 900) + 4000) { natFx = null; ui(); }   // 입자가 남아 있어도 4초 넘게 끌지 않아요 (예전엔 지진 흙먼지가 계속 생겨 재해 화면(줌 아웃)이 안 끝났어요)   // 화산은 용암이 다 식을 때까지
}
const natTorSeen = new Map();
function drawNatTornado(z, now, front) {   // 🌪️ 재해 토네이도: 땅에서 맵 높이의 절반까지 솟은 깔때기 · 위에는 먹구름 · 소용돌이 띠가 빙글빙글 올라가요 (서버 torPush 와 같은 모양)
  if (!natTorSeen.has(z.id)) natTorSeen.set(z.id, now);
  const g0 = Math.min(1, (now - natTorSeen.get(z.id)) / 900), ease = 1 - Math.pow(1 - g0, 3), fade = (z.left <= 1 ? .6 : 1) * ease;
  const gy = st.terrain[clamp(Math.round(z.x), 0, W - 1)], top = gy - H * .5, Ht = (gy - top) * ease, N = 22;
  const wAt = u => z.r * (.3 + 1.5 * Math.pow(u, 1.5)), cx = u => z.x + Math.sin(now / 700 + u * 4) * z.r * .18 * u;
  ctx.save();
  if (!front) {
    const gr = ctx.createLinearGradient(0, gy - Ht, 0, gy); gr.addColorStop(0, `rgba(70,80,100,${.42 * fade})`); gr.addColorStop(.6, `rgba(150,160,180,${.2 * fade})`); gr.addColorStop(1, `rgba(190,180,160,${.28 * fade})`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx(0) - wAt(0), gy);
    for (let k = 1; k <= N; k++) { const u = k / N; ctx.lineTo(cx(u) - wAt(u), gy - u * Ht); }
    for (let k = N; k >= 0; k--) { const u = k / N; ctx.lineTo(cx(u) + wAt(u), gy - u * Ht); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(30,34,48,${.55 * fade})`; ctx.beginPath(); ctx.ellipse(cx(1), gy - Ht, wAt(1) * 1.5, 60, 0, 0, 7); ctx.fill();   // 먹구름
    ctx.fillStyle = `rgba(170,150,120,${.25 * fade})`; ctx.beginPath(); ctx.ellipse(z.x, gy - 6, z.r * 1.1 * ease, 22, 0, 0, 7); ctx.fill();   // 바닥 흙먼지
  }
  ctx.lineCap = 'round';
  for (let k = 0; k < 14; k++) {   // 소용돌이 띠 (뒤쪽 반은 탱크 뒤, 앞쪽 반은 탱크 앞)
    const u = ((k / 14) + now / 3800) % 1, y = gy - u * Ht, w = wAt(u), c = cx(u), a = .5 * fade * Math.sin(u * Math.PI) + .08;
    ctx.strokeStyle = `rgba(225,232,245,${a})`; ctx.lineWidth = (2 + 3 * u) * Z;
    const ph = now / 260 + k;
    ctx.beginPath(); ctx.ellipse(c, y, w, w * .14, 0, front ? 0 + ph % .6 : Math.PI + ph % .6, front ? Math.PI - .4 : Math.PI * 2 - .4); ctx.stroke();
  }
  ctx.restore();
}
function natLavaSkin(f, el, now) {   // 흘러내린 용암: 픽셀 칸 대신 한 덩어리 매끈한 용암 띠로 그려요 · 갓 도착하면 노랗게 이글이글 → 주황 → 검붉은 껍질(틈새로 붉은 빛) → 땅 색으로 식어요
  const ev = f.ev, T = f.T || st.terrain, B = f.T0, fadeAll = f.cm ? Math.max(0, 1 - (el - f.cm) / 1600) : 1;   // 지형을 확정하기 전엔 용암이 땅 대신 보이고, 확정한 뒤 천천히 식어 사라져요
  if (fadeAll <= 0) return;
  const col = (a, alpha) => { const u = Math.min(1, Math.max(0, a) / 2000); return `rgba(${(255 - 150 * u) | 0},${Math.max(14, 205 - 180 * u) | 0},${Math.max(10, 80 - 66 * u) | 0},${alpha})`; };
  const tY = x => T[clamp(Math.round(x), 0, W - 1)];
  // 1) 이어진 칸끼리 한 줄(run)로 묶어요
  const runs = []; let cur = null;
  for (const c of ev.flow) {
    const x = c[0]; if (x < VX0 - 40 || x > VX1 + 40 || el - c[2] < 0) { cur = null; continue; }
    if (!cur || x - cur[cur.length - 1][0] > 6.5) runs.push(cur = []);
    cur.push(c);
  }
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  runs.forEach(R => {
    const x0 = R[0][0] - 2.5, x1 = R[R.length - 1][0] + 2.5, top = R.map(([x]) => [x, tY(x) - .5]);
    const bot = R.map(([x, th]) => { const xi = clamp(Math.round(x), 0, W - 1); return [x, Math.min(B[xi] + 2, tY(x) + th + 3)]; });
    // 가로 그라데이션: 칸마다 식은 정도에 맞는 색 (색 정지점은 최대 40개)
    const g = ctx.createLinearGradient(x0, 0, x1, 0), gt = ctx.createLinearGradient(x0, 0, x1, 0), stp = Math.max(1, Math.ceil(R.length / 40));
    for (let k = 0; k < R.length; k += stp) { const [x, , t] = R[k], a = el - t, o = clamp((x - x0) / Math.max(1, x1 - x0), 0, 1), hot = Math.max(0, 1 - a / 900);
      g.addColorStop(o, col(a, .95 * fadeAll)); gt.addColorStop(o, `rgba(255,${(200 + 40 * hot) | 0},${(90 + 60 * hot) | 0},${(.25 + .6 * hot) * fadeAll})`); }
    // 몸통: 위는 새 땅 표면을 부드러운 곡선으로, 아래는 원래 땅 · 양 끝은 둥글게 모여요
    ctx.beginPath(); ctx.moveTo(x0, tY(x0));
    for (let k = 0; k < top.length - 1; k++) { const a = top[k], b = top[k + 1]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    ctx.lineTo(top[top.length - 1][0], top[top.length - 1][1]); ctx.lineTo(x1, tY(x1));
    for (let k = bot.length - 1; k >= 0; k--) ctx.lineTo(bot[k][0], bot[k][1]);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    // 윗면 빛: 뜨거운 곳일수록 밝게 번져요
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = gt; ctx.lineWidth = 3.2;
    ctx.beginPath(); top.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    // 흐르는 앞머리: 아직 뜨거운 칸 몇 곳에 부드러운 빛무리
    for (let k = 0; k < R.length; k += 4) { const [x, , t] = R[k], hot = Math.max(0, 1 - (el - t) / 700); if (hot <= .05) continue;
      const y = tY(x), rg = ctx.createRadialGradient(x, y, 0, x, y, 16); rg.addColorStop(0, `rgba(255,200,90,${.45 * hot * fadeAll})`); rg.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); }
    // 식어 가는 껍질: 갈라진 틈 사이로 붉은 빛이 일렁여요 (매끈한 짧은 곡선)
    ctx.lineWidth = 1.3;
    for (let k = 2; k < R.length - 2; k += 5) { const [x, th, t] = R[k], a = el - t; if (a < 700) continue;
      const fl = .5 + .5 * Math.sin(now / 260 + x * .7), y = tY(x) + Math.min(th, 12) * .45, w = 6 + (k % 3) * 3;
      ctx.strokeStyle = `rgba(255,${(90 + 60 * fl) | 0},30,${.55 * fl * fadeAll * Math.min(1, (3400 - a) / 900 + .3)})`;
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + 3 * Math.sin(x), x + w, y - 1); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
  });
  // 2) 떨어진 용암탄 언덕: 매끈한 반달 모양
  ev.bombs.forEach(b => {
    const a = el - b.t; if (a < 0 || b.x + LAVA.R < VX0 || b.x - LAVA.R > VX1) return;
    const grow = Math.min(1, a / 300), xa = Math.max(0, b.x - LAVA.R), xb = Math.min(W - 1, b.x + LAVA.R);
    ctx.beginPath();
    for (let x = xa; x <= xb; x += 3) ctx.lineTo(x, tY(x) - .5);
    for (let x = xb; x >= xa; x -= 3) { const u = Math.abs(x - b.x) / LAVA.R, th = u < 1 ? LAVA.H * Math.pow(1 - u * u, 1.6) * grow : 0; ctx.lineTo(x, tY(x) + th + 2); }
    ctx.closePath();
    const rg = ctx.createRadialGradient(b.x, tY(b.x), 0, b.x, tY(b.x), LAVA.R); rg.addColorStop(0, col(a, .95 * fadeAll)); rg.addColorStop(1, col(a + 900, .9 * fadeAll));
    ctx.fillStyle = rg; ctx.fill();
    const hot = Math.max(0, 1 - a / 900); if (hot > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,210,110,${.6 * hot * fadeAll})`; ctx.lineWidth = 2.6; ctx.beginPath(); for (let x = xa; x <= xb; x += 3) x === xa ? ctx.moveTo(x, tY(x) - .5) : ctx.lineTo(x, tY(x) - .5); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
  });
  ctx.restore();
}
const waveFront = (ev, el) => { const u = (el - ev.t0) / ev.ms; return ev.dir > 0 ? -200 + u * (W + 400) : W + 200 - u * (W + 400); };   // 🌊 물마루 위치 (맵 밖에서 들어와 반대편 밖으로 나가요)
const poolAt = q => !!q && !(q.lift > 0) && (st.pools || []).some(z => q.x >= z.x0 && q.x <= z.x1 && st.terrain[q.x] > z.y + 4);
const poolSeen = new Map(), poolDisp = new Map();
function paintWater(cols, fade, seed, now, o = {}) {   // 물폭탄 물과 같은 그림: 깊이 그라데이션 몸통 · 흐르는 물결 줄 · 코스틱 빛무늬 · 바닥에서 솟는 거품 · 반짝이는 수면 테두리 · 튀는 물방울 · 젖은 땅 물막
  const segs = []; let cur = null;   // cols: [{x, top, bot, ok, gr}] (6px 간격) · 물이 있는 구간끼리 따로 그려요
  cols.forEach(c => { if (c.ok) { if (!cur) segs.push(cur = []); cur.push(c); } else cur = null; });
  if (!segs.length) return;
  let yMin = Infinity, yMax = -Infinity; cols.forEach(c => { if (c.ok) { yMin = Math.min(yMin, c.top); yMax = Math.max(yMax, c.bot); } });
  const region = () => { ctx.beginPath(); segs.forEach(sg => { if (sg.length < 2) return; sg.forEach((c, k) => k ? ctx.lineTo(c.x, c.top) : ctx.moveTo(c.x, c.top)); for (let k = sg.length - 1; k >= 0; k--) ctx.lineTo(sg[k].x, sg[k].bot); ctx.closePath(); }); };
  const rim = fn => { ctx.beginPath(); segs.forEach(sg => sg.forEach((c, k) => k ? ctx.lineTo(c.x, c.top) : ctx.moveTo(c.x, c.top))); fn(); };
  const deep = Math.max(40, Math.min(220, yMax - yMin));
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 1) 몸통: 아래로 갈수록 진한 파랑
  const body = ctx.createLinearGradient(0, yMin, 0, yMin + deep);
  body.addColorStop(0, `rgba(150,225,255,${.32 * fade})`); body.addColorStop(.5, `rgba(60,160,240,${.46 * fade})`); body.addColorStop(1, `rgba(20,90,200,${.66 * fade})`);
  region(); ctx.fillStyle = body; ctx.fill();
  ctx.save(); region(); ctx.clip();
  const xa = cols[0].x, xb = cols[cols.length - 1].x;
  // 2) 수면 아래 은은한 빛
  const gl = ctx.createLinearGradient(0, yMin, 0, yMin + deep * .6); gl.addColorStop(0, `rgba(210,245,255,${.28 * fade})`); gl.addColorStop(1, 'rgba(210,245,255,0)');
  ctx.fillStyle = gl; ctx.fillRect(xa, yMin - 10, xb - xa, deep * .6 + 10);
  // 3) 가로로 흐르는 물결 줄 (물 안에서만 보여요)
  ctx.lineWidth = 2;
  for (let n = 0; n < 9; n++) {
    const yy = yMin + 10 + n * 16; if (yy > yMax) break;
    ctx.beginPath(); for (let x = xa; x <= xb; x += 8) { const y = yy + Math.sin(now / 500 + x / 20 + n * 1.7 + seed) * 3; x === xa ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.strokeStyle = `rgba(215,245,255,${Math.max(.05, .2 - n * .02) * fade})`; ctx.stroke();
  }
  // 4) 물속 빛무늬(코스틱)
  ctx.globalCompositeOperation = 'lighter';
  const okc = cols.filter(c => c.ok && c.bot - c.top > 8), nC = Math.min(40, Math.ceil(okc.length / 4));
  for (let k = 0; k < nC; k++) {
    const c = okc[Math.floor(((k * 37 + seed * 11) % 100) / 100 * okc.length)]; if (!c) continue;
    const v = ((k * 61 + seed * 7) % 100) / 100, x = c.x + Math.sin(now / 700 + k) * 6, y = c.top + 6 + (c.bot - c.top - 10) * v, tw = .5 + .5 * Math.sin(now / 380 + k * 2.1);
    ctx.fillStyle = `rgba(190,240,255,${.16 * tw * fade})`; ctx.beginPath(); ctx.ellipse(x, y, 14 + 8 * tw, 4 + 2 * tw, Math.sin(k) * .5, 0, 7); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // 5) 바닥에서 솟는 거품
  const deepC = okc.filter(c => c.bot - c.top > 14), nB = Math.min(36, Math.ceil(deepC.length / 3));
  for (let k = 0; k < nB; k++) {
    const c = deepC[Math.floor(((k * 53 + seed * 31) % 100) / 100 * deepC.length)]; if (!c) continue;
    const u = (now / 2600 + k / nB) % 1, depth = c.bot - c.top, bx = c.x + Math.sin(u * 9 + k) * 5, br = 2 + (k % 4), by = c.bot - 4 - u * depth * .9;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.strokeStyle = `rgba(230,250,255,${(1 - u) * .9 * fade})`; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${(1 - u) * .5 * fade})`; ctx.beginPath(); ctx.arc(bx - br * .3, by - br * .3, br * .28, 0, 7); ctx.fill();
  }
  ctx.restore();
  // 6) 수면 테두리: 밝은 선 + 흐르는 하이라이트 + 튀는 물방울
  rim(() => { ctx.strokeStyle = `rgba(200,242,255,${.95 * fade})`; ctx.lineWidth = 3; ctx.stroke(); });
  rim(() => { ctx.setLineDash([22, 30]); ctx.lineDashOffset = -now / 30 * (o.dir || 1); ctx.strokeStyle = `rgba(255,255,255,${.85 * fade})`; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); });
  const nD = Math.min(16, Math.ceil(okc.length / 10));
  for (let k = 0; k < nD; k++) {
    const u = (now / 1500 + k / nD) % 1, c = okc[Math.floor(((k * 43 + seed * 17) % 100) / 100 * okc.length)]; if (!c) continue;
    ctx.beginPath(); ctx.arc(c.x, c.top - Math.sin(u * Math.PI) * 16, 2.2 * (1 - u) + .6, 0, 7); ctx.fillStyle = `rgba(215,245,255,${(1 - u) * .85 * fade})`; ctx.fill();
  }
  // 7) 물에 잠긴 땅을 덮은 물막 (출렁여요)
  ctx.beginPath();
  segs.forEach(sg => { let open = false; sg.forEach(c => { if (Math.abs(c.bot - c.gr) < 3) { const y = c.gr - 1 + Math.sin(now / 260 + c.x / 24) * 1.4; open ? ctx.lineTo(c.x, y) : ctx.moveTo(c.x, y); open = true; } else open = false; }); });
  ctx.strokeStyle = `rgba(60,150,235,${.45 * fade})`; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = `rgba(200,244,255,${.8 * fade})`; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
function drawPools(now) {   // 🌊 해일이 남긴 웅덩이: 물폭탄 물처럼 출렁이며 파인 땅만 채워요 · 해일이 지나간 자리부터 보이고, 물이 빠질 때 남아요 · 탱크 앞에 반투명하게 그려서 잠긴 것처럼
  if (!st || !st.pools || !st.pools.length) return;
  const T = st.terrain, f = natFx && natFx.ev.k === 'tsunami' ? natFx : null, fx = f ? waveFront(f.ev, now - f.t0) : null, d = f ? f.ev.dir : 1;
  st.pools.forEach((z, zi) => {
    if (z.x1 < VX0 - 20 || z.x0 > VX1 + 20) return;
    if (!poolSeen.has(z.id)) poolSeen.set(z.id, now);
    const g0 = Math.max(0, Math.min(1, (now - poolSeen.get(z.id)) / 700)), ease = 1 - Math.pow(1 - g0, 3), fade = (z.left <= 1 ? .55 : 1);
    let bot = z.y; for (let x = z.x0; x <= z.x1; x += 6) bot = Math.max(bot, T[x]);
    const pd = poolDisp.get(z.id) || { y: z.y }; pd.y += (z.y - pd.y) * .08; if (Math.abs(z.y - pd.y) < .3) pd.y = z.y; poolDisp.set(z.id, pd);   // 수면 높이가 바뀌면 천천히 차오르거나 빠져요
    const lvl = f ? z.y : bot - (bot - pd.y) * ease;   // 해일과 함께 생기면 바로 가득 · 나중에 보이면 바닥에서 차올라요
    const cols = [];
    for (let x = z.x0; x <= z.x1; x += 6) {
      if (fx != null && (fx - x) * d < 0) { cols.push({ x, top: 0, bot: 0, ok: false, gr: T[x] }); continue; }   // 아직 해일이 안 닿은 곳
      const top = lvl + Math.sin(now / 420 + x / 55 + zi) * 2.4 + Math.sin(now / 230 + x / 27) * 1.2, gr = T[x] - 1;
      cols.push({ x, top, bot: Math.max(top, gr), ok: gr - top > 1.5, gr });
    }
    paintWater(cols, fade, z.id, now);
  });
}
function drawTsunami(f, el, now) {   // 🌊 해일: 맵 밖에서 큰 물마루가 밀려와 땅 위를 덮으며 지나가요 (지나간 자리는 물이 빠지며 얇아져요)
  const ev = f.ev, fx = waveFront(ev, el), T = st.terrain, d = ev.dir, CREST = 230, BACK = 1500;
  if (el < ev.t0 - 200 || el > ev.t0 + ev.ms + 1200) return;
  const out = Math.max(0, (el - ev.t0 - ev.ms) / 1200);   // 다 지나간 뒤 남은 물이 빠지는 정도
  const hAt = x => {   // 땅 위 물 높이
    const b = (fx - x) * d;   // 물마루 뒤로 얼마나 떨어졌나 (양수 = 이미 지나감)
    const PK = 70, FR = 150;   // 물마루 꼭대기는 앞머리에서 PK 만큼 뒤 · 앞면은 FR 만큼 앞까지 둥글게 내려와요
    if (b < -FR) return 0;
    const back = Math.max(0, 1 - b / BACK);
    if (b < PK) { const u = (PK - b) / (PK + FR); return CREST * (1 - u * u * (3 - 2 * u)) * (1 - out) + 70 * back * (1 - out) * (b > 0 ? 1 : 0) * (b / PK); }   // 둥근 앞면 (뾰족하지 않게)
    return (CREST * Math.exp(-(b - PK) / 200) + 70 * back) * (1 - out) + Math.sin(x / 47 + now / 180) * 6 * back;
  };
  const x0 = Math.max(0, Math.floor(VX0) - 10), x1 = Math.min(W - 1, Math.ceil(VX1) + 10), pts = [];
  for (let x = x0; x <= x1; x += 6) { const h = hAt(x); pts.push([x, T[x] - Math.max(0, h), h > 2]); }
  const cols = pts.map(p => ({ x: p[0], top: p[1], bot: T[p[0]] - 1, ok: p[2], gr: T[p[0]] - 1 }));
  paintWater(cols, 1, 7, now, { dir: d });   // 물폭탄 물과 같은 그림으로 휩쓸고 지나가요
  ctx.save();
  // 물마루 거품: 단단한 덩어리 대신, 수면을 따라 몽글몽글 끓는 흰 거품 + 앞면을 흘러내리는 거품 줄기 + 뒤로 흩어지는 거품 조각
  if (fx > VX0 - 400 && fx < VX1 + 600 && out < 1) {
    const sc = 1 - out, sy = x => T[clamp(Math.round(x), 0, W - 1)] - Math.max(0, hAt(x));
    const nz = (x, k) => .5 + .25 * Math.sin(x * .13 + now / 140 + k) + .25 * Math.sin(x * .051 - now / 230 + k * 2.3);   // 출렁이는 잡음 (0~1)
    // 1) 앞면: 흰 물보라가 섞인 밝은 물 (아래로 · 뒤로 갈수록 옅어져요 → 경계선이 안 보여요)
    for (let b = -150; b <= 90; b += 5) {
      const x = fx - d * b, top = sy(x), gnd = T[clamp(Math.round(x), 0, W - 1)], hw = b < -20 ? 1 : Math.max(0, 1 - (b + 20) / 110); if (gnd - top < 2 || hw <= 0) continue;
      const fg = ctx.createLinearGradient(0, top, 0, gnd); fg.addColorStop(0, `rgba(235,250,255,${.5 * hw * sc})`); fg.addColorStop(.55, `rgba(200,238,255,${.18 * hw * sc})`); fg.addColorStop(1, 'rgba(200,238,255,0)');
      ctx.fillStyle = fg; ctx.fillRect(x - 3, top, 6, gnd - top);
    }
    // 2) 앞면을 흘러내리는 거품 줄기
    ctx.lineCap = 'round';
    for (let k = 0; k < 9; k++) {
      const b0 = -120 + k * 18 + Math.sin(now / 300 + k) * 6, x = fx - d * b0, y0 = sy(x), u = (now / 700 + k * .37) % 1, len = (30 + 50 * nz(x, k)) * sc;
      ctx.strokeStyle = `rgba(245,252,255,${.5 * (1 - u * .6) * sc})`; ctx.lineWidth = (2 + 2.5 * nz(x, k + 3)) * Z;
      const ya = y0 + 6 + u * 30, yb = Math.min(ya + len, T[clamp(Math.round(x), 0, W - 1)] - 4); if (yb - ya < 6) continue;   // 땅 밑으로는 안 내려가요
      ctx.beginPath(); ctx.moveTo(x, ya); ctx.quadraticCurveTo(x - d * 6, (ya + yb) / 2, x - d * 2, yb); ctx.stroke();
    }
    // 3) 물마루 꼭대기의 몽글몽글한 거품 (앞쪽이 가장 두껍고 뒤로 갈수록 얇아져요)
    for (let b = -40; b <= 420; b += 9) {
      const w = b < 40 ? Math.max(0, (b + 40) / 80) : Math.exp(-(b - 40) / 170); if (w < .06) continue;
      const x = fx - d * b, y = sy(x), n = nz(x, 0), r = (5 + 13 * w * n) * Z * (.6 + .4 * sc);
      ctx.fillStyle = `rgba(150,205,235,${.35 * w * sc})`; ctx.beginPath(); ctx.arc(x + d * 2, y + r * .55, r, 0, 7); ctx.fill();   // 거품 그림자
      ctx.fillStyle = `rgba(248,253,255,${(.55 + .4 * n) * w * sc})`; ctx.beginPath(); ctx.arc(x, y + r * .25, r, 0, 7); ctx.fill();
      if (n > .62) { ctx.fillStyle = `rgba(255,255,255,${.9 * w * sc})`; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .1, r * .35, 0, 7); ctx.fill(); }   // 반짝
    }
    // 4) 뒤로 흩어지는 거품 조각 (수면에 떠서 흘러가요)
    for (let k = 0; k < 24; k++) {
      const b = 120 + ((k * 97) % 100) / 100 * 900, x = fx - d * b, w = Math.max(0, 1 - b / 1100) * (1 - out); if (w <= 0) continue;
      const y = sy(x) + 3 + (k % 3) * 2, len = (6 + (k % 5) * 4) * Z;
      ctx.fillStyle = `rgba(240,250,255,${.6 * w})`; ctx.beginPath(); ctx.ellipse(x, y, len, (1.8 + (k % 2)) * Z, 0, 0, 7); ctx.fill();
    }
    // 5) 꼭대기에서 흩날리는 물안개 (작고 옅게)
    if (sc > .3) for (let k = 0; k < 3; k++) { const x = fx - d * (Math.random() * 50 - 10); f.parts.push({ x, y: sy(x) - 4, vx: d * (1 + Math.random() * 2.5) - (st.wind || 0) / 80, vy: -1.2 - Math.random() * 2.2, t: 0, life: 18 + Math.random() * 16, r: 1 + Math.random() * 2, spray: true }); }
  }
  ctx.restore();
}
// ===== 🌌 코스믹 모드 그리기: 블랙홀 · 인공위성 · 혜성 · 궤도 포격 표적 · 별똥별 =====
function drawCosmic(now) {
  const c = st.cos || {}, sp = k => { const r = (FX.cosSpawn || []).find(q => q.k === k); return r ? Math.max(0, Math.min(1, (now - r.t0) / 900)) : 1; };
  FX.cosSpawn = (FX.cosSpawn || []).filter(q => now - q.t0 < 2000);
  ctx.save();
  // 별똥별: 우주 모드 하늘을 가끔 가로질러요
  FX.shoot = (FX.shoot || []).filter(q => q.t < q.l);
  if (st.mode === 'cosmic' && Math.random() < .0025 * FS && FX.shoot.length < 1) { const d = Math.random() < .5 ? 1 : -1; FX.shoot.push({ x: VX0 + Math.random() * (VX1 - VX0), y: VY0 + (VY1 - VY0) * (.04 + Math.random() * .3), vx: d * (14 + Math.random() * 12) * Z, vy: (4 + Math.random() * 4) * Z, t: 0, l: 34 + Math.random() * 16 }); }
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  FX.shoot.forEach(q => { const a = Math.sin(q.t / q.l * Math.PI), g = ctx.createLinearGradient(q.x, q.y, q.x - q.vx * 4, q.y - q.vy * 4); g.addColorStop(0, `rgba(235,240,255,${.4 * a})`); g.addColorStop(1, 'rgba(160,190,255,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1 * Z; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 4, q.y - q.vy * 4); ctx.stroke(); q.x += q.vx * FS; q.y += q.vy * FS; q.t += FS; });
  ctx.globalCompositeOperation = 'source-over';
  // 🕳️ 블랙홀
  if (c.bh) {
    const b = c.bh, s = sp('blackhole'), e = s * s * (3 - 2 * s), R = (b.r || 34) * e;
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(b.x, b.y, R * .8, b.x, b.y, R * 5.5); halo.addColorStop(0, `rgba(170,120,255,${.5 * e})`); halo.addColorStop(.4, `rgba(90,60,200,${.18 * e})`); halo.addColorStop(1, 'rgba(40,20,120,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(b.x, b.y, R * 5.5, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(-.28);   // 강착 원반: 기울어진 채로 빙글빙글
    for (let k = 0; k < 3; k++) { const rx = R * (2.4 + k * .7), ry = rx * .26, rot = now / (900 - k * 180);
      for (let j = 0; j < 14; j++) { const a0 = j / 14 * Math.PI * 2 + rot; ctx.strokeStyle = `rgba(255,${(150 + 70 * Math.sin(j)) | 0},${(90 + k * 50) | 0},${(.55 - k * .14) * e * (.5 + .5 * Math.sin(a0 * 2))})`; ctx.lineWidth = (3.2 - k * .8) * Z; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, a0, a0 + .32); ctx.stroke(); } }
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill();   // 사건의 지평선
    ctx.strokeStyle = `rgba(255,220,170,${.9 * e})`; ctx.lineWidth = 1.6 * Z; ctx.beginPath(); ctx.arc(b.x, b.y, R * 1.08, 0, 7); ctx.stroke();   // 빛 고리
    FX.bhp = (FX.bhp || []).filter(q => q.r > R);   // 빨려 드는 별가루
    if (Math.random() < .5) FX.bhp.push({ a: Math.random() * 7, r: R * (4 + Math.random() * 3) });
    ctx.globalCompositeOperation = 'lighter';
    FX.bhp.forEach(q => { q.a += .05 * FS * (R * 5 / q.r); q.r -= (.8 + R * 2.2 / q.r) * FS; ctx.fillStyle = `rgba(200,180,255,${Math.min(.9, (q.r - R) / R)})`; ctx.beginPath(); ctx.arc(b.x + Math.cos(q.a) * q.r, b.y + Math.sin(q.a) * q.r * .5, 1.6 * Z, 0, 7); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over';
    cosLabel(b.x, b.y - R * 3.2, `🕳️ ${b.left}`, '#b98cff');
  }
  // 🛰️ 인공위성 (+ 다음 차례에 갈 곳 화살표)
  if (c.sat) {
    const q = c.sat, s = sp('satellite'), y = q.y - (1 - s) * 400 + Math.sin(now / 600) * 4;
    cosNext(q.x, y, q.x + q.vx, q.y, '#7df3ff');
    ctx.save(); ctx.translate(q.x, y); ctx.rotate(Math.sin(now / 1400) * .12); const k = Z * 1.2;
    ctx.strokeStyle = 'rgba(125,243,255,.25)'; ctx.setLineDash([4 * Z, 5 * Z]); ctx.lineWidth = 1.2 * Z; ctx.beginPath(); ctx.arc(0, 0, COS_HIT_R.sat, 0, 7); ctx.stroke(); ctx.setLineDash([]);   // 맞는 범위
    for (const sd of [-1, 1]) { ctx.fillStyle = '#1b3f8f'; ctx.strokeStyle = '#7fb6ff'; ctx.lineWidth = 1 * k; ctx.fillRect(sd * 12 * k - (sd < 0 ? 26 * k : 0), -6 * k, 26 * k, 12 * k); ctx.strokeRect(sd * 12 * k - (sd < 0 ? 26 * k : 0), -6 * k, 26 * k, 12 * k);
      for (let j = 1; j < 4; j++) { ctx.beginPath(); const x = sd * 12 * k + sd * j * 6.5 * k; ctx.moveTo(x, -6 * k); ctx.lineTo(x, 6 * k); ctx.stroke(); } }
    ctx.fillStyle = '#c9d3e6'; ctx.fillRect(-11 * k, -8 * k, 22 * k, 16 * k); ctx.fillStyle = '#8c97b0'; ctx.fillRect(-11 * k, 3 * k, 22 * k, 5 * k);
    ctx.strokeStyle = '#c9d3e6'; ctx.lineWidth = 1.4 * k; ctx.beginPath(); ctx.moveTo(0, -8 * k); ctx.lineTo(0, -16 * k); ctx.stroke();
    ctx.fillStyle = Math.sin(now / 250) > 0 ? '#ff4d6a' : '#5a1020'; ctx.beginPath(); ctx.arc(0, -17 * k, 2.4 * k, 0, 7); ctx.fill();
    ctx.restore();
    cosLabel(q.x, y - 46 * Z, `🛰️ ${q.left}`, '#7df3ff');
  }
  // ☄️ 혜성 (+ 다음 차례에 갈 곳 화살표)
  if (c.comet) {
    const q = c.comet, ang = Math.atan2(q.vy, q.vx);
    let P = FX.comPos;   // 화면 속 혜성 자리: 서버 좌표로 순간이동하지 않고 미끄러지듯 따라가요
    if (!P) { const fresh = (FX.cosSpawn || []).some(r => r.k === 'comet'); P = FX.comPos = fresh ? { x: q.x - Math.cos(ang) * 1700, y: q.y - Math.sin(ang) * 1700 - 260 } : { x: q.x, y: q.y }; }   // 막 나타났으면 맵 밖 멀리서 날아들어와요
    const k = 1 - Math.pow(.962, FS); P.x += (q.x - P.x) * k; P.y += (q.y - P.y) * k;
    const near = Math.hypot(q.x - P.x, q.y - P.y) < 40;
    if (near) cosNext(P.x, P.y, q.x + q.vx, q.y + q.vy, '#9fe6ff');
    drawCometBody(P.x, P.y, 24 * Z, ang, now);
    if (near) { ctx.strokeStyle = 'rgba(160,230,255,.2)'; ctx.setLineDash([4 * Z, 5 * Z]); ctx.lineWidth = 1.2 * Z; ctx.beginPath(); ctx.arc(P.x, P.y, COS_HIT_R.comet, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    cosLabel(P.x, P.y - 72 * Z, `☄️ ${q.left}`, '#9fe6ff');
  } else FX.comPos = null;
  // 🎯 궤도 포격 예고: 다음 차례에 떨어질 자리
  if (c.orbital) {
    const x = c.orbital.x, y = st.terrain[clamp(Math.round(x), 0, W - 1)], pu = (Math.sin(now / 160) + 1) / 2;
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,70,90,${.18 + .2 * pu})`; ctx.setLineDash([10 * Z, 12 * Z]); ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(x, VY0); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255,70,90,${.6 + .3 * pu})`; ctx.lineWidth = 2.4 * Z; ctx.beginPath(); ctx.ellipse(x, y, (60 + 20 * pu) * Z, (14 + 5 * pu) * Z, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, 30 * Z, 7 * Z, 0, 0, 7); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    cosLabel(x, y - 60 * Z, '🎯 궤도 포격 예고', '#ff6a7a');
  }
  // 혜성 파편 · 블랙홀에 삼켜지는 빛
  FX.cosFall = (FX.cosFall || []).filter(q => !q.done);
  FX.cosFall.forEach(q => {
    const u = (now - q.t0) / q.dur; if (u < 0) return;
    if (u >= 1) { q.done = true; spawnBoom(q.x, q.y, .9); SFX.boom(q.x, .9); FX.shake = Math.max(FX.shake, 3); (q.hits || []).forEach(h => { const p = st.players[h.i]; if (p && h.d) FX.floats.push({ x: p.x, y: p.y - 110, t: 0, txt: '-' + h.d, big: h.d >= 20 }); }); return; }
    const x = q.sx + (q.x - q.sx) * u, y = q.sy + (q.y - q.sy) * u * u, px = q.sx + (q.x - q.sx) * Math.max(0, u - .08), py = q.sy + (q.y - q.sy) * Math.max(0, u - .08) ** 2;
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(px, py, x, y); g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(1, 'rgba(220,245,255,.9)'); ctx.strokeStyle = g; ctx.lineWidth = 6 * Z; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#cfe9ff'; ctx.beginPath(); ctx.arc(x, y, 5 * Z, 0, 7); ctx.fill();
  });
  FX.gulp = (FX.gulp || []).filter(q => now - q.t0 < 700);
  FX.gulp.forEach(q => { const u = (now - q.t0) / 700; ctx.strokeStyle = `rgba(200,170,255,${1 - u})`; ctx.lineWidth = 3 * Z; ctx.beginPath(); ctx.arc(q.x, q.y, (60 * (1 - u) + 4) * Z, 0, 7); ctx.stroke(); });
  ctx.restore();
}
const COS_HIT_R = { sat: 42, comet: 60 };
function cosLabel(x, y, txt, col) {
  ctx.save(); ctx.font = `800 ${12 * TGS}px 'Noto Sans KR',sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(txt).width + 14 * TGS, h = 20 * TGS; ctx.fillStyle = 'rgba(8,10,30,.75)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 1.2 * TGS; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y + 1); ctx.restore();
}
function cosNext(x, y, nx, ny, col) {   // 다음 차례에 움직일 곳을 흐린 점선 화살표로 (턴제: 미리 계산해서 노리기)
  nx = clamp(nx, 0, W - 1); const d = Math.hypot(nx - x, ny - y); if (d < 30) return;
  ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = .35; ctx.setLineDash([8 * Z, 10 * Z]); ctx.lineWidth = 1.6 * Z; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke(); ctx.setLineDash([]);
  const a = Math.atan2(ny - y, nx - x); ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - Math.cos(a - .5) * 12 * Z, ny - Math.sin(a - .5) * 12 * Z); ctx.moveTo(nx, ny); ctx.lineTo(nx - Math.cos(a + .5) * 12 * Z, ny - Math.sin(a + .5) * 12 * Z); ctx.stroke(); ctx.restore();
}
function drawCometBody(x, y, R, ang, now) {   // ☄️ 혜성: 작고 눈부신 핵 + 청록 코마 + 휘어진 먼지 꼬리 + 곧은 이온 꼬리 + 흩날리는 얼음 가루
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const tx = -Math.cos(ang), ty = -Math.sin(ang);   // 꼬리 방향 = 움직이는 반대쪽
  let bx = -ty, by = tx; if (by > 0) { bx = -bx; by = -by; }   // 먼지 꼬리는 위쪽으로 살짝 휘어요 (지나온 궤도를 따라)
  const fl = .92 + .08 * Math.sin(now / 130) + .04 * Math.sin(now / 47);
  // 1) 먼지 꼬리: 넓고 부드럽게 퍼지는 연노랑 → 하늘빛
  const DL = R * 9, DN = 30;
  for (let i = DN; i >= 1; i--) {
    const t = i / DN, cx = x + tx * DL * t + bx * DL * .22 * t * t, cy = y + ty * DL * t + by * DL * .22 * t * t, r = R * (.7 + 1.9 * t), a = .2 * Math.pow(1 - t, 1.5) * fl;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${(200 + 55 * (1 - t)) | 0},${(225 + 20 * (1 - t)) | 0},255,${a})`); g.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  }
  // 2) 이온 꼬리: 곧고 가늘게 길게 뻗는 푸른 줄기 (살랑살랑 흔들려요)
  const IL = R * 15;
  for (let k = -1; k <= 1; k++) {
    const w = Math.sin(now / 260 + k * 1.7) * R * .35, ex = x + tx * IL - ty * (k * R * .9 + w), ey = y + ty * IL + tx * (k * R * .9 + w);
    const g = ctx.createLinearGradient(x, y, ex, ey); g.addColorStop(0, `rgba(150,230,255,${(k ? .32 : .55) * fl})`); g.addColorStop(.5, `rgba(80,160,255,${k ? .12 : .22})`); g.addColorStop(1, 'rgba(60,110,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = (k ? .22 : .42) * R; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + tx * IL * .5 - ty * w * .4, y + ty * IL * .5 + tx * w * .4, ex, ey); ctx.stroke();
  }
  // 3) 흩날리는 얼음 가루
  FX.comP = (FX.comP || []).filter(p => p.t < p.l);
  if (FX.comP.length < 90) for (let n = 0; n < 2; n++) { const sp = 1.2 + Math.random() * 2.4, sd = (Math.random() - .5) * 1.4; FX.comP.push({ x: x + (Math.random() - .5) * R * .6, y: y + (Math.random() - .5) * R * .6, vx: (tx * sp - ty * sd) * Z, vy: (ty * sp + tx * sd) * Z, t: 0, l: 30 + Math.random() * 30 }); }
  FX.comP.forEach(p => { const a = 1 - p.t / p.l; ctx.fillStyle = `rgba(210,245,255,${.8 * a})`; ctx.beginPath(); ctx.arc(p.x, p.y, (.6 + 1.4 * a) * Z, 0, 7); ctx.fill(); p.x += p.vx * FS; p.y += p.vy * FS; p.t += FS; });
  // 4) 코마: 핵을 감싼 청록빛 안개
  const cr = R * 2.3 * fl, cg = ctx.createRadialGradient(x, y, 0, x, y, cr);
  cg.addColorStop(0, 'rgba(235,255,250,.9)'); cg.addColorStop(.18, 'rgba(150,255,225,.55)'); cg.addColorStop(.5, 'rgba(70,200,255,.18)'); cg.addColorStop(1, 'rgba(40,120,255,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, cr, 0, 7); ctx.fill();
  // 5) 핵 + 십자 반짝임
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, R * .28, 0, 7); ctx.fill();
  const sl = R * (1.3 + .3 * Math.sin(now / 180)), rot = now / 2400;
  ctx.strokeStyle = 'rgba(220,250,255,.55)'; ctx.lineWidth = 1.2 * Z;
  for (let k = 0; k < 2; k++) { const a = rot + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * sl, y - Math.sin(a) * sl); ctx.lineTo(x + Math.cos(a) * sl, y + Math.sin(a) * sl); ctx.stroke(); }
  ctx.restore();
}
function drawOrbitalBeam(b, u, now) {   // 🛰️ 궤도 포격: 붉은 조준선이 깜빡이다가 굵은 빛줄기가 내리꽂혀요
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (u < .62) { const a = .3 + .5 * (Math.sin(now / 50) > 0 ? 1 : .3); ctx.strokeStyle = `rgba(255,60,80,${a})`; ctx.lineWidth = 2 * Z; ctx.beginPath(); ctx.moveTo(b.x, VY0); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  else { const v = (u - .62) / .38, w = (6 + 40 * v) * Z, g = ctx.createLinearGradient(b.x - w, 0, b.x + w, 0); g.addColorStop(0, 'rgba(120,220,255,0)'); g.addColorStop(.5, `rgba(240,255,255,${.6 + .4 * v})`); g.addColorStop(1, 'rgba(120,220,255,0)'); ctx.fillStyle = g; ctx.fillRect(b.x - w, VY0, w * 2, b.y - VY0); }
  ctx.restore();
}
function cosSched(m) {   // 포탄이 위성 · 혜성 · 블랙홀에 닿는 순간의 연출
  m.cosHit.forEach(h => {
    const s0 = m.shells.find(s => { const e = s.path[s.path.length - 1]; return e && Math.abs(e[0] - h.x) < 2 && Math.abs(e[1] - h.y) < 2; }) || m.shells[0], ms = s0 ? s0.path.length * 1000 / 60 / FMAP.SHOT_SPEED : 600;
    setTimeout(() => {
      const now = performance.now();
      if (h.k === 'sat') { spawnBoom(h.x, h.y, 1); SFX.boom(h.x, 1); FX.floats.push({ x: h.x, y: h.y - 30, t: 0, txt: '🛰️ 위성 격추!' }); if (h.reward !== 'none') FX.floats.push({ x: h.x, y: h.y - 30, t: 0, txt: h.reward === 'crate' ? '📦 보급 상자 투하!' : '🎯 다음 내 차례에 궤도 포격!' }); }
      else if (h.k === 'comet') { FX.flash = Math.max(FX.flash, .35); spawnBoom(h.x, h.y, 1.8); SFX.boom(h.x, 1.6); FX.floats.push({ x: h.x, y: h.y - 40, t: 0, txt: '☄️ 혜성 파괴! 파편이 쏟아져요' }); FX.cosFall = FX.cosFall || []; (h.frags || []).forEach(f => FX.cosFall.push({ sx: h.x + (Math.random() - .5) * 60, sy: h.y, x: f.x, y: f.y, t0: now + f.t, dur: 650, hits: f.hits })); FX.cosFall = FX.cosFall || []; }
      else if (h.k === 'bh') { (FX.gulp = FX.gulp || []).push({ x: h.x, y: h.y, t0: now }); FX.floats.push({ x: h.x, y: h.y - 50, t: 0, txt: '🕳️ 블랙홀에 삼켜졌어요' }); }
    }, ms + 60);
  });
}
function drawNature(now, front) {
  if (st && st.tor) st.tor.forEach(z => { if (z.by < 0) drawNatTornado(z, now, front); });
  // 토네이도(재해)는 남아 있는 동안 주변에 돌·잔해가 빙빙 돌아요
  if (front && st && st.tor) st.tor.forEach(z => {
    if (z.by >= 0) return;
    const gy = st.terrain[clamp(Math.round(z.x), 0, W - 1)];
    ctx.save();
    for (let k = 0; k < 22; k++) {
      const u = (k * .137 + now / 2600) % 1, h = u * H * .47, a = now / (260 + k * 9) + k * 2.1, rr = z.r * (.3 + 1.5 * Math.pow(u, 1.5)) * .95, x = z.x + Math.cos(a) * rr, y = gy - h + Math.sin(a) * rr * .16;
      ctx.globalAlpha = .75 * (1 - u * .6); ctx.fillStyle = k % 3 ? '#6b5a48' : '#9aa7b8';
      ctx.save(); ctx.translate(x, y); ctx.rotate(a * 2); ctx.fillRect(-3 * Z, -2 * Z, (5 + k % 4) * Z, (3 + k % 3) * Z); ctx.restore();
    }
    ctx.restore();
  });
  if (front) drawPools(now);   // 🌊 고인 물 (탱크 앞에 반투명하게 → 잠긴 것처럼)
  if (!natFx) return;
  natStep(now);
  const f = natFx; if (!f) return;
  const ev = f.ev, el = now - f.t0;
  if (!front) {   // 하늘빛이 재해에 따라 물들어요 (화산·유성: 붉게 · 지진: 흙먼지 · 토네이도: 먹구름)
    const tin = Math.max(0, Math.min(1, el / 400, (NAT_LEN[ev.k] + 300 - el) / 700));
    if (tin > 0) {
      const c = ev.k === 'volcano' ? [255, 70, 20, .22] : ev.k === 'meteor' ? [255, 120, 40, .16] : ev.k === 'quake' ? [150, 110, 70, .2] : ev.k === 'tsunami' ? [40, 90, 140, .26] : [40, 50, 70, .32];
      const g = ctx.createLinearGradient(0, VY0, 0, VY1); g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${c[3] * tin})`); g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},${c[3] * tin * .25})`);
      ctx.fillStyle = g; ctx.fillRect(VX0 - 50, VY0 - 50, VX1 - VX0 + 100, VY1 - VY0 + 100);
      if (ev.k === 'tornado' && el < 2200 && Math.sin(el / 37) > .985) FX.flash = Math.max(FX.flash, .35);   // 번개 번쩍
    }
    if (ev.k === 'volcano') natLavaSkin(f, el, now);   // 흘러내린 용암: 이글이글 → 검붉게 식고 → 땅이 돼요
    if (ev.k === 'volcano') {   // 분화구 빛 + 연기 기둥
      const vx = ev.v[0], vy = st.terrain[ev.v[0]], E = ev.erupt || 800, gl = (el < E ? .25 + .35 * (el / E) * (.7 + .3 * Math.sin(el / 70)) : 1) * Math.max(0, Math.min(1, (NAT_LEN.volcano + 600 - el) / 1400));   // 분출 전엔 분화구가 깜빡이며 점점 달아올라요
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(vx, vy, 0, vx, vy, 140); g.addColorStop(0, `rgba(255,170,60,${.7 * gl})`); g.addColorStop(.4, `rgba(255,80,20,${.3 * gl})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(vx, vy, 140, 0, 7); ctx.fill();
      if (el > E && el < E + 3000) { const fh = (240 - 150 * (el - E) / 3000) * gl * (0.8 + .2 * Math.sin(now / 60)); const g2 = ctx.createLinearGradient(vx, vy, vx, vy - fh); g2.addColorStop(0, `rgba(255,230,140,${.85 * gl})`); g2.addColorStop(.5, `rgba(255,110,30,${.5 * gl})`); g2.addColorStop(1, 'rgba(255,60,0,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(vx - 18, vy); ctx.quadraticCurveTo(vx - 6, vy - fh * .6, vx + Math.sin(now / 90) * 8, vy - fh); ctx.quadraticCurveTo(vx + 6, vy - fh * .6, vx + 18, vy); ctx.fill(); }   // 솟구치는 용암 기둥
      ctx.restore();
    }
  }
  if (front) {
    if (ev.k === 'tsunami') drawTsunami(f, el, now);   // 탱크 앞에 그려서 물에 휩쓸리는 것처럼
    // 날아오는 용암탄 · 운석
    const L = ev.k === 'volcano' ? ev.bombs : ev.k === 'meteor' || ev.k === 'cosmic' ? ev.list : null, fly = ev.k === 'cosmic' ? 900 : NAT_FLY[ev.k] || 1;
    if (L) L.forEach(b => {
      if (b.style === 'comet' && b.sx != null) {   // ☄️ 혜성 추락: 떠 있던 자리에서 점점 빨라지며 곤두박질
        const CF = 1500, u = Math.max(0, (el - (b.t - CF)) / CF); if (u >= 1) return;
        const P = t => { const e = t * t * (1.4 - .4 * t), cx = b.sx + (b.x - b.sx) * .75, cy = b.sy + (b.y - b.sy) * .12; return [(1 - e) * (1 - e) * b.sx + 2 * (1 - e) * e * cx + e * e * b.x, (1 - e) * (1 - e) * b.sy + 2 * (1 - e) * e * cy + e * e * b.y]; };
        const [x, y] = P(u), [px, py] = P(Math.max(0, u - .03)), mv = Math.hypot(x - px, y - py);
        drawCometBody(x, y, (24 + 10 * u) * Z, mv > .5 ? Math.atan2(y - py, x - px) : Math.atan2(b.y - b.sy, b.x - b.sx), now); return;
      }
      const u = (el - (b.t - fly)) / fly; if (u < 0 || u >= 1) return;
      if (b.style === 'orbital') { drawOrbitalBeam(b, u, now); return; }   // 🛰️ 궤도 포격: 하늘에서 내리꽂히는 빛줄기
      let x, y, px, py;
      if (ev.k === 'volcano') {   // 분화구에서 포물선으로
        const vx = ev.v[0], vy = st.terrain[ev.v[0]], top = Math.min(vy, b.y) - 260 - Math.abs(b.x - vx) * .25, P = t => [vx + (b.x - vx) * t, (1 - t) * (1 - t) * vy + 2 * (1 - t) * t * top + t * t * b.y];
        [x, y] = P(u); [px, py] = P(Math.max(0, u - .06));
      } else {   // 하늘에서 비스듬히
        const sx = b.x - b.dir * 900, sy = b.y - 1300, P = t => [sx + (b.x - sx) * t, sy + (b.y - sy) * t];
        [x, y] = P(u); [px, py] = P(Math.max(0, u - .09));
      }
      const big = ev.k === 'meteor' || ev.k === 'cosmic', R = (b.style === 'comet' ? 34 : big ? 16 : 8) * Z;
      if (b.style === 'comet') { drawCometBody(x, y, R, Math.atan2(y - py, x - px), now); return; }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const tg = ctx.createLinearGradient(px, py, x, y); tg.addColorStop(0, 'rgba(255,90,20,0)'); tg.addColorStop(1, big ? 'rgba(255,200,120,.9)' : 'rgba(255,150,40,.85)');
      ctx.strokeStyle = tg; ctx.lineWidth = R * 1.6; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      const gg = ctx.createRadialGradient(x, y, 0, x, y, R * 3); gg.addColorStop(0, 'rgba(255,240,200,.95)'); gg.addColorStop(.35, 'rgba(255,140,40,.6)'); gg.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, R * 3, 0, 7); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.fillStyle = big ? '#3a2a24' : '#5a1e0a'; ctx.strokeStyle = big ? '#ffb070' : '#ff8a2a'; ctx.lineWidth = 2 * Z;   // 돌덩이
      ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + now / 200, rr = R * (.8 + .25 * Math.sin(k * 2.3)); k ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (Math.random() < .7) f.parts.push({ x, y, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, t: 0, life: 22 + Math.random() * 14, r: 1.5 + Math.random() * 2.5, ember: true });
    });
  }
  // 입자: 먼지 · 연기(뒤) / 용암 방울 · 불티(앞)
  const P = f.parts;
  for (let k = P.length - 1; k >= 0; k--) {
    const q = P[k]; if ((q.dust || q.smoke) === front) continue;
    q.t += FS; if (q.t > q.life) { P.splice(k, 1); continue; }
    q.x += q.vx * FS; q.y += q.vy * FS; if (q.lava || q.ember || q.spray) q.vy += .18 * FS; else q.vx *= .99;
    const a = 1 - q.t / q.life;
    if (q.smoke) { ctx.fillStyle = `rgba(40,34,40,${.45 * a})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1 + q.t / 60), 0, 7); ctx.fill(); }
    else if (q.dust) { ctx.fillStyle = `rgba(170,150,120,${.35 * a})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1 + q.t / 50), 0, 7); ctx.fill(); }
    else if (q.spray) { ctx.fillStyle = `rgba(225,245,255,${.85 * a})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * Z, 0, 7); ctx.fill(); }
    else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = q.lava ? `rgba(255,${120 + 80 * a | 0},40,${a})` : `rgba(255,200,120,${a})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * Z, 0, 7); ctx.fill(); ctx.restore(); }
  }
}
const torSeen = new Map();
function drawTornado(front) {   // 🌪️ 회오리: 땅에서 하늘로 넓어지는 소용돌이 · 뒤쪽 반원(탱크 뒤)과 앞쪽 반원(탱크 앞)을 따로 그려서 탱크가 안에 들어간 것처럼 보여요
  if (!st || !st.tor || !st.tor.length) return;
  const now = performance.now();
  ctx.save(); ctx.lineCap = 'round';
  st.tor.forEach((z, zi) => {
    if (z.by < 0) return;   // 재해 토네이도는 drawNatTornado 가 그려요
    if (z.x + z.r * 1.5 < VX0 || z.x - z.r * 1.5 > VX1) return;
    if (!torSeen.has(z.id)) torSeen.set(z.id, now);
    const g0 = Math.min(1, (now - torSeen.get(z.id)) / 700), ease = 1 - Math.pow(1 - g0, 3), fade = (z.left <= 1 ? .55 : 1) * ease;
    const gy = st.terrain[clamp(Math.round(z.x), 0, W - 1)], H = z.r * 2.5 * ease, N = 16;
    const wAt = u => z.r * (.22 + .85 * Math.pow(u, 1.2)) * ease, cxAt = u => z.x + Math.sin(now / 650 + u * 3.2 + zi) * z.r * .14 * u;   // 아래는 좁고 위는 넓어요 · 살짝 흔들려요
    if (!front) {   // 바닥 먼지
      ctx.fillStyle = `rgba(210,255,240,${.16 * fade})`; ctx.beginPath(); ctx.ellipse(z.x, gy - 2, z.r * .8 * ease, z.r * .13, 0, 0, 7); ctx.fill();
      const gr = ctx.createLinearGradient(0, gy - H, 0, gy); gr.addColorStop(0, `rgba(160,255,225,${.04 * fade})`); gr.addColorStop(1, `rgba(160,255,225,${.16 * fade})`);   // 깔때기 몸통 (옅게 채워요)
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cxAt(0) - wAt(0), gy);
      for (let k = 1; k <= N; k++) { const u = k / N; ctx.lineTo(cxAt(u) - wAt(u), gy - u * H); }
      for (let k = N; k >= 0; k--) { const u = k / N; ctx.lineTo(cxAt(u) + wAt(u), gy - u * H); }
      ctx.closePath(); ctx.fill();
    }
    for (let k = 0; k < N; k++) {   // 겹겹이 도는 고리
      const u = k / (N - 1), y = gy - u * H, w = wAt(u), cx = cxAt(u), ry = Math.max(2, w * .2);
      ctx.beginPath(); ctx.ellipse(cx, y, w, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.strokeStyle = `rgba(200,255,238,${(.2 + .34 * (1 - u)) * fade * (front ? 1 : .55)})`; ctx.lineWidth = 2 + 3.2 * (1 - u); ctx.stroke();
    }
    for (let k = 0; k < 14; k++) {   // 빙글빙글 도는 먼지·파편
      const u = ((now / 1700 + k / 14) % 1), a = now / (240 - u * 70) + k * 2.4, w = wAt(u) * (.85 + .3 * Math.sin(k * 5.1)), sin = Math.sin(a);
      if ((sin > 0) !== front) continue;
      ctx.fillStyle = `rgba(235,255,248,${(.35 + .5 * (1 - u)) * fade})`; ctx.beginPath(); ctx.arc(cxAt(u) + Math.cos(a) * w, gy - u * H + sin * w * .2, 1.6 + 2.2 * (1 - u), 0, 7); ctx.fill();
    }
  });
  ctx.restore();
}

// ===== 🌵 캑터스: 동그란 선인장 탄 · 맞은 탱크에 선인장이 박혀서 몇 차례 동안 찔려요 =====
const thornT = [];   // 탱크마다 선인장이 박힌 순간 (톡 박히는 연출용)
const THORN_AT = [-9, -27];   // 탱크 좌표계에서 선인장이 박히는 자리 (포탑 뒤쪽 위)
// ⚠ 융합탄 연출: 비행 중 RGB 로 갈라진 잔상 · 착탄하면 효과 탄의 특징적인 폭발 + 깨진 화면 조각
// ⚠ 시스템:오류 전용 융합탄: 궤도 탄의 몸체 그대로 + 효과 탄의 기운이 감싸고 · 효과 탄의 특징이 꼬리로 흩날려요 (지지직은 아주 가끔 살짝)
const FZ_COL = { incendiary: '#ff5a1f', cluster: '#ffd23f', homing: '#ff9f1a', heavy: '#ff8a5b', pierce: '#c7a17a', laser: '#5ff6ff', bumper: '#ff7ad9', sniper: '#a8ff60', gravity: '#b98cff', electro: '#7df3ff', grinder: '#c0c8d8', frost: '#7fd8ff', vampire: '#ff2d6f', water: '#3fa9ff', explosive: '#ff4040', mortar: '#ffb347', shadow: '#8a6bff', splitter: '#66ffcc', burster: '#ff66a8', cactus: '#7ddc4a', swap: '#e0a0ff' };
const fzRgba = (h, a) => `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`;
const FZ_PT = {   // 효과 탄마다 꼬리에서 흩날리는 것: [모양, 뜨는 정도(-위 +아래), 색]
  incendiary: ['ember', -1, '#ffb347'], frost: ['flake', .25, '#dff6ff'], water: ['drop', 1, '#5fc0ff'], shadow: ['smoke', -.3, '#6a4bd6'], vampire: ['drop', .8, '#ff2d6f'],
  cactus: ['needle', .3, '#7ddc4a'], gravity: ['spiral', 0, '#c7a4ff'], electro: ['spark', 0, '#b4f8ff'], grinder: ['gear', .2, '#d4dbe8'], mortar: ['ember', -.5, '#ffcf6b'],
  heavy: ['rock', 1, '#9a7a66'], explosive: ['spark', -.2, '#ffd23f'], swap: ['ring', 0, '#e0a0ff'], pierce: ['rock', .6, '#c7a17a'], cluster: ['dot', .5, '#ffd23f'],
  bumper: ['ring', .4, '#ff7ad9'], splitter: ['dot', .2, '#66ffcc'], burster: ['spark', 0, '#ff66a8'], sniper: ['streak', 0, '#d9ffc0'], laser: ['streak', 0, '#9ffbff'], homing: ['ember', -.3, '#ffb347'],
};
// 🧬 조화 융합탄: 궤도 탄의 몸체에 효과 탄의 성질이 '스며든' 모습 (기운 덩어리가 아니라 몸체에 붙은 장식·꼬리로)
const HS_FX = {
  incendiary(c) { const { x, y, bx, by, u, now, seed } = c;   // 몸체 뒤로 날름거리는 불꽃 혀
    for (let k = 0; k < 3; k++) { const fl = (10 + 6 * Math.sin(now / 70 + k * 2 + seed)) * u, w = (4.5 - k) * u, nx = -by, ny = bx, o = (k - 1) * 2.4 * u;
      const g = ctx.createLinearGradient(x, y, x + bx * fl * 1.6, y + by * fl * 1.6); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(.35, 'rgba(255,140,40,.8)'); g.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + nx * (w + o), y + ny * (w + o)); ctx.quadraticCurveTo(x + bx * fl + nx * (o * 2), y + by * fl + ny * (o * 2), x + bx * fl * 1.7 + nx * o, y + by * fl * 1.7 + ny * o); ctx.quadraticCurveTo(x + bx * fl + nx * (o * 2 - w), y + by * fl + ny * (o * 2 - w), x - nx * (w - o), y - ny * (w - o)); ctx.fill(); } },
  frost(c) { const { x, y, u, now, seed } = c;   // 몸체에 돋은 얼음 결정 6개 (천천히 돌아요)
    ctx.strokeStyle = 'rgba(220,248,255,.95)'; ctx.lineWidth = 1.4 * u; ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) { const a = now / 900 + seed + k * Math.PI / 3, r0 = 6 * u, r1 = 11 * u; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      const mx = x + Math.cos(a) * 9 * u, my = y + Math.sin(a) * 9 * u; ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a + .7) * 2.4 * u, my + Math.sin(a + .7) * 2.4 * u); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a - .7) * 2.4 * u, my + Math.sin(a - .7) * 2.4 * u); ctx.stroke(); }
    const g = ctx.createRadialGradient(x, y, 0, x, y, 12 * u); g.addColorStop(0, 'rgba(190,240,255,.35)'); g.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 12 * u, 0, 7); ctx.fill(); },
  water(c) { const { x, y, bx, by, u, now, seed } = c;   // 몸체를 감싸 도는 물 고리 + 뒤로 떨어지는 물방울
    ctx.strokeStyle = 'rgba(90,190,255,.75)'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.ellipse(x, y, 10 * u, 4.5 * u, Math.atan2(by, bx) + Math.PI / 2, now / 200 + seed, now / 200 + seed + 4.4); ctx.stroke();
    for (let k = 0; k < 3; k++) { const t = ((now / 500 + k / 3 + seed) % 1), px = x + bx * (6 + 16 * t) * u, py = y + by * (6 + 16 * t) * u + t * t * 10 * u; ctx.fillStyle = `rgba(110,200,255,${.9 * (1 - t)})`; ctx.beginPath(); ctx.arc(px, py, (2.2 - t) * u, 0, 7); ctx.fill(); } },
  shadow(c) { const { x, y, bx, by, u, now, seed } = c;   // 보라 테두리의 검은 연기 갈기
    for (let k = 0; k < 4; k++) { const t = ((now / 700 + k / 4 + seed) % 1), px = x + bx * (5 + 18 * t) * u + Math.sin(now / 150 + k) * 2 * u, py = y + by * (5 + 18 * t) * u - t * 4 * u, r = (3 + 5 * t) * u;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(10,4,20,${.7 * (1 - t)})`; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(170,110,255,${.6 * (1 - t)})`; ctx.lineWidth = 1 * u; ctx.stroke(); } },
  cactus(c) { const { x, y, u, now, seed } = c;   // 몸체에 돋은 초록 가시 8개
    ctx.strokeStyle = '#8ee65a'; ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) { const a = seed + k * Math.PI / 4 + Math.sin(now / 400) * .15; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 5.5 * u, y + Math.sin(a) * 5.5 * u); ctx.lineTo(x + Math.cos(a) * 10 * u, y + Math.sin(a) * 10 * u); ctx.stroke(); } },
  vampire(c) { const { x, y, bx, by, u, now, seed } = c;   // 심장처럼 두근대는 붉은 막 + 핏방울 꼬리
    const beat = Math.pow(Math.max(0, Math.sin(now / 160 + seed)), 6), r = (9 + 4 * beat) * u, g = ctx.createRadialGradient(x, y, 3 * u, x, y, r);
    g.addColorStop(0, 'rgba(255,40,100,0)'); g.addColorStop(.7, `rgba(255,30,90,${.35 + .4 * beat})`); g.addColorStop(1, 'rgba(255,30,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    for (let k = 0; k < 2; k++) { const t = ((now / 600 + k / 2 + seed) % 1); ctx.fillStyle = `rgba(255,40,110,${.9 * (1 - t)})`; ctx.beginPath(); ctx.arc(x + bx * (8 + 14 * t) * u, y + by * (8 + 14 * t) * u + t * 8 * u, 1.8 * u, 0, 7); ctx.fill(); } },
  gravity(c) { const { x, y, u, now, seed } = c;   // 몸체 앞에 붙은 작은 사건의 지평선 + 빨려드는 고리
    for (let k = 0; k < 2; k++) { const t = ((now / 650 + k / 2 + seed) % 1), r = (16 - 10 * t) * u; ctx.strokeStyle = `rgba(190,150,255,${.7 * t})`; ctx.lineWidth = 1.3 * u; ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, now / 500, 0, 7); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(6,0,16,.85)'; ctx.beginPath(); ctx.arc(x, y, 3.2 * u, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; },
  electro(c) { const { x, y, u, now, seed } = c;   // 몸체를 휘감는 번개 가지 3개 (깜빡깜빡)
    if (((now / 60) | 0) % 3 === 0) return; ctx.strokeStyle = 'rgba(180,250,255,.95)'; ctx.lineWidth = 1.2 * u;
    for (let k = 0; k < 3; k++) { let a = seed + k * 2.1 + ((now / 90) | 0), px = x + Math.cos(a) * 4 * u, py = y + Math.sin(a) * 4 * u; ctx.beginPath(); ctx.moveTo(px, py);
      for (let j = 0; j < 4; j++) { a += (Math.sin(j * 7.3 + now / 50 + k) * .9); px += Math.cos(a) * 3.5 * u; py += Math.sin(a) * 3.5 * u; ctx.lineTo(px, py); } ctx.stroke(); } },
  grinder(c) { const { x, y, u, now } = c;   // 몸체 둘레를 도는 톱니 고리
    ctx.save(); ctx.translate(x, y); ctx.rotate(now / 80); ctx.strokeStyle = 'rgba(215,222,235,.9)'; ctx.lineWidth = 1.4 * u; ctx.beginPath();
    for (let k = 0; k <= 16; k++) { const a = k * Math.PI / 8, r = (k % 2 ? 11 : 8.5) * u; k ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); ctx.restore(); },
  heavy(c) { const { x, y, bx, by, u } = c;   // 묵직한 금속 테 + 뒤로 깔리는 굵은 연기
    ctx.strokeStyle = 'rgba(255,170,110,.55)'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.arc(x, y, 8 * u, 0, 7); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over'; for (let k = 1; k <= 3; k++) { ctx.fillStyle = `rgba(80,70,70,${.35 / k})`; ctx.beginPath(); ctx.arc(x + bx * k * 7 * u, y + by * k * 7 * u, (3 + k * 2) * u, 0, 7); ctx.fill(); } ctx.globalCompositeOperation = 'lighter'; },
  explosive(c) { const { x, y, u, now, seed } = c;   // 시뻘겋게 달아오른 몸체 + 튀는 불티
    const p = .7 + .3 * Math.sin(now / 90 + seed), g = ctx.createRadialGradient(x, y, 0, x, y, 11 * u); g.addColorStop(0, `rgba(255,80,40,${.55 * p})`); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11 * u, 0, 7); ctx.fill();
    for (let k = 0; k < 4; k++) { const a = seed * 3 + k * 1.7 + now / 120, r = (7 + (now / 30 + k * 5) % 7) * u; ctx.fillStyle = 'rgba(255,220,90,.9)'; ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.6 * u, 1.6 * u); } },
  mortar(c) { const { x, y, bx, by, u } = c;   // 길게 늘어지는 금빛 휘파람 리본
    const g = ctx.createLinearGradient(x, y, x + bx * 30 * u, y + by * 30 * u); g.addColorStop(0, 'rgba(255,210,120,.8)'); g.addColorStop(1, 'rgba(255,180,70,0)'); ctx.strokeStyle = g; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + bx * 30 * u, y + by * 30 * u); ctx.stroke(); },
  sniper(c) { const { x, y, bx, by, u } = c;   // 가늘고 긴 예광선
    const g = ctx.createLinearGradient(x, y, x + bx * 46 * u, y + by * 46 * u); g.addColorStop(0, 'rgba(220,255,200,.95)'); g.addColorStop(1, 'rgba(160,255,100,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1.3 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + bx * 46 * u, y + by * 46 * u); ctx.stroke(); },
  basic(c) { const { x, y, bx, by, u } = c;   // 금빛 예광
    const g = ctx.createLinearGradient(x, y, x + bx * 22 * u, y + by * 22 * u); g.addColorStop(0, 'rgba(255,240,170,.9)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.strokeStyle = g; ctx.lineWidth = 2.4 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + bx * 22 * u, y + by * 22 * u); ctx.stroke(); },
  homing(c) { const { x, y, bx, by, u, now } = c;   // 앞쪽에 떠 있는 조준선 + 양옆 지느러미 빛
    const fx = x - bx * 14 * u, fy = y - by * 14 * u, r = (3.5 + Math.sin(now / 120)) * u; ctx.strokeStyle = 'rgba(255,170,60,.85)'; ctx.lineWidth = 1.1 * u; ctx.beginPath(); ctx.arc(fx, fy, r, 0, 7);
    ctx.moveTo(fx - r * 1.7, fy); ctx.lineTo(fx - r * .6, fy); ctx.moveTo(fx + r * .6, fy); ctx.lineTo(fx + r * 1.7, fy); ctx.moveTo(fx, fy - r * 1.7); ctx.lineTo(fx, fy - r * .6); ctx.moveTo(fx, fy + r * .6); ctx.lineTo(fx, fy + r * 1.7); ctx.stroke(); },
  swap(c) { const { x, y, u, now } = c;   // 두 색이 엇갈려 도는 차원 고리
    for (let k = 0; k < 2; k++) { ctx.strokeStyle = k ? 'rgba(120,240,255,.8)' : 'rgba(240,150,255,.8)'; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.ellipse(x, y, 11 * u, 5 * u, (k ? -1 : 1) * now / 300, 0, 7); ctx.stroke(); } },
  pierce(c) { const { x, y, bx, by, u, now } = c;   // 앞으로 내민 나선 드릴 끝
    const fx = x - bx * 6 * u, fy = y - by * 6 * u, nx = -by, ny = bx; ctx.strokeStyle = 'rgba(230,200,150,.9)'; ctx.lineWidth = 1.2 * u; ctx.beginPath();
    for (let k = 0; k <= 10; k++) { const t = k / 10, w = (1 - t) * 4 * u * Math.sin(t * 14 + now / 40); const px = fx - bx * t * 9 * u + nx * w, py = fy - by * t * 9 * u + ny * w; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); },
  laser(c) { const { x, y, u, now } = c;   // 몸체를 가로지르는 프리즘 십자 빛
    const L = (12 + 3 * Math.sin(now / 100)) * u; ctx.strokeStyle = 'rgba(140,250,255,.8)'; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L * .6); ctx.lineTo(x, y + L * .6); ctx.stroke(); },
  orbit(c, col, n) { const { x, y, u, now, seed } = c;   // 집속·범퍼·분열: 작은 위성 탄이 몸체 둘레를 돌아요 (터질 때 같은 탄 파편)
    for (let k = 0; k < n; k++) { const a = now / 180 + seed + k * Math.PI * 2 / n; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 10 * u, y + Math.sin(a) * 6 * u, 1.9 * u, 0, 7); ctx.fill(); } },
};
HS_FX.cluster = c => HS_FX.orbit(c, 'rgba(255,215,80,.95)', 5); HS_FX.bumper = c => HS_FX.orbit(c, 'rgba(255,130,220,.95)', 3); HS_FX.splitter = c => HS_FX.orbit(c, 'rgba(110,255,210,.95)', 4); HS_FX.burster = c => HS_FX.orbit(c, 'rgba(255,110,170,.95)', 4);
function harmOrb(an, col, u) {   // 🧬 조화 융합 몸체: 단색 빛 구슬 + 짧은 꼬리
  const idx = Math.min(an.i, an.path.length - 1), pt = ptAt(an.path, idx), L = an.small ? 10 : 18;
  ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
  for (let j = L - 1; j >= 0; j--) { const p0 = ptAt(an.path, idx - j - 1), p1 = ptAt(an.path, idx - j), f = 1 - j / L; ctx.strokeStyle = fzRgba(col, .45 * f); ctx.lineWidth = (2 + 7 * f) * u; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }
  const g = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 13 * u); g.addColorStop(0, fzRgba(col, .6)); g.addColorStop(1, fzRgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pt[0], pt[1], 13 * u, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; const b = ctx.createRadialGradient(pt[0] - 1.5 * u, pt[1] - 1.5 * u, .5 * u, pt[0], pt[1], 5.5 * u); b.addColorStop(0, '#ffffff'); b.addColorStop(.45, col); b.addColorStop(1, shade(col, -.45));
  ctx.fillStyle = b; ctx.beginPath(); ctx.arc(pt[0], pt[1], 5.5 * u, 0, 7); ctx.fill(); ctx.restore();
}
// 🔮 원소가 깃든 기본탄 몸체: 원소마다 색과 모양 (불 = 일렁이는 불꽃 방울 · 물 = 물방울 · 얼음 = 수정 · 전기 = 번쩍이는 구슬 · 흡혈 = 두근대는 핏빛 구슬 · 그 밖 = 그 탄 색 구슬)
const EL_BODY = {
  incendiary: { c0: '#fff2a0', c1: '#ff7a1f', c2: '#a81800', tail: '#ff5a1f', shape: 'flame' },
  water: { c0: '#e8f8ff', c1: '#3fa9ff', c2: '#0b3d8a', tail: '#4ab8ff', shape: 'drop' },
  frost: { c0: '#ffffff', c1: '#a8ecff', c2: '#2b7fb8', tail: '#bff2ff', shape: 'crystal' },
  electro: { c0: '#ffffff', c1: '#fff36a', c2: '#2bb8ff', tail: '#9ff6ff', shape: 'spark' },
  vampire: { c0: '#ffd0dc', c1: '#ff2d6f', c2: '#5a0018', tail: '#ff2d6f', shape: 'heart' },
};
function elemBody(an, k, u, now, seed) {
  u *= 1.35;   // 기본탄과 비슷한 크기로
  const B = EL_BODY[k] || { c0: '#ffffff', c1: FZ_COL[k] || '#ffd36b', c2: shade(FZ_COL[k] || '#ffd36b', -.5), tail: FZ_COL[k] || '#ffd36b', shape: 'orb' };
  const idx = Math.min(an.i, an.path.length - 1), pt = ptAt(an.path, idx), pp = ptAt(an.path, idx - 2), ang = Math.atan2(pt[1] - pp[1], pt[0] - pp[0]), L = an.small ? 16 : 32, x = pt[0], y = pt[1];
  ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
  for (let j = L - 1; j >= 0; j--) { const p0 = ptAt(an.path, idx - j - 1), p1 = ptAt(an.path, idx - j), f = 1 - j / L, w = B.shape === 'flame' ? Math.sin(now / 60 + j) * 1.5 * u : 0;   // 원소 색 꼬리
    ctx.strokeStyle = fzRgba(B.tail, .5 * f); ctx.lineWidth = (2 + (B.shape === 'flame' ? 10 : 7) * f) * u; ctx.beginPath(); ctx.moveTo(p0[0], p0[1] + w); ctx.lineTo(p1[0], p1[1] + w); ctx.stroke(); }
  const gl = ctx.createRadialGradient(x, y, 0, x, y, 15 * u); gl.addColorStop(0, fzRgba(B.c1, .65)); gl.addColorStop(1, fzRgba(B.c1, 0)); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, 15 * u, 0, 7); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.rotate(ang);
  const body = ctx.createRadialGradient(-1.5 * u, -1.5 * u, .4 * u, 0, 0, 6.5 * u); body.addColorStop(0, B.c0); body.addColorStop(.5, B.c1); body.addColorStop(1, B.c2); ctx.fillStyle = body;
  ctx.beginPath();
  if (B.shape === 'flame') { const fl = 1 + .15 * Math.sin(now / 50 + seed); ctx.moveTo(6 * u, 0); ctx.quadraticCurveTo(4 * u, -5.5 * u, -3 * u, -4.5 * u); ctx.quadraticCurveTo(-11 * u * fl, -1.5 * u, -14 * u * fl, Math.sin(now / 70) * 2 * u); ctx.quadraticCurveTo(-11 * u * fl, 1.5 * u, -3 * u, 4.5 * u); ctx.quadraticCurveTo(4 * u, 5.5 * u, 6 * u, 0); }
  else if (B.shape === 'drop') { ctx.moveTo(-12 * u, 0); ctx.quadraticCurveTo(-3 * u, -6 * u, 2 * u, -5.5 * u); ctx.arc(2 * u, 0, 5.5 * u, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-3 * u, 6 * u, -12 * u, 0); }
  else if (B.shape === 'crystal') { ctx.moveTo(8 * u, 0); ctx.lineTo(0, -5 * u); ctx.lineTo(-9 * u, 0); ctx.lineTo(0, 5 * u); ctx.closePath(); }
  else if (B.shape === 'heart') { const bt = 1 + .22 * Math.pow(Math.max(0, Math.sin(now / 160 + seed)), 6); ctx.arc(0, 0, 5.5 * u * bt, 0, 7); }
  else ctx.arc(0, 0, 5.5 * u, 0, 7);
  ctx.fill(); ctx.lineWidth = .8 * u; ctx.strokeStyle = fzRgba(B.c0, .8); ctx.stroke();
  if (B.shape === 'crystal') { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .7 * u; ctx.beginPath(); ctx.moveTo(8 * u, 0); ctx.lineTo(-9 * u, 0); ctx.moveTo(0, -5 * u); ctx.lineTo(0, 5 * u); ctx.stroke(); }
  if (B.shape === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,200,.95)'; ctx.lineWidth = 1 * u; for (let q = 0; q < 2; q++) { let a = seed + q * 3 + ((now / 70) | 0), px = 0, py = 0; ctx.beginPath(); ctx.moveTo(px, py); for (let j = 0; j < 4; j++) { a += Math.sin(j * 5 + now / 40) * 1.1; px += Math.cos(a) * 3.2 * u; py += Math.sin(a) * 3.2 * u; ctx.lineTo(px, py); } ctx.stroke(); } }
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(1.4 * u, -1.8 * u, 1.2 * u, 0, 7); ctx.fill();   // 반짝임
  ctx.restore();
}
function harmShell(s, A, now, an) {
  const P = s.path, i = Math.min(P.length - 1, Math.floor(A.i));
  const PS = A.pays && A.pays.length ? A.pays : [A.pay], st = s._hs || (s._hs = { seed: Math.random() * 6.28 });
  if (i < 1) { if (an) drawShell(an); return; }
  const [x, y] = ptAt(P, A.i), [px, py] = P[Math.max(0, i - 3)], ang = Math.atan2(y - py, x - px), bx = -Math.cos(ang), by = -Math.sin(ang), u = Z * (s.small ? .65 : 1) * (PS.includes('heavy') ? 1.15 : 1);
  const c = { x, y, bx, by, u, now, seed: st.seed };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; PS.forEach(k => { const f = HS_FX[k]; if (f) { ctx.save(); try { f(c); } catch (e) {} ctx.restore(); } }); ctx.restore();   // 꼬리·결정처럼 몸체 뒤에 붙는 것
  if (an) { if (an.kind === 'splitter' || an.kind === 'burster') harmOrb(an, FZ_COL[an.kind], u); else if (an.kind === 'basic' && PS[0] && FZ_COL[PS[0]]) elemBody(an, PS.find(k => EL_BODY[k]) || PS[0], u, now, st.seed); else drawShell(an); }   // 🔮 기본탄 + 원소(각인 · 유물 · 융합): 원소 색과 모양의 몸체   // 분열·파열: 시한폭탄 모양 대신 깔끔한 빛 구슬
  ctx.save(); ctx.globalCompositeOperation = 'lighter';   // 몸체 위: 두 탄 색이 섞인 얇은 테 (하나의 탄이라는 표시)
  const cc = A.kind === 'basic' && FZ_COL[PS[0]] ? FZ_COL[PS.find(k => EL_BODY[k]) || PS[0]] : mixHex(FZ_COL[A.kind] || '#ffffff', FZ_COL[PS[0]] || '#ffffff', .6); ctx.strokeStyle = fzRgba(cc, .55); ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(x, y, 6.5 * u, 0, 7); ctx.stroke(); ctx.restore();
}
function fzShell(s, A, now, an) {
  if (an) drawShell(an);   // 1) 몸체: 궤도를 맡은 탄의 모양 그대로 (레이저는 빔이 이미 그려져 있어 생략)
  const P = s.path, i = Math.min(P.length - 1, Math.floor(A.i)); if (i < 1) return;
  const PS = A.pays && A.pays.length ? A.pays : [A.pay], pay = PS[0], cb = FZ_COL[pay] || '#ff3b5c', u = Z * (s.small ? .65 : 1), st = s._fz || (s._fz = { px: [], seed: Math.random() * 6.28 });
  const [x, y] = P[i], [px, py] = P[Math.max(0, i - 3)], ang = Math.atan2(y - py, x - px), bx = -Math.cos(ang), by = -Math.sin(ang);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // 2) 효과 탄의 기운이 몸체를 감싸요
  const pu = .85 + .15 * Math.sin(now / 160 + st.seed), hg = ctx.createRadialGradient(x, y, 2 * u, x, y, 20 * u * pu);
  hg.addColorStop(0, fzRgba(cb, .55)); hg.addColorStop(.5, fzRgba(cb, .18)); hg.addColorStop(1, fzRgba(cb, 0));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, 20 * u * pu, 0, 7); ctx.fill();
  // 3) 효과 탄 색의 작은 구슬이 몸체 둘레를 돌아요 (융합의 표시) + 짧은 궤적
  const oa = now / 170 + st.seed, R = 12 * u;
  ctx.lineCap = 'round'; ctx.strokeStyle = fzRgba(cb, .45); ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.arc(x, y, R, oa - 1.6, oa); ctx.stroke();
  const ox = x + Math.cos(oa) * R, oy = y + Math.sin(oa) * R * .55, og = ctx.createRadialGradient(ox, oy, 0, ox, oy, 5 * u);
  og.addColorStop(0, '#ffffff'); og.addColorStop(.4, fzRgba(cb, .9)); og.addColorStop(1, fzRgba(cb, 0)); ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ox, oy, 5 * u, 0, 7); ctx.fill();
  if (PS[1]) { const c2 = FZ_COL[PS[1]] || '#00f0ff', o2 = oa + Math.PI, x2 = x + Math.cos(o2) * R, y2 = y + Math.sin(o2) * R * .55, g2 = ctx.createRadialGradient(x2, y2, 0, x2, y2, 5 * u); g2.addColorStop(0, '#ffffff'); g2.addColorStop(.4, fzRgba(c2, .9)); g2.addColorStop(1, fzRgba(c2, 0)); ctx.strokeStyle = fzRgba(c2, .45); ctx.beginPath(); ctx.arc(x, y, R, o2 - 1.6, o2); ctx.stroke(); ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x2, y2, 5 * u, 0, 7); ctx.fill(); }   // ⚡ 3중 융합: 두 번째 효과 구슬이 반대편에서 돌아요
  ctx.restore();
  // 4) 꼬리: 효과 탄의 특징이 흩날려요
  if (st.px.length < 40 && Math.random() < .55 * FS) { const pk = PS[Math.random() * PS.length | 0], T = FZ_PT[pk] || ['dot', 0, FZ_COL[pk] || cb], sd = (Math.random() - .5) * 8 * u; st.px.push({ x: x + bx * 8 * u - by * sd, y: y + by * 8 * u + bx * sd, vx: bx * (.4 + Math.random() * .6) * u + (Math.random() - .5) * .4 * u, vy: by * (.4 + Math.random() * .6) * u + T[1] * .5 * u, r: (1.6 + Math.random() * 1.6) * u, a0: Math.random() * 6.28, t: 0, l: 26 + Math.random() * 24, T }); }
  st.px = st.px.filter(q => q.t < q.l);
  ctx.save();
  st.px.forEach(q => {
    const T = q.T, a = 1 - q.t / q.l, c = T[2]; q.x += q.vx * FS; q.y += q.vy * FS; q.vy += T[1] * .02 * FS; q.t += FS;
    ctx.globalCompositeOperation = T[0] === 'smoke' || T[0] === 'rock' ? 'source-over' : 'lighter';
    ctx.fillStyle = fzRgba(c, .85 * a); ctx.strokeStyle = fzRgba(c, .85 * a); ctx.lineWidth = Math.max(.8, q.r * .5);
    const r = q.r, k = T[0];
    if (k === 'ember' || k === 'dot') { ctx.beginPath(); ctx.arc(q.x, q.y, r * (k === 'ember' ? a + .3 : 1), 0, 7); ctx.fill(); }
    else if (k === 'flake') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a0 + q.t * .05); for (let n = 0; n < 3; n++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-r * 1.4, 0); ctx.lineTo(r * 1.4, 0); ctx.stroke(); } ctx.restore(); }
    else if (k === 'drop') { ctx.beginPath(); ctx.arc(q.x, q.y, r * .9, 0, Math.PI); ctx.lineTo(q.x, q.y - r * 2); ctx.closePath(); ctx.fill(); }
    else if (k === 'smoke') { ctx.fillStyle = fzRgba(c, .35 * a); ctx.beginPath(); ctx.arc(q.x, q.y, r * (2.2 - a), 0, 7); ctx.fill(); }
    else if (k === 'needle') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a0); ctx.beginPath(); ctx.moveTo(-r * 1.5, 0); ctx.lineTo(r * 1.5, 0); ctx.stroke(); ctx.restore(); }
    else if (k === 'spiral') { const sp = q.a0 + q.t * .25, sr = r * 3 * a; ctx.beginPath(); ctx.arc(q.x + Math.cos(sp) * sr, q.y + Math.sin(sp) * sr, r * .7, 0, 7); ctx.fill(); }
    else if (k === 'spark') { if (Math.random() < .6) { ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + (Math.random() - .5) * r * 4, q.y + (Math.random() - .5) * r * 4); ctx.lineTo(q.x + (Math.random() - .5) * r * 4, q.y + (Math.random() - .5) * r * 4); ctx.stroke(); } }
    else if (k === 'gear') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a0 + q.t * .12); ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, 7); ctx.stroke(); for (let n = 0; n < 6; n++) { const g = n * Math.PI / 3; ctx.fillRect(Math.cos(g) * r * 1.5 - r * .3, Math.sin(g) * r * 1.5 - r * .3, r * .6, r * .6); } ctx.restore(); }
    else if (k === 'rock') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a0); ctx.fillRect(-r * .8, -r * .6, r * 1.6, r * 1.2); ctx.restore(); }
    else if (k === 'ring') { ctx.beginPath(); ctx.arc(q.x, q.y, r * (2.4 - 1.4 * a), 0, 7); ctx.stroke(); }
    else if (k === 'streak') { ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 6, q.y - q.vy * 6); ctx.stroke(); }
  });
  ctx.restore();
  // 5) 아주 가끔 한 순간: 빨강·청록 테두리가 살짝 어긋나요 (시스템 오류의 흔적)
  if (((now / 1300 + st.seed) % 1) < .05) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.4 * u;
    ctx.strokeStyle = 'rgba(0,240,255,.6)'; ctx.beginPath(); ctx.arc(x - 2.5 * u, y, 9 * u, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,59,120,.6)'; ctx.beginPath(); ctx.arc(x + 2.5 * u, y, 9 * u, 0, 7); ctx.stroke(); ctx.restore();
  }
}
function lockGhost(s, A, now) {   // 🔒 절대 추적 유도탄: 보랏빛 유령 기운 + 목표를 잇는 가는 조준선 · 땅속을 지날 땐 더 진하게
  const P = s.path, i = Math.min(P.length - 1, Math.floor(A.i)), [x, y] = P[i], tg = s.tgt != null && st.players[s.tgt];
  const under = y > (st.terrain[clamp(Math.round(x), 0, W - 1)] || 1e9), pu = .8 + .2 * Math.sin(now / 90);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const R = (under ? 24 : 16) * Z * pu, g = ctx.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(240,220,255,${under ? .9 : .6})`); g.addColorStop(.35, `rgba(190,120,255,${under ? .55 : .3})`); g.addColorStop(1, 'rgba(140,60,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  if (tg && tg.hp > 0) { const ty = tg.y - 10 * TS; ctx.setLineDash([6 * Z, 8 * Z]); ctx.lineDashOffset = -now / 30; ctx.strokeStyle = 'rgba(200,140,255,.35)'; ctx.lineWidth = 1.4 * Z; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tg.x, ty); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(220,170,255,.6)'; ctx.lineWidth = 1.6 * Z; const rr = 16 * Z, rot = now / 400; for (let k = 0; k < 4; k++) { const a0 = rot + k * Math.PI / 2; ctx.beginPath(); ctx.arc(tg.x, ty, rr, a0, a0 + .7); ctx.stroke(); } }   // 목표에 걸린 락온 표식
  ctx.restore();
}
function drawLzBolt(P, i, n0) {   // 레이저 줄기: 머리에서 뒤로 짧게 남는 청록 빛
  const a = ptAt(P, i), b = ptAt(P, Math.max(n0, i - 4));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(95,246,255,.35)'; ctx.lineWidth = 9 * Z; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.stroke();
  ctx.strokeStyle = '#e8ffff'; ctx.lineWidth = 2.4 * Z; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(a[0], a[1], 3.2 * Z, 0, 7); ctx.fill(); ctx.restore();
}
function fzTrail(path, i) {
  const k = Math.min(path.length - 1, Math.floor(i)), p = path[k]; if (!p) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let n = 0; n < 3; n++) { const q = path[Math.max(0, k - 2 - n * 3)]; if (!q) break; const j = (Math.random() - .5) * 10 * Z;
    ctx.fillStyle = n % 2 ? 'rgba(0,240,255,.55)' : 'rgba(255,59,120,.55)'; ctx.fillRect(q[0] + j - 4 * Z, q[1] - (2 + Math.random() * 3) * Z, (6 + Math.random() * 8) * Z, 2.2 * Z); }
  if (Math.random() < .35) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(p[0] + (Math.random() - .5) * 26 * Z, p[1] + (Math.random() - .5) * 18 * Z, 3 * Z, 3 * Z); }
  ctx.restore();
}
function fzBurst(pay, x, y) {
  if (pay === 'water') waterBurst(x, y); else if (pay === 'frost') frostBurst(x, y); else if (pay === 'cactus') cactusBurst(x, y);
  else if (pay === 'shadow') spawnBoom(x, y, .7); else if (pay === 'swap') (FX.portals = FX.portals || []).push({ x, y: y + 26 * TS, t: 18, out: true });
  else if (pay === 'heavy' || pay === 'explosive' || pay === 'mortar' || pay === 'burster') { spawnBoom(x, y - 6, pay === 'heavy' ? 2.6 : 1.8); FX.shake = Math.max(FX.shake, 12); }
  else if (pay === 'incendiary') spawnBoom(x, y, 1.2);
  FX.fzs = (FX.fzs || []).concat(Array.from({ length: 10 }, () => ({ x: x + (Math.random() - .5) * 120, y: y - Math.random() * 90, w: 8 + Math.random() * 30, h: 3 + Math.random() * 7, c: Math.random() < .5 ? 0 : 1, t: 0, l: 14 + Math.random() * 16 })));
  FX.flash = Math.max(FX.flash || 0, .12);
}
function drawFzShards() {   // 깨진 화면 조각 (월드 좌표)
  if (!FX.fzs || !FX.fzs.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  FX.fzs = FX.fzs.filter(q => q.t < q.l);
  FX.fzs.forEach(q => { const a = 1 - q.t / q.l, jx = (Math.random() - .5) * 8 * Z; ctx.fillStyle = q.c ? `rgba(0,240,255,${.6 * a})` : `rgba(255,59,120,${.6 * a})`; ctx.fillRect(q.x + jx, q.y, q.w * Z, q.h * Z); q.t += FS; });
  ctx.restore();
}
function cactusBurst(x, y) {   // 착탄: 가시와 초록 조각이 사방으로 튀어요
  FX.spines = FX.spines || [];
  for (let k = 0; k < 18; k++) { const a = -Math.PI * (k / 17), sp = 5 + Math.random() * 5; FX.spines.push({ x, y: y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 22 + Math.random() * 10, w: .8 }); }
  for (let k = 0; k < 8; k++) { const a = -Math.PI * Math.random(), sp = 2 + Math.random() * 4; FX.spines.push({ x, y: y - 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, t: 0, life: 36, chip: true, r: Math.random() * 6 }); }
}
function paintThornBall(r, now, seed) {   // 탱크에 박힌 선인장: 날아가는 캑터스 탄과 똑같은 모양 (초록 네온 공 · 흰 테두리 · 흰 가시 6개 · 굴러가는 골) · r 은 공 반지름
  const c = ctx, k = r / 5.8, G2 = '#6fd24a'; c.save(); c.scale(k, k); c.lineCap = 'round';
  c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 0, 0, 0, 14); g.addColorStop(0, rgba(G2, .55)); g.addColorStop(1, rgba(G2, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); c.restore();
  const p = new Path2D(); p.arc(0, 0, 5.8, 0, 7); c.fillStyle = rgba(G2, .95); c.fill(p);
  c.save(); c.clip(p); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; const x = 6 - ((now / 1000 * 1.2 + seed * .37) % 1) * 12; c.beginPath(); c.ellipse(x * .4, 0, 1.6, 5.8, 0, 0, 7); c.stroke(); c.restore();
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,.92)'; c.stroke(p);
  for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2 + seed; c.beginPath(); c.moveTo(Math.cos(a) * 6.4, Math.sin(a) * 6.4); c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); c.stroke(); }
  c.restore();
}
function drawThorn(p, i, dir, tilt, now) {   // 탱크에 박힌 선인장 (탱크 좌표계 · TS 배율 안) · 톡 박히며 통통 · 남은 차례는 꽃잎 점
  if (!thornT[i]) thornT[i] = now;
  const u = Math.min(1, (now - thornT[i]) / 420), pop = u < 1 ? 1 + Math.sin(u * Math.PI) * .45 - (1 - u) * .6 : 1;
  ctx.save(); ctx.rotate(tilt); ctx.translate(THORN_AT[0] * dir, THORN_AT[1]); ctx.rotate(Math.sin(now / 380 + i) * .06 - .2 * dir); ctx.scale(pop, pop);
  paintThornBall(7.5, now, i);
  ctx.restore();
}
function prickFx(f, q) { setTimeout(() => prickNow(f, q), 750); }   // 방금 쏜 탄의 피해 숫자와 겹치지 않게 조금 뒤에
function prickNow(f, q) {   // 자기 차례 시작: 박힌 선인장의 가시가 따끔 · 다 끝나면 툭 떨어져요
  const v = vis[f.i] || q, cx = v.x + THORN_AT[0] * (aims[f.i] > 90 ? -1 : 1) * TS, cy = v.y + THORN_AT[1] * TS;
  FX.spines = FX.spines || [];
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, sp = 3 + Math.random() * 2; FX.spines.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 14, w: .7, nog: true }); }
  if (f.d > 0) FX.floats.push({ x: v.x, y: v.y - 150, t: 0, txt: '🌵 따끔! -' + f.d + (f.left > 0 ? ` (${f.left}번 남음)` : ' · 툭!'), big: false });
  FX.shake = Math.max(FX.shake, 2.5); SFX.prick(v.x); if (f.d > 0) SFX.clang(v.x, f.d);
  if (f.left <= 0) FX.spines.push({ x: cx, y: cy, vx: (Math.random() - .5) * 3, vy: -4, t: 0, life: 55, ball: true, r: 0 });   // 다 끝난 선인장이 툭 떨어져요
}
function drawSpines() {   // 날아가는 가시 (빛나는 바늘) · 초록 조각 · 떨어지는 선인장
  const L = FX.spines; if (!L || !L.length) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let k = L.length - 1; k >= 0; k--) {
    const p = L[k]; p.t += FS; if (p.t < 0) continue;
    if (p.t > p.life) { L.splice(k, 1); continue; }
    p.x += p.vx * FS; p.y += p.vy * FS; if (!p.nog) p.vy += (p.chip || p.ball ? .35 : .12) * FS;
    const a = Math.min(1, (p.life - p.t) / 8);
    if (p.ball) { ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.r += .12 * FS); ctx.scale(TS, TS); paintThornBall(7.5, performance.now(), 0); ctx.restore(); continue; }
    if (p.chip) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r += .2 * FS); ctx.fillStyle = `rgba(95,190,60,${a})`; ctx.fillRect(-3 * Z, -1.6 * Z, 6 * Z, 3.2 * Z); ctx.restore(); continue; }
    const v = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / v, uy = p.vy / v, len = 12 * Z * p.w;
    ctx.strokeStyle = `rgba(160,255,110,${.35 * a})`; ctx.lineWidth = 4 * Z; ctx.beginPath(); ctx.moveTo(p.x - ux * len, p.y - uy * len); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = `rgba(255,250,215,${a})`; ctx.lineWidth = 1.4 * Z; ctx.beginPath(); ctx.moveTo(p.x - ux * len * .8, p.y - uy * len * .8); ctx.lineTo(p.x + ux * 2 * Z, p.y + uy * 2 * Z); ctx.stroke();
  }
  ctx.restore();
}
function drawWater() {   // 물 범위: 서버의 원형 범위 안에서 '땅 위쪽'만 물로 차올라요 — 밑면이 지형을 따라가고(경사·구덩이에 고여요), 수면은 출렁이며 · 깊이 그라데이션 + 물결 + 빛무늬 + 거품
  if (!st || !st.water || !st.water.length) return;
  const now = performance.now(), gy = x => st.terrain[Math.max(0, Math.min(W - 1, Math.round(x)))];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  st.water.forEach((f, fi) => {
    if (f.x + f.r * 1.2 < VX0 || f.x - f.r * 1.2 > VX1) return;
    if (!waterSeen.has(f.id)) waterSeen.set(f.id, now);
    const g0 = Math.min(1, (now - waterSeen.get(f.id)) / 600), ease = 1 - Math.pow(1 - g0, 3), R = Math.max(2, f.r * ease), fade = f.left <= 1 ? .55 : 1, y0 = f.y != null ? f.y : gy(f.x);
    // 열(column)별로 물 높이를 계산: 위는 출렁이는 원호, 아래는 땅(또는 원 아래쪽) — 땅이 원 위로 솟은 곳은 물이 없어요
    const xa = Math.max(0, Math.floor(f.x - R)), xb = Math.min(W - 1, Math.ceil(f.x + R)), cols = [];
    for (let x = xa; x <= xb; x += 6) {
      const dx = x - f.x, rw = R + (Math.sin(now / 420 + x / 55 + fi) * 3.2 + Math.sin(now / 230 + x / 27) * 1.6) * ease, hh = Math.sqrt(Math.max(0, rw * rw - dx * dx));
      const top = y0 - hh, ground = gy(x) - 1, bot = Math.min(y0 + hh, ground);
      cols.push({ x, top, bot: Math.max(top, bot), ok: bot - top > 1.5, gr: ground });
    }
    if (!cols.some(c => c.ok)) return;
    const region = () => { ctx.beginPath(); cols.forEach((c, k) => k ? ctx.lineTo(c.x, c.top) : ctx.moveTo(c.x, c.top)); for (let k = cols.length - 1; k >= 0; k--) ctx.lineTo(cols[k].x, cols[k].bot); ctx.closePath(); };
    const rim = fn => { let open = false; cols.forEach(c => { if (c.ok) { open ? ctx.lineTo(c.x, c.top) : ctx.moveTo(c.x, c.top); open = true; } else open = false; }); fn(); };   // 수면(위쪽 원호)만 따라 그려요
    // 1) 물 몸통: 아래로 갈수록 진한 파랑
    const body = ctx.createLinearGradient(0, y0 - R, 0, y0 + R * .45);
    body.addColorStop(0, `rgba(150,225,255,${.30 * fade})`); body.addColorStop(.5, `rgba(60,160,240,${.42 * fade})`); body.addColorStop(1, `rgba(20,90,200,${.62 * fade})`);
    region(); ctx.fillStyle = body; ctx.fill();
    ctx.save(); region(); ctx.clip();
    // 2) 중심에서 퍼지는 은은한 빛
    const gl = ctx.createRadialGradient(f.x, y0 - R * .25, 0, f.x, y0 - R * .25, R);
    gl.addColorStop(0, `rgba(210,245,255,${.35 * fade})`); gl.addColorStop(1, 'rgba(210,245,255,0)'); ctx.fillStyle = gl; ctx.fillRect(f.x - R, y0 - R, R * 2, R * 1.6);
    // 3) 가로로 흐르는 물결 줄무늬 (물 영역 안에서만 보여요)
    ctx.lineWidth = 2;
    for (let n = -2; n <= 6; n++) {
      const yy = y0 - R * (n / 7), hw = Math.sqrt(Math.max(0, R * R - (R * n / 7) ** 2));
      ctx.beginPath(); for (let x = -hw; x <= hw; x += 8) { const y = yy + Math.sin(now / 500 + x / 20 + n * 1.7) * 3; x === -hw ? ctx.moveTo(f.x + x, y) : ctx.lineTo(f.x + x, y); }
      ctx.strokeStyle = `rgba(215,245,255,${Math.max(.04, .22 - Math.abs(n) * .02) * fade})`; ctx.stroke();
    }
    // 4) 물속 빛무늬(코스틱): 천천히 일렁이는 밝은 조각
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 18; k++) {
      const u = (k * 37 + fi * 11) % 100 / 100, v = (k * 61) % 100 / 100, a = Math.PI * (1 + 1.25 * u - .125), rr0 = R * (.2 + .7 * v) + Math.sin(now / 700 + k) * 6;
      const x = f.x + Math.cos(a) * rr0, y = y0 + Math.sin(a) * rr0 * .92, tw = .5 + .5 * Math.sin(now / 380 + k * 2.1);
      ctx.fillStyle = `rgba(190,240,255,${.16 * tw * fade})`; ctx.beginPath(); ctx.ellipse(x, y, 14 + 8 * tw, 4 + 2 * tw, Math.sin(k) * .5, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // 5) 올라가는 거품 (땅에서 솟아요)
    for (let k = 0; k < 22; k++) {
      const u = (now / 2600 + k / 22) % 1, bx0 = f.x + (((k * 53 + fi * 31) % 100) / 100 * 2 - 1) * R * .85, bx = bx0 + Math.sin(u * 9 + k) * 5, br = 2 + (k % 4);
      const gnd = gy(bx0), depth = Math.max(0, gnd - (y0 - Math.sqrt(Math.max(0, R * R - (bx0 - f.x) ** 2))));
      if (depth < 12) continue;
      const by = gnd - 4 - u * depth * .9;
      ctx.beginPath(); ctx.arc(bx, by, br * ease, 0, 7); ctx.strokeStyle = `rgba(230,250,255,${(1 - u) * .9 * fade})`; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${(1 - u) * .5 * fade})`; ctx.beginPath(); ctx.arc(bx - br * .3, by - br * .3, br * .28, 0, 7); ctx.fill();
    }
    ctx.restore();
    // 6) 수면 테두리: 밝은 선 + 흐르는 하이라이트 + 튀는 물방울
    rim(() => { ctx.strokeStyle = `rgba(200,242,255,${.95 * fade})`; ctx.lineWidth = 3; ctx.stroke(); });
    rim(() => { ctx.setLineDash([22, 30]); ctx.lineDashOffset = -now / 30; ctx.strokeStyle = `rgba(255,255,255,${.85 * fade})`; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); });
    for (let k = 0; k < 7; k++) {
      const u = (now / 1500 + k / 7) % 1, c = cols[Math.floor((((k * 43 + fi * 17) % 100) / 100) * cols.length)];
      if (!c || !c.ok) continue;
      ctx.beginPath(); ctx.arc(c.x, c.top - Math.sin(u * Math.PI) * 16, 2.2 * (1 - u) + .6, 0, 7); ctx.fillStyle = `rgba(215,245,255,${(1 - u) * .85 * fade})`; ctx.fill();
    }
    // 7) 물에 잠긴 땅을 덮은 물막 (출렁여요) — 물이 닿은 구간만
    let open = false; ctx.beginPath();
    cols.forEach(c => { if (c.ok && Math.abs(c.bot - c.gr) < 3) { const y = c.gr - 1 + Math.sin(now / 260 + c.x / 24) * 1.4; open ? ctx.lineTo(c.x, y) : ctx.moveTo(c.x, y); open = true; } else open = false; });
    ctx.strokeStyle = `rgba(60,150,235,${.5 * fade})`; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = `rgba(200,244,255,${.9 * fade})`; ctx.lineWidth = 3; ctx.stroke();
  });
  ctx.restore();
}
function drawFrostFx() {
  if (!FX.frost.length) return;
  ctx.save(); ctx.lineJoin = 'round';
  FX.frost = FX.frost.filter(f => {
    f.t += FS; if (f.t >= f.l) return false;
    const u = f.t / f.l;
    if (f.ring) { ctx.strokeStyle = `rgba(200,240,255,${.8 * (1 - u)})`; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.ellipse(f.x, f.y - 3, 20 + u * 130, 6 + u * 34, 0, 0, 7); ctx.stroke(); return true; }
    f.x += f.vx * FS; f.y += f.vy * FS; f.vy += .35 * FS; f.r += f.w * FS;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.r); ctx.globalAlpha = Math.min(1, (1 - u) * 1.6);
    ctx.beginPath(); ctx.moveTo(0, -f.s * 1.5); ctx.lineTo(f.s * .7, 0); ctx.lineTo(0, f.s * 1.5); ctx.lineTo(-f.s * .7, 0); ctx.closePath();
    ctx.fillStyle = '#d8f6ff'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#7cc8ff'; ctx.stroke(); ctx.restore();
    return true;
  });
  ctx.restore();
}
function drawIce() {   // 얼어붙은 바닥: 반경 안의 '땅 표면'만 지형을 따라 얼어붙어요 — 얇은 얼음막 + 가장자리 서리 + 솟은 결정 + 낮게 깔리는 냉기 + 반짝임
  if (!st || !st.ice || !st.ice.length) return;
  const now = performance.now(), gy = x => st.terrain[Math.max(0, Math.min(W - 1, Math.round(x)))];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  st.ice.forEach((f, fi) => {
    if (f.x + f.r * 1.2 < VX0 || f.x - f.r * 1.2 > VX1) return;
    if (!iceSeen.has(f.id)) iceSeen.set(f.id, now);
    const g0 = Math.min(1, (now - iceSeen.get(f.id)) / 450), ease = 1 - Math.pow(1 - g0, 3), R = Math.max(2, f.r * ease), fade = f.left <= 1 ? .5 : 1, y0 = f.y != null ? f.y : gy(f.x);
    // 열별 계산: 원(서버 판정 범위) 안에 들어오는 땅만 얼어요. e = 가운데 1 → 가장자리 0 (얇아지며 자연스럽게 끝나요)
    const xa = Math.max(0, Math.floor(f.x - R)), xb = Math.min(W - 1, Math.ceil(f.x + R)), cols = [];
    for (let x = xa; x <= xb; x += 6) {
      const dx = x - f.x, g = gy(x), inside = dx * dx + (g - y0) * (g - y0) <= R * R, t = Math.min(1, Math.abs(dx) / R), e = inside ? Math.pow(1 - t * t, .6) : 0;
      cols.push({ x, g, e, ok: inside });
    }
    if (!cols.some(c => c.ok)) return;
    const runs = []; let cur = null;   // 끊기지 않은 구간별로 묶어요
    cols.forEach(c => { if (c.ok) { (cur || (cur = [])).push(c); } else if (cur) { runs.push(cur); cur = null; } }); if (cur) runs.push(cur);
    const band = (run, up, down) => { ctx.beginPath(); run.forEach((c, k) => k ? ctx.lineTo(c.x, c.g - up(c)) : ctx.moveTo(c.x, c.g - up(c))); for (let k = run.length - 1; k >= 0; k--) ctx.lineTo(run[k].x, run[k].g + down(run[k])); ctx.closePath(); };
    runs.forEach(run => {
      // 1) 땅 속으로 스민 푸른 서리 (땅 표면 아래 살짝)
      band(run, c => 0, c => 7 * c.e * ease); ctx.fillStyle = `rgba(110,190,245,${.35 * fade})`; ctx.fill();
      // 2) 얼음막: 땅 위로 얇게 덮인 반투명 얼음 (가운데가 가장 두꺼움)
      band(run, c => (5 + 6 * c.e) * c.e * ease, c => 0);
      const sheet = ctx.createLinearGradient(0, y0 - 16, 0, y0 + 4); sheet.addColorStop(0, `rgba(245,253,255,${.9 * fade})`); sheet.addColorStop(1, `rgba(150,215,255,${.65 * fade})`);
      ctx.fillStyle = sheet; ctx.fill();
      // 3) 윗면 하이라이트 선 + 땅 경계 선
      ctx.beginPath(); run.forEach((c, k) => { const y = c.g - (5 + 6 * c.e) * c.e * ease; k ? ctx.lineTo(c.x, y) : ctx.moveTo(c.x, y); });
      ctx.strokeStyle = `rgba(255,255,255,${.95 * fade})`; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.beginPath(); run.forEach((c, k) => k ? ctx.lineTo(c.x, c.g) : ctx.moveTo(c.x, c.g)); ctx.strokeStyle = `rgba(120,195,255,${.75 * fade})`; ctx.lineWidth = 1.6; ctx.stroke();
    });
    // 4) 얼음막 위 갈라진 금 (고정 위치 · 땅을 따라)
    ctx.strokeStyle = `rgba(255,255,255,${.45 * fade})`; ctx.lineWidth = 1;
    for (let k = 0; k < 9; k++) {
      const hx = f.x + (((k * 47 + fi * 29) % 100) / 100 - .5) * 1.7 * R, c0 = gy(hx);
      if (Math.abs(hx - f.x) > R * .9 || (hx - f.x) ** 2 + (c0 - y0) ** 2 > R * R) continue;
      const l = (8 + (k % 3) * 5) * ease; ctx.beginPath(); ctx.moveTo(hx, c0 - 2); ctx.lineTo(hx + l * .5, c0 - 5); ctx.lineTo(hx + l, c0 - 3); ctx.stroke();
    }
    // 5) 땅에서 솟은 얼음 결정: 가운데는 크고 가장자리는 작아요 · 면마다 밝기가 달라요
    for (let k = 0; k < 14; k++) {
      const hx = f.x + (((k * 47 + fi * 29) % 100) / 100 - .5) * 1.8 * R, gg = gy(hx), dx = Math.abs(hx - f.x);
      if (dx > R * .92 || dx * dx + (gg - y0) ** 2 > R * R) continue;
      const e = Math.pow(1 - (dx / R) ** 2, .7), h = (12 + (k % 4) * 8) * (.45 + .55 * e) * ease, w = (4.5 + (k % 3) * 1.6) * (.6 + .4 * e), lean = ((k % 5) - 2) * 1.6;
      if (h < 4) continue;
      ctx.beginPath(); ctx.moveTo(hx - w, gg + 1); ctx.lineTo(hx + lean, gg - h); ctx.lineTo(hx, gg + 1); ctx.closePath(); ctx.fillStyle = `rgba(235,250,255,${.92 * fade})`; ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx, gg + 1); ctx.lineTo(hx + lean, gg - h); ctx.lineTo(hx + w, gg + 1); ctx.closePath(); ctx.fillStyle = `rgba(130,200,250,${.88 * fade})`; ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx - w, gg + 1); ctx.lineTo(hx + lean, gg - h); ctx.lineTo(hx + w, gg + 1); ctx.strokeStyle = `rgba(255,255,255,${.85 * fade})`; ctx.lineWidth = 1; ctx.stroke();
    }
    // 6) 낮게 깔려 천천히 흐르는 냉기 안개 + 반짝이는 별빛
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 9; k++) {
      const u = (now / 5200 + k / 9) % 1, hx = f.x + (u * 2 - 1) * R * .95, gg = gy(hx), dx = Math.abs(hx - f.x);
      if (dx * dx + (gg - y0) ** 2 > R * R) continue;
      const rr = (20 + (k % 3) * 8) * ease, a = Math.sin(u * Math.PI) * .22 * fade, my = gg - 6 - (k % 3) * 4;
      const mg = ctx.createRadialGradient(hx, my, 0, hx, my, rr); mg.addColorStop(0, `rgba(190,235,255,${a})`); mg.addColorStop(1, 'rgba(190,235,255,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(hx, my, rr * 1.5, rr * .55, 0, 0, 7); ctx.fill();
    }
    for (let k = 0; k < 12; k++) {
      const hx = f.x + (((k * 61 + fi * 13) % 100) / 100 - .5) * 1.8 * R, gg = gy(hx), tw = Math.max(0, Math.sin(now / 320 + k * 1.9)), y = gg - 8 - (k % 4) * 6, r = (3 + 4 * tw) * ease;
      if (Math.abs(hx - f.x) > R * .92 || tw < .05 || (hx - f.x) ** 2 + (gg - y0) ** 2 > R * R) continue;
      ctx.strokeStyle = `rgba(230,250,255,${.9 * tw * fade})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx - r, y); ctx.lineTo(hx + r, y); ctx.moveTo(hx, y - r); ctx.lineTo(hx, y + r); ctx.stroke();
    }
    ctx.restore();
  });
  ctx.restore();
}
const isFrozen = (p, i) => !!p && p.hp > 0 && (p.frz > 0 || (!!st && st.frozen && st.turn === i && st.phase !== 'order'));
function drawFrozenBlock(p, tilt, now, i) {   // 탱크를 감싼 얼음덩이 (drawTank 의 탱크 좌표계 안에서 호출)
  ctx.save(); ctx.rotate(tilt);
  const pts = [[-27, -5], [-29, -22], [-20, -36], [0, -41], [20, -35], [29, -20], [27, -5]];
  ctx.beginPath(); pts.forEach(([x, y], n) => n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  ctx.fillStyle = lg(-41, -5, [[0, 'rgba(235,252,255,.55)'], [.5, 'rgba(150,215,255,.38)'], [1, 'rgba(90,170,240,.45)']]); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(240,253,255,.95)'; ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.6)';   // 얼음 면의 빛줄기
  ctx.beginPath(); ctx.moveTo(-20, -34); ctx.lineTo(-8, -8); ctx.moveTo(-6, -38); ctx.lineTo(4, -14); ctx.moveTo(14, -33); ctx.lineTo(22, -12); ctx.stroke();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 4; k++) { const tw = Math.max(0, Math.sin(now / 280 + k * 2 + i)); if (tw < .1) continue; const x = -18 + k * 12, y = -34 + (k % 2) * 14, r = 2 + 4 * tw; ctx.strokeStyle = `rgba(240,252,255,${tw})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); }
  ctx.restore(); ctx.restore();
}

const fireSeen = new Map();   // 불길 → 처음 보인 시각 (처음엔 땅에서 번져 올라와요)
function flameTongue(x, g, h, w, sway, fade) {   // 땅에 뿌리를 둔 불꽃 한 가닥: 겉(주황) · 속(노랑) · 심지(흰빛) 세 겹
  [[1, 'rgba(255,80,20,', .55], [.66, 'rgba(255,170,45,', .8], [.34, 'rgba(255,245,190,', .95]].forEach(([sc, col, al]) => {
    const hh = h * sc, ww = w * (.35 + .65 * sc);
    ctx.beginPath(); ctx.moveTo(x - ww, g);
    ctx.quadraticCurveTo(x - ww * .9, g - hh * .45, x + sway * sc, g - hh);
    ctx.quadraticCurveTo(x + ww * .9, g - hh * .45, x + ww, g);
    ctx.closePath(); ctx.fillStyle = col + (al * fade) + ')'; ctx.fill();
  });
}
function drawFires() {   // 소이탄 불길: 반경 안의 '땅 위'에서만 타올라요 — 지형을 따라 깔린 숯불 바닥 + 땅에 뿌리 박은 불꽃(가운데가 높고 가장자리는 낮게) + 튀는 불티
  if (!st.fires || !st.fires.length) return;
  const now = performance.now(), gy = x => st.terrain[Math.max(0, Math.min(W - 1, Math.round(x)))];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  st.fires.forEach((f, fi) => {
    if (f.x + f.r * 1.2 < VX0 || f.x - f.r * 1.2 > VX1) return;
    const rem = f.life - (now - (f.at || now)); if (rem <= 0) return;
    const key = Math.round(f.x) + '_' + f.r; if (!fireSeen.has(key) || now - fireSeen.get(key).last > 4000) fireSeen.set(key, { t0: now, last: now }); fireSeen.get(key).last = now;
    const g0 = Math.min(1, (now - fireSeen.get(key).t0) / 400), ease = 1 - Math.pow(1 - g0, 3), fade = Math.min(1, rem / 1000), y0 = f.y != null ? f.y : gy(f.x), R = f.r * ease;
    const xa = Math.max(0, Math.floor(f.x - R)), xb = Math.min(W - 1, Math.ceil(f.x + R)), cols = [];
    for (let x = xa; x <= xb; x += 6) {
      const dx = x - f.x, g = gy(x), inside = dx * dx + (g - y0) * (g - y0) <= R * R, t = Math.min(1, Math.abs(dx) / Math.max(1, R));
      cols.push({ x, g, ok: inside, e: inside ? Math.pow(1 - t * t, .55) : 0 });
    }
    if (!cols.some(c => c.ok)) return;
    const runs = []; let cur = null;
    cols.forEach(c => { if (c.ok) { (cur || (cur = [])).push(c); } else if (cur) { runs.push(cur); cur = null; } }); if (cur) runs.push(cur);
    // 1) 그을린 땅 + 숯불 바닥 (지형을 따라 깔려요)
    runs.forEach(run => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); run.forEach((c, k) => k ? ctx.lineTo(c.x, c.g + 1) : ctx.moveTo(c.x, c.g + 1)); for (let k = run.length - 1; k >= 0; k--) ctx.lineTo(run[k].x, run[k].g + 9 * run[k].e);
      ctx.fillStyle = `rgba(40,12,6,${.55 * fade})`; ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); run.forEach((c, k) => k ? ctx.lineTo(c.x, c.g - 1) : ctx.moveTo(c.x, c.g - 1)); for (let k = run.length - 1; k >= 0; k--) ctx.lineTo(run[k].x, run[k].g - 22 * run[k].e * (.85 + .15 * Math.sin(now / 150 + run[k].x / 30)));
      ctx.closePath(); ctx.fillStyle = `rgba(255,95,25,${.30 * fade})`; ctx.fill();   // 땅 위로 낮게 번진 열기
      ctx.beginPath(); run.forEach((c, k) => k ? ctx.lineTo(c.x, c.g - 1) : ctx.moveTo(c.x, c.g - 1));
      ctx.strokeStyle = `rgba(255,110,30,${.55 * fade})`; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = `rgba(255,225,130,${(.8 + .15 * Math.sin(now / 90)) * fade})`; ctx.lineWidth = 2.5; ctx.stroke();   // 달아오른 숯불 선
    });
    // 2) 땅에 뿌리 박은 불꽃 가닥들 (겹쳐 그려 가장 높은 곳이 가운데)
    ctx.globalCompositeOperation = 'lighter';
    const N = Math.max(10, Math.round(f.r / 4.5));
    for (let k = 0; k < N; k++) {
      const hx = f.x + (((k * 53 + fi * 17) % 100) / 100 - .5) * 1.92 * R, gg = gy(hx), dx = Math.abs(hx - f.x);
      if (dx * dx + (gg - y0) ** 2 > R * R) continue;
      const e = Math.pow(1 - (dx / Math.max(1, R)) ** 2, .55), fl = .75 + .25 * Math.sin(now / (110 + (k % 5) * 25) + k * 2.3), sway = Math.sin(now / 260 + k * 1.7) * 7 + (k % 3 - 1) * 3;
      const h = (34 + (k % 4) * 14) * e * fl * fade * ease, w = (9 + (k % 3) * 3) * (.55 + .45 * e);
      if (h < 5) continue;
      flameTongue(hx, gg + 1, h, w, sway, fade);
    }
    // 3) 위로 튀는 불티
    for (let k = 0; k < 14; k++) {
      const u = (now / 1100 + k * .37 + fi * .21) % 1, hx = f.x + (((k * 71 + fi * 11) % 100) / 100 - .5) * 1.7 * R + Math.sin(u * 6 + k) * 9, gg = gy(hx), dx = Math.abs(hx - f.x);
      if (dx * dx + (gg - y0) ** 2 > R * R) continue;
      const e = Math.pow(1 - (dx / Math.max(1, R)) ** 2, .5), by = gg - 14 - u * (60 + (k % 3) * 25) * e, r = (2.2 + (k % 3) * .6) * (1 - u * .6);
      ctx.fillStyle = `rgba(255,${200 - u * 90 | 0},70,${(1 - u) * .9 * fade})`; ctx.beginPath(); ctx.arc(hx, by, r, 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  });
  ctx.restore();
}
let _fs = null;
function flameSprite() {   // 불꽃 알갱이 그림을 한 번만 만들어 두고 재사용해요 (매 프레임 그라데이션 수십 개를 만들지 않도록)
  if (_fs) return _fs;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(.35, 'rgba(255,170,50,.85)'); gr.addColorStop(.7, 'rgba(255,90,25,.45)'); gr.addColorStop(1, 'rgba(220,40,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (_fs = c);
}

// 탱크 표시 위치: 서버가 알려 준 좌표(걸음마다 뚝뚝 바뀜)를 시간 기준으로 부드럽게 따라가요
function stepVis() {
  const ka = 1 - Math.exp(-FS * 16.667 / 55);   // 각도·파워는 정수로 툭툭 바뀌니까 화면에서는 부드럽게 따라가요
  if (cam.snap) { pv.a = my.angle; pv.p = my.power; }
  else { pv.a += (my.angle - pv.a) * ka; pv.p += (my.power - pv.p) * ka; if (Math.abs(my.angle - pv.a) < .01) pv.a = my.angle; if (Math.abs(my.power - pv.p) < .01) pv.p = my.power; }
  st.players.forEach((p, i) => {
    const t = i === me ? pv.a : aims[i];
    if (aimVis[i] === undefined || cam.snap) aimVis[i] = t; else { aimVis[i] += (t - aimVis[i]) * ka; if (Math.abs(t - aimVis[i]) < .01) aimVis[i] = t; }
  });
  const k = 1 - Math.exp(-FS * 16.667 / 70);
  st.players.forEach((p, i) => {
    const v = vis[i];
    if (!v || cam.snap || (teleSnap[i] && teleSnap[i] > performance.now() && Math.abs(p.x - v.x) > 4) || Math.abs(p.x - v.x) > 260 || Math.abs(p.y - v.y) > 400) { vis[i] = { x: p.x, y: p.y }; return; }
    v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * k;
    if (Math.abs(p.x - v.x) < .05) v.x = p.x; if (Math.abs(p.y - v.y) < .05) v.y = p.y;
  });
}

// 🗺️ 어드벤처 테마 날씨 (화면 위에 은은하게): 반딧불 · 모래바람 · 눈 · 불씨 · 안개 · 흙먼지 · 수정 반짝임 · 별빛 · 용접 불꽃 · 심연의 티끌 · 폭풍우
const TFX = { k: null, ps: [], flash: 0 };
function themeFx() {
  const k = st && st.type === 'state' && st.adv && st.adv.th && FMAP.ADV_TH[st.adv.th] ? FMAP.ADV_TH[st.adv.th].fx : null;
  if (!k) { TFX.k = null; return; }
  const Wd = cv.width, Hd = cv.height, u = Math.max(1, Hd / 720), R = Math.random, wind = (st.wind || 0) * .06;
  const N = { bubble: 14, firefly: 7, sand: 22, snow: 38, ember: 20, mist: 3, dust: 14, sparkle: 10, star: 12, spark: 0, void: 16, rain: 55 }[k] || 0;   // 시야를 가리지 않게 적고 은은하게
  if (TFX.k !== k) { TFX.k = k; TFX.ps = []; for (let i = 0; i < N; i++) TFX.ps.push({ x: R() * Wd, y: R() * Hd, a: R() * 6.28, s: .5 + R(), t: R() * 1000 }); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const now = performance.now(), f = FS;
  if (k === 'spark' && R() < .04 * f) for (let i = 0; i < 6; i++) TFX.ps.push({ x: R() * Wd, y: -10, vx: (R() - .5) * 3 * u, vy: 2 * u + R() * 3 * u, life: 60 + R() * 40, s: 1, t: 0 });
  ctx.globalCompositeOperation = k === 'void' || k === 'mist' || k === 'sand' || k === 'dust' ? 'source-over' : 'lighter';
  for (const p of TFX.ps) {
    p.t += f;
    if (k === 'firefly') { p.a += (R() - .5) * .2 * f; p.x += Math.cos(p.a) * .5 * u * f; p.y += Math.sin(p.a) * .35 * u * f; const al = .08 + .1 * Math.sin(now / 400 + p.t * .05 + p.s * 9); const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 4 * u); g.addColorStop(0, `rgba(210,255,140,${Math.max(0, al)})`); g.addColorStop(1, 'rgba(160,255,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 4 * u, 0, 7); ctx.fill(); }
    else if (k === 'sand') { p.x += (2.4 + wind * 30 + p.s * 2) * u * f * (wind < 0 ? -1 : 1); p.y += Math.sin(p.t * .03 + p.s) * .3 * u; ctx.strokeStyle = `rgba(255,214,150,${.11 * p.s})`; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 26 * u * p.s * (wind < 0 ? -1 : 1), p.y); ctx.stroke(); }
    else if (k === 'bubble') { p.y -= (.4 + p.s * .7) * u * f; p.x += Math.sin(p.t * .03 + p.s * 6) * .3 * u * f; ctx.strokeStyle = `rgba(190,240,255,${.12 + .12 * p.s})`; ctx.lineWidth = u; ctx.beginPath(); ctx.arc(p.x, p.y, (1.5 + p.s * 2.5) * u, 0, 7); ctx.stroke(); }
    else if (k === 'snow') { p.y += (.6 + p.s * .9) * u * f; p.x += (Math.sin(p.t * .02 + p.s * 5) * .4 + wind * 8) * u * f; ctx.fillStyle = `rgba(235,248,255,${.18 + .17 * p.s})`; ctx.beginPath(); ctx.arc(p.x, p.y, (1 + p.s * 1.3) * u, 0, 7); ctx.fill(); }
    else if (k === 'ember') { p.y -= (.5 + p.s) * u * f; p.x += (Math.sin(p.t * .04 + p.s * 7) * .5 + wind * 6) * u * f; const al = .15 + .25 * Math.abs(Math.sin(p.t * .1 + p.s * 3)); ctx.fillStyle = `rgba(255,${140 + (p.s * 60 | 0)},60,${al})`; ctx.beginPath(); ctx.arc(p.x, p.y, (1 + p.s) * u, 0, 7); ctx.fill(); }
    else if (k === 'mist') { p.x += (.25 + p.s * .2) * u * f; const w = Wd * .6, h = Hd * .16, y = Hd * (.45 + .12 * (p.s - .5) * 3); const g = ctx.createRadialGradient(p.x, y, 0, p.x, y, w / 2); g.addColorStop(0, 'rgba(190,235,255,.07)'); g.addColorStop(1, 'rgba(190,235,255,0)'); ctx.fillStyle = g; ctx.save(); ctx.translate(p.x, y); ctx.scale(1, h / w * 2); ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, 7); ctx.restore(); ctx.fill(); }
    else if (k === 'dust') { p.x += (.5 + wind * 10) * u * f * p.s; p.y += Math.sin(p.t * .02 + p.s * 3) * .25 * u; ctx.fillStyle = `rgba(230,160,110,${.16 * p.s})`; ctx.beginPath(); ctx.arc(p.x, p.y, (1.2 + p.s * 1.6) * u, 0, 7); ctx.fill(); }
    else if (k === 'sparkle' || k === 'star') { const ph = (p.t * .012 + p.s * 3) % 1, al = Math.sin(ph * Math.PI) * (k === 'star' ? .35 : .45); if (ph < .02) { p.x = R() * Wd; p.y = R() * Hd * (k === 'star' ? .5 : 1); } const r = (k === 'star' ? 2 : 4) * u * (.6 + p.s * .6); ctx.strokeStyle = k === 'star' ? `rgba(255,220,250,${al})` : `rgba(215,180,255,${al})`; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x, p.y + r); ctx.stroke(); }
    else if (k === 'spark') { p.vy += .12 * u * f; p.x += p.vx * f; p.y += p.vy * f; p.life -= f; ctx.strokeStyle = `rgba(255,210,140,${Math.max(0, p.life / 100)})`; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); ctx.stroke(); }
    else if (k === 'void') { const cx = Wd * .5, cy = Hd * .35, dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy) || 1; p.x += (dx / d * .5 + -dy / d * .6) * u * f * p.s; p.y += (dy / d * .5 + dx / d * .6) * u * f * p.s; if (d < 20 * u) { p.x = R() * Wd; p.y = R() < .5 ? -5 : Hd + 5; } ctx.fillStyle = `rgba(190,150,255,${.25 * p.s})`; ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * u, 0, 7); ctx.fill(); }
    else if (k === 'rain') { p.y += (14 + p.s * 8) * u * f; p.x += (2 + wind * 30) * u * f; ctx.strokeStyle = `rgba(170,220,255,${.1 + .08 * p.s})`; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (2 + wind * 30) * u * 1.5, p.y - 16 * u); ctx.stroke(); }
    if (p.x > Wd + 40) p.x = -30; if (p.x < -40) p.x = Wd + 30; if (p.y > Hd + 30) { p.y = -20; p.x = R() * Wd; } if (p.y < -30) { p.y = Hd + 20; p.x = R() * Wd; }
  }
  if (k === 'spark') TFX.ps = TFX.ps.filter(p => p.life > 0);
  if (k === 'rain') { if (R() < .002 * f) TFX.flash = 1; if (TFX.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(200,240,255,${TFX.flash * .18})`; ctx.fillRect(0, 0, Wd, Hd); TFX.flash -= .08 * f; } }
  if (k === 'void') { ctx.globalCompositeOperation = 'source-over'; const g = ctx.createRadialGradient(Wd / 2, Hd / 2, Hd * .3, Wd / 2, Hd / 2, Hd); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,0,20,.45)'); ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd); }
  if (k === 'sand') { const g = ctx.createLinearGradient(0, Hd * .5, 0, Hd); g.addColorStop(0, 'rgba(255,190,110,0)'); g.addColorStop(1, 'rgba(255,190,110,.07)'); ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd); }
  ctx.restore();
}
const COSMIC_TH = {}, ADV_SCN = {};
function draw() {
  if (!st || st.type !== 'state') return;
  const aT = st.adv && st.adv.th && FMAP.ADV_TH[st.adv.th], sid = st.map + (aT ? ':' + st.adv.th : '');   // 🗺️ 어드벤처 테마: 하늘·네온 색을 테마 것으로
  const th = aT ? (ADV_SCN[sid] = ADV_SCN[sid] || { ...MAPS[st.map], neon: aT.neon, sky: aT.sky, adv: st.adv.th }) : st.mode === 'cosmic' ? (COSMIC_TH[st.map] = COSMIC_TH[st.map] || { ...MAPS[st.map], cosmic: true, neon: '#b48cff', sky: ['#020109', '#100b2a'] }) : MAPS[st.map], now = performance.now();   // 🌌 코스믹 모드는 우주 배경 · 달 표면
  if (sceneKey !== st.terrain) {
    let full = !sceneT || sceneMap !== sid || sceneKey === null, x0 = 0, x1 = 0;
    if (!full) {   // 지난번과 달라진 구간만 찾아요
      const A = sceneT, B = st.terrain; let lo = -1, hi = -1;
      for (let i = 0; i < B.length; i++) if (A[i] !== B[i]) { if (lo < 0) lo = i; hi = i; }
      if (lo < 0) { sceneKey = st.terrain; sceneT = B; }
      else { x0 = lo / K; x1 = hi / K; if (x1 - x0 > 1400) full = true; }
      if (lo < 0) { full = false; x0 = -1; }
    }
    if (x0 !== -1) {
      try { buildScene(th, st.terrain, th.cosmic ? st.map + 500 : aT ? 900 + st.map + 40 * Object.keys(FMAP.ADV_TH).indexOf(st.adv.th) : st.map, full ? undefined : x0, full ? undefined : x1); }
      catch (e) {   // 배경 생성이 실패해도 게임은 보이게: 단순 배경 + 지형만 그려요
        console.error('buildScene', e);
        const c = sceneCv.getContext('2d'); c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#0a1030'; c.fillRect(0, 0, W, H);
        c.fillStyle = th.neon; c.beginPath(); c.moveTo(0, H); st.terrain.forEach((y, x) => c.lineTo(x, y)); c.lineTo(W, H); c.closePath(); c.fill();
        edgePath = null;
      }
      sceneKey = st.terrain; sceneT = st.terrain; sceneMap = sid;
    }
  }
  const shk = FX.shake; FX.shake = shk < .25 ? 0 : shk * Math.pow(.86, FS);
  stepVis(); gravPull(); elemPull();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, cv.width, cv.height);
  updateCam();
  ctx.setTransform(SV, 0, 0, SV, (Math.random() - .5) * 2 * shk * SV, (Math.random() - .5) * 2 * shk * SV);
  const zz = zm.z;
  if (zz !== 1) { ctx.translate(VW / 2, VH / 2); ctx.scale(zz, zz); ctx.translate(-VW / 2, -VH / 2); }   // 화면 중앙 기준 축소
  ctx.translate(-cam.x, -cam.y);
  VX0 = cam.x + VW / 2 - VW / (2 * zz); VX1 = cam.x + VW / 2 + VW / (2 * zz); VY0 = cam.y + VH / 2 - VH / (2 * zz); VY1 = cam.y + VH / 2 + VH / (2 * zz);
  ctx.imageSmoothingQuality = 'low';
  { const sx0 = Math.max(0, VX0), sx1 = Math.min(W, VX1), sy0 = Math.max(0, VY0), sy1 = Math.min(H, VY1);   // 월드 밖은 그리지 않아요
    if (sx1 > sx0 && sy1 > sy0) ctx.drawImage(sceneCv, sx0 * S, sy0 * S, (sx1 - sx0) * S, (sy1 - sy0) * S, sx0, sy0, sx1 - sx0, sy1 - sy0); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff';
  twink.forEach(s => { const sx = s.x * K; if (sx < VX0 - 20 || sx > VX1 + 20) return; ctx.globalAlpha = .12 + .55 * Math.abs(Math.sin(now / 1000 * s.sp + s.ph)); ctx.beginPath(); ctx.arc(s.x * K, s.y * K, s.r * K, 0, 7); ctx.fill(); });
  if (TC && edgePath) { ctx.globalAlpha = .08 + .07 * Math.sin(now / 450); ctx.strokeStyle = TC.glow(1); ctx.lineWidth = 14; ctx.save(); ctx.scale(K, K); const vx0 = VX0 / K - 20, vx1 = VX1 / K + 20; edgePath.forEach(e => { if (e.x1 >= vx0 && e.x0 <= vx1) ctx.stroke(e.p); }); ctx.restore(); }   // 숨쉬는 지형 빛
  ctx.restore();

  try { drawWindFx(now); } catch (e) { console.error('windfx', e); }
  drawFires();
  drawIce();
  drawWater();
  try { if (st.cos || st.mode === 'cosmic') drawCosmic(now); } catch (e) { console.error('cosmic', e); }
  try { drawFzShards(); } catch (e) {}   // 🌌 블랙홀 · 위성 · 혜성 · 궤도 포격 표적 · 별똥별
  try { drawNature(now, false); } catch (e) { console.error('nature', e); }   // 🌋 재해 (탱크 뒤)
  drawTornado(false);   // 회오리 뒤쪽 (탱크 뒤)
  drawIntercept(now);
  drawRings(now);
  try { drawCrate(now); } catch (e) { console.error('crate', e); }   // 📦 보급 상자
  try { drawPortals(); } catch (e) { console.error('portal', e); }   // 🌀 텔레포트 포털
  if (st.target && (st.phase === 'order' || performance.now() < rankUntil)) drawTarget();
  const alive = st.players.map((p, i) => p.on && p.hp > 0 && !dying.has(i) && !p.far);
  const rp = st.players.map((p, i) => vis[i] ? { ...p, x: vis[i].x, y: vis[i].y + (p.lift ? Math.sin(now / 300 + i * 1.7) * 3.5 : 0) } : p);   // 회오리에 떠 있는 탱크는 둥실둥실
  try { drawDblAura(rp, alive, now); } catch (e) { console.error('dblaura', e); }   // 피해 2배: 붉은 오로라 (탱크 뒤)
  rp.forEach((p, i) => { if (alive[i]) drawTank(p, i, aimVis[i] ?? aims[i], isTurn(i)); });
  drawTornado(true);   // 회오리 앞쪽 (탱크 앞 · 탱크가 소용돌이 안에 들어간 것처럼)
  try { drawNature(now, true); } catch (e) { console.error('nature', e); }   // 🌋 재해 (탱크 앞: 운석·용암탄·먼지)
  rp.forEach((p, i) => { if (alive[i]) drawTag(p, i, isTurn(i)); });
  try { drawSupBadges(rp, alive); } catch (e) { console.error('supbadge', e); }
  drawDark(rp, alive);
  if (!blind) drawIcptFx(now);
  if ((zm.on || natZ < .999) && me >= 0 && alive[me]) {   // 축소 중: 내 탱크 위에 '나' 표시
    const p = rp[me], lk = Math.min(1 / zm.z, 2.4), bob = Math.sin(now / 180) * 8 * lk;
    ctx.save(); ctx.translate(p.x, p.y - 150 * lk + bob); ctx.scale(lk, lk); ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,6,16,.9)'; ctx.fillStyle = '#5dffb0';
    ctx.strokeText('▼ 나', 0, 0); ctx.fillText('▼ 나', 0, 0); ctx.restore();
  }
  const ordering = st.phase === 'order';
  if (!anim && st.winner === -1 && me >= 0 && alive[me] && (ordering ? canOrderFire() : st.turn === me)) drawPreview(ordering ? { ...rp[me], tank: 'basic' } : rp[me], pc(me));   // 순서 정하기는 모두 기본탄 물리

  if (anim) {
    const A = anim; let maxLen = A.carpet ? A.carpet.total : 0;
    const tail = A.kind === 'laser' ? 36 : A.kind === 'rail' ? 70 : A.kind === 'plasma' && A.plasma ? 60 : A.kind === 'echo' && A.echo ? 45 : 0;   // 레이저·레일건은 머리가 끝난 뒤에도 꼬리가 사라질 때까지 그려요
    const GR = DRILL_FR * FMAP.SHOT_SPEED;      // 관통탄이 탱크를 맞히면 그 자리에서 드릴로 갈아요
    if (A.kind === 'pierce') A.shells.forEach(s => drawTunnel(s.path, Math.min(A.i, s.path.length - 1), 1));
    A.shells.forEach(s => {
      const pz = A.kind === 'pierce' || (A.pay === 'pierce' && A.kind !== 'laser');   // ⚠ 융합: 효과로 붙은 관통탄도 드릴로 갈아요
      const tl = tail + (pz && s.hit != null ? GR : 0);
      maxLen = Math.max(maxLen, s.path.length + tl);
      if (A.i >= s.path.length + tl) return;
      const an = { lbn: s.lbn, lzr: A.lzr, tgt: s.tgt, dual: s.dual, hk: s.hk, sub: s.sub, sn0: s.n0, frag: s.frag, n0: A.el && A.el.n0 || 0, path: s.path, i: A.i, by: s.by ?? A.by, kind: A.kind, dud: A.dud, small: A.kind === 'cluster', big: A.kind === 'heavy' || A.kind === 'gravity', lv: A.rail ? A.rail.lv : 0, plasma: A.plasma, echo: A.echo, wmul: A.rail ? A.rail.wid / (RAIL_WF[A.rail.lv] * 20 * TS) : 1, z: s.jumbo ? 1.7 : s.small ? .65 : A.kind === 'bumper' ? [1.7, 1.3, 1][s.splits.filter(q => q <= A.i).length] : A.kind === 'sniper' ? .5 : A.kind === 'explosive' ? 1.25 : 0 };
      if (pz && !s.frag) pierceFx(A, s, an);
      if (s.lz) { if (A.i >= s.n0 && A.i < s.path.length) drawLzBolt(s.path, A.i, s.n0); return; }   // ⚠ 융합: 착탄 자리에서 쏘아진 레이저
      if (A.mo) an.mo = A.mo;
      const fzh = A.fz && A.kind !== 'laser' && !A.dud && !s.frag && A.i < s.path.length && !(A.kind === 'pierce' && s.hit != null && A.i > s.path.length - 2);
      if (fzh) { try { A.harm ? harmShell(s, A, now, an) : fzShell(s, A, now, an); } catch (e) { console.error('fz', e); } }   // ⚠ 융합탄: 궤도 탄 몸체 + 효과 탄의 기운·꼬리
      else drawShell(an);
      if (A.bsig && !s.frag) { try { drawBossSig(s, A, now); } catch (e) { console.error('bsig', e); } }   // 💥 보스 필살탄: 보스 색 기운 · 도는 문장 · 꼬리 + 착탄 효과
      if (s.lock && A.i < s.path.length) { try { lockGhost(s, A, now); } catch (e) {} }   // 🔒 절대 추적: 유령처럼 빛나며 지형을 뚫어요
      if (A.fz && A.kind === 'laser' && !A.dud && A.i < s.path.length) { try { fzShell(s, A, now, null); } catch (e) {} }   // 레이저 궤도: 빔 머리에 효과 탄의 기운
    });
    if (A.carpet) drawCarpet(A);
    A.i += (A.kind === 'sniper' ? 1.8 : A.kind === 'explosive' ? 1.35 : 1) * FMAP.SHOT_SPEED * FS;   // 스나이퍼는 빠르게 · 고폭탄은 탄속만큼 빠르게 (광폭탄·중력탄은 탄속 자체가 느려요)
    (A.icpt || []).forEach(ev => {   // 요격 이벤트: 포탄이 요격 범위에 들어선 순간
      if (ev.done || A.i < ev.idx) return; ev.done = true;
      const q = st.players[ev.by];
      SFX.icpt(ev.x, ev.ok);
      if (q) icptFx.push({ x0: ev.tx != null ? ev.tx : q.x, y0: (ev.ty != null ? ev.ty : q.y) - 24 * TS, x1: ev.x, y1: ev.y, ok: ev.ok, t0: performance.now() });
      if (ev.ok) { spawnBoom(ev.x, ev.y, 1.1); FX.shake = Math.max(FX.shake, 4); FX.floats.push({ x: ev.x, y: ev.y - 30, t: 0, txt: '🛡️ 요격 성공!', big: true }); }
      else FX.floats.push({ x: ev.x, y: ev.y - 30, t: 0, txt: '🛡️ 요격 실패…', big: false });
    });
    A.shells.forEach(s => {
      if ((A.kind === 'splitter' || A.kind === 'burster') && s.bnc && !s.sub) { A.bset = A.bset || new Set(); s.bnc.forEach(q => { if (A.i >= q && !A.bset.has(q)) { A.bset.add(q); const bp = s.path[Math.min(q, s.path.length - 1)]; elFx('dust', bp[0], bp[1], 4); SFX.thud(bp[0]); FX.shake = Math.max(FX.shake, 1.5); } }); }   // 분열탄: 땅에 튕길 때 흙먼지 (터지지 않아요)
      if (A.kind === 'bumper') { A.bset = A.bset || new Set(); s.splits.forEach(q => { const key = s.path[q][0] + ',' + q; if (A.i >= q && !A.bset.has(key)) { A.bset.add(key); spawnBoom(s.path[q][0], s.path[q][1], .3); SFX.boing(s.path[q][0], s.gen || 0); } }); }
      if (A.kind === 'laser' && s.lbn && s.lbn.length) { s.lset = s.lset || new Set(); s.lbn.forEach(q => { if (q > 0 && A.i >= q && !s.lset.has(q)) { s.lset.add(q); SFX.ping(s.path[Math.min(q, s.path.length - 1)][0], s.lset.size); } }); }   // 레이저가 벽에 반사될 때 팅   // 튈 때마다 작은 불꽃
      if (s.boomed || A.i < s.path.length) return;
      s.boomed = true; SFX.impact(A, s);   // 포탄마다 맞는 착탄음
      const e = s.path[s.path.length - 1];
      if (!A.order && A.kind !== 'pierce' && s.hit != null && A.pending && A.pending.players && A.pending.players[s.hit] && A.pending.players[s.hit].hp <= 0 && A.shells.filter(q => q.hit === s.hit).every(q => q.boomed)) killTank(s.hit, A.pending);   // 마지막 포탄에 맞은 순간 그 자리에서 폭발
      if (A.fz && s.impact && !s.frag) { if (A.grav && A.gt == null) { A.gt = 0; FX.shake = Math.max(FX.shake, 6); } if (A.zone && A.zt == null) A.zt = 0; (A.pays || [A.pay]).forEach(k => fzBurst(k, s.impact[0], s.impact[1])); }   // ⚠ 융합탄: 효과 탄의 착탄 연출
      if (A.kind === 'gravity' && !A.fz) { if (A.grav) { A.gt = 0; FX.shake = Math.max(FX.shake, 6); } }   // 중력탄: 착탄하면 블랙홀 시작 (폭발은 붕괴 때)
      else if (A.zone && s.impact && !A.fz) { A.zt = 0; spawnBoom(s.impact[0], s.impact[1], A.zone.kind === 'electro' ? .55 : .4); FX.shake = Math.max(FX.shake, 5); }   // 일렉트로·그라인더: 착탄하면 장판 시작 (땅은 안 파여요)
      else if (s.impact && A.order) spawnBoom(s.impact[0], s.impact[1], .9);   // 순서 정하기: 지형은 안 파여요
      else if (s.impact && A.kind === 'shadow') { spawnBoom(s.impact[0], s.impact[1], .7); FX.shake = Math.max(FX.shake, 3); }   // 섀도우: 작은 폭발 뒤에 어둠이 번져요
      else if (s.impact && A.kind === 'burster') { if (s.sub) spawnBoom(s.impact[0], s.impact[1], .5); else { spawnBoom(s.impact[0], s.impact[1], 2.1); spawnBoom(s.impact[0], s.impact[1] - 10, 1.2); elFx('shock', s.impact[0], s.impact[1]); FX.shake = Math.max(FX.shake, 14); FX.flash = Math.max(FX.flash, .22); } }   // 파열탄: 큰 폭발 + 충격파 고리 · 작은 탄 착탄
      else if (s.impact && A.kind === 'splitter') { if (s.sub) spawnBoom(s.impact[0], s.impact[1], .55); else { spawnBoom(s.impact[0], s.impact[1], 1.6); spawnBoom(s.impact[0], s.impact[1] - 8, .9); FX.shake = Math.max(FX.shake, 10); FX.flash = Math.max(FX.flash, .12); } }   // 분열탄: 3초 뒤 터짐 · 작은 탄 착탄
      else if (s.impact && ELK[A.kind] != null) elemImpact(A, s);   // 엘리먼트: 원소마다 다른 착탄 연출
      else if (s.impact && A.kind === 'swap') { spawnBoom(s.impact[0], s.impact[1], .7); (FX.portals = FX.portals || []).push({ x: s.impact[0], y: s.impact[1] + 26 * TS, t: 18, out: true }); }
      else if (s.impact && A.kind === 'cactus') { cactusBurst(s.impact[0], s.impact[1]); spawnBoom(s.impact[0], s.impact[1], .75); FX.shake = Math.max(FX.shake, 6); }   // 캑터스: 선인장이 솟으며 가시가 사방으로
      else if (s.impact && A.kind === 'water') { waterBurst(s.impact[0], s.impact[1]); spawnBoom(s.impact[0], s.impact[1], .9); }   // 물폭탄: 물보라가 사방으로 튀어요
      else if (s.impact && A.kind === 'frost') { frostBurst(s.impact[0], s.impact[1]); spawnBoom(s.impact[0], s.impact[1], .55); }   // 냉각탄: 얼음 파편이 사방으로 튀어요
      else if (s.impact && A.kind === 'pierce') spawnBoom(s.impact[0], s.impact[1], (s.hit == null ? 1 : .8) * (s.small ? .6 : 1));
      else if (s.impact) spawnBoom(s.impact[0], s.impact[1], A.kind === 'bumper' ? [1.6, 1.25, .95][s.gen || 0] : { cluster: .55, incendiary: 1.2, homing: 1.3, heavy: 3.4, explosive: 1.8, mortar: 2.2, pierce: 1, laser: .5, sniper: .75 }[A.kind] || 1.5);
      else if (A.dud) { spawnBoom(e[0], e[1], 1.1, true); FX.floats.push({ x: e[0], y: e[1] - 30, t: 0, txt: A.wet ? '💦 젖어서 불발!' : '불발!', big: false }); }
    });
    if (A.rail) A.rail.hits.forEach(h => {   // 레일 빔이 지나가는 순간 맞은 탱크에 불꽃 (치명타면 그 자리에서 폭발)
      if (h.done || A.i < h.idx) return; h.done = true;
      spawnBoom(h.x, h.y - 10, .7 + .2 * A.rail.lv); SFX.hit(h.x, 'rail', A.rail.lv); FX.shake = Math.max(FX.shake, 6 + 3 * A.rail.lv); FX.flash = Math.max(FX.flash, .05 * (A.rail.lv + 1));
      const q = A.pending && A.pending.players && A.pending.players[h.i]; if (q && q.hp <= 0) killTank(h.i, A.pending);
    });
    if (A.echo) A.echo.hits.forEach(h => {   // 에코 음파가 닿는 순간 맞은 탱크에 충격 (치명타면 그 자리에서 폭발)
      if (h.done || A.i < h.idx) return; h.done = true;
      spawnBoom(h.x, h.y - 10, .4); SFX.hit(h.x, 'echo'); FX.shake = Math.max(FX.shake, 4); FX.flash = Math.max(FX.flash, .03);
      const q = A.pending && A.pending.players && A.pending.players[h.i]; if (q && q.hp <= 0) killTank(h.i, A.pending);
    });
    if (A.plasma) A.plasma.hits.forEach(h => {   // 플라즈마 부채꼴이 닿는 순간 맞은 탱크에 불꽃 (치명타면 그 자리에서 폭발)
      if (h.done || A.i < h.idx) return; h.done = true;
      spawnBoom(h.x, h.y - 10, .45); SFX.hit(h.x, 'plasma'); FX.shake = Math.max(FX.shake, 5); FX.flash = Math.max(FX.flash, .04);
      const q = A.pending && A.pending.players && A.pending.players[h.i]; if (q && q.hp <= 0) killTank(h.i, A.pending);
    });
    if (A.zone && A.zt != null) {   // 일렉트로·그라인더 진행: 경로를 따라가며 닿는 순간마다 불꽃 (치명타면 그 자리에서 폭발)
      const dtMs = FS * 1000 / 60; A.zt += dtMs;
      const zs = [A].concat((A.zone.extra || []).map(zx => { const o = zx._a || (zx._a = { zone: zx }); o.zt = A.zt; return o; }));   // ⚠ 융합 다탄두: 장판이 여러 개
      zs.forEach(Z0 => { if (Z0.zt <= Z0.zone.ms + 300) drawZone(Z0, dtMs); Z0.zone.hits.forEach(h => {
        if (h.done || A.zt < h.t) return; h.done = true;
        const el = Z0.zone.kind === 'electro';   // 그라인더도 이제 틱 피해라 타격 연출은 작게 반복돼요
        drillBits(h.x, h.y - 6, Math.PI / 2, el ? 10 : 8, true); spawnBoom(h.x, h.y - 10, h.bolt ? .5 : el ? .25 : .22); if (el) SFX.zap(h.x); else SFX.grind(h.x); if (h.bolt) SFX.hit(h.x, 'plasma');
        FX.shake = Math.max(FX.shake, h.bolt ? 10 : el ? 5 : 6); FX.flash = Math.max(FX.flash, h.bolt ? .4 : el ? .1 : .04);
        const q = A.pending && A.pending.players && A.pending.players[h.i]; if (h.last && q && q.hp <= 0) killTank(h.i, A.pending);
      }); });
    }
    if (A.grav && A.gt != null) {   // 블랙홀 진행
      A.gt += FS; drawGrav(A);
      (A.grav.extra || []).forEach(gx => { const o = gx._a || (gx._a = { grav: gx }); o.gt = A.gt; drawGrav(o); });   // ⚠ 융합 다탄두: 블랙홀이 여러 개
      if (A.gt >= GV.pullA && A.gt < GV.boom) FX.shake = Math.max(FX.shake, 1.5 + 4 * (A.gt - GV.pullA) / (GV.boom - GV.pullA));
      if (A.gt >= GV.boom && !A.grav.boomed) {   // 붕괴 폭발: 땅이 파이고, 쓰러진 탱크는 그 자리에서 폭발
        A.grav.boomed = true; (A.grav.extra || []).forEach(gx => spawnBoom(gx.cx, gx.cy - 6, 2)); SFX.gravBoom(A.grav.cx); spawnBoom(A.grav.cx, A.grav.cy - 6, 2.8); spawnBoom(A.grav.cx, A.grav.cy - 6, 1.6); FX.flash = Math.max(FX.flash, .7); FX.shake = Math.max(FX.shake, 28);
        if (A.pending && A.pending.terrain) st.terrain = A.pending.terrain;
        if (A.pending && A.pending.players) A.pending.players.forEach((q, i) => { if (q.on && q.hp <= 0 && st.players[i] && st.players[i].hp > 0) killTank(i, A.pending); });
      }
    }
    if (A.el && A.elt != null) { A.elt += FS; elemPost(A); }   // 💧 밀어내기 · 🪨 흙더미 솟기
    if (A.i >= maxLen && !(A.el && A.elt != null && (A.el.push || A.el.mound) && A.elt < EL_FR) && !(A.grav && !(A.gt >= A.grav.frames)) && !(A.zone && !(A.zt >= A.zone.ms + 350))) { const next = A.pending; if (A.kind === 'pierce') A.shells.forEach(s => (FX.tunnels = FX.tunnels || []).push({ path: s.path, t: 0 })); fxFromDiff(st, next); anim = null; apply(next); if (A.order) showRank(A.ranks, A.seed); else if (A.by === me || (next && next.solo)) sendMsg({ type: 'landed' }); }
  }
  drawFx();
  drawFrostFx();
  drawWaterFx();
  try { drawSpines(); } catch (e) { console.error('spines', e); }
  drawElemFx();
  try { drawBossAbFx(); } catch (e) { console.error('bossAb', e); }
  drawLockOn();
  drawDrainFx();
  if (FX.flash > .01) { ctx.fillStyle = `rgba(255,255,255,${FX.flash})`; ctx.fillRect(-20, -20, W + 40, H + 40); FX.flash *= Math.pow(.78, FS); }
  drawOffscreen();
  try { drawGlitchMap(now); } catch (e) {}
}
// ⚠ 맵 오류 연출 (화면 좌표): 화면이 가로로 찢겨 밀리고 · 빨강/청록 블록 · 잡음 줄 · 바뀌는 순간 반전
function drawGlitchMap(now) {
  const f = natFx; if (!f || f.ev.k !== 'glitchmap') return;
  const el = now - f.t0, I = Math.max(0, Math.min(1, el / 300, (2200 - el) / 500)) * (.35 + .65 * Math.max(0, 1 - Math.abs(el - 1100) / 1000));
  if (I <= 0) return;
  const Wd = cv.width, Hd = cv.height;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const n = Math.round(3 + I * 14);
  for (let k = 0; k < n; k++) { const y = Math.random() * Hd, h = (4 + Math.random() * 46) * (Hd / 720), dx = (Math.random() - .5) * 2 * I * 90 * (Wd / 1280); try { ctx.drawImage(cv, 0, y, Wd, h, dx, y, Wd, h); } catch (e) {} }   // 가로로 찢겨 밀린 조각
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < Math.round(I * 18); k++) { ctx.fillStyle = Math.random() < .5 ? `rgba(0,240,255,${.25 * I})` : `rgba(255,40,120,${.25 * I})`; ctx.fillRect(Math.random() * Wd, Math.random() * Hd, (20 + Math.random() * 220) * (Wd / 1280), (3 + Math.random() * 16) * (Hd / 720)); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(255,255,255,${.12 * I})`; for (let k = 0; k < Math.round(I * 40); k++) ctx.fillRect(0, Math.random() * Hd, Wd, 1);   // 잡음 줄
  ctx.fillStyle = `rgba(0,0,0,${.1 * I})`; for (let y = 0; y < Hd; y += 4) ctx.fillRect(0, y, Wd, 1);   // 주사선
  if (el > 1060 && el < 1240) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(0, 0, Wd, Hd); ctx.globalCompositeOperation = 'source-over'; }   // 바뀌는 순간 화면 반전
  if (Math.random() < .5 * I) { ctx.font = `900 ${Math.round(28 * Hd / 720)}px 'Chakra Petch',monospace`; ctx.fillStyle = Math.random() < .5 ? '#ff3b5c' : '#00f0ff'; ctx.fillText(['ERR_MAP_0x' + (Math.random() * 65535 | 0).toString(16).toUpperCase(), 'TERRAIN.DAT CORRUPTED', 'REWRITING...', 'SEGFAULT', '0xDEADBEEF'][Math.random() * 5 | 0], Math.random() * Wd * .7, Math.random() * Hd); }
  ctx.restore();
}
// 프레임 시간을 재서 애니메이션 속도를 맞추고, 계속 느리면 화면 해상도를 한 단계씩 낮춰요
let lastT = 0, dtAvg = 0, slow = 0, qLock = 0, drawErr = 0, wdA = null, wdT = 0, lastErrMsg = '';
function forceFinishAnim(why) {   // 연출이 끝나지 않고 멈췄을 때: 연출을 버리고 서버가 보낸 최신 상태로 바로 넘어가요 (게임이 멈춘 채로 남지 않게)
  const A = anim; if (!A) return;
  console.error('forceFinishAnim', why);
  const next = A.pending; anim = null; wdA = null; drawErr = 0;
  if (next) { try { apply(next); } catch (e) { console.error('apply', e); } }
  if (A.order) { try { showRank(A.ranks, A.seed); } catch (e) {} }
  else if (A.by === me || (next && next.solo)) sendMsg({ type: 'landed' });
}
(function loop(t) {
  requestAnimationFrame(loop);   // 먼저 다음 프레임을 예약해요: 이 프레임에서 에러가 나도 화면이 영영 멈추지 않게
  if (lastT && t - lastT < 10) return;   // ⚡ 120Hz·144Hz 화면에서는 한 프레임씩 건너뛰어 60~72fps 로 그려요 (움직임은 시간 기준이라 속도는 같아요 · 배터리·발열 ↓)
  const dt = lastT ? Math.min(100, t - lastT) : 16.667; lastT = t;
  dtAvg = dtAvg ? dtAvg + (Math.min(dt, 50) - dtAvg) * .12 : dt;   // 최근 프레임 시간의 평균
  const dtUse = dt > dtAvg * 2.2 + 8 ? dtAvg * 1.6 : dt;          // 혼자 튄 프레임은 한꺼번에 몰아 움직이지 않고 완만하게 따라가요 (계속 느리면 평균이 올라가서 그대로 반영돼요)
  FS = Math.min(4, Math.max(.25, dtUse / 16.667));
  try { draw(); drawErr = 0; try { themeFx(); } catch (e2) {} }
  catch (e) {
    if (String(e) !== lastErrMsg) { lastErrMsg = String(e); console.error('draw', e); }
    if (++drawErr >= 20 && anim) forceFinishAnim('draw error: ' + e);   // 연출 도중 계속 에러가 나면 연출 종료 처리가 영영 실행되지 못해요
  }
  if (anim) {   // 안전장치: 같은 연출이 너무 오래 끝나지 않으면 강제로 넘겨요
    if (anim !== wdA) { wdA = anim; wdT = performance.now(); }
    else if (document.visibilityState === 'visible' && performance.now() - wdT > 30000) forceFinishAnim('anim timeout');
  } else wdA = null;
  try { hpHud(); } catch (e) { console.error('hpHud', e); }
  try { advHud(); } catch (e) { console.error('advHud', e); }
  try { specHud(); } catch (e) { console.error('specHud', e); }   // 체력 카드에 문제가 생겨도 게임은 계속 돌아가요
  if (!$('game').hidden && document.visibilityState === 'visible') {
    slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (qLock > 0) qLock--;
    if (slow > 45 && !qLock) { slow = 0; qLock = 180; if (!LITE) LITE = true; else if (SV > .75) { QCAP = Math.max(.75, SV - .25); layout(); } }
  }
})(0);

drawTanks($('home'));
show('menu');
layout();
if ($('url').value.trim()) connect(); else setConn(0, '서버 URL을 입력해 주세요');

// ===== 튜토리얼 =====
// 서버가 '연습 방'(snapshot 의 tut)을 만들어 주면(쉬운 AI 1명 · 로비 없이 바로 시작 · 점수 없음 · 제한시간 넉넉),
// 화면 위에 단계별 말풍선과 노란 강조 테두리를 얹어요. 단계는 게임 상태(순서 정하기 → 증강 → 내 차례 → 결과)를 보고 자동으로 넘어가요.
const tutSt = { step: '', f: {}, wasMy: false, shot: false, resultDone: false, turns: 0, ang0: 90, pw0: 50, tipUntil: 0, tipN: 0, augPicked: false, enemyDone: false, shots: 0, gradShown: false, foeHp0: 0, hitAny: false, endGid: null, endT: 0 };
const tutOn = () => !!(st && st.type === 'state' && st.tut);
const foeHp = () => (st && st.players ? st.players.reduce((a, q, i) => a + (i !== me && q.on ? q.hp : 0), 0) : 0);
const tutFoeHit = () => foeHp() < tutSt.foeHp0;   // 내가 쏜 뒤로 상대 체력이 줄었어요 (AI 가 제 발등을 찍은 건 세지 않아요)
const TUT = {
  order: { t: '① 순서 정하기', m: '먼저 쏠 순서부터 정해요. <b>과녁에 가장 가깝게 쏜 사람이 먼저</b> 시작해요.<br>오른쪽 <b>조준 조이스틱</b>을 돌려 각도를, <b>파워 막대</b>를 눌러 세기를 정한 뒤 <b>발사</b>를 눌러요.<small>화면 가장자리의 노란 화살표는 과녁의 방향과 거리예요 · 키보드: ←/→ 각도 · W/S 파워 · 스페이스 발사 · 한 번만 쏠 수 있어요</small>', rings: ['am', 'pw', 'fire'] },
  orderwait: { t: '좋아요! 확정했어요', m: '상대도 쏘는 중이에요. 모두 쏘면 <b>가까운 순서대로 차례</b>가 정해져요.', rings: [] },
  aug: { t: '② 증강 고르기', m: '카드 3장 중 <b>1장</b>을 눌러요. 고른 증강은 이번 판 내내 <b>탱크를 영구히 강화</b>해요 (체력·피해·이동력 …).<br>같은 증강을 또 고르면 <b>최대 3단계까지 강화</b>돼요. 등급(일반 · 레어 · 에픽 · 전설)이 높을수록 드물게 나와요.<small>이 연습판은 시간이 넉넉해요. 카드를 천천히 읽어 보세요</small>', rings: ['acards'], pos: 'top0' },
  aug2: { t: '보상 증강', m: '피해를 입으면 <b>보상 증강</b>을 한 번 더 고를 수 있어요. 이미 가진 증강이 또 나오면 고르는 순간 <b>단계가 올라가요</b>.', rings: ['acards'], pos: 'top0' },
  augwait: { t: '선택 완료!', m: '다른 플레이어가 고르면 바로 시작해요.', rings: [], pos: 'top0' },
  wind: { t: '③ 내 차례 · 바람 확인', m: '위쪽 <b>바람 게이지</b>를 봐요. 화살표 방향으로 포탄이 <b>밀려요</b>. 숫자(m/s)가 클수록 세게 밀리고, 바람은 <b>차례마다 바뀌어요</b>.', rings: ['wind'], btn: '알겠어요' },
  move: { t: '④ 위치 잡기', m: '왼쪽 <b>이동 조이스틱</b>을 좌우로 밀면 움직여요 (키보드 A/D). 이동은 <b>연료</b>만큼만 가능해요 — 조이스틱 위 막대가 남은 양이에요. <b>높은 곳</b>이 유리해요.<small>지금은 한 번 움직여 보세요. 필요 없으면 건너뛰어도 돼요</small>', rings: ['mv'], btn: '건너뛰기' },
  aim: { t: '⑤ 각도 맞추기', m: '오른쪽 <b>조준 조이스틱</b>을 돌려 각도를 정해요 (0°=오른쪽 · 90°=위 · 180°=왼쪽). 화면의 <b>점선</b>이 바람까지 반영한 예상 경로예요.<small>적이 화면 밖이면 가장자리의 빨간 화살표가 방향과 거리(m)를 알려줘요</small>', rings: ['am'], btn: '건너뛰기' },
  power: { t: '⑥ 파워 정하기', m: '<b>파워 막대</b>를 눌러 세기를 정해요. 멀리 있는 적일수록 파워를 크게! 점선이 얼마나 길어지는지 보면서 맞춰요.', rings: ['pw'], btn: '건너뛰기' },
  fire: { t: '⑦ 발사!', m: '점선이 적 쪽을 향하면 <b>발사</b> 버튼을 눌러요 (스페이스). 기본탄은 정통으로 맞히면 피해 17 — 6발이면 파괴예요. 폭발에 <b>가까이만 맞아도</b> 피해가 있어요.', rings: ['fire'] },
  result: { t: '⑧ 결과 확인', m: () => (tutFoeHit() ? '🎯 <b>명중!</b> 상대의 <b>체력(HP)</b>이 줄었어요. ' : '아쉽게 빗나갔어요 — 처음엔 다 그래요! 포탄이 떨어진 곳을 보고 <b>각도와 파워를 고쳐</b> 다시 쏴요. 맞은 탱크는 <b>체력(HP)</b>이 줄어요. ') + '체력이 0이 되면 파괴 — <b>마지막까지 살아남은 탱크가 승리</b>해요. 폭발은 <b>지형도 파내서</b> 발밑을 무너뜨릴 수 있어요.', rings: ['hpl', 'hpr'], btn: '알겠어요' },
  enemy: { t: '상대(AI) 차례', m: '상대가 쏠 준비를 하고 있어요. 곧 날아오는 포탄을 지켜봐요. <b>지형 뒤</b>에 숨거나 거리를 두면 덜 맞아요.', rings: [] },
};
const TUT_TIPS = [
  ['💡 빗나가면 고쳐서 다시', '포탄이 떨어진 곳이 목표보다 짧았으면 파워를 올리고, 길었으면 내려요. 한 번에 조금씩만 바꿔 보세요.'],
  ['💡 높은 곳이 유리해요', '언덕 위에서 쏘면 멀리 나가고 지형에 덜 막혀요. 연료 안에서 위치를 잡아 보세요.'],
  ['💡 바람을 믿고 조금씩', '바람이 오른쪽으로 불면 포탄도 오른쪽으로 밀려요. 점선을 보면서 각도와 파워를 조금씩 고쳐요.'],
  ['💡 지형은 무기이자 방패', '적 발밑을 파내면 떨어지고, 내 앞의 흙더미는 방패가 돼요.'],
  ['💡 증강은 키울수록 강해요', '같은 증강을 또 고르면 단계가 올라가요 (최대 3단계). 한 가지를 키울지, 골고루 고를지 정해요.'],
  ['💡 탱크마다 포탄이 달라요', '소이탄 · 유도탄 · 레이저 등 27가지 탱크가 있어요. 솔로 · 방 만들기의 대기실에서 고를 수 있어요.'],
];

// #game 은 세로 화면에서 90° 돌아가 있어서, 화면 좌표를 #game 안쪽 좌표로 바꿔요
function tutLocal(el) {
  const r = el.getBoundingClientRect(); if (!r.width && !r.height) return null;
  if ($('game').classList.contains('force-land')) { const sw = innerWidth; return { x: r.top, y: sw - r.right, w: r.height, h: r.width }; }
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
function tutRings(ids) {
  const box = $('tutr'), rects = ids.map(id => $(id)).filter(e => e && !e.hidden).map(tutLocal).filter(Boolean);
  while (box.children.length > rects.length) box.lastChild.remove();
  while (box.children.length < rects.length) { const d = document.createElement('div'); d.className = 'ring'; box.appendChild(d); }
  rects.forEach((q, k) => { const s = box.children[k].style, pad = 6; s.left = q.x - pad + 'px'; s.top = q.y - pad + 'px'; s.width = q.w + pad * 2 + 'px'; s.height = q.h + pad * 2 + 'px'; });
}
function tutSet(id) {
  tutSt.step = id;
  const c = $('tutc');
  let d = id === 'tip' ? { t: TUT_TIPS[tutSt.tipN % TUT_TIPS.length][0], m: TUT_TIPS[tutSt.tipN % TUT_TIPS.length][1], rings: [], btn: '알겠어요' } : TUT[id];
  if (!d) { c.hidden = true; return; }
  c.hidden = false; c.classList.toggle('top0', d.pos === 'top0');
  $('tutt').textContent = d.t; $('tutm').innerHTML = typeof d.m === 'function' ? d.m() : d.m;
  const b = $('tutk'); b.hidden = !d.btn; b.textContent = d.btn || '';
}
function tutWant() {
  const now = performance.now();
  if (st.winner !== -1) return null;
  if (!$('intro').hidden) return null;   // 시작 연출 중
  if (augState) { if (augState.picked) { tutSt.augPicked = true; return 'augwait'; } return tutSt.augPicked ? 'aug2' : 'aug'; }
  if (st.phase === 'order') {
    if (anim || me < 0) return null;
    return st.ofired && st.ofired[me] ? 'orderwait' : 'order';
  }
  if (st.phase !== 'play' || me < 0) return null;
  if (st.turn === me && (anim || st.busy) && !tutSt.shot) { tutSt.shot = true; tutSt.shots++; tutSt.foeHp0 = foeHp(); }   // 내가 쐈어요 (이때 상대 체력을 기억해 둬요)
  if (anim || st.busy) return null;                              // 포탄이 날아가는 동안엔 화면을 가리지 않아요
  const my_ = canAct();
  if (my_ && !tutSt.wasMy) {   // 새 내 차례
    if (tutSt.shot) tutSt.resultDone = true;   // 결과 안내를 안 눌렀어도 새 차례가 오면 넘어가요
    tutSt.enemyDone = true; tutSt.wasMy = true; tutSt.f = {}; tutSt.ang0 = my.angle; tutSt.pw0 = my.power; tutSt.shot = false; tutSt.turns++;
    if (tutSt.resultDone) { tutSt.tipN++; tutSt.tipUntil = now + 9000; }
  }
  if (!my_) {
    tutSt.wasMy = false;
    if (tutSt.shot && tutFoeHit()) tutSt.hitAny = true;
    if (tutSt.shot && !tutSt.resultDone) return 'result';
    return tutSt.enemyDone ? null : 'enemy';
  }
  if (tutSt.resultDone) return now < tutSt.tipUntil ? 'tip' : null;
  const f = tutSt.f;
  if (!f.wind) return 'wind';
  if (!f.move) { if (st.fuel < (st.fuelMax || FMAP.FUEL) - 5) f.move = true; else return 'move'; }
  if (!f.aim) { if (Math.abs(my.angle - tutSt.ang0) >= 4) f.aim = true; else return 'aim'; }
  if (!f.pw) { if (Math.abs(my.power - tutSt.pw0) >= 5) f.pw = true; else return 'power'; }
  return 'fire';
}
function tutTick() {
  const root = $('tut');
  if (!tutOn() || $('game').hidden) { if (!root.hidden) { root.hidden = true; tutSt.step = ''; $('tutc').hidden = true; $('tutr').textContent = ''; } return; }
  root.hidden = false;
  root.classList.toggle('sm', (parseFloat($('game').style.getPropertyValue('--ch')) || innerHeight) < 520);   // 폰 가로 화면: 말풍선을 작게
  let id = null; try { id = tutWant(); } catch (e) { console.error('tut', e); }
  if (id !== tutSt.step) tutSet(id);
  tutRings(id && TUT[id] ? TUT[id].rings : []);
  if (!tutSt.gradShown && tutSt.resultDone && st.winner === -1 && st.phase === 'play' && st.turn !== me && !anim && !st.busy && !augState && (tutSt.shots >= 3 || tutSt.hitAny)) {
    tutSt.gradShown = true; ls.set('tutDone', '1'); clearTimeout(tutSt.gradT); tutSt.gradT = setTimeout(() => { if (tutOn()) tutModal('grad'); }, 1500);   // 기본기를 익혔어요: 계속할지 물어봐요
  }
  if (st.winner !== -1 && tutSt.endGid !== st.gid) {   // 판이 끝났어요: 승패 연출을 잠깐 보여준 뒤 마무리 창
    tutSt.endGid = st.gid; ls.set('tutDone', '1'); clearTimeout(tutSt.gradT);
    const won = st.winner === me; clearTimeout(tutSt.endT);
    tutSt.endT = setTimeout(() => tutModal('end', won), 3200);
  }
}
setInterval(tutTick, 120);
$('tutk').onclick = () => {
  const id = tutSt.step, f = tutSt.f;
  if (id === 'wind') f.wind = true; else if (id === 'move') f.move = true; else if (id === 'aim') f.aim = true; else if (id === 'power') f.power = f.pw = true;
  else if (id === 'result') { tutSt.resultDone = true; ls.set('tutDone', '1'); } else if (id === 'tip') tutSt.tipUntil = 0;
  tutTick();
};

function tutReset() { Object.assign(tutSt, { step: '', f: {}, wasMy: false, shot: false, resultDone: false, turns: 0, tipUntil: 0, tipN: 0, augPicked: false, enemyDone: false, shots: 0, gradShown: false, foeHp0: 0, hitAny: false, endGid: null }); }
function tutLeave(keepEnd) {   // 연습판에서 나가 메뉴로 (keepEnd: 마무리 창 예약은 그대로 둬요)
  sendMsg({ type: 'leave' }); me = -1; st = null; anim = null; show('menu'); tutReset(); $('tut').hidden = true; clearTimeout(tutSt.gradT); if (!keepEnd) clearTimeout(tutSt.endT);
}
$('tutx').onclick = tutLeave;
function tutStart() {   // 연습판 시작: 서버가 AI 1명과 바로 시작하는 방을 만들어 줘요
  $('tutp').hidden = true; clearTimeout(tutSt.endT); tutReset(); $('msg').textContent = '';
  if (!$('game').hidden || !$('room').hidden) { sendMsg({ type: 'leave' }); me = -1; st = null; anim = null; show('menu'); }
  act({ type: 'solo', tutorial: true, ...profile() });
}
function tutModal(kind, won) {
  const t = $('tutpt'), b = $('tutpbody'), bt = $('tutpbtn');
  if (kind === 'intro') {
    t.textContent = '📖 튜토리얼';
    b.innerHTML = `<p class="lead">Apex Fortress는 <b>턴제 포격 대전</b>이에요. 각도와 파워를 정해 포탄을 쏘고, <b>상대 탱크의 체력을 0</b>으로 만들면 승리! 쉬운 AI 1명과 하는 <b>연습판</b>(점수 없음 · 시간 제한 넉넉)에서 직접 해보며 배워요. 약 3분이면 끝나요.</p>
      <div class="tgrid">
        <div><i>🎯</i><b>순서 정하기</b><span>과녁에 가깝게 쏜 순서대로 차례가 정해져요</span></div>
        <div><i>🃏</i><b>증강 고르기</b><span>3장 중 1장 · 탱크가 영구히 강해져요</span></div>
        <div><i>🕹️</i><b>이동 · 조준 · 발사</b><span>내 차례에 움직이고, 각도와 파워를 맞춰 쏴요</span></div>
        <div><i>🌬️</i><b>바람 · 지형</b><span>바람에 포탄이 밀리고, 폭발은 땅을 파요</span></div>
      </div>
      <h5>조작법</h5>
      <table><tr><td>이동</td><td>왼쪽 조이스틱을 좌우로</td><td>A / D</td></tr>
      <tr><td>각도</td><td>오른쪽 조준 조이스틱 돌리기</td><td>← / →</td></tr>
      <tr><td>파워</td><td>파워 막대를 눌러 드래그</td><td>W / S</td></tr>
      <tr><td>발사</td><td>발사 버튼</td><td>스페이스</td></tr></table>`;
    bt.innerHTML = '<button id="tutpn" type="button">나중에</button><button id="tutpg" class="go" type="button">▶ 연습 시작</button>';
    $('tutpn').onclick = () => { $('tutp').hidden = true; ls.set('tutAsk', '1'); $('tuth').classList.remove('pulse'); };
    $('tutpg').onclick = tutStart;
  } else {
    const grad = kind === 'grad';
    t.textContent = grad ? '🎉 기본기 완료!' : won ? '🎉 튜토리얼 완료!' : '💪 수고했어요!';
    b.innerHTML = `<p class="lead">${grad ? '조작은 모두 익혔어요! 이 판을 계속해서 AI를 쓰러뜨려 봐도 좋고, 지금 메뉴로 나가도 좋아요.' : won ? '첫 승리를 축하해요! 기본기는 모두 익혔어요.' : '져도 괜찮아요. 연습판이니까요! 기본기는 모두 익혔어요.'}</p>
      <h5>배운 것</h5>
      <ul><li><b>순서 정하기</b> → <b>증강 고르기</b> → 내 차례마다 <b>이동 · 각도 · 파워 · 발사</b></li>
      <li><b>바람</b>과 <b>지형</b>이 포탄과 승부에 영향을 줘요</li>
      <li>체력이 0이 되면 파괴 — 마지막까지 살아남으면 승리</li></ul>
      <h5>다음으로 해 볼 것</h5>
      <ul><li><b>🤖 솔로 플레이</b> — AI 난이도와 인원을 고르고, 대기실에서 탱크를 바꿔 봐요</li>
      <li><b>🏆 랭크전</b> — 배치고사 5판으로 티어가 정해져요</li>
      <li><b>🎮 방 만들기</b> — 친구와 팀전 · 미러전 같은 여러 모드로 놀아요</li></ul>`;
    bt.innerHTML = '<button id="tutpn" type="button">메뉴로</button><button id="tutpg" class="go" type="button">' + (grad ? '▶ 계속 싸우기' : '↻ 한 판 더 연습') + '</button>';
    $('tutpn').onclick = () => { $('tutp').hidden = true; if (tutOn() || !$('game').hidden) tutLeave(); };
    $('tutpg').onclick = grad ? () => { $('tutp').hidden = true; } : tutStart;
  }
  $('tutp').hidden = false; fitOv($('tutp')); $('tutp').querySelector('.tpb').scrollTop = 0; try { SFX.card(1); } catch (e) {}
}
$('tuth').onclick = () => tutModal('intro');
$('tutpx').onclick = () => { const g = $('tutpt').textContent.includes('기본기'); $('tutp').hidden = true; if (!g && (tutOn() || !$('game').hidden)) tutLeave(); };   // 기본기 완료 창의 ✕ 는 '계속 싸우기'
$('tutp').onclick = e => { if (e.target === $('tutp')) $('tutpx').onclick(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tutp').hidden) { e.stopPropagation(); $('tutpx').onclick(); } });
if (!ls.get('tutDone') && !ls.get('tutAsk')) $('tuth').classList.add('pulse');   // 처음 오면 튜토리얼 버튼이 반짝여요
