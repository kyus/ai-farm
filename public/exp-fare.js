// 🗺️ 숲의 심장에 낼 지도: 야영지 가방에서 고름.
// 어느 지도를 내도 들어가는 곳은 같음 → 쉬운 지도를 내는 게 이득. ★★ 부터는 전설 펫이 나올 수 있는 귀한 지도라 표시를 달고, 내기 전에 꼭 물어봄.
import { t } from './i18n.js';
import { THEMES, legendOf, beadOdds, growOdds, recOf } from './expedition.js';
import { TAU, INK } from './stage-kit.js';

export function woodBoard(c, x, y, w, h) { // 나무 선반
  c.fillStyle = 'rgba(8,6,2,.5)'; c.beginPath(); c.roundRect(x + 2, y + 10, w, h, 20); c.fill(); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#a9713c'); g.addColorStop(1, '#6a4120'); c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 20); c.stroke(); c.fill();
  c.strokeStyle = 'rgba(56,30,10,.4)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { const Y = y + (h / 8) * i; c.beginPath(); c.moveTo(x + 14, Y); c.bezierCurveTo(x + w * .3, Y - 5, x + w * .7, Y + 6, x + w - 14, Y - 1); c.stroke(); } c.strokeStyle = 'rgba(255,221,160,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 18, y + 5); c.lineTo(x + w - 18, y + 5); c.stroke(); c.fillStyle = '#3f2510'; for (const X of [x + 16, x + w - 16]) for (const Y of [y + 18, y + h - 16]) { c.beginPath(); c.arc(X, Y, 4.5, 0, TAU); c.fill(); }
}
export function mapPaper(c, x, y, k, star) { // 별마다 종이 빛깔이 다른 지도
  c.save(); c.translate(x, y); c.scale(k, k); c.rotate(-.06); c.lineJoin = 'round'; c.fillStyle = ['#f3e2b2', '#bfe0d8', '#d9c2f2'][star - 1]; c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-17, -12); c.lineTo(-6, -16); c.lineTo(6, -12); c.lineTo(17, -16); c.lineTo(17, 11); c.lineTo(6, 15); c.lineTo(-6, 11); c.lineTo(-17, 15); c.closePath(); c.stroke(); c.fill();
  c.strokeStyle = 'rgba(70,40,14,.28)'; c.lineWidth = 1.4; for (const X of [-6, 6]) { c.beginPath(); c.moveTo(X, X < 0 ? -15 : -11); c.lineTo(X, X < 0 ? 11 : 14); c.stroke(); } c.strokeStyle = '#7a4a22'; c.lineWidth = 2; c.setLineDash([2.5, 3]); c.beginPath(); c.moveTo(-12, 7); c.quadraticCurveTo(-5, -7, 3, 2); c.stroke(); c.setLineDash([]); c.strokeStyle = '#c8402c'; c.lineWidth = 2.8; c.lineCap = 'round'; c.beginPath(); c.moveTo(7, -6); c.lineTo(13, 0); c.moveTo(13, -6); c.lineTo(7, 0); c.stroke(); c.restore();
}
export const fareKey = (f) => (f ? `${f.star}.${f.theme}` : ''), fareOf = (key) => ({ star: Number(key[0]), theme: key.slice(2) });
export const fareName = (f) => `${'★'.repeat(f.star)} ${t(THEMES[f.theme]?.name || '')}`;
// 가진 지도를 별·스테이지마다 (쉬운 것부터). held: 낼 지도로 이미 꺼내 둔 한 장도 셈
export function fareList(v, held) {
  const xs = (v.mapKinds || []).map((k) => ({ ...k })); if (held) { const x = xs.find((k) => k.star === held.star && k.theme === held.theme); if (x) x.n++; else xs.push({ star: held.star, theme: held.theme, n: 1 }); }
  return xs.sort((a, b) => recOf(a.star, a.theme) - recOf(b.star, b.theme));
}
// 그 지도로 탐험하면 나올 수도 있는 전설 { id, name } (없으면 null): 이미 얻었으면 키우는 것으로
export function farePrize(f, v) {
  const L = f && legendOf(f.theme); if (!L) return null; const won = v.grow && [].concat(v.bead || []).includes(L.id);
  return won ? (growOdds(f.star, f.theme) > 0 ? { id: L.grow.id, name: L.grow.name, won: true } : null) : beadOdds(f.star, f.theme) > 0 ? { id: L.id, name: L.name } : null;
}
export const fareWarn = (f, prize) => t('여기에 쓰긴 아까워요. 이 지도로 {place}에 가면 {name|이} 나올 수도 있어요', { place: t(THEMES[f.theme].name), name: t(prize.name) }); // 귀한 지도를 내기 전에: 숲의 심장이 아니라 제 던전에서 나온다는 뜻이 되게 곳 이름을 적음
// 지도 이름표를 늘어놓음: 셋까지 한 줄, 넘으면 두 줄. [x0, y0, w, h] 안에
export function drawFares({ c, kit, gift, now, hover, spots }, v, list, picked, [x0, y0, w, h], pre) {
  const rows = list.length > 3 ? 2 : 1, cols = rows > 1 ? Math.ceil(list.length / 2) : list.length, gap = 7, ch = (h - (rows - 1) * gap) / rows, cw = Math.min(w * .49, (w - (cols - 1) * gap) / cols), size = Math.min(23, ch * .64);
  list.forEach((f, i) => {
    const row = Math.floor(i / cols), x = x0 + w / 2 + (i % cols - (cols - 1) / 2) * (cw + gap), y = y0 + ch / 2 + row * (ch + gap), k = `${pre}${fareKey(f)}`, on = picked === fareKey(f), hot = hover === k, prize = farePrize(f, v), px = Math.min(ch * .36, 17);
    c.save(); if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .4 + Math.sin(now / 300) * .1; c.drawImage(kit.glow('#ffc13d'), x - cw * .62, y - ch * 1.1, cw * 1.24, ch * 2.2); c.restore(); }
    c.fillStyle = on ? '#8a5829' : '#4c2d16'; c.strokeStyle = on ? '#ffd65a' : hot ? '#e8b873' : INK; c.lineWidth = on ? 4 : 5; c.beginPath(); c.roundRect(x - cw / 2, y - ch / 2, cw, ch, 10); c.stroke(); c.fill();
    mapPaper(c, x - cw / 2 + px + 8, y, px / 17, f.star); const many = f.n > 1 ? `×${f.n}` : '', name = fareName(f), left = x - cw / 2 + px * 2 + 16; c.font = `${size * .9}px 'Jua'`; const mw = many ? c.measureText(many).width + 8 : 0, room = cw - px * 2 - 26 - mw - (prize ? px * 2.5 : 0); c.font = `${size}px 'Jua'`;
    kit.text(name, left, y + 1, Math.min(size, size * room / c.measureText(name).width), { align: 'left', fill: on ? '#ffe9a0' : '#fff4d6' }); if (many) kit.text(many, x + cw / 2 - 9 - (prize ? px * 2.5 : 0), y + 1, size * .9, { align: 'right' });
    if (prize) { const X = x + cw / 2 - px * 1.45, z = px * 4.4; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55 + Math.sin(now / 420) * .2; c.drawImage(kit.glow('#ffcf4d'), X - z / 2, y - z / 2, z, z); c.restore(); gift(prize.id, X, y, px * (prize.won ? .85 : .52)) /* 방석에 놓인 구슬·알은 옆으로 넓은 그림 */; }
    c.restore(); spots.push({ k, x, y, w: cw / 2, h: ch / 2 });
  });
}
