// 🗺️ 보물지도 원정 (0.20.0 샘플): 농장과 원정 화면을 잇는 곳. 야영지(lobby.js)에서 고르고 동굴 길(adventure.js)로 떠남.
// 규칙·결과는 서버(game.js · public/expedition.js)가 정함.
import { createAdventure } from './adventure.js';
import { currentSeason } from './season.js';
import { HEART_STAR } from './expedition.js';

export function createExpedition({ actResult, getState, fmtCost, sfx, toggleSfx, music, pets, onTrip }) {
  const view = () => getState()?.expedition || { roster: [] };
  const trip = createAdventure({ pets, sfx, toggleSfx, music, fmtCost, onEnter: () => onTrip(true), onLeave: (to, crew) => onTrip(false, to, crew), api: {
    view, working: () => !!getState()?.boosted, winter: () => currentSeason(getState()?.season) === 'winter',
    rumor: () => { const s = getState(), R = s?.errand?.rumor; return R?.doneAt ? 'away' : !s?.decor?.some((d) => d.id === 'errand-center') ? 'build' : R && !R.today ? 'ask' : ''; }, // 지도가 없을 때 구할 길: 심부름센터의 소문
    run: () => view().run, open: (star, theme) => actResult({ type: 'expOpen', star, theme }), start: (party, lunch, bell) => actResult({ type: 'expStart', party, lunch, bell }), move: (id, command) => actResult({ type: 'expMove', id, command }), order: (n, order) => actResult({ type: 'expOrder', n, order }), event: (choice) => actResult({ type: 'expEvent', choice }),
    learn: (id) => actResult({ type: 'expLearn', id }), drop: (id) => actResult({ type: 'expDrop', id }), forget: () => actResult({ type: 'expForget' }),
    retreat: () => actResult({ type: 'expRetreat' }), close: () => actResult({ type: 'expClose' }), fare: (fare) => actResult({ type: 'expOpen', star: HEART_STAR, fare }),
    ride: (uid) => actResult({ type: 'expRide', uid }), train: (uid) => actResult({ type: 'expTrain', uid }), meal: (uid) => actResult({ type: 'expMeal', uid }), pill: (uid) => actResult({ type: 'expPill', uid }),
    brew: () => actResult({ type: 'expBrew' }), enhance: (uid, luck, ward) => actResult({ type: 'expEnhance', uid, luck, ward }),
  } });
  async function start(guide = false, heart = false, map = null) { // map: { star, theme } 바로 그 지도로 (흙판에서 막 찾은 것) · heart: 🌳 돌문이나 심장 나무로 들어옴 — 숲의 심장으로 떠날 채비 · 지도 펼치기 (펼쳐 둔 지도나 가던 길이 있으면 그대로 이어서) · 지도가 없으면 야영지만 (펫 강화) · guide: 촌장의 낡은 지도로
    let e = view().run; if (!heart && e?.phase === 'party' && e.star === HEART_STAR) { if (!(await actResult({ type: 'expClose' })).ok) return; e = view().run; } // 유적지로 들어오면 여느 지도로 (펼쳐 둔 숲의 심장은 낸 지도를 돌려받고 접음)
    if (heart && view().heart && e?.phase !== 'run') { if (e?.star !== HEART_STAR && (view().maps > 0 || (e?.phase === 'party' && e.star)) && !(await actResult({ type: 'expOpen', star: HEART_STAR })).ok) return; }
    else if (map && !guide && e?.phase !== 'run') { if (!(await actResult({ type: 'expOpen', star: map.star, theme: map.theme })).ok) return; }
    else if (guide ? e?.phase !== 'run' && !(e && !e.star) : !e && view().maps > 0) if (!(await actResult(guide ? { type: 'expOpen', star: 0 } : { type: 'expOpen' })).ok) return;
    trip.enter();
  }
  return { start, get open() { return trip.open; } };
}
