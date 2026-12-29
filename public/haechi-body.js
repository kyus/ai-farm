// 🌳 고목 해치의 몸: 그림 장면(공격·맞기)과, 그림 몇 장을 이어서 휘는 포효. 규칙과 순서는 haechi.js, 여기는 모양만.
// 좌표는 모두 원본 그림(1500×1300) 자리. 발밑(AX, AY)이 게임의 (0, 0), 원본 1px = 게임 K px
import { TAU, clamp, lerp } from './stage-kit.js';

export const HAECHI_ART = { foe: '/assets/props/foe-haechi.webp', summer: '/assets/props/foe-haechi-summer.webp', autumn: '/assets/props/foe-haechi-autumn.webp', winter: '/assets/props/foe-haechi-winter.webp', roar: '/assets/props/haechi-roar.webp', baby: '/assets/props/haechi-baby.webp', root: '/assets/props/haechi-root.webp', rock: '/assets/props/haechi-rock.webp', leaf: '/assets/props/haechi-leaf.webp', ice: '/assets/props/haechi-ice.webp', shell: '/assets/props/haechi-shell.webp' };
export const K = .57, SC = .85, AX = 965, AY = 1230;
// 칸: [시트 x, y, 너비, 높이, 원본에서의 왼쪽 위 x, y]
export const POSE = { idle: [806, 883, 675, 750, 554.1, 404.7], lift: [0, 1660, 758, 713, 455.3, 405.9], p1: [1700, 2376, 699, 608, 541.2, 563.5], p6: [1567, 1660, 858, 686, 377.6, 478.8], i1: [761, 1660, 803, 689, 458.8, 434.1], i2: [1490, 0, 766, 784, 455.3, 323.5], p2: [0, 0, 761, 880, 502.4, 211.8], i3: [0, 2376, 849, 683, 436.5, 442.4], p3: [1484, 883, 766, 747, 481.2, 421.2], i4: [2259, 0, 723, 769, 477.6, 395.3], h1: [764, 0, 723, 835, 543.5, 314.1], h2: [0, 883, 803, 774, 576.5, 378.8], h3: [852, 2376, 845, 626, 542.4, 548.3], h4: [2253, 883, 709, 725, 554.1, 434.1] };
const SUMMER = { idle: [1573, 881, 671, 748, 556.5, 405.9], lift: [0, 1659, 755, 712, 456.5, 405.9], p1: [1698, 2374, 696, 606, 543.2, 564.5], p6: [1562, 1659, 852, 683, 380.0, 480.9], i1: [758, 1659, 801, 688, 460.2, 434.5], i2: [1482, 0, 765, 780, 455.6, 325.3], p2: [0, 0, 755, 878, 504.9, 213.2], i3: [0, 2374, 845, 680, 438.0, 444.0], p3: [805, 881, 765, 750, 482.5, 423.1], i4: [2250, 0, 721, 770, 479.0, 396.0], h1: [758, 0, 721, 832, 544.5, 316.3], h2: [0, 881, 802, 775, 576.6, 378.5], h3: [848, 2374, 847, 627, 542.4, 548.0], h4: [2247, 881, 706, 727, 556.4, 429.9] };
const AUTUMN = { idle: [1581, 881, 673, 748, 555.2, 406.2], lift: [0, 1659, 757, 713, 456.6, 405.1], p1: [1706, 2375, 696, 606, 543.5, 564.3], p6: [1569, 1659, 858, 684, 380.1, 479.8], i1: [760, 1659, 806, 688, 460.2, 434.9], i2: [1493, 0, 766, 781, 455.5, 324.2], p2: [0, 0, 761, 878, 503.7, 212.6], i3: [0, 2375, 850, 681, 437.9, 444.0], p3: [810, 881, 768, 751, 482.7, 422.0], i4: [2262, 0, 722, 769, 477.6, 397.0], h1: [764, 0, 726, 833, 544.8, 315.1], h2: [0, 881, 807, 775, 576.7, 378.6], h3: [853, 2375, 850, 628, 541.4, 546.8], h4: [2257, 881, 711, 728, 552.8, 430.2] };
const WINTER = { idle: [798, 880, 671, 747, 556.8, 407.4], lift: [0, 1657, 755, 712, 456.6, 406.5], p1: [1687, 2372, 696, 610, 543.1, 557.9], p6: [1559, 1657, 849, 683, 380.0, 481.1], i1: [758, 1657, 798, 687, 459.9, 436.2], i2: [1478, 0, 764, 782, 456.6, 324.4], p2: [0, 0, 753, 877, 504.5, 213.9], i3: [0, 2372, 840, 681, 438.0, 443.8], p3: [1472, 880, 763, 746, 483.5, 423.9], i4: [2245, 0, 721, 767, 477.8, 398.1], h1: [756, 0, 719, 832, 544.6, 316.8], h2: [0, 880, 795, 774, 576.7, 378.5], h3: [843, 2372, 841, 630, 542.6, 543.3], h4: [2238, 880, 706, 727, 555.5, 429.7] };
export const LOOK = [[HAECHI_ART.foe, POSE], [HAECHI_ART.summer, SUMMER], [HAECHI_ART.autumn, AUTUMN], [HAECHI_ART.winter, WINTER]]; // 계절마다 몸 그림과 칸 (봄·여름·가을·겨울)
// 작은 얼굴패(차례·표지판): 큰 그림을 그 자리에서 줄이면 자글거려서 얼굴만 한 번 곱게 줄여 둠. 바탕은 계절빛
const FACE_BG = [['#fff3ea', '#f0a9a4'], ['#fbffe0', '#a9cf6c'], ['#fff4d6', '#f0ab52'], ['#f6fcff', '#8fbfe2']], faces = new WeakMap();
export function haechiFace(art, q = 0) {
  if (!art[LOOK[q][0]]) q = 0; const im = art[LOOK[q][0]], [x, y, w, h] = LOOK[q][1].idle; if (!im) return null; if (faces.has(im)) return faces.get(im);
  const k = document.createElement('canvas'), g = k.getContext('2d'), Z = 144, a = h * .345, b = Z * 2; k.width = k.height = Z; const big = document.createElement('canvas'), d = big.getContext('2d'); big.width = big.height = b;
  const bg = g.createRadialGradient(Z * .4, Z * .35, 4, Z / 2, Z / 2, Z * .55); bg.addColorStop(0, FACE_BG[q][0]); bg.addColorStop(1, FACE_BG[q][1]); g.fillStyle = bg; g.fillRect(0, 0, Z, Z);
  d.imageSmoothingQuality = g.imageSmoothingQuality = 'high'; d.drawImage(im, x + w * .268 - a / 2, y + h * .222 - a / 2, a, a, 0, 0, b, b); g.filter = 'brightness(1.22) saturate(1.08)'; g.drawImage(big, 0, 0, Z, Z); faces.set(im, k); return k;
}
const PART = { bell: [2488, 847, 81, 108, 26, 18], idle: [1259, 0, 625, 745, 554.1, 410.6], idleT: [1239, 847, 252, 375, 1051.8, 404.7], b1: [1886, 0, 626, 744, 554.1, 412.9], r1: [613, 847, 624, 676, 555.3, 491.8], r1T: [1767, 847, 251, 374, 1051.8, 405.9], r2: [627, 0, 630, 791, 550.6, 357.6], r2T: [2020, 847, 248, 371, 1057.6, 409.4], r3: [0, 0, 625, 845, 557.6, 295.3], r3T: [2270, 847, 216, 339, 1070.6, 460], r4: [0, 847, 611, 740, 570.6, 417.6], r4T: [1493, 847, 272, 375, 992.9, 410.6] };
const BABY = { b0: [0, 0, 515, 593, 278.7, 186.7], b1: [1697, 0, 503, 656, 174.7, 102.7], b2: [1085, 0, 610, 667, 173.3, 36], b3: [517, 0, 566, 671, 101.3, 26.7] }, BABY_AT = [[566.6, 962.6], [447.8, 962.6], [573.4, 907.9], [480.6, 903.9]];

const io = (p) => p * p * (3 - 2 * p), out = (p) => 1 - (1 - p) ** 3, sin = Math.sin, cos = Math.cos;
export function drawPose(c, im, k, P = POSE) { const [x, y, w, h, ox, oy] = P[k]; c.drawImage(im, x, y, w, h, (ox - AX) * K, (oy - AY) * K, w * K / SC, h * K / SC); }

// ── 표지점: 그림마다 같은 곳(뿔끝·눈·턱·수염·갈기·방울 고리·가슴·등·꼬리)을 짚어 둔 자리. 발은 늘 제자리
const FEET = [795, 1265, 950, 1270, 830, 1180, 960, 1180, 580, 1230, 720, 1225, 652, 1100, 745, 1100, 1160, 1230, 1280, 1230, 1110, 1000, 1240, 1020, 1170, 1100, 990, 1170, 1075, 1170, 870, 1090, 990, 1080, 1230, 880];
const PT = Object.fromEntries(Object.entries({
  idle: [[710, 415, 717, 562, 692, 597, 768, 595, 712, 622, 713, 653, 682, 683, 713, 707, 683, 773, 820, 660, 878, 527, 897, 713, 657, 557, 920, 687, 902, 580], [711, 852, 660, 800, 710, 910, 830, 810, 840, 840, 910, 900, 790, 980, 570, 880, 640, 760, 990, 820, 1080, 710, 1130, 725, 1180, 760, 1090, 800, 1220, 780, 1280, 780, 1090, 630, 1125, 535, 1255, 415, 1305, 480, 1220, 590, 1320, 610, 1330, 680, 1060, 610]],
  r1: [[640, 505, 677, 662, 655, 695, 728, 680, 673, 722, 675, 753, 653, 758, 690, 790, 685, 873, 789, 739, 832, 585, 893, 713, 613, 643, 918, 687, 880, 597], [711, 881, 660, 801, 710, 911, 830, 810, 840, 840, 910, 900, 790, 980, 570, 881, 640, 761, 990, 820, 1080, 710, 1130, 725, 1180, 760, 1090, 800, 1220, 780, 1280, 780, 1090, 630, 1125, 535, 1255, 415, 1305, 480, 1220, 590, 1320, 610, 1330, 680, 1060, 610]],
  r2: [[775, 362, 747, 520, 719, 530, 792, 543, 730, 553, 728, 589, 685, 613, 723, 657, 683, 713, 825, 621, 917, 509, 888, 691, 695, 487, 920, 675, 927, 567], [708, 815, 660, 766, 703, 881, 831, 788, 839, 819, 906, 885, 779, 957, 564, 841, 643, 725, 992, 810, 1081, 707, 1131, 724, 1180, 760, 1088, 797, 1219, 783, 1279, 785, 1095, 627, 1134, 533, 1269, 418, 1316, 486, 1226, 592, 1326, 616, 1333, 687, 1065, 606]],
  r3: [[830, 300, 763, 400, 713, 403, 797, 435, 727, 418, 713, 447, 665, 527, 727, 580, 670, 657, 803, 530, 927, 477, 900, 647, 707, 383, 928, 635, 933, 550], [709, 801, 665, 755, 706, 869, 834, 778, 842, 809, 907, 874, 781, 945, 569, 829, 648, 714, 993, 800, 1085, 709, 1134, 726, 1182, 764, 1091, 799, 1251, 801, 1304, 774, 1071, 726, 1060, 627, 1121, 465, 1194, 500, 1168, 634, 1264, 607, 1304, 664, 1036, 722]],
  r4: [[666, 423, 658, 573, 625, 599, 701, 607, 643, 627, 643, 663, 622, 730, 653, 760, 640, 833, 745, 678, 822, 555, 830, 740, 595, 559, 855, 715, 841, 617], [706, 897, 651, 853, 712, 954, 817, 844, 830, 872, 904, 922, 797, 1013, 573, 941, 627, 817, 973, 836, 1061, 718, 1115, 729, 1170, 761, 1079, 810, 1215, 781, 1272, 767, 1055, 667, 1067, 568, 1163, 422, 1226, 473, 1170, 598, 1271, 594, 1297, 659, 1022, 655]],
}).map(([k, [face, rest]]) => [k, Float32Array.from([...face, ...FEET, ...rest])]));
PT.b1 = PT.idle; // 입 다문 서기: 서기와 자리가 같음
const N = PT.idle.length / 2, BODY = N - 8, TAIL = N - 10, HINGE = 33;
const blend = (a, b, e) => PT[a].map((v, i) => v + (PT[b][i] - v) * e), push = (P, a, b, k) => P.map((v, i) => v + (PT[b][i] - PT[a][i]) * k); // push: a→b 로 가던 방향으로 k 만큼 더

// ── 포효 시간표: [ms, (p) → { s 그림, P 자리, sx, sy, dx }, 빠른 칸인가]
const step2 = (ks, at, e) => { const i = e < at[1] ? 0 : 1, q = (e - at[i]) / (at[i + 1] - at[i]); return { s: ks[i + (q < .5 ? 0 : 1)], P: blend(ks[i], ks[i + 1], q) }; }, go = (a, b, e) => ({ s: e < .5 ? a : b, P: blend(a, b, e) });
function tremble(b, from, p, amp, ms, long) { // 소리치는 동안 턱과 갈기가 떨리며 잦아듦
  const T = TAU * p * ms / 1000, fd = Math.min(1, (1 - p) / .18), P = push(PT[b], from, b, cos(T * 9) * amp * (long ? .8 + .35 * sin(T * 1.6) : 1 - .65 * p) * (.35 + .65 * fd) + (long ? -.05 * sin(T * .9) * fd : 0)), g = (long ? 1.15 : 1 - .5 * p) * fd * Math.min(1, p / .1), jaw = 10 * sin(T * 11.7 + 1) + (long ? 16 * Math.exp(-(((p - .42) / .2) ** 2)) : 0), add = (i, x, y) => { P[i * 2] += x * g; P[i * 2 + 1] += y * g; };
  add(7, 0, jaw); add(6, 0, jaw * .8); add(8, 5 * sin(T * 6), jaw * 1.2); for (let i = 0; i < 4; i++) add(11 + i, 4 * sin(T * 7 + i), 3 * cos(T * 8 + i)); return { s: b, P };
}
const ROAR = [
  [150, (p) => ({ ...go('idle', 'r1', -.1 * io(p)), sy: 1 + .01 * io(p) })],
  [100, (p) => ({ ...go('idle', 'r1', lerp(-.1, 1.08, io(p))), sy: lerp(1.01, .984, io(p)) }), 1], // 휙 내림
  [430, (p) => ({ ...go('idle', 'r1', 1.08 - .05 * sin(Math.PI * p)), sy: lerp(.984, 1.018, io(p)), sx: 1 + .006 * io(p) })], // 숨이 차오름
  [150, (p) => { const o = step2(['r1', 'r2', 'r3'], [0, .6, 1], io(p)); o.P = push(push(o.P, 'idle', 'r1', .08 * (1 - io(p))), 'r2', 'r3', .06 * io(p)); return { ...o, sy: 1.018 + .008 * p, sx: 1.006 - .006 * p }; }, 1], // 터뜨림
  [520, (p) => ({ ...tremble('r3', 'r2', p * .82, .075, 520), sy: 1.026 - .022 * out(p) })], // 하늘로
  [167, (p) => { const o = step2(['r3', 'r2', 'r4'], [0, .45, 1], io(p)); o.P = push(o.P, 'r2', 'r4', .05 * io(p)); return { ...o, dx: -8 * io(p), sy: 1.004 }; }, 1], // 휙 내지름
  [1300, (p) => ({ ...tremble('r4', 'r2', p, .06, 1300, true), dx: -8 - 3 * out(p) - 5 * sin(Math.PI * p), sy: 1.012 - .012 * p })], // 적에게: 숨이 다할 때까지
  [130, (p) => ({ ...go('r4', 'idle', .1 * io(p)), dx: lerp(-11, -10, io(p)) })],
  [100, (p) => ({ ...go('r4', 'idle', lerp(.1, 1.12, io(p))), dx: lerp(-10, 2, io(p)) }), 1], // 입을 탁 다뭄
  [330, (p) => ({ ...go('r4', 'idle', lerp(1.12, 1, out(p))), dx: lerp(2, 0, out(p)) })],
];
export const ROAR_AT = { sky: 680, foe: 1517, shut: 2817, all: ROAR.reduce((n, r) => n + r[0], 0) };
const SMEAR = 9;
export function roarAt(t) { // 이 순간에 겹쳐 그릴 모습들 (빠른 칸은 아홉 순간을 겹쳐 휙 지나감)
  let i = 0; while (i < ROAR.length - 1 && t >= ROAR[i][0]) t -= ROAR[i++][0]; const [ms, f, fast] = ROAR[i], at = (x) => f(clamp(x / ms, 0, 1)); if (!fast) return [at(t)];
  return Array.from({ length: SMEAR }, (_, k) => at(t + k / SMEAR * 11.3));
}

// ── 휘기: 표지점을 옮기면 사이는 얇은 판처럼 매끈하게 따라옴. 무거운 셈(판의 계수)은 처음 한 번만
function solve(A, n, m) { for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; const R = A[i], d = 1 / R[i]; for (let k = i; k < m; k++) R[k] *= d; for (let r = 0; r < n; r++) { const q = A[r][i]; if (r !== i && q) for (let k = i; k < m; k++) A[r][k] -= q * R[k]; } } return A; }
function weights(C, V) { // 점 V 의 새 자리 = 표지점 자리들의 가중합 (V 개 × BODY)
  const U = 500, phi = (dx, dy) => { const r = (dx * dx + dy * dy) / U / U; return r > 0 ? r * Math.log(r) / 2 : 0; }, n = BODY + 3, A = Array.from({ length: n }, (_, i) => { const R = new Float64Array(n + BODY); for (let j = 0; j < n; j++) R[j] = i < BODY && j < BODY ? phi(C[i * 2] - C[j * 2], C[i * 2 + 1] - C[j * 2 + 1]) + (i === j ? 8e-5 : 0) : i < BODY ? [1, C[i * 2] / U, C[i * 2 + 1] / U][j - BODY] : j < BODY ? [1, C[j * 2] / U, C[j * 2 + 1] / U][i - BODY] : 0; if (i < BODY) R[n + i] = 1; return R; });
  solve(A, n, n + BODY); const v = V.length / 2, M = new Float32Array(v * BODY), row = new Float64Array(n);
  for (let k = 0; k < v; k++) { const x = V[k * 2], y = V[k * 2 + 1]; for (let j = 0; j < BODY; j++) row[j] = phi(x - C[j * 2], y - C[j * 2 + 1]); row[BODY] = 1; row[BODY + 1] = x / U; row[BODY + 2] = y / U; for (let i = 0; i < BODY; i++) { let s = 0; for (let j = 0; j < n; j++) s += row[j] * A[j][n + i]; M[k * BODY + i] = s; } } return M;
}
const VS = 'attribute vec2 p,t;uniform vec4 b;uniform vec2 z;varying vec2 v;void main(){v=t*z;gl_Position=vec4((p.x-b.x)*b.z-1.,1.-(p.y-b.y)*b.w,0,1);}', FS = 'precision mediump float;uniform sampler2D s;uniform float a;varying vec2 v;void main(){gl_FragColor=texture2D(s,v)*a;}';
const RX = 420, RY = 160, RW = 1030, RH = 1140, STEP = 27; // 휜 그림을 그려 둘 원본 자리
let rig = null; // 한 번 만들어 두고 다시 씀
function build(im) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) return { im };
  cv.width = Math.round(RW * 1.05); cv.height = Math.round(RH * 1.05); const sh = (k, src) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); return s; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { im }; gl.useProgram(pr);
  const L = Object.fromEntries(['b', 'z', 'a'].map((n) => [n, gl.getUniformLocation(pr, n)])), P = gl.getAttribLocation(pr, 'p'), T = gl.getAttribLocation(pr, 't'); gl.enableVertexAttribArray(P); gl.enableVertexAttribArray(T);
  const tex = (src, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); return t; };
  const sheet = tex(im), one = tex(null, cv.width, cv.height), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, one, 0);
  const buf = (d, k = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(k, b); gl.bufferData(k, d, use); return b; };
  const mesh = (k, C) => { const [x, y, w, h, ox, oy] = PART[k], nx = Math.ceil(w / SC / STEP), ny = Math.ceil(h / SC / STEP), V = [], UV = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { V.push(ox + i / nx * w / SC, oy + j / ny * h / SC); UV.push(x + i / nx * w, y + j / ny * h); if (i < nx && j < ny) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } } return { V: Float32Array.from(V), uv: buf(Float32Array.from(UV)), I: buf(Uint16Array.from(I), gl.ELEMENT_ARRAY_BUFFER), n: I.length, now: new Float32Array(V.length), pos: buf(V.length * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), M: C && weights(C, V) }; };
  const G = {}; for (const k of ['idle', 'b1', 'r1', 'r2', 'r3', 'r4']) G[k] = { body: mesh(k, PT[k]), tail: mesh(k === 'b1' ? 'idleT' : k + 'T') };
  const full = { uv: buf(Float32Array.from([0, 0, 1, 0, 0, 1, 1, 1])), pos: buf(Float32Array.from([-1, 1, 1, 1, -1, -1, 1, -1])) };
  return { im, cv, gl, L, P, T, sheet, one, fb, G, full };
}
function layer(R, m, D) { // 휜 자리에 한 겹
  const { gl, P, T } = R, V = m.now, n = V.length / 2, { sx = 1, sy = 1, dx = 0 } = D; if (m.M) for (let k = 0, q = 0; k < n; k++) { let x = 0, y = 0; for (let i = 0; i < BODY; i++, q++) { const w = m.M[q]; x += w * D.P[i * 2]; y += w * D.P[i * 2 + 1]; } V[k * 2] = x; V[k * 2 + 1] = y; }
  else { // 꼬리: 모양 그대로 옮기고 돌리기만 (표지점에 가장 잘 맞는 자리)
    const A = PT[D.s], B = D.P; let ax = 0, ay = 0, bx = 0, by = 0, u = 0, w = 0, d = 0; const c = N - TAIL; for (let i = TAIL; i < N; i++) { ax += A[i * 2] / c; ay += A[i * 2 + 1] / c; bx += B[i * 2] / c; by += B[i * 2 + 1] / c; } for (let i = TAIL; i < N; i++) { const p = A[i * 2] - ax, q = A[i * 2 + 1] - ay, r = B[i * 2] - bx, s = B[i * 2 + 1] - by; u += p * r + q * s; w += p * s - q * r; d += p * p + q * q; } u /= d; w /= d; for (let k = 0; k < n; k++) { const p = m.V[k * 2] - ax, q = m.V[k * 2 + 1] - ay; V[k * 2] = bx + u * p - w * q; V[k * 2 + 1] = by + w * p + u * q; }
  }
  for (let k = 0; k < n; k++) { V[k * 2] = (V[k * 2] - AX) * sx + AX + dx / K; V[k * 2 + 1] = (V[k * 2 + 1] - AY) * sy + AY; }
  gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V); gl.vertexAttribPointer(P, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, m.uv); gl.vertexAttribPointer(T, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.I); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
}
export function drawBent(c, im, list) { // list: 겹칠 모습들 (w: 무게, 없으면 똑같이)
  if (rig?.im !== im || rig.gl?.isContextLost()) rig = build(im); const R = rig, { gl, L } = R; if (!gl) { const d = list[list.length >> 1]; for (const k of [(d.s === 'b1' ? 'idle' : d.s) + 'T', d.s]) { const [x, y, w, h, ox, oy] = PART[k]; c.drawImage(im, x, y, w, h, (ox - AX) * K, (oy - AY) * K, w * K / SC, h * K / SC); } return; } // 그래픽 칩을 못 쓰는 곳: 휘지 않고 그림만 바꿈
  const mesh = () => { gl.uniform4f(L.b, RX, RY, 2 / RW, 2 / RH); gl.uniform2f(L.z, 1 / im.width, 1 / im.height); gl.uniform1f(L.a, 1); gl.bindTexture(gl.TEXTURE_2D, R.sheet); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }, body = (d) => { layer(R, R.G[d.s].tail, d); layer(R, R.G[d.s].body, d); };
  gl.viewport(0, 0, R.cv.width, R.cv.height); gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
  if (list.length === 1) { mesh(); body(list[0]); } else for (const d of list) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fb); gl.clear(gl.COLOR_BUFFER_BIT); mesh(); body(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.uniform4f(L.b, -1, -1, 1, 1); gl.uniform2f(L.z, 1, 1); gl.uniform1f(L.a, d.w ?? 1 / list.length); gl.bindTexture(gl.TEXTURE_2D, R.one); gl.blendFunc(gl.ONE, gl.ONE); gl.bindBuffer(gl.ARRAY_BUFFER, R.full.pos); gl.vertexAttribPointer(R.P, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, R.full.uv); gl.vertexAttribPointer(R.T, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  c.drawImage(R.cv, (RX - AX) * K, (RY - AY) * K, RW * K, RH * K);
}
export const hinge = ({ P, sx = 1, sy = 1, dx = 0 }) => [(P[HINGE * 2] - AX) * K * sx + dx, (P[HINGE * 2 + 1] - AY) * K * sy];
export function drawBell(c, im, x, y, th, big = 1) { const [sx, sy, w, h, ox, oy] = PART.bell; c.save(); c.translate(x, y); c.rotate(th); c.scale(K * big, K * big); c.drawImage(im, sx, sy, w, h, ox - 71, oy - 32, w, h); c.restore(); } // 고리를 축으로 흔들림
export const nodded = (n) => { const P = PT.idle.slice(); for (let i = 0; i < N; i++) { const w = clamp((790 - P[i * 2 + 1]) / 130, 0, 1) * clamp((960 - P[i * 2]) / 130, 0, 1) * n; P[i * 2] += w * .25; P[i * 2 + 1] += w; } return P; }; // 고개만 n 만큼 숙임
export const spot = (P, i) => [(P[i * 2] - AX) * K, (P[i * 2 + 1] - AY) * K];

// ── 아기 해치: 뿅 0 · 웃음 참기 1 · 엄지 척 2 · 쌍따봉 3
export const BK = .2637;
export function drawBaby(c, im, k, { x = 0, y = 0, sx = 1, sy = 1, rot = 0 } = {}) { const [a, b, w, h, ox, oy] = BABY['b' + k], [px, py] = BABY_AT[k]; c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.drawImage(im, a, b, w, h, (ox - px) * BK, (oy - py) * BK, w * BK / .75, h * BK / .75); c.restore(); }
export const babySpot = (k, px, py, { x = 0, y = 0, sx = 1, sy = 1, rot = 0 }) => { const X = (px * 2048 / 1500 - BABY_AT[k][0]) * BK * sx, Y = (py * 2048 / 1500 - BABY_AT[k][1]) * BK * sy; return [x + X * cos(rot) - Y * sin(rot), y + X * sin(rot) + Y * cos(rot)]; }; // 엄지 끝처럼 그림 위의 한 점
