// 🔥❄️ 전설 펫이 모은 것: 구미호 꼬리 둘레의 여우불 · 아기 용 둘레를 도는 눈꽃 비늘
// EXP_GROW.round 개가 한 바퀴. 다 켜지면 다음 바퀴부터 하나씩 더 높은 빛깔로 바뀜 (마지막은 하나하나 다른 무지갯빛)
import { EXP_GROW, LEGENDS } from './expedition.js';
const TAU = Math.PI * 2, N = EXP_GROW.round;
export const legendGrow = (pet) => LEGENDS.find((L) => L.grow.pet === pet)?.grow, growOf = (pet) => legendGrow(pet)?.id;
// 빛깔 [속, 가운데, 바깥, 테두리]
const TONES = {
  'fox-fire': [['#fff4ff', '#d79bff', '#8a4be0', '#46217a'], ['#f2fbff', '#7cc4ff', '#2f78e0', '#173f86'], ['#f3fff4', '#7fe8b4', '#22a578', '#0d5743'], ['#fffbe0', '#ffd45e', '#ef8f1f', '#8a4310']],
  'snow-scale': [['#ffffff', '#b4e0ff', '#5aa9ee', '#3b86d0'], ['#ffffff', '#ffc6e4', '#ee86bd', '#c4538f'], ['#ffffff', '#d3c6ff', '#9277e8', '#6a4fc4'], ['#fffef0', '#ffe08a', '#eaa93a', '#b87a1c']],
};
const LAST = TONES['fox-fire'].length;
// n 개 모았을 때 켜진 것마다의 빛깔 번호 (LAST 는 무지개)
export function growTones(n) {
  if (!(n > 0)) return []; const lap = Math.floor((n - 1) / N), m = ((n - 1) % N) + 1;
  return Array.from({ length: N }, (_, k) => Math.min(LAST, k < m ? lap : lap - 1)).filter((q) => q >= 0);
}
const palette = (id, tone, k) => (tone < LAST ? TONES[id][tone] : ((h) => [`hsl(${h} 100% 97%)`, `hsl(${h} 95% 74%)`, `hsl(${h} 78% 54%)`, `hsl(${h} 60% 28%)`])((k * 360) / N));
function flame(c) { c.beginPath(); c.moveTo(2, -36); c.bezierCurveTo(6, -20, 24, -10, 21, 9); c.bezierCurveTo(19, 23, 9, 28, 0, 28); c.bezierCurveTo(-12, 28, -21, 20, -21, 7); c.bezierCurveTo(-21, -3, -15, -8, -13, -17); c.bezierCurveTo(-9, -12, -7, -10, -5, -8); c.bezierCurveTo(-5, -18, -3, -28, 2, -36); c.closePath(); }
function crystal(c) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 - TAU / 4, u = Math.cos(a), v = Math.sin(a), P = (r, d = 0) => [u * r - v * d, v * r + u * d]; c.moveTo(0, 0); c.lineTo(...P(34)); for (const [r, l] of [[14, 8], [23, 6.5]]) { c.moveTo(...P(r + l * .75, l)); c.lineTo(...P(r)); c.lineTo(...P(r + l * .75, -l)); } } } // 용 이마의 무늬와 같은 여섯 갈래 눈 결정
const made = {}, SIZE = 192;
function sprite(id, tone, k) { // 빛깔마다 한 번만 그려 두고 씀
  const key = `${id}:${tone}:${tone < LAST ? 0 : k}`; if (made[key]) return made[key]; const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d'), [core, mid, deep, ink] = palette(id, tone, k), fire = id === 'fox-fire';
  c.translate(SIZE / 2, SIZE / 2); c.scale(1.6, 1.6); c.lineJoin = c.lineCap = 'round'; const halo = c.createRadialGradient(0, 0, 8, 0, 0, 58); halo.addColorStop(0, mid); halo.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = .55; c.fillStyle = halo; c.beginPath(); c.arc(0, 0, 58, 0, TAU); c.fill(); c.globalAlpha = 1;
  if (fire) {
    flame(c); c.strokeStyle = ink; c.lineWidth = 7; c.stroke(); const g = c.createLinearGradient(0, -34, 0, 30); g.addColorStop(0, deep); g.addColorStop(.55, mid); g.addColorStop(1, mid); c.fillStyle = g; c.fill();
    c.save(); c.translate(0, 11); c.scale(.55, .52); flame(c); c.fillStyle = core; c.fill(); c.restore();
  } else {
    crystal(c); for (const [q, w] of [[ink, 9.6], [mid, 6], [core, 2.8]]) { c.strokeStyle = q; c.lineWidth = w; c.stroke(); }
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = ((i + .5) * TAU) / 6 - TAU / 4; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 7.5, Math.sin(a) * 7.5); } c.closePath(); c.fillStyle = core; c.fill(); c.strokeStyle = deep; c.lineWidth = 1.4; c.stroke();
  }
  return (made[key] = cv);
}
// 하나 (r: 반쯤 되는 크기 · n: 지금까지 모은 수면 그 빛깔로)
export function drawGrowOne(c, id, x, y, r, { n = 1, rot = 0, k = (Math.max(1, n) - 1) % N, tone = Math.min(LAST, Math.floor((Math.max(1, n) - 1) / N)), sq = 1, al = 1 } = {}) {
  const z = (r / 34) * (SIZE / 1.6); c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sq !== 1) c.scale(sq, 1); if (al < 1) c.globalAlpha *= al; c.drawImage(sprite(id, tone, k), -z / 2, -z / 2, z, z); c.restore();
}
// 켜진 것들의 자리 (몸 가운데가 0,0 · 앞이 +x · R: 둘레 반지름 · front: 몸 앞에 그릴 것)
// 여우불: 꼬리 뒤로 부채처럼 펼쳐져 물결치듯 일렁임. lap: 한 바퀴 돌기 시작한 지 몇 초 (앞선 불부터 차례로 — 얼굴을 안 가리게 앞쪽은 발치로)
// 눈꽃 비늘: 몸을 가운데 두고 앞뒤로 천천히 돎 (뒤로 가면 작고 옅게, 앞은 발치로 · 저마다 크기가 다르고 팔랑거림 · sq: 돌아선 만큼 좁아 보임)
const TURN = 1.9, GAP = .075; export const LAP_S = TURN + GAP * (N - 1);
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (u) => (u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
const SIZES = [1.12, .84, 1, .8, 1.08, .88, .96, .82, 1.04];
export function growSpots(id, n, t, lap = -1) {
  const T = growTones(n), m = T.length;
  if (id !== 'fox-fire') return T.map((tone, k) => {
    const p = (k / m) * TAU + t * .42, a = p + .18 * Math.sin(p * 2), d = Math.sin(a), u = (d + 1) / 2, x = Math.cos(a); // .18: 납작한 고리의 양 끝에서 몰리지 않게
    return { k, tone, x: x * .97, y: .27 + d * .43 - x * .13 + Math.sin(t * 1.4 + k * 2) * .04, z: SIZES[k] * (.72 + .1 * u), rot: t * (k % 2 ? .45 : -.36) + k, sq: .76 + .24 * Math.cos(t * 1.1 + k * 1.3), al: .72 + .28 * u, front: d > 0 };
  });
  return T.map((tone, k) => {
    const w = Math.sin(t * 2.6 - k * .62), r = 1 + w * .085, e = clamp((lap - (m - 1 - k) * GAP) / TURN), on = Math.sin(e * Math.PI) ** .7, a = -1.98 + (k - (m - 1) / 2) * .345 + ease(e) * TAU, x = Math.cos(a), y = Math.sin(a), mix = (p, q) => p + (q - p) * on;
    return { k, tone, x: mix(x * r, x * 1.02), y: mix(y * r, .2 + y * .42), z: (1 + Math.sin(t * 7 + k * 2.3) * .07) * (1 + w * .08 + on * .12), rot: Math.sin(t * 3.1 + k * 1.9) * .13 + w * .1, front: on > .5 && y > 0 };
  });
}
export function drawGrow(c, id, n, t, R, r, x = 0, y = 0, { lap = -1, front } = {}) { for (const s of growSpots(id, n, t, lap)) if (front == null || s.front === front) drawGrowOne(c, id, x + s.x * R, y + s.y * R, r * s.z, { tone: s.tone, k: s.k, rot: s.rot, sq: s.sq, al: s.al }); }
