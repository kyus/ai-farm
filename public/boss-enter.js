// 🗿🦣 이끼 골렘과 서리 매머드의 등장과 포효
// 골렘: 천장에서 쿵 → 가슴 보석이 번쩍 → 돌 갈리는 포효에 돌가루와 이끼가 우수수 → 발을 쿵 · 매머드: 화면 밖에서 쿵, 쿵, 쿵 걸어 들어옴 → 숨을 들이마심 → 코를 들고 뿌우 (입김에 원정대가 밀림)
import { clamp, rnd, E } from './stage-kit.js';

const FAR = 620, HIGH = 760; // 화면 밖에서 기다리는 자리: 매머드는 오른쪽, 골렘과 해치는 위쪽
export const offstage = (u) => { if (u.id === 'mammoth') u.ox = FAR; else u.z = HIGH; };

export function createBossEnter(h) {
  const { c, herd, sleep, tween, move, hopTo, squash, burst, fx, ring, crack, rocks, dust, snow, leaves, shake, flash, cue, focus, cam, calm, glow, atX, midY, gasp, skipping } = h;
  const at = (u, x, y) => [atX(u) + x * u.sx, u.y - u.z - y * u.sy]; // 발밑 가운데에서 잰 자리
  const hold = (u) => { focus(u.x, 430, 1.22, 300); cam.lx = u.x; cam.ly = midY(u); cam.lines = calm ? 0 : .8; };
  const bounce = (px) => { for (const [i, v] of herd().entries()) sleep(i * 18).then(() => tween(190, (p) => { v.z = Math.sin(p * Math.PI) * px * (calm ? .3 : 1); }, E.lin)); }; // 땅이 울려 원정대가 들썩

  const beat = (ms, gap, f) => { let n = -1; return tween(ms, (p) => { if (skipping()) return; const k = Math.min(Math.floor(p * ms / gap), Math.ceil(ms / gap) - 1); while (n < k) f(++n, p); }, E.lin); }; // ms 동안 gap 마다 한 번씩 (소리와 어긋나지 않게 시계 하나로)

  function gem(u, x, y, ms) { // 가슴 보석이 번쩍: 빛이 모였다가 네 갈래로 뻗음
    fx(ms, (p) => { const q = Math.sin(p * Math.PI) ** .7, [X, Y] = at(u, x, y), r = 30 + 88 * q; c.translate(X, Y); c.globalCompositeOperation = 'lighter'; c.globalAlpha = q; c.drawImage(glow('#7dff9a'), -r, -r, r * 2, r * 2); c.rotate(p * .5); c.fillStyle = '#f4ffe6'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = (i % 2 ? .1 : i % 4 ? .55 : 1) * 92 * q; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); });
  }
  const crumbs = (u) => { // 천장과 어깨에서 떨어지는 돌가루와 이끼
    burst(2, () => ({ kind: 'rock', x: rnd(520, 1230), y: rnd(-40, 20), vx: rnd(-30, 30), vy: rnd(260, 420), g: 1100, floor: rnd(560, 660), size: rnd(3, 8), vr: rnd(-8, 8), life: rnd(800, 1100), color: ['#8b8874', '#6f6d5c', '#a7a48c'][Math.floor(rnd(0, 3))] }));
    burst(1, () => ({ kind: 'dust', x: rnd(560, 1220), y: rnd(-20, 60), vx: rnd(-20, 20), vy: rnd(140, 260), size: rnd(7, 15), life: rnd(700, 1100), color: '#b9b59a' })); if (Math.random() < .7) { const [X, Y] = at(u, rnd(-1, 1) < 0 ? -118 : 118, 262); leaves(X, Y, 1, 34); }
  };
  async function golem(u) {
    u.frame = 2; await move(u, { z: 0 }, 330, E.in); u.frame = 0; cue('quake'); shake(30); flash(.5); squash(u, .22); ring(u.x, u.y, 440, '#e5ffb0', 760, .32, 30); crack(u.x, u.y, 260); rocks(u.x, u.y, 26, 1.3); dust(u.x, u.y, 26, 3.4); bounce(20); gasp(1500); await sleep(270);
    hold(u); gem(u, -26, 170, 340); cue('glint'); await move(u, { sx: 1.05, sy: .95 }, 230); // 웅크리며 보석에 힘을 모음
    u.frame = 1; cue('grindRoar'); flash(.22, '#eaffd0'); move(u, { sx: .97, sy: 1.05 }, 120, E.back); await beat(800, 50, (i) => { u.jit = 5; if (i % 4 === 0) { const [X, Y] = at(u, -30, 214); ring(X, Y, 260, '#d0ff9a', 440, 1, 12, 'over'); } shake(11); crumbs(u); });
    move(cam, { lines: 0 }, 200); move(u, { sx: 1, sy: 1 }, 160); await hopTo(u, { ox: 0 }, 210, 34); u.frame = 0; cue('quake'); shake(24); squash(u, .14); ring(u.x, u.y, 380, '#e5ffb0', 620, .32, 24); crack(u.x, u.y, 210); dust(u.x, u.y, 16, 3); rocks(u.x, u.y, 10); bounce(24); await sleep(240); // 끝에 발을 쿵
  }

  const MIST = ['#ffffff', '#e2f5ff', '#c4e8ff'];
  const fog = {}, mist = (col) => { if (!fog[col]) { const cv = (fog[col] = document.createElement('canvas')), g = cv.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); cv.width = cv.height = 128; q.addColorStop(0, `${col}e0`); q.addColorStop(.45, `${col}80`); q.addColorStop(1, `${col}00`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return fog[col]; }; // 겹쳐도 하얗게 타지 않는 안개 한 덩이
  function puff(X, Y, ms) { // 코끝에서 퍼지는 하얀 입김: 나갈수록 커지고 옅어짐
    const L = Array.from({ length: 54 }, (_, i) => ({ at: (i / 54) * ms, vx: rnd(-1250, -620), vy: rnd(-230, 230), r: rnd(24, 50), life: rnd(480, 820), col: MIST[i % 3] })), all = ms + 820;
    fx(all, (p) => { for (const q of L) { const s = p * all - q.at, k = s / q.life; if (k <= 0 || k >= 1) continue; const d = (1 - Math.exp(-s / 520)) * .52, r = q.r * (.5 + 1.9 * k); c.globalAlpha = .8 * Math.min(1, k * 9) * (1 - k) ** 1.1; c.drawImage(mist(q.col), X + q.vx * d - r * 1.5, Y + q.vy * d - r * 1.5, r * 3, r * 3); } });
  }
  async function mammoth(u) {
    u.frame = 0; for (const [i, ox] of [400, 190, 0].entries()) { // 쿵, 쿵, 쿵: 첫 발은 화면 밖이라 땅만 울림
      move(u, { rot: i % 2 ? .035 : -.035 }, 260, E.io); await hopTo(u, { ox }, 290, 20); cue('step3', i); shake(12 + i * 7); squash(u, .07 + i * .03); const X = atX(u) - 60; ring(X, u.y, 200 + i * 70, '#dff5ff', 460, .32, 16); snow(X, u.y - 6, 9 + i * 5, 1.3); dust(X, u.y, 5 + i * 3, 2); bounce(9 + i * 5); if (i === 1) gasp(1500); if (i === 2) crack(u.x, u.y, 230); await sleep(i < 2 ? 70 : 120);
    }
    hold(u); move(u, { rot: -.05 }, 250); burst(14, () => { const an = rnd(-1, 1), d = rnd(90, 220), [X, Y] = at(u, -150, 90); return { x: X - Math.cos(an) * d, y: Y + Math.sin(an) * d, vx: Math.cos(an) * d * 2.6, vy: -Math.sin(an) * d * 2.6, size: rnd(9, 18), life: 360, color: '#d5f0ff' }; }); await move(u, { ox: 24, sx: 1.05, sy: .95 }, 260); // 고개를 숙이고 숨을 들이마심
    u.frame = 1; cue('trumpet'); flash(.24, '#e6f7ff'); move(u, { ox: -14, sx: .97, sy: 1.05, rot: .07 }, 130, E.back); snow(atX(u) + 70, u.y - 290, 18, 1.2); const pals = herd(), k = calm ? .35 : 1; puff(...at(u, -172, 248), 860);
    await beat(860, 34, (i, p) => { const [X, Y] = at(u, -168, 246), w = Math.sin(clamp(p, .02, 1) * Math.PI) ** .6; u.jit = 2.5; if (i % 6 === 0) { ring(X, Y, 270, '#bfeaff', 460, 1, 12, 'over'); shake(10); }
      burst(1, () => ({ kind: 'line', x: X - 20, y: Y + rnd(-20, 30), vx: rnd(-1150, -720), vy: rnd(-160, 190), size: rnd(3, 6), life: rnd(320, 520), color: '#eaf8ff' })); burst(2, () => ({ kind: 'dust', x: rnd(420, 1240), y: rnd(-20, 90), vx: rnd(-120, -30), vy: rnd(150, 300), size: rnd(3, 7), life: rnd(800, 1200), color: MIST[Math.floor(rnd(0, 3))] }));
      pals.forEach((v, n) => { v.ox = -w * (26 + 5 * Math.sin(i * .9 + n * 2)) * k; v.rot = -w * (.12 + .03 * Math.sin(i * 1.1 + n)) * k; }); });
    for (const v of pals) move(v, { ox: 0, rot: 0 }, 160); move(cam, { lines: 0 }, 200); u.frame = 0; await move(u, { ox: 0, sx: 1, sy: 1, rot: 0 }, 260); for (const v of pals) v.ox = v.rot = 0;
  }
  return (u) => (u.id === 'mammoth' ? mammoth(u) : golem(u));
}
