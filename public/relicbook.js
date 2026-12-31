// ⛏️ 유물 도감 그리기: 발굴지를 누르면 뜨는 창(app.js)
import { EXP_PIECES } from './expedition.js';
import { t } from './i18n.js';
import { RELICS, RELIC_FX, RELIC_PIECES, relicImg, JUNK, junkImg } from './relics.js';
import { SEASONS, SEASON_INFO, currentSeason } from './season.js';

// 유물 한 칸의 그림: 맞춘 조각만큼 아래에서부터 색이 차오름 (나머지는 흙빛 실루엣)
export function relicFig(r, got, cls = '') {
  const p = Math.min(1, got / RELIC_PIECES), src = relicImg(r.id); // cls 'gilt': 금빛 복원한 유물 (금빛으로 칠함)
  return `<span class="rl-fig ${cls}"><img class="rl-base" src="${src}" alt=""><img class="rl-fill" src="${src}" alt="" style="clip-path: inset(${Math.round((1 - p) * 100)}% 0 0 0)"></span>`;
}
export const relicPips = (got, cls = '') => `<span class="rl-pips ${cls}">${Array.from({ length: RELIC_PIECES }, (_, k) => `<i class="${k < got ? 'on' : ''}"></i>`).join('')}</span>`;
export const fxText = (r, mult = 1) => `${RELIC_FX[r.fx].emoji} ${t(RELIC_FX[r.fx].name)} +${Math.round(r.v * mult * 100)}%`;

// 일기장 🏆 탭: 계절 탭 없이 네 계절을 위에서부터 이어서
export function relicBookAll(state, iconize, fmtCost) {
  const g = state?.dig || { got: {}, fx: {} }, now = currentSeason(state?.season);
  const fx = Object.entries(g.fx || {}).filter(([, v]) => v > 0).map(([k, v]) => `${RELIC_FX[k].emoji} ${t(RELIC_FX[k].name)} +${Math.round(v * 1000) / 10}%`).join(' · ');
  const part = (k) => {
    const done = RELICS[k].filter((r) => (g.got[r.id] || 0) >= RELIC_PIECES).length;
    return `<div class="rb-season"><div class="rb-sh">${SEASON_INFO[k].icon} ${t(SEASON_INFO[k].name)} <small>${done}/${RELICS[k].length}</small>${k === now ? `<i>${t('지금')}</i>` : ''}</div>
      <div class="rb-grid">${RELICS[k].map((r) => relicCard(g, r, done === RELICS[k].length)).join('')}</div>${junkRow(g, k)}</div>`;
  };
  return `${fx ? `<div class="rb-total">${t('진열대 효과')} · ${fx}</div>` : ''}${SEASONS.map(part).join('')}`;
}
// 복원한 유물: 금빛 조각을 하나라도 칠했거나 그 계절을 다 복원했으면 금빛 칸 줄 · 다 칠하면 금빛 칸
function relicCard(g, r, seasonDone = false) {
  const got = Math.min(RELIC_PIECES, g.got[r.id] || 0), done = got >= RELIC_PIECES, gk = Math.min(RELIC_PIECES, g.gold?.[r.id] || 0), gilt = done && gk >= RELIC_PIECES;
  return `<div class="rb-relic${done ? ' done' : ''}${gilt ? ' gilt' : ''}">${relicFig(r, got, gilt ? 'gilt' : '')}
      <b>${gilt ? '✨ ' : ''}${got ? t(r.name) : '？'}</b>
      ${done ? `<span class="rb-fx">${fxText(r, gilt ? g.giltFx || 1.5 : 1)}</span>${!gilt && (gk || seasonDone) ? relicPips(gk, 'gold') : ''}<small>${t(r.story)}</small>` : `${relicPips(got)}<span class="rb-fx dim">${fxText(r)}</span>`}
    </div>`;
}
// 유물인 줄 알고 파낸 고물: 하나라도 나온 계절에만 보임
function junkRow(g, sea) {
  const list = RELICS[sea].filter((r) => JUNK[r.id]); if (!list.some((r) => g.junk?.[r.id])) return '';
  return `<div class="rb-sh rb-junk-h">${t('유물인 줄 알았던 고물')}</div><div class="rb-junk">${list.map((r) => { const n = g.junk?.[r.id] || 0; return n ? `<div title="${t(JUNK[r.id].story)}"><img src="${junkImg(r.id)}" alt=""><b>${t(JUNK[r.id].name)}</b>${n > 1 ? `<small>×${n}</small>` : ''}</div>` : '<div class="none"><i>？</i></div>'; }).join('')}</div>`;
}
export function relicBookBody(state, sea, iconize, fmtCost) {
  const g = state?.dig || { got: {}, fx: {}, antique: 0 }, maps = (g.maps || []).map((n, k) => (n ? `${'★'.repeat(k + 1)}×${n}` : '')).filter(Boolean).join(' '), now = currentSeason(state?.season), list = RELICS[sea];
  const doneOf = (k) => RELICS[k].filter((r) => (g.got[r.id] || 0) >= RELIC_PIECES).length;
  const tab = (k) => `<button class="sb-tab${k === sea ? ' on' : ''}" data-rb-season="${k}">${SEASON_INFO[k].icon} ${t(SEASON_INFO[k].name)} <small>${doneOf(k)}/${RELICS[k].length}</small>${k === now ? `<i>${t('지금')}</i>` : ''}</button>`;
  const card = (r) => relicCard(g, r, doneOf(sea) === list.length);
  const fx = Object.entries(g.fx || {}).filter(([, v]) => v > 0).map(([k, v]) => `${RELIC_FX[k].emoji} ${t(RELIC_FX[k].name)} +${Math.round(v * 1000) / 10}%`).join(' · ');
  const X = state?.expedition, guide = X?.guide && X.run?.phase !== 'run', camp = X && (maps || X.run || X.bag?.stone || X.bag?.potion || !X.guide && !X.early); // 촌장의 지도를 다녀온 뒤로는 지도가 없어도 늘 야영지에 들를 수 있음 (훈련·강화)
  return `<div class="sb-tabs">${SEASONS.map(tab).join('')}</div>
    <div class="sb-sub">${sea === now ? t('지금 파는 지층이에요') : t('이 계절이 오면 이 지층을 팔 수 있어요')}${g.antique ? ` · 🏺 ${t('골동품 {n}', { n: g.antique })}` : ''}${maps ? ` · 🗺️ ${t('보물지도 {n}', { n: maps })}` : ''}${state?.expedition?.pieces ? ` · 🧩 ${t('지도 조각')} ${state.expedition.pieces}/${EXP_PIECES}${state.expedition.pieces < EXP_PIECES ? ` (${t('다 모으면 숲의 심장이 열려요')})` : ''}` : ''}</div>${camp || guide ? `<div class="rb-go">` : ''}${camp ? `<button class="pbtn exp-open" data-exp-open>🗺️ ${t(state?.expedition?.run ? '원정 이어 가기' : maps ? '지도 펼치기' : '야영지로')}</button>` : ''}${guide ? `<button class="pbtn exp-open" data-exp-open="guide">👴 ${t('촌장의 낡은 지도')}</button>` : ''}${camp || guide ? '</div>' : ''}
    ${fx ? `<div class="rb-total">${t('진열대 효과')} · ${fx}</div>` : ''}
    <div class="rb-grid">${list.map(card).join('')}</div>${junkRow(g, sea)}
    <div class="sb-foot"><small>${iconize(`${t('⛏️ Claude 가 일하는 동안 15분마다 삽이 한 자루 모여요 (40자루까지) — 발굴지를 눌러 유물을 찾아 파요')}<br>${t('한 계절을 다 찾으면 🧪{f} · 찾은 유물을 또 찾으면 금빛으로 물들어요 · 골동품은 🪙·☀️·💧·🧪 중 하나로 바꿔 줘요', { f: g.seasonFert || 0 })}`)}</small></div>`;
}
// 일기장 탭을 보일지·뱃지: 발굴지가 있거나 조각을 하나라도 맞췄으면
export function relicBookTab(state) {
  const g = state?.dig, has = state?.decor?.some((d) => d.id === 'dig-site') || Object.keys(g?.got || {}).length > 0;
  if (!has) return null;
  const all = Object.values(RELICS).flat();
  return { done: all.filter((r) => (g?.got?.[r.id] || 0) >= RELIC_PIECES).length, all: all.length };
}
