// 🌀 이끼 돌문 사이의 둥근 회오리: 심부름꾼 나루가 영로를 이으면 한 점에서 휘감기며 커져 숲의 심장으로 이어짐. scene.js 가 부름
// 그림은 블렌더로 게임과 같은 각도에서 그림 (tools/render-spirit-gate.py). 오른쪽 기둥·윗돌 뒤로 들어가는 곳은 그림에서 이미 비어 있음
// 자리는 돌문 그림(moss-gate, 793px = 95.3)의 px. 농장에 놓는 것은 GATE_Z 배로 그림
const K = 793 / 95.3, AX = 396, AY = 662.2, box = ([a, b, c, d]) => [(a - AX) / K, (b - AY) / K, (c - a) / K, (d - b) / K];
const AT = { swirl: box([189, 293, 488, 722]), lit: box([182, 256, 548, 720]), floor: box([81, 577, 518, 795]) };
export const GATE_Z = 0.8, PORTAL_ART = ['spirit-gate-loop', 'spirit-gate-lit', 'spirit-gate-floor'], PORTAL_OPEN = 'spirit-gate-open';
export const MID = [-2.83, -20.2]; // 회오리 한가운데
export const SHEET = { w: 179, h: 257, cols: 8, loop: 48, open: 24, fps: 16 };
export const OPEN = { wait: 1.2, on: SHEET.open / SHEET.fps }; // 놓은 뒤 화면이 다가가는 동안 · 다 커질 때까지 (초)
const clamp = (v) => Math.min(1, Math.max(0, v));
export const gateOn = (h) => clamp((h - OPEN.wait) / OPEN.on);
// 회오리를 눌렀나 (그림에선 비어 있는 곳이라 따로 봄). x, y: 돌문 밑점 기준 px, 뒤집힌 문은 x 를 뒤집어서
export const inHole = (x, y) => { x = x / GATE_Z - MID[0]; y = y / GATE_Z - MID[1] - x * 0.5; return Math.hypot(x / 16, y / 19.6) < 1; };
// 놓은 뒤 h 초에 보일 장들: [어느 시트, 몇째 장, 다음 장, 다음 장이 비치는 만큼]. 열리는 시트의 마지막 장 다음이 도는 시트의 24째 장이라 끊김 없이 이어짐
export function swirlAt(h) {
  const f = Math.max(0, (h - OPEN.wait) * SHEET.fps), n = Math.floor(f), u = f - n; if (n < SHEET.open - 1) return ['open', n, n + 1, u]; if (n < SHEET.open) return ['open', n, n, 0]; return ['loop', n % SHEET.loop, (n + 1) % SHEET.loop, u];
}
export function drawSwirl(ctx, loop, open, h) {
  if (h <= OPEN.wait) return; const [which, a, b, u] = swirlAt(h), im = which === 'open' && open ? open : loop; if (!im) return;
  const { w, h: H, cols } = SHEET, [x, y, W, L] = AT.swirl, one = (n) => ctx.drawImage(im, (n % cols) * w, Math.floor(n / cols) * H, w, H, x, y, W, L); one(a); if (u > 0.02 && a !== b) { ctx.save(); ctx.globalAlpha *= u; one(b); ctx.restore(); } // 다음 장을 겹쳐 비춰 부드럽게
}
const breath = (t) => 0.9 + Math.sin(t * 1.7) * 0.1;
export function drawGateLit(ctx, im, t, on) { if (!im || on <= 0) return; ctx.save(); ctx.globalAlpha *= on * breath(t); ctx.drawImage(im, ...AT.lit); ctx.restore(); } // 돌에 묻는 빛
export function drawGateFloor(ctx, im, t, on) { if (!im || on <= 0) return; ctx.save(); ctx.globalAlpha *= on * breath(t); ctx.drawImage(im, ...AT.floor); ctx.restore(); } // 바닥에 고인 빛
// 다 커지는 순간 빛이 한 번 확 퍼짐. h: 놓은 뒤 지난 초
export function drawPortalBurst(ctx, soft, h) {
  const u = (h - OPEN.wait - OPEN.on * 0.8) / 0.9; if (u <= 0 || u >= 1) return; const r = 20 + 52 * (1 - (1 - u) ** 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.6 * (1 - u) ** 1.5; ctx.drawImage(soft('200,255,150'), MID[0] - r, MID[1] - r, r * 2, r * 2); ctx.restore();
}
