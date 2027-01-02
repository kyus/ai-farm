// 🖌️ 어탁: 직접 낚은 물고기에 먹을 발라 한지에 찍은 그림. 종이 한 장(paper)과 뜨는 모습(pressPrint), 농장에서 눌러 보는 창(openPrint)
import { t, tr, getLang } from './i18n.js';
import { isTrophy, kindOf, shadowLen } from './fish-fight.js';
const day = (at) => (at ? new Date(at).toLocaleDateString(getLang() === 'ko' ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '');
// 큰 물고기일수록 종이에 꽉 차게
const wide = (cm) => 66 + 34 * (shadowLen(cm) - 0.72) / 3.78;
export function paper(kind, { cm, at }, cls = '') {
  const k = kindOf(kind); return `<div class="fp-paper ${cls}"><div class="fp-pic"><img class="fp-ink" src="/assets/props/fish-ink-${kind}.webp" style="width:${wide(cm)}%" alt=""></div><div class="fp-words"><b>${tr(k.name)}</b><span>${cm}cm</span><small>${day(at)}</small></div><i class="fp-seal"></i>${isTrophy(kind, cm) ? `<span class="fp-big"><img src="/assets/props/fish-ribbon.webp" alt=""><b>${t('월척')}</b></span>` : ''}</div>`;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 먹을 바르고 → 한지를 덮어 → 두드리고 → 떼어 내면 찍혀 있음 → 글씨와 도장. 누르면 바로 끝으로
export async function pressPrint(box, kind, p, sfx) {
  const k = kindOf(kind), w = wide(p.cm); let skip = false; box.innerHTML = `<div class="fp-board"><div class="fp-pic"><img class="fp-fish" src="/assets/props/${k.art}.webp" style="width:${w}%" alt=""><img class="fp-fish fp-wet" src="/assets/props/${k.art}.webp" style="width:${w}%" alt=""></div></div>${paper(kind, p, 'blank')}`; box.onclick = () => { skip = true; };
  const sheet = box.querySelector('.fp-paper'), wet = box.querySelector('.fp-wet'), alive = () => box.isConnected, nap = async (ms) => { for (let n = 0; n < ms && !skip; n += 40) await wait(40); return alive(); };
  const brush = () => sfx.play(0, (at) => sfx.hiss(at, { dur: 0.34, gain: 0.1, type: 'bandpass', freq: 2100, q: 0.7 })), pat = () => sfx.play(0, (at) => { sfx.tone(at, { from: 150, to: 82, dur: 0.1, gain: 0.26 }); sfx.hiss(at, { dur: 0.07, gain: 0.09, type: 'lowpass', freq: 1300 }); });
  if (!await nap(350)) return; wet.classList.add('on'); brush(); if (!await nap(420)) return; if (!skip) brush(); if (!await nap(560)) return;
  sheet.classList.add('down'); if (!await nap(430)) return; for (let n = 0; n < 3; n++) { if (skip) break; sheet.classList.remove('pat'); void sheet.offsetWidth; sheet.classList.add('pat'); sheet.style.setProperty('--soak', 0.07 * (n + 1)); pat(); if (!await nap(250)) return; }
  sheet.classList.remove('pat'); sheet.classList.add('lift'); if (!skip) brush(); if (!await nap(300)) return; box.querySelector('.fp-board').remove(); sheet.classList.remove('blank', 'lift'); sheet.classList.add('open'); if (!await nap(420)) return; sheet.classList.add('words'); if (!await nap(380)) return;
  sheet.classList.add('sealed'); sfx.stamp(); box.onclick = null; if (isTrophy(kind, p.cm)) { if (!await nap(420)) return; sheet.classList.add('big'); sfx.bless(); }
}
// 농장에 걸린 어탁을 누르면 크게. 바깥을 누르거나 Esc 로 닫음
let pop = null;
export const printOpen = () => !!pop;
export function openPrint(kind, p) {
  if (!kindOf(kind) || !p) return; closePrint(); pop = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'print-pop' })); pop.innerHTML = `<div class="fp-hold">${paper(kind, p, 'open words sealed big')}<button class="fp-x" aria-label="${t('닫기')}">✕</button></div>`;
  pop.onclick = (e) => { if (e.target === pop || e.target.closest('.fp-x')) closePrint(); };
}
export function closePrint() { pop?.remove(); pop = null; }
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (pop && e.key === 'Escape') { e.stopImmediatePropagation(); closePrint(); } }, true);
