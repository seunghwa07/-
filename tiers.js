// ===== 티어 점수 규칙 (디자인 캔버스의 '점수 규칙' 보드와 같은 숫자) =====
// 9티어: 아이언 · 스틸 · 골드 · 코발트 · 다이아 · 오닉스 · 인페르노 · 보이드 (각 III → II → I, 한 단계 100 RP) · APEX (2400 RP 이상)
const TIERS = [
  { key: 'iron', name: '아이언' }, { key: 'steel', name: '스틸' }, { key: 'gold', name: '골드' }, { key: 'cobalt', name: '코발트' },
  { key: 'diamond', name: '다이아' }, { key: 'onyx', name: '오닉스' }, { key: 'inferno', name: '인페르노' }, { key: 'void', name: '보이드' }, { key: 'apex', name: 'APEX' },
];
const APEX_RP = 2400, APEX_I = 8, PLACEMENT = 5, AI_DAY_CAP = 80, AI_CEIL = 1499;
const ROMAN = ['', 'I', 'II', 'III'];

function tierOf(rp) {   // → { i: 티어 번호(0~8), key, name, div: 3·2·1 (APEX 는 0), label: '코발트 II' }
  rp = Math.max(0, rp | 0);
  if (rp >= APEX_RP) return { i: APEX_I, key: 'apex', name: 'APEX', div: 0, label: 'APEX', floor: APEX_RP };
  const i = Math.floor(rp / 300), div = 3 - Math.floor((rp % 300) / 100);
  return { i, key: TIERS[i].key, name: TIERS[i].name, div, label: TIERS[i].name + ' ' + ROMAN[div], floor: rp - (rp % 100) };
}

// 개인전 순위 점수 (인원 → 1위부터)
const FFA = {
  2: [25, -20],
  3: [26, 4, -18],
  4: [28, 12, -6, -16],
  5: [30, 15, 2, -8, -18],
  6: [32, 18, 6, -4, -12, -20],
};
const TOUR = { champ: 36, runner: 16, semi: -4, first: -16 };   // 토너먼트 최종 순위
const AI_MUL = { hard: .6, expert: .8, impossible: 1 };       // AI 솔로: 얻는 점수 배율 (가장 낮은 난이도 기준)

// 한 판 결과 → 점수 변화 (보정 전)
//   kind: 'ranked' | 'tour' | 'ai'
//   place: 1부터 · n: 인원 · gap: (상대 평균 티어 − 내 티어), kills: 파괴 수 · tourPlace: 'champ' | 'runner' | 'semi' | 'first' · aiMul
function baseDelta({ kind, place, n, gap = 0, kills = 0, tourPlace, aiMul = 1, left = false }) {
  if (kind === 'tour') return TOUR[tourPlace] || 0;
  const tbl = FFA[Math.max(2, Math.min(6, n))] || FFA[2];
  let d = left ? tbl[tbl.length - 1] - 10 : tbl[Math.min(tbl.length, place) - 1];   // 중간에 나가면 꼴찌 + −10
  if (kind === 'ranked') {   // 상대가 나보다 높을수록 더 얻고 덜 잃어요 (한 티어당 4점, 최대 2티어)
    const g = Math.max(-2, Math.min(2, gap));
    d = d > 0 ? Math.max(2, d + 4 * g) : Math.min(-2, d + 4 * g);
  }
  if (!left) d += Math.min(3, kills) * 2;   // 파괴 보너스: 한 대당 +2 (최대 +6)
  if (kind === 'ai' && d > 0) d = Math.round(d * aiMul);   // AI: 얻는 점수에만 배율
  return d;
}

// 계정에 적용: 배치고사 · 아이언/스틸 감점 완화 · 강등 보호 · AI 하루 상한과 다이아 I 한계까지 처리해서 계정을 바꿔요
//   반환: { before, after, delta, tierBefore, tierAfter, promo: 'div'|'tier'|'apex'|null, demo: bool, placing: 남은 배치고사 판 수, shield: 강등 보호 남은 판 수, note }
function applyResult(acc, raw, kind, today) {
  const before = acc.rp | 0, tb = tierOf(before);
  let d = raw, note = '';
  const placing = (acc.placed | 0) < PLACEMENT;
  if (d < 0 && tb.i === 0) d = Math.round(d * .5);   // 아이언: 잃는 점수 절반
  else if (d < 0 && tb.i === 1) d = Math.round(d * .75);   // 스틸: ×0.75
  if (placing) d = d > 0 ? d * 2 : Math.round(d * .5);   // 배치고사: 빨리 제자리를 찾게 크게 얻고 적게 잃어요
  if (kind === 'ai' && d > 0) {
    const day = acc.aiDay && acc.aiDay.d === today ? acc.aiDay : { d: today, got: 0 };
    const room = Math.max(0, AI_DAY_CAP - day.got);
    if (d > room) { d = room; note = room ? `오늘 AI 판 점수 한도(+${AI_DAY_CAP})에 닿았어요` : `오늘은 AI 판으로 더 얻을 수 없어요 (하루 +${AI_DAY_CAP})`; }
    if (before + d > AI_CEIL) { d = Math.max(0, AI_CEIL - before); note = 'AI 판으로는 다이아 I(1499)까지만 올라가요'; }
    day.got += d; acc.aiDay = day;
  }
  let after = Math.max(0, before + d);
  if (placing) after = Math.min(after, 899);   // 배치고사 동안은 골드 I 까지
  // 강등 보호: 단계가 내려가기 전 2판, 티어가 내려가기 전 3판은 0 RP(단계 바닥)에서 버텨요
  if (d < 0 && !placing) {
    const floor = tb.i === APEX_I ? APEX_RP : before - (before % 100);
    if (after < floor && before >= floor && floor > 0) {
      const tierEdge = floor % 300 === 0 || tb.i === APEX_I, need = tierEdge ? 3 : 2;
      if ((acc.guard | 0) < need) { acc.guard = (acc.guard | 0) + 1; after = floor; note = `강등 보호 ${acc.guard}/${need}`; }
      else acc.guard = 0;
    }
  } else if (d > 0) acc.guard = 0;
  acc.rp = after; acc.best = Math.max(acc.best | 0, after);
  acc.placed = Math.min(PLACEMENT, (acc.placed | 0) + 1);
  const ta = tierOf(after);
  const promo = ta.i > tb.i ? (ta.i === APEX_I ? 'apex' : 'tier') : ta.i === tb.i && ta.div < tb.div ? 'div' : null;
  const demo = ta.i < tb.i || (ta.i === tb.i && ta.div > tb.div);
  return { before, after, delta: after - before, tierBefore: tb, tierAfter: ta, promo, demo, placing: Math.max(0, PLACEMENT - acc.placed), justPlaced: placing && acc.placed === PLACEMENT, note, kind };
}

module.exports = { TIERS, APEX_RP, APEX_I, PLACEMENT, tierOf, baseDelta, applyResult, AI_MUL, FFA, TOUR };
