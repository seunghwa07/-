// ===== 증강 정의 (서버·클라이언트 공용) =====
// 새 증강은 POOL 에 한 줄만 추가하면 돼요.
//   rarity : 'common'(일반) · 'rare'(레어) · 'epic'(에픽) · 'mythic'(신화) · 'legendary'(전설) — 생략하면 일반. 등급이 높을수록 선택지에 덜 나와요 (RARITY_W)
//   tank : null = 모든 탱크 공통 / 'basic' · 'heavy' · 'laser' … = 해당 탱크 전용 (탱크 종류 = 포탄 종류 이름)
//   mods : 효과 (여러 개를 같이 써도 돼요)
//          hp      최대 체력 +N
//          dmg     주는 피해 ×N (모든 포탄)
//          taken   받는 피해 ×N
//          fuel    이동력 ×N
//          kindDmg { 포탄종류: ×N }  해당 탱크 포탄의 피해만
//          shells  집속탄 소탄 수 ×N   bounce  레이저 반사 횟수 +N   beam  레이저 굵기·판정 ×N
//          area    소이탄 화염 반경 ×N   dual    유도탄 듀얼(2발, 각 피해 70%)
//          missiles 융단폭격 미사일 +N발   drills  관통탄 작은 드릴 2발 추가(각 50%)
//          split   범퍼탄이 튈 때 나오는 탄 수(기본 2)   jumbo  범퍼탄 점보(큰 탄 하나가 3번 튕김, 분열 없음)
//          grav    스나이퍼탄이 받는 중력 ×N   hitr  스나이퍼탄 피격 범위 ×N   scope  조준 점선(스나이퍼) 길이 ×N
//          heal    고르는 즉시 체력 +N 회복   rad  폭발 범위 ×N   dud  유도탄 불발 확률 ×N   fireMs  소이탄 불길·일렉트로 전기장·그라인더 톱니바퀴 지속 시간 ×N   spread  융단폭격 미사일 간격 ×N
//          turns   냉각탄 얼음·물폭탄 물 범위가 남는 차례 +N   drain  흡혈탄 회복 비율 +N(0.3 = +30%p)   charge0  레일건 발사 뒤 충전 시작 단계(기본 0)
//          thru    플라즈마가 지형(벽)을 관통(true)   arc     플라즈마 부채꼴 각도 ×N(기본 15°)   fall   플라즈마 거리 감쇠 ×N(1 = 기본, 0.5 = 멀리서도 피해가 절반만 줄어요)
//          crowdDmg  (🌊웨이브 전용) 살아있는 적 1명당 주는 피해 +N(0.06 = +6%)   crowdTaken  (🌊웨이브 전용) 살아있는 적 1명당 받는 피해 -N   killHeal  (🌊웨이브 전용) 적을 쓰러뜨릴 때마다 체력 +N 회복
//          icptR   요격탄 요격 범위 ×N   icptP  요격 성공 확률 +N(0.2 = +20%p)   tickets  요격 터렛이 적이 한 번 쏠 때 요격을 시도하는 포탄 수 +N
//   wave : true 로 적으면 🌊 웨이브 서바이벌에서만 나오는 증강이에요 (여러 탱크를 한꺼번에 상대하는 용)
//   disaster : true 로 적으면 🌋 자연재해 모드에서만 나오는 증강이에요
//   custom : true 로 적으면 🎛️ 커스텀 모드에서만 나오는 증강이에요 (기본 탱크용 · tank: 'basic')
//          cxEdit (🎛️커스텀 전용) 'realloc' = 능력치 포인트 다시 나누기 · 'spec' = 능력치 하나 +3단계 — 고르면 TANK LAB 홀로그램 화면이 다시 열려요
//          load  (🎛️커스텀 전용) 기본 탱크가 이 종류의 포탄을 쏠 수 있게 돼요 ('homing' · 'heavy' …) · 여러 개 모으면 탄 버튼(E)으로 골라 쏴요 · 아래 LOADS 표에 있는 종류만 쓸 수 있어요
//          natTaken  (🌋재해 전용) 모든 자연재해 피해 ×N   natKind { 재해: ×N }  재해 종류별 피해 ×N (tornado 토네이도 낙하 · quake 지진 · volcano 화산 · meteor 운석 · tsunami 해일)   poolDud  해일 웅덩이 속 불발 확률 ×N(0 = 불발 없음)
//   (아래 목록은 틀이 잘 도는지 확인하려고 넣은 샘플이에요. 마음대로 바꾸고 늘리세요)
//
// ===== 강화 단계 (같은 증강을 최대 3번 골라 더 강하게!) =====
//   · 아래 목록의 mods 는 '기본 수치'예요. 실제 효과는 단계(Lv.1~3)에 따라 LV_F 배율로 바뀌어요 (1단계는 기본보다 약하게, 3단계는 2배).
//       - ×N 곱셈 효과      → 1 + (N-1) × 배율       (예: 주는 피해 ×1.15 → 1단계 ×1.12 · 2단계 ×1.21 · 3단계 ×1.30)
//       - 체력·회복·%p 효과 → 값 × 배율
//       - 반사·미사일·턴 수처럼 딱 떨어지는 +N 효과 → 1단계는 기본 그대로, 단계마다 최소 1씩 늘어요
//       - 듀얼·드릴 같은 켜짐/꺼짐 효과는 처음부터 켜져 있어요 (수치가 없는 것은 아래 lv 로 단계별 효과를 직접 적어요)
//   · lv: [1단계 mods, 2단계 mods, 3단계 mods]  — 자동 계산이 안 맞는 증강만 직접 적어요 (각 단계의 전체 효과를 적어요)
//   · 저주(curse)는 강화되지 않아요. 같은 증강을 또 고르면 단계가 올라가고, 3단계가 되면 더 이상 선택지에 안 나와요.
//   · describe(id, 단계) 가 단계별 설명 문구를 자동으로 만들어요 (카드·내 증강 목록이 이걸 써요)
//   · ✨ 3단계가 되면 기본 효과(2배)에 더해 '3단계 보너스' 추가 효과가 한 줄 더 붙어요 (b3: { …mods } 로 직접 정하거나, 안 적으면 자동 · 자세한 건 아래 B3 표)
(function (root) {
  const POOL = [
    // ----- 공통 -----
    { id: 'armor',    tank: null, rarity: 'common', icon: '🛡️', name: '강철 장갑',  desc: '최대 체력 +10',               mods: { hp: 10 } },
    { id: 'fuel',     tank: null, rarity: 'common', icon: '⛽',  name: '보조 연료',  desc: '이동력 ×1.5',                  mods: { fuel: 1.5 } },
    { id: 'powder',   tank: null, rarity: 'common', icon: '💥',  name: '강화 화약',  desc: '주는 피해 ×1.15',              mods: { dmg: 1.15 } },
    { id: 'reactive', tank: null, rarity: 'common', icon: '🧱',  name: '반응 장갑',  desc: '받는 피해 ×0.88',              mods: { taken: .88 } },
    { id: 'plate',    tank: null, rarity: 'rare', icon: '🏗️', name: '중장갑',     desc: '최대 체력 +15 · 이동력 ×0.8',  mods: { hp: 15, fuel: .8 } },
    { id: 'medkit',   tank: null, rarity: 'common', icon: '🩹', name: '응급 수리',  desc: '체력 즉시 +20 회복 (최대 체력까지)',   mods: { heal: 20 } },
    { id: 'glass',    tank: null, rarity: 'epic', icon: '🗡️', name: '유리 대포',  desc: '주는 피해 ×1.3 · 받는 피해 ×1.25',   mods: { dmg: 1.3, taken: 1.25 } },
    { id: 'bulwark',  tank: null, rarity: 'rare', icon: '🏰', name: '방벽',       desc: '받는 피해 ×0.8 · 이동력 ×0.85',     mods: { taken: .8, fuel: .85 } },
    { id: 'runner',   tank: null, rarity: 'rare', icon: '👟', name: '질주',       desc: '이동력 ×2 · 받는 피해 ×1.1',          mods: { fuel: 2, taken: 1.1 } },
    { id: 'blast',    tank: null, rarity: 'common', icon: '💣', name: '확장 폭약',  desc: '모든 폭발 범위 ×1.2',                 mods: { rad: 1.2 } },
    { id: 'overdrive', tank: null, rarity: 'common', icon: '⚡', name: '과부하 회로', desc: '주는 피해 ×1.1 · 이동력 ×1.2',      mods: { dmg: 1.1, fuel: 1.2 } },
    { id: 'balance',  tank: null, rarity: 'common', icon: '⚖️', name: '균형 장비',  desc: '체력 +5 · 주는 피해 ×1.05 · 받는 피해 ×0.95', mods: { hp: 5, dmg: 1.05, taken: .95 } },
    { id: 'ceramic',  tank: null, rarity: 'common', icon: '🧿', name: '세라믹 장갑', desc: '체력 +6 · 받는 피해 ×0.93',          mods: { hp: 6, taken: .93 } },
    // ----- 공통 · 전투 특성 (치명타 · 처형 · 거리 · 흡혈 · 반사 · 회피 · 보호막) -----
    { id: 'lucky',      tank: null, rarity: 'rare',      icon: '🍀', name: '행운의 일격',   desc: '15% 확률로 치명타 (피해 ×1.7)',                       mods: { crit: .15 }, lv: [{ crit: .12 }, { crit: .18 }, { crit: .24 }], b3: { critX: 2 } },
    { id: 'keeneye',    tank: null, rarity: 'mythic', icon: '👁️', name: '필중의 눈',     desc: '치명타 확률 +25% · 치명타 피해 ×2.2',                 mods: { crit: .25, critX: 2.2 }, lv: [{ crit: .2, critX: 2.2 }, { crit: .26, critX: 2.4 }, { crit: .32, critX: 2.6 }], b3: { dmg: 1.05 } },
    { id: 'execute',    tank: null, rarity: 'rare',      icon: '🪓', name: '처형인',        desc: '체력 30% 이하인 적에게 피해 ×1.35',                   mods: { exec: 1.35 }, lv: [{ exec: 1.3 }, { exec: 1.45 }, { exec: 1.6 }], b3: { crit: .08 } },
    { id: 'firstblood', tank: null, rarity: 'common',    icon: '🎖️', name: '선제 타격',     desc: '체력이 가득 찬 적에게 피해 ×1.3',                     mods: { first: 1.3 }, lv: [{ first: 1.25 }, { first: 1.38 }, { first: 1.5 }], b3: { fuel: 1.15 } },
    { id: 'rage',       tank: null, rarity: 'epic',      icon: '💢', name: '분노',          desc: '잃은 체력 10%마다 주는 피해 +5%',                     mods: { rage: .05 }, lv: [{ rage: .04 }, { rage: .06 }, { rage: .08 }], b3: { taken: .95 } },
    { id: 'longshot',   tank: null, rarity: 'rare',      icon: '🔭', name: '장거리 포격',   desc: '멀리 있는 적일수록 피해 증가 (최대 +30%)',            mods: { far: .3 }, lv: [{ far: .25 }, { far: .38 }, { far: .5 }], b3: { rad: 1.1 } },
    { id: 'brawler',    tank: null, rarity: 'rare',      icon: '🥊', name: '근접 포격',     desc: '가까이 있는 적일수록 피해 증가 (최대 +35%)',          mods: { close: .35 }, lv: [{ close: .3 }, { close: .45 }, { close: .6 }], b3: { taken: .93 } },
    { id: 'siphon',     tank: null, rarity: 'epic',      icon: '🩸', name: '생명 착취',     desc: '적에게 준 피해의 12%만큼 체력 회복',                  mods: { leech: .12 }, lv: [{ leech: .1 }, { leech: .15 }, { leech: .2 }], b3: { hp: 15 } },
    { id: 'spikes',     tank: null, rarity: 'rare',      icon: '🦔', name: '가시 장갑',     desc: '받은 피해의 20%를 쏜 적에게 되돌려요',                mods: { thornsR: .2 }, lv: [{ thornsR: .18 }, { thornsR: .28 }, { thornsR: .38 }], b3: { taken: .95 } },
    { id: 'evade',      tank: null, rarity: 'rare',      icon: '💨', name: '회피 기동',     desc: '10% 확률로 피해를 완전히 피해요',                     mods: { dodge: .1 }, lv: [{ dodge: .08 }, { dodge: .12 }, { dodge: .16 }], b3: { fuel: 1.2 } },
    { id: 'barrier',    tank: null, rarity: 'epic',      icon: '🔰', name: '에너지 보호막', desc: '내 차례가 시작될 때마다 피해 12를 막는 보호막 (쌓이지 않음)', mods: { guard: 12 }, lv: [{ guard: 10 }, { guard: 15 }, { guard: 20 }], b3: { hp: 10 } },
    { id: 'keel',       tank: null, rarity: 'common',    icon: '🧭', name: '자이로 안정기', desc: '바람 영향 ×0.6',                                      mods: { windx: .6 }, lv: [{ windx: .65 }, { windx: .45 }, { windx: .25 }], b3: { dmg: 1.05 } },
    { id: 'tyrant',     tank: null, rarity: 'mythic', icon: '👹', name: '전장의 폭군',   desc: '잃은 체력 10%마다 피해 +6% · 준 피해의 10% 회복',       mods: { rage: .06, leech: .1 }, lv: [{ rage: .05, leech: .08 }, { rage: .065, leech: .12 }, { rage: .08, leech: .16 }], b3: { taken: .92 } },
    // ----- 🫀 체력 특성: 고르면 체력바 색이 바뀌어요 (hpT = 체력바 색 종류 · game.js 의 HPT_COL / style.css 의 data-ht) -----
    { id: 'hp_regen', hpT: 'regen', tank: null, rarity: 'rare', icon: '🌿', name: '재생 체질',   desc: '최대 체력 +10 · 내 차례마다 체력 +3 (체력바가 연두색)',            mods: { hp: 10, regen: 3 }, lv: [{ hp: 8, regen: 2 }, { hp: 12, regen: 3 }, { hp: 16, regen: 5 }], b3: { hp: 10 } },
    { id: 'hp_guard', hpT: 'guard', tank: null, rarity: 'rare', icon: '💠', name: '수호 체질',   desc: '최대 체력 +10 · 내 차례마다 피해 10을 막는 보호막 (막아 주는 양만큼 체력바 끝이 파랗게 채워져요)', mods: { hp: 10, guard: 10 }, lv: [{ hp: 8, guard: 8 }, { hp: 12, guard: 12 }, { hp: 16, guard: 18 }], b3: { hp: 10 } },
    { id: 'hp_vamp',  hpT: 'vamp',  tank: null, rarity: 'rare', icon: '🩸', name: '혈기 체질',   desc: '최대 체력 +10 · 준 피해의 8%만큼 체력 회복 (체력바가 붉은색)',     mods: { hp: 10, leech: .08 }, lv: [{ hp: 8, leech: .06 }, { hp: 12, leech: .09 }, { hp: 16, leech: .13 }], b3: { hp: 10 } },
    { id: 'hp_last',  hpT: 'last',  tank: null, rarity: 'rare', icon: '🔮', name: '배수진 체질', desc: '최대 체력 +10 · 잃은 체력 10%마다 주는 피해 +4% (체력바가 보라색)', mods: { hp: 10, rage: .04 }, lv: [{ hp: 8, rage: .03 }, { hp: 12, rage: .045 }, { hp: 16, rage: .06 }], b3: { hp: 10 } },
    // ----- 탱크 전용 -----
    { id: 'precision', tank: 'basic', rarity: 'rare', icon: '🎯', name: '정밀 조준',  desc: '기본탄 피해 ×1.3',   mods: { kindDmg: { basic: 1.3 } } },
    { id: 'overcharge', tank: 'heavy', rarity: 'rare', icon: '☄️', name: '과충전 장약', desc: '광폭탄 피해 ×1.25', mods: { kindDmg: { heavy: 1.25 } } },
    { id: 'scatter',  tank: 'cluster', rarity: 'epic',    icon: '🎆', name: '산탄',          desc: '소탄 수 ×2 (8발 → 16발)',                       mods: { shells: 2 } },
    { id: 'reflect',  tank: 'laser', rarity: 'rare',      icon: '🪞', name: '입사각 반사각', desc: '레이저 반사 횟수 +2',                          mods: { bounce: 2 } },
    { id: 'amplify',  tank: 'laser', rarity: 'rare',      icon: '🔆', name: '증폭',          desc: '레이저 굵기·판정 범위 ×1.5',                    mods: { beam: 1.5 } },
    { id: 'blaze',    tank: 'incendiary', rarity: 'rare', icon: '🔥', name: '불타는 영역',   desc: '화염 범위 ×1.5',                               mods: { area: 1.5 } },
    { id: 'signal',    tank: 'carpet', rarity: 'epic', icon: '📡', name: '신호탄',    desc: '미사일 +2발 (3발 → 5발) · 피해 중앙 20 / 양옆 15 / 끝 10',                         mods: { missiles: 2 } },
    { id: 'emergency', tank: 'carpet', rarity: 'rare', icon: '🚨', name: '비상 신호', desc: '미사일 피해 ×1.5',                               mods: { kindDmg: { carpet: 1.5 } } },
    { id: 'multidrill', lv: [{ drills: true }, { drills: true, kindDmg: { pierce: 1.12 } }, { drills: true, kindDmg: { pierce: 1.25 } }], tank: 'pierce', rarity: 'epic', icon: '⚙️', name: '다중 드릴', desc: '기존 드릴 + 작은 드릴 2발 · 작은 드릴은 각 피해 50%', mods: { drills: true } },
    { id: 'fission', lv: [{ split: 4 }, { split: 4, kindDmg: { bumper: 1.12 } }, { split: 4, kindDmg: { bumper: 1.25 } }],  tank: 'bumper', rarity: 'epic', icon: '🧬', name: '분열',      desc: '튈 때 나오는 탄 2개 → 4개',                      mods: { split: 4 } },
    { id: 'jumbo', lv: [{ jumbo: true }, { jumbo: true, kindDmg: { bumper: 1.15 } }, { jumbo: true, kindDmg: { bumper: 1.3 } }],    tank: 'bumper', rarity: 'epic', icon: '🏀', name: '점보',      desc: '가장 큰 탄 하나가 3번 튕겨요 · 분열 없음',        mods: { jumbo: true } },
    { id: 'dual', lv: [{ dual: 2 }, { dual: 3, kindDmg: { homing: 1.1 } }, { dual: 4, kindDmg: { homing: 1.2 }, dud: .5 }],     tank: 'homing', rarity: 'epic',     icon: '✌️', name: '듀얼',          desc: '단계마다 이름이 바뀌어요 (듀얼 → 트리플 → 쿼드 → 펜타 → 헥사) · 유도탄 2발 발사 · 각 피해 70% · 강화할 때마다 +1발 (어드벤처 5단계 6발, 발당 피해 70% → 55% → 45% → 38% → 33%) · 사냥꾼과 발수가 더해져요 (최대 4발 · 어드벤처 6발) · 3인 이상이면 서로 다른 적을 노려요', mods: { dual: true } },
    { id: 'crater',    tank: 'basic', rarity: 'common', icon: '🕳️', name: '대구경 탄두', desc: '기본탄 폭발 범위 ×1.25',           mods: { rad: 1.25 } },
    { id: 'tungsten',  tank: 'basic', rarity: 'common', icon: '🔩', name: '텅스텐 탄심', desc: '기본탄 피해 ×1.15 · 폭발 범위 ×1.1', mods: { kindDmg: { basic: 1.15 }, rad: 1.1 } },
    // ----- 🎛️ 커스텀 모드 전용 · 포탄 장전: 기본 탱크가 다른 탱크의 포탄을 쏠 수 있어요 (단계 없음 · b3: null) -----
    { id: 'ld_incendiary', tank: 'basic', custom: true, rarity: 'epic',      icon: '🔥', name: '소이탄 장전',   desc: '소이탄을 쏠 수 있어요',   mods: { load: 'incendiary' }, b3: null },
    { id: 'ld_cluster',    tank: 'basic', custom: true, rarity: 'epic',      icon: '🎆', name: '집속탄 장전',   desc: '집속탄을 쏠 수 있어요',   mods: { load: 'cluster' },    b3: null },
    { id: 'ld_homing',     tank: 'basic', custom: true, rarity: 'epic',      icon: '🎯', name: '유도탄 장전',   desc: '유도탄을 쏠 수 있어요',   mods: { load: 'homing' },     b3: null },
    { id: 'ld_pierce',     tank: 'basic', custom: true, rarity: 'epic',      icon: '⚙️', name: '관통탄 장전',   desc: '관통탄을 쏠 수 있어요',   mods: { load: 'pierce' },     b3: null },
    { id: 'ld_bumper',     tank: 'basic', custom: true, rarity: 'epic',      icon: '🏀', name: '범퍼탄 장전',   desc: '범퍼탄을 쏠 수 있어요',   mods: { load: 'bumper' },     b3: null },
    { id: 'ld_frost',      tank: 'basic', custom: true, rarity: 'epic',      icon: '❄️', name: '냉각탄 장전',   desc: '냉각탄을 쏠 수 있어요',   mods: { load: 'frost' },      b3: null },
    { id: 'ld_heavy',      tank: 'basic', custom: true, rarity: 'legendary', icon: '☄️', name: '광폭탄 장전',   desc: '광폭탄을 쏠 수 있어요',   mods: { load: 'heavy' },      b3: null },
    { id: 'ld_carpet',     tank: 'basic', custom: true, rarity: 'legendary', icon: '📡', name: '융단 폭격 장전', desc: '융단 폭격을 쏠 수 있어요', mods: { load: 'carpet' },     b3: null },
    { id: 'ld_sniper',     tank: 'basic', custom: true, rarity: 'legendary', icon: '🔭', name: '저격탄 장전',   desc: '저격탄을 쏠 수 있어요',   mods: { load: 'sniper' },     b3: null },
    { id: 'ld_gravity',    tank: 'basic', custom: true, rarity: 'legendary', icon: '🌀', name: '중력탄 장전',   desc: '중력탄을 쏠 수 있어요',   mods: { load: 'gravity' },    b3: null },
    // ----- 🎛️ 커스텀 모드 전용 · 능력치 다시 짜기: 고르면 TANK LAB(홀로그램) 화면이 다시 떠요 (단계 없음) -----
    { id: 'cx_realloc', tank: 'basic', custom: true, rarity: 'epic',      icon: '🧬', name: '재배치', desc: '능력치 포인트를 다시 나눠요', mods: { cxEdit: 'realloc' }, b3: null },
    { id: 'cx_spec',    tank: 'basic', custom: true, rarity: 'legendary', icon: '🧪', name: '전문화', desc: '능력치 하나를 +3단계 올려요', mods: { cxEdit: 'spec' },    b3: null },
    { id: 'shockwave', tank: 'heavy', rarity: 'common', icon: '🌋', name: '충격파',      desc: '광폭탄 폭발 범위 ×1.25',           mods: { rad: 1.25 } },
    { id: 'demolish',  tank: 'heavy', rarity: 'common', icon: '🧨', name: '파쇄 장약',   desc: '광폭탄 피해 ×1.15 · 폭발 범위 ×1.1', mods: { kindDmg: { heavy: 1.15 }, rad: 1.1 } },
    { id: 'warhead',   tank: 'cluster', rarity: 'rare', icon: '💢', name: '확산 탄두',  desc: '소탄 피해 ×1.5',                  mods: { kindDmg: { cluster: 1.5 } } },
    { id: 'bomblet',   tank: 'cluster', rarity: 'common', icon: '🎇', name: '대형 소탄',  desc: '소탄 폭발 범위 ×1.4',             mods: { rad: 1.4 } },
    { id: 'seeker', lv: [{ dud: .2 }, { dud: 0 }, { dud: 0, kindDmg: { homing: 1.15 } }],    tank: 'homing', rarity: 'rare', icon: '📡', name: '정밀 탐색기', desc: '유도탄 불발 없음',                 mods: { dud: 0 } },
    { id: 'hwarhead',  tank: 'homing', rarity: 'rare', icon: '🎯', name: '강화 탄두',   desc: '유도탄 피해 ×1.4',                 mods: { kindDmg: { homing: 1.4 } } },
    { id: 'drillpower', tank: 'pierce', rarity: 'rare', icon: '🪛', name: '고출력 드릴', desc: '관통탄 피해 ×1.3 (드릴 포함)',     mods: { kindDmg: { pierce: 1.3 } } },
    { id: 'widebore',  tank: 'pierce', rarity: 'common', icon: '⭕', name: '광폭 천공',   desc: '관통탄 폭발 범위 ×1.4',            mods: { rad: 1.4 } },
    { id: 'overload',  tank: 'laser', rarity: 'rare', icon: '⚡', name: '과부하',       desc: '레이저 피해 ×1.3',                 mods: { kindDmg: { laser: 1.3 } } },
    { id: 'prism',     tank: 'laser', rarity: 'rare', icon: '🔷', name: '프리즘',       desc: '반사 +1 · 굵기·판정 ×1.25',        mods: { bounce: 1, beam: 1.25 } },
    { id: 'napalm',    tank: 'incendiary', rarity: 'rare', icon: '🛢️', name: '네이팜', desc: '소이탄 피해(화상 포함) ×1.5',      mods: { kindDmg: { incendiary: 1.5 } } },
    { id: 'longburn',  tank: 'incendiary', rarity: 'common', icon: '♨️', name: '지속 연소', desc: '불길 지속 시간 ×1.7',            mods: { fireMs: 1.7 } },
    { id: 'wide',      tank: 'carpet', rarity: 'common', icon: '↔️', name: '광역 폭격',   desc: '미사일 간격 ×1.4',                 mods: { spread: 1.4 } },
    { id: 'bigbomb',   tank: 'carpet', rarity: 'common', icon: '💥', name: '대형 미사일', desc: '미사일 폭발 범위 ×1.3',            mods: { rad: 1.3 } },
    { id: 'lightslug', tank: 'sniper', rarity: 'common', icon: '🪶', name: '경량 탄두',   desc: '저격탄이 받는 중력 ×0.6 · 더 곧게 날아가요', mods: { grav: .6 } },
    { id: 'hollow',    tank: 'sniper', rarity: 'rare', icon: '🔻', name: '고관통 탄심', desc: '저격탄 피해 ×1.2 (50 → 60)',          mods: { kindDmg: { sniper: 1.2 } } },
    { id: 'zeroing',   tank: 'sniper', rarity: 'common', icon: '🎯', name: '영점 조절',   desc: '저격탄 피격 범위 ×1.5',                mods: { hitr: 1.5 } },
    { id: 'scope',     tank: 'sniper', rarity: 'common', icon: '🔭', name: '고배율 조준경', desc: '조준 점선이 2배 길어져요',             mods: { scope: 2 } },
    { id: 'highvolt', tank: 'electro', rarity: 'rare', icon: '⚡', name: '고전압',        desc: '감전·방전 피해 ×1.5 (14 → 21 · 8 → 12)',                    mods: { kindDmg: { electro: 1.5 } } },
    { id: 'longarc',  tank: 'electro', rarity: 'common', icon: '🔌', name: '광역 방전',     desc: '감전 범위 ×1.4 (110 → 154px)',     mods: { area: 1.4 } },
    { id: 'carbide',  tank: 'grinder', rarity: 'rare', icon: '🔩', name: '초경 톱날',     desc: '톱니바퀴 틱 피해 ×1.4 (3 → 4)',                 mods: { kindDmg: { grinder: 1.4 } } },
    { id: 'longroll', tank: 'grinder', rarity: 'common', icon: '🛞', name: '장거리 구동',   desc: '톱니바퀴가 굴러가는 시간 ×1.5 (3초 → 4.5초)',   mods: { fireMs: 1.5 } },
    { id: 'rubber',    tank: 'bumper', rarity: 'rare', icon: '🟢', name: '고무 탄성',   desc: '범퍼탄 피해 ×1.3',                 mods: { kindDmg: { bumper: 1.3 } } },
    { id: 'heavyball', tank: 'bumper', rarity: 'common', icon: '🎱', name: '묵직한 공',   desc: '범퍼탄 폭발 범위 ×1.25',           mods: { rad: 1.25 } },
    // ----- 중력탄 -----
    { id: 'eventh',   tank: 'gravity', rarity: 'common', icon: '🌀', name: '사건의 지평선', desc: '블랙홀 끌어당김 범위·붕괴 크레이터 ×1.15', mods: { rad: 1.15 } },
    { id: 'collapse', tank: 'gravity', rarity: 'rare', icon: '💫', name: '붕괴 촉매',     desc: '중력탄 붕괴 피해 ×1.25 (16 → 20)',         mods: { kindDmg: { gravity: 1.25 } } },
    // ----- 냉각탄 -----
    { id: 'coldfront',  tank: 'frost', rarity: 'common', icon: '🥶', name: '한파',         desc: '얼음 바닥 범위 ×1.5',                      mods: { area: 1.5 } },
    { id: 'shard',      tank: 'frost', rarity: 'rare', icon: '🧊', name: '얼음 파편',     desc: '냉각탄 피해 ×1.5 (18 → 27)',               mods: { kindDmg: { frost: 1.5 } } },
    { id: 'permafrost', tank: 'frost', rarity: 'common', icon: '❄️', name: '영구 동토',     desc: '얼음 바닥이 남는 시간 +2차례 (3 → 5)',      mods: { turns: 2 } },
    // ----- 흡혈탄 -----
    { id: 'fang',      tank: 'vampire', rarity: 'rare', icon: '🦷', name: '날카로운 송곳니', desc: '흡혈탄 피해 ×1.3 (17 → 22)',            mods: { kindDmg: { vampire: 1.3 } } },
    { id: 'bloodlust', tank: 'vampire', rarity: 'epic', icon: '🩸', name: '피의 갈증',       desc: '회복 비율 +25%p (피해의 50% → 75%)',    mods: { drain: .25 } },
    { id: 'crimson',   tank: 'vampire', rarity: 'common', icon: '🍷', name: '핏빛 폭발',       desc: '흡혈탄 폭발 범위 ×1.25',                mods: { rad: 1.25 } },
    // ----- 물폭탄 -----
    { id: 'flood',     tank: 'water', rarity: 'common', icon: '🌊', name: '대홍수',     desc: '물 범위 ×1.12',                        mods: { area: 1.12 } },
    { id: 'highpress', tank: 'water', rarity: 'rare', icon: '🚿', name: '고압 분사',  desc: '물폭탄 피해 ×1.4 (26 → 36)',           mods: { kindDmg: { water: 1.4 } } },
    { id: 'tide',      tank: 'water', rarity: 'common', icon: '⏳', name: '만조',       desc: '물 범위가 남는 시간 +2차례 (3 → 5)',   mods: { turns: 2 } },
    // ----- 고폭탄 -----
    { id: 'overpressure', tank: 'explosive', rarity: 'rare', icon: '💥', name: '과압 장약',   desc: '고폭탄 피해 ×1.25 (40 → 50)',      mods: { kindDmg: { explosive: 1.25 } } },
    { id: 'bigcalibre',   tank: 'explosive', rarity: 'common', icon: '🕳️', name: '초대구경 포신', desc: '고폭탄 폭발 범위 ×1.3',            mods: { rad: 1.3 } },
    { id: 'bunker',       tank: 'explosive', rarity: 'rare', icon: '🏚️', name: '벙커 보강',    desc: '받는 피해 ×0.8 · 최대 체력 +10 (움직이지 못하니까)', mods: { taken: .8, hp: 10 } },
    // ----- 레일건 -----
    { id: 'capacitor', tank: 'rail', rarity: 'rare', icon: '🔋', name: '고용량 축전기', desc: '레일건 피해 ×1.15',                          mods: { kindDmg: { rail: 1.15 } } },
    { id: 'magnet',    tank: 'rail', rarity: 'rare', icon: '🧲', name: '자기 집속',     desc: '레일 빔 굵기·판정 범위 ×1.4',                mods: { beam: 1.4 } },
    { id: 'preheat', lv: [{ charge0: 1 }, { charge0: 1, kindDmg: { rail: 1.05 } }, { charge0: 2, kindDmg: { rail: 1.05 } }],   tank: 'rail', rarity: 'common', icon: '♨️', name: '예열 코일',     desc: '쏜 뒤 충전이 0이 아닌 1단계에서 시작 (바로 다시 쏠 수 있어요)', mods: { charge0: 1 } },
    // ----- 요격탄 -----
    { id: 'scanner', tank: 'intercept', rarity: 'common', icon: '📡', name: '광역 레이더',   desc: '요격 범위 ×1.4',                           mods: { icptR: 1.4 } },
    { id: 'lock',    tank: 'intercept', rarity: 'rare', icon: '🎯', name: '정밀 추적',     desc: '요격 성공 확률 +20%p (35% → 55%)',         mods: { icptP: .2 } },
    { id: 'twin',    tank: 'intercept', rarity: 'epic', icon: '🛡️', name: '이중 터렛',     desc: '터렛이 적이 한 번 쏠 때 포탄 2발까지 요격 시도', mods: { tickets: 1 } },
    // ----- 플라즈마 -----
    { id: 'ionlens',    tank: 'plasma', rarity: 'common', icon: '🔆', name: '이온 렌즈',     desc: '플라즈마 피해 ×1.25 (가까이 34 → 43)',                 mods: { kindDmg: { plasma: 1.25 } } },
    { id: 'widearc',    tank: 'plasma', rarity: 'common', icon: '📐', name: '광각 방출기',   desc: '부채꼴 각도 ×1.4 (15° → 21°) · 더 많은 적을 한 번에',   mods: { arc: 1.4 } },
    { id: 'stabilizer', tank: 'plasma', rarity: 'rare',   icon: '🧬', name: '안정화 코일',   desc: '멀리서도 피해가 덜 줄어요 (맵 맨 끝 4 → 19)',           mods: { fall: .5 } },
    { id: 'focuslens',  tank: 'plasma', rarity: 'rare',   icon: '🔭', name: '집속 렌즈',     desc: '부채꼴 각도 ×0.6 (15° → 9°) · 플라즈마 피해 ×1.35',     mods: { arc: .6, kindDmg: { plasma: 1.35 } } },
    // ----- 에코 -----
    { id: 'resonance',  tank: 'echo', rarity: 'common', icon: '🔊', name: '공명 증폭',     desc: '에코 피해 ×1.25 (가장 가까이 28 → 35)',                  mods: { kindDmg: { echo: 1.25 } } },
    { id: 'widewave',   tank: 'echo', rarity: 'common', icon: '📣', name: '광역 음파',     desc: '부채꼴 각도 ×1.4 (30° → 42°) · 더 많은 적을 한 번에',    mods: { arc: 1.4 } },
    { id: 'cleartone',  tank: 'echo', rarity: 'rare',   icon: '🎼', name: '맑은 음색',     desc: '멀리서도 피해가 덜 줄어요 (사거리 끝 6 → 17)',           mods: { fall: .5 } },
    { id: 'sonicboom',  tank: 'echo', rarity: 'epic',   icon: '💥', name: '소닉 붐',       desc: '에코 피해 ×1.3 · 부채꼴 각도 ×1.2 (30° → 36°) · 거리 감쇠 ×0.6', mods: { kindDmg: { echo: 1.3 }, arc: 1.2, fall: .6 } },
    // ----- 스왑 -----
    { id: 'blink',      tank: 'swap', rarity: 'common', icon: '💫', name: '잔상',           desc: '스왑탄 피해가 세져요',                     mods: { kindDmg: { swap: 1.25 } } },
    { id: 'warpfield',  tank: 'swap', rarity: 'common', icon: '🌀', name: '왜곡장',         desc: '폭발 범위 ×1.3 · 조금 빗나가도 자리를 바꿔요',       mods: { rad: 1.3 } },
    { id: 'jolt',       tank: 'swap', rarity: 'rare',   icon: '⚡', name: '교환 충격',       desc: '자리를 바꾸는 순간 상대에게 추가 피해',               lv: [{ swapDmg: 6 }, { swapDmg: 9 }, { swapDmg: 12 }] },
    { id: 'siphonswap', tank: 'swap', rarity: 'epic',   icon: '💞', name: '맞바꾼 생명',     desc: '자리를 바꾸는 순간 내 체력 회복 · 스왑탄 피해 ×1.15', lv: [{ swapHeal: 8, kindDmg: { swap: 1.1 } }, { swapHeal: 11, kindDmg: { swap: 1.13 } }, { swapHeal: 14, kindDmg: { swap: 1.15 } }] },
    { id: 'disorient',  tank: 'swap', rarity: 'legendary', icon: '😵', name: '시공간 멀미', desc: '자리가 바뀐 상대는 다음 차례에 움직이지 못해요 · 스왑탄 피해 ×1.2', lv: [{ swapStun: true, kindDmg: { swap: 1.1 } }, { swapStun: true, kindDmg: { swap: 1.15 } }, { swapStun: true, kindDmg: { swap: 1.2 } }], b3: { rad: 1.15 } },
    { id: 'm_redrift', tank: 'swap', rarity: 'mythic', icon: '♦️', name: '붉은 균열', desc: '자리를 바꿀 때 상대에게 피해를 주고 내 체력 회복 · 스왑탄 피해 ×1.15', lv: [{ swapDmg: 6, swapHeal: 6, kindDmg: { swap: 1.15 } }, { swapDmg: 8, swapHeal: 8, kindDmg: { swap: 1.2 } }, { swapDmg: 10, swapHeal: 10, kindDmg: { swap: 1.25 } }] },
    // ----- 박격포 -----
    { id: 'mortarbarrel', tank: 'mortar', rarity: 'common', icon: '📏', name: '장포신',       desc: '박격포 피해 ×1.2 (가까우면 약하고 멀수록 세요)',   mods: { kindDmg: { mortar: 1.2 } } },
    { id: 'hebomb',     tank: 'mortar', rarity: 'common', icon: '🧨', name: '고폭 장약',     desc: '박격포 폭발 범위 ×1.25',                         mods: { rad: 1.25 } },
    { id: 'fieldgun',   tank: 'mortar', rarity: 'rare',   icon: '🎯', name: '야전 관측포',   desc: '박격포 피해 ×1.25 · 폭발 범위 ×1.1',             mods: { kindDmg: { mortar: 1.25 }, rad: 1.1 } },
    { id: 'spotter',    tank: 'mortar', rarity: 'rare',   icon: '🔭', name: '관측병',       desc: '포탄이 더 빨리 달아올라요: 최대 피해 거리 3000 → 2000px', lv: [{ mortarGrow: 1.25 }, { mortarGrow: 1.4 }, { mortarGrow: 1.5 }] },
    { id: 'terminal',   tank: 'mortar', rarity: 'legendary', icon: '☄️', name: '종말 가속',   desc: '최대 거리를 넘어서도 계속 가속해 하얗게 달궈져요: 최대 피해 넘어 최대 +40%', lv: [{ mortarOver: .25 }, { mortarOver: .32 }, { mortarOver: .4 }], b3: { rad: 1.15 } },
    { id: 'siegemortar', tank: 'mortar', rarity: 'mythic',  icon: '🏴', name: '공성 박격포',   desc: '박격포 피해 ×1.4 · 폭발 범위 ×1.2',              mods: { kindDmg: { mortar: 1.4 }, rad: 1.2 } },
    // ----- 섀도우 -----
    { id: 'dusk',       tank: 'shadow', rarity: 'common', icon: '🌆', name: '땅거미',         desc: '어둠 영역 반경 ×1.3 (200 → 260)',                       mods: { area: 1.3 } },
    { id: 'shadeblade', tank: 'shadow', rarity: 'common', icon: '🗡️', name: '그림자 칼날',   desc: '섀도우 피해 ×1.4 (24 → 34)',                            mods: { kindDmg: { shadow: 1.4 } } },
    { id: 'longnight',  tank: 'shadow', rarity: 'rare',   icon: '🌙', name: '긴 밤',          desc: '어둠 영역이 남는 차례 +2 (4턴 → 6턴)',                  mods: { turns: 2 } },
    // ----- 에픽 · 전설 (잘 안 나오는 대신 강해요) -----
    { id: 'bastion',   tank: null, rarity: 'epic',      icon: '🏯', name: '철옹성',       desc: '최대 체력 +20 · 받는 피해 ×0.93',                   mods: { hp: 20, taken: .93 } },
    { id: 'warlord',   tank: null, rarity: 'epic',      icon: '🦾', name: '전쟁 군주',     desc: '주는 피해 ×1.25 · 최대 체력 +5',                  mods: { dmg: 1.25, hp: 5 } },
    { id: 'doomsday',  tank: 'heavy',  rarity: 'mythic',   icon: '☠️', name: '종말의 포격',   desc: '광폭탄 피해 ×1.4 · 폭발 범위 ×1.2',                mods: { kindDmg: { heavy: 1.4 }, rad: 1.2 } },
    { id: 'lightspeed', tank: 'laser', rarity: 'mythic',   icon: '🌈', name: '광속 반사',     desc: '레이저 피해 ×1.3 · 반사 +2 · 굵기·판정 ×1.25',     mods: { kindDmg: { laser: 1.3 }, bounce: 2, beam: 1.25 } },
    { id: 'titan',     tank: null, rarity: 'mythic', icon: '🗿', name: '불멸의 거신',   desc: '최대 체력 +25 · 받는 피해 ×0.9',                 mods: { hp: 25, taken: .9 } },
    { id: 'kingstrike', tank: null, rarity: 'legendary', icon: '👑', name: '왕의 일격',    desc: '주는 피해 ×1.5 · 모든 폭발 범위 ×1.2',             mods: { dmg: 1.5, rad: 1.2 } },
    { id: 'phoenix',   tank: null, rarity: 'mythic', icon: '🔥', name: '불사조의 축복', desc: '체력 즉시 +60 회복 · 최대 체력 +3',              mods: { hp: 3, heal: 60 } },
    { id: 'perfect',   tank: null, rarity: 'legendary', icon: '🌟', name: '완전체',       desc: '체력 +12 · 주는 피해 ×1.2 · 받는 피해 ×0.9 · 이동력 ×1.2', mods: { hp: 12, dmg: 1.2, taken: .9, fuel: 1.2 } },
    { id: 'deadeye',   tank: 'basic',  rarity: 'legendary', icon: '👁️', name: '신의 눈',     desc: '기본탄 피해 ×1.6 · 폭발 범위 ×1.2',                mods: { kindDmg: { basic: 1.6 }, rad: 1.2 } },
    { id: 'headshot',  tank: 'sniper', rarity: 'legendary', icon: '💀', name: '헤드샷',       desc: '저격탄 피해 ×1.5 (50 → 75) · 피격 범위 ×1.3',      mods: { kindDmg: { sniper: 1.5 }, hitr: 1.3 } },
    { id: 'zeropoint', tank: 'rail',   rarity: 'legendary', icon: '⚛️', name: '영점 에너지',  desc: '레일건 피해 ×1.25 · 쏜 뒤 충전 1단계에서 시작',    mods: { kindDmg: { rail: 1.25 }, charge0: 1 } },
    { id: 'bloodking', tank: 'vampire', rarity: 'legendary', icon: '🧛', name: '혈족의 왕',   desc: '흡혈탄 피해 ×1.2 · 회복 비율 +40%p (50% → 90%)',  mods: { kindDmg: { vampire: 1.2 }, drain: .4 } },
    { id: 'm_banquet', tank: 'vampire', rarity: 'mythic', icon: '🍷', name: '진홍의 연회', desc: '흡혈탄 피해 ×1.35 · 회복 비율 +30%p', mods: {kindDmg: {vampire: 1.35}, drain: .3} },
    { id: 'meltdown',  tank: 'plasma', rarity: 'epic',      icon: '☢️', name: '노심 융해',     desc: '플라즈마 피해 ×1.3 · 부채꼴 각도 ×1.3 (15° → 19.5°) · 거리 감쇠 ×0.6', mods: { kindDmg: { plasma: 1.3 }, arc: 1.3, fall: .6 } },
    { id: 'eclipse',   tank: 'shadow', rarity: 'epic',      icon: '🌑', name: '개기일식',       desc: '어둠 영역 반경 ×1.4 · 남는 차례 +1 · 섀도우 피해 ×1.2',  mods: { area: 1.4, turns: 1, kindDmg: { shadow: 1.2 } } },
    { id: 'supernova', tank: 'plasma', rarity: 'legendary', icon: '🌠', name: '초신성',         desc: '플라즈마 피해 ×1.5 · 부채꼴 각도 ×1.5 (15° → 22.5°) · 거리 감쇠 ×0.4 · 지형(벽)을 관통해요', mods: { kindDmg: { plasma: 1.5 }, arc: 1.5, fall: .4, thru: true } },
    { id: 'm_redgiant', tank: 'plasma', rarity: 'mythic', icon: '🔴', name: '적색 거성', desc: '플라즈마 피해 ×1.4 · 부채꼴 각도 ×1.3 · 거리 감쇠 ×0.5', mods: {kindDmg: {plasma: 1.4}, arc: 1.3, fall: .5} },
    { id: 'voidlord',  tank: 'shadow', rarity: 'legendary', icon: '🕳️', name: '심연의 군주',    desc: '어둠 영역 반경 ×1.6 · 남는 차례 +2 · 섀도우 피해 ×1.5 (24 → 36)', mods: { area: 1.6, turns: 2, kindDmg: { shadow: 1.5 } } },
    { id: 'm_redmoon', tank: 'shadow', rarity: 'mythic', icon: '🌒', name: '붉은 월광', desc: '어둠 영역 반경 ×1.4 · 남는 차례 +1 · 섀도우 피해 ×1.35', mods: {area: 1.4, turns: 1, kindDmg: {shadow: 1.35}} },
    // ===== 추가 증강 (전용 증강이 없던 엘리먼트·에스컬레이션 + 적던 탱크 보강 + 공통) =====
    // ----- 엘리먼트 (새 효과: push 해일 밀어내기 거리 ×N · mound 흙더미 크기 ×N · frags 불꽃 파편 +N개) -----
    { id: 'fireheart', tank: 'element', rarity: 'common', icon: '❤️‍🔥', name: '불씨 심장', desc: '화염구·불꽃 파편 피해 ×1.25 (30 → 38)', mods: { kindDmg: { efire: 1.25, efrag: 1.25 } } },
    { id: 'jetstream', tank: 'element', rarity: 'common', icon: '🌬️', name: '제트 기류', desc: '돌풍탄 피해 ×1.3 (22 → 29) · 해일탄 피해 ×1.15', mods: { kindDmg: { ewind: 1.3, ewater: 1.15 } } },
    { id: 'tsunami', tank: 'element', rarity: 'rare', icon: '🌊', name: '쓰나미', desc: '해일탄 밀어내기 거리 ×1.4 (최대 170 → 238px) · 범위 ×1.2', mods: { push: 1.4 } },
    { id: 'tectonic', tank: 'element', rarity: 'rare', icon: '⛰️', name: '지각 변동', desc: '대지탄 흙더미 높이 ×1.5 · 너비 ×1.2 · 대지탄 피해 ×1.2', mods: { mound: 1.5, kindDmg: { eearth: 1.2 } } },
    { id: 'triad', tank: 'element', rarity: 'epic', icon: '☄️', name: '유성우', desc: '화염구 불꽃 파편 2개 → 4개 (더 멀리까지 퍼져요)', mods: { frags: 2 } },
    { id: 'avatar', tank: 'element', rarity: 'legendary', icon: '🌀', name: '원소의 화신', desc: '모든 원소탄 피해 ×1.3 · 밀어내기 ×1.3 · 흙더미 ×1.3', mods: { kindDmg: { efire: 1.3, efrag: 1.3, ewater: 1.3, eearth: 1.3, ewind: 1.3 }, push: 1.3, mound: 1.3 } },
    { id: 'm_prism', tank: 'element', rarity: 'mythic', icon: '💠', name: '원소 폭주', desc: '모든 원소탄 피해 ×1.25 · 밀어내기 ×1.15', mods: {kindDmg: {efire: 1.25, efrag: 1.25, ewater: 1.25, eearth: 1.25, ewind: 1.25}, push: 1.15} },
    // ----- 에스컬레이션 (어떤 포탄이 나올지 모르니 모든 포탄에 걸리는 효과) -----
    { id: 'gambler', tank: 'escalation', rarity: 'common', icon: '🎰', name: '도박사의 감', desc: '주는 피해 ×1.1 · 폭발 범위 ×1.1', mods: { dmg: 1.1, rad: 1.1 } },
    { id: 'loaded', tank: 'escalation', rarity: 'rare', icon: '🎲', name: '조작된 주사위', desc: '주는 피해 ×1.2', mods: { dmg: 1.2 } },
    { id: 'luckystreak', tank: 'escalation', rarity: 'epic', icon: '🍀', name: '연승 행진', desc: '주는 피해 ×1.25 · 폭발 범위 ×1.2', mods: { dmg: 1.25, rad: 1.2 } },
    { id: 'wildcard', tank: 'escalation', rarity: 'common', icon: '🃏', name: '와일드카드', desc: '폭발 범위 ×1.2 · 이동력 ×1.2', mods: { rad: 1.2, fuel: 1.2 } },
    { id: 'jackpot', tank: 'escalation', rarity: 'legendary', icon: '💰', name: '잭팟', desc: '주는 피해 ×1.4 · 폭발 범위 ×1.25', mods: { dmg: 1.4, rad: 1.25 } },
    { id: 'm_redseven', tank: 'escalation', rarity: 'mythic', icon: '7️⃣', name: '레드 세븐', desc: '주는 피해 ×1.3 · 폭발 범위 ×1.2', mods: {dmg: 1.3, rad: 1.2} },
    // ----- 중력탄 · 일렉트로 · 그라인더 (2개씩뿐이었어요) -----
    { id: 'darkmatter', tank: 'gravity', rarity: 'common', icon: '🌌', name: '암흑 물질', desc: '중력탄 피해 ×1.15 · 끌어당기는 범위 ×1.1', mods: { kindDmg: { gravity: 1.15 }, rad: 1.1 } },
    { id: 'singularity', tank: 'gravity', rarity: 'mythic', icon: '🕳️', name: '특이점', desc: '중력탄 피해 ×1.4 · 끌어당기는 범위 ×1.2', mods: { kindDmg: { gravity: 1.4 }, rad: 1.2 } },
    { id: 'blackstar', tank: 'gravity', rarity: 'legendary', icon: '⚫', name: '검은 별', desc: '중력탄 피해 ×1.6 · 끌어당기는 범위 ×1.35', mods: { kindDmg: { gravity: 1.6 }, rad: 1.35 } },
    { id: 'capacitor2', tank: 'electro', rarity: 'common', icon: '🔋', name: '고용량 배터리', desc: '일렉트로 피해 ×1.2', mods: { kindDmg: { electro: 1.2 } } },
    { id: 'stormcell', tank: 'electro', rarity: 'epic', icon: '⛈️', name: '뇌운', desc: '일렉트로 피해 ×1.35 · 감전 범위 ×1.3', mods: { kindDmg: { electro: 1.35 }, area: 1.3 } },
    { id: 'thunder', tank: 'electro', rarity: 'legendary', icon: '🌩️', name: '천둥신의 망치', desc: '일렉트로 피해 ×1.6 · 감전 범위 ×1.5', mods: { kindDmg: { electro: 1.6 }, area: 1.5 } },
    { id: 'm_redbolt', tank: 'electro', rarity: 'mythic', icon: '🌠', name: '적뢰', desc: '일렉트로 피해 ×1.45 · 감전 범위 ×1.35', mods: {kindDmg: {electro: 1.45}, area: 1.35} },
    { id: 'whetstone', tank: 'grinder', rarity: 'common', icon: '🪨', name: '숫돌', desc: '그라인더 피해 ×1.2', mods: { kindDmg: { grinder: 1.2 } } },
    { id: 'twinblade', tank: 'grinder', rarity: 'epic', icon: '⚙️', name: '쌍날 톱니', desc: '그라인더 피해 ×1.35 · 굴러가는 시간 ×1.3', mods: { kindDmg: { grinder: 1.35 }, fireMs: 1.3 } },
    { id: 'buzzsaw', tank: 'grinder', rarity: 'legendary', icon: '🪚', name: '회전 지옥', desc: '그라인더 피해 ×1.6 · 굴러가는 시간 ×1.6', mods: { kindDmg: { grinder: 1.6 }, fireMs: 1.6 } },
    { id: 'm_crimsonsaw', tank: 'grinder', rarity: 'mythic', icon: '⛓️', name: '피의 톱날', desc: '그라인더 피해 ×1.45 · 굴러가는 시간 ×1.45', mods: {kindDmg: {grinder: 1.45}, fireMs: 1.45} },
    // ----- 나머지 탱크 보강 (모두 5개 이상) -----
    { id: 'veteran', tank: 'basic', rarity: 'mythic', icon: '🎖️', name: '백전노장', desc: '기본탄 피해 ×1.35 · 폭발 범위 ×1.15', mods: { kindDmg: { basic: 1.35 }, rad: 1.15 } },
    { id: 'inferno', tank: 'incendiary', rarity: 'epic', icon: '🌋', name: '지옥불', desc: '불길 반경 ×1.4 · 지속 ×1.4 · 소이탄 피해 ×1.2', mods: { area: 1.4, fireMs: 1.4, kindDmg: { incendiary: 1.2 } } },
    { id: 'hellfire', tank: 'incendiary', rarity: 'legendary', icon: '🔥', name: '업화', desc: '소이탄 피해 ×1.6 · 불길 반경 ×1.5 · 지속 ×1.5', mods: { kindDmg: { incendiary: 1.6 }, area: 1.5, fireMs: 1.5 } },
    { id: 'm_redflame', tank: 'incendiary', rarity: 'mythic', icon: '🌶️', name: '홍염', desc: '소이탄 피해 ×1.4 · 불길 반경 ×1.35 · 지속 ×1.3', mods: {kindDmg: {incendiary: 1.4}, area: 1.35, fireMs: 1.3} },
    { id: 'shrapnel', tank: 'cluster', rarity: 'common', icon: '🔩', name: '파편 강화', desc: '집속탄 피해 ×1.2 · 폭발 범위 ×1.15', mods: { kindDmg: { cluster: 1.2 }, rad: 1.15 } },
    { id: 'clusterstorm', tank: 'cluster', rarity: 'legendary', icon: '🎆', name: '폭탄 폭풍', desc: '소탄 수 ×2 · 집속탄 피해 ×1.3', mods: { shells: 2, kindDmg: { cluster: 1.3 } } },
    { id: 'm_cascade', tank: 'cluster', rarity: 'mythic', icon: '🎊', name: '연쇄 폭격', desc: '집속탄 피해 ×1.4 · 소탄 수 ×1.5', mods: {shells: 1.5, kindDmg: {cluster: 1.4}} },
    { id: 'thruster', tank: 'homing', rarity: 'common', icon: '🚀', name: '보조 추진기', desc: '유도탄 피해 ×1.15 · 불발 확률 절반', mods: { kindDmg: { homing: 1.15 }, dud: .5 } },
    { id: 'absolute', tank: 'homing', rarity: 'legendary', icon: '🔒', name: '절대 추적', desc: '보통 유도탄처럼 쏜 방향으로 날아가다가 지형에 막히면 지형을 따라 날아가 반드시 명중 · 불발 없음(물 속에서도) · 유도탄 피해 ×1.15', mods: { homeLock: true, dud: 0, kindDmg: { homing: 1.15 } } },
    { id: 'hunterkiller', tank: 'homing', rarity: 'legendary', icon: '🦅', name: '사냥꾼', desc: '듀얼(2발 · 강화할 때마다 +1발 · 듀얼 증강과 발수가 더해져요, 최대 4발 · 어드벤처 6발) · 불발 없음 · 유도탄 피해 ×1.3', mods: { dual: true, dud: 0, kindDmg: { homing: 1.3 } } },
    { id: 'titanshell', tank: 'heavy', rarity: 'legendary', icon: '🌑', name: '거신의 포탄', desc: '광폭탄 피해 ×1.5 · 폭발 범위 ×1.3', mods: { kindDmg: { heavy: 1.5 }, rad: 1.3 } },
    { id: 'tunnelrat', tank: 'pierce', rarity: 'common', icon: '🐀', name: '땅굴 전문가', desc: '관통탄 피해 ×1.15 · 폭발 범위 ×1.2', mods: { kindDmg: { pierce: 1.15 }, rad: 1.2 } },
    { id: 'drillmaster', tank: 'pierce', rarity: 'legendary', icon: '🌀', name: '드릴 마스터', desc: '작은 드릴 2발 추가 · 관통탄 피해 ×1.4', mods: { drills: true, kindDmg: { pierce: 1.4 } } },
    { id: 'photon', tank: 'laser', rarity: 'legendary', icon: '💠', name: '광자 폭풍', desc: '레이저 피해 ×1.5 · 반사 +3 · 굵기·판정 ×1.3', mods: { kindDmg: { laser: 1.5 }, bounce: 3, beam: 1.3 } },
    { id: 'airraid', tank: 'carpet', rarity: 'legendary', icon: '✈️', name: '대공습', desc: '미사일 +3발 · 융단 폭격 피해 ×1.3', mods: { missiles: 3, kindDmg: { carpet: 1.3 } } },
    { id: 'm_redalert', tank: 'carpet', rarity: 'mythic', icon: '🛫', name: '적색 경보', desc: '미사일 +2발 · 융단 폭격 피해 ×1.2', mods: {missiles: 2, kindDmg: {carpet: 1.2}} },
    { id: 'superball', tank: 'bumper', rarity: 'common', icon: '🏀', name: '슈퍼볼', desc: '범퍼탄 피해 ×1.15 · 폭발 범위 ×1.1', mods: { kindDmg: { bumper: 1.15 }, rad: 1.1 } },
    { id: 'chainreact', tank: 'bumper', rarity: 'legendary', icon: '🧨', name: '연쇄 반응', desc: '튈 때 4개로 분열 · 범퍼탄 피해 ×1.3', mods: { split: 4, kindDmg: { bumper: 1.3 } } },
    { id: 'm_redball', tank: 'bumper', rarity: 'mythic', icon: '🔴', name: '폭주 탄환', desc: '범퍼탄 피해 ×1.4 · 폭발 범위 ×1.2', mods: {kindDmg: {bumper: 1.4}, rad: 1.2} },
    { id: 'marksman', tank: 'sniper', rarity: 'epic', icon: '🎯', name: '명사수', desc: '저격탄 피해 ×1.3 · 중력 ×0.7 · 조준선 ×1.5', mods: { kindDmg: { sniper: 1.3 }, grav: .7, scope: 1.5 } },
    { id: 'coilgun', tank: 'rail', rarity: 'common', icon: '🧲', name: '코일건', desc: '레일건 피해 ×1.08', mods: { kindDmg: { rail: 1.08 } } },
    { id: 'overcap', tank: 'rail', rarity: 'epic', icon: '⚡', name: '과충전', desc: '레일건 피해 ×1.15 · 빔 굵기·판정 ×1.3', mods: { kindDmg: { rail: 1.15 }, beam: 1.3 } },
    { id: 'blizzard', tank: 'frost', rarity: 'mythic', icon: '🌨️', name: '눈보라', desc: '얼음 범위 ×1.5 · 남는 차례 +1 · 냉각탄 피해 ×1.3', mods: { area: 1.5, turns: 1, kindDmg: { frost: 1.3 } } },
    { id: 'absolutezero', tank: 'frost', rarity: 'legendary', icon: '🧊', name: '절대영도', desc: '얼음 범위 ×1.7 · 남는 차례 +2 · 냉각탄 피해 ×1.5', mods: { area: 1.7, turns: 2, kindDmg: { frost: 1.5 } } },
    { id: 'nightfeast', tank: 'vampire', rarity: 'common', icon: '🦇', name: '밤의 만찬', desc: '흡혈탄 피해 ×1.15 · 회복 비율 +10%p', mods: { kindDmg: { vampire: 1.15 }, drain: .1 } },
    { id: 'monsoon', tank: 'water', rarity: 'epic', icon: '🌧️', name: '장마', desc: '물 범위 ×1.1 · 남는 차례 +1 · 물폭탄 피해 ×1.25', mods: { area: 1.1, turns: 1, kindDmg: { water: 1.25 } } },
    { id: 'leviathan', tank: 'water', rarity: 'legendary', icon: '🐋', name: '리바이어던', desc: '물 범위 ×1.18 · 남는 차례 +2 · 물폭탄 피해 ×1.4', mods: { area: 1.18, turns: 2, kindDmg: { water: 1.4 } } },
    { id: 'm_redtide', tank: 'water', rarity: 'mythic', icon: '🦈', name: '적조', desc: '물 범위 ×1.12 · 남는 차례 +1 · 물폭탄 피해 ×1.35', mods: {area: 1.12, turns: 1, kindDmg: {water: 1.35}} },
    { id: 'shapedcharge', tank: 'explosive', rarity: 'common', icon: '🎇', name: '성형 작약', desc: '고폭탄 피해 ×1.15 (40 → 46)', mods: { kindDmg: { explosive: 1.15 } } },
    { id: 'grandmortar', tank: 'explosive', rarity: 'legendary', icon: '🏛️', name: '대구경 박격포', desc: '고폭탄 피해 ×1.5 (40 → 60) · 폭발 범위 ×1.3', mods: { kindDmg: { explosive: 1.5 }, rad: 1.3 } },
    { id: 'aegis', tank: 'intercept', rarity: 'rare', icon: '🔰', name: '이지스', desc: '요격 범위 ×1.25 · 요격 확률 +10%p', mods: { icptR: 1.25, icptP: .1 } },
    { id: 'irondome', tank: 'intercept', rarity: 'legendary', icon: '🏟️', name: '아이언 돔', desc: '터렛이 포탄 2발까지 요격 · 확률 +25%p · 범위 ×1.3', mods: { tickets: 1, icptP: .25, icptR: 1.3 } },
    { id: 'm_redradar', tank: 'intercept', rarity: 'mythic', icon: '🚨', name: '적색 요격망', desc: '터렛이 포탄 2발까지 요격 · 확률 +15%p · 범위 ×1.2', mods: {tickets: 1, icptP: .15, icptR: 1.2} },
    { id: 'thunderclap', tank: 'echo', rarity: 'legendary', icon: '📯', name: '천둥소리', desc: '에코 피해 ×1.5 · 부채꼴 ×1.4 · 거리 감쇠 ×0.4', mods: { kindDmg: { echo: 1.5 }, arc: 1.4, fall: .4 } },
    { id: 'm_roar', tank: 'echo', rarity: 'mythic', icon: '🦁', name: '포효', desc: '에코 피해 ×1.4 · 부채꼴 ×1.3 · 거리 감쇠 ×0.5', mods: {kindDmg: {echo: 1.4}, arc: 1.3, fall: .5} },
    // ----- 분열탄 (분열·파열 두 모드에 모두 적용 · shells: 작은 탄 수 ×N) -----
    { id: 'splitcore', tank: 'splitter', rarity: 'common', icon: '🧨', name: '고성능 뇌관', desc: '분열탄 피해 ×1.2 (분열·파열 모드 모두)', mods: { kindDmg: { splitter: 1.2 } } },
    { id: 'widesplit', tank: 'splitter', rarity: 'common', icon: '💥', name: '확산 장약', desc: '분열탄 폭발 범위 ×1.25 (분열·파열 모드 모두)', mods: { rad: 1.25 } },
    { id: 'moresplit', tank: 'splitter', rarity: 'rare', icon: '🫧', name: '다중 분열', desc: '작은 탄 ×1.5 (분열 6 → 9발 · 파열 10 → 15발)', mods: { shells: 1.5 } },
    { id: 'megasplit', tank: 'splitter', rarity: 'epic', icon: '🎇', name: '연쇄 분열', desc: '작은 탄 ×1.5 (분열 6 → 9 · 파열 10 → 15) · 분열탄 피해 ×1.2', mods: { shells: 1.5, kindDmg: { splitter: 1.2 } } },
    { id: 'armageddon', tank: 'splitter', rarity: 'legendary', icon: '☄️', name: '아마겟돈', desc: '작은 탄 ×2 (분열 6 → 12 · 파열 10 → 20) · 분열탄 피해 ×1.35', mods: { shells: 2, kindDmg: { splitter: 1.35 } } },
    { id: 'm_redburst', tank: 'splitter', rarity: 'mythic', icon: '🌺', name: '진홍 폭발', desc: '작은 탄 ×1.5 · 분열탄 피해 ×1.35', mods: {shells: 1.5, kindDmg: {splitter: 1.35}} },
    // ----- 피닉스 (부활 전엔 기본탄 · 부활하면 화염탄=소이탄 · 부활 체력은 50 고정 · 부활 뒤에 고른 체력 증강만 적용돼요) -----
    { id: 'talon',     tank: 'phoenix', rarity: 'common', icon: '🪶', name: '맹금의 발톱',   desc: '기본탄 피해 ×1.15 (부활 전에 쏘는 포탄)',                      mods: { kindDmg: { basic: 1.15 } } },
    { id: 'ashes',     tank: 'phoenix', rarity: 'common', icon: '🌫️', name: '타고 남은 재',   desc: '화염탄 피해 ×1.15 · 불길 지속 시간 ×1.15 (부활 뒤)',           mods: { kindDmg: { incendiary: 1.15 }, fireMs: 1.15 } },
    { id: 'emberheart', tank: 'phoenix', rarity: 'rare', icon: '❤️‍🔥', name: '불씨의 심장',   desc: '최대 체력 +10 (부활한 뒤에 고르면 그대로 적용돼요)',              mods: { hp: 10 } },
    { id: 'flamewing', tank: 'phoenix', rarity: 'epic', icon: '🦅', name: '불꽃 날개',     desc: '불길 반경 ×1.15 · 화염탄 피해 ×1.1 (부활 뒤)',                 mods: { area: 1.15, kindDmg: { incendiary: 1.1 } } },
    { id: 'rebirth',   tank: 'phoenix', rarity: 'mythic', icon: '🔥', name: '불사조의 축복', desc: '최대 체력 +15 · 기본탄 피해 ×1.1 · 화염탄 피해 ×1.1', mods: { hp: 15, kindDmg: { basic: 1.1, incendiary: 1.1 } } },
    // ----- 🌵 캑터스 (turns: 선인장이 박혀 있는 차례 +N · rad: 폭발 범위 = 선인장이 박히는 범위) -----
    { id: 'needles',   tank: 'cactus', rarity: 'common', icon: '📍', name: '바늘 가시',     desc: '캑터스 피해 ×1.2 (착탄 · 가시 모두)',                    mods: { kindDmg: { cactus: 1.2 } } },
    { id: 'sprawl',    tank: 'cactus', rarity: 'common', icon: '🌿', name: '퍼지는 씨앗',   desc: '폭발 범위 ×1.3 (선인장이 더 넓게 박혀요)',               mods: { rad: 1.3 } },
    { id: 'perennial', tank: 'cactus', rarity: 'rare', icon: '🪴', name: '다년생',         desc: '선인장이 박혀 있는 차례 +2 (3 → 5)',                    mods: { turns: 2 } },
    { id: 'desertking', tank: 'cactus', rarity: 'epic', icon: '🏜️', name: '사막의 왕',    desc: '박혀 있는 차례 +1 · 폭발 범위 ×1.2 · 캑터스 피해 ×1.25',  mods: { turns: 1, rad: 1.2, kindDmg: { cactus: 1.25 } } },
    { id: 'saguaro',   tank: 'cactus', rarity: 'legendary', icon: '🌵', name: '거대 사와로', desc: '박혀 있는 차례 +2 · 폭발 범위 ×1.3 · 캑터스 피해 ×1.4', mods: { turns: 2, rad: 1.3, kindDmg: { cactus: 1.4 } } },
    { id: 'm_redthorn', tank: 'cactus', rarity: 'mythic', icon: '🌹', name: '붉은 가시', desc: '박혀 있는 차례 +1 · 폭발 범위 ×1.2 · 캑터스 피해 ×1.35', mods: {turns: 1, rad: 1.2, kindDmg: {cactus: 1.35}} },
    // ----- 공통 추가 (체력보다 공격·기동 쪽) -----
    { id: 'nimble', tank: null, rarity: 'common', icon: '🐇', name: '경량화', desc: '이동력 ×1.3 · 주는 피해 ×1.05', mods: { fuel: 1.3, dmg: 1.05 } },
    { id: 'sharpshot', tank: null, rarity: 'rare', icon: '🔪', name: '정밀 사격', desc: '주는 피해 ×1.15 · 폭발 범위 ×0.9', mods: { dmg: 1.15, rad: .9 } },
    { id: 'demolition', tank: null, rarity: 'rare', icon: '🏚️', name: '철거 전문가', desc: '폭발 범위 ×1.3 · 주는 피해 ×0.95', mods: { rad: 1.3, dmg: .95 } },
    { id: 'berserker', tank: null, rarity: 'mythic', icon: '😤', name: '광전사', desc: '주는 피해 ×1.35 · 받는 피해 ×1.15', mods: { dmg: 1.35, taken: 1.15 } },
    { id: 'scavenger', tank: null, rarity: 'rare', icon: '🧰', name: '고철 수집가', desc: '체력 즉시 +10 회복 · 주는 피해 ×1.08', mods: { heal: 10, dmg: 1.08 } },
    // ===== 🆕 대량 추가 증강 (탱크마다 3개씩 + 공통 + 웨이브 전용) =====
    { id: 'sharpen', tank: 'basic', rarity: 'rare', icon: '🗡️', name: '날 세운 탄두', desc: '기본탄 피해 ×1.2 · 폭발 범위 ×1.15', mods: { kindDmg: { basic: 1.2 }, rad: 1.15 } },
    { id: 'lightpowder', tank: 'basic', rarity: 'common', icon: '🪶', name: '경량 화약', desc: '기본탄 피해 ×1.1 · 이동력 ×1.2', mods: { kindDmg: { basic: 1.1 }, fuel: 1.2 } },
    { id: 'doctrine', tank: 'basic', rarity: 'epic', icon: '📘', name: '포병 교범', desc: '기본탄 피해 ×1.25 · 받는 피해 ×0.92', mods: { kindDmg: { basic: 1.25 }, taken: .92 } },
    { id: 'ironfist', tank: 'heavy', rarity: 'common', icon: '🔨', name: '쇠망치 탄', desc: '광폭탄 피해 ×1.2', mods: { kindDmg: { heavy: 1.2 } } },
    { id: 'shatter', tank: 'heavy', rarity: 'rare', icon: '💢', name: '분쇄탄', desc: '광폭탄 폭발 범위 ×1.35 · 피해 ×1.1', mods: { rad: 1.35, kindDmg: { heavy: 1.1 } } },
    { id: 'siegegun', tank: 'heavy', rarity: 'epic', icon: '🏰', name: '공성포', desc: '광폭탄 피해 ×1.3 · 폭발 범위 ×1.15 · 받는 피해 ×0.93', mods: { kindDmg: { heavy: 1.3 }, rad: 1.15, taken: .93 } },
    { id: 'rainfall', tank: 'cluster', rarity: 'common', icon: '🌧️', name: '탄우', desc: '소탄 수 ×1.5 (8발 → 12발)', mods: { shells: 1.5 } },
    { id: 'bombrack', tank: 'cluster', rarity: 'rare', icon: '🎁', name: '폭탄 선반', desc: '소탄 피해 ×1.3 · 폭발 범위 ×1.1', mods: { kindDmg: { cluster: 1.3 }, rad: 1.1 } },
    { id: 'saturate', tank: 'cluster', rarity: 'epic', icon: '🎆', name: '포화 사격', desc: '소탄 수 ×1.5 · 집속탄 피해 ×1.25', mods: { shells: 1.5, kindDmg: { cluster: 1.25 } } },
    { id: 'gyro', tank: 'homing', rarity: 'common', icon: '🧭', name: '자이로', desc: '유도탄 불발 확률 절반 · 폭발 범위 ×1.1', mods: { dud: .5, rad: 1.1 } },
    { id: 'seekwar', tank: 'homing', rarity: 'rare', icon: '🎯', name: '추적 탄두', desc: '유도탄 피해 ×1.25 · 불발 확률 절반', mods: { kindDmg: { homing: 1.25 }, dud: .5 } },
    { id: 'lockon', tank: 'homing', rarity: 'mythic', icon: '📍', name: '락온', desc: '유도탄 피해 ×1.35 · 폭발 범위 ×1.2 · 불발 없음', mods: { kindDmg: { homing: 1.35 }, rad: 1.2, dud: 0 } },
    { id: 'bore', tank: 'pierce', rarity: 'common', icon: '🔧', name: '천공 날', desc: '관통탄 피해 ×1.2 (드릴 포함)', mods: { kindDmg: { pierce: 1.2 } } },
    { id: 'tunneling', tank: 'pierce', rarity: 'rare', icon: '🚇', name: '터널링', desc: '관통탄 폭발 범위 ×1.5 · 피해 ×1.1', mods: { rad: 1.5, kindDmg: { pierce: 1.1 } } },
    { id: 'diamondtip', tank: 'pierce', rarity: 'mythic', icon: '💎', name: '다이아 팁', desc: '관통탄 피해 ×1.35 · 폭발 범위 ×1.2', mods: { kindDmg: { pierce: 1.35 }, rad: 1.2 } },
    { id: 'mirrorcoat', tank: 'laser', rarity: 'common', icon: '🪩', name: '거울 코팅', desc: '레이저 반사 +1', mods: { bounce: 1 } },
    { id: 'focusbeam', tank: 'laser', rarity: 'rare', icon: '🔬', name: '집광', desc: '레이저 피해 ×1.25 · 굵기·판정 ×1.15', mods: { kindDmg: { laser: 1.25 }, beam: 1.15 } },
    { id: 'hallmirror', tank: 'laser', rarity: 'epic', icon: '🔁', name: '거울의 방', desc: '레이저 반사 +3 · 피해 ×1.15', mods: { bounce: 3, kindDmg: { laser: 1.15 } } },
    { id: 'kerosene', tank: 'incendiary', rarity: 'common', icon: '🧴', name: '등유', desc: '소이탄 피해(화상 포함) ×1.25', mods: { kindDmg: { incendiary: 1.25 } } },
    { id: 'wildfire', tank: 'incendiary', rarity: 'rare', icon: '🌾', name: '들불', desc: '불길 반경 ×1.3 · 지속 시간 ×1.3', mods: { area: 1.3, fireMs: 1.3 } },
    { id: 'pyre', tank: 'incendiary', rarity: 'epic', icon: '🪵', name: '화장터', desc: '소이탄 피해 ×1.3 · 불길 반경 ×1.25 · 지속 ×1.25', mods: { kindDmg: { incendiary: 1.3 }, area: 1.25, fireMs: 1.25 } },
    { id: 'extramag', tank: 'carpet', rarity: 'common', icon: '🚀', name: '추가 탄창', desc: '미사일 +1발', mods: { missiles: 1 } },
    { id: 'barrage', tank: 'carpet', rarity: 'rare', icon: '🎖️', name: '집중 포화', desc: '미사일 피해 ×1.25 · 폭발 범위 ×1.15', mods: { kindDmg: { carpet: 1.25 }, rad: 1.15 } },
    { id: 'squadron', tank: 'carpet', rarity: 'epic', icon: '🛩️', name: '폭격 편대', desc: '미사일 +2발 · 간격 ×1.2', mods: { missiles: 2, spread: 1.2 } },
    { id: 'elastic', tank: 'bumper', rarity: 'common', icon: '🏐', name: '탄성 고무', desc: '범퍼탄 피해 ×1.2', mods: { kindDmg: { bumper: 1.2 } } },
    { id: 'pinball', tank: 'bumper', rarity: 'rare', icon: '🎳', name: '핀볼', desc: '범퍼탄 피해 ×1.2 · 폭발 범위 ×1.2', mods: { kindDmg: { bumper: 1.2 }, rad: 1.2 } },
    { id: 'multiply', tank: 'bumper', rarity: 'epic', icon: '🔀', name: '증식', desc: '튈 때 4개로 분열 · 범퍼탄 피해 ×1.15', mods: { split: 4, kindDmg: { bumper: 1.15 } } },
    { id: 'longbarrel', tank: 'sniper', rarity: 'common', icon: '📏', name: '긴 총열', desc: '저격탄 중력 ×0.75 · 조준 점선 ×1.5', mods: { grav: .75, scope: 1.5 } },
    { id: 'armorpierce', tank: 'sniper', rarity: 'rare', icon: '🔱', name: '철갑 저격', desc: '저격탄 피해 ×1.25 · 피격 범위 ×1.15', mods: { kindDmg: { sniper: 1.25 }, hitr: 1.15 } },
    { id: 'deadshot', tank: 'sniper', rarity: 'mythic', icon: '☠️', name: '일격필살', desc: '저격탄 피해 ×1.4 · 피격 범위 ×1.1', mods: { kindDmg: { sniper: 1.4 }, hitr: 1.1 } },
    { id: 'railpolish', tank: 'rail', rarity: 'common', icon: '✨', name: '연마 레일', desc: '레일건 피해 ×1.1', mods: { kindDmg: { rail: 1.1 } } },
    { id: 'wideray', tank: 'rail', rarity: 'rare', icon: '📡', name: '광폭 빔', desc: '레일 빔 굵기·판정 ×1.3 · 피해 ×1.05', mods: { beam: 1.3, kindDmg: { rail: 1.05 } } },
    { id: 'overclock', tank: 'rail', rarity: 'mythic', icon: '⏩', name: '오버클럭', desc: '쏜 뒤 충전 1단계에서 시작 · 레일건 피해 ×1.1', mods: { charge0: 1, kindDmg: { rail: 1.1 } } },
    { id: 'massive', tank: 'gravity', rarity: 'common', icon: '⚫', name: '질량 증가', desc: '중력탄 피해 ×1.2', mods: { kindDmg: { gravity: 1.2 } } },
    { id: 'gravwell', tank: 'gravity', rarity: 'rare', icon: '🌌', name: '중력 우물', desc: '끌어당기는 범위 ×1.3 · 피해 ×1.1', mods: { rad: 1.3, kindDmg: { gravity: 1.1 } } },
    { id: 'neutronstar', tank: 'gravity', rarity: 'epic', icon: '💥', name: '중성자별', desc: '중력탄 피해 ×1.35 · 끌어당기는 범위 ×1.2', mods: { kindDmg: { gravity: 1.35 }, rad: 1.2 } },
    { id: 'tesla', tank: 'electro', rarity: 'common', icon: '🔌', name: '테슬라 코일', desc: '일렉트로 피해 ×1.2', mods: { kindDmg: { electro: 1.2 } } },
    { id: 'residual', tank: 'electro', rarity: 'rare', icon: '🕸️', name: '잔류 전하', desc: '전기장 지속 시간 ×1.5 · 감전 범위 ×1.15', mods: { fireMs: 1.5, area: 1.15 } },
    { id: 'superconductor', tank: 'electro', rarity: 'epic', icon: '⚡', name: '초전도', desc: '일렉트로 피해 ×1.3 · 감전 범위 ×1.3', mods: { kindDmg: { electro: 1.3 }, area: 1.3 } },
    { id: 'sawteeth', tank: 'grinder', rarity: 'common', icon: '🪚', name: '톱니 연마', desc: '그라인더 피해 ×1.15 · 굴러가는 시간 ×1.15', mods: { kindDmg: { grinder: 1.15 }, fireMs: 1.15 } },
    { id: 'ironwheel', tank: 'grinder', rarity: 'rare', icon: '⚙️', name: '강철 바퀴', desc: '그라인더 피해 ×1.3', mods: { kindDmg: { grinder: 1.3 } } },
    { id: 'gearstorm', tank: 'grinder', rarity: 'epic', icon: '🌀', name: '기어 폭풍', desc: '그라인더 피해 ×1.3 · 굴러가는 시간 ×1.4', mods: { kindDmg: { grinder: 1.3 }, fireMs: 1.4 } },
    { id: 'hoarfrost', tank: 'frost', rarity: 'common', icon: '🌫️', name: '서리', desc: '냉각탄 피해 ×1.2', mods: { kindDmg: { frost: 1.2 } } },
    { id: 'glacier', tank: 'frost', rarity: 'rare', icon: '🏔️', name: '빙하', desc: '얼음 범위 ×1.3 · 남는 차례 +1', mods: { area: 1.3, turns: 1 } },
    { id: 'icestorm', tank: 'frost', rarity: 'epic', icon: '🌬️', name: '얼음 폭풍', desc: '냉각탄 피해 ×1.3 · 얼음 범위 ×1.25 · 남는 차례 +1', mods: { kindDmg: { frost: 1.3 }, area: 1.25, turns: 1 } },
    { id: 'thirst', tank: 'vampire', rarity: 'common', icon: '🩸', name: '갈증', desc: '흡혈 회복 비율 +15%p', mods: { drain: .15 } },
    { id: 'bloodmoon', tank: 'vampire', rarity: 'rare', icon: '🌑', name: '핏빛 달', desc: '흡혈탄 피해 ×1.2 · 회복 비율 +15%p', mods: { kindDmg: { vampire: 1.2 }, drain: .15 } },
    { id: 'transfusion', tank: 'vampire', rarity: 'epic', icon: '💉', name: '수혈', desc: '흡혈탄 피해 ×1.25 · 회복 비율 +25%p · 폭발 범위 ×1.1', mods: { kindDmg: { vampire: 1.25 }, drain: .25, rad: 1.1 } },
    { id: 'drench', tank: 'water', rarity: 'common', icon: '💦', name: '수압 강화', desc: '물폭탄 피해 ×1.2', mods: { kindDmg: { water: 1.2 } } },
    { id: 'undertow', tank: 'water', rarity: 'rare', icon: '🌀', name: '역류', desc: '물폭탄 피해 ×1.25 · 물 범위가 남는 차례 +1', mods: { kindDmg: { water: 1.25 }, turns: 1 } },
    { id: 'torrent', tank: 'water', rarity: 'epic', icon: '🌊', name: '급류', desc: '물폭탄 피해 ×1.3 · 물 범위 ×1.07 · 남는 차례 +1', mods: { kindDmg: { water: 1.3 }, area: 1.07, turns: 1 } },
    { id: 'umbra', tank: 'shadow', rarity: 'common', icon: '🌫️', name: '그늘', desc: '섀도우 피해 ×1.2', mods: { kindDmg: { shadow: 1.2 } } },
    { id: 'nightfall', tank: 'shadow', rarity: 'rare', icon: '🌌', name: '해질녘', desc: '어둠 영역 반경 ×1.25 · 남는 차례 +1', mods: { area: 1.25, turns: 1 } },
    { id: 'lunareclipse', tank: 'shadow', rarity: 'epic', icon: '🌘', name: '월식', desc: '섀도우 피해 ×1.3 · 어둠 영역 반경 ×1.2', mods: { kindDmg: { shadow: 1.3 }, area: 1.2 } },
    { id: 'cannonade', tank: 'explosive', rarity: 'common', icon: '💣', name: '포격 교범', desc: '고폭탄 피해 ×1.2', mods: { kindDmg: { explosive: 1.2 } } },
    { id: 'wrecker', tank: 'explosive', rarity: 'rare', icon: '🏗️', name: '철거포', desc: '고폭탄 폭발 범위 ×1.3 · 피해 ×1.1', mods: { rad: 1.3, kindDmg: { explosive: 1.1 } } },
    { id: 'citadel', tank: 'explosive', rarity: 'mythic', icon: '🏯', name: '요새 포대', desc: '고폭탄 피해 ×1.3 · 최대 체력 +12 · 받는 피해 ×0.88', mods: { kindDmg: { explosive: 1.3 }, hp: 12, taken: .88 } },
    { id: 'longradar', tank: 'intercept', rarity: 'common', icon: '🛰️', name: '장거리 레이더', desc: '요격 범위 ×1.25 · 요격 확률 +5%p', mods: { icptR: 1.25, icptP: .05 } },
    { id: 'flak', tank: 'intercept', rarity: 'rare', icon: '🎆', name: '대공 파편', desc: '요격 범위 ×1.3 · 요격 확률 +10%p', mods: { icptR: 1.3, icptP: .1 } },
    { id: 'panoptic', tank: 'intercept', rarity: 'epic', icon: '👁️', name: '전방위 감시', desc: '터렛이 포탄 2발까지 요격 · 요격 범위 ×1.2', mods: { tickets: 1, icptR: 1.2 } },
    { id: 'coolcore', tank: 'plasma', rarity: 'common', icon: '🧊', name: '냉각 노심', desc: '플라즈마 피해 ×1.15 · 거리 감쇠 ×0.8', mods: { kindDmg: { plasma: 1.15 }, fall: .8 } },
    { id: 'wideemit', tank: 'plasma', rarity: 'rare', icon: '🔥', name: '광폭 방출', desc: '부채꼴 각도 ×1.25 · 플라즈마 피해 ×1.15', mods: { arc: 1.25, kindDmg: { plasma: 1.15 } } },
    { id: 'arcreactor', tank: 'plasma', rarity: 'epic', icon: '⚛️', name: '아크 리액터', desc: '플라즈마 피해 ×1.3 · 부채꼴 각도 ×1.2', mods: { kindDmg: { plasma: 1.3 }, arc: 1.2 } },
    { id: 'tuning', tank: 'echo', rarity: 'common', icon: '🎵', name: '조율', desc: '에코 피해 ×1.2', mods: { kindDmg: { echo: 1.2 } } },
    { id: 'chorus', tank: 'echo', rarity: 'rare', icon: '🎶', name: '합창', desc: '부채꼴 각도 ×1.3 · 에코 피해 ×1.15', mods: { arc: 1.3, kindDmg: { echo: 1.15 } } },
    { id: 'reverb', tank: 'echo', rarity: 'epic', icon: '🔉', name: '잔향', desc: '에코 피해 ×1.3 · 거리 감쇠 ×0.7', mods: { kindDmg: { echo: 1.3 }, fall: .7 } },
    { id: 'galeforce', tank: 'element', rarity: 'common', icon: '🌪️', name: '폭풍 전선', desc: '돌풍탄 피해 ×1.3', mods: { kindDmg: { ewind: 1.3 } } },
    { id: 'bedrock', tank: 'element', rarity: 'rare', icon: '🪨', name: '암반', desc: '대지탄 피해 ×1.3 · 흙더미 크기 ×1.25', mods: { kindDmg: { eearth: 1.3 }, mound: 1.25 } },
    { id: 'maelstrom', tank: 'element', rarity: 'epic', icon: '🌊', name: '소용돌이', desc: '해일탄 피해 ×1.3 · 밀어내기 거리 ×1.3', mods: { kindDmg: { ewater: 1.3 }, push: 1.3 } },
    { id: 'shortfuse', tank: 'splitter', rarity: 'common', icon: '🧨', name: '단축 도화선', desc: '분열탄 피해 ×1.15 · 폭발 범위 ×1.1', mods: { kindDmg: { splitter: 1.15 }, rad: 1.1 } },
    { id: 'fragmentize', tank: 'splitter', rarity: 'rare', icon: '💥', name: '파편화', desc: '작은 탄 ×1.3 · 분열탄 피해 ×1.1', mods: { shells: 1.3, kindDmg: { splitter: 1.1 } } },
    { id: 'fireworks', tank: 'splitter', rarity: 'epic', icon: '🎇', name: '폭죽', desc: '작은 탄 ×1.5 · 폭발 범위 ×1.15', mods: { shells: 1.5, rad: 1.15 } },
    { id: 'cinders', tank: 'phoenix', rarity: 'common', icon: '🔥', name: '불씨', desc: '화염탄 피해 ×1.1 · 기본탄 피해 ×1.05', mods: { kindDmg: { incendiary: 1.1, basic: 1.05 } } },
    { id: 'reincarnate', tank: 'phoenix', rarity: 'rare', icon: '🪽', name: '환생', desc: '최대 체력 +8 · 불길 지속 시간 ×1.15', mods: { hp: 8, fireMs: 1.15 } },
    { id: 'ashwing', tank: 'phoenix', rarity: 'epic', icon: '🦅', name: '재의 날개', desc: '화염탄 피해 ×1.15 · 불길 반경 ×1.1 · 최대 체력 +5', mods: { kindDmg: { incendiary: 1.15 }, area: 1.1, hp: 5 } },
    { id: 'spines', tank: 'cactus', rarity: 'common', icon: '🌵', name: '날카로운 가시', desc: '캑터스 피해 ×1.15 · 박혀 있는 차례 +1', mods: { kindDmg: { cactus: 1.15 }, turns: 1 } },
    { id: 'bloom', tank: 'cactus', rarity: 'rare', icon: '🌸', name: '개화', desc: '폭발 범위 ×1.25 · 캑터스 피해 ×1.15', mods: { rad: 1.25, kindDmg: { cactus: 1.15 } } },
    { id: 'hardyroot', tank: 'cactus', rarity: 'epic', icon: '🏜️', name: '강인한 뿌리', desc: '박혀 있는 차례 +2 · 캑터스 피해 ×1.2', mods: { turns: 2, kindDmg: { cactus: 1.2 } } },
    { id: 'snakeeyes', tank: 'escalation', rarity: 'common', icon: '🎲', name: '눈 두 개', desc: '주는 피해 ×1.12', mods: { dmg: 1.12 } },
    { id: 'allin', tank: 'escalation', rarity: 'rare', icon: '🃏', name: '올인', desc: '주는 피해 ×1.25 · 받는 피해 ×1.1', mods: { dmg: 1.25, taken: 1.1 } },
    { id: 'houseedge', tank: 'escalation', rarity: 'epic', icon: '🏦', name: '하우스 엣지', desc: '주는 피해 ×1.2 · 폭발 범위 ×1.15 · 이동력 ×1.15', mods: { dmg: 1.2, rad: 1.15, fuel: 1.15 } },
    { id: 'steelskin', tank: null, rarity: 'common', icon: '🪨', name: '강화 외피', desc: '최대 체력 +8', mods: { hp: 8 } },
    { id: 'tailwind', tank: null, rarity: 'common', icon: '🍃', name: '순풍', desc: '이동력 ×1.25', mods: { fuel: 1.25 } },
    { id: 'ablative', tank: null, rarity: 'rare', icon: '🛡️', name: '삭마 장갑', desc: '받는 피해 ×0.87 · 최대 체력 +4', mods: { taken: .87, hp: 4 } },
    { id: 'ironwill', tank: null, rarity: 'rare', icon: '🔰', name: '강철 의지', desc: '최대 체력 +12 · 받는 피해 ×0.95', mods: { hp: 12, taken: .95 } },
    { id: 'lethal', tank: null, rarity: 'rare', icon: '☠️', name: '치명타', desc: '주는 피해 ×1.18 · 이동력 ×0.95', mods: { dmg: 1.18, fuel: .95 } },
    { id: 'turbine', tank: null, rarity: 'rare', icon: '🌀', name: '터빈', desc: '이동력 ×1.6 · 주는 피해 ×1.05', mods: { fuel: 1.6, dmg: 1.05 } },
    { id: 'fieldrepair', tank: null, rarity: 'rare', icon: '🔧', name: '야전 수리', desc: '체력 즉시 +30 회복', mods: { heal: 30 } },
    { id: 'fortitude', tank: null, rarity: 'epic', icon: '🏔️', name: '불굴', desc: '최대 체력 +15 · 받는 피해 ×0.9', mods: { hp: 15, taken: .9 } },
    { id: 'wargod', tank: null, rarity: 'epic', icon: '⚔️', name: '전신', desc: '주는 피해 ×1.2 · 폭발 범위 ×1.15 · 이동력 ×1.1', mods: { dmg: 1.2, rad: 1.15, fuel: 1.1 } },
    { id: 'guardian', tank: null, rarity: 'epic', icon: '😇', name: '수호천사', desc: '체력 즉시 +40 회복 · 최대 체력 +6 · 받는 피해 ×0.95', mods: { heal: 40, hp: 6, taken: .95 } },
    { id: 'overkill', tank: null, rarity: 'mythic', icon: '💀', name: '오버킬', desc: '주는 피해 ×1.35 · 폭발 범위 ×1.15 · 최대 체력 +6', mods: { dmg: 1.35, rad: 1.15, hp: 6 } },
    { id: 'inviolable', tank: null, rarity: 'legendary', icon: '✨', name: '불가침', desc: '받는 피해 ×0.8 · 최대 체력 +15 · 이동력 ×1.1', mods: { taken: .8, hp: 15, fuel: 1.1 } },
    { id: 'm_redarmor', tank: null, rarity: 'mythic', icon: '🥋', name: '진홍 갑주', desc: '받는 피해 ×0.85 · 최대 체력 +10', mods: {taken: .85, hp: 10} },
    { id: 'm_predator', tank: null, rarity: 'mythic', icon: '🐺', name: '포식자', desc: '주는 피해 ×1.15 · 적에게 준 피해의 10%만큼 체력 회복', mods: {dmg: 1.15, leech: .1} },
    { id: 'm_redcomet', tank: null, rarity: 'mythic', icon: '☄️', name: '붉은 혜성', desc: '주는 피해 ×1.25 · 폭발 범위 ×1.2', mods: {dmg: 1.25, rad: 1.2} },
    { id: 'm_vanguard', tank: null, rarity: 'mythic', icon: '🚩', name: '선봉장', desc: '주는 피해 ×1.15 · 이동력 ×1.4 · 최대 체력 +8', mods: {dmg: 1.15, fuel: 1.4, hp: 8} },
    { id: 'm_ironblood', tank: null, rarity: 'mythic', icon: '❣️', name: '철혈', desc: '최대 체력 +18 · 내 차례마다 체력 +3', mods: {hp: 18, regen: 3} },
    { id: 'e_sharp', tank: null, rarity: 'epic', icon: '🔪', name: '예리한 포신', desc: '치명타 확률 +18% · 주는 피해 ×1.08', mods: {crit: .18, dmg: 1.08} },
    { id: 'e_reaper', tank: null, rarity: 'epic', icon: '🪦', name: '마무리 일격', desc: '체력 30% 이하 적에게 피해 ×1.45 · 폭발 범위 ×1.1', mods: {exec: 1.45, rad: 1.1} },
    { id: 'e_opening', tank: null, rarity: 'epic', icon: '🥇', name: '개전 포격', desc: '체력이 가득 찬 적에게 피해 ×1.45 · 주는 피해 ×1.05', mods: {first: 1.45, dmg: 1.05} },
    { id: 'e_skyline', tank: null, rarity: 'epic', icon: '🏹', name: '지평선 사격', desc: '멀수록 피해 증가 (최대 +40%) · 폭발 범위 ×1.1', mods: {far: .4, rad: 1.1} },
    { id: 'e_clinch', tank: null, rarity: 'epic', icon: '🤼', name: '밀착 포격', desc: '가까울수록 피해 증가 (최대 +40%) · 받는 피해 ×0.93', mods: {close: .4, taken: .93} },
    { id: 'e_thorns', tank: null, rarity: 'epic', icon: '🌵', name: '강철 가시', desc: '받은 피해의 25% 반사 · 최대 체력 +10', mods: {thornsR: .25, hp: 10} },
    { id: 'e_ghost', tank: null, rarity: 'epic', icon: '👻', name: '잔영', desc: '12% 확률로 피해 회피 · 이동력 ×1.25', mods: {dodge: .12, fuel: 1.25} },
    { id: 'e_bulkshield', tank: null, rarity: 'epic', icon: '🧿', name: '수호 방벽', desc: '내 차례마다 8 보호막 · 최대 체력 +10', mods: {guard: 8, hp: 10} },
    { id: 'e_repair', tank: null, rarity: 'epic', icon: '🔧', name: '야전 정비', desc: '내 차례마다 체력 +4 · 받는 피해 ×0.94', mods: {regen: 4, taken: .94} },
    { id: 'e_shell', tank: null, rarity: 'epic', icon: '🧨', name: '고압 탄약', desc: '폭발 범위 ×1.25 · 주는 피해 ×1.12', mods: {rad: 1.25, dmg: 1.12} },
    { id: 'e_engine', tank: null, rarity: 'epic', icon: '🏎️', name: '터보 엔진', desc: '이동력 ×1.6 · 주는 피해 ×1.15', mods: {fuel: 1.6, dmg: 1.15} },
    { id: 'e_leechplate', tank: null, rarity: 'epic', icon: '🦇', name: '흡혈 장갑', desc: '준 피해의 8% 회복 · 받는 피해 ×0.93', mods: {leech: .08, taken: .93} },
    { id: 'm_assassin', tank: null, rarity: 'mythic', icon: '🥷', name: '암살자', desc: '치명타 확률 +20% · 체력 30% 이하 적에게 피해 ×1.4', mods: {crit: .2, exec: 1.4} },
    { id: 'm_hunter', tank: null, rarity: 'mythic', icon: '🦅', name: '매의 사냥', desc: '멀수록 피해 증가 (최대 +45%) · 치명타 확률 +12%', mods: {far: .45, crit: .12} },
    { id: 'm_gladiator', tank: null, rarity: 'mythic', icon: '⚔️', name: '투기장의 왕', desc: '가까울수록 피해 증가 (최대 +45%) · 준 피해의 10% 회복', mods: {close: .45, leech: .1} },
    { id: 'm_ambush', tank: null, rarity: 'mythic', icon: '🐍', name: '기습', desc: '체력이 가득 찬 적에게 피해 ×1.6 · 주는 피해 ×1.1', mods: {first: 1.6, dmg: 1.1} },
    { id: 'm_mirror', tank: null, rarity: 'mythic', icon: '🪞', name: '복수의 거울', desc: '받은 피해의 35% 반사 · 받는 피해 ×0.9', mods: {thornsR: .35, taken: .9} },
    { id: 'm_mirage', tank: null, rarity: 'mythic', icon: '🌀', name: '신기루', desc: '16% 확률로 피해 회피 · 주는 피해 ×1.15', mods: {dodge: .16, dmg: 1.15} },
    { id: 'm_aegis', tank: null, rarity: 'mythic', icon: '🛡️', name: '진홍 보호막', desc: '내 차례마다 15 보호막 · 최대 체력 +8', mods: {guard: 15, hp: 8} },
    { id: 'm_madness', tank: null, rarity: 'mythic', icon: '🤬', name: '광란', desc: '잃은 체력 10%마다 피해 +6% · 최대 체력 +12', mods: {rage: .06, hp: 12} },
    { id: 'm_lifetree', tank: null, rarity: 'mythic', icon: '🌳', name: '생명수', desc: '내 차례마다 체력 +5 · 최대 체력 +12', mods: {regen: 5, hp: 12} },
    { id: 'm_siegeheart', tank: null, rarity: 'mythic', icon: '🏯', name: '공성 심장', desc: '폭발 범위 ×1.3 · 주는 피해 ×1.15 · 받는 피해 ×0.95', mods: {rad: 1.3, dmg: 1.15, taken: .95} },
    { id: 'm_stormrun', tank: null, rarity: 'mythic', icon: '🌪️', name: '질풍 돌격', desc: '이동력 ×1.7 · 주는 피해 ×1.2 · 8% 확률로 회피', mods: {fuel: 1.7, dmg: 1.2, dodge: .08} },
    { id: 'm_redpact', tank: null, rarity: 'mythic', icon: '📜', name: '붉은 계약', desc: '주는 피해 ×1.45 · 받는 피해 ×1.15 · 준 피해의 8% 회복', mods: {dmg: 1.45, taken: 1.15, leech: .08} },
    { id: 'l_death', tank: null, rarity: 'legendary', icon: '💀', name: '사신의 선고', desc: '체력 30% 이하 적에게 피해 ×1.8 · 치명타 확률 +20%', mods: {exec: 1.8, crit: .2} },
    { id: 'l_starshot', tank: null, rarity: 'legendary', icon: '🌟', name: '별을 쏘는 자', desc: '멀수록 피해 증가 (최대 +70%) · 폭발 범위 ×1.2', mods: {far: .7, rad: 1.2} },
    { id: 'l_warlion', tank: null, rarity: 'legendary', icon: '🦁', name: '사자의 심장', desc: '가까울수록 피해 증가 (최대 +65%) · 최대 체력 +20', mods: {close: .65, hp: 20} },
    { id: 'l_firstlaw', tank: null, rarity: 'legendary', icon: '⚖️', name: '첫 번째 법칙', desc: '체력이 가득 찬 적에게 피해 ×1.9 · 주는 피해 ×1.15', mods: {first: 1.9, dmg: 1.15} },
    { id: 'l_vampking', tank: null, rarity: 'legendary', icon: '🩸', name: '피의 군주', desc: '준 피해의 22% 회복 · 주는 피해 ×1.2', mods: {leech: .22, dmg: 1.2} },
    { id: 'l_phantom', tank: null, rarity: 'legendary', icon: '🌫️', name: '환영 군주', desc: '22% 확률로 피해 회피 · 주는 피해 ×1.2', mods: {dodge: .22, dmg: 1.2} },
    { id: 'l_hedgehog', tank: null, rarity: 'legendary', icon: '🦔', name: '천 개의 가시', desc: '받은 피해의 50% 반사 · 최대 체력 +18', mods: {thornsR: .5, hp: 18} },
    { id: 'l_holyshield', tank: null, rarity: 'legendary', icon: '🔱', name: '신성한 방패', desc: '내 차례마다 20 보호막 · 받는 피해 ×0.92', mods: {guard: 20, taken: .92} },
    { id: 'l_lucky7', tank: null, rarity: 'legendary', icon: '🎯', name: '운명의 조준', desc: '치명타 확률 +30% · 치명타 피해 ×2.0 · 폭발 범위 ×1.1', mods: {crit: .3, critX: 2, rad: 1.1} },
    { id: 'l_eternal', tank: null, rarity: 'legendary', icon: '♾️', name: '영원한 생명', desc: '내 차례마다 체력 +8 · 최대 체력 +20', mods: {regen: 8, hp: 20} },
    { id: 'l_nova', tank: null, rarity: 'legendary', icon: '💫', name: '대폭발 핵', desc: '폭발 범위 ×1.45 · 주는 피해 ×1.25', mods: {rad: 1.45, dmg: 1.25} },
    { id: 'l_overlord', tank: null, rarity: 'legendary', icon: '👑', name: '패왕', desc: '주는 피해 ×1.3 · 받는 피해 ×0.88 · 최대 체력 +8', mods: {dmg: 1.3, taken: .88, hp: 8} },
    { id: 'w_scout', tank: null, wave: true, rarity: 'common', icon: '🔭', name: '척후병', desc: '이동력 ×1.3 · 살아있는 적 1명당 받는 피해 -2%', mods: { fuel: 1.3, crowdTaken: .02 } },
    { id: 'w_shrapnel', tank: null, wave: true, rarity: 'rare', icon: '💥', name: '파편 폭풍', desc: '폭발 범위 ×1.25 · 살아있는 적 1명당 주는 피해 +3%', mods: { rad: 1.25, crowdDmg: .03 } },
    { id: 'w_medic', tank: null, wave: true, rarity: 'rare', icon: '🩺', name: '전투 의무병', desc: '처치 시 체력 +8 회복 · 최대 체력 +6', mods: { killHeal: 8, hp: 6 } },
    { id: 'w_ironwall', tank: null, wave: true, rarity: 'epic', icon: '🧱', name: '철벽 진지', desc: '살아있는 적 1명당 받는 피해 -6% · 최대 체력 +9', mods: { crowdTaken: .06, hp: 9 } },
    { id: 'w_warcry', tank: null, wave: true, rarity: 'legendary', icon: '🎺', name: '전쟁의 함성', desc: '살아있는 적 1명당 주는 피해 +10% · 처치 시 체력 +25 · 주는 피해 ×1.1', mods: { crowdDmg: .1, killHeal: 25, dmg: 1.1 } },
    // ----- 🔮 원소 각인 (기본탄 · 모든 모드): 카드를 고를 때 원소 하나를 골라요 → 기본탄에 그 탄의 특성이 녹아들어요 (조화 융합) -----
    { id: 'el_pick',  tank: 'basic', rarity: 'epic', icon: '🔮', name: '원소 각인', desc: '불 · 물 · 얼음 · 전기 · 흡혈 중 하나를 골라 기본탄에 그 원소의 힘을 담아요', mods: {} },
    { id: 'el_fire',  lv: [{ relicFuse: 'incendiary', rad: 1.08 }, { relicFuse: 'incendiary', rad: 1.12, fireMs: 1.3 }, { relicFuse: 'incendiary', rad: 1.18, fireMs: 1.6, dmg: 1.08 }], tank: 'basic', sub: 'el_pick', rarity: 'epic', icon: '🔥', name: '원소 각인 · 불',   desc: '기본탄이 불길을 남겨요 · 폭발 범위 ×1.08', mods: { relicFuse: 'incendiary', rad: 1.08 } },
    { id: 'el_water', lv: [{ relicFuse: 'water', regen: 2 }, { relicFuse: 'water', regen: 3, hp: 10 }, { relicFuse: 'water', regen: 5, hp: 20 }], tank: 'basic', sub: 'el_pick', rarity: 'epic', icon: '💧', name: '원소 각인 · 물',   desc: '기본탄이 물웅덩이를 남겨 적을 미끄러지게 해요 · 내 차례마다 체력 +2', mods: { relicFuse: 'water', regen: 2 } },
    { id: 'el_frost', lv: [{ relicFuse: 'frost', taken: .94 }, { relicFuse: 'frost', taken: .9, area: 1.25 }, { relicFuse: 'frost', taken: .85, area: 1.5 }], tank: 'basic', sub: 'el_pick', rarity: 'epic', icon: '❄️', name: '원소 각인 · 얼음', desc: '기본탄이 맞힌 자리를 얼려요 · 받는 피해 ×0.94', mods: { relicFuse: 'frost', taken: .94 } },
    { id: 'el_volt',  lv: [{ relicFuse: 'electro', windx: .8 }, { relicFuse: 'electro', windx: .65, fireMs: 1.3 }, { relicFuse: 'electro', windx: .5, fireMs: 1.6, dmg: 1.08 }], tank: 'basic', sub: 'el_pick', rarity: 'epic', icon: '⚡', name: '원소 각인 · 전기', desc: '기본탄이 전기장을 깔아요 · 바람 영향 ×0.8', mods: { relicFuse: 'electro', windx: .8 } },
    { id: 'el_blood', lv: [{ relicFuse: 'vampire' }, { relicFuse: 'vampire', drain: .15, hp: 8 }, { relicFuse: 'vampire', drain: .3, hp: 16 }], tank: 'basic', sub: 'el_pick', rarity: 'epic', icon: '🩸', name: '원소 각인 · 흡혈', desc: '기본탄이 준 피해 일부를 체력으로 흡수해요', mods: { relicFuse: 'vampire' } },
    // ----- ⚡ 궁극기 전용 증강 (ult: true · 보스 특성(궁극기)을 융합한 사람에게만 나와요 · 필살기 게이지/필살기 포탄을 강화) -----
    { id: 'ult_charge',  tank: null, ult: true, b3: null, rarity: 'rare',   icon: '🔋', name: '급속 충전',  desc: '필살기 게이지 충전량 ×1.5', mods: { ultGain: 1.5 } },
    { id: 'ult_power',   tank: null, ult: true, b3: null, rarity: 'epic',   icon: '☄️', name: '파괴의 비',  lv: [{ ultMul: 1.25 }, { ultMul: 1.5 }, { ultMul: 1.8 }],     desc: '궁극기 포탄 피해 ×1.25', mods: { ultMul: 1.25 } },
    { id: 'ult_barrage', tank: null, ult: true, b3: null, rarity: 'epic',   icon: '🎆', name: '포화 사격',  lv: [{ ultN: 1 }, { ultN: 2 }, { ultN: 3 }],                  desc: '궁극기 포탄이 1발 더 쏟아져요', mods: { ultN: 1 } },
    { id: 'ult_keep',    tank: null, ult: true, b3: null, rarity: 'rare',   icon: '♨️', name: '잔열',      desc: '궁극기를 쓴 뒤에도 게이지 40% 남아요', mods: { ultKeep: .4 } },
    { id: 'ult_heal',    tank: null, ult: true, b3: null, rarity: 'rare',   icon: '💚', name: '재생의 비',  lv: [{ ultHeal: 15 }, { ultHeal: 25 }, { ultHeal: 40 }],      desc: '궁극기를 쓰면 체력 +15 회복', mods: { ultHeal: 15 } },
    { id: 'ult_start',   tank: null, ult: true, b3: null, rarity: 'common', icon: '⏱️', name: '예열 장치',  desc: '고르는 즉시 필살기 게이지 +50', mods: { ultBoost: 50 } },
    // ----- 🎖️ 궁극기 능력별 전용 증강 (ultOf: 그 보스 특성을 융합한 사람에게만 나와요 · 그 속성 포탄과 궁극기 포탄을 함께 강화해요) -----
    { id: 'ut_grove', tank: null, ult: true, ultOf: 'r_grove', rarity: 'rare', icon: '🌿', name: '덩굴의 축복', desc: '가시 피해 ×1.25 · 박힌 가시가 남는 차례 +1', mods: { turns: 1, kindDmg: { cactus: 1.25 } } },
    { id: 'ut_sand', tank: null, ult: true, ultOf: 'r_sand', rarity: 'rare', icon: '🏜️', name: '모래 폭풍', desc: '곡사포 피해 ×1.2 · 더 빨리 달아올라요', mods: { mortarGrow: 1.25, kindDmg: { mortar: 1.2 } } },
    { id: 'ut_glacier', tank: null, ult: true, ultOf: 'r_glacier', rarity: 'rare', icon: '🧊', name: '빙하기', desc: '얼음 범위 ×1.3 · 얼음 바닥이 남는 차례 +1', mods: { area: 1.3, turns: 1 } },
    { id: 'ut_flame', tank: null, ult: true, ultOf: 'r_flame', rarity: 'epic', icon: '🔥', name: '불의 군주', desc: '불길 반경 ×1.25 · 지속 ×1.3 · 소이탄 피해 ×1.2', mods: { area: 1.25, fireMs: 1.3, kindDmg: { incendiary: 1.2 } } },
    { id: 'ut_storm', tank: null, ult: true, ultOf: 'r_storm', rarity: 'epic', icon: '⚡', name: '폭풍의 눈', desc: '감전 범위 ×1.25 · 일렉트로 피해 ×1.3', mods: { area: 1.25, kindDmg: { electro: 1.3 } } },
    { id: 'ut_steel', tank: null, ult: true, ultOf: 'r_steel', rarity: 'rare', icon: '🗿', name: '강철 심장', desc: '광폭탄 피해 ×1.25 · 폭발 범위 ×1.15', mods: { rad: 1.15, kindDmg: { heavy: 1.25 } } },
    { id: 'ut_abyss', tank: null, ult: true, ultOf: 'r_abyss', rarity: 'epic', icon: '🌀', name: '심연의 부름', desc: '중력탄 피해 ×1.3 · 끌어당기는 범위 ×1.2', mods: { rad: 1.2, kindDmg: { gravity: 1.3 } } },
    { id: 'ut_serpent', tank: null, ult: true, ultOf: 'r_serpent', rarity: 'rare', icon: '🐍', name: '독사의 추적', desc: '유도탄 피해 ×1.25 · 불발 확률 절반', mods: { dud: .5, kindDmg: { homing: 1.25 } } },
    { id: 'ut_witch', tank: null, ult: true, ultOf: 'r_witch', rarity: 'rare', icon: '🧙', name: '마녀의 갈증', desc: '흡혈탄 피해 ×1.2 · 회복 비율 +20%p', mods: { drain: .2, kindDmg: { vampire: 1.2 } } },
    { id: 'ut_neon', tank: null, ult: true, ultOf: 'r_neon', rarity: 'epic', icon: '🤖', name: '네온 프리즘', desc: '레이저 피해 ×1.25 · 반사 +1 · 굵기 ×1.15', mods: { bounce: 1, beam: 1.15, kindDmg: { laser: 1.25 } } },
    { id: 'ut_kraken', tank: null, ult: true, ultOf: 'r_kraken', rarity: 'rare', icon: '🐙', name: '심해의 파도', desc: '물폭탄 피해 ×1.25 · 물 범위가 남는 차례 +1', mods: { turns: 1, kindDmg: { water: 1.25 } } },
    { id: 'ut_sakura', tank: null, ult: true, ultOf: 'r_sakura', rarity: 'rare', icon: '🌸', name: '벚꽃 칼날', desc: '저격탄 피해 ×1.25 · 피격 범위 ×1.15', mods: { hitr: 1.15, kindDmg: { sniper: 1.25 } } },
    { id: 'ut_grave', tank: null, ult: true, ultOf: 'r_grave', rarity: 'rare', icon: '🏮', name: '혼불', desc: '섀도우 피해 ×1.25 · 어둠 영역 반경 ×1.2', mods: { area: 1.2, kindDmg: { shadow: 1.25 } } },
    { id: 'ut_ruins', tank: null, ult: true, ultOf: 'r_ruins', rarity: 'rare', icon: '⚙️', name: '파편 폭풍', desc: '소탄 수 ×1.5 · 집속탄 피해 ×1.15', mods: { shells: 1.5, kindDmg: { cluster: 1.15 } } },
    { id: 'ut_sky', tank: null, ult: true, ultOf: 'r_sky', rarity: 'rare', icon: '🪶', name: '순풍', desc: '곡사포 피해 ×1.2 · 바람 영향 ×0.8', mods: { windx: .8, mortarGrow: 1.15, kindDmg: { mortar: 1.2 } } },
    { id: 'ut_reaper', tank: null, ult: true, ultOf: 'r_reaper', rarity: 'epic', icon: '🌙', name: '영혼 수확', desc: '섀도우 피해 ×1.3 · 어둠 영역이 남는 차례 +1', mods: { turns: 1, kindDmg: { shadow: 1.3 } } },
    { id: 'ut_blast', tank: null, ult: true, ultOf: 'r_blast', rarity: 'epic', icon: '💣', name: '대폭발', desc: '고폭탄 피해 ×1.25 · 폭발 범위 ×1.15', mods: { rad: 1.15, kindDmg: { explosive: 1.25 } } },
    { id: 'ut_burst', tank: null, ult: true, ultOf: 'r_burst', rarity: 'rare', icon: '🎇', name: '연쇄 파열', desc: '파열탄 피해 ×1.25 · 폭발 범위 ×1.1', mods: { rad: 1.1, kindDmg: { burster: 1.25 } } },
    { id: 'ut_star', tank: null, ult: true, ultOf: 'r_star', rarity: 'rare', icon: '⭐', name: '유성의 축복', desc: '별빛탄 피해 ×1.3 · 폭발 범위 ×1.1', mods: { rad: 1.1, kindDmg: { basic: 1.3 } } },
    { id: 'ut_barrage', tank: null, ult: true, ultOf: 'r_barrage', rarity: 'rare', icon: '✈️', name: '전면 폭격', desc: '융단 폭격 피해 ×1.25 · 폭발 범위 ×1.1', mods: { rad: 1.1, kindDmg: { carpet: 1.25 } } },
    // ----- 🧬 보스 특성 (relic: true · 어드벤처에서 그 보스를 쓰러뜨리면 융합할 수 있어요 · 한 개만 · 선택지에는 안 나와요) · relicFuse: 내 포탄에 보스의 탄 특성이 녹아들어요 (조화 융합) -----
    { id: 'r_grove',   tank: null, relic: true, rarity: 'legendary', icon: '🌳', name: '자연 속성',  desc: '보스의 자연 능력 · 포탄에 가시가 깃들어요 · 내 차례마다 체력 +4', mods: { relicFuse: 'cactus', regen: 4 } },
    { id: 'r_sand',    tank: null, relic: true, rarity: 'legendary', icon: '🦂', name: '모래 속성',    desc: '보스의 모래 능력 · 포탄이 곡사포처럼 멀리 갈수록 강해져요 · 주는 피해 ×1.1', mods: { relicFuse: 'mortar', dmg: 1.1 } },
    { id: 'r_glacier', tank: null, relic: true, rarity: 'legendary', icon: '🧊', name: '얼음 속성',    desc: '보스의 얼음 능력 · 포탄이 맞힌 자리를 얼려요 · 받는 피해 ×0.9', mods: { relicFuse: 'frost', taken: .9 } },
    { id: 'r_flame',   tank: null, relic: true, rarity: 'legendary', icon: '🔥', name: '불 속성',    desc: '보스의 불 능력 · 포탄이 불길을 남겨요 · 폭발 범위 ×1.1', mods: { relicFuse: 'incendiary', rad: 1.1 } },
    { id: 'r_storm',   tank: null, relic: true, rarity: 'legendary', icon: '⚡', name: '전기 속성',  desc: '보스의 전기 능력 · 포탄이 전기장을 깔아요 · 바람 영향 ×0.5', mods: { relicFuse: 'electro', windx: .5 } },
    { id: 'r_steel',   tank: null, relic: true, rarity: 'legendary', icon: '🗿', name: '강철 속성',    desc: '보스의 강철 능력 · 포탄이 묵직해져요 · 최대 체력 +20', mods: { relicFuse: 'heavy', hp: 20 } },
    { id: 'r_abyss',   tank: null, relic: true, rarity: 'legendary', icon: '🌀', name: '중력 속성',      desc: '보스의 중력 능력 · 포탄이 블랙홀을 만들어요 · 보스에게 주는 피해 ×1.15', mods: { relicFuse: 'gravity', bossDmg: 1.15 } },
    { id: 'r_serpent', tank: null, relic: true, rarity: 'legendary', icon: '🐍', name: '추적 속성',      desc: '보스의 추적 능력 · 포탄이 적을 쫓아가요 · 주는 피해 ×1.08 · 이동력 ×1.3', mods: { relicFuse: 'homing', dmg: 1.08, fuel: 1.3 } },
    { id: 'r_witch',   tank: null, relic: true, rarity: 'legendary', icon: '🧙', name: '흡혈 속성',      desc: '보스의 흡혈 능력 · 포탄이 생명을 흡수해요 · 받는 피해 ×0.92', mods: { relicFuse: 'vampire', taken: .92 } },
    { id: 'r_neon',    tank: null, relic: true, rarity: 'legendary', icon: '🤖', name: '레이저 속성',  desc: '보스의 레이저 능력 · 터진 자리에서 가까운 적에게 레이저가 꽂혀요 · 주는 피해 ×1.12', mods: { relicFuse: 'laser', dmg: 1.12 } },
    { id: 'r_kraken',  tank: null, relic: true, rarity: 'legendary', icon: '🐙', name: '물 속성',  desc: '보스의 물 능력 · 포탄이 물웅덩이를 남겨요 · 최대 체력 +12 · 내 차례마다 체력 +2', mods: { relicFuse: 'water', hp: 12, regen: 2 } },
    { id: 'r_sakura',  tank: null, relic: true, rarity: 'legendary', icon: '🌸', name: '칼날 속성',      desc: '보스의 칼날 능력 · 포탄이 저격탄처럼 곧고 날카로워요 · 주는 피해 ×1.06 · 이동력 ×1.2', mods: { relicFuse: 'sniper', dmg: 1.06, fuel: 1.2 } },
    { id: 'r_grave',   tank: null, relic: true, rarity: 'legendary', icon: '🏮', name: '어둠 속성',    desc: '보스의 어둠 능력 · 포탄에 어둠이 깃들어요 · 받는 피해 ×0.92 · 적을 쓰러뜨리면 체력 +10', mods: { relicFuse: 'shadow', taken: .92, killHeal: 10 } },
    { id: 'r_ruins',   tank: null, relic: true, rarity: 'legendary', icon: '⚙️', name: '파편 속성',      desc: '보스의 파편 능력 · 포탄이 작은 폭탄들로 흩어져요 · 폭발 범위 ×1.1 · 최대 체력 +10', mods: { relicFuse: 'cluster', rad: 1.1, hp: 10 } },
    { id: 'r_sky',     tank: null, relic: true, rarity: 'legendary', icon: '🪶', name: '바람 속성',    desc: '보스의 바람 능력 · 포탄이 곡사포처럼 멀리 날아가요 · 바람 영향 ×0.6 · 주는 피해 ×1.06', mods: { relicFuse: 'mortar', windx: .6, dmg: 1.06 } },
    { id: 'r_reaper',  tank: null, relic: true, rarity: 'legendary', icon: '🌙', name: '영혼 속성',      desc: '보스의 영혼 능력 · 포탄에 어둠이 깃들어요 · 적을 쓰러뜨리면 체력 +12', mods: { relicFuse: 'shadow', killHeal: 12 } },
    { id: 'r_blast',   tank: null, relic: true, rarity: 'legendary', icon: '💣', name: '폭발 속성',    desc: '보스의 폭발 능력 · 포탄이 크게 터져요 · 주는 피해 ×1.05', mods: { relicFuse: 'explosive', dmg: 1.05 } },
    { id: 'r_burst',   tank: null, relic: true, rarity: 'legendary', icon: '🎇', name: '파열 속성',    desc: '보스의 파열 능력 · 포탄이 넓게 터져 흩어져요 · 최대 체력 +10', mods: { relicFuse: 'burster', hp: 10 } },
    { id: 'r_star',    tank: null, relic: true, rarity: 'legendary', icon: '⭐', name: '별빛 속성',    desc: '보스의 별빛 능력 · 포탄이 정확하게 꽂혀요 · 받는 피해 ×0.95', mods: { relicFuse: 'basic', taken: .95 } },
    { id: 'r_barrage', tank: null, relic: true, rarity: 'legendary', icon: '✈️', name: '폭격 속성',    desc: '보스의 폭격 능력 · 융단처럼 쏟아부어요 · 이동력 ×1.1', mods: { relicFuse: 'carpet', fuel: 1.1 } },
    // ----- ⏳ 장기전 (wave: true · 웨이브·어드벤처에서만 · 보스처럼 오래 버티는 싸움에 강해요) · long: true 는 '⏳ 장기전' 표시 -----
    { id: 'l_nano',    tank: null, wave: true, long: true, rarity: 'rare',      icon: '🔧', name: '나노 수리',     desc: '내 차례가 시작될 때마다 체력 회복', lv: [{ regen: 4 }, { regen: 6 }, { regen: 9 }], mods: { regen: 4 } },
    { id: 'l_giant',   tank: null, wave: true, long: true, rarity: 'epic',      icon: '🗡️', name: '거인 사냥꾼',   desc: '보스에게 주는 피해 증가', lv: [{ bossDmg: 1.25 }, { bossDmg: 1.35 }, { bossDmg: 1.5 }], mods: { bossDmg: 1.25 } },
    { id: 'l_attr',    tank: null, wave: true, long: true, rarity: 'rare',      icon: '📈', name: '지구전 교리',   desc: '쏠 때마다 이번 스테이지 주는 피해가 쌓여요 (최대 10번)', lv: [{ attr: .03 }, { attr: .04 }, { attr: .05 }], mods: { attr: .03 } },
    { id: 'l_last',    tank: null, wave: true, long: true, rarity: 'epic',      icon: '❤️‍🔥', name: '최후의 저항',  desc: '체력이 30% 아래로 떨어지면 스테이지마다 한 번 크게 회복', lv: [{ lastStand: 35 }, { lastStand: 45 }, { lastStand: 60 }], mods: { lastStand: 35 } },
    { id: 'l_bulwark', tank: null, wave: true, long: true, rarity: 'rare',      icon: '🏰', name: '방벽 전개',     desc: '보스에게 받는 피해 감소 · 최대 체력 증가', lv: [{ bossTaken: .85, hp: 5 }, { bossTaken: .8, hp: 8 }, { bossTaken: .72, hp: 12 }], mods: { bossTaken: .85, hp: 5 } },
    { id: 'l_fortress', tank: null, wave: true, long: true, rarity: 'legendary', icon: '🛡️', name: '불멸의 요새',  desc: '내 차례마다 체력 +6 · 보스에게 받는 피해 ×0.75 · 보스에게 주는 피해 ×1.2', mods: { regen: 6, bossTaken: .75, bossDmg: 1.2 } },
    // ----- 🌊 웨이브 서바이벌 전용 (wave: true · 여러 탱크를 한꺼번에 상대하는 증강 · 웨이브 모드에서만 선택지에 나와요) -----
    { id: 'w_sweep',   tank: null, wave: true, rarity: 'common',    icon: '🌪️', name: '광역 소탕',     desc: '모든 폭발 범위 ×1.35 · 이동력 ×1.1 (한 방에 여러 대를 노려요)', mods: { rad: 1.35, fuel: 1.1 } },
    { id: 'w_prey',    tank: null, wave: true, rarity: 'common',    icon: '🐺', name: '무리 사냥꾼',   desc: '살아있는 적 1명당 주는 피해 +6%', mods: { crowdDmg: .06 } },
    { id: 'w_bounty',  tank: null, wave: true, rarity: 'rare',      icon: '💰', name: '현상금 사냥',   desc: '적을 쓰러뜨릴 때마다 체력 +12 회복', mods: { killHeal: 12 } },
    { id: 'w_phalanx', tank: null, wave: true, rarity: 'rare',      icon: '🛡️', name: '포위망 돌파',   desc: '살아있는 적 1명당 받는 피해 -4% (최대 -60%)', mods: { crowdTaken: .04 } },
    { id: 'w_frenzy',  tank: null, wave: true, rarity: 'epic',      icon: '🩸', name: '학살의 연쇄',   desc: '적을 쓰러뜨릴 때마다 체력 +18 회복 · 살아있는 적 1명당 주는 피해 +4%', mods: { killHeal: 18, crowdDmg: .04 } },
    { id: 'w_overlord', tank: null, wave: true, rarity: 'legendary', icon: '👑', name: '전장의 지배자', desc: '살아있는 적 1명당 주는 피해 +8% · 받는 피해 -5% · 처치 시 체력 +20 회복', mods: { crowdDmg: .08, crowdTaken: .05, killHeal: 20 } },
    // ----- 🌋 자연재해 모드 전용 (disaster: true · 재해 피해를 줄이는 증강 · 자연재해 모드에서만 선택지에 나와요 · 최대 체력·회복 효과는 일부러 넣지 않았어요) -----
    { id: 'd_shelter',    tank: null, disaster: true, rarity: 'common',    icon: '🛖', name: '재해 대피소',  desc: '모든 자연재해 피해 ×0.8',                          mods: { natTaken: .8 }, b3: { fuel: 1.15 } },
    { id: 'd_parachute',  tank: null, disaster: true, rarity: 'common',    icon: '🪂', name: '낙하산',       desc: '토네이도에서 떨어질 때 받는 피해 ×0.65',           mods: { natKind: { tornado: .65 } }, b3: { natKind: { quake: .8 } } },
    { id: 'd_seismic',    tank: null, disaster: true, rarity: 'common',    icon: '🏛️', name: '내진 설계',    desc: '지진 피해 ×0.6 · 해일 피해 ×0.85',                 mods: { natKind: { quake: .6, tsunami: .85 } }, b3: { natTaken: .9 } },
    { id: 'd_heatshield', tank: null, disaster: true, rarity: 'common',    icon: '🧯', name: '내열 코팅',    desc: '화산(흐르는 용암 · 용암탄) 피해 ×0.6',            mods: { natKind: { volcano: .6 } }, b3: { natKind: { meteor: .8 } } },
    { id: 'd_waterproof', tank: null, disaster: true, rarity: 'common',    icon: '☂️', name: '방수 장갑',    desc: '해일 피해 ×0.6 · 해일 웅덩이 속 불발 확률 ×0.5',   mods: { natKind: { tsunami: .6 }, poolDud: .5 }, b3: { fuel: 1.1 } },
    { id: 'd_radar',      tank: null, disaster: true, rarity: 'rare',      icon: '🛰️', name: '운석 경보',    desc: '운석 피해 ×0.6 · 모든 자연재해 피해 ×0.9',         mods: { natKind: { meteor: .6 }, natTaken: .9 }, b3: { natKind: { volcano: .85 } } },
    { id: 'd_barrier',    tank: null, disaster: true, rarity: 'rare',      icon: '🚧', name: '재난 방벽',    desc: '모든 자연재해 피해 ×0.7',                          mods: { natTaken: .7 }, b3: { fuel: 1.1 } },
    { id: 'd_amphibious', tank: null, disaster: true, rarity: 'rare',      icon: '🌊', name: '수륙양용',     desc: '해일 웅덩이 속 불발 확률 ×0.4 · 해일 피해 ×0.8',    mods: { poolDud: .4, natKind: { tsunami: .8 } }, b3: { fuel: 1.15 } },
    { id: 'd_stabilizer', tank: null, disaster: true, rarity: 'epic',      icon: '⚓', name: '지각 안정화',  desc: '지진 피해 ×0.6 · 화산 피해 ×0.75 · 모든 자연재해 피해 ×0.85', mods: { natTaken: .85, natKind: { quake: .6, volcano: .75 } }, b3: { fuel: 1.15 } },
    { id: 'd_immune',     tank: null, disaster: true, rarity: 'legendary', icon: '🔰', name: '재난 면역',    desc: '모든 자연재해 피해 ×0.6 · 토네이도 낙하 피해 ×0.65', mods: { natTaken: .6, natKind: { tornado: .65 } }, b3: { natKind: { meteor: .7, volcano: .7 } } },
    // ----- 저주 (카오스 서든데스 모드에서만 강제로 붙어요 · 일반 선택지에는 안 나와요) -----
    //   새 mods: hiAngle 발사 각도 70°~110° 고정 / size 탱크 크기·피격 판정 ×N / windx 내 포탄이 받는 바람 ×N
    //            shaky 쏠 때 파워가 무작위로 흔들림 / vmul 포탄 속도 ×N / rev 이동 방향 반대
    { id: 'c_highangle', tank: null, rarity: 'curse', curse: true, icon: '📐', name: '강제 고각',     desc: '발사 각도가 70°~110°로 고정돼요',          mods: { hiAngle: true } },
    { id: 'c_giant',     tank: null, rarity: 'curse', curse: true, icon: '🦣', name: '거대화',        desc: '탱크 크기 · 피격 판정 ×1.5',               mods: { size: 1.5 } },
    { id: 'c_glass',     tank: null, rarity: 'curse', curse: true, icon: '🥚', name: '유리 몸',       desc: '받는 피해 ×1.3',                           mods: { taken: 1.3 } },
    { id: 'c_damp',      tank: null, rarity: 'curse', curse: true, icon: '💦', name: '눅눅한 화약',   desc: '주는 피해 ×0.75',                          mods: { dmg: .75 } },
    { id: 'c_leak',      tank: null, rarity: 'curse', curse: true, icon: '🛢️', name: '기름 유출',     desc: '이동력 ×0.3',                              mods: { fuel: .3 } },
    { id: 'c_windy',     tank: null, rarity: 'curse', curse: true, icon: '🎐', name: '바람 타는 포탄', desc: '내 포탄이 받는 바람 ×2',                   mods: { windx: 2 } },
    { id: 'c_shaky',     tank: null, rarity: 'curse', curse: true, icon: '🫨', name: '떨리는 손',     desc: '쏠 때마다 파워가 ±12% 무작위로 흔들려요',  mods: { shaky: true } },
    { id: 'c_lead',      tank: null, rarity: 'curse', curse: true, icon: '🧱', name: '납 포탄',       desc: '포탄 속도 ×0.85 (사거리 약 70%)',          mods: { vmul: .85 } },
    { id: 'c_reverse',   tank: null, rarity: 'curse', curse: true, icon: '🔄', name: '거꾸로 조작',   desc: '이동 방향이 반대로 바뀌어요',              mods: { rev: true } },
    { id: 'c_frail',     tank: null, rarity: 'curse', curse: true, icon: '🩹', name: '허약 체질',     desc: '최대 체력 -20',                            mods: { hp: -20 } },
  ];
  // 🎛️ 커스텀 전용 '포탄 장전' 증강이 풀어 주는 포탄들 (nm 이름 · ic 아이콘 · c/c2 버튼 색 · d 설명) — 증강 POOL 의 mods.load 와 서버 fire() 가 같은 이름을 써요
  const LOADS = {
    basic:      { ic: '💣', nm: '기본탄',    c: '#c9d3f2', c2: '#f1f5ff', d: '균형 잡힌 포탄' },
    incendiary: { ic: '🔥', nm: '소이탄',    c: '#ff8a3d', c2: '#ffd9a8', d: '착탄 지점이 3초간 불타요' },
    cluster:    { ic: '🎆', nm: '집속탄',    c: '#ff9fd0', c2: '#ffe0f0', d: '작은 포탄 8발이 흩어져 날아가요' },
    homing:     { ic: '🎯', nm: '유도탄',    c: '#ff7ab0', c2: '#ffd0e4', d: '가까운 적을 추적 · 25% 불발' },
    pierce:     { ic: '⚙️', nm: '관통탄',    c: '#9fd0ff', c2: '#e0f0ff', d: '땅을 파고 들어가 일직선으로 공격' },
    bumper:     { ic: '🏀', nm: '범퍼탄',    c: '#6dff9a', c2: '#d4ffe2', d: '탱탱볼처럼 튀며 쪼개져요' },
    frost:      { ic: '❄️', nm: '냉각탄',    c: '#9fe8ff', c2: '#e4f8ff', d: '착탄 주변 바닥이 얼어요' },
    heavy:      { ic: '☄️', nm: '광폭탄',    c: '#ffb14d', c2: '#ffe3b8', d: '피해 약 2배(38) · 폭발 면적 6배 · 느리고 사거리 70%' },
    carpet:     { ic: '📡', nm: '융단 폭격', c: '#ff6a6a', c2: '#ffc9c9', d: '신호탄 뒤 미사일 3발이 떨어져요' },
    sniper:     { ic: '🔭', nm: '저격탄',    c: '#c58cff', c2: '#ead8ff', d: '곧고 빠른 탄 · 직격 50' },
    gravity:    { ic: '🌀', nm: '중력탄',    c: '#8a7dff', c2: '#d8d3ff', d: '블랙홀이 적을 끌어당겨 폭파' },
  };
  const byId = Object.fromEntries(POOL.map(a => [a.id, a]));
  const SUBS = {}; POOL.forEach(a => { if (a.sub) (SUBS[a.sub] = SUBS[a.sub] || []).push(a.id); });   // 🔮 카드 안에서 고르는 하위 증강 (el_pick → el_fire …)
  const SPECIFIC_SLOTS = 1;   // 선택지 3개 중 탱크 전용을 최소 몇 개 넣을지 (전용 증강이 있는 탱크만)
  const PICK_MS = 20000;      // 선택 제한 시간 (넘기면 랜덤으로 골라져요)

  // ----- 강화 단계 -----
  const LV_MAX = 3;                     // 같은 증강을 최대 몇 번까지 고를 수 있는지
  const LV_F = [0, .8, 1.4, 2.0, 2.6, 3.2];   // 4·5단계는 🗺️ 어드벤처에서만 (초월 단계)
  const LV_EXT = 5;
  const DUAL_MAX = 6;                   // ✌️ 유도탄 여러 발: 최대 6발 (듀얼·사냥꾼이 늘려 주는 발수는 서로 더해져요)                     // 어드벤처 최대 단계       // 단계별 효과 배율 (1단계 = 기본의 80% · 2단계 = 140% · 3단계 = 200%)
  const DUAL_MUL = { 2: .7, 3: .55, 4: .45, 5: .38, 6: .33 };   // 6발 = 최대   // 유도탄 듀얼: 발수별 한 발의 피해 배율
  const LOAD_SLOT = .4;                 // 🎛️ 커스텀 모드: 선택지 한 칸이 '포탄 장전' 증강(에픽 · 전설)으로 채워질 확률
  const NAT_SLOT = .65;                 // 자연재해 모드: 선택지 한 칸이 재해 전용 증강으로 채워질 확률
  const ULT_OWN_SLOT = .45;             // 내 궁극기 능력 전용 증강이 한 칸 나올 확률
  const ULT_SLOT = .5;                  // 궁극기를 가진 사람: 선택지 한 칸이 궁극기 전용 증강으로 채워질 확률
  const WAVE_SLOT = .65;                // 웨이브 서바이벌: 선택지 한 칸이 웨이브 전용 증강으로 채워질 확률
  const UPGRADE_CHANCE = .4;            // 이미 가진 증강(3단계 미만)이 있을 때, 선택지 한 칸이 그 증강의 강화로 채워질 확률
  const r2 = x => Math.round(x * 100) / 100;
  const MUL_KEYS = ['windx', 'exec', 'first', 'dmg', 'taken', 'fuel', 'shells', 'beam', 'area', 'rad', 'fireMs', 'spread', 'grav', 'hitr', 'scope', 'icptR', 'arc', 'push', 'mound', 'natTaken'];   // ×N 으로 곱해지는 효과
  const DISC_KEYS = ['bounce', 'missiles', 'turns', 'tickets', 'frags'];                                                                                       // 딱 떨어지는 +N 효과
  const PCT_KEYS = ['crit', 'rage', 'far', 'close', 'leech', 'thornsR', 'dodge'];   // 확률·%p 로 더해지는 효과
  const MUL_MIN = { arc: .4, natTaken: .3, windx: .2 };          // 이보다 더 줄어들지 않는 효과 (부채꼴이 너무 좁아지는 것 방지)
  function discAt(v, L) {               // +N 효과: 1단계는 기본 그대로(큰 값만 살짝 약하게), 단계마다 최소 1씩 늘어요
    let out = 0;
    for (let l = 1; l <= L; l++) out = Math.max(l === 1 ? 1 : out + 1, Math.round(v * LV_F[l]));
    return out;
  }
  function scaleMods(x, L) {            // 기본 mods 를 L단계 효과로 바꿔요
    const f = LV_F[L], o = {};
    Object.entries(x).forEach(([k, v]) => {
      if (k === 'kindDmg') { o.kindDmg = {}; Object.entries(v).forEach(([kk, vv]) => { o.kindDmg[kk] = r2(Math.max(.25, 1 + (vv - 1) * f)); }); }
      else if (k === 'natKind') { o.natKind = {}; Object.entries(v).forEach(([kk, vv]) => { o.natKind[kk] = r2(Math.max(.2, 1 + (vv - 1) * f)); }); }   // 🌋 재해 종류별 피해 (최대 -80%)
      else if (MUL_KEYS.includes(k)) o[k] = r2(Math.max(MUL_MIN[k] || .25, 1 + (v - 1) * f));
      else if (k === 'dud' || k === 'fall' || k === 'poolDud') o[k] = v === 0 && k !== 'fall' ? 0 : r2(Math.max(0, 1 + (v - 1) * f));   // '불발 없음(0)'은 1단계부터 그대로 0        // 0 까지 내려갈 수 있어요 (불발 없음 · 거리 감쇠 없음)
      else if (k === 'hp') o[k] = Math.round(v * f);
      else if (k === 'heal') o[k] = v >= 999 ? v : Math.round(v * f);                         // 999 = 완전 회복은 그대로
      else if (k === 'drain' || k === 'icptP' || k === 'crowdDmg' || k === 'crowdTaken' || PCT_KEYS.includes(k)) o[k] = r2(v * f);
      else if (k === 'guard') o[k] = Math.round(v * f);
      else if (k === 'killHeal') o[k] = Math.round(v * f);
      else if (k === 'dual') o[k] = v ? 1 + Math.min(L, DUAL_MAX - 1) : 0;                                   // 듀얼: 1단계 2발 · 3단계 4발 · 5단계(어드벤처) 6발
      else if (DISC_KEYS.includes(k)) o[k] = discAt(v, L);
      else o[k] = v;                                                                          // 켜짐/꺼짐 · 고정값은 그대로
    });
    return o;
  }
  function extrap(x2, x3, k) {          // 2→3단계에서 늘어난 만큼 k번 더
    const o = {};
    Object.entries(x3).forEach(([key, v]) => {
      const w = x2[key];
      if (v && typeof v === 'object') o[key] = extrap(w || {}, v, k);
      else if (typeof v === 'number' && typeof w === 'number') { const n = v + (v - w) * k; o[key] = Number.isInteger(v) && Number.isInteger(w) ? Math.round(n) : r2(v < 1 && w > v ? Math.max(.25, n) : Math.max(0, n)); }
      else o[key] = v;
    });
    return o;
  }
  function baseModsAt(a, L) {           // 증강 하나(객체 또는 id)의 L단계 기본 효과 (3단계 보너스는 빼고)
    if (typeof a === 'string') a = byId[a]; if (!a) return {};
    if (a.curse) return a.mods || {};
    L = Math.max(1, Math.min(LV_EXT, L | 0 || 1));
    if (a.relic) return a.mods;   // 👑 보스 유물은 적힌 그대로
    if (a.lv && a.lv[L - 1]) return a.lv[L - 1];
    if (a.lv && L > a.lv.length && a.lv.length >= 2) return extrap(a.lv[a.lv.length - 2], a.lv[a.lv.length - 1], L - a.lv.length);   // 단계표가 3칸뿐이면 4·5단계는 늘어나던 만큼 더
    return scaleMods(a.mods || {}, L);
  }

  // ----- ✨ 3단계 보너스: 3단계(MAX)가 되면 기본 효과에 '다른 종류의 추가 효과'가 한 줄 더 붙어요 -----
  //   · 증강에 b3: { …mods } 를 직접 적으면 그게 보너스예요 (b3: null 이면 보너스 없음)
  //   · 안 적으면 아래 규칙으로 자동 정해져요: 그 증강이 이미 올려주는 능력치는 피하고, 다른 능력치를 조금 올려줘요
  //       - 방어 증강(체력·받는 피해) → 체력 즉시 +25 회복   - 공격 증강 → 폭발 범위 ×1.1 (이미 있으면 주는 피해 ×1.05)
  //       - 이동 증강 → 받는 피해 ×0.95                        - 탱크 전용 증강 → 그 탱크에 맞는 부가 효과 (아래 B3 표, 앞에서부터 안 겹치는 첫 번째)
  const ALLK = { efire: 1.1, efrag: 1.1, ewater: 1.1, eearth: 1.1, ewind: 1.1 };
  const B3 = {   // 탱크별 보너스 후보 (앞에서부터 · 이미 그 증강이 올려주는 효과와 안 겹치는 것을 써요)
    basic: [{ rad: 1.1 }, { kindDmg: { basic: 1.1 } }],
    heavy: [{ rad: 1.1 }, { kindDmg: { heavy: 1.1 } }],
    cluster: [{ rad: 1.1 }, { kindDmg: { cluster: 1.1 } }],
    homing: [{ dud: .5 }, { kindDmg: { homing: 1.1 } }, { rad: 1.1 }],
    pierce: [{ rad: 1.1 }, { kindDmg: { pierce: 1.1 } }],
    laser: [{ beam: 1.15 }, { kindDmg: { laser: 1.1 } }],
    incendiary: [{ fireMs: 1.2 }, { area: 1.15 }, { kindDmg: { incendiary: 1.1 } }],
    carpet: [{ spread: 1.15 }, { rad: 1.1 }, { kindDmg: { carpet: 1.1 } }],
    bumper: [{ kindDmg: { bumper: 1.1 } }, { rad: 1.1 }],
    sniper: [{ hitr: 1.2 }, { scope: 1.5 }, { grav: .85 }, { kindDmg: { sniper: 1.1 } }],
    rail: [{ beam: 1.15 }, { kindDmg: { rail: 1.05 } }],
    gravity: [{ rad: 1.1 }, { kindDmg: { gravity: 1.1 } }],
    electro: [{ area: 1.15 }, { kindDmg: { electro: 1.1 } }],
    grinder: [{ fireMs: 1.2 }, { kindDmg: { grinder: 1.1 } }],
    frost: [{ turns: 1 }, { area: 1.15 }, { kindDmg: { frost: 1.1 } }],
    vampire: [{ kindDmg: { vampire: 1.1 } }, { rad: 1.1 }, { drain: .1 }],
    water: [{ turns: 1 }, { area: 1.07 }, { kindDmg: { water: 1.1 } }],
    shadow: [{ turns: 1 }, { area: 1.15 }, { kindDmg: { shadow: 1.1 } }],
    explosive: [{ rad: 1.1 }, { kindDmg: { explosive: 1.1 } }],
    intercept: [{ icptP: .1 }, { icptR: 1.15 }],
    plasma: [{ fall: .8 }, { arc: 1.1 }, { kindDmg: { plasma: 1.1 } }],
    echo: [{ fall: .8 }, { arc: 1.1 }, { kindDmg: { echo: 1.1 } }],
    mortar: [{ rad: 1.1 }, { kindDmg: { mortar: 1.1 } }],
    splitter: [{ rad: 1.1 }, { kindDmg: { splitter: 1.1 } }],
    phoenix: [{ fireMs: 1.2 }, { area: 1.15 }, { kindDmg: { incendiary: 1.05 } }],
    cactus: [{ turns: 1 }, { rad: 1.1 }, { kindDmg: { cactus: 1.1 } }],
    swap: [{ rad: 1.1 }, { kindDmg: { swap: 1.1 } }],
    burster: [{ rad: 1.1 }, { kindDmg: { burster: 1.1 } }],
    element: [{ kindDmg: ALLK }, { push: 1.15 }, { mound: 1.15 }],
    escalation: [{ rad: 1.1 }, { dmg: 1.05 }, { fuel: 1.1 }],
  };
  const B3_ANY = [{ dmg: 1.05 }, { rad: 1.1 }, { fuel: 1.1 }, { taken: .95 }, { heal: 15 }];   // 어떤 증강이든 마지막에 쓰는 대체 후보 (효과가 많은 증강은 여기까지 내려와요)
  const clash = (x, c) => Object.keys(c).some(k => k === 'kindDmg' ? Object.keys(c.kindDmg).some(kk => x.kindDmg && x.kindDmg[kk] !== undefined) : x[k] !== undefined);   // 후보가 기본 효과와 겹치는지
  function commonCands(x) {             // 공통(전용 아닌) 증강: 성격에 따라 후보를 골라요
    if (x.hp > 0 || x.taken < 1) return [{ heal: 15 }, { hp: 10 }, { fuel: 1.1 }];      // 방어형
    if (x.dmg > 1 || x.rad > 1 || x.kindDmg) return [{ rad: 1.1 }, { dmg: 1.05 }, { fuel: 1.1 }];   // 공격형
    return [{ taken: .95 }, { dmg: 1.05 }, { rad: 1.1 }];                              // 이동·그 밖
  }
  const bonusMemo = {};
  function bonusOf(a) {                 // 3단계 보너스 mods (없으면 null)
    if (typeof a === 'string') a = byId[a]; if (!a || a.curse) return null;
    if (bonusMemo[a.id] !== undefined) return bonusMemo[a.id];
    let b = null;
    if (a.b3 !== undefined) b = a.b3;
    else {
      const x = baseModsAt(a, LV_MAX), cands = (a.tank && B3[a.tank] ? B3[a.tank] : commonCands(x)).concat(B3_ANY);   // 전용 후보가 전부 겹치면 공통 후보로
      b = cands.find(c => !clash(x, c)) || null;
    }
    return (bonusMemo[a.id] = b);
  }
  function mergeMods(x, b) {            // 기본 효과 x 에 보너스 b 를 합쳐요 (원본은 안 건드려요)
    const o = Object.assign({}, x); if (x.kindDmg) o.kindDmg = Object.assign({}, x.kindDmg); if (x.natKind) o.natKind = Object.assign({}, x.natKind);
    Object.entries(b).forEach(([k, v]) => {
      if (k === 'kindDmg') { o.kindDmg = o.kindDmg || {}; Object.entries(v).forEach(([kk, vv]) => { o.kindDmg[kk] = r2((o.kindDmg[kk] || 1) * vv); }); }
      else if (k === 'natKind') { o.natKind = o.natKind || {}; Object.entries(v).forEach(([kk, vv]) => { o.natKind[kk] = r2((o.natKind[kk] || 1) * vv); }); }
      else if (MUL_KEYS.includes(k) || k === 'dud' || k === 'fall' || k === 'poolDud') o[k] = r2((o[k] === undefined ? 1 : o[k]) * v);
      else if (k === 'heal') o[k] = (o[k] || 0) >= 999 || v >= 999 ? 999 : (o[k] || 0) + v;
      else if (typeof v === 'number') o[k] = (o[k] || 0) + v;      // hp · turns · drain · icptP …
      else o[k] = o[k] || v;
    });
    return o;
  }
  function modsAt(a, L) {               // 증강 하나(객체 또는 id)의 L단계 효과 (3단계면 보너스까지 합친 것)
    if (typeof a === 'string') a = byId[a]; if (!a) return {};
    if (a.curse) return a.mods || {};
    L = Math.max(1, Math.min(LV_EXT, L | 0 || 1));
    const x = baseModsAt(a, L);
    if (L < LV_MAX) return x;
    const b = bonusOf(a); return b ? mergeMods(x, b) : x;
  }
  const maxMemo = {};
  function maxLv(a, cap = LV_MAX) {      // 몇 단계까지 강화되는지 (저주 · 단계마다 효과가 같은 증강은 1) · cap: 보통 3 · 어드벤처 5
    if (typeof a === 'string') a = byId[a]; if (!a) return 1;
    if (a.curse) return 1;
    if (maxMemo[a.id] === undefined) maxMemo[a.id] = JSON.stringify(modsAt(a, 1)) === JSON.stringify(modsAt(a, 2)) ? 1 : LV_MAX;
    return maxMemo[a.id] === 1 ? 1 : cap;
  }
  const levelOf = (have, id) => Math.min(maxLv(id, LV_EXT), (have || []).reduce((c, x) => c + (x === id ? 1 : 0), 0));   // 지금 몇 단계인지 (0 = 없음)

  // ----- 단계별 설명 문구 (효과를 ' · ' 로 이어요 — 카드가 이걸 줄 단위로 나눠요) -----
  const KIND_KO = { swap: '스왑탄', basic: '기본탄', incendiary: '소이탄', cluster: '집속탄', homing: '유도탄', heavy: '광폭탄', pierce: '관통탄', laser: '레이저', carpet: '융단 폭격', bumper: '범퍼탄', sniper: '저격탄', rail: '레일건', gravity: '중력탄', electro: '일렉트로', grinder: '그라인더', frost: '냉각탄', vampire: '흡혈탄', water: '물폭탄', shadow: '섀도우', explosive: '고폭탄', intercept: '요격탄', plasma: '플라즈마', echo: '에코', mortar: '박격포', splitter: '분열탄', burster: '파열탄', efire: '화염구', efrag: '불꽃 파편', ewater: '해일탄', eearth: '대지탄', ewind: '돌풍탄', cactus: '캑터스' };
  const NAT_KO = { tornado: '토네이도 낙하', quake: '지진', volcano: '화산(용암)', meteor: '운석', tsunami: '해일' };   // 🌋 재해 이름
  const ELEM_KEYS = ['efire', 'efrag', 'ewater', 'eearth', 'ewind'];
  const AREA_KO = { incendiary: '화염 범위', frost: '얼음 범위', water: '물 범위', shadow: '어둠 영역 반경', electro: '감전 범위' };
  const TURN_KO = { frost: '얼음 바닥이 남는 차례', water: '물 범위가 남는 차례', shadow: '어둠 영역이 남는 차례', cactus: '선인장이 박혀 있는 차례' };
  const TIME_KO = { incendiary: '불길 지속 시간', electro: '전기장 지속 시간', grinder: '톱니바퀴가 굴러가는 시간' };
  const ARC_DEG = { plasma: 15, echo: 30 };
  const n2 = v => String(r2(v));
  function parts(a, x) {                // 능력치 묶음 x 를 설명 문구 조각들로
    const t = a.tank, out = [];
    if (x.load) { const L = LOADS[x.load]; out.push(L ? `${L.nm} 장전 · ${L.d}` : '새 포탄 장전'); out.push('탄 버튼(E)으로 쏠 포탄을 골라요'); }
    if (x.cxEdit === 'realloc') out.push('고르면 TANK LAB 화면이 열려요', '피해 · 체력 · 이동력 · 충전 속도 포인트(35)를 처음부터 다시 나눠요', '체력이 바뀌면 현재 체력도 그만큼 따라가요');
    if (x.cxEdit === 'spec') out.push('고르면 TANK LAB 화면이 열려요', '피해 · 체력 · 이동력 · 충전 속도 중 하나를 골라 +' + CX.SPEC + '단계 (포인트와 별개 · 최대 ' + CX.MAX + ')');
    if (x.homeLock) out.push('막히면 지형을 따라 반드시 명중');
    if (x.ultGain) out.push(`필살기 게이지 충전량 ×${n2(x.ultGain)}`);
    if (x.ultMul) out.push(`궁극기 포탄 피해 ×${n2(x.ultMul)}`);
    if (x.ultN) out.push(`궁극기 포탄 +${x.ultN}발`);
    if (x.ultKeep) out.push(`궁극기를 쓴 뒤 게이지 ${Math.round(x.ultKeep * 100)}% 유지`);
    if (x.ultHeal) out.push(`궁극기를 쓰면 체력 +${x.ultHeal}`);
    if (x.ultBoost) out.push(`고르는 즉시 필살기 게이지 +${x.ultBoost}`);
    if (x.relicFuse) out.push('포탄에 다른 탄의 특성이 깃들어요');
    if (x.regen) out.push(`내 차례마다 체력 +${x.regen}`);
    if (x.bossDmg) out.push(`보스에게 주는 피해 ×${n2(x.bossDmg)}`);
    if (x.bossTaken) out.push(`보스에게 받는 피해 ×${n2(x.bossTaken)}`);
    if (x.attr) out.push(`쏠 때마다 피해 +${Math.round(x.attr * 100)}% (최대 +${Math.round(x.attr * 1000)}%)`);
    if (x.lastStand) out.push(`위기 때 한 번 체력 +${x.lastStand}`);
    if (x.hp) out.push(`최대 체력 ${x.hp > 0 ? '+' : ''}${x.hp}`);
    if (x.crit) out.push(`치명타 확률 +${Math.round(x.crit * 100)}%` + (x.critX ? '' : ' (피해 ×1.7)'));
    if (x.critX) out.push(`치명타 피해 ×${n2(x.critX)}`);
    if (x.exec) out.push(`체력 30% 이하인 적에게 피해 ×${n2(x.exec)}`);
    if (x.first) out.push(`체력이 가득 찬 적에게 피해 ×${n2(x.first)}`);
    if (x.rage) out.push(`잃은 체력 10%마다 주는 피해 +${Math.round(x.rage * 100)}%`);
    if (x.far) out.push(`멀리 있는 적일수록 피해 증가 (최대 +${Math.round(x.far * 100)}%)`);
    if (x.close) out.push(`가까이 있는 적일수록 피해 증가 (최대 +${Math.round(x.close * 100)}%)`);
    if (x.leech) out.push(`준 피해의 ${Math.round(x.leech * 100)}%만큼 체력 회복`);
    if (x.thornsR) out.push(`받은 피해의 ${Math.round(x.thornsR * 100)}%를 쏜 적에게 반사`);
    if (x.dodge) out.push(`${Math.round(x.dodge * 100)}% 확률로 피해 회피`);
    if (x.guard) out.push(`내 차례마다 피해 ${x.guard} 막는 보호막`);
    if (x.windx && x.windx < 1) out.push(`바람 영향 ×${n2(x.windx)}`);
    if (x.heal) out.push(x.heal >= 999 ? '체력 즉시 완전 회복' : `체력 즉시 +${x.heal} 회복`);
    if (x.dmg) out.push(`주는 피해 ×${n2(x.dmg)}`);
    if (x.taken) out.push(`받는 피해 ×${n2(x.taken)}`);
    if (x.fuel) out.push(`이동력 ×${n2(x.fuel)}`);
    if (x.kindDmg) {   // 같은 값끼리 묶어요
      const ent = Object.entries(x.kindDmg);
      if (ent.length >= 4 && ent.every(([k, v]) => ELEM_KEYS.includes(k) && v === ent[0][1])) out.push(`모든 원소탄 피해 ×${n2(ent[0][1])}`);
      else { const g = {}; ent.forEach(([k, v]) => { (g[v] = g[v] || []).push(KIND_KO[k] || k); }); Object.entries(g).forEach(([v, ns]) => out.push(`${ns.join('·')} 피해 ×${n2(v)}`)); }
    }
    if (x.rad) out.push(`${t === null ? '모든 폭발' : t === 'gravity' ? '끌어당기는' : '폭발'} 범위 ×${n2(x.rad)}`);
    if (x.swapDmg) out.push(`자리를 바꿀 때 상대에게 추가 피해 +${x.swapDmg}`);
    if (x.swapHeal) out.push(`자리를 바꿀 때 내 체력 +${x.swapHeal} 회복`);
    if (x.swapStun) out.push('자리가 바뀐 상대는 다음 차례 이동 불가');
    if (x.mortarGrow) out.push(`최대 피해 거리 3000 → ${Math.round(3000 / x.mortarGrow)}px`);
    if (x.mortarOver) out.push(`최대 거리를 넘어 계속 가속 · 피해 최대 +${Math.round(x.mortarOver * 100)}%`);
    if (x.shells) out.push(`${t === 'splitter' || t === 'burster' ? '작은 탄' : t === 'cluster' ? '소탄' : '탄'} 수 ×${n2(x.shells)}`);
    if (x.bounce) out.push(`반사 +${x.bounce}`);
    if (x.beam) out.push(`굵기·판정 범위 ×${n2(x.beam)}`);
    if (x.area) out.push(`${AREA_KO[t] || '효과 범위'} ×${n2(x.area)}`);
    if (x.turns) out.push(`${TURN_KO[t] || '효과가 남는 차례'} +${x.turns}`);
    if (x.fireMs) out.push(`${TIME_KO[t] || '지속 시간'} ×${n2(x.fireMs)}`);
    if (x.dual) { const n = x.dual === true ? 2 : x.dual; out.push(`유도탄 ${n}발 발사 · 각 피해 ${Math.round(DUAL_MUL[n] * 100)}%`); }
    if (x.dud !== undefined) out.push(x.dud === 0 ? '불발 없음' : `불발 확률 ×${n2(x.dud)}`);
    if (x.missiles) out.push(`미사일 +${x.missiles}발`);
    if (x.spread) out.push(`미사일 간격 ×${n2(x.spread)}`);
    if (x.drills) out.push('작은 드릴 2발 추가 (각 피해 50%)');
    if (x.split >= 4) out.push('튈 때 4개로 분열');
    if (x.jumbo) out.push('점보: 큰 탄 하나가 3번 튕겨요 (분열 없음)');
    if (x.grav) out.push(`저격탄 중력 ×${n2(x.grav)}`);
    if (x.hitr) out.push(`저격탄 피격 범위 ×${n2(x.hitr)}`);
    if (x.scope) out.push(`조준 점선 길이 ×${n2(x.scope)}`);
    if (x.drain) out.push(`흡혈 회복 비율 +${Math.round(x.drain * 100)}%p`);
    if (x.charge0) out.push(`쏜 뒤 충전 ${x.charge0}단계에서 시작`);
    if (x.icptR) out.push(`요격 범위 ×${n2(x.icptR)}`);
    if (x.icptP) out.push(`요격 확률 +${Math.round(x.icptP * 100)}%p`);
    if (x.tickets) out.push(`터렛이 포탄 ${1 + x.tickets}발까지 요격`);
    if (x.arc) out.push(ARC_DEG[t] ? `부채꼴 각도 ×${n2(x.arc)} (${ARC_DEG[t]}° → ${Math.round(ARC_DEG[t] * x.arc * 10) / 10}°)` : `부채꼴 각도 ×${n2(x.arc)}`);
    if (x.fall !== undefined) out.push(x.fall === 0 ? '거리 감쇠 없음' : `거리 감쇠 ×${n2(x.fall)}`);
    if (x.thru) out.push('지형(벽)을 관통해요');
    if (x.push) out.push(`밀어내기 거리 ×${n2(x.push)}`);
    if (x.mound) out.push(`흙더미 크기 ×${n2(x.mound)}`);
    if (x.frags) out.push(`불꽃 파편 +${x.frags}개`);
    if (x.crowdDmg) out.push(`살아있는 적 1명당 주는 피해 +${Math.round(x.crowdDmg * 100)}%`);
    if (x.crowdTaken) out.push(`살아있는 적 1명당 받는 피해 -${Math.round(x.crowdTaken * 100)}%`);
    if (x.killHeal) out.push(`적을 쓰러뜨릴 때마다 체력 +${x.killHeal} 회복`);
    if (x.natTaken) out.push(`모든 자연재해 피해 ×${n2(x.natTaken)}`);
    if (x.natKind) { const g = {}; Object.entries(x.natKind).forEach(([k, v]) => { (g[v] = g[v] || []).push(NAT_KO[k] || k); }); Object.entries(g).forEach(([v, ns]) => out.push(`${ns.join('·')} 피해 ×${n2(v)}`)); }
    if (x.poolDud !== undefined) out.push(x.poolDud === 0 ? '해일 웅덩이 속 불발 없음' : `해일 웅덩이 속 불발 확률 ×${n2(x.poolDud)}`);
    return out;
  }

  // ⚠ 시스템:오류 모드: 증강 수치가 GL_AMP 배로 폭주해요 (곱셈 능력치는 1에서 벗어난 만큼 ×GL_AMP · 덧셈 능력치는 값 ×GL_AMP)
  const GL_AMP = 6;
  const AMP_MUL = new Set(['exec', 'first', 'dmg', 'taken', 'fuel', 'shells', 'beam', 'area', 'rad', 'grav', 'hitr', 'scope', 'fireMs', 'spread', 'dud', 'arc', 'fall', 'push', 'mound', 'mortarGrow', 'natTaken', 'poolDud', 'size', 'windx', 'vmul', 'icptR']);
  const AMP_KEEP = new Set(['dual', 'split', 'charge0']);   // 개수·단계 같은 값은 그대로
  const AMP_LOW = new Set(['taken', 'dud', 'fall', 'poolDud', 'natTaken', 'size', 'windx']);   // 낮을수록 좋은 능력치
  const AMP_MIN = { taken: .25, dud: 0, fall: 0, poolDud: 0 };
  function amp(x, A) {
    if (!x || !A || A === 1) return x;
    const o = {}, mul = (k, v) => Math.min(4, Math.max(AMP_MIN[k] ?? .1, 1 + (v - 1) * A));   // 폭주해도 한 증강당 ×4 까지
    Object.entries(x).forEach(([k, v]) => {
      const bad = typeof v === 'number' && (AMP_MUL.has(k) ? (AMP_LOW.has(k) ? v > 1 : v < 1) : v < 0);   // 단점(받는 피해 ↑ · 체력 − 등)은 폭주시키지 않아요
      if (typeof v === 'number' && !AMP_KEEP.has(k) && !bad) o[k] = AMP_MUL.has(k) ? mul(k, v) : (Number.isInteger(v) ? Math.round(v * A) : v * A);
      else if (v && typeof v === 'object') { o[k] = {}; Object.entries(v).forEach(([kk, vv]) => { o[k][kk] = typeof vv === 'number' ? mul(kk, vv) : vv; }); }
      else o[k] = v;
    });
    return o;
  }

  // 👾 버그 효과: 시스템:오류 모드에서 증강 카드마다 엉뚱한 능력치가 하나 더 붙어요 (수치도 매번 제멋대로)
  const GL_BUGS = [
    () => ({ dmg: 1.3 + Math.random() * .5 }), () => ({ hp: 60 + 10 * Math.floor(Math.random() * 10) }), () => ({ taken: .55 + Math.random() * .2 }),
    () => ({ rad: 1.4 + Math.random() * .6 }), () => ({ fuel: 1.8 + Math.random() * 1.2 }), () => ({ area: 1.5 + Math.random() * .8 }),
    () => ({ turns: 2 + Math.floor(Math.random() * 2) }), () => ({ shells: 1.5 + Math.random() * .5 }), () => ({ bounce: 2 + Math.floor(Math.random() * 3) }),
    () => ({ heal: 80 + 10 * Math.floor(Math.random() * 8) }), () => ({ hitr: 1.5 + Math.random() * .5 }), () => ({ fireMs: 1.6 + Math.random() * .8 }),
  ];
  const r2b = v => (Number.isInteger(v) ? v : Math.round(v * 100) / 100);
  function glBug() { const x = GL_BUGS[Math.floor(Math.random() * GL_BUGS.length)](); Object.keys(x).forEach(k => { x[k] = r2b(x[k]); }); return x; }
  const describeMods = x => parts({ tank: null }, x).join(' · ');
  function describe(id, L, A = 1) {
    const a = typeof id === 'string' ? byId[id] : id; if (!a) return '';
    if (a.curse) return a.desc || '';
    L = Math.max(1, Math.min(LV_EXT, L | 0 || 1));
    const out = parts(a, amp(baseModsAt(a, L), A)), b = L >= LV_MAX ? amp(bonusOf(a), A) : null;
    if (b) parts(a, b).forEach((t, k) => out.push('✨ ' + (k ? '' : (L > LV_MAX ? '3단계 보너스: ' : 'MAX 보너스: ')) + t));   // 보너스 줄은 ✨ 로 시작해요 (카드가 금색으로 칠해요)
    return out.join(' · ') || a.desc || '';
  }

  function calc(ids, A = 1, extras = []) {   // 가진 증강들을 합쳐서 최종 능력치 계산 (같은 증강을 여러 번 골랐으면 그 횟수 = 단계)
    const m = { loads: [], relic: [], crit: 0, critX: 1.7, exec: 1, first: 1, rage: 0, far: 0, close: 0, leech: 0, thornsR: 0, dodge: 0, guard: 0, regen: 0, bossDmg: 1, bossTaken: 1, attr: 0, lastStand: 0, swapDmg: 0, swapHeal: 0, swapStun: false, mortarGrow: 1, mortarOver: 0, hp: 0, dmg: 1, taken: 1, fuel: 1, kindDmg: {}, shells: 1, bounce: 0, beam: 1, area: 1, dual: 0, missiles: 0, drills: false, split: 2, jumbo: false, rad: 1, dud: 1, fireMs: 1, spread: 1, grav: 1, hitr: 1, scope: 1, turns: 0, drain: 0, charge0: 0, icptR: 1, icptP: 0, tickets: 0, arc: 1, fall: 1, thru: false, push: 1, mound: 1, frags: 0, crowdDmg: 0, crowdTaken: 0, killHeal: 0, natTaken: 1, natKind: {}, poolDud: 1, hiAngle: false, size: 1, windx: 1, shaky: false, vmul: 1, rev: false, ultGain: 1, ultMul: 1, ultN: 0, ultKeep: 0, ultHeal: 0 };
    const cnt = {}; ids.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; });
    const xs = [];
    Object.entries(cnt).forEach(([id, n]) => { const a = byId[id]; if (a) xs.push(amp(modsAt(a, Math.min(n, maxLv(a, LV_EXT))), A)); });
    (extras || []).forEach(x => x && xs.push(x));   // 👾 버그 효과
    xs.forEach(x => {
      m.hp += x.hp || 0; m.dmg *= x.dmg || 1; m.taken *= x.taken || 1; m.fuel *= x.fuel || 1;
      m.shells *= x.shells || 1; m.bounce += x.bounce || 0; m.beam *= x.beam || 1; m.area *= x.area || 1; if (x.dual) m.dual = Math.min(DUAL_MAX, Math.max(m.dual, 1) + (x.dual === true ? 2 : x.dual) - 1);   // 듀얼+사냥꾼: 늘어난 발수끼리 더해요 (최대 6발)
      m.missiles += x.missiles || 0; m.drills = m.drills || !!x.drills; m.split = Math.max(m.split, x.split || 2); m.jumbo = m.jumbo || !!x.jumbo;
      m.rad *= x.rad || 1; m.grav *= x.grav || 1; m.hitr *= x.hitr || 1; m.scope *= x.scope || 1; m.fireMs *= x.fireMs || 1; m.spread *= x.spread || 1; m.dud *= x.dud === undefined ? 1 : x.dud;
      m.turns += x.turns || 0; m.drain += x.drain || 0; m.charge0 = Math.max(m.charge0, x.charge0 || 0); m.icptR *= x.icptR || 1; m.icptP += x.icptP || 0; m.tickets += x.tickets || 0; m.arc *= x.arc || 1; m.thru = m.thru || !!x.thru; m.fall *= x.fall === undefined ? 1 : x.fall;
      m.push *= x.push || 1; m.mound *= x.mound || 1; m.frags += x.frags || 0;   // 엘리먼트
      m.mortarGrow *= x.mortarGrow || 1; m.mortarOver += x.mortarOver || 0;   // 박격포 전용
      m.swapDmg += x.swapDmg || 0; m.swapHeal += x.swapHeal || 0; m.swapStun = m.swapStun || !!x.swapStun;   // 스왑 전용
      m.crowdDmg += x.crowdDmg || 0; m.crowdTaken += x.crowdTaken || 0; m.killHeal += x.killHeal || 0;   // 웨이브 전용
      m.natTaken *= x.natTaken || 1; m.poolDud *= x.poolDud === undefined ? 1 : x.poolDud; Object.entries(x.natKind || {}).forEach(([k, v]) => { m.natKind[k] = (m.natKind[k] || 1) * v; });   // 🌋 자연재해 전용
      m.crit += x.crit || 0; m.critX = Math.max(m.critX, x.critX || 0); m.exec *= x.exec || 1; m.first *= x.first || 1; m.rage += x.rage || 0; m.far += x.far || 0; m.close += x.close || 0;   // ⚔️ 전투 특성
      m.leech += x.leech || 0; m.thornsR += x.thornsR || 0; m.dodge += x.dodge || 0; m.guard += x.guard || 0;
      m.homeLock = m.homeLock || !!x.homeLock;   // 🔒 절대 추적
      m.ultGain *= x.ultGain || 1; m.ultMul *= x.ultMul || 1; m.ultN += x.ultN || 0; m.ultKeep = Math.max(m.ultKeep, x.ultKeep || 0); m.ultHeal += x.ultHeal || 0;   // ⚡ 궁극기 전용
      if (x.relicFuse) m.relic.push(x.relicFuse);
      if (x.load && !m.loads.includes(x.load)) m.loads.push(x.load);   // 🎛️ 커스텀: 장전한 포탄 (고른 순서대로)
      m.regen += x.regen || 0; m.bossDmg *= x.bossDmg || 1; m.bossTaken *= x.bossTaken || 1; m.attr += x.attr || 0; m.lastStand = Math.max(m.lastStand, x.lastStand || 0);   // ⏳ 장기전
      m.hiAngle = m.hiAngle || !!x.hiAngle; m.size *= x.size || 1; m.windx *= x.windx || 1; m.shaky = m.shaky || !!x.shaky; m.vmul *= x.vmul || 1; m.rev = m.rev || !!x.rev;   // 저주
      Object.entries(x.kindDmg || {}).forEach(([k, v]) => { m.kindDmg[k] = (m.kindDmg[k] || 1) * v; });
    });
    m.crit = Math.min(.6, m.crit); m.dodge = Math.min(.4, m.dodge); m.leech = Math.min(.45, m.leech); m.thornsR = Math.min(.6, m.thornsR); m.rage = Math.min(.15, m.rage); m.far = Math.min(1, m.far); m.close = Math.min(1, m.close); m.ultKeep = Math.min(.75, m.ultKeep); m.ultN = Math.min(4, m.ultN);   // 폭주해도 이 이상은 안 돼요
    if (A !== 1 || (extras && extras.length)) m.taken = Math.max(.3, m.taken);   // 폭주해도 무적은 안 돼요 (받는 피해 최소 ×0.3)
    return m;
  }

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 등급: 이름 · 색 · 등장 가중치 (선택지 한 칸마다 이 확률로 등급이 먼저 정해져요)
  const RARITY = [
    { id: 'common',    name: '일반',  color: '#c9d3f2', w: 60 },
    { id: 'rare',      name: '레어',  color: '#4dd2ff', w: 28 },
    { id: 'epic',      name: '에픽',  color: '#c06bff', w: 7 },
    { id: 'mythic',    name: '신화',  color: '#ff3b3b', w: 3 },
    { id: 'legendary', name: '전설',  color: '#ffb62e', w: 2 },
    { id: 'curse',     name: '저주',  color: '#ff4d8a', w: 0 },   // 저주: 일반 선택지에는 절대 안 나와요 (카오스 모드 전용)
  ];
  const rarOf = a => a.rarity || 'common';
  // 후보(cands) 중 하나를 등급 가중치로 뽑아요 (후보에 없는 등급은 건너뛰고 나머지끼리 다시 계산)
  function draw(cands) {
    const have = RARITY.filter(r => cands.some(a => rarOf(a) === r.id));
    let roll = Math.random() * have.reduce((s, r) => s + r.w, 0), pick = have[have.length - 1];
    for (const r of have) { if ((roll -= r.w) < 0) { pick = r; break; } }
    const list = cands.filter(a => rarOf(a) === pick.id);
    return list[Math.floor(Math.random() * list.length)];
  }
  function offer(tank, have = [], n = 3, banned = [], wave = false, nat = false, cap = LV_MAX, custom = false) {   // 이 탱크에게 보여줄 선택지 n개 (3단계가 된 증강·banned 는 제외, 이미 가진 증강은 강화로 나와요, 등급이 높을수록 드물게)
    const m0 = have.length ? calc(have) : null, noDud = m0 && m0.dud === 0;   // 이미 불발 없음이면 불발을 줄이는 증강은 빼요 (다른 큰 효과가 있는 에픽·전설은 남겨요)
    const dudAug = a => (a.mods && a.mods.dud !== undefined) || (a.lv && a.lv[0] && a.lv[0].dud !== undefined);
    const hasUlt = have.some(h => byId[h] && byId[h].relic);   // ⚡ 궁극기(보스 특성)를 가진 사람만 궁극기 전용 증강이 나와요
    let ok = POOL.filter(a => !a.curse && !a.relic && (!a.ult || hasUlt) && (!a.ultOf || have.includes(a.ultOf)) && (!a.sub || levelOf(have, a.id) > 0) && !(SUBS[a.id] && have.some(h => byId[h] && byId[h].sub === a.id)) && !(noDud && dudAug(a) && levelOf(have, a.id) === 0 && a.rarity !== 'epic' && a.rarity !== 'mythic' && a.rarity !== 'legendary') && !banned.includes(a.id) && (a.tank === null || a.tank === tank) && (!a.wave || wave) && (!a.disaster || nat) && (!a.custom || custom) && levelOf(have, a.id) < maxLv(a, cap));   // a.wave: 웨이브 서바이벌에서만 · a.disaster: 자연재해 모드에서만 나와요
    const out = [], takeOne = cands => { const a = draw(cands); if (a) { out.push(a); ok = ok.filter(o => o !== a); } };
    const own = ok.filter(a => levelOf(have, a.id) > 0);   // 강화 칸: 이미 가진 증강(3단계 미만) 하나를 끼워 넣어요
    const ownSub = own.filter(a => a.sub);   // 🔮 고른 원소 각인은 강화 카드로 자주 나와요
    if (ownSub.length && n > 0 && Math.random() < .7) takeOne(ownSub);
    else if (own.length && n > 0 && Math.random() < UPGRADE_CHANCE) takeOne(own);
    if (wave && n > 1 && Math.random() < WAVE_SLOT) { const wv = ok.filter(a => a.wave); if (wv.length) takeOne(wv); }   // 웨이브: 선택지 한 칸은 웨이브 전용 증강으로 (확률)
    if (hasUlt && n > 1 && Math.random() < ULT_SLOT) { const uv = ok.filter(a => a.ult && levelOf(have, a.id) < maxLv(a, cap)); if (uv.length) takeOne(uv); }   // ⚡ 선택지 한 칸은 궁극기 전용 증강으로 (확률)
    if (hasUlt && n > 1 && Math.random() < ULT_OWN_SLOT) { const ov = ok.filter(a => a.ultOf && levelOf(have, a.id) < maxLv(a, cap)); if (ov.length) takeOne(ov); }   // 🎖️ 내 궁극기 전용 증강 한 칸 (확률)
    if (nat && n > 1 && Math.random() < NAT_SLOT) { const nv = ok.filter(a => a.disaster); if (nv.length) takeOne(nv); }   // 🌋 자연재해 모드: 선택지 한 칸은 재해 전용 증강으로 (확률)
    if (custom && n > 1 && Math.random() < LOAD_SLOT) { const lv = ok.filter(a => a.custom && a.mods && a.mods.load); if (lv.length) takeOne(lv); }   // 🎛️ 커스텀 모드: 선택지 한 칸은 포탄 장전 증강으로 (확률)
    for (let need = Math.min(SPECIFIC_SLOTS, n) - out.filter(a => a.tank === tank).length; need > 0; need--) { const sp = ok.filter(a => a.tank === tank); if (sp.length) takeOne(sp); }
    while (out.length < n && ok.length) takeOne(ok);
    return shuffle(out).map(a => a.id);
  }

  // 카오스 서든데스: 무작위 증강 1개 (curseRate 확률로 저주, 아니면 이 탱크가 받을 수 있는 이로운 증강을 등급 가중치로)
  function chaosPick(tank, have = [], curseRate = .5) {
    const curses = POOL.filter(a => a.curse && !have.includes(a.id));
    const buffs = POOL.filter(a => !a.curse && !a.relic && !a.ult && !a.sub && !SUBS[a.id] && !a.wave && !a.disaster && !a.custom && (a.tank === null || a.tank === tank) && levelOf(have, a.id) < maxLv(a));
    const useCurse = curses.length && (Math.random() < curseRate || !buffs.length);
    if (useCurse) return curses[Math.floor(Math.random() * curses.length)].id;
    const b = buffs.length ? draw(buffs) : null;
    return b ? b.id : null;
  }

  // 카오스 서든데스 선택지 3장: ALL_CURSE 확률로 전부 저주, 아니면 칸마다 CURSE_SLOT 확률로 저주 (이로운 카드는 최소 1장)
  function chaosOffer(tank, have = [], allCurse = .2, curseSlot = .34) {
    const curses = POOL.filter(a => a.curse && !have.includes(a.id)).sort(() => Math.random() - .5);
    if (curses.length >= 3 && Math.random() < allCurse) return curses.slice(0, 3).map(a => a.id);
    const good = offer(tank, have);
    if (!good.length) return curses.slice(0, 3).map(a => a.id);
    let bad = 0;
    const out = good.map((id, k) => {
      if (k === good.length - 1 && bad === good.length - 1) return id;   // 이로운 카드는 최소 1장
      if (curses.length > bad && Math.random() < curseSlot) return curses[bad++].id;
      return id;
    });
    while (out.length < 3 && curses.length > bad) out.push(curses[bad++].id);
    return out.sort(() => Math.random() - .5);
  }

  const LV_NAMES = { dual: [null, '듀얼', '트리플', '쿼드', '펜타', '헥사'] };   // ✌️ 단계마다 이름이 바뀌는 증강 (듀얼: 2발 → 6발)
  function nameAt(a, L) {               // 증강 이름 (L단계 기준)
    const x = typeof a === 'string' ? byId[a] : a; if (!x) return String(a);
    const ns = LV_NAMES[x.id]; return ns ? ns[Math.max(1, Math.min(ns.length - 1, L | 0 || 1))] : x.name;
  }

  // ----- 🥊 난전(궁극기 모드): 특성은 수치 버프(피해·이동력·체력 등) 없이 '상태 효과'만 줘요 -----
  //   · 특성 포탄에 맞은 적에게 상태 효과가 걸려요 (같은 효과를 또 맞히면 지속 시간만 갱신 · 쌓이지 않아요)
  //   · t: 지속(맞은 사람의 차례 시작마다 1씩 줄어요) · dot: 차례 시작 피해 (쓰러뜨리지는 못해요)
  const ST_DEF = {
    burn:   { ic: '🔥', nm: '화상', col: '#ff8a3d', t: 3, dot: 4, ds: '3차례 동안 차례 시작마다 피해 4' },
    poison: { ic: '☠️', nm: '중독', col: '#8dff5a', t: 3, dot: 3, ds: '3차례 동안 차례 시작마다 피해 3' },
    bleed:  { ic: '🩸', nm: '출혈', col: '#ff4d6a', t: 2, dot: 5, ds: '2차례 동안 차례 시작마다 피해 5' },
    shock:  { ic: '⚡', nm: '감전', col: '#ffe14d', t: 2, dot: 3, aim: true, ds: '2차례 동안 피해 3 · 다음 조준이 흔들려요' },
    freeze: { ic: '❄️', nm: '동결', col: '#9fe8ff', t: 1, ds: '다음 차례에 이동할 수 없어요' },
    root:   { ic: '🌿', nm: '속박', col: '#6dff9a', t: 1, ds: '다음 차례에 이동할 수 없어요' },
    slow:   { ic: '🐢', nm: '둔화', col: '#ffd36b', t: 2, ds: '이동력이 절반으로 줄어요' },
    wet:    { ic: '💧', nm: '젖음', col: '#5ab0ff', t: 2, ds: '다음 차례 포탄이 25% 확률로 불발' },
    daze:   { ic: '😵', nm: '혼란', col: '#c8a0ff', t: 2, aim: true, ds: '다음 조준이 크게 흔들려요' },
    vuln:   { ic: '💥', nm: '취약', col: '#ff9f6b', t: 2, vuln: .15, ds: '받는 피해 +15%' },
    weak:   { ic: '🔻', nm: '약화', col: '#b0b8c8', t: 2, weak: .2, ds: '주는 피해 -20%' },
    // ----- ⚡ 궁극기 전용 효과 (궁극기에 맞은 적에게만 걸려요 · 일반 포탄은 아무것도 안 걸어요) -----
    //   t: 지속(맞은 사람의 차례 시작마다 1 줄어요 · 자기 조준에 영향을 주는 효과는 t2 라야 다음 차례에 적용돼요)
    //   dot: 차례 시작 피해(쓰러뜨리지는 못해요) · leech: 그 피해의 몇 %를 쏜 사람이 회복 · mv: 이동력 배율 · vuln/weak: 받는/주는 피해 증감
    //   aim: 조준 흔들림 · dud: 불발 확률 · pw: 발사 파워 배율 · gain: 궁극기 충전 배율 · seal: 궁극기 봉인 · drain: 걸리는 순간 궁극기 게이지 감소
    u_grove:   { ic: '🌳', nm: '뿌리 흡수',   col: '#6dff9a', t: 2, dot: 4, leech: 1, mv: .6, ds: '2차례 동안 피해 4를 입고 쏜 사람이 그만큼 회복 · 이동력 -40%' },
    u_sand:    { ic: '🏜️', nm: '갈증',       col: '#ffc24d', t: 2, mv: .5, gain: .5, ds: '2차례 동안 이동력 절반 · 궁극기 충전 절반' },
    u_glacier: { ic: '🧊', nm: '냉기 침식',   col: '#8fe6ff', t: 2, weak: .25, mv: .6, ds: '2차례 동안 주는 피해 -25% · 이동력 -40%' },
    u_flame:   { ic: '🌋', nm: '업화 낙인',   col: '#ff6a3d', t: 2, vuln: .2, dot: 4, ds: '2차례 동안 피해 4 · 받는 피해 +20%' },
    u_storm:   { ic: '🔌', nm: '과부하',     col: '#7df3ff', t: 2, drain: 30, aim: true, ds: '궁극기 게이지 -30 · 다음 조준이 흔들려요' },
    u_steel:   { ic: '⛓️', nm: '압쇄',       col: '#b9c8ff', t: 1, vuln: .25, mv: .5, ds: '받는 피해 +25% · 다음 차례 이동력 절반' },
    u_abyss:   { ic: '🕳️', nm: '공허 봉인',   col: '#b98cff', t: 2, seal: true, mv: .7, ds: '다음 차례에 궁극기를 쓸 수 없어요 · 이동력 -30%' },
    u_serpent: { ic: '🧪', nm: '맹독',       col: '#a6ff3d', t: 3, dot: 3, mv: .7, ds: '3차례 동안 피해 3 · 이동력 -30%' },
    u_witch:   { ic: '🍷', nm: '진홍 계약',   col: '#ff4d8a', t: 2, dot: 5, leech: 1, ds: '2차례 동안 피해 5를 입고 쏜 사람이 그만큼 회복' },
    u_neon:    { ic: '📡', nm: '조준 교란',   col: '#7df3ff', t: 2, aim: true, dud: .2, ds: '다음 조준이 흔들리고 포탄이 20% 확률로 불발' },
    u_kraken:  { ic: '🫧', nm: '심해 압력',   col: '#4aa0ff', t: 2, dud: .3, mv: .6, ds: '다음 차례 포탄이 30% 확률로 불발 · 이동력 -40%' },
    u_sakura:  { ic: '🥀', nm: '베인 자국',   col: '#ff8ac8', t: 2, dot: 6, vuln: .1, ds: '2차례 동안 피해 6 · 받는 피해 +10%' },
    u_grave:   { ic: '👻', nm: '망령의 속삭임', col: '#c58cff', t: 2, weak: .25, gain: .5, ds: '2차례 동안 주는 피해 -25% · 궁극기 충전 절반' },
    u_ruins:   { ic: '🔧', nm: '합선',       col: '#ffb35a', t: 2, pw: .8, dud: .15, ds: '다음 차례 발사 파워 -20% · 15% 확률로 불발' },
    u_sky:     { ic: '🍃', nm: '역풍',       col: '#9fe8ff', t: 2, pw: .7, aim: true, ds: '다음 차례 발사 파워 -30% · 조준이 흔들려요' },
    u_reaper:  { ic: '🌑', nm: '월식',       col: '#ff8a8a', t: 2, drain: 20, weak: .2, ds: '궁극기 게이지 -20 · 2차례 동안 주는 피해 -20%' },
    u_blast:   { ic: '🧨', nm: '폭발 충격',   col: '#ff8a3a', t: 2, vuln: .3, aim: true, ds: '2차례 동안 받는 피해 +30% · 다음 조준이 흔들려요' },
    u_burst:   { ic: '✨', nm: '파열 잔상',   col: '#ff3d8b', t: 2, dot: 3, dud: .25, ds: '2차례 동안 피해 3 · 다음 차례 포탄이 25% 확률로 불발' },
    u_star:    { ic: '🌠', nm: '별빛 표식',   col: '#ffe97a', t: 2, drain: 25, vuln: .15, ds: '궁극기 게이지 -25 · 2차례 동안 받는 피해 +15%' },
    u_barrage: { ic: '📣', nm: '폭격 혼란',   col: '#9fc2ff', t: 2, mv: .4, aim: true, ds: '다음 차례 이동력 -60% · 조준이 흔들려요' }
  };
  const BRAWL_ST = { r_flame: 'u_flame', r_kraken: 'u_kraken', r_storm: 'u_storm', r_glacier: 'u_glacier', r_grove: 'u_grove', r_serpent: 'u_serpent', r_witch: 'u_witch', r_sakura: 'u_sakura', r_sand: 'u_sand', r_neon: 'u_neon', r_steel: 'u_steel', r_ruins: 'u_ruins', r_abyss: 'u_abyss', r_sky: 'u_sky', r_grave: 'u_grave', r_reaper: 'u_reaper', r_blast: 'u_blast', r_burst: 'u_burst', r_star: 'u_star', r_barrage: 'u_barrage' };
  function pure(m, on) {   // 난전: 보스 특성에 붙어 있던 수치 버프를 모두 걷어내요 (포탄 종류 relic 은 그대로)
    if (on === false || !m) return m;
    m.hp = 0; m.dmg = 1; m.taken = 1; m.fuel = 1; m.regen = 0; m.windx = 1; m.rad = 1; m.bossDmg = 1; m.killHeal = 0;
    return m;
  }
  POOL.forEach(a => {   // 난전 설명: 궁극기 안내만 (수치 버프 · 상태 효과 문구는 없어요)
    const k = a.relic && BRAWL_ST[a.id], D = k && ST_DEF[k]; if (!D) return;
    a.bd = `궁극기 게이지가 가득 차면 이 속성의 포탄이 쏟아져요 · 궁극기에 맞은 적은 「${D.nm}」: ${D.ds} (일반 포탄은 그대로예요)`;   // 🥊 난전: 뱃지는 궁극기만 줘요 (상태 효과 · 포탄 융합 없음)
    a.st = k;
  });
  // ----- 🎛️ 커스텀 모드: 능력치(피해 · 방어 · 이동)에 포인트를 나눠 주고, 속성(상태 효과)과 궁극기를 직접 골라요 -----
  //   · 서버와 화면이 같은 규칙을 써야 해서 여기에 모아 뒀어요 (BUDGET · MAX 만 바꾸면 포인트 규칙이 바뀌어요)
  //   · dm 피해 · df 방어 · mv 이동력: 각각 0~MAX 단계 (5단계 = 기본 ×1) · 세 단계의 합이 BUDGET 을 넘을 수 없어요
  //   · el 속성: 일반 포탄이 맞으면 EL_CHANCE 확률로, 궁극기에 맞으면 반드시 그 속성의 상태 효과(ST_DEF)가 걸려요
  const CX_ELEMENTS = [
    { id: 'fire',   ic: '🔥', nm: '불',   col: '#ff8a3d', st: 'burn' },
    { id: 'water',  ic: '💧', nm: '물',   col: '#5ab0ff', st: 'wet' },
    { id: 'elec',   ic: '⚡', nm: '전기', col: '#ffe14d', st: 'shock' },
    { id: 'ice',    ic: '❄️', nm: '얼음', col: '#9fe8ff', st: 'freeze' },
    { id: 'nature', ic: '🌿', nm: '자연', col: '#6dff9a', st: 'root' },
    { id: 'poison', ic: '☠️', nm: '독',   col: '#8dff5a', st: 'poison' },
    { id: 'blood',  ic: '🩸', nm: '피',   col: '#ff4d6a', st: 'bleed' },
    { id: 'sand',   ic: '🏜️', nm: '모래', col: '#ffd36b', st: 'slow' },
    { id: 'wind',   ic: '🌪️', nm: '바람', col: '#c8a0ff', st: 'daze' },
    { id: 'dark',   ic: '🌑', nm: '어둠', col: '#b0b8c8', st: 'weak' },
    { id: 'blast',  ic: '💥', nm: '충격', col: '#ff9f6b', st: 'vuln' },
    { id: 'none',   ic: '⚪', nm: '없음', col: '#c9d3f2', st: null },
  ];
  const CX = {
    BUDGET: 35, MAX: 30, DEF: { dm: 5, df: 5, mv: 5, uc: 5 }, EL_CHANCE: .4,
    ELEMENTS: CX_ELEMENTS, EL: {},
    SPEC: 3,                        // 🧪 전문화: 고른 능력치가 오르는 단계 (포인트 35개와 별개 · 최대 MAX)
    eff(b, s) { if (!b) return b; const c = { dm: b.dm, df: b.df, mv: b.mv, uc: b.uc, el: b.el }; if (s && c[s] !== undefined) c[s] = Math.min(CX.MAX, c[s] + CX.SPEC); return c; },   // 🎛️ 배분한 단계(b) + 전문화(s) = 실제로 적용되는 단계
    DMG_BASE: 20,                   // 기본(5단계) 피해 수치
    HP_BASE: 150,                   // 기본(5단계) 체력 — 난전 기본 체력은 300이라, 궁극기가 너무 세다 싶으면 이 숫자를 올리세요
    dmgVal: l => 10 + 2 * l,        // 피해 수치: 10 ~ 70 (단계마다 +2)
    hpVal: l => Math.round(CX.HP_BASE * (.6 + .08 * l)),   // 체력: 기본의 ×0.60 ~ ×3.00 (기본 100이면 60 ~ 300)
    dmgMul: l => (10 + 2 * l) / 20,       // 계산용: 피해 수치 ÷ 기본 20  → ×0.50 ~ ×3.50
    fuelMul: l => .5 + .1 * l,      // 이동력: ×0.50 ~ ×3.50
    ultMul: l => .5 + .1 * (l ?? 5),   // ⚡ 궁극기 충전 속도: ×0.50 ~ ×3.50
    clean(o) {   // 받은 값을 규칙에 맞게 다듬어요 (정수 · 0~MAX · 합계 BUDGET 이하 · 모르는 속성은 없음) — 객체가 아니면 null
      if (!o || typeof o !== 'object') return null;
      const c = { dm: 0, df: 0, mv: 0, uc: 0, el: CX.EL[o.el] ? o.el : 'none' };
      ['dm', 'df', 'mv', 'uc'].forEach(k => { const v = Math.round(+o[k]); c[k] = Number.isFinite(v) ? Math.max(0, Math.min(CX.MAX, v)) : CX.DEF[k]; });
      let over = c.dm + c.df + c.mv + c.uc - CX.BUDGET;
      while (over > 0) { const k = ['dm', 'df', 'mv', 'uc'].sort((a, b) => c[b] - c[a])[0]; c[k]--; over--; }   // 넘치면 가장 높은 것부터 깎아요
      return c;
    },
    random() {   // 무작위 구성: 5/5/5 에서 포인트를 몇 번 옮겨요 (합계는 그대로)
      const c = { dm: 5, df: 5, mv: 5, uc: 5 }, ks = ['dm', 'df', 'mv', 'uc'];
      for (let n = 0; n < 6; n++) { const a = ks[Math.floor(Math.random() * ks.length)], b = ks[Math.floor(Math.random() * ks.length)]; if (a !== b && c[a] > 0 && c[b] < CX.MAX) { c[a]--; c[b]++; } }
      for (let n = CX.BUDGET - c.dm - c.df - c.mv - c.uc; n > 0; ) { const a = ks[Math.floor(Math.random() * ks.length)]; if (c[a] < CX.MAX) { c[a]++; n--; } }   // 남는 포인트도 나눠 줘요
      const pool = CX_ELEMENTS.filter(e => e.st);
      c.el = pool[Math.floor(Math.random() * pool.length)].id;
      return c;
    },
    apply(m, cx) {   // 계산된 능력치(m)에 커스텀 단계를 곱해요 (난전 규칙으로 수치 버프를 걷어낸 뒤에 불러요) · 체력은 서버가 최대 체력으로 정해요
      if (!m || !cx) return m;
      m.dmg *= CX.dmgMul(cx.dm); m.fuel *= CX.fuelMul(cx.mv); m.ultGain *= CX.ultMul(cx.uc);
      return m;
    },
  };
  CX_ELEMENTS.forEach(e => { CX.EL[e.id] = e; });
  const api = { LOADS, ST_DEF, BRAWL_ST, CX, pure, SUBS, nameAt, LV_NAMES, POOL, byId, calc, offer, chaosPick, chaosOffer, RARITY, SPECIFIC_SLOTS, PICK_MS, DUAL_MUL, WAVE_SLOT, NAT_SLOT, LOAD_SLOT, LV_MAX, LV_EXT, LV_F, UPGRADE_CHANCE, modsAt, baseModsAt, bonusOf, maxLv, levelOf, describe, amp, GL_AMP, glBug, describeMods };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FAUG = api;
})(this);
