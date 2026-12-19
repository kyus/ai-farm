// 농부(밀짚모자 Claude)·작물·아이콘을 카툰풍 SVG 로 생성한다. 건물·나무·소품·모닥불은 일러스트 이미지(tools/extract-sprite.py).
//   node tools/build-sprites.mjs  →  public/assets/sprites/*.svg + sprites.json
// 좌표 단위: SVG px. 게임 논리 px 의 4배 (타일 윗면 128×64 = 논리 32×16). 빛은 왼쪽 위.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/sprites');
const S = 4;
const OL = '#1d1a17';

function shade(h, k) {
  const c = [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const f1 = (n) => +n.toFixed(1);
const svgDoc = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
let uid = 0;
const id = (p) => `${p}${++uid}`;

// ======================= 농부: 밀짚모자 쓴 Claude =======================
// 주황 네모 몸 + 세로로 긴 두 눈 + 양옆 짧은 팔 + 네 다리. 굵은 갈색 외곽선, 2~3단 셀 명암.
const CL = { ol: '#2a1a12', body: '#d97757', lite: '#f0a07c', shade: '#b4583c', rim: '#8f4a42', eye: '#1f1310', blush: '#f4a3a0' };
// Codex 농부: 같은 몸·밀짚모자에 남색 몸통과 화면 얼굴 (로고는 쓰지 않음)
const CX = { ol: '#2a1a12', body: '#4a5a75', lite: '#7086a8', shade: '#36435a', rim: '#252f40', eye: '#7ef0c8', blush: '#7ef0c8', screen: '#1a2130' };
const STRAW = { base: '#e9c46a', lite: '#f8e0a0', dark: '#c4973f', deep: '#9c7330', band: '#d9473a', bandD: '#a83228' };
// pose 'fall': 🥕 쑥 뽑히는 순간 엉덩방아 (옆 모습만) — 뒤로 넘어가 엉덩이를 찧고 다리는 앞으로 들리고 팔은 허우적, 모자는 튀어 오름, 놀란 동그란 눈.
//   frame 0 쿵 (모자가 높이) · 1 조금 진정 (모자가 머리로 돌아옴)
// pose 'pull': 🥕 밧줄 당기기 (옆 모습만) — 몸을 뒤로 젖히고 두 팔을 앞쪽 위로 뻗어 줄을 잡음, 앞발로 버팀, 힘주는 > < 눈. frame 1 이 더 젖힌 '영차!'
function clawd(dir, frame, kind = 'claude', pose = null) {
  const P = kind === 'codex' ? CX : CL;
  const W = 80, H = 124, cx = 40, ow = 3;
  const st = `stroke="${P.ol}" stroke-width="${ow}" stroke-linejoin="round"`;
  const pull = pose === 'pull', fall = pose === 'fall', mR = dir === 'left' ? -1 : 1;
  const bob = frame === 1 && !pull && !fall ? -2 : 0;
  const side = dir === 'right' || dir === 'left';
  const back = dir === 'up';
  // 왼쪽 = 오른쪽 모습을 좌우로 뒤집되, 다리·팔·얼굴만 뒤집는다.
  // 몸통 명암과 모자는 그대로 그려서 빛(왼쪽 위)이 방향에 따라 바뀌지 않게
  const A = (str) => (dir === 'left' ? `<g transform="matrix(-1 0 0 1 ${2 * cx} 0)">${str}</g>` : str);
  let s = `<ellipse cx="${cx}" cy="116" rx="${side ? 20 : 24}" ry="5.5" fill="rgba(0,0,0,.22)"/>`;
  const defs = [];
  // 다리
  const legs = fall ? []
    : pull
    ? [[cx - 12, 0, -3, true], [cx + 8, 0, 6, false], [cx - 4, 0, -5, true], [cx + 15, 0, 7, false]] // 앞발은 앞으로 버티고 뒷발은 뒤로
    : side
    ? [[cx - 12, frame ? -3 : 0, frame ? -4 : 0, true], [cx + 8, 0, frame ? 4 : 0, false], [cx - 4, frame ? 0 : -3, 0, true], [cx + 15, frame ? -3 : 0, 0, false]]
    : [[cx - 18, frame ? -3 : 0, 0], [cx - 6, frame ? 0 : -3, 0], [cx + 6, frame ? -3 : 0, 0], [cx + 18, frame ? 0 : -3, 0]];
  let lg = '';
  for (const [x, lift, dx, far] of legs) {
    const fill = far ? P.shade : P.body;
    lg += `<rect x="${x + (dx || 0) - 5}" y="${100 + lift}" width="10" height="${15}" rx="3" fill="${fill}" ${st}/>`;
    lg += `<rect x="${x + (dx || 0) - 2.5}" y="${102 + lift}" width="3" height="9" rx="1.5" fill="${far ? P.rim : P.lite}" opacity=".7"/>`;
  }
  if (fall) { // 앉은 채 앞으로 뻗어 들린 다리 (뒤쪽 다리는 그늘색)
    const leg = (x, y, a, far) => `<g transform="rotate(${a} ${x} ${y + 5})"><rect x="${x}" y="${y}" width="17" height="10" rx="3" fill="${far ? P.shade : P.body}" ${st}/><rect x="${x + 3}" y="${y + 2.5}" width="9" height="3" rx="1.5" fill="${far ? P.rim : P.lite}" opacity=".7"/></g>`;
    lg += leg(cx + 2, 100, frame ? -28 : -40, true) + leg(cx + 6, 104, frame ? -16 : -26, false);
  }
  s += A(lg);
  const lean = pull ? (frame ? 17 : 10) * (dir === 'left' ? 1 : -1) : 0; // 뒤로 젖힘 (발 쪽을 축으로)
  if (pull) s += `<g transform="rotate(${lean} ${cx} 106)">`;
  if (fall) s += `<g transform="translate(${-5 * mR} 9) rotate(${(frame ? -26 : -36) * mR} ${cx - 8 * mR} 108)">`; // 엉덩이(몸 아래 뒤쪽)를 축으로 뒤로 넘어감
  // 팔(뒤쪽)
  const armY = 74 + bob, swing = frame ? 3 : -3;
  const arm = (x, y, w, lite) => `<rect x="${x}" y="${y}" width="${w}" height="13" rx="4" fill="${lite ? P.body : P.shade}" ${st}/>` +
    `<rect x="${x + 2}" y="${y + 2}" width="${w - 5}" height="3" rx="1.5" fill="${lite ? P.lite : P.rim}" opacity=".8"/>`;
  // 앞쪽 위로 쭉 뻗은 팔 (어깨가 축) + 끝에 줄을 쥔 주먹
  const reach = (x, y, lite, a) => `<g transform="rotate(${a} ${x} ${y + 6})">${arm(x, y, 22, lite)}<circle cx="${x + 23}" cy="${y + 6.5}" r="6" fill="${lite ? P.body : P.shade}" ${st}/></g>`;
  if (pull) s += A(reach(cx + 10, armY + 2, false, -24));
  else if (fall) s += A(reach(cx + 2, armY - 2, false, frame ? -105 : -125)); // 허우적: 뒤쪽 팔은 머리 뒤로
  else if (side) s += A(arm(cx - 24, armY + swing, 9, false));
  // 몸통
  const bx = side ? cx - 20 : cx - 27, bw = side ? 40 : 54, by = 58 + bob, bh = 46;
  const clip = id('cb');
  defs.push(`<clipPath id="${clip}"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7"/></clipPath>`);
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="${P.body}"/>`;
  s += `<g clip-path="url(#${clip})">`;
  // 셀 명암: 오른쪽·아래 그늘, 왼쪽 위 하이라이트(빛은 왼쪽 위)
  s += `<path d="M${bx + bw * 0.72},${by - 2} Q${bx + bw * 0.64},${by + bh * 0.55} ${bx + bw * 0.78},${by + bh + 2} L${bx + bw + 2},${by + bh + 2} L${bx + bw + 2},${by - 2} Z" fill="${P.shade}"/>`;
  s += `<path d="M${bx - 2},${by + bh * 0.78} Q${bx + bw * 0.5},${by + bh * 0.9} ${bx + bw + 2},${by + bh * 0.74} L${bx + bw + 2},${by + bh + 2} L${bx - 2},${by + bh + 2} Z" fill="${P.rim}" opacity=".55"/>`;
  s += `<path d="M${bx + 5},${by + 6} Q${bx + 6},${by + 3} ${bx + 12},${by + 3} L${bx + bw * 0.45},${by + 3}" stroke="${P.lite}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  s += `<path d="M${bx + 5},${by + 10} L${bx + 5},${by + bh * 0.5}" stroke="${P.lite}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>`;
  s += `</g>`;
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="7" fill="none" ${st}/>`;
  // 얼굴
  if (!back) {
    if (kind === 'codex') {
      // Codex: 어두운 화면 얼굴에 민트색 터미널 프롬프트 >_ (깜빡이는 커서 대신 걸음마다 밑줄 길이가 조금 바뀜)
      // 왼쪽을 볼 땐 화면 자리만 옮기고 글자는 뒤집지 않음 (>_ 가 _< 로 보이지 않게)
      const ey = by + 20, w = side ? 30 : 40, xr = side ? cx - 9 : cx - 20, x0 = dir === 'left' ? 2 * cx - xr - w : xr;
      let fc = `<rect x="${x0}" y="${ey - 11}" width="${w}" height="22" rx="5" fill="${P.screen}" stroke="${P.rim}" stroke-width="1.5"/>`;
      const gx = side ? x0 + 7 : x0 + 9, k = side ? 0.8 : 1;
      fc += `<path d="M${gx},${ey - 6 * k} L${gx + 7 * k},${ey} L${gx},${ey + 6 * k}" stroke="${P.eye}" stroke-width="${3.4 * k}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      fc += `<path d="M${gx + 11 * k},${ey + 6 * k} h${(frame ? 9 : 11) * k}" stroke="${P.eye}" stroke-width="${3.4 * k}" stroke-linecap="round"/>`;
      fc += `<rect x="${x0 + 2}" y="${ey - 9}" width="${w * 0.4}" height="2.5" rx="1.2" fill="#fff" opacity=".18"/>`;
      s += fc;
    } else {
      const ey = by + 20, eyes = pull || fall ? [cx - 6, cx + 11] : side ? [cx - 1, cx + 9] : [cx - 11, cx + 11];
      let fc = '';
      if (fall) { eyes.forEach((ex) => { fc += `<circle cx="${ex}" cy="${ey}" r="4.6" fill="#fff" stroke="${P.eye}" stroke-width="2.6"/><circle cx="${ex + 0.8}" cy="${ey}" r="1.7" fill="${P.eye}"/>`; }); fc += `<ellipse cx="${cx + 3}" cy="${ey + 12}" rx="2.6" ry="3.2" fill="${P.eye}"/>`; } // 놀란 동그란 눈 + o 입
      else if (pull) eyes.forEach((ex, k) => { const m = k ? -1 : 1; fc += `<path d="M${ex - 3 * m},${ey - 5.5} L${ex + 3.5 * m},${ey} L${ex - 3 * m},${ey + 5.5}" stroke="${P.eye}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; }); // 힘주는 > <
      else for (const ex of eyes) fc += `<rect x="${ex - 3.5}" y="${ey - 7}" width="7" height="14" rx="3.5" fill="${P.eye}"/>`;
      const ch = side ? [cx + 13] : [cx - 18, cx + 18];
      for (const c of ch) fc += `<ellipse cx="${c}" cy="${ey + 10}" rx="4.5" ry="2.6" fill="${P.blush}" opacity=".75"/>`;
      s += A(fc);
      // 눈 반짝임은 뒤집지 않음 (항상 왼쪽 위)
      if (!pull && !fall) for (const ex0 of eyes) {
        const ex = dir === 'left' ? 2 * cx - ex0 : ex0;
        s += `<circle cx="${ex - 1}" cy="${ey - 3.5}" r="1.6" fill="#fff"/>`;
      }
    }
  } else {
    // 뒤: 모자 끈 매듭
    s += `<path d="M${cx - 3},${by + 4} q3,6 0,12 M${cx + 3},${by + 4} q-3,6 0,12" stroke="${STRAW.band}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }
  // 팔(앞쪽)
  if (pull) s += A(reach(cx + 13, armY + 9, true, -16));
  else if (fall) s += A(reach(cx + 14, armY + 16, true, frame ? -34 : -48)); // 앞쪽 팔은 얼굴 아래에서 앞위로
  else if (side) s += A(arm(cx + 17, armY + 4 - swing, 9, true));
  else { s += arm(cx - 34, armY + swing, 9, true); s += arm(cx + 25, armY - swing, 9, false); }
  // 밀짚모자
  if (fall) s += `<g transform="translate(${(frame ? 2 : 6) * mR} ${frame ? -4 : -15}) rotate(${(frame ? 8 : 22) * mR} ${cx} ${by})">`; // 엉덩방아: 모자가 튀어 오름
  // 모자는 어느 방향이든 몸 가운데 (방향을 바꿀 때 모자가 옆으로 튀지 않게)
  const hy = by + 1, hx = cx, rx = side ? 33 : 36;
  const hc = id('hc');
  defs.push(`<clipPath id="${hc}"><ellipse cx="${hx}" cy="${hy}" rx="${rx}" ry="9"/></clipPath>`);
  s += `<ellipse cx="${hx}" cy="${hy}" rx="${rx}" ry="9" fill="${STRAW.base}" ${st}/>`;
  s += `<g clip-path="url(#${hc})">`;
  s += `<ellipse cx="${hx}" cy="${hy + 5}" rx="${rx}" ry="7" fill="${STRAW.dark}"/>`;
  for (let k = -5; k <= 5; k++) s += `<path d="M${hx + k * rx / 5.5},${hy - 9} L${hx + k * rx / 4.2},${hy + 9}" stroke="${STRAW.deep}" stroke-width="1" opacity=".35"/>`;
  s += `</g>`;
  // 모자 꼭대기
  const tw = 19, ty = hy - 25;
  const crown = `M${hx - tw},${hy - 1} Q${hx - tw - 1},${ty + 4} ${hx - tw + 6},${ty} Q${hx},${ty - 3} ${hx + tw - 6},${ty} Q${hx + tw + 1},${ty + 4} ${hx + tw},${hy - 1} Q${hx},${hy + 3} ${hx - tw},${hy - 1} Z`;
  const cc = id('cc');
  defs.push(`<clipPath id="${cc}"><path d="${crown}"/></clipPath>`);
  s += `<path d="${crown}" fill="${STRAW.base}"/>`;
  s += `<g clip-path="url(#${cc})">`;
  s += `<rect x="${hx + tw * 0.35}" y="${ty - 5}" width="${tw}" height="40" fill="${STRAW.dark}"/>`;
  s += `<path d="M${hx - tw + 5},${ty + 6} Q${hx - tw + 4},${ty + 2} ${hx - 6},${ty + 1}" stroke="${STRAW.lite}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  for (let k = 0; k < 4; k++) s += `<path d="M${hx - tw},${ty + 5 + k * 5} Q${hx},${ty + 2 + k * 5} ${hx + tw},${ty + 5 + k * 5}" stroke="${STRAW.deep}" stroke-width="1" fill="none" opacity=".35"/>`;
  s += `<rect x="${hx - tw - 2}" y="${hy - 8}" width="${tw * 2 + 4}" height="6" fill="${back ? STRAW.bandD : STRAW.band}"/>`;
  s += `<rect x="${hx + tw * 0.35}" y="${hy - 8}" width="${tw}" height="6" fill="${STRAW.bandD}"/>`;
  s += `</g>`;
  s += `<path d="${crown}" fill="none" ${st}/>`;
  // 챙 앞쪽 가장자리 하이라이트
  s += `<path d="M${hx - rx + 6},${hy + 3} Q${hx},${hy + 11} ${hx + rx - 6},${hy + 3}" stroke="${STRAW.lite}" stroke-width="2" fill="none" opacity=".8"/>`;
  if (fall) s += '</g>'; // 모자
  if (pull || fall) { // 젖힌 몸·모자가 잘리지 않게 그림을 양옆으로 20 넓힘 (발 자리 ax 는 그대로 발 밑)
    s += '</g>';
    const pad = fall ? 40 : 20; // 넘어진 몸·튀어 오른 모자는 더 넓게
    return { svg: svgDoc(W + 2 * pad, H, `<g transform="translate(${pad} 0)">${s}</g>`, defs.join('')), w: W + 2 * pad, h: H, ax: cx + pad, ay: 116 };
  }
  return { svg: svgDoc(W, H, s, defs.join('')), w: W, h: H, ax: cx, ay: 116 };
}

// ======================= 작물 =======================
function leaf(x, y, len, ang, wid, col, dark = shade(col, 0.7)) {
  const rad = (ang * Math.PI) / 180;
  const ex = x + Math.cos(rad) * len, ey = y + Math.sin(rad) * len;
  const nx = -Math.sin(rad) * wid, ny = Math.cos(rad) * wid;
  const mx = (x + ex) / 2, my = (y + ey) / 2;
  return `<path d="M${f1(x)},${f1(y)} Q${f1(mx + nx)},${f1(my + ny)} ${f1(ex)},${f1(ey)} Q${f1(mx - nx)},${f1(my - ny)} ${f1(x)},${f1(y)} Z" fill="${col}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M${f1(x)},${f1(y)} Q${f1(mx + nx * 0.2)},${f1(my + ny * 0.2)} ${f1(ex)},${f1(ey)}" fill="none" stroke="${dark}" stroke-width="1.5"/>`;
}
const G1 = '#5fae3a', G2 = '#3f8a2c', G3 = '#86cc4e';
const cropDoc = (W, H, s) => ({ svg: svgDoc(W, H, s), w: W, h: H, ax: W / 2, ay: H - 6 });
const mound = (cx, y) => `<ellipse cx="${cx}" cy="${y}" rx="18" ry="6" fill="#6b4226" stroke="${OL}" stroke-width="2"/><ellipse cx="${cx - 4}" cy="${y - 2}" rx="7" ry="2" fill="#8a5a34"/>`;

const STAGES = [
  (hint) => { const cx = 40; let s = mound(cx, 64); for (const [dx, dy] of [[-8, -1], [2, -3], [9, 0]]) s += `<ellipse cx="${cx + dx}" cy="${64 + dy}" rx="2.5" ry="1.8" fill="#f2e2b0" stroke="${OL}" stroke-width="1"/>`; return cropDoc(80, 76, s); },
  (hint) => { const cx = 40; let s = mound(cx, 64) + `<path d="M${cx},62 v-14" stroke="${G2}" stroke-width="3"/>` + leaf(cx, 50, 16, -150, 6, G3) + leaf(cx, 50, 16, -30, 6, G1); return cropDoc(80, 76, s); },
  (hint) => { const cx = 40; let s = mound(cx, 74) + `<path d="M${cx},72 v-28" stroke="${G2}" stroke-width="3.5"/>`; s += leaf(cx, 62, 22, -160, 8, G1) + leaf(cx, 62, 22, -20, 8, G1) + leaf(cx, 48, 18, -130, 7, G3) + leaf(cx, 48, 18, -50, 7, G3); return cropDoc(80, 86, s); },
  (hint) => {
    const cx = 44; let s = mound(cx, 86) + `<path d="M${cx},84 v-40" stroke="${G2}" stroke-width="4"/>`;
    s += leaf(cx, 74, 28, -165, 10, G1) + leaf(cx, 74, 28, -15, 10, G1) + leaf(cx, 60, 24, -140, 9, G3) + leaf(cx, 60, 24, -40, 9, G3) + leaf(cx, 48, 18, -100, 7, G3);
    for (const [dx, dy] of [[-14, 66], [12, 56], [0, 46]]) s += `<circle cx="${cx + dx}" cy="${dy}" r="5" fill="${hint}" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(88, 98, s);
  },
];

const READY = {
  carrot: () => {
    const cx = 44; let s = '';
    s += leaf(cx, 62, 34, -120, 9, G1) + leaf(cx, 62, 38, -90, 9, G3) + leaf(cx, 62, 34, -60, 9, G1) + leaf(cx, 62, 26, -150, 8, G3) + leaf(cx, 62, 26, -30, 8, G3);
    s += `<path d="M${cx - 16},64 Q${cx},56 ${cx + 16},64 L${cx + 6},90 Q${cx},96 ${cx - 6},90 Z" fill="#f08a24" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<path d="M${cx - 10},72 h8 M${cx + 3},78 h7 M${cx - 6},84 h6" stroke="#b9561a" stroke-width="2" stroke-linecap="round"/>`;
    s += `<path d="M${cx - 9},66 Q${cx - 5},62 ${cx - 1},65" stroke="#ffc07a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="${cx}" cy="94" rx="20" ry="5" fill="#6b4226" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(88, 104, s);
  },
  tomato: () => {
    const cx = 48; let s = `<path d="M${cx},100 v-60" stroke="${G2}" stroke-width="5"/>`;
    for (const [x, y, a, l] of [[cx, 84, -160, 30], [cx, 84, -20, 30], [cx, 66, -150, 28], [cx, 66, -30, 28], [cx, 50, -120, 24], [cx, 50, -60, 24], [cx, 42, -90, 20]]) s += leaf(x, y, l, a, 11, a % 20 ? G1 : G3);
    for (const [dx, dy, rr] of [[-18, 76, 10], [16, 70, 11], [-6, 58, 9], [20, 90, 9], [-20, 94, 8]]) {
      s += `<circle cx="${cx + dx}" cy="${dy}" r="${rr}" fill="#e0412f" stroke="${OL}" stroke-width="2.5"/><ellipse cx="${cx + dx - rr * 0.35}" cy="${dy - rr * 0.35}" rx="${rr * 0.3}" ry="${rr * 0.2}" fill="rgba(255,255,255,.6)"/><path d="M${cx + dx - 4},${dy - rr + 1} l4,3 l4,-3" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    }
    return cropDoc(96, 108, s);
  },
  corn: () => {
    const cx = 44; let s = `<path d="M${cx},150 Q${cx - 2},90 ${cx},20" stroke="${G2}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    for (const [y, a, l] of [[130, -160, 40], [118, -20, 42], [96, -150, 36], [80, -30, 34], [56, -130, 28], [44, -60, 26]]) s += leaf(cx, y, l, a, 8, l > 34 ? G1 : G3);
    s += `<path d="M${cx + 4},98 Q${cx + 24},70 ${cx + 14},48 Q${cx + 2},62 ${cx + 4},98 Z" fill="#f7d64a" stroke="${OL}" stroke-width="2.5"/>`;
    for (let y = 56; y < 92; y += 7) s += `<path d="M${cx + 7},${y} q6,-1 10,-2" stroke="#c99a24" stroke-width="2" fill="none"/>`;
    s += `<path d="M${cx + 2},100 Q${cx + 8},70 ${cx + 10},54 Q${cx + 24},76 ${cx + 10},100 Z" fill="${G3}" stroke="${OL}" stroke-width="2.2" opacity=".95"/>`;
    s += `<path d="M${cx + 14},48 q4,-8 -2,-14 M${cx + 14},48 q8,-4 8,-12" stroke="#c96a2a" stroke-width="2" fill="none"/>`;
    s += `<path d="M${cx - 10},20 l10,-12 l10,12" stroke="#c99a24" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    return cropDoc(88, 160, s);
  },
  strawberry: () => {
    const cx = 48; let s = '';
    for (const [a, l, c] of [[-170, 34, G1], [-10, 34, G1], [-140, 30, G3], [-40, 30, G3], [-110, 26, G1], [-70, 26, G1]]) s += leaf(cx, 66, l, a, 12, c);
    s += `<circle cx="${cx - 16}" cy="52" r="7" fill="#fffbe8" stroke="${OL}" stroke-width="2"/><circle cx="${cx - 16}" cy="52" r="2.5" fill="#f7d64a"/>`;
    for (const [dx, dy] of [[-22, 76], [18, 74], [-2, 82]]) {
      s += `<path d="M${cx + dx - 9},${dy - 4} Q${cx + dx},${dy - 9} ${cx + dx + 9},${dy - 4} Q${cx + dx + 8},${dy + 10} ${cx + dx},${dy + 14} Q${cx + dx - 8},${dy + 10} ${cx + dx - 9},${dy - 4} Z" fill="#e33a3a" stroke="${OL}" stroke-width="2.5"/>`;
      for (const [sx, sy] of [[-4, 0], [3, 2], [-1, 6], [4, 8]]) s += `<ellipse cx="${cx + dx + sx}" cy="${dy + sy}" rx="1" ry="1.4" fill="#ffe08a"/>`;
      s += `<path d="M${cx + dx - 7},${dy - 5} l4,-4 l3,3 l3,-3 l4,4" fill="${G1}" stroke="${OL}" stroke-width="1.5"/>`;
    }
    return cropDoc(96, 100, s);
  },
  pumpkin: () => {
    const cx = 48; let s = leaf(cx - 10, 60, 30, -160, 13, G1) + leaf(cx + 10, 58, 28, -25, 12, G3);
    s += `<ellipse cx="${cx}" cy="74" rx="38" ry="24" fill="#f08a24" stroke="${OL}" stroke-width="3"/>`;
    for (const dx of [-20, 0, 20]) s += `<path d="M${cx + dx},52 Q${cx + dx * 1.6},74 ${cx + dx},97" stroke="#c25e12" stroke-width="2.5" fill="none"/>`;
    s += `<ellipse cx="${cx - 18}" cy="64" rx="8" ry="5" fill="rgba(255,220,150,.55)"/>`;
    s += `<path d="M${cx - 3},54 Q${cx - 4},40 ${cx + 6},34" stroke="#6b4a2b" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${cx + 6},40 q10,-6 14,4" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    return cropDoc(96, 106, s);
  },
  watermelon: () => {
    const cx = 48; let s = leaf(cx - 22, 58, 26, -150, 11, G1) + leaf(cx + 20, 56, 26, -30, 11, G3);
    s += `<ellipse cx="${cx}" cy="76" rx="40" ry="22" fill="#4f9e36" stroke="${OL}" stroke-width="3"/>`;
    for (const dx of [-26, -12, 2, 16, 30]) s += `<path d="M${cx + dx},55 Q${cx + dx + 8},76 ${cx + dx},97" stroke="#2f6a2a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    s += `<ellipse cx="${cx}" cy="76" rx="40" ry="22" fill="none" stroke="${OL}" stroke-width="3"/>`;
    s += `<ellipse cx="${cx - 18}" cy="66" rx="10" ry="5" fill="rgba(220,255,200,.45)"/>`;
    s += `<path d="M${cx + 30},62 q10,-8 4,-16" stroke="${G2}" stroke-width="2.5" fill="none"/>`;
    return cropDoc(96, 104, s);
  },
  // 블루베리: 둥근 덤불에 남색 열매 송이 (열매마다 끝에 별 모양 꽃받침)
  blueberry: () => {
    const cx = 48; let s = `<path d="M${cx},100 v-14 M${cx - 10},100 q2,-10 6,-16 M${cx + 10},100 q-2,-10 -6,-16" stroke="#6b4a2b" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    for (const [a, l, c] of [[-175, 34, G1], [-5, 34, G1], [-150, 32, G3], [-30, 32, G3], [-125, 30, G1], [-55, 30, G1], [-100, 26, G3], [-80, 26, G3]]) s += leaf(cx, 84, l, a, 11, c);
    for (const [x, y, r] of [[48, 70, 22], [30, 80, 17], [66, 79, 17]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${G1}" stroke="${OL}" stroke-width="2.2"/>`;
    for (const [x, y, r] of [[42, 62, 9], [60, 70, 7], [26, 76, 6]]) s += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.6}" fill="${G3}"/>`;
    const berry = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#3d4fa8" stroke="${OL}" stroke-width="2"/>` +
      `<circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#9fb4ec" opacity=".8"/>` +
      `<path d="M${x - 2},${y - r + 2} l2,1.5 l2,-1.5" stroke="#22285a" stroke-width="1.4" fill="none"/>`;
    for (const [x, y] of [[26, 80], [34, 86], [22, 88]]) s += berry(x, y, 5.5);
    for (const [x, y] of [[50, 64], [58, 70], [46, 72]]) s += berry(x, y, 5.5);
    for (const [x, y] of [[70, 82], [76, 76], [66, 88]]) s += berry(x, y, 5);
    s += `<ellipse cx="${cx}" cy="98" rx="24" ry="5" fill="#6b4226" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(96, 104, s);
  },
};
const HINT = { carrot: '#f08a24', tomato: '#e0412f', corn: '#f7d64a', strawberry: '#fffbe8', pumpkin: '#f08a24', watermelon: '#86c94c', blueberry: '#3d4fa8' };

// ======================= 아이콘 =======================
const ICONS = {
  coin: `<circle cx="32" cy="32" r="26" fill="#f2b632" stroke="${OL}" stroke-width="4"/><circle cx="32" cy="32" r="18" fill="#ffd24a" stroke="#c98a1a" stroke-width="3"/><path d="M26,24 v16 M32,22 v20 M38,24 v16" stroke="#c98a1a" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="20" rx="6" ry="3" fill="rgba(255,255,255,.6)"/>`,
  sun: [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M32,32 l-5,-26 l10,0 z" fill="#ffb42a" stroke="${OL}" stroke-width="3" stroke-linejoin="round" transform="rotate(${a} 32 32)"/>`).join('') + `<circle cx="32" cy="32" r="16" fill="#ffd84a" stroke="${OL}" stroke-width="4"/><ellipse cx="27" cy="26" rx="5" ry="3" fill="rgba(255,255,255,.6)"/>`,
  water: `<path d="M32,6 Q50,30 50,40 A18,18 0 0 1 14,40 Q14,30 32,6 Z" fill="#4aa3e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M22,40 q0,8 8,11" stroke="#bfe4ff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  fert: `<rect x="24" y="4" width="16" height="10" rx="3" fill="#c9a06a" stroke="${OL}" stroke-width="3.5"/><path d="M26,14 h12 v8 q12,6 12,18 v14 q0,6 -6,6 h-24 q-6,0 -6,-6 v-14 q0,-12 12,-18 z" fill="#6fc24a" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><rect x="18" y="38" width="28" height="14" rx="3" fill="#fffbe8" stroke="${OL}" stroke-width="2.5"/><path d="M26,45 h12 M32,41 v8" stroke="#3f8a2c" stroke-width="3" stroke-linecap="round"/><path d="M20,30 q2,-6 8,-8" stroke="#b9f08a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};

// ======================= 출력 =======================
const sprites = {};
const put = (name, spr) => (sprites[name] = spr);



for (const dir of ['down', 'up', 'right', 'left']) for (const fr of [0, 1]) put(`farmer-${dir}-${fr}`, clawd(dir, fr));

for (const crop of Object.keys(READY)) {
  STAGES.forEach((fn, i) => put(`crop-${crop}-${i}`, fn(HINT[crop])));
  put(`crop-${crop}-4`, READY[crop]());
}
// Codex 농부 (작물 뒤에 만들어 기존 그림의 id 가 바뀌지 않게)
for (const dir of ['down', 'up', 'right', 'left']) for (const fr of [0, 1]) put(`codex-${dir}-${fr}`, clawd(dir, fr, 'codex'));
// 🌟 황금열매 (숙련 5등급 보상 작물): 빛무리 속 큰 금빛 열매 하나 · 잎 한 장 · 반짝이 (기존 그림 id 가 바뀌지 않게 맨 뒤에)
STAGES.forEach((fn, i) => put(`crop-golden-${i}`, fn('#ffc72c')));
put('crop-golden-4', (() => {
  const cx = 48, cy = 68;
  const star = (x, y, r) => `<path d="M${x},${y - r} Q${x + r * 0.18},${y - r * 0.18} ${x + r},${y} Q${x + r * 0.18},${y + r * 0.18} ${x},${y + r} Q${x - r * 0.18},${y + r * 0.18} ${x - r},${y} Q${x - r * 0.18},${y - r * 0.18} ${x},${y - r} Z" fill="#fffbe0" stroke="#e9a31c" stroke-width="1.2"/>`;
  let s = `<defs><radialGradient id="gfHalo"><stop offset="0" stop-color="#fff3a0" stop-opacity=".9"/><stop offset=".6" stop-color="#ffd84a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="gfBody" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff4b0"/><stop offset=".45" stop-color="#ffcf33"/><stop offset="1" stop-color="#d98a10"/></radialGradient></defs>`;
  s += `<circle cx="${cx}" cy="${cy - 4}" r="44" fill="url(#gfHalo)"/>`;
  s += `<ellipse cx="${cx}" cy="98" rx="22" ry="4.5" fill="rgba(80,50,10,.35)"/>`;
  // 사과 모양 열매: 위가 살짝 파이고 아래가 둥근
  s += `<path d="M${cx},${cy - 20} C${cx + 8},${cy - 30} ${cx + 32},${cy - 26} ${cx + 30},${cy + 2} C${cx + 29},${cy + 22} ${cx + 14},${cy + 30} ${cx},${cy + 26} C${cx - 14},${cy + 30} ${cx - 29},${cy + 22} ${cx - 30},${cy + 2} C${cx - 32},${cy - 26} ${cx - 8},${cy - 30} ${cx},${cy - 20} Z" fill="url(#gfBody)" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`;
  s += `<path d="M${cx - 18},${cy - 8} Q${cx - 20},${cy + 6} ${cx - 12},${cy + 16}" stroke="#fffbe0" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>`;
  s += `<ellipse cx="${cx - 12}" cy="${cy - 14}" rx="5" ry="3.5" fill="#fffef2" transform="rotate(-30 ${cx - 12} ${cy - 14})"/>`;
  s += `<path d="M${cx + 16},${cy + 18} Q${cx + 24},${cy + 8} ${cx + 24},${cy - 4}" stroke="#b86c08" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".6"/>`;
  s += `<path d="M${cx},${cy - 19} Q${cx - 1},${cy - 30} ${cx + 5},${cy - 36}" stroke="#6b4a2b" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  s += leaf(cx + 3, cy - 30, 24, -20, 11, G3);
  s += star(cx + 31, cy - 30, 7) + star(cx - 33, cy - 16, 5) + star(cx + 36, cy + 14, 4.5);
  return cropDoc(96, 104, s);
})());

// 🥕 밧줄 당기기 자세 (당근 로켓 뽑기) — 기존 그림 id 가 바뀌지 않게 맨 뒤에
for (const pose of ['pull', 'fall']) for (const kind of ['claude', 'codex']) for (const dir of ['right', 'left']) for (const fr of [0, 1]) put(`${kind === 'codex' ? 'codex' : 'farmer'}-${pose}-${dir}-${fr}`, clawd(dir, fr, kind, pose));

// 🍇 포도 (Lv.18) · 🍍 파인애플 (Lv.24): 후반 작물 — 기존 그림 id 가 바뀌지 않게 맨 뒤에
const LATE = {
  // 포도: 나무 지지대에 덩굴 잎, 보랏빛 송이 두 개 (알마다 하이라이트)
  grape: () => {
    const cx = 48; let s = '';
    s += `<path d="M${cx - 24},100 v-62 M${cx + 24},100 v-62" stroke="#8a5a34" stroke-width="5" stroke-linecap="round"/>`;
    s += `<path d="M${cx - 30},40 h60" stroke="#8a5a34" stroke-width="5" stroke-linecap="round"/>`;
    s += `<path d="M${cx - 24},100 v-62 M${cx + 24},100 v-62 M${cx - 30},40 h60" stroke="${OL}" stroke-width="1.2" fill="none" opacity=".5"/>`;
    s += `<path d="M${cx},100 Q${cx - 6},72 ${cx},44" stroke="#6b4a2b" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    for (const [x, y, a, l, c] of [[cx, 46, -160, 26, G1], [cx, 46, -20, 26, G1], [cx, 44, -120, 22, G3], [cx, 44, -60, 22, G3], [cx - 20, 42, -100, 18, G3], [cx + 20, 42, -80, 18, G1]]) s += leaf(x, y, l, a, 11, c);
    s += `<path d="M${cx + 22},40 q8,4 6,12 q-2,6 4,8" stroke="${G2}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    const bunch = (x, y, k) => {
      let o = `<path d="M${x},${y - 6} v-8" stroke="#6b4a2b" stroke-width="2.5" stroke-linecap="round"/>`;
      for (const [dx, dy] of [[-8, 0], [0, 0], [8, 0], [-4, 8], [4, 8], [-8, 15], [0, 15], [8, 15], [-4, 22], [4, 22], [0, 29]]) {
        const bx = x + dx * k, by = y + dy * k, r = 5.2 * k;
        o += `<circle cx="${bx}" cy="${by}" r="${r}" fill="#7b3fa0" stroke="${OL}" stroke-width="1.8"/><circle cx="${bx - r * 0.35}" cy="${by - r * 0.35}" r="${r * 0.32}" fill="#d9b4f0" opacity=".8"/>`;
      }
      return o;
    };
    s += bunch(cx - 12, 58, 1) + bunch(cx + 13, 54, 0.85);
    s += `<ellipse cx="${cx}" cy="100" rx="28" ry="5" fill="#6b4226" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(96, 108, s);
  },
  // 파인애플: 뾰족한 잎 덤불 위에 노란 열매(마름모 결) + 열매 꼭대기 초록 왕관
  pineapple: () => {
    const cx = 48; let s = '';
    const spike = (x, y, len, ang, w, col) => {
      const r = (ang * Math.PI) / 180, ex = x + Math.cos(r) * len, ey = y + Math.sin(r) * len, nx = -Math.sin(r) * w, ny = Math.cos(r) * w;
      return `<path d="M${f1(x + nx)},${f1(y + ny)} L${f1(ex)},${f1(ey)} L${f1(x - nx)},${f1(y - ny)} Z" fill="${col}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>`;
    };
    for (const [a, l, c] of [[-172, 36, G2], [-8, 36, G2], [-150, 34, G1], [-30, 34, G1], [-135, 26, G3], [-45, 26, G3]]) s += spike(cx, 96, l, a, 5, c);
    const by = 72, rx = 17, ry = 22;
    const clip = 'pnClip';
    s += `<defs><clipPath id="${clip}"><ellipse cx="${cx}" cy="${by}" rx="${rx}" ry="${ry}"/></clipPath></defs>`;
    s += `<ellipse cx="${cx}" cy="${by}" rx="${rx}" ry="${ry}" fill="#f2b632"/>`;
    s += `<g clip-path="url(#${clip})">`;
    s += `<rect x="${cx + 4}" y="${by - ry}" width="${rx}" height="${ry * 2}" fill="#d9891c" opacity=".55"/>`;
    for (let k = -3; k <= 3; k++) s += `<path d="M${cx - rx + k * 9},${by - ry} l${rx * 2},${ry * 2} M${cx + rx + k * 9},${by - ry} l${-rx * 2},${ry * 2}" stroke="#a8641a" stroke-width="1.8"/>`;
    for (let r = 0; r < 5; r++) for (let c = -2; c <= 2; c++) s += `<circle cx="${cx + c * 9 + (r % 2) * 4.5}" cy="${by - 16 + r * 8}" r="1.3" fill="#7a4512"/>`;
    s += `<ellipse cx="${cx - 7}" cy="${by - 10}" rx="4" ry="7" fill="#fff1b0" opacity=".55"/>`;
    s += `</g><ellipse cx="${cx}" cy="${by}" rx="${rx}" ry="${ry}" fill="none" stroke="${OL}" stroke-width="2.6"/>`;
    for (const [a, l, c] of [[-120, 22, G1], [-60, 22, G1], [-105, 26, G3], [-75, 26, G3], [-90, 30, G1]]) s += spike(cx, by - ry + 3, l, a, 4, c);
    s += `<ellipse cx="${cx}" cy="100" rx="24" ry="5" fill="#6b4226" stroke="${OL}" stroke-width="2"/>`;
    return cropDoc(96, 108, s);
  },
};
const LATE_HINT = { grape: '#7b3fa0', pineapple: '#f2b632' };
for (const crop of Object.keys(LATE)) {
  STAGES.forEach((fn, i) => put(`crop-${crop}-${i}`, fn(LATE_HINT[crop])));
  put(`crop-${crop}-4`, LATE[crop]());
}

fs.mkdirSync(OUT, { recursive: true });
const meta = { scale: S, sprites: {} };
for (const [name, spr] of Object.entries(sprites)) {
  fs.writeFileSync(path.join(OUT, `${name}.svg`), spr.svg);
  const { svg, ...m } = spr;
  meta.sprites[name] = m;
}
for (const [name, body] of Object.entries(ICONS)) fs.writeFileSync(path.join(OUT, `icon-${name}.svg`), svgDoc(64, 64, body));
fs.writeFileSync(path.join(OUT, 'sprites.json'), JSON.stringify(meta, null, 1));
console.log(`${Object.keys(sprites).length} sprites + ${Object.keys(ICONS).length} icons → ${OUT}`);
