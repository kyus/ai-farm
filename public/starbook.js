// 🔭 별자리 도감 그리기: 관측소를 누르면 뜨는 창(app.js)과 일기장의 🔭 별자리 탭(diary.js)이 함께 씀
import { t } from './i18n.js';
import { CONSTELLATIONS, seasonStarTotal } from './stars.js';
import { SEASONS, SEASON_INFO, currentSeason } from './season.js';

// fresh: 방금 켠 별 번호 (별 카드에서 반짝 켜지고, 그 별로 이어지는 선이 그어짐)
export function constellationSvg(c, got, fresh = null) {
  const P = c.pts.map(([x, y]) => [8 + x * 104, 6 + y * 76]), on = (k) => k < got, nw = (k) => !!fresh?.has(k);
  const line = ([a, b]) => `<line class="${on(a) && on(b) ? 'on' : ''}${on(a) && on(b) && (nw(a) || nw(b)) ? ' new' : ''}" x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}"/>`;
  const dot = ([x, y], k) => `${nw(k) ? `<circle class="burst" cx="${x}" cy="${y}" r="3"/>` : ''}<circle class="${on(k) ? 'on' : ''}${nw(k) ? ' new' : ''}" cx="${x}" cy="${y}" r="${on(k) ? 3.4 : 2.6}"/>`;
  return `<svg viewBox="0 0 120 88" class="sb-sky">${c.lines.map(line).join('')}${P.map(dot).join('')}</svg>`;
}
// 계절 탭 + 안내 + 별자리 8칸 + 보상 설명 (계절 탭은 data-sb-season). iconize·fmtCost 는 부르는 쪽 것
// 계절 탭의 ☀️ 가 햇빛 자원 그림으로 바뀌지 않게 아이콘은 아래 안내에만
export function starBookBody(state, sea, iconize, fmtCost) {
  const sv = state?.stars || { got: {}, done: {}, dust: 0, star: 0, dustK: 0.5, seasonFert: 0 }, now = currentSeason(state?.season);
  const list = CONSTELLATIONS[sea], lit = list.reduce((a, c) => a + Math.min(c.pts.length, sv.got[c.id] || 0), 0), total = seasonStarTotal(sea);
  const tab = (k) => `<button class="sb-tab${k === sea ? ' on' : ''}" data-sb-season="${k}">${SEASON_INFO[k].icon} ${t(SEASON_INFO[k].name)} <small>${sv.done?.[k] || 0}/${CONSTELLATIONS[k].length}</small>${k === now ? `<i>${t('지금')}</i>` : ''}</button>`;
  const card = (c) => {
    const got = Math.min(c.pts.length, sv.got[c.id] || 0), done = got >= c.pts.length;
    return `<div class="sb-con${done ? ' done' : ''}">${constellationSvg(c, got)}<div class="sb-name">${c.emoji} ${t(c.name)} <small>${done ? `🌟 ${t('완성')}` : `${got}/${c.pts.length}`}</small></div></div>`;
  };
  return `<div class="sb-tabs">${SEASONS.map(tab).join('')}</div>
    <div class="sb-sub">${sea === now ? t('지금 밤하늘: 별지도를 보고 하나씩 찾아요') : t('이 계절이 오면 채울 수 있어요')} · ⭐ ${lit}/${total}${sv.dust ? ` · ✨ ${t('별가루 {n}', { n: sv.dust })}` : ''}</div>
    <div class="sb-grid">${list.map(card).join('')}</div>
    <div class="sb-foot"><small>${iconize(`${t('🌠 밤(19~6시)마다 별똥별이 관측소 둘레에 떨어져요 — 누르면 길잡이별 ⭐1 · 하늘을 스쳐 가는 별을 누르면 ✨ 별가루')}<br>${t('별자리를 완성하면 별 하나에 {c}🪙 · 계절을 다 채우면 🧪{f} · 다시 찾은 별자리는 ✨ 별가루 (별 하나 {d}🪙 + ☀️{s})', { c: fmtCost(sv.star || 0), f: sv.seasonFert || 0, d: fmtCost(sv.dustCoins || 0), s: fmtCost(sv.dustSun || 0) })}`)}</small></div>`;
}
// 일기장 탭을 보일지·뱃지: 관측소가 있거나 별자리를 하나라도 켰으면
export function starBookTab(state) {
  const sv = state?.stars, has = state?.decor?.some((d) => d.id === 'observatory') || Object.keys(sv?.got || {}).length > 0;
  if (!has) return null;
  return { done: Object.values(sv?.done || {}).reduce((a, n) => a + n, 0), all: Object.values(CONSTELLATIONS).reduce((a, l) => a + l.length, 0) };
}
