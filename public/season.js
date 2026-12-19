// 계절: 실제 날짜(이 컴퓨터 시간)로 봄 3~5월 · 여름 6~8월 · 가을 9~11월 · 겨울 12~2월.
// 그림을 계절마다 새로 그리지 않고 코드로 바꿈:
//   가을 — 잎 나무·덤불을 주황·노랑·빨강 색조로, 풀밭을 누렇게, 낙엽이 날림
//   겨울 — 그림 윗면에 눈(snowCap), 지붕 색 덩어리를 눈 지붕으로(snowRoof), 바닥에 눈·물은 얼음(snowTile), 눈이 내림
// 정하기: 주소 ?season=spring|summer|autumn|winter (개발용 미리보기) > 서버가 알려 준 계절(소원 우물 계절 소원 포함) > 날짜

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_INFO = {
  spring: { icon: '🌸', name: '봄' },
  summer: { icon: '☀️', name: '여름' },
  autumn: { icon: '🍂', name: '가을' },
  winter: { icon: '❄️', name: '겨울' },
};

export function seasonOfDate(d = new Date()) {
  const m = d.getMonth() + 1;
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}
// serverSeason: 서버 view 의 season (없으면 날짜대로)
export function currentSeason(serverSeason = null, now = new Date()) {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('season') : null;
  if (SEASONS.includes(q)) return q;
  return SEASONS.includes(serverSeason) ? serverSeason : seasonOfDate(now);
}

// ---------- 나무 색조 ----------
const LEAFY = (v) => v.img === 'round' || v.img === 'bush';
const AUTUMN_TINTS = ['hue-rotate(-62deg) saturate(1.35) brightness(1.05)', 'hue-rotate(-38deg) saturate(1.3) brightness(1.1)', 'hue-rotate(-80deg) saturate(1.45) brightness(.96)'];
const nameHash = (s) => [...s].reduce((a, ch) => a + ch.charCodeAt(0), 0);
// 나무 그림을 래스터화할 때 줄 필터 (이미 색이 정해진 나무 — 주황·노랑 나무 장식 — 는 가을엔 그대로)
export function treeFilter(season, name, v) {
  if (season === 'autumn' && LEAFY(v) && !v.filter) return AUTUMN_TINTS[nameHash(name.replace(/@\d+$/, '')) % 3];
  if (season === 'spring' && LEAFY(v) && !v.filter) return 'hue-rotate(-10deg) saturate(1.05) brightness(1.08)'; // 연둣빛 새잎
  if (season === 'summer' && LEAFY(v) && !v.filter) return 'saturate(1.22) brightness(1.02)'; // 짙은 여름 잎
  if (season === 'winter' && LEAFY(v)) return 'saturate(.42) brightness(1.12) hue-rotate(12deg)'; // 서리 내린 잎
  if (season === 'winter' && v.img === 'pine') return 'saturate(.8) brightness(1.04)';
  return '';
}
// 계절에 따라 다른 그림으로 바꿀 나무 (IMG_TREES 키, 없으면 null)
//   겨울: 둥근 잎 나무 → 앙상한 나무·눈 덮인 잎 나무 (이름마다 섞음), 덤불 → 겨울 덤불, 사과·벚꽃나무 → 앙상한 나무
//   봄: 숲의 둥근 나무 넷 중 하나는 벚꽃나무
export function seasonTreeArt(season, name, v) {
  const base = name.replace(/@\d+$/, '');
  if (season === 'winter') {
    if (v.img === 'bush') return 'bush-winter';
    if (v.img === 'tree-apple' || v.img === 'tree-cherry') return 'tree-winter-bare';
    if (v.img === 'round') return nameHash(base) % 5 < 3 ? 'tree-winter-bare' : 'tree-winter-snow';
  }
  if (season === 'spring' && /^tree-round-\d+$/.test(name) && nameHash(name) % 4 === 0) return 'tree-cherry';
  return null;
}
export const winterTreeArt = (season, name, v) => (season === 'winter' ? seasonTreeArt(season, name, v) : null);

// 벚꽃나무 잎 색: 분홍 꽃 픽셀만 골라 여름엔 초록 잎, 가을엔 주황·빨강 단풍으로 (줄기 갈색·명암은 그대로)
export function recolorBlossom(img, season) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const im = cx.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    let h = mx === mn ? 0 : mx === r ? ((g - b) / (mx - mn)) * 60 : mx === g ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - g) / (mx - mn)) * 60;
    if (h < 0) h += 360;
    // 분홍·자주(꽃과 꽃 외곽선), 그리고 꽃의 밝은 부분(거의 흰 연분홍)까지
    // 그림자 쪽 연보라(220~285도), 햇빛 받은 살구빛(밝은 6~35도 — 줄기 갈색은 어두워서 빠짐)도 꽃
    const pink = (h >= 285 || h <= 6) && sat > 0.08, pale = mx > 0.82 && sat < 0.12 && (h >= 270 || h <= 30 || mx === mn);
    const lilac = h >= 215 && h < 285 && sat > 0.05, peach = h > 6 && h <= 35 && mx > 0.74 && sat > 0.12;
    if (!pink && !pale && !lilac && !peach) continue;
    const p = i / 4, x = p % W, y = (p - x) / W;
    let H, S, V;
    if (season === 'summer') { H = 100 + ((h + 60) % 360 - 30) * 0.15; S = Math.min(0.85, Math.max(0.42, 0.32 + sat * 1.2)); V = mx * 0.7; }
    else { H = 10 + 26 * (0.5 + 0.5 * Math.sin(x * 0.013 + y * 0.009)); S = Math.min(0.92, Math.max(0.55, 0.5 + sat)); V = Math.min(1, mx * 0.9); }
    const f = (n) => { const k = (n + H / 60) % 6; return V - V * S * Math.max(0, Math.min(k, 4 - k, 1)); };
    d[i] = f(5) * 255; d[i + 1] = f(3) * 255; d[i + 2] = f(1) * 255;
  }
  cx.putImageData(im, 0, 0);
  return c;
}
// 🌳 세계수 잎만 계절 색으로 (줄기·등불·뿌리 밑 풀밭은 그대로): 그림 위쪽 top 비율 안의 초록 픽셀만.
// 봄: 연둣빛 새잎 · 가을: 주황~다홍 단풍 · 겨울: 서리 내린 잿빛 잎 (그 위에 눈은 winterImage 가 얹음 — 겨울은 top 1 로 밑동 풀밭까지). 여름은 원본
export function recolorLeaves(img, season, top = 0.48) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const im = cx.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width, y1 = c.height * top;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const p = i / 4, x = p % W, y = (p - x) / W;
    if (y > y1) break;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    if (mx === mn || sat < 0.16) continue;
    let h = mx === r ? ((g - b) / (mx - mn)) * 60 : mx === g ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - g) / (mx - mn)) * 60;
    if (h < 0) h += 360;
    if (h < 55 || h > 175) continue;
    // 둥근 얼룩 무늬 (줄무늬가 아니게 두 겹 곱)
    const n = 0.5 + 0.25 * (Math.sin(x * 0.09) * Math.sin(y * 0.11) + Math.sin(x * 0.05 + y * 0.07 + 1.3) * Math.sin(y * 0.06 - x * 0.03));
    let H, S, V;
    if (season === 'spring') { H = h - 12; S = sat * 0.9; V = Math.min(1, mx * 1.1 + 0.02); } // 연둣빛 새잎 (분홍은 흩날리는 꽃잎으로만)
    else if (season === 'autumn') { H = 8 + 36 * n; S = Math.min(0.92, Math.max(0.5, 0.45 + sat)); V = Math.min(1, mx * 1.02); }
    else { H = 150; S = sat * 0.4; V = mx * 0.82; } // 겨울: 짙은 상록 잎 + 잎 덩어리마다 볕 받는 밝은 윗면에 눈이 소복이
    const hsv = (H, S, V) => [5, 3, 1].map((k0) => { const k = (k0 + H / 60) % 6; return (V - V * S * Math.max(0, Math.min(k, 4 - k, 1))) * 255; });
    const c0 = hsv(H, S, V);
    if (season === 'winter') { let w = Math.max(0, Math.min(1, (mx - 0.5) / 0.14)); w = w * w * (3 - 2 * w); const sv = 0.9 + 0.1 * Math.min(1, (mx - 0.5) / 0.3); const sn = [sv * 236, sv * 244, sv * 255]; for (let q = 0; q < 3; q++) c0[q] += (sn[q] - c0[q]) * w; }
    d[i] = c0[0]; d[i + 1] = c0[1]; d[i + 2] = c0[2];
  }
  cx.putImageData(im, 0, 0);
  return c;
}
const GRASS = { spring: 'hue-rotate(-10deg) saturate(1.05) brightness(1.07)', summer: 'saturate(1.2)', autumn: 'hue-rotate(-28deg) saturate(1.05) brightness(1.02)' };
export const grassFilter = (season, name) => (/^grass/.test(name) && GRASS[season]) || '';
// 꽃 핀 풀밭 칸 비율 (봄엔 많이)
export const flowerRate = (season) => (season === 'spring' ? 0.22 : season === 'winter' ? 0 : 0.08);

// ---------- 겨울 그림 만들기 (원본 그림마다 한 번, 원본 해상도에서) ----------
// k: 원본 px / 논리 px (눈 두께를 논리 px 로 맞추려고)
// name: 원본 그림 키 (지붕 자리를 직접 적어 둔 그림인지 보려고)
export function winterImage(img, k, { roof = false, mult = 1, name = '', top = false } = {}) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  if (ROOF_POLYS[name]) snowRoofPoly(c, ROOF_POLYS[name]);
  else if (roof) snowRoof(c, k, roof === 'all');
  if (ROOF_TINT[name]) snowRoofTint(c, ROOF_TINT[name]);
  if (top) snowTop(c, k, mult, top === 'smooth'); else snowCap(c, k, mult);
  return c;
}

// 단순한 눈 덮개: 세로줄마다 그림의 맨 윗점부터 아래로 눈. 생울타리(잎 가장자리가 흐릿해 윗면 찾기가 안 됨)·
// 흰 말뚝 울타리(뾰족한 끝마다 눈 모자, 아랫단 푸른 그늘로 흰 나무와 구별)처럼 위가 다 하늘인 그림에
function snowTop(c, k, mult = 1, smoothOn = false) {
  const W = c.width, H = c.height;
  const cx = c.getContext('2d', { willReadFrequently: true });
  const im = cx.getImageData(0, 0, W, H), d = im.data;
  const T = Math.max(2, 2.3 * k * mult), h = Math.max(1, Math.round(0.4 * k));
  const top = new Int32Array(W).fill(-1);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] >= 140) { top[x] = y; break; }
  // smoothOn(생울타리·돌담): 눈 아랫선을 맨 윗점을 넓게 고른 매끈한 선으로 — 잎·돌의 울퉁불퉁함을 줄마다 따라가면
  // 줄마다 길이가 달라 고드름 같은 세로 줄이 됨. 고른 선이 가파른 곳(양 끝 옆면)은 얇게
  const R = Math.max(2, Math.round(1.2 * k)), sm = new Float32Array(W).fill(-1);
  if (smoothOn) for (let x = 0; x < W; x++) {
    let sum = 0, n = 0;
    for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx++) if (top[xx] >= 0) { sum += top[xx]; n++; }
    if (n) sm[x] = sum / n;
  }
  for (let x = 0; x < W; x++) {
    const y = top[x];
    if (y < 0) continue;
    const wave = 0.8 + 0.2 * Math.sin((x / k) * 0.9) + 0.08 * Math.sin((x / k) * 2.1);
    let y0 = y, bot;
    if (smoothOn) {
      const l = sm[Math.max(0, x - h)], r = sm[Math.min(W - 1, x + h)];
      const slope = l < 0 || r < 0 ? 3 : Math.abs(r - l) / (2 * h);
      const f = slope < 0.8 ? 1 : slope < 2 ? 1 - (slope - 0.8) * 0.55 : 0.34;
      bot = sm[x] + T * f * wave;
      if (bot <= y + 1) continue;
    } else {
      // 옆 세로줄의 맨 윗점과 많이 차이 나면(말뚝의 옆면·뾰족한 끝 비탈) 얇게
      const l = top[Math.max(0, x - h)], r = top[Math.min(W - 1, x + h)];
      const steep = Math.max(l < 0 ? 99 : Math.abs(l - y), r < 0 ? 99 : Math.abs(r - y)) / h;
      bot = y + T * (steep > 3 ? 0.35 : steep > 1.5 ? 0.65 : 1) * wave;
    }
    const t = bot - y0;
    for (let py = y0; py < Math.min(H, bot); py++) {
      const i = (py * W + x) * 4;
      if (d[i + 3] < 100) { if (smoothOn) continue; break; } // 잎 사이 작은 구멍은 건너뜀 (멈추면 그 줄만 초록 줄로 남음)
      const u = (py - y0) / t, sh = u > 0.7 ? [196, 214, 236] : [250, 252, 255], m = u > 0.9 ? 0.8 : 0.95;
      d[i] += (sh[0] - d[i]) * m; d[i + 1] += (sh[1] - d[i + 1]) * m; d[i + 2] += (sh[2] - d[i + 2]) * m;
    }
  }
  cx.putImageData(im, 0, 0);
}

// 지붕 색으로 찾기 어려운 그림(공방: 가게 안 잼 솥·빵·차양이 지붕과 같은 색, 치즈 공방은 노란 지붕)은 지붕 자리를 대강 적어 두고,
// 그림을 진한 외곽선으로 나눈 칸(기와 한 장·물결 띠 한 조각…) 중 대부분이 그 안에 드는 칸만 지붕으로 침 → 눈 경계가 실제 외곽선에 딱 붙음.
// 원본 px 좌표. polys: 지붕 면(처마 쪽은 기와 끝과 아래 띠 사이, 위·옆은 바깥이 투명이라 넉넉히), minus: 지붕 위 간판·굴뚝
const RIDGE_CAP = [[172, 138], [214, 128], [232, 182], [212, 196], [186, 170]]; // 앞 박공 꼭대기 주황 용마루 조각
const WORKSHOP_ROOF = [
  // 오른쪽 큰 지붕 면
  [[176, 96], [345, 22], [512, 210], [462, 262], [402, 292], [332, 318], [275, 352], [240, 252], [205, 155]],
  // 앞 박공 위 둥근 지붕 띠
  [[24, 240], [52, 190], [106, 140], [158, 110], [196, 100], [206, 134], [168, 148], [124, 174], [86, 208], [56, 250]],
  RIDGE_CAP,
];
// 치즈 공방은 처마 아래 체크무늬 띠가 바로 붙어 있어 처마선을 그림에 맞춰 따로
const CHEESE_ROOF = [
  [[176, 96], [345, 22], [512, 205], [505, 212], [472, 240], [425, 266], [375, 294], [325, 316], [287, 334], [262, 345], [240, 252], [205, 155]],
  [[22, 232], [52, 190], [106, 140], [158, 110], [196, 100], [206, 128], [168, 140], [124, 164], [90, 198], [60, 218], [30, 234]],
  RIDGE_CAP,
];
const PAVILION_ROOF = [[6, 176], [182, 66], [218, 66], [394, 176], [392, 192], [340, 210], [270, 236], [205, 256], [195, 256], [130, 236], [60, 210], [8, 194]];
const CHIMNEY = [[336, 78], [418, 78], [414, 118], [402, 226], [354, 230], [342, 118]];
const ROOF_POLYS = {
  'img-tree-jam-workshop': { polys: WORKSHOP_ROOF, minus: [[[200, 8], [306, 8], [306, 100], [290, 128], [222, 130], [200, 100]], CHIMNEY] },
  'img-tree-bakery': { polys: WORKSHOP_ROOF, minus: [[[175, 0], [332, 0], [332, 100], [300, 138], [215, 140], [185, 105]], CHIMNEY] },
  'img-tree-cheese-workshop': { polys: CHEESE_ROOF, minus: [[[192, 0], [332, 0], [332, 80], [300, 108], [230, 108], [195, 80]], CHIMNEY] },
  // 🏮 등불 정자: 네모 기와 지붕 (꼭대기 장식·나무 마개는 빼고, 처마 아래 나무 띠·등불은 밖). 밤 그림도 같은 자리
  ...Object.fromEntries(['', '-lit'].map((v) => [`img-tree-lantern-pavilion${v}`, { polys: [PAVILION_ROOF], minus: [] }])),
  // 햇빛 온실: 오른쪽 유리 지붕 면 (용마루 → 뒤 꼭대기 → 처마 → 앞 서까래). 3은 덩굴 때문에 그림이 9px 오른쪽으로
  ...Object.fromEntries([1, 2, 3].map((n) => {
    const dx = n === 3 ? 9 : 0;
    return [`img-tree-greenhouse-${n}`, { polys: [[[68 + dx, 88], [207 + dx, 24], [278 + dx, 138], [137 + dx, 207]]], minus: [] }];
  })),
};
// 자동 지붕 찾기가 놓치는 자리: 금빛 살 사이 좁은 기와 면(세로로 길쭉해 덧창처럼 걸러짐)이 있는 원뿔 지붕 등.
// 적어 둔 자리 안의 기와 색만 눈으로 (살·장식은 그대로). 원본 px 좌표
const ROOF_TINT = {
  'img-house-3': [[[385, 95], [303, 200], [350, 224], [390, 231], [434, 224], [467, 203]]], // 🛏️ 다락방 원뿔 지붕
};
function snowRoofTint(c, polys) {
  const W = c.width, H = c.height, N = W * H;
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const g = m.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  for (const poly of polys) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  const ma = g.getImageData(0, 0, W, H).data, M = new Uint8Array(N);
  for (let p = 0; p < N; p++) M[p] = ma[p * 4 + 3] > 127 ? 1 : 0;
  const cx = c.getContext('2d', { willReadFrequently: true });
  const im = cx.getImageData(0, 0, W, H), d = im.data, roof = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    const i = p * 4; if (!M[p] || d[i + 3] < 160) continue;
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0;
    let h = 0;
    if (mx > mn) h = mx === r ? ((gg - b) / (mx - mn)) * 60 : mx === gg ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - gg) / (mx - mn)) * 60;
    if (h < 0) h += 360;
    if ((h <= 26 || h >= 345) && sat > 0.45 && mx > 0.4) roof[p] = 1;
  }
  const near = morph(roof, W, H, 2, true), inner = morph(M, W, H, 4, false); // 기와 사이 진한 선 (바깥 외곽선은 그대로)
  for (let p = 0; p < N; p++) {
    const i = p * 4; if (!M[p] || d[i + 3] < 160) continue;
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    if (roof[p]) { const v = Math.max(0, Math.min(1, l * 1.5 - 0.25)); d[i] = 192 + 61 * v; d[i + 1] = 208 + 46 * v; d[i + 2] = 230 + 25 * v; }
    else if (near[p] && inner[p] && l < 0.36) { d[i] = 150; d[i + 1] = 168; d[i + 2] = 194; }
  }
  cx.putImageData(im, 0, 0);
}
// 정사각 창(반지름 r) 최대(grow)·최소 거르기, 가로·세로 따로 (0/1 배열)
function morph(src, W, H, r, grow) {
  const tmp = new Uint8Array(W * H), out = new Uint8Array(W * H), hit = grow ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 1 - hit;
    for (let dx = -r; dx <= r && v !== hit; dx++) { const xx = x + dx; if (xx >= 0 && xx < W && src[y * W + xx] === hit) v = hit; else if ((xx < 0 || xx >= W) && !grow) v = 0; }
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 1 - hit;
    for (let dy = -r; dy <= r && v !== hit; dy++) { const yy = y + dy; if (yy >= 0 && yy < H && tmp[yy * W + x] === hit) v = hit; else if ((yy < 0 || yy >= H) && !grow) v = 0; }
    out[y * W + x] = v;
  }
  return out;
}
function snowRoofPoly(c, spec) {
  const W = c.width, H = c.height, N = W * H;
  // 적어 둔 지붕 자리 (P), 그 12px 안쪽 (Pi: 그늘진 기와도 지붕으로)
  const m = document.createElement('canvas'); m.width = W; m.height = H;
  const g = m.getContext('2d', { willReadFrequently: true });
  const path = (poly) => { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  g.fillStyle = '#000';
  for (const poly of spec.polys) { path(poly); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  for (const poly of spec.minus) { path(poly); g.fill(); }
  const pa = g.getImageData(0, 0, W, H).data, P = new Uint8Array(N);
  for (let p = 0; p < N; p++) P[p] = pa[p * 4 + 3] > 127 ? 1 : 0;
  const Pi = morph(P, W, H, 12, false);
  const cx = c.getContext('2d', { willReadFrequently: true });
  const im = cx.getImageData(0, 0, W, H), d = im.data;
  const lum = (p) => (d[p * 4] * 0.3 + d[p * 4 + 1] * 0.59 + d[p * 4 + 2] * 0.11) / 255;
  // 진한 선이 아닌 칸을 4방향으로 이어 칸마다 번호 → 칸의 60% 이상이 지붕 자리 안이면 지붕
  const lab = new Int32Array(N).fill(-1), q = new Int32Array(N), keep = [];
  let n = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (lab[p0] >= 0 || d[p0 * 4 + 3] <= 100 || lum(p0) < 0.33) continue;
    let qh = 0, qt = 0, tot = 0, ins = 0;
    q[qt++] = p0; lab[p0] = n;
    while (qh < qt) {
      const p = q[qh++], x = p % W;
      tot++; ins += P[p];
      for (const pp of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (pp < 0 || pp >= N || lab[pp] >= 0 || d[pp * 4 + 3] <= 100 || lum(pp) < 0.33) continue;
        lab[pp] = n; q[qt++] = pp;
      }
    }
    keep[n++] = ins / tot >= 0.6;
  }
  let M = new Uint8Array(N);
  for (let p = 0; p < N; p++) M[p] = lab[p] >= 0 && keep[lab[p]] ? 1 : 0;
  M = morph(morph(M, W, H, 4, true), W, H, 4, false); // 기와 사이 진한 선 메우기
  for (let p = 0; p < N; p++) M[p] = (M[p] || Pi[p]) && d[p * 4 + 3] > 100 ? 1 : 0;
  const inner = morph(M, W, H, 3, false); // 바깥 외곽선은 그대로, 안쪽 기와 선만 옅게
  for (let p = 0; p < N; p++) {
    if (!M[p]) continue;
    const i = p * 4, l = lum(p);
    if (l < 0.3) { if (inner[p]) { d[i] = 150; d[i + 1] = 168; d[i + 2] = 194; } continue; }
    const v = Math.max(0, Math.min(1, l * 1.5 - 0.25));
    d[i] = 192 + 61 * v; d[i + 1] = 208 + 46 * v; d[i + 2] = 230 + 25 * v;
  }
  cx.putImageData(im, 0, 0);
}

// 윗면(위가 비어 있는 가장자리)에 눈을 얹음. 가파른 면엔 얇게, 벽(세로)엔 안 쌓임. 원래 외곽선은 남김.
// 아주 작은 윗면 조각(벽 무늬 틈 등)은 건너뜀
function snowCap(c, k, mult = 1) {
  const W = c.width, H = c.height, N = W * H;
  if (W < 6 || H < 6) return;
  const cx = c.getContext('2d', { willReadFrequently: true });
  const im = cx.getImageData(0, 0, W, H), d = im.data, src = new Uint8ClampedArray(d);
  const A = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[(y * W + x) * 4 + 3]);
  const gap = Math.max(2, Math.round(0.7 * k)), T = Math.max(2, 2.3 * k * mult), s = Math.max(1, Math.round(0.9 * k)), h = Math.max(1, Math.round(0.4 * k));
  const edge = new Uint8Array(N);
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (y < 4 || A(x, y) < 160 || A(x, y - 1) >= 160) continue; // 그림 맨 위에서 잘린 면(평평하게 잘림)은 빼고
    let open = true; // 가장자리의 부드러운 1~2px(반투명)는 건너뛰고, 그 위가 비어 있어야 윗면
    for (let g = 3; g <= gap + 2; g++) if (A(x, y - g) > 40) { open = false; break; }
    if (open) edge[y * W + x] = 1;
  }
  // 작은 조각 지우기 (8방향으로 이어진 윗면 픽셀이 논리 1.2px 너비가 안 되면)
  const minSize = Math.max(3, Math.round(1.2 * k)), seen = new Uint8Array(N), q = [];
  for (let p0 = 0; p0 < N; p0++) {
    if (!edge[p0] || seen[p0]) continue;
    q.length = 0; q.push(p0); seen[p0] = 1;
    for (let h = 0; h < q.length; h++) {
      const p = q[h], x = p % W, y = (p - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, pp = yy * W + xx;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && edge[pp] && !seen[pp]) { seen[pp] = 1; q.push(pp); }
      }
    }
    if (q.length < minSize) for (const p of q) edge[p] = 0;
  }
  const near = (x, y) => { // 옆 기둥에서 가장 가까운 윗면 높이 차
    if (x < 0 || x >= W) return null;
    for (let r = 0; r <= s * 3; r++) { if (y - r >= 0 && edge[(y - r) * W + x]) return -r; if (y + r < H && edge[(y + r) * W + x]) return r; }
    return null;
  };
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (!edge[y * W + x]) continue;
    const l = near(x - s, y), r = near(x + s, y);
    if (l == null && r == null) continue;
    // 한쪽 옆에만 윗면이 있으면 둥근 덩어리의 어깨 → 얇게 (세로 흰 줄이 되지 않게)
    const slope = l == null ? Math.abs(r) / s : r == null ? Math.abs(l) / s : Math.abs(r - l) / (2 * s);
    const f = Math.max(0, Math.min(l == null || r == null ? 0.55 : 1, 2 - slope));
    if (f <= 0.05) continue;
    const t = T * f * (0.78 + 0.22 * Math.sin((x / k) * 0.87) + 0.1 * Math.sin((x / k) * 1.7));
    let o = 0; // 외곽선(진한 줄)은 건너뜀
    while (o < 0.9 * k && y + o < H) { const i = ((y + o) * W + x) * 4; if (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11 > 95) break; o++; }
    for (let py = y + o; py < Math.min(H, y + o + t); py++) {
      const i = (py * W + x) * 4;
      if (src[i + 3] < 100) break;
      if (A(x - h, py) < 100 || A(x + h, py) < 100) break; // 눈 띠는 옆으로도 그림 안쪽에만
      const u = (py - y - o) / t, sh = u > 0.72 ? [206, 222, 240] : [250, 252, 255];
      const m = u > 0.9 ? 0.75 : 0.94;
      d[i] = src[i] + (sh[0] - src[i]) * m; d[i + 1] = src[i + 1] + (sh[1] - src[i + 1]) * m; d[i + 2] = src[i + 2] + (sh[2] - src[i + 2]) * m;
    }
  }
  cx.putImageData(im, 0, 0);
}

// 겨울 지붕: 지붕 색(주황·빨강 기와, 파란 지붕) 덩어리 중 위가 트인 면에 닿은 것만 골라 눈으로 칠함.
// 기와 사이 얇은 선으로 끊긴 조각은 살짝 부풀려 한 덩어리로 보고, 기와 결(밝기)은 눈의 음영으로 남김.
// 지붕 안쪽 선은 연한 푸른 회색으로, 바깥 외곽선(한쪽만 지붕)은 그대로.
// all: 건물처럼 지붕이 확실한 그림 — 위에 탑·벽이 있어 하늘에 닿지 않는 지붕도, 충분히 큰 지붕 색 덩어리면 지붕
//      (깃발·덧창처럼 작은 것은 빠짐)
function snowRoof(c, k, all = false) {
  const W = c.width, H = c.height, N = W * H;
  const cx = c.getContext('2d', { willReadFrequently: true });
  const im = cx.getImageData(0, 0, W, H), d = im.data, src = new Uint8ClampedArray(d);
  const roof = new Uint8Array(N), dark = new Uint8Array(N), open = new Uint8Array(N);
  let opaque = 0;
  for (let p = 0; p < N; p++) {
    const i = p * 4; if (d[i + 3] < 160) continue;
    opaque++;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    let h = 0;
    if (mx > mn) h = mx === r ? ((g - b) / (mx - mn)) * 60 : mx === g ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - g) / (mx - mn)) * 60;
    if (h < 0) h += 360;
    if (((h <= 26 || h >= 345) && sat > 0.5 && mx > 0.45) || (h >= 195 && h <= 245 && sat > 0.3 && mx > 0.3)) roof[p] = 1;
    else if (r * 0.3 + g * 0.59 + b * 0.11 < 0.36) dark[p] = 1;
  }
  // 위가 트인 자리 (반투명 가장자리 1~2px 건너 그 위가 비어 있음)
  const gap = Math.max(2, Math.round(0.7 * k));
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const p = y * W + x; if (d[p * 4 + 3] < 160) continue;
    let ok = true;
    for (let g = 3; g <= gap + 2 && ok; g++) if (y - g >= 0 && d[((y - g) * W + x) * 4 + 3] > 40) ok = false;
    if (ok) open[p] = 1;
  }
  // 부풀린 지붕 마스크 (가로 → 세로로 나눠서: 반지름 R 의 네모)
  const R = Math.max(1, Math.round(0.45 * k)), tmp = new Uint8Array(N), dil = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    let last = -1e9;
    for (let x = 0; x < W; x++) { if (roof[y * W + x]) last = x; if (x - last <= R) tmp[y * W + x] = 1; }
    last = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (roof[y * W + x]) last = x; if (last - x <= R) tmp[y * W + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let last = -1e9;
    for (let y = 0; y < H; y++) { if (tmp[y * W + x]) last = y; if (y - last <= R) dil[y * W + x] = 1; }
    last = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (tmp[y * W + x]) last = y; if (last - y <= R) dil[y * W + x] = 1; }
  }
  // 덩어리 나누기: 위가 트인 자리에 닿고 충분히 큰 것만 지붕
  const lab = new Int32Array(N), keep = [0], q = new Int32Array(N);
  let n = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (!dil[p0] || lab[p0]) continue;
    n++;
    let h = 0, t = 0, size = 0, top = 0;
    q[t++] = p0; lab[p0] = n;
    while (h < t) {
      const p = q[h++];
      if (roof[p]) {
        size++;
        for (let g = 0; g <= R + 2; g++) { const pp = p - g * W; if (pp >= 0 && open[pp]) { top++; break; } }
      }
      const x = p % W;
      if (x > 0 && dil[p - 1] && !lab[p - 1]) { lab[p - 1] = n; q[t++] = p - 1; }
      if (x < W - 1 && dil[p + 1] && !lab[p + 1]) { lab[p + 1] = n; q[t++] = p + 1; }
      if (p >= W && dil[p - W] && !lab[p - W]) { lab[p - W] = n; q[t++] = p - W; }
      if (p + W < N && dil[p + W] && !lab[p + W]) { lab[p + W] = n; q[t++] = p + W; }
    }
    keep[n] = all ? (size > opaque * 0.0025 ? 1 : 0) : top > 2 * k && size > opaque * 0.01 ? 1 : 0;
  }
  // 세로로 길쭉한 지붕 색 조각(덧창·세로 깃발)은 지붕이 아님 — 기와 조각은 옆으로 넓음
  {
    const [rl, rn] = labelRuns(roof, W, H);
    const bx0 = new Int32Array(rn + 1).fill(1e9), bx1 = new Int32Array(rn + 1).fill(-1), by0 = new Int32Array(rn + 1).fill(1e9), by1 = new Int32Array(rn + 1).fill(-1);
    for (let p = 0; p < N; p++) { const r = rl[p]; if (!r) continue; const x = p % W, y = (p - x) / W; if (x < bx0[r]) bx0[r] = x; if (x > bx1[r]) bx1[r] = x; if (y < by0[r]) by0[r] = y; if (y > by1[r]) by1[r] = y; }
    for (let p = 0; p < N; p++) { const r = rl[p]; if (!r) continue; const bw = bx1[r] - bx0[r] + 1, bh = by1[r] - by0[r] + 1; if (bh > 1.8 * bw && bh > 0.8 * k) roof[p] = 0; }
  }
  const roofAt = (x, y) => x >= 0 && y >= 0 && x < W && y < H && roof[y * W + x] && keep[lab[y * W + x]];
  const L = R + 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, i = p * 4;
    if (!keep[lab[p]]) continue;
    if (roof[p]) {
      const v = Math.max(0, Math.min(1, ((src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 255) * 1.5 - 0.25));
      d[i] = 192 + 61 * v; d[i + 1] = 208 + 46 * v; d[i + 2] = 230 + 25 * v;
    } else if (dark[p]) {
      // 양쪽(위아래나 좌우)이 다 지붕이면 지붕 안쪽 선 → 연하게
      let a = false, b = false, l = false, r = false;
      for (let g = 1; g <= L; g++) { a ||= roofAt(x, y - g); b ||= roofAt(x, y + g); l ||= roofAt(x - g, y); r ||= roofAt(x + g, y); }
      if ((a && b) || (l && r)) { d[i] = 150; d[i + 1] = 168; d[i + 2] = 194; }
    }
  }
  cx.putImageData(im, 0, 0);
}

// 4방향으로 이어진 덩어리 번호 매기기 → [번호 배열, 개수]
function labelRuns(mask, W, H) {
  const N = W * H, lab = new Int32Array(N), q = new Int32Array(N);
  let n = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (!mask[p0] || lab[p0]) continue;
    n++; let h = 0, t = 0; q[t++] = p0; lab[p0] = n;
    while (h < t) {
      const p = q[h++], x = p % W;
      if (x > 0 && mask[p - 1] && !lab[p - 1]) { lab[p - 1] = n; q[t++] = p - 1; }
      if (x < W - 1 && mask[p + 1] && !lab[p + 1]) { lab[p + 1] = n; q[t++] = p + 1; }
      if (p >= W && mask[p - W] && !lab[p - W]) { lab[p - W] = n; q[t++] = p - W; }
      if (p + W < N && mask[p + W] && !lab[p + W]) { lab[p + W] = n; q[t++] = p + W; }
    }
  }
  return [lab, n];
}
// 겨울 바닥: 타일 윗면(마름모)에 눈. 물은 얼음, 길·돌·모래는 얇게, 밭(soil)은 그대로 (겨울에도 농사)
export function snowTile(c, name, k, top) {
  if (/^soil/.test(name)) return;
  const cx = c.getContext('2d');
  const water = name.startsWith('water'), thin = /path|stone|sand/.test(name);
  cx.save();
  cx.globalCompositeOperation = 'source-atop';
  cx.beginPath();
  cx.moveTo(top.x * k, top.y * k); cx.lineTo((top.x + top.w / 2) * k, (top.y + top.h / 2) * k);
  cx.lineTo(top.x * k, (top.y + top.h) * k); cx.lineTo((top.x - top.w / 2) * k, (top.y + top.h / 2) * k); cx.closePath();
  cx.clip();
  cx.fillStyle = water ? 'rgba(214,236,250,.72)' : thin ? 'rgba(240,246,252,.62)' : 'rgba(250,252,255,.95)';
  cx.fillRect(0, 0, c.width, c.height);
  if (!water && !thin) { // 눈 위 살짝 푸른 얼룩
    cx.fillStyle = 'rgba(190,212,236,.35)';
    for (let n = 0; n < 5; n++) {
      const a = (n * 2.3 + name.length) % 1, b = (n * 0.37 + 0.2) % 1;
      cx.beginPath(); cx.ellipse((top.x + (a - 0.5) * top.w * 0.6) * k, (top.y + top.h * (0.3 + b * 0.4)) * k, 2.2 * k, 1 * k, 0, 0, Math.PI * 2); cx.fill();
    }
  }
  cx.restore();
}

// ---------- 날리는 것 (눈송이·낙엽·꽃잎) ----------
// 화면 보이는 영역(v)에 계절 입자를 뿌림. rain: 0~1 (겨울엔 비 대신 함박눈)
export function seasonParticles(season, particles, v, dt, rain) {
  const rate = season === 'winter' ? 10 + rain * 90 : season === 'autumn' ? 2.2 + rain * 2 : season === 'spring' ? 2.5 : 0;
  for (let n = Math.floor(rate * dt + Math.random()); n > 0; n--) {
    const x = v.x + Math.random() * (v.w + 60) - 30, y = v.y - 10 - Math.random() * 30;
    if (season === 'winter') particles.push({ k: 'sz-snow', x, y, r: 0.35 + Math.random() * (0.5 + rain * 0.4), vy: 9 + Math.random() * 8 + rain * 8, ph: Math.random() * 6, life: (v.h + 50) / 9 });
    else particles.push({ k: season === 'autumn' ? 'sz-leaf' : 'sz-petal', x, y, vy: 7 + Math.random() * 6, vx: 6 + Math.random() * 8, ph: Math.random() * 6, rot: Math.random() * 6, col: season === 'autumn' ? ['#e0782c', '#d9a62b', '#c4482a', '#b8862e'][Math.floor(Math.random() * 4)] : ['#ffc6d6', '#ffd9e4', '#f7a8c0'][Math.floor(Math.random() * 3)], life: (v.h + 50) / 7 });
  }
}
// drawParticles 안에서: 처리했으면 true
export function drawSeasonParticle(ctx, p, dt, t) {
  if (p.k === 'sz-snow') {
    p.y += p.vy * dt; p.x += Math.sin(t * 1.3 + p.ph) * 4 * dt + 2 * dt;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    return true;
  }
  if (p.k === 'sz-leaf' || p.k === 'sz-petal') {
    p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 1.6 + p.ph) * 6) * dt; p.rot += dt * 2.2;
    const sq = Math.cos(t * 3 + p.ph); // 뒤집히며 팔랑
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.max(0.15, Math.abs(sq)));
    ctx.fillStyle = p.col;
    ctx.beginPath();
    if (p.k === 'sz-leaf') ctx.ellipse(0, 0, 1.3, 0.65, 0, 0, Math.PI * 2);
    else ctx.ellipse(0, 0, 0.8, 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }
  return false;
}
// 화면 전체 색감 (낮 기준. 밤 어둠 위에 아주 옅게)
export const seasonTint = { winter: 'rgba(190,212,245,.07)', autumn: 'rgba(255,170,80,.05)', spring: 'rgba(255,200,220,.03)', summer: 'rgba(255,225,140,.045)' };
// 나비(낮)·반딧불(밤) 수: 여름엔 많이, 가을엔 조금, 겨울엔 없음
export const critterCount = (season) => ({ summer: 8, spring: 4, autumn: 2, winter: 0 })[season] ?? 4;

// ---------- 겨울 목도리 (일꾼) ----------
// 일꾼 그림(svg 글)에 목도리를 덧그림: 몸통 아래쪽(볼 밑)에 띠, 한쪽으로 늘어진 끝자락.
// 색은 모자 띠 색(#d9473a·#a83228)과 밀짚 밝은 색(#f8e0a0) 줄무늬 → 모자 색을 바꾼 일꾼은 목도리도 그 띠 색이 됨.
// dir: down|up|left|right (끝자락이 늘어지는 쪽: 정면은 오른쪽 앞, 뒷모습은 등, 옆모습은 등 뒤로)
export function addScarf(svg, dir) {
  const body = svg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="46" rx="7" fill="#(?:d97757|4a5a75)"\/>/); // Claude·Codex 농부 몸통
  const brim = svg.match(/<ellipse cx="40" cy="[\d.]+" rx="[\d.]+" ry="9" fill="#e9c46a"/);
  if (!body || !brim) return svg;
  const x = +body[1], y = +body[2], w = +body[3];
  const O = '#2a1a12', B = '#d9473a', D = '#a83228', S = '#f8e0a0';
  const top = y + 28, h = 11, L = x - 2.5, R = x + w + 2.5;
  let band = `<rect x="${L}" y="${top}" width="${R - L}" height="${h}" rx="4" fill="${B}" stroke="${O}" stroke-width="2.5"/>`
    + `<rect x="${L + 2}" y="${top + h - 3.2}" width="${R - L - 4}" height="2" rx="1" fill="${D}"/>`;
  for (let sx = L + 6; sx < R - 3; sx += 7) band += `<path d="M${sx},${top + 2.5} l2.5,${h - 5}" stroke="${S}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`;
  const [tx, a] = { down: [R - 18, -8], up: [x + 10, 6], left: [R - 11, -22], right: [L + 1, 22] }[dir] || [R - 18, -8];
  const ty = top + h - 3;
  const tail = `<g transform="rotate(${a} ${tx + 5} ${ty})"><rect x="${tx}" y="${ty}" width="10" height="16" rx="2.5" fill="${B}" stroke="${O}" stroke-width="2.5"/>`
    + `<path d="M${tx + 2},${ty + 6} h6 M${tx + 2},${ty + 10} h6" stroke="${S}" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`
    + `<path d="M${tx + 2.5},${ty + 15} v3.5 M${tx + 5},${ty + 15} v4 M${tx + 7.5},${ty + 15} v3.5" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/></g>`;
  // 옆모습은 끝자락이 등 뒤라 띠 아래로, 정면·뒷모습은 띠 위로
  const scarf = dir === 'left' || dir === 'right' ? tail + band : band + tail;
  return svg.replace(brim[0], scarf + brim[0]);
}

// 겨울 털모자: 밀짚모자(그림 끝의 챙부터 마지막까지)를 빼고 털모자를 씌움.
// 몸통은 목도리와 같은 띠 색, 접은 단·방울은 밀짚 밝은 색 → 모자 색 바꾸기를 따라가 목도리와 한 벌이 됨
export function addBeanie(svg) {
  const body = svg.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="46" rx="7" fill="#(?:d97757|4a5a75)"\/>/);
  const brim = svg.search(/<ellipse cx="40" cy="[\d.]+" rx="[\d.]+" ry="9" fill="#e9c46a"/);
  const end = svg.lastIndexOf('</svg>');
  if (!body || brim < 0 || end < brim) return svg;
  const d = +body[1] - 58, Y = (v) => v + d; // 걸음 두 번째 그림은 2px 위
  const O = '#2a1a12', B = '#d9473a', D = '#a83228', S = '#f8e0a0', K = '#c4973f';
  const dome = `M18,${Y(60)} Q16,${Y(35)} 40,${Y(30)} Q64,${Y(35)} 62,${Y(60)} Z`;
  let hat = `<path d="${dome}" fill="${B}"/>`
    + `<path d="M47,${Y(31.5)} Q63,${Y(37)} 62,${Y(60)} L51,${Y(60)} Q53,${Y(43)} 47,${Y(31.5)} Z" fill="${D}" opacity=".85"/>`;
  for (const x of [26, 33, 40, 47, 54]) hat += `<path d="M${x},${Y(36)} Q${x + (x - 40) * 0.12},${Y(46)} ${x + (x - 40) * 0.08},${Y(55)}" stroke="${D}" stroke-width="1.6" fill="none" opacity=".55"/>`;
  hat += `<path d="M27,${Y(37)} Q30,${Y(33.5)} 36,${Y(33)}" stroke="${S}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55"/>`
    + `<path d="${dome}" fill="none" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`
    + `<rect x="15" y="${Y(52)}" width="50" height="12" rx="5" fill="${S}" stroke="${O}" stroke-width="3"/>`;
  for (let x = 21; x <= 59; x += 4.75) hat += `<path d="M${x},${Y(55)} v6" stroke="${K}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`;
  hat += `<circle cx="40" cy="${Y(27)}" r="6.5" fill="${S}" stroke="${O}" stroke-width="2.5"/>`
    + `<circle cx="38" cy="${Y(25)}" r="2" fill="#fff" opacity=".7"/>`;
  // 뒷모습 등에 늘어진 밀짚모자 리본 끈도 뺌
  // 🥕 당기기·엉덩방아 그림은 모자가 묶음(<g>) 안이라, 잘라 낸 부분에서 닫히던 묶음은 다시 닫아 줌
  const cut = svg.slice(brim, end), close = '</g>'.repeat(Math.max(0, (cut.match(/<\/g>/g) || []).length - (cut.match(/<g[\s>]/g) || []).length));
  return (svg.slice(0, brim) + hat + close + svg.slice(end)).replace(/<path d="M37,[\d.]+ q3,6 0,12 M43,[\d.]+ q-3,6 0,12"[^>]*\/>/, '');
}
// 🎃 호박 마차 파티룩: 밀짚모자(챙부터 끝까지)를 빼고 살짝 기울인 실크햇 + 앞·옆모습이면 목에 빨간 나비넥타이 (dir 없으면 모자만)
export function addPartyLook(svg, dir) {
  const body = svg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="46" rx="7" fill="#(?:d97757|4a5a75)"\/>/);
  const brim = svg.search(/<ellipse cx="40" cy="[\d.]+" rx="[\d.]+" ry="9" fill="#e9c46a"/);
  const end = svg.lastIndexOf('</svg>');
  if (!body || brim < 0 || end < brim) return svg;
  const bx = +body[1], by = +body[2], bw = +body[3], d = by - 58, Y = (v) => v + d;
  const O = '#120e14', K = '#2b2633', H = '#5a5268', R = '#d23a3a', RD = '#9c2626';
  let bow = '';
  if (dir === 'down' || dir === 'left' || dir === 'right') {
    const cx = dir === 'down' ? 40 : dir === 'left' ? bx + bw * 0.3 : bx + bw * 0.7, cy = by + 38, w = dir === 'down' ? 1 : 0.65;
    bow = `<path d="M${cx},${cy} L${cx - 8 * w},${cy - 5} L${cx - 8 * w},${cy + 5} Z M${cx},${cy} L${cx + 8 * w},${cy - 5} L${cx + 8 * w},${cy + 5} Z" fill="${R}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>`
      + `<path d="M${cx - 6 * w},${cy - 2} L${cx - 6 * w},${cy + 2} M${cx + 6 * w},${cy - 2} L${cx + 6 * w},${cy + 2}" stroke="${RD}" stroke-width="1.4" stroke-linecap="round"/>`
      + `<rect x="${cx - 2.4}" y="${cy - 2.6}" width="4.8" height="5.2" rx="1.4" fill="${RD}" stroke="${O}" stroke-width="1.8"/>`;
  }
  const hat = `<g transform="rotate(-7 40 ${Y(58)})">`
    + `<ellipse cx="40" cy="${Y(57)}" rx="20" ry="5.5" fill="${K}" stroke="${O}" stroke-width="3"/>`
    + `<path d="M28.5,${Y(56)} L29.5,${Y(25)} Q40,${Y(22)} 50.5,${Y(25)} L51.5,${Y(56)} Q40,${Y(59)} 28.5,${Y(56)} Z" fill="${K}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M29,${Y(47)} Q40,${Y(49.5)} 51,${Y(47)} L51.2,${Y(53)} Q40,${Y(55.5)} 28.8,${Y(53)} Z" fill="${R}"/>`
    + `<path d="M33.5,${Y(28)} L33.5,${Y(45)}" stroke="${H}" stroke-width="3" stroke-linecap="round" opacity=".85"/>`
    + `<ellipse cx="40" cy="${Y(25)}" rx="10.5" ry="2.8" fill="${H}" stroke="${O}" stroke-width="2.4"/></g>`;
  const cut = svg.slice(brim, end), close = '</g>'.repeat(Math.max(0, (cut.match(/<\/g>/g) || []).length - (cut.match(/<g[\s>]/g) || []).length));
  return (svg.slice(0, brim) + bow + hat + close + svg.slice(end)).replace(/<path d="M37,[\d.]+ q3,6 0,12 M43,[\d.]+ q-3,6 0,12"[^>]*\/>/, '');
}
// 겨울 일꾼 차림: 목도리 + 털모자
export const winterOutfit = (svg, dir) => addBeanie(addScarf(svg, dir));

// ---------- 눈사람 종류 ----------
// 생김새 번호(look) % 개수 → 종류. 서버(도감 기록)와 화면(그림·이름)이 함께 씀. 순서를 바꾸면 예전 눈사람 종류가 바뀌니 뒤에만 덧붙임
export const SNOWMAN_KINDS = [
  { id: 'tophat', name: '실크해트 눈사람', art: 'snowman-tophat' },
  { id: 'beanie', name: '털모자 눈사람', art: 'snowman-beanie' },
  { id: 'bucket', name: '양동이 눈사람', art: 'snowman-bucket' },
  { id: 'plain', name: '수수한 눈사람', art: 'snowman-plain' },
  { id: 'earmuffs', name: '귀마개 눈사람', art: 'snowman-earmuffs' },
  { id: 'bunny', name: '눈토끼', art: 'snowman-bunny' },
  { id: 'sprout', name: '새싹 눈사람', art: 'snowman-sprout' },
  { id: 'duck', name: '눈오리', art: 'snow-duck' },
];
export const snowmanKind = (look) => SNOWMAN_KINDS[(look || 0) % SNOWMAN_KINDS.length];
