// 🖼️ 화면을 그리는 데 드는 일을 셈: 장식·벤 숲이 많이 쌓인 농장을 가짜 캔버스로 그려 보고, 쓸데없이 다시 만들거나 몰아서 하면 실패
//   시간은 컴퓨터마다 달라서 횟수를 셈. 실패하면 한도(LIMIT)를 올리기 전에, 만든 것을 저장해 두거나(장면마다 새로 만들지 않기) 나눠서(scene.js 의 spare) 할 수 있는지 먼저 볼 것
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PUB = new URL(process.env.DRAW_COST_PUBLIC || '../public/', import.meta.url), file = (src) => new URL('.' + src.split('?')[0], PUB);
const LIMIT = { // 2027-01 에 잰 값에 여유를 20~40% 둔 것
  still: { canvas: 0, read: 0, unpack: 0, add: 3200, calls: 6600, clip: 50 }, // 가만히 둔 화면 한 장
  zoom: { canvas: 14, read: 4, unpack: 7, add: 3200 },                       // 처음 축소하는 동안의 한 장 (unpack 은 백만 점)
};

// ---- 세는 것: 새 캔버스 · 그림에서 점 읽기 · 그림 파일을 그 자리에서 풀기 · 목록에 담기 · 그리기 명령
const N = { canvas: 0, read: 0, unpack: 0, add: 0, calls: 0, clip: 0 }, who = {}; let clock = 1000, on = false, trace = false;
const mark = (k, n = 1) => { if (!on) return; N[k] += n; if (trace) { const w = new Error().stack.split('\n').slice(3, 9).map((l) => l.trim().split(' ')[1]?.replace(/^.*\./, '')).filter((x) => x && !/^(mark|Object|Proxy)/.test(x)).slice(0, 3).join('<'); (who[k] ||= {})[w] = (who[k][w] || 0) + n; } };
const zeros = new Uint8ClampedArray(4e7), data = (w, h) => ({ data: zeros.subarray(0, Math.round(w) * Math.round(h) * 4), width: w, height: h });
class HTMLImageElement {
  set src(v) { this._s = v; const [w, h] = size(v); this.naturalWidth = this.width = w; this.naturalHeight = this.height = h; this.complete = true; } get src() { return this._s; }
  async decode() {} addEventListener() {}
}
const sizes = new Map(); function size(src) {
  if (sizes.has(src)) return sizes.get(src); let r = [64, 64];
  try {
    const b = fs.readFileSync(file(src)), t = b.toString('latin1', 12, 16);
    if (src.includes('.svg')) { const m = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(b.toString('utf8')); if (m) r = [Math.ceil(m[1]), Math.ceil(m[2])]; }
    else if (t === 'VP8X') r = [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    else if (t === 'VP8L') { const v = b.readUInt32LE(21); r = [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
    else if (t === 'VP8 ') r = [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  } catch {} sizes.set(src, r); return r;
}
const grad = { addColorStop() {} };
function context(canvas) {
  const st = { canvas, globalAlpha: 1, imageSmoothingQuality: 'low', font: '' }, T = { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 };
  const own = { getTransform: () => ({ ...T }), measureText: (s) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 6, actualBoundingBoxDescent: 2 }), createLinearGradient: () => grad, createRadialGradient: () => grad, createConicGradient: () => grad, createPattern: () => ({ setTransform() {} }), isPointInPath: () => false,
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.round(w) * Math.round(h) * 4), width: w, height: h }), getImageData: (x, y, w, h) => { mark('read'); return data(w, h); }, clip: () => { mark('calls'); mark('clip'); }, drawImage: (im) => { mark('calls'); if (im instanceof HTMLImageElement) mark('unpack', (im.width * im.height) / 1e6); } }, noop = () => { mark('calls'); };
  return new Proxy(st, { get: (o, k) => (k in o ? o[k] : own[k] || noop), set: (o, k, v) => { o[k] = v; return true; } });
}
const node = (tag) => { const e = { tagName: tag, style: new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) }), dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, children: [], append() {}, prepend() {}, appendChild() {}, remove() {}, addEventListener() {}, setAttribute() {}, querySelector: () => node('i'), querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 1512, height: 860 }), width: 300, height: 150, clientWidth: 1512, clientHeight: 860 }; if (tag === 'canvas') { let c; e.getContext = () => (c ||= context(e)); } return e; };
Object.assign(globalThis, { HTMLImageElement, Image: HTMLImageElement, Path2D: class { constructor() { return new Proxy(this, { get: () => () => {} }); } }, location: new URL('http://localhost/?hour=12&weather=clear'), localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), ResizeObserver: class { observe() {} },
  document: { createElement: (t) => { if (t === 'canvas') mark('canvas'); return node(t); }, hidden: false, addEventListener() {}, querySelector: () => null, getElementById: () => null, body: node('body'), documentElement: node('html'), fonts: { load: async () => {}, ready: Promise.resolve() } },
  createImageBitmap: async (b) => ({ width: b.w || 64, height: b.h || 64, close() {} }), fetch: async (u) => { const [w, h] = /webp/.test(u) ? size(u) : [0, 0]; return { json: async () => JSON.parse(fs.readFileSync(file(u), 'utf8')), blob: async () => ({ w, h }) }; } });
globalThis.window = Object.assign(globalThis.window || {}, { addEventListener() {}, devicePixelRatio: 2, innerWidth: 1512, innerHeight: 860, matchMedia: globalThis.matchMedia });
performance.now = () => clock; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const add = Set.prototype.add, put = Map.prototype.set; Set.prototype.add = function (v) { if (on) mark('add'); return add.call(this, v); }; Map.prototype.set = function (k, v) { if (on) mark('add'); return put.call(this, k, v); };

// ---- 많이 쌓인 농장: 장식을 종류마다 놓고, 숲 2만 칸을 베고, 바닥을 깔고, 온실 셋
//      (뺀 것: 돌문은 따로 여는 것, 수사슴·부엉이는 세계수에 살아 땅에 놓지 않음)
async function farm() {
  const { Game, DECOR } = await import('../src/game.js'), g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-draw-')), 'save.json')), s = g.state;
  for (let i = -70; i < 90; i++) for (let j = -60; j < 65; j++) s.cleared[`${i},${j}`] = 1;
  let uid = 1, i = -24, j = -6; s.decor = [];
  for (let round = 0; round < 2; round++) for (const d of DECOR) { if (d.ground || ['spirit-gate', 'tree-stag', 'tree-owl'].includes(d.id)) continue; const n = d.foot || 1; if (i + n > 44) { i = -24; j += 3; } s.decor.push({ uid: uid++, id: d.id, i, j, flip: uid % 3 === 0 }); i += n + 1; if (j > 52) break; }
  for (let k = 0; k < 1300; k++) s.ground[`${-30 + (k % 60)},${-30 + Math.floor(k / 60)}`] = ['stone', 'dirt', 'water'][k % 3];
  s.greenhouses = [0, 1, 2]; s.season = 'summer';
  return JSON.parse(JSON.stringify({ ...g.view(), cleared: s.cleared, ground: s.ground, decor: s.decor, greenhouses: s.greenhouses }));
}
const { Scene } = await import(new URL('scene.js', PUB));
let sc; async function open() {
  if (sc) return sc; const canvas = node('canvas'); canvas.width = 3024; canvas.height = 1720; sc = new Scene(canvas, { floatLayer: node('div') });
  sc.setState(await farm()); await sc.load(); sc.resize?.(2); return sc;
}
const frame = () => { clock += 1000 / 60; for (const k in N) N[k] = 0; on = true; try { sc.frame(1 / 60); } finally { on = false; } return { ...N }; };
const rest = () => new Promise((r) => setImmediate(r)), run = async (n, each) => { const out = []; for (let k = 0; k < n; k++) { each?.(k / (n - 1)); out.push(frame()); if (k % 5 === 0) await rest(); } return out; };
const most = (list, k) => Math.max(...list.map((f) => f[k])), check = (list, lim, what) => { const got = Object.fromEntries(Object.keys(lim).map((k) => [k, +most(list, k).toFixed(1)])); if (process.env.DRAW_COST) console.log(what, got, process.env.DRAW_COST === '2' ? Object.entries(who).map(([k, v]) => `\n  ${k}: ` + Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, n]) => `${w} ${n.toFixed(1)}`).join(' · ')).join('') : ''); for (const k in lim) assert.ok(got[k] <= lim[k], `${what}: 한 장에 ${NAME[k]} ${got[k]} (한도 ${lim[k]})`); };
const NAME = { canvas: '새 캔버스', read: '그림에서 점 읽기', unpack: '그 자리에서 푼 그림(백만 점)', add: '목록에 담기', calls: '그리기 명령', clip: '오려 그리기' };

test('처음 축소할 때 무거운 일을 한 장면에 몰아서 하지 않음', async () => {
  await open(); sc.zoomAt(1.5 / sc.cam.z); await run(240); trace = process.env.DRAW_COST === '2';
  const z0 = sc.cam.z, list = await run(54, (u) => sc.zoomAt((z0 * (0.5 / z0) ** u) / sc.cam.z)); trace = false; check(list, LIMIT.zoom, '축소하는 동안');
});
test('가만히 둔 화면은 그림을 새로 만들거나 읽지 않고, 그리기 명령 수도 한도 안', async () => {
  await open(); for (let k = 0; k < 30 && (sc.rasterJob || k < 4); k++) await run(40); // 확대·축소 뒤 그림을 다시 만드는 일이 끝날 때까지
  for (const k in who) delete who[k]; trace = process.env.DRAW_COST === '2'; const list = await run(60); trace = false; check(list, LIMIT.still, '가만히 둔 화면');
});
