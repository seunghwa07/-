(function (root) {
  const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const step = (x, c) => .5 * (1 + Math.tanh((x - c) / 22));   // 부드러운 계단 (c 를 기준으로 0 → 1)
  const flipX = (x, p) => (Math.cos(p * 7.3) > 0 ? x : DW - x);   // 비대칭 맵: 판마다 좌우가 뒤집힐 수 있어요
  const mesa = (x, c, w, e = 10) => .5 * (Math.tanh((x - c + w) / e) - Math.tanh((x - c - w) / e));   // 꼭대기가 평평한 고원 (가운데 c · 반폭 w · 가장자리 e)
  const beat = (x, p) => { const P = 420, c = ((x - p * 60) % P + P) % P - P / 2; return -38 * bell(c, -80, 28) - 235 * bell(c, 0, 16) + 70 * bell(c, 28, 13) - 52 * bell(c, 120, 36); };   // 심전도 한 박자 (P · QRS · T 파)

  // 월드 크기: 지형/배경은 2000×600 "설계 좌표"에서 만들고 K배 확대해요 (월드 = 5000×1500).
  // 화면(카메라)은 이 월드의 일부(2000×1200)만 비춰요.
  const K = 2.5, DW = 2000, W = DW * K, H = 600 * K;
  const TS = 1.3;                      // 탱크 그리기/충돌 배율
  const SHOT_SPEED = 0.8;              // 탄이 날아가는 속도 배율 (1 = 원래 속도). 서버 타이밍과 화면 연출이 같이 써요
const LASER_ANIM = 0.6;              // 레이저만 추가로 곱하는 속도 배율 (작을수록 느려요)
const ULT_ANIM = 0.55;               // 궁극기 낙하 속도 배율 (작을수록 느려요)
const ultAnim = uid => uid === 'r_ruins' || uid === 'r_neon' ? 1 : ULT_ANIM;   // 타겟팅형(기계 거미 · 네온 레이저)은 원래 속도
  const FUEL = 500, STEP = 6;          // 턴마다 이동 가능한 거리(px), 한 번에 움직이는 거리

  // neon: 땅 테두리에서 빛나는 네온 색, sky: 어두운 밤하늘 그라데이션
  // gen(x, p, q): 설계 좌표 x(0~2000)의 지면 높이(y). 값이 클수록 낮은 지형. p, q는 판마다 달라지는 랜덤 위상.
  const MAPS = [
    { name: '언덕', neon: '#39ff88', sky: ['#050a1f', '#111a48'],
      gen: (x, p, q) => 400 + Math.sin(x / 120 + p) * 50 + Math.sin(x / 47 + q) * 20 + Math.sin(x / 330 + q * 1.7) * 40 },
    { name: '평원', neon: '#2ef2ff', sky: ['#04101e', '#0a2c52'],
      gen: (x, p, q) => 440 + Math.sin(x / 90 + p) * 10 + Math.sin(x / 33 + q) * 5 + Math.sin(x / 300 + q) * 14 },
    { name: '계곡', neon: '#ff3df2', sky: ['#12041f', '#3a1052'],
      gen: (x, p, q) => 320 + 170 * bell(x, DW / 2, 380) + Math.sin(x / 60 + p) * 10 + Math.sin(x / 260 + q) * 25 },
    { name: '중앙 산', neon: '#ffae2e', sky: ['#090613', '#2d1238'],
      gen: (x, p, q) => 480 - 230 * bell(x, DW / 2, 230) + Math.sin(x / 50 + p) * 8 + Math.sin(x / 300 + q) * 25 },
    { name: '쌍봉', neon: '#ff5a5a', sky: ['#14050a', '#431224'],
      gen: (x, p, q) => 500 - 200 * bell(x, 560, 190) - 200 * bell(x, 1440, 190) + Math.sin(x / 55 + p) * 8 + Math.sin(x / 280 + q) * 18 },
    { name: '분화구', neon: '#c8ff3d', sky: ['#0a1005', '#26380f'],
      gen: (x, p, q) => 470 - 130 * bell(x, DW / 2, 360) + 200 * bell(x, DW / 2, 120) + Math.sin(x / 70 + p) * 8 + Math.sin(x / 250 + q) * 14 },
    { name: '피라미드', neon: '#ffd23d', sky: ['#0d0a05', '#3a2a0f'],
      gen: (x, p, q) => 520 - 55 * step(x, 480) - 55 * step(x, 780) + 55 * step(x, 1220) + 55 * step(x, 1520) + Math.sin(x / 90 + p) * 5 + Math.sin(x / 320 + q) * 10 },
    { name: '파도', neon: '#4d9bff', sky: ['#040a1f', '#0b2a63'],
      gen: (x, p, q) => 430 + Math.sin(x / 70 + p) * 45 + Math.sin(x / 190 + q) * 35 },
    { name: '절벽', neon: '#b36bff', sky: ['#0b0618', '#2a1458'],
      gen: (x, p, q) => 340 + 190 * step(p > 3 ? DW - x : x, 1000) + Math.sin(x / 60 + p) * 8 + Math.sin(x / 260 + q) * 16 },
    { name: '섬들', neon: '#2effc4', sky: ['#03121a', '#0a3d4a'],
      gen: (x, p, q) => 545 - 215 * (bell(x, 360, 170) + bell(x, 1000, 200) + bell(x, 1640, 170)) + Math.sin(x / 55 + p) * 6 },
    { name: '톱니 능선', neon: '#ff4d9a', sky: ['#14040f', '#4a1034'],
      gen: (x, p, q) => 480 - 95 * Math.abs(Math.sin(x / 130 + p)) + Math.sin(x / 400 + q) * 30 },
    { name: '롤러코스터', neon: '#ff8a3d', sky: ['#120805', '#40200c'],
      gen: (x, p, q) => 410 + Math.sin(x / 160 + p) * 85 + Math.sin(x / 70 + q) * 22 },
    // ----- 독특한 맵 (2차) -----
    { name: '계단식 논', neon: '#9dff5a', sky: ['#06120a', '#18381c'],   // 평평한 층계가 겹겹이: 층마다 자리를 잡고 위아래로 주고받아요
      gen: (x, p, q) => { const b = (420 + Math.sin(x / 260 + p) * 95 + Math.sin(x / 110 + q) * 22) / 34, f = b - Math.floor(b); return 34 * (Math.floor(b) + (f < .78 ? 0 : (f - .78) / .22)); } },
    { name: '심전도', neon: '#ff3d6a', sky: ['#120408', '#3a0c1c'],   // 평평한 바닥에 심장 박동처럼 뾰족한 봉우리가 일정하게 솟아요
      gen: (x, p, q) => 480 + beat(x, p) + Math.sin(x / 300 + q) * 10 },
    { name: '하프파이프', neon: '#3dd8ff', sky: ['#030c1a', '#0c2e52'],   // 양 끝이 높고 가운데가 깊은 U자 경기장
      gen: (x, p, q) => { const u = (x - DW / 2) / (DW / 2); return 255 + 275 * (1 - u * u) + Math.sin(x / 70 + p) * 6 + Math.sin(x / 240 + q) * 12; } },
    { name: '메사 고원', neon: '#ff9a4d', sky: ['#140904', '#45200c'],   // 꼭대기가 평평한 붉은 고원 두 개 · 깎아지른 절벽
      gen: (x, p, q) => 505 - 215 * mesa(x, 560 + Math.sin(p) * 60, 170, 9) - 165 * mesa(x, 1460 + Math.sin(q) * 60, 210, 9) + Math.sin(x / 45 + p) * 4 + Math.sin(x / 210 + q) * 10 },
    { name: '용의 등뼈', neon: '#c46bff', sky: ['#0b0416', '#2c0f4a'],   // 가운데로 갈수록 높아지는 날카로운 가시 등뼈
      gen: (x, p, q) => 490 - 75 * bell(x, DW / 2, 520) - 150 * Math.pow(Math.abs(Math.sin(x / 75 + p)), 7) * (.45 + .55 * bell(x, DW / 2, 600)) + Math.sin(x / 260 + q) * 12 },
    { name: '거대 구덩이', neon: '#ffe14d', sky: ['#0f0c03', '#3a300a'],   // 가운데가 깊게 꺼진 구덩이 · 가장자리에서 내려다보며 싸워요
      gen: (x, p, q) => 330 + 205 * mesa(x, DW / 2, 270, 14) + Math.sin(x / 60 + p) * 7 + Math.sin(x / 230 + q) * 16 },
    { name: '쌍둥이 요새', neon: '#e0e6ff', sky: ['#05070f', '#1a2036'],   // 양쪽 끝에 성벽(톱니 모양 흉벽)이 있는 요새 · 가운데는 해자
      gen: (x, p, q) => { const L = mesa(x, 300, 150, 7), R = mesa(x, 1700, 150, 7), cr = Math.sin(x / 13) > 0 ? 1 : 0; return 470 - 175 * L - 175 * R - 16 * (L + R) * cr + 55 * bell(x, DW / 2, 170) + Math.sin(x / 90 + p) * 6; } },
    { name: '거품 언덕', neon: '#ff8ae0', sky: ['#120612', '#3c1240'],   // 동글동글한 거품이 줄지어 붙어 있어요 (골짜기는 뾰족)
      gen: (x, p, q) => 485 - 105 * Math.sqrt(Math.abs(Math.sin(x / 105 + p))) - 30 * bell(x, DW / 2 + Math.sin(q) * 300, 400) },
    // ----- 독특한 맵 (3차) -----
    { name: '쌍둥이 탑', neon: '#ffd86b', sky: ['#0c0a14', '#2e2448'],   // 평지 한가운데 가늘고 높은 탑 두 개 · 탑 꼭대기는 좁은 저격 자리
      gen: (x, p, q) => 488 - 255 * mesa(x, 820 + Math.sin(p) * 50, 28, 5) - 290 * mesa(x, 1180 + Math.sin(q) * 50, 28, 5) + Math.sin(x / 120 + p) * 9 },
    { name: '바람 사구', neon: '#ffb36b', sky: ['#140a04', '#4a2a10'],   // 한쪽은 완만하게 오르고 반대쪽은 뚝 떨어지는 모래 언덕이 줄지어요
      gen: (x, p, q) => { const t = (x / 230 + p) % 1, d = t < .82 ? Math.pow(t / .82, 1.4) : 1 - (t - .82) / .18 * 1; return 500 - 125 * d * (.7 + .3 * Math.sin(x / 600 + q)) - 30 * bell(x, DW / 2, 500); } },
    { name: '거인의 계단', neon: '#9fd4ff', sky: ['#050b18', '#16294a'],   // 한쪽 끝에서 반대쪽 끝까지 큼직한 계단 6칸 (판마다 오르는 방향이 바뀌어요)
      gen: (x, p, q) => { const xx = Math.sin(p) > 0 ? x : DW - x; let y = 545; for (let k = 1; k <= 6; k++) y -= 52 * step(xx, k * 285); return y + Math.sin(x / 55 + q) * 4; } },
    { name: '운석 지대', neon: '#d6ff6b', sky: ['#070a06', '#202a14'],   // 크고 작은 운석 구덩이가 곳곳에 (테두리가 솟은 그릇 모양)
      gen: (x, p, q) => { let y = 440 + Math.sin(x / 300 + q) * 22; for (let k = 0; k < 7; k++) { const c = 160 + k * 280 + Math.sin(p * 3 + k * 2.1) * 90, w = 55 + 35 * Math.abs(Math.sin(p + k)); y += 70 * bell(x, c, w) - 26 * bell(x, c - w * 1.25, w * .45) - 26 * bell(x, c + w * 1.25, w * .45); } return y; } },
    { name: '심해 해구', neon: '#4dc3ff', sky: ['#020814', '#06224a'],   // 깊게 꺼진 해구 두 줄기 · 가운데 높은 해령
      gen: (x, p, q) => 330 + 210 * mesa(x, 560 + Math.sin(p) * 40, 120, 30) + 210 * mesa(x, 1440 + Math.sin(q) * 40, 120, 30) - 60 * bell(x, DW / 2, 120) + Math.sin(x / 70 + p) * 8 },
    { name: '고래 등', neon: '#7ff0e0', sky: ['#031214', '#0c3a44'],   // 맵 대부분을 덮는 거대한 고래 등 하나 · 등 위로 작은 물결
      gen: (x, p, q) => 560 - 300 * bell(x, DW / 2 + Math.sin(p) * 120, 520) + Math.sin(x / 48 + q) * 9 * bell(x, DW / 2, 600) - 18 * bell(x, DW / 2 + Math.sin(p) * 120 - 120, 60) },
    { name: '음파', neon: '#ff6bd6', sky: ['#10041a', '#38104a'],   // 가운데로 갈수록 출렁임이 커지는 소리의 파형
      gen: (x, p, q) => 455 + Math.sin(x / 38 + p) * 95 * bell(x, DW / 2 + Math.sin(q) * 150, 430) + Math.sin(x / 160 + q) * 14 },
    { name: '번개 산맥', neon: '#ffe23d', sky: ['#0a0a12', '#2a2a40'],   // 직선으로 꺾이는 지그재그 산맥 (봉우리마다 높이가 달라요)
      gen: (x, p, q) => { const t = x / 210 + p, tri = 2 * Math.abs(t - Math.floor(t + .5)), k = Math.floor(t + .5); return 520 - (90 + 70 * Math.abs(Math.sin(k * 1.7 + q))) * (1 - tri) - 20 * bell(x, DW / 2, 600); } },
    // ----- 비대칭 맵 (4차): 한쪽과 반대쪽이 전혀 달라요 (판마다 좌우가 뒤집힐 수 있어요) -----
    { name: '무너진 다리', neon: '#ffcf6b', sky: ['#0e0906', '#33200f'],   // 한쪽은 높은 다리 끝이 절벽으로 뚝 끊기고, 반대쪽은 무너진 잔해가 울퉁불퉁
      gen: (x, p, q) => { const u = flipX(x, p); return 520 - 230 * (1 - step(u, 760 + Math.sin(q) * 60)) + 55 * bell(u, 560, 70) - (u > 820 ? 70 * Math.abs(Math.sin(u / 47 + q)) * Math.abs(Math.sin(u / 131 + p)) : 0) + Math.sin(u / 33 + p) * 3; } },
    { name: '화산 비탈', neon: '#ff7a3d', sky: ['#140504', '#46100a'],   // 한쪽으로 치우친 거대한 화산 하나 (꼭대기에 분화구) · 반대쪽은 낮은 용암 평원
      gen: (x, p, q) => { const u = flipX(x, p), c = 560 + Math.sin(q) * 80; return 535 - 290 * Math.exp(-Math.abs(u - c) / 230) + 75 * bell(u, c, 45) + Math.sin(u / 64 + q) * 8 * (u > c + 300 ? 1 : .3); } },
    { name: '해안 절벽', neon: '#5ad6ff', sky: ['#04101a', '#0d3350'],   // 한쪽은 들쭉날쭉한 높은 바위 절벽 · 반대쪽은 낮은 모래 해변과 잔물결 사구
      gen: (x, p, q) => { const u = flipX(x, p), cl = 1 - step(u, 900 + Math.sin(q) * 70); return 540 - cl * (250 + 40 * Math.sin(u / 37 + p) + 25 * Math.sin(u / 13 + q)) - (1 - cl) * (18 + 14 * Math.sin(u / 85 + q)) - 45 * bell(u, 1500, 160); } },
    { name: '바위 기둥 숲', neon: '#e8a0ff', sky: ['#0c0614', '#2e1240'],   // 높이도 간격도 제각각인 바위 기둥들이 아무렇게나 서 있어요
      gen: (x, p, q) => { let y = 515 + Math.sin(x / 210 + q) * 18; for (let k = 0; k < 6; k++) { const c = 180 + k * 300 + 120 * Math.sin(p * 5.3 + k * 2.7), w = 20 + 16 * Math.abs(Math.sin(q * 3.1 + k)), h = 90 + 210 * Math.abs(Math.sin(p * 2.3 + k * 1.9)); y -= h * mesa(x, c, w, 6); } return y; } },
    { name: '뒤틀린 능선', neon: '#7dff9a', sky: ['#04120a', '#123a22'],   // 서로 맞지 않는 여러 물결이 겹친 불규칙한 산줄기 (같은 모양이 다시 안 나와요)
      gen: (x, p, q) => 440 - 70 * Math.abs(Math.sin(x / 173 + p)) - 45 * Math.abs(Math.sin(x / 61.7 + q)) - 28 * Math.sin(x / 23.3 + p * 2) * Math.sin(x / 391 + q) + 60 * Math.sin(x / 517 + p + q) },
    { name: '빙하 혀', neon: '#c8f0ff', sky: ['#06101c', '#1c3654'],   // 한쪽에서 길게 흘러내린 매끈한 빙하가 높은 얼음벽으로 끝나고, 그 앞은 울퉁불퉁한 돌무더기
      gen: (x, p, q) => { const u = flipX(x, p), e = 1150 + Math.sin(q) * 90; return u < e ? 250 + (u / e) * 120 + Math.sin(u / 140 + p) * 6 : 515 - 40 * Math.abs(Math.sin(u / 41 + q)) - 25 * Math.abs(Math.sin(u / 17 + p)) - 60 * bell(u, e + 60, 50); } },
    { name: '강 하구', neon: '#4dffd8', sky: ['#031210', '#0a3a34'],   // 한쪽 끝 가까이로 깊은 강이 흐르고, 반대쪽으로 갈수록 언덕이 점점 높아져요
      gen: (x, p, q) => { const u = flipX(x, p); return 455 - .12 * u + 140 * bell(u, 330 + Math.sin(q) * 60, 60) + Math.sin(u / 95 + p) * 22 + Math.sin(u / 37 + q) * 7; } },
    { name: '추락한 운석', neon: '#ffe46b', sky: ['#0a0805', '#2e2410'],   // 한쪽으로 비스듬히 박힌 운석: 긴 홈이 패이고 끝에는 흙이 높게 밀려 쌓였어요
      gen: (x, p, q) => { const u = flipX(x, p), a = 500, b = 1300 + Math.sin(q) * 80, t = Math.max(0, Math.min(1, (u - a) / (b - a))); return 450 + (u > a && u < b ? 110 * Math.sin(t * Math.PI * .5) : 0) - 190 * bell(u, b + 70, 70) + 30 * bell(u, b + 60, 18) + Math.sin(u / 70 + p) * 10; } },
    // ----- 살아 있는 맵: 매 차례 땅 모양이 새로 바뀌어요 (morph) -----
    { name: '랜덤 지형', neon: '#c78bff', sky: ['#0a0418', '#2a0d4a'], morph: true,   // 차례가 넘어갈 때마다 땅이 꿈틀거리며 완전히 다른 모양으로 (탱크는 같은 자리에서 새 땅 위로)
      gen: (x, p, q) => { const a = 70 + 55 * Math.sin(p * 3.1), f1 = 110 + 90 * Math.abs(Math.sin(q * 2.3)), f2 = 38 + 26 * Math.abs(Math.sin(p * 1.7)), c1 = 300 + 1400 * Math.abs(Math.sin(p * 2.9 + q)), c2 = 300 + 1400 * Math.abs(Math.sin(q * 3.7 + p));
        return 410 + Math.sin(x / f1 + p * 5) * a * .85 + Math.sin(x / f2 + q * 7) * 22 - 130 * bell(x, c1, 120 + 110 * Math.abs(Math.sin(q))) + 70 * bell(x, c2, 110) + Math.sin(x / 400 + q * 3) * 30; } },
    // ----- 전용 맵 (맵 선택 목록에는 안 나오고, 해당 모드에서 자동으로 쓰여요) -----
    // 탱크마다 사이에 높은 벽이 서 있어서, 시작하자마자 수평으로 쏴서 한 방에 끝나는 일이 없어요. 지형은 duelTerrain 이 탱크 위치에 맞춰 만들어요.
    { name: '저격 협곡', neon: '#7dffb0', sky: ['#04100c', '#0d3a2c'], duel: 'sniper', wall: 775, minY: 395,   // 벽 높이 775 → 꼭대기 y≈400: 낮게 쏴서는 절대 못 넘고, 높이 쏘아 올려야 넘어가요
      gen: () => 470 },
    { name: '레이저 미로', neon: '#ff6b6b', sky: ['#14050a', '#3d1030'], duel: 'laser', wall: 1055, minY: 115,   // 벽 꼭대기 y≈120: 천장 바로 아래라서 반사 경로로도 넘어가기 어려워요
      gen: () => 470 },
  ];
  const MORPH = 36;                                  // 🌀 랜덤 지형 (매 차례 땅 모양이 바뀌는 맵) · 맵 선택에서 '랜덤' 옆에 따로 보이고, 랜덤 맵 뽑기에는 안 나와요
  const PUBLIC = 37;                                 // 맵 선택 목록에 나오는 일반 맵 개수 (뒤의 전용 맵은 제외)
  const DUEL = { sniper: 37, laser: 38 };            // 모드 → 전용 맵 번호

  // 전용 맵: 탱크(xs)들 사이마다 높고 얇은 벽을 세워요. (m.wall = 벽 높이, m.minY = 벽 꼭대기 y 한계)
  // 반환하는 배열에 walls = [[왼쪽 끝, 오른쪽 끝], ...] 도 같이 붙여요 (탱크는 이 안으로 들어갈 수 없어요).
  const WALL_SLOPE = 40, WALL_TOP = 30;              // 벽 옆면 경사(가로 1에 세로 40 = 거의 수직) / 벽 꼭대기 평평한 폭 · 벽이 얇아야 탱크 칸이 넓고, 완만한 벽은 빔을 탱크 쪽으로 모아주는 깔때기가 돼요
  function duelTerrain(id, xs) {
    const m = MAPS[id], p = Math.random() * 6, q = Math.random() * 6, hgt = m.wall, base = 470 * K, SL = m.slope || WALL_SLOPE, TOP = m.top || WALL_TOP;
    const sorted = (xs || []).slice().sort((a, b) => a - b);
    const mids = sorted.slice(1).map((x, k) => Math.round((sorted[k] + x) / 2));
    const half = hgt / SL + TOP / 2;
    const T = Array.from({ length: W }, (_, x) => {
      let h = 0;
      for (const c of mids) h = Math.max(h, Math.min(hgt, (hgt + TOP / 2 * SL) - Math.abs(x - c) * SL));   // 사다리꼴 벽 높이
      const floor = base + Math.sin(x / 220 + p) * 14 + Math.sin(x / 90 + q) * 5;                                           // 바닥은 완만하게 울퉁불퉁
      return Math.round(Math.min(540 * K, Math.max(m.minY || 120 * K, floor - Math.max(0, h))));
    });
    T.walls = mids.map(c => [Math.round(c - half - 12), Math.round(c + half + 12)]);
    T.wallMids = mids;
    return T;
  }

  function terrain(id, xs, p0, q0) {   // p0, q0: 지형 위상을 직접 정하면(순서 정하기의 개인 맵) 서버와 화면이 똑같은 지형을 만들어요
    if (MAPS[id].duel) return duelTerrain(id, xs);
    const m = MAPS[id], p = p0 !== undefined ? p0 : Math.random() * 6, q = q0 !== undefined ? q0 : Math.random() * 6;
    return Array.from({ length: W }, (_, x) =>
      Math.round(Math.min(540 * K, Math.max(120 * K, m.gen(x / K, p, q) * K))));
  }

  // ----- 튕김 링: 하얀 네온 링. 어떤 탄이든 링의 선에 닿으면 반사돼요 -----
  // 탱크(xs)에서 멀고, 다른 링(keep 포함)과 겹치지 않는 자리에 want개를 랜덤으로 세워요. (want 생략 시 2~3개)
  // 링은 땅에 반쯤 박혀도 되지만, 위쪽 절반 이상은 항상 땅 위로 드러나 있어야 해요 (다 묻혀서 아무 영향도 못 주면 안 되니까요).
  // 탱크를 가두는 자리는 피해요: 탱크가 링 안쪽에 들어가거나 링에 너무 가까우면 다시 뽑아요.
  function makeRings(T, xs, want, keep) {
    if (want === undefined) want = 2 + Math.floor(Math.random() * 2);
    const rings = [], all = keep || [];
    for (let tries = 0; tries < 600 && rings.length < want; tries++) {
      const r = Math.round(70 + Math.random() * 50), x = Math.round(W * (.1 + Math.random() * .8));   // r 은 정수 (아래에서 T[i] 인덱스로 쓰여요)
      let top = Infinity; for (let i = Math.max(0, x - r - 20); i <= Math.min(W - 1, x + r + 20); i += 5) top = Math.min(top, T[i]);   // top = 링 폭 안에서 가장 높은 땅(값이 작을수록 높아요)
      const y = Math.round(Math.random() < .45 ? top + r * (.1 - Math.random() * .9) : T[x] - (150 + Math.random() * 650));   // 45%는 땅에 박힌 링(중심이 땅 근처), 나머지는 하늘에 떠 있는 링
      if (y - r < 90) continue;                                                      // 하늘 끝에 너무 붙지 않게
      if (y > top + r * .1) continue;                                                // 중심이 가장 높은 땅보다 낮게 내려가면(절반 넘게 묻히면) 안 돼요
      if (xs.some((tx, k) => Math.abs(tx - x) < r + 220 || Math.hypot(tx - x, T[Math.round(tx)] - y) < r + 260)) continue;   // 탱크 바로 위·옆은 피해요 (가두는 링 방지)
      if (rings.concat(all).some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + 160)) continue;  // 링끼리 겹치지 않게
      rings.push({ x, y, r: Math.round(r) });
    }
    return rings;
  }
  // 점 (x0,y0)→(x1,y1) 이동 중 링의 선을 가로지르면 그 자리에서 반사해요. 속도 크기는 그대로(탱탱볼처럼).
  // 반환: { x, y, vx, vy, cx, cy } (x,y = 반사 후 이번 걸음이 끝나는 자리, cx,cy = 부딪힌 자리) / 안 닿으면 null
  function ringBounce(rings, x0, y0, x1, y1, vx, vy) {
    if (!rings || !rings.length) return null;
    let best = null;
    const st = Math.abs(x1 - x0) + Math.abs(y1 - y0);   // ⚡ 이번 걸음 길이 (상한) — 링 선에서 이보다 멀면 sqrt 없이 바로 건너뛰어요
    for (const g of rings) {
      const ax = x0 - g.x, ay = y0 - g.y, q0 = ax * ax + ay * ay, ro = g.r + st, ri = Math.max(0, g.r - st);
      if (q0 > ro * ro || q0 < ri * ri) continue;
      const d0 = Math.sqrt(q0), d1 = Math.hypot(x1 - g.x, y1 - g.y);
      if ((d0 - g.r) * (d1 - g.r) >= 0 || d0 === d1) continue;                      // 선을 가로지르지 않음
      const f = (d0 - g.r) / (d0 - d1);
      if (!best || f < best.f) best = { f, g, side: d0 > g.r ? 1 : -1 };
    }
    if (!best) return null;
    const { f, g, side } = best, cx = x0 + (x1 - x0) * f, cy = y0 + (y1 - y0) * f;
    const nl = Math.hypot(cx - g.x, cy - g.y) || 1, nx = (cx - g.x) / nl * side, ny = (cy - g.y) / nl * side;   // 부딪힌 쪽을 향한 법선
    const dot = vx * nx + vy * ny;
    if (dot >= 0) return null;                                                      // 이미 링에서 멀어지는 중
    const rvx = vx - 2 * dot * nx, rvy = vy - 2 * dot * ny, rest = Math.hypot(x1 - x0, y1 - y0) * (1 - f), vl = Math.hypot(rvx, rvy) || 1;
    return { x: cx + nx * .5 + rvx / vl * rest, y: cy + ny * .5 + rvy / vl * rest, vx: rvx, vy: rvy, cx, cy };
  }

  // 🗺️ 어드벤처 스테이지 테마: 지형(맵) · 하늘·네온 색 · 날씨 효과(fx). 일반 스테이지는 ADV_ORDER 를 챕터마다 밀어 가며 돌고, 보스 스테이지는 보스의 소굴
  const ADV_TH = {
    meadow:  { name: '초록 언덕',   icon: '🌿', neon: '#5dff8a', sky: ['#04140f', '#164234'], maps: [0, 1, 12],  fx: 'firefly' },
    desert:  { name: '황금 사막',   icon: '🏜️', neon: '#ffc94d', sky: ['#160c04', '#4e2e0e'], maps: [6, 7, 15],  fx: 'sand' },
    snow:    { name: '은빛 설원',   icon: '❄️', neon: '#bfe9ff', sky: ['#081222', '#26405e'], maps: [1, 4, 14],  fx: 'snow' },
    volcano: { name: '불의 산',     icon: '🌋', neon: '#ff6a2a', sky: ['#120404', '#430d07'], maps: [5, 3, 16],  fx: 'ember' },
    coast:   { name: '푸른 해안',   icon: '🏝️', neon: '#3ad6ff', sky: ['#03111d', '#0a3656'], maps: [9, 7],  fx: 'mist' },
    canyon:  { name: '붉은 협곡',   icon: '🪨', neon: '#ff8a4d', sky: ['#110705', '#3a180e'], maps: [2, 8, 17],  fx: 'dust' },
    crystal: { name: '수정 동굴',   icon: '💎', neon: '#c58bff', sky: ['#080412', '#22103c'], maps: [10, 4], fx: 'sparkle' },
    night:   { name: '별빛 고원',   icon: '🌌', neon: '#ff5ac8', sky: ['#080312', '#280a38'], maps: [11, 0], fx: 'star' },
    jungle:  { name: '밀림 유적',   icon: '🌴', neon: '#3dffb0', sky: ['#03120e', '#0e3a2c'], maps: [0, 10], fx: 'firefly' },
    swamp:   { name: '독안개 늪',   icon: '🫧', neon: '#a6ff3d', sky: ['#0a0c06', '#26300e'], maps: [1, 9, 19],  fx: 'bubble' },
    neon:    { name: '네온 도시',   icon: '🌃', neon: '#ff3dd8', sky: ['#0a0214', '#2a0840'], maps: [11, 4, 13], fx: 'rain' },
    deep:    { name: '깊은 바다',   icon: '🐙', neon: '#2e8bff', sky: ['#010614', '#06204a'], maps: [7, 2],  fx: 'bubble' },
    sakura:  { name: '벚꽃 산사',   icon: '🌸', neon: '#ff9ad5', sky: ['#140612', '#3e1438'], maps: [0, 12, 22, 25], fx: 'petal' },
    grave:   { name: '유령의 묘지', icon: '🪦', neon: '#9dffd6', sky: ['#03080a', '#10222a'], maps: [1, 23, 11, 32], fx: 'wisp' },
    ruins:   { name: '폐허 도시',   icon: '🏚️', neon: '#ffb35a', sky: ['#0c0a08', '#2e261e'], maps: [3, 18, 28, 35], fx: 'ash' },
    sky:     { name: '천공의 하늘섬', icon: '☁️', neon: '#9fd8ff', sky: ['#0a1838', '#3a6aa8'], maps: [9, 31, 20, 25], fx: 'cloud' },
    steel:   { name: '강철 요새',   icon: '⚙️', neon: '#c9d3f2', sky: ['#06080e', '#1c2230'], maps: [3, 18],  fx: 'spark', lair: true },
    lava:    { name: '용암 왕좌',   icon: '🔥', neon: '#ff5a2a', sky: ['#110201', '#3a0903'], maps: [5],     fx: 'ember', lair: true },
    abyss:   { name: '심연의 틈',   icon: '🌀', neon: '#b98cff', sky: ['#02010a', '#150930'], maps: [2],     fx: 'void', lair: true },
    storm:   { name: '폭풍의 바다', icon: '⚡', neon: '#7df3ff', sky: ['#020a10', '#0a2838'], maps: [7],     fx: 'rain', lair: true },
  };
  const ADV_ORDER = ['meadow', 'desert', 'jungle', 'snow', 'volcano', 'swamp', 'coast', 'canyon', 'neon', 'crystal', 'deep', 'night', 'sakura', 'grave', 'ruins', 'sky'];
  const ADV_LAIR = { '강철 거신': 'steel', '화염 군주': 'lava', '심연의 포대': 'abyss', '폭풍 전함': 'storm', '숲의 수호자': 'meadow', '모래 폭군': 'desert', '빙하 거인': 'snow', '별의 사신': 'night', '유적의 뱀신': 'jungle', '늪지 마녀': 'swamp', '네온 군단장': 'neon', '심해의 크라켄': 'deep' };
  const advTheme = (c, s, boss) => (boss ? ADV_LAIR[boss] || 'steel' : ADV_ORDER[((c - 1) * 4 + s - 1) % ADV_ORDER.length]);
  const api = { MORPH, ADV_TH, ADV_ORDER, advTheme, MAPS, PUBLIC, DUEL, terrain, K, W, H, TS, FUEL, STEP, SHOT_SPEED, LASER_ANIM, ultAnim, makeRings, ringBounce };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FMAP = api;
})(this);
