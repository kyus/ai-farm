// 🚩 작전판: 싸우며 쌓인 지휘 경험치로 레벨이 오를 때마다 스킬을 하나씩 찍는 곳 (야영지 lobby.js 가 부름 · 규칙은 expedition.js 의 SKILLS)
import { t } from './i18n.js';
import { SKILLS, ORDER, cmdAt, cmdGain, cmdSpent, canLearn, canDrop, dropFirst, speciesOf } from './expedition.js';
import { actGlyph } from './command.js';
import { TAU, INK, clamp, E } from './stage-kit.js';

const LINE = { hit: ['공격', '#ff9d5a', '#a8431f', 62], care: ['돌봄', '#8fdc5a', '#3f7d2a', 58], guard: ['수호', '#7cc4ff', '#2f69a8', 58], farm: ['농부', '#ffd65a', '#8a5a12', 38] };
const SAY = { // [이름, 언제, 한 줄]
  aim: ['집중 공격', '적이 여럿일 때', '누구부터 칠지 골라요'], atk: ['힘 북돋기', '직접 지휘하는 싸움', '모두의 힘이 세져요'], gift: ['재주 부르기', '보스전 · 용과 구미호 차례', '재주를 아껴 뒀다 원할 때 써요'],
  chain: ['몰아치기', '직접 지휘하는 싸움', '쉬지 않고 때리면 점점 아파요'], charge: ['힘 모으기', '보스전 · 돌격 펫 차례', '한 차례 쉬고 크게 때려요'], snipe: ['급소 노리기', '보스전 · 날쌘 펫 차례', '빗나가기 쉽지만 아주 아파요'], mark: ['약점 살피기', '보스전 · 정찰 펫 차례', '다음 친구가 약점을 때려요'],
  heal: ['돌보기', '보스전 · 치유 펫 차례', '누구를 치료할지 골라요'], wrap: ['감싸기', '보스전 · 치유 펫 차례', '맞기 전에 미리 감싸 줘요'], tend: ['돌봄 솜씨', '직접 지휘하는 싸움', '치료하고 감싸는 양이 늘어요'],
  share: ['나눠 감싸기', '보스전 · 치유 펫 차례', '모두를 함께 감싸 줘요'],
  block: ['막아서기', '보스전 · 수호 펫 차례', '보스의 공격을 대신 맞아요'], riposte: ['되받아치기', '보스전 · 막아서는 동안', '맞으면 바로 되돌려줘요'], brace: ['웅크리기', '보스전 · 수호 펫 차례', '다 같이 몸을 낮춰 덜 아파요'],
  horn: ['호루라기', '보스전마다 셋 중 하나만', '고른 펫이 한 번 더 움직여요'], snack: ['새참 던지기', '보스전마다 셋 중 하나만', '다 같이 먹고 힘을 내요'], flag: ['깃발 흔들기', '보스전마다 셋 중 하나만', '보스가 깃발에 한눈팔아요'], hide: ['단단한 몸', '직접 지휘하는 싸움', '모두 덜 아파요'],
};
const NOBODY = { guard: '함께 갈 수호 펫이 아직 없어요', healer: '함께 갈 치유 펫이 아직 없어요', striker: '함께 갈 돌격 펫이 아직 없어요', nimble: '함께 갈 날쌘 펫이 아직 없어요', scout: '함께 갈 정찰 펫이 아직 없어요' };
const ROLE = { charge: 'striker', snipe: 'nimble', mark: 'scout', heal: 'healer', wrap: 'healer', tend: 'healer', share: 'healer', block: 'guard', riposte: 'guard', brace: 'guard' }; // 이 스킬을 쓰는 펫
const pc = (id, n) => `${(cmdGain(id, n) * 100).toFixed(1)}%`;
const INKY = { fill: '#4a2b12', stroke: 'rgba(255,242,208,.85)', lw: 5 };

export function skillGlyph(c, kit, id, s) {
  if (['heal', 'wrap', 'share', 'block', 'riposte', 'brace', 'charge', 'snipe', 'mark', 'horn', 'snack', 'flag'].includes(id)) return actGlyph(c, kit, id, s);
  c.save(); c.lineJoin = c.lineCap = 'round'; const two = (f, w, col) => { c.strokeStyle = INK; c.lineWidth = w + 5; f(); c.stroke(); c.strokeStyle = col; c.lineWidth = w; f(); c.stroke(); };
  if (id === 'aim') { for (const [r, col] of [[s, INK], [s * .84, '#ff6a45'], [s * .56, '#fff4e0'], [s * .3, '#ff6a45']]) { c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); } }
  else if (id === 'chain') { for (const [x, k, col] of [[-.62, .5, '#ffe9a0'], [-.12, .74, '#ffc04a'], [.5, 1, '#ff7a3a']]) two(() => { c.beginPath(); c.moveTo((x + .26 * k) * s, -s * .8 * k); c.quadraticCurveTo((x + .16 * k) * s, s * .1 * k, (x - .34 * k) * s, s * .84 * k); }, 4 + k * 2.4, col); }
  else if (id === 'atk') { c.save(); c.translate(-s * .16, s * .06); actGlyph(c, kit, 'hit', s * .92); c.restore(); plus(s * .62, s * .5); }
  else if (id === 'tend') { const heart = () => { c.beginPath(); c.moveTo(0, s * .82); c.bezierCurveTo(-s * 1.25, -s * .05, -s * .62, -s * .98, 0, -s * .36); c.bezierCurveTo(s * .62, -s * .98, s * 1.25, -s * .05, 0, s * .82); }; c.strokeStyle = INK; c.lineWidth = 7; heart(); c.stroke(); c.fillStyle = '#ff8fa6'; heart(); c.fill(); c.strokeStyle = '#ffe3ea'; c.lineWidth = 3; c.beginPath(); c.arc(-s * .4, -s * .24, s * .24, 2.7, 4.3); c.stroke(); plus(s * .62, s * .5); }
  else if (id === 'hide') { c.save(); c.translate(-s * .12, 0); actGlyph(c, kit, 'block', s * .9); c.restore(); plus(s * .62, s * .5); }
  else { c.save(); c.translate(-s * .34, s * .12); actGlyph(c, kit, 'foxfire', s * .76); c.restore(); c.save(); c.translate(s * .42, -s * .3); actGlyph(c, kit, 'breath', s * .52); c.restore(); }
  c.restore();
  function plus(x, y) { const r = s * .34; two(() => { c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); }, 5, '#ffe27a'); }
}

// 지휘 경험치 막대: 농부 머리 위(싸운 뒤)와 작전판 위쪽. at: 지금까지의 경험치 (소수여도 됨 — 차오르는 중)
export function leadGauge(c, kit, { x, y, w, at, gain = 0, a = 1 }) {
  const L = cmdAt(at), v = clamp(L.xp / L.need, 0, 1); name = t('지휘 Lv.{n}', { n: L.lv }); c.save(); c.globalAlpha *= a; c.font = "25px 'Jua'"; const room = w - (gain ? c.measureText(`+${gain}`).width + 8 : 0), size = Math.min(25, 25 * room / c.measureText(name).width); kit.text(name, x - w / 2, y - 21, size, { align: 'left', fill: '#fff1b8' }); if (gain) kit.text(`+${gain}`, x + w / 2, y - 20, 23, { align: 'right', fill: '#ffd65a' }); kit.gauge(x - w / 2, y - 5, w, 12, v, v, ['#ffe98a', '#f0942c']); c.restore(); return L.lv;
}

export function createTactics({ faceOf, pic, c, kit, view, now, hover, spots, plank, fit }) {
  let at = '', lit = {}; const lead = () => view().command, know = () => lead()?.know || {}, has = (id) => know()[id] || 0, pts = () => lead()?.pts || 0, legend = () => view().roster.some((p) => SKILLS.gift.own.includes(speciesOf(p.pet)));
  const shown = () => Object.keys(SKILLS).filter((id) => !SKILLS[id].own || has(id) || legend()), open = (id) => !has(id) || !!SKILLS[id].gain, can = (id) => pts() > 0 && canLearn(id, know()), ready = (id) => (!SKILLS[id].after || !!has(SKILLS[id].after)) && (!SKILLS[id].need || cmdSpent(know()) >= SKILLS[id].need);
  const target = () => (at && shown().includes(at) ? at : shown().find(can) || shown()[0]);
  const X = { hit: 368, care: 575, guard: 742, farm: 868 }, Y = [212, 302, 392], SLATE = [232, 94, 692, 372]; // SLATE: 칠판 그림에서 글을 쓰는 안쪽 (그림 좌표 133,172 · 1305×676)
  function place(id) { return { aim: [X.hit, Y[0]], chain: [X.hit - 81, Y[1]], charge: [X.hit, Y[1]], snipe: [X.hit + 81, Y[1]], atk: [X.hit - 81, Y[2]], gift: [X.hit, Y[2]], mark: [X.hit + 81, Y[2]], heal: [X.care, Y[0]], wrap: [X.care, Y[1]], share: [X.care - 41, Y[2]], tend: [X.care + 41, Y[2]], block: [X.guard, Y[0]], riposte: [X.guard - 41, Y[1]], brace: [X.guard + 41, Y[1]], hide: [X.guard, Y[2]], horn: [X.farm, Y[0]], snack: [X.farm, Y[1]], flag: [X.farm, Y[2]] }[id]; }
  function chalk(go, col, w, a) { // 분필 선: 같은 길을 조금씩 어긋나게 두 번
    c.save(); c.lineCap = 'round'; c.strokeStyle = col; for (const [dx, dy, k, m, d] of [[0, 0, 1, .8, [9, 2, 14, 1.5, 6, 2.5]], [.9, -.7, .5, .7, [3, 4, 7, 3]]]) { c.globalAlpha = a * m; c.lineWidth = w * k; c.setLineDash(d); c.save(); c.translate(dx, dy); c.beginPath(); go(); c.stroke(); c.restore(); } c.restore();
  }
  function rope(id) { // 앞 스킬에서 이어지는 분필 줄: 배운 만큼 밝아짐
    const f = SKILLS[id].after; if (!f) return; const [x0, y0] = place(f), [x1, y1] = place(id), on = has(id), col = on ? LINE[SKILLS[id].line][1] : '#efe9d6'; chalk(() => { c.moveTo(x0, y0 + 24); c.quadraticCurveTo(x0 + (x1 - x0) * .2, (y0 + y1) / 2 + 8, x1, y1 - 24); }, col, on ? 6 : 4, on ? 1 : ready(id) ? .6 : .26);
  }
  function node(id) {
    const [x, y] = place(id), n = has(id), k = can(id), hot = hover() === `lb:skill:${id}`, pick = target() === id, col = LINE[SKILLS[id].line][1], since = lit[id] ? clamp(1 - (now() - lit[id]) / 620, 0, 1) : 0, z = (hot ? 1.08 : 1) + Math.sin(since * Math.PI) * .28;
    if (n || k) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = n ? .3 + since * .6 : .28 + Math.sin(now() / 260) * .16; c.drawImage(kit.glow(n ? col : '#ffd65a'), x - 66, y - 66, 132, 132); c.restore(); }
    c.save(); c.translate(x, y); c.scale(z, z); if (!n && !ready(id)) c.globalAlpha = .5; kit.wood(0, 0, 32, n ? col : pick ? '#ffe08a' : ''); c.fillStyle = n ? '#4d2f16' : '#2c1809'; c.beginPath(); c.arc(0, 0, 25, 0, TAU); c.fill(); c.save(); if (!n) c.globalAlpha *= ready(id) ? .72 : .4; skillGlyph(c, kit, id, 18); c.restore();
    if (pick) { c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 38, 0, TAU); c.stroke(); } c.restore();
    if (SKILLS[id].gain && n) { kit.wood(x + 27, y - 24, 12, '#ffd65a'); kit.text(String(n), x + 27, y - 23, 18); }
    if (k) { const b = hover() === `lb:add:${id}` ? 1.4 : 1 + Math.sin(now() / 200) * .1; c.save(); c.translate(x + 27, y + 22); c.scale(b, b); c.fillStyle = '#ffd65a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.stroke(); c.fill(); c.strokeStyle = '#5a3208'; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); c.moveTo(0, -5); c.lineTo(0, 5); c.stroke(); c.restore(); }
    const name = t(SAY[id][0]); kit.text(name, x, y + 46, fit(name, 20, 77), { fill: n ? '#fff4d6' : ready(id) ? '#e8cf9c' : '#a08a6a' }); spots().push({ k: `lb:skill:${id}`, x, y: y + 6, w: 40, h: 44 }); if (k) spots().push({ k: `lb:add:${id}`, x: x + 27, y: y + 22, w: 17, h: 17 }); // + 를 누르면 바로 배움
  }
  return {
    get pts() { return pts(); }, get target() { return target(); }, choose(id) { at = id; }, spark(id) { lit[id] = now(); at = id; }, place,
    easel(x, y, live) { // live: 다른 판이 덮고 있지 않을 때만 눌림 · 모닥불 곁에 세워 둔 작전판: 찍을 것이 있으면 빛나고 개수가 붙음
      const n = now(), hot = hover() === 'lb:tact:', p = pts(), z = hot ? 1.06 : 1; if (p) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + Math.sin(n / 300) * .2; c.drawImage(kit.glow('#ffc13d'), x - 100, y - 168, 200, 200); c.restore(); }
      const im = pic('tactics-easel'), h = 132; c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = 'rgba(8,6,2,.4)'; c.beginPath(); c.ellipse(4, -4, 44, 8, 0, 0, TAU); c.fill(); if (im) c.drawImage(im, -h * im.width / im.height / 2, -h, h * im.width / im.height, h); c.restore();
      kit.text(t('작전판'), x, y + 12, 20, { fill: p ? '#ffe9a0' : '#fff4d6' }); if (p) { const b = 1 + Math.abs(Math.sin(n / 260)) * .12; c.save(); c.translate(x + 45, y - 104); c.scale(b, b); c.fillStyle = '#e2563a'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke(); c.fill(); kit.text(String(p), 0, 1, 21); c.restore(); }
      if (live) spots().push({ k: 'lb:tact:', x, y: y - 50, w: 48, h: 68 });
    },
    board() {
      const L = lead(), p = pts(), said = p ? t('찍을 수 있는 스킬 {n}', { n: p }) : t('레벨이 오르면 하나씩 찍어요'); const im = pic('tactics-board'); if (im) { const [x0, y0, w, h] = SLATE, kx = w / 1305, ky = h / 676; c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 8; c.drawImage(im, x0 - 133 * kx, y0 - 172 * ky, im.width * kx, im.height * ky); c.restore(); } leadGauge(c, kit, { x: 370, y: 125, w: 206, at: L.total }); kit.text(said, 902, 116, fit(said, 23, 240), { align: 'right', fill: p ? '#ffe27a' : '#e6d0a4' });
      for (const x of [490, 658, 825]) chalk(() => { c.moveTo(x, 158); c.lineTo(x + 1.5, 456); }, '#efe9d6', 3, .34);
      for (const [k, [name, col, dark, w]] of Object.entries(LINE)) { const x = X[k]; c.fillStyle = dark; c.strokeStyle = INK; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - w, 146); c.lineTo(x + w, 146); c.lineTo(x + w - 11, 160); c.lineTo(x + w, 174); c.lineTo(x - w, 174); c.lineTo(x - w + 11, 160); c.closePath(); c.stroke(); c.fill(); kit.text(t(name), x, 161, 21, { fill: col }); }
      const ids = shown(); ids.forEach(rope); ids.forEach(node); if (Object.keys(know()).length) plank('lb:forget:', 566, 120, 124, t('다시 찍기'), 34, 19);
    },
    sheet() { // 오른쪽 양피지: 보고 있는 스킬
      const id = target(), k = SKILLS[id], n = has(id), [name, when, say] = SAY[id], [, col, dark] = LINE[k.line], x = 1096, y0 = 108, y1 = 520, hw = 146; c.save(); c.translate(x, 0); c.rotate(.012); c.fillStyle = 'rgba(8,6,2,.45)'; c.fillRect(-hw + 6, y0 + 10, hw * 2, y1 - y0); const g = c.createRadialGradient(0, 300, 40, 0, 300, 300); g.addColorStop(0, '#f7e6ba'); g.addColorStop(1, '#d3b073'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); for (let a = -hw; a <= hw; a += 14) c.lineTo(a, y0 + Math.sin(a / 13) * 3); for (let b = y0; b <= y1; b += 14) c.lineTo(hw + Math.sin(b / 17) * 3, b); for (let a = hw; a >= -hw; a -= 14) c.lineTo(a, y1 + Math.sin(a / 11) * 4); for (let b = y1; b >= y0; b -= 14) c.lineTo(-hw + Math.sin(b / 15) * 3, b); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#b8402c'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, y0 + 4, 9, 0, TAU); c.stroke(); c.fill();
      const line = (s, y, size, fill) => kit.text(s, 0, y, fit(s, size, 264), { ...INKY, fill }); kit.wood(0, 192, 50, col); c.fillStyle = '#4d2f16'; c.beginPath(); c.arc(0, 192, 41, 0, TAU); c.fill(); c.save(); c.translate(0, 192); skillGlyph(c, kit, id, 29); c.restore(); if (ROLE[id]) kit.roleIcon(ROLE[id], 44, 226, 15);
      line(t(name), 274, 33, '#4a2b12'); line(t(when), 305, 20, '#8a5a26'); line(t(say), 340, 22, dark);
      if (k.gain) { const m = id === 'hide' ? '-' : '+'; line(t({ atk: '힘', tend: '돌보는 양', hide: '맞는 피해' }[id]), 380, 21, '#4a2b12'); line(n ? `${m}${pc(id, n)} › ${m}${pc(id, n + 1)}` : `${m}${pc(id, 1)}`, 410, 29, '#2f7a3a'); } else if (id === 'block') line(t('막아서는 동안 피해 -{p}%', { p: Math.round((1 - ORDER.block) * 100) }), 372, 22, '#2f7a3a');
      else if (id === 'chain') { line(t('한 대마다 피해 +{p}%', { p: Math.round(ORDER.chain.step * 100) }), 384, 24, '#2f7a3a'); line(t('+{p}%까지 올라요', { p: Math.round(ORDER.chain.step * ORDER.chain.max * 100) }), 414, 20, '#4a2b12'); } else if (id === 'charge') line(t('다음 공격 피해 ×{n}', { n: ORDER.charge }), 374, 23, '#2f7a3a'); else if (id === 'snipe') line(t('맞을 확률 {p}% · 피해 ×{n}', { p: Math.round(ORDER.snipe.p * 100), n: ORDER.snipe.k }), 374, 22, '#2f7a3a'); else if (id === 'mark') line(t('꼭 맞고 피해 ×{n}', { n: ORDER.mark }), 374, 23, '#2f7a3a'); else if (id === 'share') line(t('감싸기의 {p}%씩 · 깨질 때까지', { p: Math.round(ORDER.share / ORDER.wrap * 100) }), 374, 21, '#2f7a3a'); else if (id === 'riposte') line(t('제 힘의 {p}%로 반격', { p: Math.round(ORDER.riposte * 100) }), 374, 23, '#2f7a3a'); else if (id === 'brace') line(t('모두 맞는 피해 -{p}%', { p: Math.round((1 - ORDER.brace) * 100) }), 374, 23, '#2f7a3a'); else if (id === 'snack') line(t('모두 체력 +{p}%', { p: Math.round(ORDER.snack * 100) }), 384, 25, '#2f7a3a'); else if (id === 'flag') line(t('다음 공격이 빗나가요'), 384, 23, '#2f7a3a'); else if (id === 'horn') line(t('펫 차례를 쓰지 않아요'), 384, 21, '#2f7a3a');
      if (ROLE[id] && !k.gain || id === 'gift') { // 이 스킬을 쓰는 펫들
        const pals = view().roster.filter((p, i, all) => !p.lent && (id === 'gift' ? k.own.includes(speciesOf(p.pet)) : p.role === ROLE[id]) && all.findIndex((q) => q.pet === p.pet) === i).slice(0, 5), y = ['block', 'charge', 'snipe', 'mark', 'share', 'riposte', 'brace'].includes(id) ? 412 : 396; pals.forEach((p, i) => { const X = (i - (pals.length - 1) / 2) * 48; kit.wood(X, y, 20, ''); c.fillStyle = '#6f9a4c'; c.beginPath(); c.arc(X, y, 18, 0, TAU); c.fill(); kit.faceDisc(faceOf(p), X, y, 18); }); if (!pals.length) line(t(NOBODY[ROLE[id]]), y, 20, '#b8402c');
      }
      const off = canDrop(id, know()), last = n && !off ? dropFirst(id, know()) : ''; if (last) { line(t('{name|을} 먼저 취소해요', { name: t(SAY[last][0]) }), can(id) ? 506 : 486, can(id) ? 17 : 20, '#b8402c'); if (!can(id)) line(t('배웠어요'), 456, 23, '#2f7a3a'); } else if (n); else if (!ready(id)) line(k.need ? t('스킬 {n}개를 배우면 열려요', { n: k.need }) : t('{name|을} 먼저 배워요', { name: t(SAY[k.after][0]) }), 470, 21, '#b8402c'); else if (!pts()) line(t('지휘 레벨이 오르면 찍을 수 있어요'), 470, 20, '#8a5a26'); c.restore();
      if (can(id)) plank('lb:learn:', off ? x - 56 : x, last ? 462 : 468, off ? 112 : 200, t(n ? '올리기' : '배우기'), 50, off ? 26 : 28); if (off) plank(`lb:drop:${id}`, can(id) ? x + 64 : x, 468, can(id) ? 112 : 170, t(k.gain ? '내리기' : '취소하기'), can(id) ? 50 : 46, 24);
    },
  };
}
