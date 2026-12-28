// 🗺️ 보물지도 원정 (0.20.0 샘플): 농장과 원정 화면을 잇는 곳. 야영지(lobby.js)에서 고르고 동굴 길(adventure.js)로 떠남.
// 규칙·결과는 서버(game.js · public/expedition.js)가 정함.
import { createAdventure } from './adventure.js';
import { currentSeason } from './season.js';

export function createExpedition({ actResult, getState, fmtCost, sfx, toggleSfx, music, pets, onTrip }) {
  const view = () => getState()?.expedition || { roster: [] };
  const trip = createAdventure({ pets, sfx, toggleSfx, music, fmtCost, onEnter: () => onTrip(true), onLeave: () => onTrip(false), api: {
    view, working: () => !!getState()?.boosted, winter: () => currentSeason(getState()?.season) === 'winter',
    rumor: () => { const s = getState(), R = s?.errand?.rumor; return R?.doneAt ? 'away' : !s?.decor?.some((d) => d.id === 'errand-center') ? 'build' : R && !R.today ? 'ask' : ''; }, // 지도가 없을 때 구할 길: 심부름센터의 소문
    run: () => view().run, open: (star, theme) => actResult({ type: 'expOpen', star, theme }), start: (party, lunch, bell) => actResult({ type: 'expStart', party, lunch, bell }), move: (id) => actResult({ type: 'expMove', id }), event: (choice) => actResult({ type: 'expEvent', choice }),
    retreat: () => actResult({ type: 'expRetreat' }), close: () => actResult({ type: 'expClose' }),
    train: (uid) => actResult({ type: 'expTrain', uid }), meal: (uid) => actResult({ type: 'expMeal', uid }),
    brew: () => actResult({ type: 'expBrew' }), enhance: (uid, luck, ward) => actResult({ type: 'expEnhance', uid, luck, ward }),
  } });
  async function start(guide = false) { // 지도 펼치기 (펼쳐 둔 지도나 가던 길이 있으면 그대로 이어서) · 지도가 없으면 야영지만 (펫 강화) · guide: 촌장의 낡은 지도로
    const e = view().run; if (guide ? e?.phase !== 'run' && !(e && !e.star) : !e && view().maps > 0) if (!(await actResult(guide ? { type: 'expOpen', star: 0 } : { type: 'expOpen' })).ok) return;
    trip.enter();
  }
  return { start, get open() { return trip.open; } };
}
