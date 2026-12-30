// 보스의 큰 공격이 함께 쓰는 것: 노리는 자리 표시 · 보스에 드리우는 그늘 · 흙 부스러기 · 장면 그림 (해치 · 이끼 골렘 · 서리 매머드)
import { rnd } from './stage-kit.js';

export const upTo = (list, ms) => { for (const [k, d] of list) { if (ms < d) return k; ms -= d; } return list.at(-1)[0]; }, total = (list) => list.reduce((n, [, d]) => n + d, 0); // 장면 순서 [장면, 머무는 ms]

export function createBlow(h) {
  const { c, burst, fx, sleep, glow, focus, atX } = h;
  async function mark(v, y, s, [halo, edge, core], look = true) { // 노리는 펫의 발밑이 먼저 빛나며 갈라짐: 누가 맞는지 보임 (빛깔 셋: 번짐 · 테 · 속)
    const x = atX(v); if (look) focus(x + 130, y - 150, 1.12, 260); fx(620, (p) => { const q = Math.min(1, p * 4), al = Math.min(1, (1 - p) * 2.2); c.translate(x, y); c.scale(1, .34); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * .85; const R = s * 2.1 * q; c.drawImage(glow(halo), -R, -R, R * 2, R * 2); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = i * .7 + .3, r = s * 1.45 * q * (.75 + .25 * Math.sin(i * 5)); for (const [w, col] of [[9, edge], [4, core]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * .5 + Math.sin(i * 9) * 9, Math.sin(a) * r * .5); c.lineTo(Math.cos(a + .12) * r, Math.sin(a + .12) * r); c.stroke(); } } }, v); await sleep(170);
  }
  function shade(u, ms, X, Y) { fx(ms, (p) => { const g = c.createRadialGradient(X, Y, 60, X, Y, 360); g.addColorStop(0, 'rgba(6,10,8,.62)'); g.addColorStop(.6, 'rgba(6,10,8,.42)'); g.addColorStop(1, 'rgba(6,10,8,0)'); c.globalAlpha = Math.min(1, p * 8, (1 - p) * 5); c.fillStyle = g; c.fillRect(X - 360, Y - 360, 720, 720); }, u.key); } // 보스에 그늘을 드리워 공격이 도드라지게
  const soil = (x, y, n, v) => burst(n, () => ({ kind: 'rock', x: x + rnd(-24, 24), y, vx: rnd(-230, 230) * v, vy: rnd(-460, -170) * v, g: 1300, floor: y + rnd(0, 14), size: rnd(3, 7.5), vr: rnd(-9, 9), life: rnd(450, 800), color: ['#5a3b24', '#7a5434', '#3f2918'][Math.floor(rnd(0, 3))] })); // 흙 부스러기
  function pic(im, F, n, x, y, s, al = 1, rot = 0) { // F: 그림표 한 줄 · s: 3D 한 칸을 몇 px 로 그릴지
    if (!im || al <= 0) return; const [a, b, w, hh, ox, oy] = F.f[n], k = s / F.u; c.save(); c.globalAlpha *= Math.min(1, al); c.translate(x, y); if (rot) c.rotate(rot); c.scale(k, k); c.drawImage(im, a, b, w, hh, -ox, -oy, w, hh); c.restore();
  }
  return { mark, shade, soil, pic };
}
