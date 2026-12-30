// 🗿🦣 이끼 골렘과 서리 매머드의 공격: 노리는 펫의 발밑이 먼저 빛나고 → 땅이 달려오고 → 확 솟음. 그림은 boss-fx.js (블렌더로 그린 것)
// how: hit 맞음 · held 방패에 막힘 · miss 펫이 뛰어 피하고 빈자리를 침. 때리는 순간에 끝나므로, 부른 쪽이 바로 이어서 맞는 처리를 함
import { clamp, lerp, rnd, E } from './stage-kit.js';
import { createBlow, upTo, total } from './blow-kit.js';
import { FX } from './boss-fx.js';

export const BOSS_ART = { golem: '/assets/props/golem-fx.webp', mammoth: '/assets/props/mammoth-fx.webp' };
const LEAF = ['#7dff9a', '#6fd84a', '#f0ffd6'], ICE = ['#8fdcff', '#4fa8e8', '#f2fcff'];

export function createBossActs(h) {
  const { c, art, sleep, fx, ring, crack, rocks, dust, snow, shake, flash, cue, atX, skipping } = h, { mark, shade, soil, pic } = createBlow(h);
  const over = (v, u) => (v.y >= u.y ? v.key : u.key); // 펫 앞이면서 보스의 그늘보다도 앞
  const draw = (kind, n, x, y, s, al, rot) => pic(art[BOSS_ART[FX[kind].im]], FX[kind], n, x, y, s, al, rot);
  const play = (kind, list, x, y, s, layer, rot) => { const T = total(list); fx(T, (p) => draw(kind, upTo(list, p * T), x, y, s, (1 - p) * 8, rot), layer); };

  // 🗿 땅울림: 돌이빨이 땅을 타고 달려와, 펫의 발밑에서 돌주먹이 솟구쳐 올려침
  const TOOTH = [[0, 28], [1, 30], [2, 40], [3, 150], [4, 46], [5, 56], [6, 70]], RISE = [[0, 30], [1, 30]], KEEP = { hit: 300, held: 220, miss: 360 }, FALL = [[4, 48], [5, 62], [6, 74], [7, 92]];
  const aimGolem = (v) => mark(v, v.y + 6, 78, LEAF, false);
  async function uppercut(u, v, x, y, how, from, hop) {
    const n = clamp(Math.round((from[0] - x - 70) / 92), 2, 7), s = how === 'held' ? 43 : 47, lay = over(v, u); shade(u, 820, atX(u) + 10, u.y - 190);
    for (let i = 1; i <= n; i++) { const k = i / (n + .8), X = lerp(from[0], x, k), Y = lerp(from[1], y, k) + 4; play('tooth', TOOTH, X, Y, 42 + (i * 14) / n, lay); soil(X, Y, 5, .8); cue('thud'); shake(8); if (i === n) hop(); await sleep(52); if (skipping()) return; }
    cue('quake'); shake(how === 'held' ? 16 : 24); crack(x, y, 150); soil(x, y, 26, 1.3); rocks(x, y, 9, 1.05); dust(x, y, 7, 2); ring(x, y, 230, '#e5ffb0', 480, .32, 20); play('fist', [...RISE, [2, 80], [3, KEEP[how]], ...FALL], x, y + 6, s, lay, how === 'held' ? -.2 : 0);
    sleep(total(RISE) + 80 + KEEP[how]).then(() => { if (skipping()) return; cue('thud'); dust(x, y, 12, 1.8); shake(6); }); await sleep(total(RISE));
  }

  // 🦣 상아 돌진: 들이받는 순간 땅에서 얼음 상아 한 쌍이 휘어 올라 펫을 들어 올림 (뒤쪽 상아는 펫 뒤에, 앞쪽은 앞에)
  const GROW = [[0, 24], [1, 28], [2, 30]], HOLD = { hit: 320, held: 200, miss: 340 }, SHATTER = [[5, 44], [6, 60], [7, 76], [8, 98]];
  const aimMammoth = (v) => mark(v, v.y + 6, 80, ICE, false);
  async function tusks(u, v, x, y, how) {
    const list = [...GROW, [3, 70], [4, HOLD[how]], ...SHATTER], s = how === 'held' ? 50 : 56; shade(u, 700, atX(u) + 20, u.y - 170); cue('ice'); shake(how === 'held' ? 14 : 22); crack(x + 50, y, 150); ring(x, y, 230, '#dff5ff', 480, .32, 18); snow(x + 30, y - 30, 16, 1.5); dust(x, y, 6, 1.6);
    play('tuskb', list, x, y + 6, s, how === 'held' ? over(v, u) : v); play('tuskf', list, x, y + 6, s, over(v, u));
    sleep(total(GROW) + 70 + HOLD[how]).then(() => { if (skipping()) return; cue('ice', .6); snow(x, y - 90, 12, 1.2); }); await sleep(total(GROW));
  }

  // 🦣 눈보라: 코끝에서 얼음 조각과 눈송이가 섞인 소용돌이가 원정대를 휩씀 (뒤쪽 반은 펫 뒤에, 앞쪽 반은 앞에)
  function blizzard(from, ms) {
    const s = (p) => 86 * (.25 + .75 * E.out(clamp(p * ms / 260, 0, 1))), al = (p) => Math.min(1, p * ms / 120, (1 - p) * ms / 280), at = (p) => [from[0] + Math.sin(p * 40) * 3, from[1] + Math.sin(p * 27) * 5], half = (kind, k) => (p) => { const [x, y] = at(p); draw(kind, Math.floor(p * ms / 30) % 6, x, y, s(p), al(p) * k, -.1); }; // 살짝 아래로 숙여 앞줄까지 휩쓸게
    fx(ms, half('gustb', .75), 'under'); fx(ms, half('gustf', .64), 'mid');
  }
  const REAL = { tooth: 50, fist: 47, tuskb: 56, tuskf: 56, gustb: 86, gustf: 86 }, warm = (id) => Object.keys(REAL).filter((k) => FX[k].im === id).map((k) => () => draw(k, 3, 640, 480, REAL[k], .004)); // 싸움 전에 실제 크기로 한 번씩 그려 둠 (작게 그려 두면 처음 쓸 때 다시 펼치느라 멈칫)
  return { aimGolem, uppercut, aimMammoth, tusks, blizzard, warm };
}
