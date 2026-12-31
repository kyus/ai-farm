// 🏕️ 원정대 야영지: 떠나기 전에 함께 갈 펫을 고르는 화면. 선반의 얼굴패를 누르면 그 펫이 모닥불 곁 제자리로 뛰어나옴.
// 화면·시간·손은 adventure.js 것을 빌려 씀 (env). 여기선 고르기와 그리기만.
import { t, tr } from './i18n.js';
import { floorShown, stageFor, mossPower, HEART_STAR, heartStone, heartGift, stageOf, roleOf, EXP_HEARTS, ROLES, GIFTS, WARM_SAY, warmPct, warmRoles, EXP_GUIDE, seatIn, closeSeats, GRADES, gradeOf, speciesOf, THEMES, EXP_PARTY, EXP_BREW, EXP_PLUS, EXP_PLUS_SAFE, plusStep, plusDrop, EXP_LUCK, luckChance, luckMax, EXP_WARN, EXP_GYM, EXP_GYM_K, EXP_TRAIN_XP_H, EXP_MEAL, mealXp, PILL, pillOdds, EXP_LUNCH, EXP_LUNCH_LOW, EXP_LUNCH_WARN, EXP_LUNCH_FILL, eatOf, MOUNTS, EXP_FEAST, lunchMeals, lunchTurns, petStats, plusChance, EXP_PIECES, TROPHIES, legendOf, EXP_BOSS_MAP_P, richOf, giftOdds, pieceOdds, beadOdds, growOdds, growGain, growSum, growPct, recOf } from './expedition.js';
import { drawGrowOne, growOf } from './legend-glow.js';
import { landBoard, landPiece } from './land-map.js';
import { woodBoard, mapPaper, drawFares, fareList, fareKey, fareOf } from './exp-fare.js';
import { MOOD } from './battle.js';
import { drawMount, mountFrame } from './mount.js';
import { createTactics } from './tactics.js';
import { W, H, TAU, INK, ROLE_COLOR, clamp, lerp, rnd, E, load, stageSrc, petSrc, cropSrc as crop } from './stage-kit.js';

const CHIEF = '/assets/portraits/chief.webp', P = (k) => `/assets/props/${k}.webp`, face = (pet) => P(`pet-${pet}-face`);
const SPOT = [[738, 408], [614, 510], [346, 408], [214, 510]], FIRE = [478, 470]; // 앞줄 둘은 동굴 쪽, 뒷줄 둘은 텐트 쪽
const COLS = 10, PAGE = COLS * 2, TABS = ['', ...Object.keys(ROLES)];
const TRAIT = { guard: '앞에서 막아 줘요', striker: '단단한 적도 세게 쳐요', nimble: '덫을 풀고 급소를 노려요', scout: '먼 방과 비밀 길을 봐요', healer: '다친 친구를 치료해요' };
const isDog = (p) => p.pet.startsWith('dog-'), giftOf = (p) => GIFTS[speciesOf(p.pet)]; // 🎁 동물마다 하나인 고유 재주
const CAN = [['guard', '막아 주기', (p) => p.role === 'guard'], ['healer', '치료하기', (p) => p.role === 'healer'], ['trap', '덫 풀기', (p) => p.role === 'nimble'], ['secret', '비밀 길 찾기', (p) => p.role === 'scout' || isDog(p)], ['?', '먼 방 보기', (p) => p.role === 'scout']]; // 원정대가 할 수 있는 일 (game.js expSees·expMove 와 같은 조건)
const GRADE_COLOR = { common: '#e9dcc0', fine: '#a6e07c', rare: '#7cc4ff', epic: '#d79bff', legend: '#ffcf4d' };
let lastLunch = {}; // 지난번에 담은 도시락 (다시 떠날 때 창고에 있는 만큼 그대로 담아 둠)
export const CAMP_ART = ['camp-tent', 'campfire', 'lantern-post', 'firefly-jars', 'mushroom-stump', 'tactics-board', 'tactics-easel'].map(P);
export const campFaces = (roster) => [...new Set(roster.map((p) => face(p.pet)))];

export function createLobby({ c, kit, art, ui, units, run, api, view, now, spots, hover, unit, tween, sleep, move, hop, squash, dust, sparkle, part, pop, plank, button, icon, drawPet, low, sfx, music, first, keep, help, chief, gift, query }) { // first: 처음부터 펼쳐 둘 판 ('gym'·'bench') · keep: 농사꾼
  // run: 펼친 지도 (phase 'party') · 지도 없이 들르면 phase 'camp' (강화만)
  let pick = Array(EXP_PARTY).fill(null), page = 0, tab = '', shown = '', power = 0; const lit = CAN.map(() => 0);
  // 순서는 들어올 때 정해 둠 (강한 순 · 쉬는 펫은 뒤로): 고르는 동안 자리가 안 바뀜
  const order = view().roster.slice().sort((a, b) => !!a.rest - !!b.rest || b.power - a.power).map((p) => String(p.uid));
  let hold = null; // 강화 결과가 나올 때까지는 그 펫을 하기 전 모습으로 보여 줌 (숫자가 먼저 바뀌면 결과를 미리 알게 됨)
  const pet = (uid) => (hold && String(hold.uid) === uid ? hold : view().roster.find((p) => String(p.uid) === uid));
  const list = () => order.map(pet).filter((p) => p && (!tab || p.role === tab) && !(p.lent && (gym || bench))); // 빌린 길동무는 키우지 못함
  const crew = () => pick.filter(Boolean), team = () => crew().map(pet).filter(Boolean); // pick: 자리 넷 (빈자리는 null) · crew: 서 있는 펫
  // 하트가 덜 찬 펫: 목록 끝에 흐리게 (왜 안 보이는지 알 수 있게) · 누르면 몇 개가 모자란지
  let shyTold = null;
  const shyOnes = () => (view().shy || []).map((p) => ({ ...p, shy: true, role: roleOf(p.pet) })).filter((p) => !tab || p.role === tab);

  // ── 고르기
  const standing = (uid) => units.find((x) => x.uid === uid && !x.gone);
  function settle(ms = 420) { // 자리가 바뀌면 제자리로 옮겨 섬
    pick.forEach((uid, k) => { const u = uid && standing(uid); if (!u || u.x === SPOT[k][0] && u.y === SPOT[k][1]) return; const [x, y] = SPOT[k], from = u.x + u.ox; u.x = x; u.k = y < 460 ? .92 : 1; u.ox = from - x; u.face = u.ox > 0 ? -1 : 1; u.run = 1; move(u, { ox: 0, y, z: 0 }, ms, E.io).then(() => { if (!u.gone) { u.run = 0; u.face = 1; squash(u); } }); });
  }
  // ── ✋ 끌어서 자리 고르기: 서 있는 펫은 서로 맞바꾸고, 선반의 펫은 그 자리에 바로 섬. 안 끌고 떼면 그냥 누른 것
  let grip = null, dragged = false, dragSaid = false; const DRAG_KEY = 'ai-farm-exp-drag'; try { dragged = localStorage.getItem(DRAG_KEY) === '1'; } catch {}
  const free = () => run.phase === 'party' && !gym && !bench && !bag && !tact && !gone && !ui.ask;
  function grab(uid, x, y) {
    const p = pet(uid), u = standing(uid); if (!free() || !p || p.rest || u?.run) return false;
    grip = { uid, x0: x, y0: y, x, y, on: false }; return true;
  }
  function haul(x, y) {
    if (!grip) return; grip.x = x; grip.y = y; const at = pick.indexOf(grip.uid);
    if (!grip.on) {
      if (Math.hypot(x - grip.x0, y - grip.y0) < 10) return; const p = pet(grip.uid); grip.on = true; sfx.tap(); grip.u = at >= 0 ? standing(grip.uid) : Object.assign(unit(p, x, y), { uid: grip.uid });
      if (grip.u) { grip.u.aloft = !!grip.u.wing; squash(grip.u); if (!art[grip.u.src]) load(grip.u.src).then((im) => { art[grip.u?.src || petSrc(p.pet)] ||= im; }); }
    }
    if (grip.u) Object.assign(grip.u, { x, y: y + 62, ox: 0, z: 12, k: 1 }); const to = spotAt(); if (to !== grip.to) { grip.to = to; if (to >= 0) sfx.step(); }
  }
  const spotAt = () => { let best = -1, near = 96; SPOT.forEach(([x, y], k) => { const d = Math.hypot(grip.x - x, grip.y - (y - 45)); if (d < near) { near = d; best = k; } }); return best; }; // 손 아래의 자리 (없으면 -1)
  function letGo(cancel) {
    const h = grip; grip = null; if (!h) return; if (!h.on) return cancel ? undefined : press(`pet:${h.uid}`);
    const at = pick.indexOf(h.uid), to = cancel ? -1 : h.to ?? -1; if (h.u) h.u.aloft = false;
    if (to < 0) { if (at < 0) return sfx.whoosh(); if (!cancel && h.y > 545) { if (h.u) h.u.z = 0; return quit(h.uid); } sfx.whoosh(); return settle(260); } // 빈 데 놓으면 제자리로 · 선반에 놓으면 돌아감
    if (!dragged) { dragged = true; try { localStorage.setItem(DRAG_KEY, '1'); } catch {} }
    const r = seatIn(pick, h.uid, to); if (at >= 0) { pick = r.seats; shown = h.uid; sfx.signUp(to); if (to !== at) sparkle(SPOT[to][0], SPOT[to][1] - 50, 8, '#ffe08a', 40, true); return settle(at === to ? 220 : 420); }
    if (r.out) quit(r.out); join(pet(h.uid), h.uid, to, h.u);
  }
  // 🧑‍🌾 농사꾼이 함께 갈 펫을 고름: 두리번거리다 → 눈이 간 펫에게 묻고 → 고르면 반김
  let rideSaid = false, eyed = '', eyedAt = 0; const who1 = (list1) => list1[Math.floor(Math.random() * list1.length)];
  function muse() {
    if (run.phase !== 'party' || gone || keep.run || tact) return; const uid = hover().startsWith('lb:pet:') ? hover().slice(7) : ''; if (uid !== eyed) { eyed = uid; eyedAt = now(); }
    if (uid && !gym && !bench && now() - eyedAt > 260 && eyedAt) { eyedAt = 0; const p = pet(uid); if (p && !pick.includes(uid)) keep.say(p.rest ? t('{name|은} 푹 쉬게 두자', { name: tr(p.name) }) : crew().length < EXP_PARTY ? t(who1(['{name}, 같이 갈래?', '{name|은} 어떨까?']), { name: tr(p.name) }) : t('바꿀 자리로 끌어다 놓자'), 1500); return; }
    if (keep.quiet(3400) && !uid && !pack && !carry && !asked && run.star > 1 && crew().length === EXP_PARTY && hasBell()) { asked = true; keep.act('think', 2400); return keep.say(t('방울도 챙겨 갈까?'), 2600); }
    if (keep.quiet(2600) && !uid && !pack && !dragged && !dragSaid && crew().length > 1) { dragSaid = true; keep.act('think', 2400); return keep.say(t('앞줄엔 누가 설까? 끌어서 바꿔 보자'), 3200); }
    if (keep.quiet(2600) && !uid && !pack && !rideSaid && !keep.ride && !hitch && steed()?.ok) { rideSaid = true; keep.act('think', 2400); return keep.say(t('오늘은 {name|을} 타고 갈까?', { name: tr(steed().name) }), 3000); }
    if (keep.quiet(3400) && !uid && !pack && crew().length < EXP_PARTY) { keep.act('think', 2400); keep.say(t(crew().length ? '또 누구를 데려갈까?' : '누구를 데려갈까?'), 2200); }
  }
  async function join(p, uid, to = pick.indexOf(null), hand = null) { // to: 설 자리 (안 고르면 첫 빈자리) · hand: 손에서 내려놓은 펫 (멀리서 뛰어오지 않고 그 자리에 섬)
    if (!p || to < 0) return; keep.joy(crew().length === EXP_PARTY - 1 ? t('좋아, 넷이면 든든해!') : t('{name}, 같이 가자!', { name: tr(p.name) }), 900); pick[to] = uid; shown = uid; sfx.signUp(crew().length - 1); const src = petSrc(p.pet); art[src] ||= await load(src); const k = pick.indexOf(uid); if (k < 0 || standing(uid)) return;
    const [x, y] = SPOT[k], x0 = hand ? hand.x - x : -x - 120, y0 = hand ? hand.y - y : 0, u = Object.assign(unit(p, x, y + y0), { uid, ox: x0, run: hand ? 0 : 1, face: 1 }); units.push(u); let foot = 0;
    await tween(hand ? 220 : 620, (q) => { if (u.gone || grip?.u === u) return; u.ox = x0 * (1 - q); if (hand) { u.y = y + y0 * (1 - q); return; } if (now() - foot > 140) { foot = now(); sfx.step(); dust(u.x + u.ox - 24, u.y, 1); } }, E.out);
    if (u.gone || grip?.u === u || pick[k] !== uid) return; u.run = 0; u.ox = 0; dust(u.x, u.y, 5); sparkle(u.x, u.y - 60, 12, ROLE_COLOR[p.role], 50, true); squash(u, .22); await sleep(120); if (!u.gone) hop(u, 40);
  }
  function quit(uid) {
    pick = pick.map((x) => (x === uid ? null : x)); sfx.whoosh(); keep.say(t('다음에 같이 가자'), 1200); const u = standing(uid); if (u) walkOff(u); // 나머지는 제자리 — 다음에 고른 펫이 이 빈자리에 섬
  }
  function walkOff(u) { u.gone = true; u.run = 1; u.face = -1; const from = u.ox; tween(520, (q) => { u.ox = lerp(from, -u.x - 140, q); }, (q) => q * q).then(() => { const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); }); }
  function press(k) { // 'pet:<uid>' · 'tab:<역할>' · 'page:<±1>'
    const [kind, v] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    greet = false; if (kind === 'tact') { sfx.paper(!tact); tact = !tact; bag = bench = gym = pack = false; return; } if (kind === 'skill') { sfx.tap(); return plans.choose(v); } if (kind === 'learn' || kind === 'add') return learn(v || plans.target); if (kind === 'drop') return unlearn(v); if (kind === 'forget') return forget(); if (tact && kind !== 'hold') { tact = false; if (!['pack', 'bench', 'gym', 'bag'].includes(kind)) sfx.paper(false); }
    if (bag && !BAG_KEYS.includes(kind)) { bag = false; if (!['pack', 'bench', 'gym'].includes(kind)) sfx.paper(false); }
    if (kind === 'shut' || kind === 'hold' || kind === 'can' || kind === 'tip' || kind === 'land') return; if (kind === 'ride') return saddle(); if (kind === 'swap') return swap(); if (kind === 'help') return help(v); if (kind === 'chief') return help('ask'); if (kind === 'luck') return addLuck(1); if (kind === 'unluck') return addLuck(-1); if (kind === 'ward') return wear(); if (kind === 'bell') return chime(); if (kind === 'pack') return openPack(!pack); if (kind === 'put') return put(v); if (kind === 'take') return take(v); if (kind === 'fill') return fill(); if (kind === 'empty') { if (!lunchMeals(packed())) return sfx.boing(); sfx.whoosh(); lunch = {}; return; } if (kind === 'brew') return brew(); if (kind === 'feed') return feed(); if (kind === 'bench') { sfx.paper(!bench); bench = !bench; bag = gym = pack = false; return; } if (kind === 'bag') { sfx.paper(!bag); bag = !bag; bench = gym = pack = false; return; } if (kind === 'gym') { sfx.paper(!gym); gym = !gym; bag = bench = pack = false; return; } if (kind === 'meal') return meal(v); if (kind === 'pill') return feedPill(target()?.uid); if (kind === 'post') return v.length > 1 ? train(v) : nope([POST[v], 160], t('펫을 눌러 세워요')); if (kind === 'map') return flip(Number(v)); if (kind === 'theme') return turn(v); if (kind === 'fare') return payWith(v); if (kind === 'item') return;
    if (kind === 'tab') { sfx.tap(); tab = tab === v ? '' : v; page = 0; return; } if (kind === 'page') { sfx.paper(); page += Number(v); return; }
    const p = pet(v), far = !p && (view().shy || []).find((q) => String(q.uid) === v);
    if (far) { sfx.boing(); shyTold = { uid: v, at: now() }; return; }
    if (!p) return; if (gym) { shown = v; return train(v); } if (bench && shown !== v) { shown = v; sfx.tap(); return; } shown = v; if (run.phase !== 'party') return; if (pick.includes(v)) return quit(v);
    if (p.rest || crew().length >= EXP_PARTY) { sfx.boing(); const s = seat[v]; if (s) pop(s[0], s[1] - 44, p.rest ? t('쉬는 중') : t('자리가 꽉 찼어요'), undefined, 26); if (!p.rest) { eyedAt = 0; keep.say(t('바꿀 자리로 끌어다 놓자'), 2400); } return; } join(p, v);
  }

  // ── 작업대: 원석 + 특등급 작물 → 강화제 → 펫
  let tact = first === 'tact' && !!view().command, bench = first === 'bench' || run.phase === 'camp' && first !== 'gym' && !tact, gym = first === 'gym', busy = false, bump = 0, fly = []; let charge = 0, puff = 0; const SLOT = { stone: [462, 168], potion: [580, 168], crop: [702, 168], pet: [856, 162] };
  const CROP_NAME = { carrot: '당근', tomato: '토마토', corn: '옥수수', strawberry: '딸기', pumpkin: '호박', watermelon: '수박', blueberry: '블루베리', grape: '포도', pineapple: '파인애플' };
  const FOOD_NAME = { ...CROP_NAME, milk: '우유', fish: '물고기' };
  function morsel(id, x, y, s) { // 먹이 그림 (우유는 병을 그림 · 물고기는 빙어 그림)
    if (id === 'milk') { const k = s / 30; c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = '#fbfdff'; c.beginPath(); c.moveTo(-4, -11); c.lineTo(4, -11); c.lineTo(4, -6); c.quadraticCurveTo(9, -3, 9, 2); c.lineTo(9, 14); c.lineTo(-9, 14); c.lineTo(-9, 2); c.quadraticCurveTo(-9, -3, -4, -6); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#7cc4ff'; c.fillRect(-9, 3, 18, 5); c.beginPath(); c.roundRect(-6, -15, 12, 5, 2); c.stroke(); c.fill(); c.restore(); return; }
    const src = id === 'fish' ? P('ice-fish') : crop(id); if (!art[src]) load(src).then((i) => { art[src] = i; }); const img = art[src]; if (!img) return; const k = s / Math.max(img.width, img.height); c.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
  }
  function recipe(p) { // 이번 단계에 드는 것: 작물(아홉 가지를 다 쓰는 +10 부터는 모자란 것부터 번갈아 보임) · 강화제 · 다 있는지
    if (!p) return null; const k = plusStep(p.plus); const have = view().bag.prem || {}, ids = k.crop ? [k.crop] : Object.keys(CROP_NAME), lack = ids.filter((id) => (have[id] || 0) < k.n), show = lack.length ? lack : ids, id = show[Math.floor(now() / 900) % show.length];
    return { ...k, id, ids, have: have[id] || 0, ok: !lack.length };
  }
  const cropArt = (id) => { const src = crop(id); if (!art[src]) load(src).then((i) => { art[src] = i; }); return art[src]; };
  // ── 🧺 도시락 바구니: 특등급 작물을 한 줌씩 (한 줌 = 원정대가 25턴쯤 먹을 만큼). 창고에 없는 만큼은 저절로 빠짐
  const PACK = [872, 424], IDS = Object.keys(EXP_LUNCH), cellX = (id) => 438 + IDS.indexOf(id) * 53.5; let lunch = { ...lastLunch }, pack = false, jig = 0, gone = null; // gone: 떠나는 중 (창고에서 빠져도 바구니는 그대로 보임)
  const stock = (id) => (run.pack || view().bag.prem)[id] || 0, packed = () => gone || ({ items: Object.fromEntries(IDS.map((id) => [id, Math.min(lunch[id] || 0, stock(id))]).filter(([, n]) => n > 0)) });
  const mouths = () => crew().length || EXP_PARTY, turns = () => lunchTurns(lunchMeals(packed()), mouths(), run.star || 1, riding()), eats = () => mouths() * eatOf(run.star || 1, riding()), handful = (id) => Math.ceil(25 * eats() / EXP_LUNCH[id]);
  const heavy = () => turns() > EXP_LUNCH_FILL[run.star] + EXP_FEAST.turns; // 다 먹고 잔치까지 하고도 남을 만큼 담음
  function openPack(on) { sfx.paper(on); pack = on; bench = bag = gym = tact = false; }
  const drop = (id, k = 0) => toss(`eat:${id}`, [cellX(id), 140], [PACK[0], PACK[1] - 14], 380, k * 80).then(() => { jig = 1; tween(260, (q) => { jig = 1 - q; }); });
  const gain = (was) => { const d = turns() - was; if (d) pop(PACK[0], PACK[1] - 66, t(d > 0 ? '+{n}턴' : '-{n}턴', { n: Math.abs(d) }), d > 0 ? ['#f1ffd6', '#8fdc5a'] : ['#ffe1d2', '#ff8a5a'], 34); }; // 담고 덜 때마다 몇 턴이 늘고 줄었는지
  function put(id) { const was = turns(), have = packed().items[id] || 0, n = Math.min(handful(id), stock(id) - have); if (n <= 0) return nope([cellX(id), 150], t(stock(id) ? '다 담았어요' : '특등급 작물이 없어요')); lunch = { ...packed().items, [id]: have + n }; sfx.tap(); drop(id).then(() => gain(was)); }
  function take(id) { const was = turns(), have = packed().items[id] || 0; lunch = { ...packed().items, [id]: Math.max(0, have - handful(id)) }; sfx.whoosh(); gain(was); }
  function fill() { // 알아서 담기: 흔한 작물부터 그 별의 EXP_LUNCH_FILL 턴이 되게
    const was = turns(); let need = EXP_LUNCH_FILL[run.star] * eats() - lunchMeals(packed()), k = 0; const next = { ...packed().items }; for (const id of IDS) { if (need <= 0) break; const n = Math.min(stock(id) - (next[id] || 0), Math.ceil(need / EXP_LUNCH[id])); if (n <= 0) continue; next[id] = (next[id] || 0) + n; need -= n * EXP_LUNCH[id]; for (let j = 0; j < 3; j++) drop(id, k++); }
    if (!k) return nope([500, 250], t(lunchMeals(packed()) ? '넉넉히 담았어요' : '특등급 작물이 없어요')); lunch = next; sfx.tap(); sleep(420).then(() => gain(was));
  }

  // ── 탐험 가방: 캔 지도를 별마다 · 어느 지도로 떠날지 고름
  const held = () => (run.phase !== 'party' ? null : run.fare || run), owned = () => view().mapStars.map((n, i) => n + (held()?.star === i + 1 ? 1 : 0)); // 펼쳐 둔 지도도 셈 (숲의 심장은 내기로 한 지도)
  const heart = () => view().heart, deepest = () => tier === HEART_STAR; // 🌳 돌문·심장 나무로 들어왔으면 가방엔 숲의 심장만 ({ floor: 이번에 갈 층 }), 유적지로 들어왔으면 보물지도만
  // 고르는 건 별과 스테이지까지. 길의 특징(MAP_TRAITS)은 떠난 뒤 동굴에 들어설 때 처음 밝혀짐 (adventure.js trail)
  const STAGES = Object.keys(THEMES), opened = (star, th = where) => run.phase === 'party' && run.star === star && run.theme === th;
  const count = (star, th = where) => (view().mapKinds || []).reduce((a, k) => a + (k.star === star && k.theme === th ? k.n : 0), held()?.star === star && held().theme === th ? 1 : 0), stagesOf = (star) => STAGES.filter((th) => count(star, th));
  let where = run.phase === 'party' && run.star ? run.theme : 'moss', tier = run.phase === 'party' && run.star || owned().findLastIndex(Boolean) + 1 || 1; const MAPX = [466, 568, 670];
  // 가방 판은 가방에서 돌돌 풀려 나오고(roll 0→1), 펫이나 판 바깥을 누르면 도로 말려 들어감 · greet: 고를 지도가 여럿이거나 숲의 심장이면 야영지에 들어선 뒤 한 번 펼쳐 보임
  const BAG_KEYS = ['bag', 'hold', 'map', 'theme', 'fare', 'item', 'loot', 'land'], ROLL_MS = 540; let bag = false, roll = 0, rollAt = 0, bulge = 0;
  let greet = !gym && run.phase === 'party' && run.star && (deepest() || [1, 2, 3].reduce((a, n) => a + stagesOf(n).length, 0) > 1);
  if (!deepest() && !count(tier)) where = stagesOf(tier)[0] || where;
  const none = (x, y, th) => { sfx.boing(); pop(x, y, t(THEMES[th]?.season === 'winter' && !api.winter() ? '겨울에만 나오는 지도예요' : '아직 이 지도가 없어요'), undefined, 25); };
  function flip(star) { // 별을 누르면 그 별의 지도를 펼침 (보던 스테이지 것이 없으면 있는 스테이지로)
    if (busy) return; const has = stagesOf(star); if (!has.length) return none(MAPX[star - 1], 116); tier = star; where = stageFor(star, where, has); unfold(MAPX[star - 1], 172);
  }
  const stageTabs = () => STAGES.map((th, i) => ({ th, n: count(tier, th), x: 424 + 122 + i * 248, w: 236 }));
  function turn(th) { // 스테이지 이름표를 누르면 같은 별의 그 스테이지 지도를 펼침
    if (busy) return; const q = stageTabs().find((x) => x.th === th); if (!q?.n) return none(q?.x ?? 668, 250, th); where = th; unfold(q.x, 284);
  }
  async function unfold(x, y) {
    if (opened(tier)) return sfx.tap();
    busy = true; const r = await api.open(tier, where), e = api.run(); if (r?.ok && e) { const src = stageSrc(e.theme, e.star); art[src] ||= await load(src); Object.assign(run, e); loungers.splice(0).forEach(walkOff); sfx.paper(true); sparkle(x, y, 12, '#ffd65a', 44); } busy = false;
  }
  async function payWith(key) { // 숲의 심장에 낼 지도를 바꿔 듦
    if (busy || run.phase !== 'party') return; if (fareKey(held()) === key) return sfx.tap(); busy = true; const r = await api.fare(fareOf(key)), e = api.run(); if (r?.ok && e) { Object.assign(run, e); sfx.paper(true); } busy = false;
  }
  const target = () => pet(shown) || list()[0], fmt = (n) => (n > 9999 ? `${Math.floor(n / 1000)}k` : String(n));
  const loungers = []; if (run.phase === 'camp') order.slice(0, 4).map(pet).filter((p) => p && !p.rest).forEach(async (p, k) => { const src = petSrc(p.pet), u = Object.assign(unit(p, ...SPOT[k]), { uid: String(p.uid) }); art[src] ||= await load(src); if (run.phase === 'camp') { units.push(u); loungers.push(u); } }); // 들르기만 하면 힘센 펫들이 모닥불 곁에서 쉬고 있음 · 지도를 펼치면 비켜섬 (고른 펫이 설 자리라 고른 것처럼 보임)
  const toss = (kind, [x0, y0], [x1, y1], ms, wait = 0) => sleep(wait).then(() => { const f = { kind, x: x0, y: y0, r: 17 }; fly.push(f); return tween(ms, (p) => { f.x = lerp(x0, x1, p); f.y = lerp(y0, y1, p) - Math.sin(p * Math.PI) * 60; f.r = 17 - p * 5; }, E.io).then(() => { fly = fly.filter((o) => o !== f); }); });
  // ── 🚩 작전판: 지휘 레벨이 오를 때마다 스킬 하나
  async function learn(id) {
    if (busy) return; busy = true; const r = await api.learn(id); busy = false; if (!r?.ok) return nope([1096, 480], t(r?.error || '지금은 배울 수 없어요')); const [x, y] = plans.place(id); plans.spark(id); sfx.bless(); for (let i = 0; i < 3; i++) sleep(i * 110).then(() => { sfx.signUp(i); sparkle(x, y, 14, i % 2 ? '#fff1b8' : '#ffd65a', 60); }); sparkle(1096, 192, 18, '#ffd65a', 70); keep.joy(t(who1(['좋아, 외웠다!', '이제 알겠어!', '다음 싸움이 기다려지는걸!'])), 1100);
  }
  async function unlearn(id) { // 하나만 취소: 찍을 것이 하나 돌아옴
    if (busy) return; busy = true; const r = await api.drop(id); busy = false; if (!r?.ok) return nope([1096, 480], t(r?.error || '지금은 취소할 수 없어요')); plans.choose(id); const [x, y] = plans.place(id); sfx.whoosh(); sparkle(x, y, 10, '#efe9d6', 44); toss('skill', [x, y], [870, 116], 420).then(() => { sfx.tap(); sparkle(870, 116, 12, '#ffd65a', 40); });
  }
  function forget() {
    if (busy) return; query(t('스킬을 다시 찍을까요?'), t('찍은 스킬이 모두 돌아와요. 값은 없어요'), [['yes', t('다시 찍는다')], ['no', t('그대로 둔다')]], async (k) => { if (k !== 'yes') return; busy = true; const r = await api.forget(); busy = false; if (r?.ok) { sfx.whoosh(); sfx.paper(true); plans.choose(''); } });
  }
  const nope = (at, text) => { sfx.boing(); pop(at[0], at[1] - 56, text, undefined, 25); };
  async function brew() {
    const b = view().bag; if (busy) return; if (b.stone < EXP_BREW.stone) return nope(SLOT.stone, t('원석이 모자라요'));
    busy = true; sfx.tap(); const r = await api.brew(); if (!r?.ok) { busy = false; return; }
    sfx.spring(); await Promise.all([0, 1, 2, 3, 4].map((i) => toss('stone', SLOT.stone, SLOT.potion, 420, i * 60))); sfx.unlock(); sparkle(...SLOT.potion, 18, '#ff9ae0', 50); pop(SLOT.potion[0], SLOT.potion[1] - 56, '+1', ['#fff0fb', '#ff8ade'], 36); tween(320, (p) => { bump = 1 - p; }); busy = false;
  }
  // ── 훈련 자리: 넷을 세워 두면 더 빨리 크고, 작물을 먹이면 바로 큼
  const POST = [472, 602, 732, 862], chew = {}, who = () => view().gym || [];
  async function train(uid) {
    if (busy) return; const p = pet(uid), on = who().includes(uid); if (!p) return; if (!on && who().length >= EXP_GYM) return nope([668, 170], t('훈련 자리가 꽉 찼어요'));
    busy = true; const r = await api.train(uid); busy = false; if (!r?.ok) return; if (!r.on) return sfx.whoosh(); const k = who().indexOf(uid); sfx.signUp(Math.max(0, k)); sparkle(POST[Math.max(0, k)], 150, 12, '#ffd65a', 40);
  }
  function feedPill(uid) { // 🌟 최대 레벨에 도달한 펫에게 영단: 한 번 물어보고, 한 알이 데굴데굴 날아가 꿀꺽
    const p = pet(String(uid)), n = view().bag.pill, post = gym ? POST[who().indexOf(String(uid))] : 0, at = post ? [post, 150] : [1096, 196]; if (busy || !p || p.need || p.lent) return; if (!n) return nope([at[0], post ? 190 : 480], t('영단은 ★★ 지도부터 보스의 상자에서 나와요')); shown = String(uid);
    query(t('영단으로 한계를 풀까요?'), t('{name} 최대 레벨 {a} › {b} · 가진 영단 {n}', { name: tr(p.name), a: p.lv, b: p.lv + PILL.up, n }), [['yes', t('먹인다')], ['no', t('아껴 둔다')]], async (k) => {
      if (k !== 'yes') return; busy = true; hold = { ...p }; const r = await api.pill(p.uid); if (!r?.ok) { hold = null; busy = false; return; } sfx.whoosh(); await toss('pill', [at[0] - 210, at[1] + 170], at, 620); hold = null; chew[p.uid] = now(); sfx.bless(); ui.flash = .3;
      for (let i = 0; i < 4; i++) sleep(i * 120).then(() => { sfx.signUp(i); sparkle(at[0], at[1] + 30 - i * 22, 16, i % 2 ? '#ffe9a0' : '#9ff0d0', 60); }); pop(at[0], at[1] + (post ? 96 : 136), t('한계 돌파!'), ['#f2fff4', '#5fcfa8'], 40); const u = units.find((x) => x.uid === String(uid) && !x.gone); if (u) { sparkle(u.x, u.y - 60, 16, '#9ff0d0', 54); hop(u, 70, 420); } sleep(460).then(() => { sfx.win(); keep.say(t('이제 Lv.{n}까지 클 수 있어!', { n: r.cap }), 2200); }); await sleep(420); busy = false;
    });
  }
  async function meal(uid) {
    const p = pet(uid), x = POST[who().indexOf(uid)]; if (busy || !p) return; const no = (text) => nope([x, 170], text); if (!p.need) return feedPill(uid); if (!p.meals) return no(t('오늘은 배불러요')); const f = p.food; if (f.have < f.n) return no(t('{name|이} 모자라요', { name: t(FOOD_NAME[f.id]) }));
    busy = true; sfx.tap(); const r = await api.meal(uid).finally(() => { busy = false; }); if (!r?.ok) return; // 먹이가 날아가는 동안에도 이어서 줄 수 있게, 답을 기다리는 동안만 막음
    await Promise.all([0, 1, 2].map((i) => toss(`eat:${f.id}`, [x - 24, 254], [x, 156], 340, i * 90))); chew[uid] = now(); sfx.jeer('munch'); pop(x, 104, `${t('경험치')} +${r.xp}`, ['#f1ffd6', '#8fdc5a'], 27); const u = units.find((q) => q.uid === uid && !q.gone); if (u) hop(u, 40);
    if (r.up) { await sleep(300); sfx.bless(); sparkle(x, 150, 20, '#ffd65a', 50); pop(x, 150, `Lv.${r.lv}!`, ['#fff7c0', '#ffb02e'], 40); if (u) { u.lv = Math.max(u.lv, r.lv); sparkle(u.x, u.y - 60, 14, '#ffd65a', 50); } }
  }
  // ── 🍀 네잎클로버: 누를 때마다 하나씩 곁들임 (보고 있는 펫의 이번 한 번만)
  const CLOVER = [645, 260]; let luck = 0, luckFor = '';
  const lucky = (p) => (!p ? 0 : hold ? hold.luck || 0 : luckFor === String(p.uid) ? Math.min(luck, view().bag.luck, luckMax(p.chance)) : 0);
  function addLuck(d) {
    const p = target(); if (busy || !p) return; const n = lucky(p), at = [CLOVER[0], CLOVER[1] + 6]; if (d > 0 && p.chance >= 1) return nope(at, t('이미 100%예요')); if (d > 0 && n >= luckMax(p.chance)) return nope(at, t('이제 100%예요')); if (d > 0 && n >= view().bag.luck) return nope(at, t('네잎클로버가 더 없어요'));
    luck = Math.max(0, n + d); luckFor = String(p.uid); if (d < 0) return sfx.whoosh(); sfx.signUp(Math.min(4, n)); sparkle(...CLOVER, 10, '#a6f06a', 36); pop(779, 108, `+${Math.round(EXP_LUCK * 100)}%`, ['#f4ffd8', '#8fdc5a'], 27);
  }
  // ── 🛡️ 이끼 부적: 걸어 두면 내려갈 때 한 번 대신 부서짐 (막지 않았으면 그대로 걸려 있음)
  const WARD = [900, 262]; let worn = false; const warded = (p) => !!p && (hold ? hold.ward : worn && p.plus >= EXP_PLUS_SAFE && view().bag.ward > 0);
  function wear() {
    const p = target(); if (busy || !p) return; if (p.plus < EXP_PLUS_SAFE) return nope([WARD[0] - 50, WARD[1]], t('+{n}부터 쓸 수 있어요', { n: EXP_PLUS_SAFE })); worn = !warded(p); if (!worn) return sfx.whoosh(); sfx.unlock(); sparkle(...WARD, 12, '#a6f06a', 36);
  }
  // ── 🔔 깨우는 방울: '떠나기' 위에서 눌러 챙기고, 다시 누르면 두고 감 (싸우다 쓰러진 친구를 한 번 일으킴 · 안 울리면 그대로 남음)
  const BELL = [1222, 578]; let carry = false, asked = false; const hasBell = () => run.phase === 'party' && run.star > 0 && view().bag.bell > 0;
  function chime() {
    if (!hasBell()) return; carry = !carry; if (!carry) return sfx.whoosh(); asked = true; sfx.bell(); sparkle(...BELL, 14, '#d79bff', 40);
  }
  function bellSpot(n) {
    if (!hasBell()) return; const [x, y] = BELL, hot = hover() === 'lb:bell:'; c.save(); if (carry) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6 + Math.sin(n / 240) * .2; c.drawImage(kit.glow(GRADE_COLOR.epic), x - 56, y - 56, 112, 112); c.restore(); }
    c.fillStyle = '#351f0e'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(x, y, 27, 0, TAU); c.stroke(); c.fill(); c.strokeStyle = carry ? GRADE_COLOR.epic : hot ? '#e8b873' : '#6b4a2c'; c.lineWidth = 4; c.stroke(); if (!carry) c.globalAlpha = hot ? 1 : .75; kit.bell(x, y + 1, hot ? 18 : 16.5, carry ? Math.sin(n / 260) * .16 : 0); c.globalAlpha = 1;
    if (carry) { c.lineCap = c.lineJoin = 'round'; for (const [col, w] of [[INK, 9], ['#8fdc5a', 4.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x + 9, y + 16); c.lineTo(x + 16, y + 23); c.lineTo(x + 28, y + 8); c.stroke(); } } else kit.text(`×${view().bag.bell}`, x + 19, y + 23, 18);
    kit.text(t(carry ? '방울 챙겼어요' : '방울 챙기기'), x - 38, y - 6, 20, { align: 'right', fill: carry ? '#e6cfff' : '#ffe9bd' }); c.restore(); spots().push({ k: 'lb:bell:', x: x - 60, y, w: 96, h: 28 });
  }
  function bellNote() {
    if (noteK !== 'bell') { noteK = 'bell'; noteP = 0; } noteP = Math.min(1, noteP + .09); const line = (s, x, y, size) => kit.text(s, x, y, fit(s, size, 300), { ...INKY, fill: '#4a2b12' }); c.save(); const x = sheetlet(BELL[0], 330, 74, 632, 880, 1268); line(t('깨우는 방울'), x, 655, 25); line(t('쓰러진 친구를 한 번 일으켜 줘요'), x, 685, 20); c.restore();
  }
  async function feed() { // 강화: 재료가 날아가고 → (실패할 수 있으면) 부르르 뜸을 들이고 → 성공이면 반짝, 실패면 피식
    const b = view().bag, p = target(); if (busy || !p) return; const k = recipe(p); if (b.potion < k.potion) return nope(SLOT.potion, t('강화제가 모자라요')); if (!k.ok) return nope(SLOT.crop, t('특등급 작물이 모자라요'));
    busy = true; sfx.tap(); const uid = String(p.uid), n = lucky(p), sure = luckChance(p.chance, n) >= 1, u = units.find((x) => x.uid === uid && !x.gone), at = SLOT.pet, safe = warded(p); hold = { ...p, luck: n, ward: safe }; const r = await api.enhance(p.uid, n, safe); if (!r?.ok) { hold = null; busy = false; return; }
    luck = 0; await Promise.all([...Array.from({ length: Math.min(n, 8) }, (_, i) => toss('clover', CLOVER, at, 480, 60 + i * 80)), ...Array.from({ length: k.potion }, (_, i) => toss('potion', SLOT.potion, at, 460, i * 80)), ...Array.from({ length: 6 }, (_, i) => toss(k.ids[i % k.ids.length], SLOT.crop, at, 400, 40 + i * 70))]);
    if (!sure) { for (const [i, d] of [230, 210, 180, 150, 120, 100].entries()) sleep([230, 210, 180, 150, 120, 100].slice(0, i).reduce((a, x) => a + x, 0)).then(() => { sfx.step(); if (d < 160) sparkle(...at, 3, '#ffd65a', 40); }); await tween(1000, (q) => { charge = q; }, E.lin); } charge = 0; hold = null;
    if (r.win) { sfx.bless(); for (let i = 0; i < 3; i++) sleep(i * 110).then(() => { sfx.signUp(i); sparkle(at[0], at[1] + 24 - i * 24, 16, i % 2 ? '#ffd65a' : '#d79bff', 56); }); if (!sure) { ui.flash = .3; sfx.win(); } pop(at[0], at[1] - 66, `+${r.plus}`, ['#fff7c0', '#ffb02e'], 56); sleep(380).then(() => { sparkle(1096, 196, 14, '#a6f06a', 60); pop(1096, 246, t('모든 능력 +{n}%', { n: Math.round(r.plus * EXP_PLUS * 100) }), ['#f4ffd8', '#8fdc5a'], 32); }); if (u) { u.plus = r.plus; sparkle(u.x, u.y - 60, 16, '#ffd65a', 54); hop(u, 70, 420); } }
    else { sfx.boing(); sfx.whoosh(); tween(900, (q) => { puff = 1 - q; }, E.lin); for (let i = 0; i < 9; i++) part({ kind: 'dust', x: at[0] + rnd(-22, 22), y: at[1] + rnd(-10, 20), vx: rnd(-90, 90), vy: rnd(-130, -40), drag: 2.4, size: rnd(12, 24), life: rnd(500, 900), color: '#8d8794' }); pop(at[0], at[1] - 66, t('실패'), ['#eef0f6', '#9aa2b6'], 38); if (r.drop) sleep(420).then(() => { sfx.boing(); ui.shake = 7; pop(at[0], at[1] + 36, `+${r.plus}`, ['#ffd0c0', '#e0452e'], 46); if (u) u.plus = r.plus; }); else if (r.saved) sleep(420).then(() => { sfx.thud(); sfx.unlock(); ui.shake = 5; sparkle(...WARD, 18, '#a6f06a', 50); sparkle(...at, 14, '#a6f06a', 50); for (let i = 0; i < 7; i++) part({ kind: 'dust', x: WARD[0] + rnd(-14, 14), y: WARD[1] + rnd(-10, 10), vx: rnd(-80, 80), vy: rnd(-120, -40), drag: 2.4, size: rnd(8, 15), life: rnd(450, 800), color: '#a9a390' }); pop(at[0] - 40, at[1] + 34, t('부적이 막아 줬어요!'), ['#f4ffd8', '#8fdc5a'], 27); }); else if (r.plus < EXP_PLUS_SAFE) sleep(520).then(() => pop(778, 122, `${Math.round(r.chance * 100)}%!`, ['#fff7c0', '#ffb02e'], 34)); if (u) squash(u, .2); }
    await sleep(420); busy = false;
  }

  // ── 그리기
  const seat = {}; // 얼굴패 자리 (알림이 뜰 곳)
  const prop = (k, x, y, h, flip) => { const i = art[P(k)]; if (!i) return; const w = (i.width / i.height) * h; c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(i, -w / 2, -h, w, h); c.restore(); };
  function camp() { // 동굴 어귀의 밤: 배경을 당겨 어둡게, 모닥불 둘레만 따뜻하게
    const bg = art[stageSrc(run.theme, run.star)], n = now(), fl = .92 + Math.sin(n / 90) * .03 + Math.sin(n / 37) * .02; if (bg) { c.save(); c.translate(W, 0); c.scale(-1, 1); c.drawImage(bg, -150, -150, W * 1.24, H * 1.24); c.restore(); }
    c.save(); c.globalCompositeOperation = 'multiply'; const g = c.createRadialGradient(FIRE[0], FIRE[1] - 40, 40, FIRE[0], FIRE[1] - 40, 760 * fl); g.addColorStop(0, '#ffe2ae'); g.addColorStop(.34, '#c99a78'); g.addColorStop(.75, '#4d5580'); g.addColorStop(1, '#2b3157'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    prop('camp-tent', 128, 432, 236); prop('lantern-post', 860, 420, 214); prop('firefly-jars', 44, 520, 96); prop('mushroom-stump', 872, 520, 92);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 * fl; for (const [x, y, s, col] of [[FIRE[0], FIRE[1] - 40, 620, '#ff9a3a'], [838, 268, 150, '#ffc46a'], [884, 262, 150, '#ffc46a'], [44, 470, 110, '#d8ff9a']]) c.drawImage(kit.glow(col), x - s / 2, y - s / 2, s, s); c.restore();
  }
  function fire() {
    const n = now(), [x, y] = FIRE; prop('campfire', x, y + 34, 104); c.save(); c.globalCompositeOperation = 'lighter';
    for (const [w, h, col, sp, a] of [[34, 118, '#ff5a1e', 170, .75], [25, 88, '#ff9a2c', 130, .85], [14, 54, '#ffe27a', 95, .95]]) for (const d of [-1, 0, 1]) { const k = 1 + Math.sin(n / sp + d * 2.1) * .14 - Math.abs(d) * .34, sway = Math.sin(n / (sp * 1.7) + d) * 9, X = x + d * w * .62, Y = y - 12; c.globalAlpha = a * .62; c.fillStyle = col; c.beginPath(); c.moveTo(X + sway, Y - h * k); c.bezierCurveTo(X + w * .3 + sway * .4, Y - h * k * .55, X + w, Y - h * .3, X + w * .5, Y); c.quadraticCurveTo(X, Y + 9, X - w * .5, Y); c.bezierCurveTo(X - w, Y - h * .3, X - w * .3 + sway * .4, Y - h * k * .55, X + sway, Y - h * k); c.fill(); } c.restore();
  }
  function places() { // 빈 자리: 땅에 그린 발자국 동그라미 (앞줄 하늘색 방패 · 뒷줄 풀빛)
    if (run.phase !== 'party' || tact) return; SPOT.forEach(([x, y], k) => { const front = k < 2, col = front ? '#9fd4ff' : '#c4ee9a', drag = grip?.on, empty = !pick[k] || drag && pick[k] === grip.uid, next = drag ? k === grip.to : k === pick.indexOf(null); c.save(); c.translate(x, y); c.globalAlpha = next ? .75 + Math.sin(now() / 260) * .2 : drag ? .6 : .38; if (drag && next) c.scale(1.14, 1.14); c.strokeStyle = col; c.lineWidth = next ? 5 : 3.5; c.setLineDash([13, 9]); c.lineDashOffset = next ? -now() / 40 : 0; c.beginPath(); c.ellipse(0, 0, 62, 19, 0, 0, TAU); c.stroke(); c.setLineDash([]); if (empty) { c.fillStyle = col; c.beginPath(); c.ellipse(0, 4, 12, 5, 0, 0, TAU); c.fill(); for (const [a, b] of [[-15, -2], [-6, -7], [6, -7], [15, -2]]) { c.beginPath(); c.ellipse(a, b, 4.6, 2.8, 0, 0, TAU); c.fill(); } } c.restore(); if (empty || drag) { c.save(); c.globalAlpha = next ? 1 : .6; kit.text(t(front ? '앞줄' : '뒷줄'), x, y - 34, 22, { fill: col }); c.restore(); } });
  }
  const board = (x, y, w, h) => woodBoard(c, x, y, w, h);
  function shelf() {
    board(22, 552, 908, 158); const mine = list(), all = [...mine, ...shyOnes()], pages = Math.max(1, Math.ceil(all.length / PAGE)); page = clamp(page, 0, pages - 1); for (const k in seat) delete seat[k];
    const at = who(); TABS.forEach((r, i) => { const x = 70 + i * 54, on = tab === r, hot = hover() === `lb:tab:${r}`, y = on || hot ? 544 : 550; if (r) { c.save(); if (tab && !on && !hot) c.globalAlpha = .55; kit.roleIcon(r, x, y, on ? 20 : 17); c.restore(); } else { kit.wood(x, y, 17, on ? '#ffe08a' : ''); c.fillStyle = '#4b2f16'; c.beginPath(); c.ellipse(x, y + 4, 6.5, 5, 0, 0, TAU); c.fill(); for (const [a, b] of [[-8, -2], [-3, -7], [3, -7], [8, -2]]) { c.beginPath(); c.arc(x + a, y + b, 2.6, 0, TAU); c.fill(); } } spots().push({ k: `lb:tab:${r}`, x, y, r: 25 }); if (hot) kit.text(r ? `${t(ROLES[r].name)} · ${t(TRAIT[r])}` : t('모두'), x - 18, y - 36, 22, { align: 'left' }); });
    if (!all.length) kit.text(t(view().roster.length ? '이 역할의 펫이 없어요' : '하트 5개 펫이 있어야 떠날 수 있어요'), 476, 636, 27, { fill: '#ffe9bd' });
    all.slice(page * PAGE, (page + 1) * PAGE).forEach((p, i) => {
      const uid = String(p.uid), x = 98 + (i % COLS) * 84, y = 604 + Math.floor(i / COLS) * 70, k = pick.indexOf(uid), hot = hover() === `lb:pet:${uid}`, r = 27; seat[uid] = [x, y]; spots().push({ k: `lb:pet:${uid}`, x, y, r: 36 }); c.save(); c.translate(x, y - (hot && k < 0 ? 5 : 0)); if (hot) c.scale(1.1, 1.1);
      if (k >= 0 && !gym) { c.fillStyle = '#2c1809'; c.beginPath(); c.arc(0, 0, r + 4, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,214,120,.75)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r + 4, 0, TAU); c.stroke(); kit.text(String(k + 1), 0, 1, 31, { fill: '#ffd65a' }); c.restore(); return; } // 뛰어나가 빈 자리
      if (p.shy) { // 아직 낯가리는 펫
        kit.wood(0, 0, r + 3, '#8d8272'); c.fillStyle = '#4a4640'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.save(); c.globalAlpha = hot ? .6 : .38; kit.faceDisc(art[face(p.pet)], 0, 0, r); c.restore();
        kit.text(`♥${p.hearts}/${EXP_HEARTS}`, 6, 23, 18, { fill: '#ffb3c4' }); c.restore(); return;
      }
      kit.wood(0, 0, r + 3, hot ? '#ffe08a' : ''); c.fillStyle = p.rest ? '#4a4640' : '#6f9a4c'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); if (p.rest || grip?.on && grip.uid === uid) c.globalAlpha = .4; kit.faceDisc(art[face(p.pet)], 0, 0, r); const gr = gradeOf(p.pet); if (gr !== 'common') { c.strokeStyle = GRADE_COLOR[gr]; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 1, 0, TAU); c.stroke(); } c.globalAlpha = 1; if (bench && target() === p) { c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r + 4, 0, TAU); c.stroke(); } if (at.includes(uid)) { c.strokeStyle = '#ff9d3c'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r + 3, 0, TAU); c.stroke(); } kit.roleIcon(p.role, -23, 20, 8.5);
      if (p.rest) { kit.text('z', 12, -14 + Math.sin(now() / 400) * 3, 20, { fill: '#cfe0ff' }); kit.text('z', 23, -26 + Math.sin(now() / 400 + 1) * 3, 15, { fill: '#cfe0ff' }); kit.text(`${Math.ceil(p.rest / 60000)}${t('분')}`, 15, 23, 17, { fill: '#cfe0ff' }); } else kit.text(String(p.lv), 21, 22, 20); if (p.plus) kit.text(`+${p.plus}`, 20, -20, 17, { fill: p.plus >= 10 ? '#ffd65a' : '#dcb2ff' }); if (at.includes(uid)) dumbbell(-21, -21, .8); c.restore();
    });
    const told = all.find((p) => p.shy && (hover() === `lb:pet:${p.uid}` || shyTold?.uid === String(p.uid) && now() - shyTold.at < 1900)), at0 = told && seat[String(told.uid)];
    if (at0) { // 얼굴 위 이름표: 하트가 몇 개 모자란지
      const line = t('하트를 {n}개 더 채우면 함께 가요', { n: EXP_HEARTS - told.hearts }), shake = shyTold?.uid === String(told.uid) ? Math.sin((now() - shyTold.at) / 28) * 7 * Math.max(0, 1 - (now() - shyTold.at) / 320) : 0; c.save(); c.font = "22px 'Jua'"; const w = c.measureText(line).width + 34, x = clamp(at0[0], 30 + w / 2, 922 - w / 2) + shake, y = at0[1] - 48;
      c.fillStyle = 'rgba(34,20,8,.94)'; c.strokeStyle = '#ff9db4'; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - w / 2, y - 18, w, 34, 13); c.fill(); c.stroke(); c.beginPath(); c.moveTo(at0[0] - 8, y + 16); c.lineTo(at0[0], y + 25); c.lineTo(at0[0] + 8, y + 16); c.fillStyle = '#ff9db4'; c.fill(); kit.text(line, x, y, 22, { fill: '#ffe3ea' }); c.restore();
    }
    if (pages > 1) for (const d of [-1, 1]) { const x = d < 0 ? 46 : 906, y = 638, can = page + d >= 0 && page + d < pages, hot = hover() === `lb:page:${d}`; c.save(); c.globalAlpha = can ? 1 : .25; c.translate(x + (hot ? d * 3 : 0), y); c.fillStyle = hot ? '#fff1b8' : '#f0c878'; c.strokeStyle = INK; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(d * 10, 0); c.lineTo(-d * 7, -18); c.lineTo(-d * 7, 18); c.closePath(); c.stroke(); c.fill(); c.restore(); if (can) spots().push({ k: `lb:page:${d}`, x, y, w: 22, h: 60 }); }
  }
  const says = (p) => { const r = speciesOf(p.pet) === 'capybara' && pick.includes(String(p.uid)) ? warmRoles(team()) : []; return r.length ? r.map((k) => t(WARM_SAY[k], warmPct(k))).join(' · ') : t(giftOf(p).say); }; // 카피바라: 지금 함께 가는 친구로 받는 것
  function sheet() { // 양피지: 보고 있는 펫의 됨됨이
    const hk = hover().startsWith('lb:pet:') ? hover().slice(7) : '', p = pet(hk || shown) || list()[0]; if (!p) return; const x = 1096, y0 = 108, y1 = 520, hw = 146; c.save(); c.translate(x, 0); c.rotate(.012); const g = c.createRadialGradient(0, 300, 40, 0, 300, 300); g.addColorStop(0, '#f7e6ba'); g.addColorStop(1, '#d3b073'); c.fillStyle = 'rgba(8,6,2,.45)'; c.fillRect(-hw + 6, y0 + 10, hw * 2, y1 - y0); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); for (let a = -hw; a <= hw; a += 14) c.lineTo(a, y0 + Math.sin(a / 13) * 3); for (let b = y0; b <= y1; b += 14) c.lineTo(hw + Math.sin(b / 17) * 3, b); for (let a = hw; a >= -hw; a -= 14) c.lineTo(a, y1 + Math.sin(a / 11) * 4); for (let b = y1; b >= y0; b -= 14) c.lineTo(-hw + Math.sin(b / 15) * 3, b); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#b8402c'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(0, y0 + 4, 9, 0, TAU); c.stroke(); c.fill();
    const ink = { fill: '#4a2b12', stroke: 'rgba(255,242,208,.85)', lw: 5 }, name = tr(p.name); kit.wood(0, 196, 54, ROLE_COLOR[p.role]); c.fillStyle = '#6f9a4c'; c.beginPath(); c.arc(0, 196, 48, 0, TAU); c.fill(); kit.faceDisc(art[face(p.pet)], 0, 196, 48); kit.roleIcon(p.role, -44, 234, 17); kit.text(`Lv.${p.lv}`, 44, 240, 26); kit.text(t(GRADES[gradeOf(p.pet)].name), -84, 146, 24, { fill: GRADE_COLOR[gradeOf(p.pet)] }); if (p.plus) kit.text(`+${p.plus}`, 54, 160, 31, { fill: p.plus >= 10 ? '#ffd65a' : '#e2bcff' }); if (p.grow) { drawGrowOne(c, growOf(p.pet), 78, 196, 15, { n: p.grow, rot: Math.sin(now() / 300) * .12 }); kit.text(`×${p.grow}`, 114, 199, fit(`×${p.grow}`, 22, 44)); } let fs = 31; c.font = `${fs}px 'Jua'`; fs = Math.min(31, fs * 250 / c.measureText(name).width); kit.text(name, 0, 284, fs, ink); kit.text(`${t(ROLES[p.role].name)} · ${t(giftOf(p).name)}`, 0, 313, 21, { ...ink, fill: '#8a5a26' }); const pct = (n) => Math.round(n * EXP_PLUS * 100), tr1 = bench ? t('모든 능력 +{a}% › +{b}%', { a: pct(p.plus || 0), b: pct((p.plus || 0) + 1) }) : says(p); let ts = bench ? 23 : 20; c.font = `${ts}px 'Jua'`; ts = Math.min(ts, ts * 262 / c.measureText(tr1).width); kit.text(tr1, 0, 339, ts, { ...ink, fill: '#2f7a3a' });
    const snug = p.land ? 4 : 0, up = bench ? petStats(p.pet, p.lv, p.plus + 1, p.grow, p.land) : null, top = (k) => Math.max(1, up?.[k] || 0, ...view().roster.map((q) => q[k])); [['hp', '체력', ['#d3f57f', '#55b03a']], ['atk', '힘', ['#ffc58a', '#e0603a']], ['agi', '재주', ['#bfe6ff', '#4c98dc']]].forEach(([k, l, col], i) => { const y = 371 - snug + i * (35 - snug), v = p[k] / top(k); kit.text(t(l), -hw + 20, y, 21, { ...ink, align: 'left' }); kit.gauge(-hw + 80, y - 7, up ? 104 : 134, 14, v, up ? up[k] / top(k) : v, col); if (up) { const s = `${p[k]} › ${up[k]}`; kit.text(s, hw - 12, y, fit(s, 20, 90), { ...ink, fill: '#3f8f2a', align: 'right' }); } else kit.text(String(p[k]), hw - 18, y, 21, { ...ink, align: 'right' }); });
    const v = p.need ? clamp(p.xp / p.need, 0, 1) : 1, brim = !p.need && !p.lent, dew = brim && view().bag.pill; if (!brim) { kit.text(t('경험치'), -hw + 20, 476 - snug * 4, 19, { ...ink, fill: '#8a5a26', align: 'left' }); kit.gauge(-hw + 92, 471 - snug * 4, 176, 9, v, v, ['#ffe98a', '#e0a52c']); } else if (!dew) { const s = t('최대 레벨 · 영단으로 한계를 풀어요'); kit.pill(-hw + 28, 474 - snug * 4, 11); kit.text(s, 14, 476 - snug * 4, fit(s, 19, hw * 2 - 62), { ...ink, fill: '#1f7a62' }); } if (p.land) { const s = `${t('집이 이끼 숲에 있어요')} · ${t('체력·힘')} +${growPct(p.land)}%`; kit.text(s, 0, 486, fit(s, 19, hw * 2 - 30), { ...ink, fill: '#2f7a3a' }); } c.restore();
    if (brim && !dew) spots().push({ k: 'lb:pill:', x, y: 476 - snug * 4, w: hw - 12, h: 15 }); // 누르면 어디서 나오는지
    if (dew) { const y = 479 - snug * 4; plank('lb:pill:', x, y, 236, `   ${t('영단 먹이기')} ×${dew}`, 30, 20); kit.pill(x - 92, y - 1, 12); }
    plank('lb:gym:', x - 73, 528, 138, t(gym ? '접기' : '훈련하기'), 46, 24); plank('lb:bench:', x + 73, 528, 138, t(bench ? '접기' : '강화하기'), 46, 24);
  }
  function dumbbell(x, y, k = 1) {
    c.save(); c.translate(x, y); c.scale(k, k); c.rotate(-.5); c.lineCap = 'round'; for (const [w, col] of [[9, INK], [4, '#e8edf4']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = '#ff9d3c'; for (const X of [-9, 9]) { c.beginPath(); c.roundRect(X - 4, -8, 8, 16, 3); c.stroke(); c.fill(); } c.restore();
  }
  const nextIn = (p) => { const m = Math.max(1, Math.ceil((p.need - p.xp) / (EXP_TRAIN_XP_H * EXP_GYM_K) * 60)), h = Math.floor(m / 60), v = { n: p.lv + 1, h, m: m % 60 }; return h >= 10 ? t('Lv.{n}까지 {h}시간', v) : h ? t('Lv.{n}까지 {h}시간 {m}분', v) : t('Lv.{n}까지 {m}분', v); }, seenXp = {}; // Claude 가 일하는 시간으로 셈
  function closer(id, x = 924, y = 102) { // 판 오른쪽 위의 ×: 접음 (그 판을 연 단추를 다시 누른 것과 같음)
    const k = `lb:${id}:x`, hot = hover() === k; c.save(); c.translate(x, y); c.scale(hot ? 1.12 : 1, hot ? 1.12 : 1); kit.wood(0, 0, 21, hot ? '#ffe08a' : '#caa05c'); c.lineCap = 'round'; for (const [col, w] of [[INK, 9], ['#ffe9a8', 4.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-6.5, -6.5); c.lineTo(6.5, 6.5); c.moveTo(6.5, -6.5); c.lineTo(-6.5, 6.5); c.stroke(); } c.restore(); spots().push({ k, x, y, r: 25 });
  }
  function asker(id) { // 판 왼쪽 위의 ?: 누르면 촌장이 다시 일러 줌
    const k = `lb:help:${id}`, x = 412, y = 102, hot = hover() === k; c.save(); c.translate(x, y); c.scale(hot ? 1.12 : 1, hot ? 1.12 : 1); kit.wood(0, 0, 21, hot ? '#ffe08a' : '#caa05c'); kit.text('?', 0, 1, 28, { fill: '#ffe9a8' }); c.restore(); spots().push({ k, x, y, r: 25 });
  }
  function gymBoard() { // 훈련 자리 넷: 얼굴(누르면 내려옴) · 경험치 · 다음 레벨까지 · 먹이 단추 · 오늘 남은 끼니 · 맨 아래는 지금 훈련 중인지
    if (!gym || ui.ask) return; const ids = who(), n = now(), live = api.working(); board(404, 96, 528, 236);
    POST.forEach((x, i) => {
      const p = pet(ids[i] || ''), y = 150, k = p ? `lb:post:${p.uid}` : `lb:post:${i}`, hot = hover() === k; c.fillStyle = INK; c.beginPath(); c.arc(x, y, 40, 0, TAU); c.fill(); const g = c.createRadialGradient(x, y - 10, 4, x, y, 36); g.addColorStop(0, '#6b4526'); g.addColorStop(1, '#3a2210'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 36, 0, TAU); c.fill(); spots().push({ k, x, y, r: 42 });
      if (!p) { const next = i === ids.length; c.save(); c.globalAlpha = next ? .7 + Math.sin(n / 260) * .25 : .3; c.strokeStyle = '#ffe08a'; c.lineWidth = 3.5; c.setLineDash([9, 7]); c.lineDashOffset = next ? -n / 40 : 0; c.beginPath(); c.arc(x, y, 29, 0, TAU); c.stroke(); c.setLineDash([]); kit.text('+', x, y, 38, { fill: '#ffe08a' }); c.restore(); if (next) kit.text(t('펫을 눌러 세워요'), x, y + 62, 18, { fill: '#ffe9bd' }); return; }
      const ate = chew[p.uid] ? clamp(1 - (n - chew[p.uid]) / 700, 0, 1) : 0, up = live || ate ? Math.abs(Math.sin(n / 330 + i)) * 5 : 0, sq = ate ? Math.sin(n / 45) * .09 * ate : 0; c.save(); c.translate(x, y - up); c.scale(1 + sq + (hot ? .06 : 0), 1 - sq + (hot ? .06 : 0)); c.fillStyle = '#6f9a4c'; c.beginPath(); c.arc(0, 0, 32, 0, TAU); c.fill(); kit.faceDisc(art[face(p.pet)], 0, 0, 32); c.restore();
      if (live) { dumbbell(x - 32, y - 26 - up * 1.4); for (let j = 0; j < 3; j++) { const u = (n / 1700 + j / 3 + i * .17) % 1; c.save(); c.globalAlpha = Math.sin(u * Math.PI) * .9; c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x + Math.sin(j * 2.4 + i + u * 2) * 40, y + 38 - u * 74, 3.2, 0, TAU); c.fill(); c.restore(); } }
      else for (let j = 0; j < 2; j++) { const u = (n / 2600 + j / 2 + i * .2) % 1; c.save(); c.globalAlpha = Math.sin(u * Math.PI); kit.text('z', x - 30 - u * 12, y - 24 - u * 18, 15 + u * 8, { fill: '#cfe3ff' }); c.restore(); }
      const total = p.lv * 1e6 + Math.floor(p.xp), was = seenXp[p.uid]; seenXp[p.uid] = total; if (live && total > was && total - was < 9) pop(x - 40, y + 30, `+${total - was}`, ['#fff7c0', '#ffc14d'], 23); // 경험치가 오르는 게 눈에 보이게
      kit.text(`×${EXP_GYM_K}`, x + 33, y - 27, 21, { fill: '#ffc14d' }); kit.text(`Lv.${p.lv}`, x + 24, y + 28, 20);
      const max = !p.need, q = max ? 1 : clamp(p.xp / p.need, 0, 1); kit.gauge(x - 48, 197, 96, 9, q, q, ['#ffe98a', '#e0a52c']); { const s = max ? t('최대 레벨') : nextIn(p); kit.text(s, x, 222, fit(s, max ? 16 : 18, max ? 108 : 122), { fill: max ? '#bff5dc' : '#ffe9bd' }); } const f = p.food, full = f.have >= f.n, dew = view().bag.pill, can = max ? dew > 0 : p.meals > 0 && full; c.save(); if (!can) c.globalAlpha = .55; plank(`lb:meal:${p.uid}`, x, 254, 112, max ? '' : p.meals ? '' : t('배불러요'), 40, 20); if (max) { kit.pill(x - 20, 253, 14); kit.text(`${dew}`, x + 16, 255, 23, { fill: dew ? '#fff4d6' : '#ff9a7a' }); } if (!max && p.meals) { morsel(f.id, x - 24, 252, f.id === 'fish' ? 38 : 30); kit.text(String(f.n), x + 16, 255, 23, { fill: full ? '#fff4d6' : '#ff9a7a' }); } c.restore();
      if (!max) for (let m = 0; m < EXP_MEAL.day; m++) { c.fillStyle = m < p.meals ? '#8fdc5a' : '#3a2210'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(x + (m - (EXP_MEAL.day - 1) / 2) * 20, 287, 5.5, 0, TAU); c.stroke(); c.fill(); } // 남은 끼니
    });
    const say = !ids.length ? t('Claude 가 일하는 동안 저절로 커요') : live ? t('훈련 중! Claude 가 일하는 동안 저절로 커요') : t('쉬는 중 · Claude 가 일하면 다시 훈련해요'), fs = fit(say, 21, 440); c.font = `${fs}px 'Jua'`; const half = c.measureText(say).width / 2;
    c.save(); c.fillStyle = live ? '#8fdc5a' : '#8d8371'; c.strokeStyle = INK; c.lineWidth = 4; if (live) { c.shadowColor = '#8fdc5a'; c.shadowBlur = 9 + Math.sin(n / 300) * 5; } c.beginPath(); c.arc(668 - half - 8, 313, 6, 0, TAU); c.stroke(); c.fill(); c.restore(); kit.text(say, 676, 314, fs, { fill: live ? '#dff7b4' : '#ffe9bd' });
    asker('gym'); closer('gym'); for (const f of fly) if (f.kind.startsWith('eat:')) morsel(f.kind.slice(4), f.x, f.y, f.r * 2);
  }
  function benchBoard() { // 나무 작업대: 원석 › 강화제 + 단계마다 다른 작물 › 펫
    if (!bench || ui.ask) return; const b = view().bag, p = target(), k = recipe(p), n = now(); board(404, 96, 528, 198);
    const slot = ([x, y], draw, label, ok) => { c.fillStyle = INK; c.beginPath(); c.arc(x, y, 39, 0, TAU); c.fill(); const g = c.createRadialGradient(x, y - 10, 4, x, y, 36); g.addColorStop(0, '#6b4526'); g.addColorStop(1, '#3a2210'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 35, 0, TAU); c.fill(); draw(x, y); if (label) kit.text(label, x, y + 52, 21, { fill: ok ? '#fff4d6' : '#ff9a7a' }); };
    const mark = (s, x) => kit.text(s, x, 168, 34, { fill: '#ffe08a' }), leafy = (id, x, y, r) => { const img = cropArt(id); if (img) { const z = (r * 2) / Math.max(img.width, img.height); c.drawImage(img, x - img.width * z / 2, y - img.height * z / 2, img.width * z, img.height * z); } kit.starPath(x + r * .72, y - r * .72, r * .38, '#ffd65a'); };
    slot(SLOT.stone, (x, y) => kit.stone(x, y, 21), `${fmt(b.stone)}/${EXP_BREW.stone}`, b.stone >= EXP_BREW.stone); mark('›', 521); slot(SLOT.potion, (x, y) => kit.potion(x, y, 22 * (1 + bump * .35)), k ? `${fmt(b.potion)}/${k.potion}` : fmt(b.potion), !k || b.potion >= k.potion);
    if (k) { mark('+', 641); slot(SLOT.crop, (x, y) => leafy(k.id, x, y, 25), `${fmt(k.have)}/${k.n}`, k.have >= k.n); kit.text(t(CROP_NAME[k.id]), SLOT.crop[0], 118, 19, { fill: '#ffe9bd' }); const n4 = lucky(p), q = luckChance(p.chance, n4); mark('›', 779); kit.text(`${Math.round(q * 100)}%`, 779, 130, n4 ? 33 : 31, { fill: n4 ? '#a6f06a' : q >= 1 ? '#cdf59a' : q >= .5 ? '#ffe08a' : '#ffb07a' }); const dn = plusDrop(p.plus, q); if (dn && warded(p)) { kit.ward(762, 197, 10); kit.text('0%', 789, 199, 20, { fill: '#a6f06a' }); } else if (dn) { c.fillStyle = '#ff7a5c'; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(751, 193); c.lineTo(765, 193); c.lineTo(758, 203); c.closePath(); c.stroke(); c.fill(); kit.text(`${Math.round(dn * 100)}%`, 787, 199, 20, { fill: '#ff9a7a' }); } }
    if (p) { if (charge) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = charge * .9; const z = 130 + charge * 90 + Math.sin(n / 40) * 12; c.drawImage(kit.glow('#ffc13d'), SLOT.pet[0] - z / 2, SLOT.pet[1] - z / 2, z, z); c.restore(); } const sh = charge * 5 * Math.sin(n / 17); slot([SLOT.pet[0] + sh, SLOT.pet[1]], (x, y) => { c.fillStyle = puff ? '#55514c' : '#6f9a4c'; c.beginPath(); c.arc(x, y, 33, 0, TAU); c.fill(); kit.faceDisc(art[face(p.pet)], x, y + puff * 4, 33); }, k ? `+${p.plus} › +${p.plus + 1}` : `+${p.plus}`, true); }
    for (const [id, [x, y]] of Object.entries(SLOT)) if (k || id !== 'crop') spots().push({ k: `lb:tip:${id}`, x, y: y + 8, w: 42, h: 54 }); if (k) spots().push({ k: 'lb:tip:chance', x: 779, y: 160, w: 34, h: 58 });
    const can = b.stone >= EXP_BREW.stone && !busy, eat = k && b.potion >= k.potion && k.ok && !busy; c.save(); if (!can) c.globalAlpha = .55; plank('lb:brew:', 521, 262, 170, t('만들기'), 42, 23); c.restore(); c.save(); if (!eat) c.globalAlpha = .55; plank('lb:feed:', 779, 262, b.ward ? 184 : 190, t('강화하기'), 42, 23); c.restore();
    if (k && (b.luck || lucky(p))) clovers(p, b.luck, n); if (k && (b.ward || hold?.ward)) wards(p, b.ward, n); asker('bench'); closer('bench'); for (const f of fly) if (!f.kind.startsWith('eat:') && f.kind !== 'pill' && f.kind !== 'skill') (f.kind === 'clover' ? kit.clover : f.kind === 'stone' ? kit.stone : f.kind === 'potion' ? kit.potion : (x, y, r) => leafy(f.kind, x, y, r))(f.x, f.y, f.r);
  }
  function clovers(p, have, n) { // 단추 사이의 네잎클로버: 곁들인 만큼 빛나고 − 로 하나씩 뺌
    const [x, y] = CLOVER, on = lucky(p), sure = p.chance >= 1, hot = hover() === 'lb:luck:'; c.save(); if (sure) c.globalAlpha = .45; if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6 + Math.sin(n / 240) * .2; c.drawImage(kit.glow('#9be35c'), x - 52, y - 52, 104, 104); c.restore(); }
    c.fillStyle = '#351f0e'; c.strokeStyle = on ? '#a6f06a' : hot && !sure ? '#e8b873' : INK; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 26, 0, TAU); c.fill(); c.stroke(); kit.clover(x, y - 1, hot && !sure ? 18 : 16.5, on ? Math.sin(n / 260) * .14 : 0); kit.text(hold ? `×${on}` : on ? `${on}/${have}` : `×${have}`, x + 21, y + 22, 19, { fill: on ? '#cdf59a' : '#fff4d6' }); c.restore(); spots().push({ k: 'lb:luck:', x, y, r: 28 });
    if (on && !hold) { const X = x - 25, Y = y - 21, h2 = hover() === 'lb:unluck:'; kit.wood(X, Y, h2 ? 13 : 11, h2 ? '#ffe08a' : ''); c.fillStyle = '#4b2f16'; c.beginPath(); c.roundRect(X - 6, Y - 2, 12, 4, 2); c.fill(); spots().push({ k: 'lb:unluck:', x: X, y: Y, r: 14 }); }
  }
  function wards(p, have, n) { // 강화 단추 오른쪽의 이끼 부적: 누르면 걸고, 다시 누르면 벗음
    const [x, y] = WARD, on = warded(p), low = p.plus < EXP_PLUS_SAFE, hot = hover() === 'lb:ward:'; c.save(); if (low) c.globalAlpha = .45; if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6 + Math.sin(n / 240) * .2; c.drawImage(kit.glow('#9be35c'), x - 48, y - 48, 96, 96); c.restore(); }
    c.fillStyle = '#351f0e'; c.strokeStyle = on ? '#a6f06a' : hot && !low ? '#e8b873' : INK; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 24, 0, TAU); c.fill(); c.stroke(); kit.ward(x, y + 1, hot && !low ? 16.5 : 15, on ? Math.sin(n / 300) * .1 : 0); if (have) kit.text(`×${have}`, x + 15, y + 21, 18, { fill: on ? '#cdf59a' : '#fff4d6' }); c.restore(); spots().push({ k: 'lb:ward:', x, y, r: 26 });
  }
  // 작업대 쪽지: 재료·성공률·단추에 마우스를 올리면 작업대 아래에 따로 뜨는 양피지
  const plans = createTactics({ faceOf: (p) => art[face(p.pet)], pic: (k) => art[P(k)], c, kit, view, now, hover, spots, plank, fit: (text, size, w) => fit(text, size, w) });
  const INKY = { fill: '#4a2b12', stroke: 'rgba(255,242,208,.85)', lw: 5 }, fit = (text, size, w) => { c.font = `${size}px 'Jua'`; return Math.min(size, size * w / c.measureText(text).width); };
  let noteK = '', noteP = 0;
  function sheetlet(at, w, h, y0 = 314, lo = 384, hi = 944) { // 위로 꼬리가 달린 쪽지 · 돌려주는 값: 가운데 x
    const x = clamp(at, lo + w / 2, hi - w / 2), hw = w / 2, z = E.back(noteP); c.translate(x, y0); c.scale(z, z); c.translate(-x, -y0); c.lineJoin = 'round';
    const path = (d) => { c.beginPath(); for (let a = -hw; a <= hw; a += 12) { if (Math.abs(x + a - at) < 12) { c.lineTo(at - 13, y0 + d); c.lineTo(at, y0 - 17 + d); c.lineTo(at + 13, y0 + d); } c.lineTo(x + a, y0 + d + Math.sin(a / 13) * 2.5); } for (let b = 0; b <= h; b += 12) c.lineTo(x + hw + Math.sin(b / 15) * 2.5, y0 + d + b); for (let a = hw; a >= -hw; a -= 12) c.lineTo(x + a, y0 + d + h + Math.sin(a / 11) * 3); for (let b = h; b >= 0; b -= 12) c.lineTo(x - hw + Math.sin(b / 14) * 2.5, y0 + d + b); c.closePath(); };
    c.fillStyle = 'rgba(8,6,2,.5)'; path(9); c.fill(); const g = c.createRadialGradient(x, y0 + h / 2, 20, x, y0 + h / 2, w * .62); g.addColorStop(0, '#f9eac2'); g.addColorStop(1, '#d6b478'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 7; path(0); c.stroke(); c.fill(); return x;
  }
  const SKILL = { guard: ['맨 앞에 서면 적의 눈길을 끌어 대신 맞아요', '맞아도 덜 아파해요'], healer: ['싸우다 많이 다친 친구를 치료해요', '샘물을 못 만나도 오래 버텨요'], trap: ['덫을 열 번에 여덟 번쯤 풀어요', '너구리는 빠짐없이 풀어요'], secret: ['숨은 보물방으로 가는 길을 찾아요', '정찰 펫과 강아지가 잘해요'], '?': ['두 칸 앞 방까지 미리 보여요', '세계수 부엉이는 세 칸 앞까지 봐요'] };
  function skill(id) { // 원정대 힘 아래 문양: 무슨 일인지 · 함께 가는 펫 가운데 (없으면 내 펫 가운데) 누가 하는지
    const i = CAN.findIndex(([q]) => q === id), [, name, can] = CAN[i] || []; if (!name) return; if (noteK !== `can:${id}`) { noteK = `can:${id}`; noteP = 0; } noteP = Math.min(1, noteP + .09);
    const mine = team().filter(can), all = mine.length ? mine : view().roster.filter(can).sort((a, b) => !!a.rest - !!b.rest || b.power - a.power), seen = new Set(), who1 = all.filter((q) => !seen.has(q.pet) && seen.add(q.pet)).slice(0, 7), y = 214, line = (text, x, yy, w, size = 21, col = '#4a2b12') => kit.text(text, x, yy, fit(text, size, w), { ...INKY, fill: col });
    c.save(); const x = sheetlet(54 + i * 52, 390, who1.length ? 184 : 132, y, 14, 700); line(t(name), x, y + 32, 340, 27); line(t(SKILL[id][0]), x, y + 65, 360); line(t(SKILL[id][1]), x, y + 92, 360, 21, '#8a5a26'); line(who1.length ? t(mine.length ? '지금 함께 가는 펫' : '할 수 있는 펫') : t('아직 할 수 있는 펫이 없어요'), x, y + 120, 340, 18, mine.length ? '#2f7a3a' : '#b8402c');
    who1.forEach((q, k) => { const X = x + (k - (who1.length - 1) / 2) * 48, Y = y + 153; c.fillStyle = INK; c.beginPath(); c.arc(X, Y, 21, 0, TAU); c.fill(); c.fillStyle = q.rest ? '#4a4640' : '#6f9a4c'; c.beginPath(); c.arc(X, Y, 18, 0, TAU); c.fill(); if (q.rest) c.globalAlpha = .45; kit.faceDisc(art[face(q.pet)], X, Y, 18); c.globalAlpha = 1; }); c.restore();
  }
  function crate(id) { // 도시락 작물 쪽지: 하나가 식량 얼마인지
    if (noteK !== `put:${id}`) { noteK = `put:${id}`; noteP = 0; } noteP = Math.min(1, noteP + .09); c.save(); const x = sheetlet(cellX(id), 270, 88); kit.text(`${t('특등급')} ${t(CROP_NAME[id])}`, x, 346, fit(`${t('특등급')} ${t(CROP_NAME[id])}`, 27, 240), INKY); const say = t('하나에 식량 {n} · {k}개면 {m}턴', { n: EXP_LUNCH[id], k: handful(id), m: lunchTurns(handful(id) * EXP_LUNCH[id], mouths(), run.star || 1, riding()) }); kit.text(say, x, 380, fit(say, 21, 240), INKY); c.restore();
  }
  function gymNote(kind, p) { // 훈련 자리 쪽지: 얼굴 = 어떻게 크는지 · 먹이 단추 = 먹이면 얼마나 크는지
    if (noteK !== `${kind}:${p.uid}`) { noteK = `${kind}:${p.uid}`; noteP = 0; } noteP = Math.min(1, noteP + .09); const max = !p.need, brink = t('영단으로 한계를 풀면 Lv.{n}까지 커요', { n: p.lv + PILL.up }), f = p.food, line = (text, x, y, size = 21, col = '#4a2b12') => kit.text(text, x, y, fit(text, size, 330), { ...INKY, fill: col });
    c.save(); const x = sheetlet(POST[who().indexOf(String(p.uid))] ?? 668, 360, 144, 352); line(kind === 'post' ? `${tr(p.name)}  ${max ? `Lv.${p.lv}` : `Lv.${p.lv} › Lv.${p.lv + 1}`}` : max ? t('영단 먹이기') : t('좋아하는 먹이: {name}', { name: t(FOOD_NAME[f.id]) }), x, 384, 26);
    if (kind === 'post') { line(max ? brink : t('Claude 가 일하는 동안 저절로 커요'), x, 418); line(t('여기 서면 다른 펫보다 {k}배 빨라요', { k: EXP_GYM_K }), x, 445, 21, '#2f7a3a'); line(t('누르면 내려와요'), x, 472, 19, '#8a5a26'); }
    else if (max) { line(brink, x, 418, 21, '#2f7a3a'); line(t('가진 영단 {n}', { n: view().bag.pill }), x, 445); line(t('영단은 ★★ 지도부터 보스의 상자에서 나와요'), x, 472, 19, '#8a5a26'); }
    else { line(t('먹으면 바로 경험치 +{n}', { n: mealXp(p.lv) }), x, 418, 21, '#2f7a3a'); line(p.meals ? t('오늘 {n}끼 더 먹을 수 있어요', { n: p.meals }) : t('오늘은 배불러요. 내일 또 먹어요'), x, 445); line(t('한 끼 {n}개 · 가진 것 {m}개', { n: f.n, m: fmt(f.have) }), x, 472, 19, f.have >= f.n ? '#8a5a26' : '#b8402c'); } c.restore();
  }
  function landNote() { // 지도 조각 쪽지: 지금까지 맞춘 지도 · 이 별의 보스 상자에서 나올 확률
    if (noteK !== 'land') { noteK = 'land'; noteP = 0; } noteP = Math.min(1, noteP + .09); const at = loot().findIndex((q) => q.k === 'piece'), o = loot()[at]; if (!o) return; c.save(); const x = sheetlet(lootX(at), 330, o.had ? 186 : 214, LOOT_Y + 60, 384, 948); landBoard(c, x, LOOT_Y + 136, 208, view().pieces, { t: now() });
    const s = o.had ? t('이미 얻었어요') : `${t('지도 조각')} · ${t('보스 상자에서 {n}%', { n: Math.round(o.p * 100) })}`; kit.text(s, x, LOOT_Y + 228, fit(s, 20, 300), { ...INKY, fill: '#2f7a3a' }); if (!o.had) { const goal = t('{n}개를 모으면 숲의 심장이 열려요', { n: EXP_PIECES }); kit.text(goal, x, LOOT_Y + 255, fit(goal, 20, 300), { ...INKY, fill: '#4a2b12' }); } c.restore();
  }
  const ABOUT = { gym: ['훈련하기', '세워 두면 Claude 가 일하는 동안 저절로 커요', '먹이를 주면 바로 커요'], bench: ['강화하기', '한 단계마다 모든 능력이 4%씩 올라요', '원석은 보물지도 원정에서 얻어요'] };
  function plankNote(id) { // 훈련하기·강화하기 단추 쪽지: 눌러 보기 전에 무슨 일인지
    if (noteK !== `about:${id}`) { noteK = `about:${id}`; noteP = 0; } noteP = Math.min(1, noteP + .09); const line = (text, x, y, size = 20, col = '#4a2b12') => kit.text(text, x, y, fit(text, size, 330), { ...INKY, fill: col }); c.save(); const x = sheetlet(id === 'gym' ? 1023 : 1169, 356, 112, 572, 880, 1268); ABOUT[id].forEach((s, i) => line(t(s), x, [602, 634, 661][i], [26, 20, 19][i], ['#4a2b12', '#4a2b12', '#8a5a26'][i])); c.restore();
  }
  function note() {
    if (tact && !ui.ask) return; const about = { 'lb:gym:': !gym && 'gym', 'lb:bench:': !bench && 'bench' }[hover()]; if (about && !ui.ask) return plankNote(about);
    if (hover() === 'lb:bell:' && !ui.ask && hasBell()) return bellNote(); if (hover() === 'lb:land:' && bag && !ui.ask) return landNote(); if (hover().startsWith('lb:loot:') && bag && !ui.ask) return lootNote(hover().slice(8)); const hv = hover(), gk = gym && !ui.ask && /^lb:(post|meal):(.+)$/.exec(hv), gp = gk && who().includes(gk[2]) && pet(gk[2]); if (gp) return gymNote(gk[1], gp); if (hv.startsWith('lb:can:') && !ui.ask) return skill(hv.slice(7)); if (hv.startsWith('lb:put:') && pack && !ui.ask) return crate(hv.slice(7)); const id = !bench || busy || ui.ask ? '' : hv.startsWith('lb:tip:') ? hv.slice(7) : /^lb:(un)?luck:$/.test(hv) ? 'luck' : hv === 'lb:ward:' ? 'ward' : hv === 'lb:brew:' ? 'potion' : hv === 'lb:feed:' ? 'chance' : ''; if (id !== noteK) { noteK = id; noteP = 0; } if (!id) return; noteP = Math.min(1, noteP + .09);
    const p = target(), k = recipe(p), at = { ...Object.fromEntries(Object.entries(SLOT).map(([a, b]) => [a, b[0]])), chance: 779, luck: CLOVER[0], ward: WARD[0] }[id], line = (text, x, y, w, size = 21, col = '#4a2b12') => kit.text(text, x, y, fit(text, size, w), { ...INKY, fill: col }); c.save();
    if (id === 'stone') { const x = sheetlet(at, 340, 116); line(t('강화 원석'), x, 346, 300, 27); line(t('보물지도 원정에서 모아요'), x, 380, 310); line(t('별이 많은 지도일수록 많이 나와요'), x, 408, 310); }
    else if (id === 'potion') { const x = sheetlet(at, 340, k ? 116 : 88); line(t('강화제'), x, 346, 300, 27); line(t('원석 {n}개로 하나를 만들어요', { n: EXP_BREW.stone }), x, 380, 310); if (k) line(t('이번 강화에 {n}개가 들어요', { n: k.potion }), x, 408, 310); }
    else if (id === 'luck') { const x = sheetlet(at, 380, 116); line(t('행운의 네잎클로버'), x, 346, 340, 27); line(t('하나에 이번 성공률이 {n}%씩 올라요', { n: Math.round(EXP_LUCK * 100) }), x, 380, 350); line(p?.chance >= 1 ? t('이미 100%라 쓸 수 없어요') : t('보스가 지키던 상자에서 가끔 나와요'), x, 408, 350, 21, p?.chance >= 1 ? '#b8402c' : '#8a5a26'); }
    else if (id === 'ward') { const low = p && p.plus < EXP_PLUS_SAFE, x = sheetlet(at, 380, 116); line(t('이끼 부적'), x, 346, 340, 27); line(t('강화 단계가 내려가는 걸 한 번 막아 줘요'), x, 380, 350); line(low ? t('+{n}부터 쓸 수 있어요', { n: EXP_PLUS_SAFE }) : t('보스가 지키던 상자에서 가끔 나와요'), x, 408, 350, 21, low ? '#b8402c' : '#8a5a26'); }
    else if (id === 'crop' && k) { // 이번 작물 · 마지막 단계는 아홉 가지를 한눈에 · 다음 단계에 들 작물
      const nx = plusStep(p.plus + 1), all = !k.crop, w = all ? 520 : 360, x = sheetlet(at, w, all ? 156 : 116); line(all ? t('특등급 작물 아홉 가지') : `${t('특등급')} ${t(CROP_NAME[k.id])}`, x, 346, w - 40, 27);
      if (all) k.ids.forEach((q, i) => { const X = x + (i - 4) * 54, have = view().bag.prem[q] || 0; morsel(q, X, 390, 36); kit.text(fmt(have), X, 421, 18, { ...INKY, fill: have >= k.n ? '#2f7a3a' : '#b8402c' }); }); else line(t('특등급 밭에서 거둬요'), x, 380, w - 30);
      line(all ? t('{n}개씩 들어요', { n: k.n }) : nx ? `${t('다음 단계')}: ${nx.crop ? `${t(CROP_NAME[nx.crop])} ${nx.n.toLocaleString()}` : t('특등급 작물 아홉 가지')}` : '', x, all ? 450 : 408, w - 30, 21, '#8a5a26');
    } else if (p) { // 펫·성공률·강화 단추: 얼마나 세지는지 · 실패할 때마다 오르는 성공률
      const n4 = lucky(p), q4 = luckChance(p.chance, n4), sure = q4 >= 1, dn = plusDrop(p.plus, q4), x = sheetlet(at, 430, sure ? 146 : 226), up = petStats(p.pet, p.lv, p.plus + 1, p.grow, p.land), pc = (n) => Math.round(n * EXP_PLUS * 100); line(`${tr(p.name)}  +${p.plus} › +${p.plus + 1}`, x, 346, 390, 27); line(t('모든 능력 +{a}% › +{b}%', { a: pc(p.plus), b: pc(p.plus + 1) }), x, 379, 390, 24, '#2f7a3a'); line([['hp', '체력'], ['atk', '힘'], ['agi', '재주']].map(([a, l]) => `${t(l)} ${p[a]} › ${up[a]}`).join('    '), x, 408, 390, 20); c.translate(0, 30); // 몇이 오르는지 · 몇 % 인지 헷갈리지 않게 앞뒤를 같이
      if (sure) line(t('반드시 성공해요'), x, 408, 390); else if (dn) { // +10 부터: 오름 · 그대로 · 내려감
        const safe = warded(p); [[p.plus + 1, q4, '#cfe8a0', '#2f7a3a'], [p.plus, safe ? 1 - q4 : 1 - q4 - dn, '#e6cb94', '#4a2b12'], !safe && [p.plus - 1, dn, '#f3b9a2', '#b8402c']].filter(Boolean).forEach(([lv, q, bg, ink], i, all) => { const X = x + (i - (all.length - 1) / 2) * 128; c.fillStyle = bg; c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.roundRect(X - 58, 402, 116, 34, 11); c.fill(); c.stroke(); kit.text(`+${lv}`, X - 25, 420, 21, { ...INKY, fill: ink, lw: 0.01 }); kit.text(`${Math.round(q * 100)}%`, X + 24, 420, 21, { ...INKY, fill: ink, lw: 0.01 }); });
        line(safe ? t('이끼 부적이 한 번 막아 줘요') : t('실패하면 한 단계 내려갈 수 있어요'), x, 461, 400, 21, safe ? '#2f7a3a' : undefined); line(t('높이 오를수록 성공하기 어려워요'), x, 488, 400, 21, '#8a5a26');
      } else {
        const odds = []; for (let f = 0; f < 9; f++) { odds.push(plusChance(p.plus, f)); if (odds.at(-1) >= 1) break; } const now1 = odds.findIndex((q) => q >= p.chance);
        odds.forEach((q, i) => { const X = x + (i - (odds.length - 1) / 2) * 80, on = i === now1; if (i) kit.text('›', X - 40, 419, 24, { ...INKY, fill: '#8a5a26' }); c.globalAlpha = i < now1 ? .4 : 1; c.fillStyle = on ? '#ffd65a' : '#e6cb94'; c.strokeStyle = on ? INK : '#8a5a26'; c.lineWidth = on ? 4 : 2.5; c.beginPath(); c.roundRect(X - 29, 402, 58, 33, 11); c.fill(); c.stroke(); kit.text(`${Math.round(q * 100)}%`, X, 420, 20, { ...INKY, lw: on ? 0.01 : 4 }); c.globalAlpha = 1; });
        line(t('실패할 때마다 성공률이 올라요'), x, 461, 400); line(n4 ? t('네잎클로버를 곁들여 이번엔 {n}%예요', { n: Math.round(q4 * 100) }) : t('실패해도 단계는 그대로, 재료만 사라져요'), x, 488, 400, 21, n4 ? '#2f7a3a' : '#8a5a26');
      }
    } c.restore();
  }
  const parchment = (x, y, k, star) => mapPaper(c, x, y, k, star);
  // 🎁 얻을 수 있는 것: 고른 별·스테이지에 맞춰 한 줄 (길의 특징은 아직 모름). p: 이 별에서 나올 확률 — 0 이면 아예 안 보여 줌 (못 얻는 걸 얻을 수 있는 것처럼 놓지 않게)
  const LOOT_Y = 372, lootX = (i) => 410 + 516 / lootN * (i + .5); let lootN = 8; // 아홉 가지면 조금 좁게
  const dew = (star, th) => ({ k: 'pill', name: '영단', p: pillOdds(star, th), say: '최대 레벨에 도달한 펫의 한계를 풀어 줘요' });
  function loot() {
    if (deepest()) { const f = heart()?.floor || 1, had = view().trophy || [], x = floorShown(f) && TROPHIES.find((q) => q.floor >= f && !had.includes(q.id)), luck = heartGift(f) === 'luck', L = view().land, isle = P('moss-land'), wood = L ? { k: 'moss', name: '숲의 힘', art: isle, count: `+${growPct(L)}%`, say: '이끼 숲에 집이 있는 펫의 체력·힘', last: t('이기면 +{a}% › +{b}%', { a: growPct(L), b: growPct(mossPower(f)) }) } : f === 1 && { k: 'moss', name: '???', rare: GRADE_COLOR.legend, say: '빛 너머에 무언가 있어요', last: t('해치를 이기면 알 수 있어요') }; return [wood, { k: 'coin', name: '코인' }, { k: 'stone', name: '원석', say: '강화제를 만드는 재료예요', last: t('해치를 이기면 {n}개', { n: heartStone(f) }) }, { k: luck ? 'luck' : 'ward', name: luck ? '네잎클로버' : '이끼 부적', say: luck ? '강화할 때 성공률을 올려 줘요' : '강화 단계가 내려가는 걸 한 번 막아 줘요', last: t('해치를 이기면 꼭 나와요') }, dew(HEART_STAR, 'heart'), x && { k: 'trophy', name: '해치 석상', title: x.name, art: P(x.id), count: t('{n}층', { n: x.floor }), say: '농장에 놓는 보스 장식이에요', last: t('{n}층을 이기면 받아요', { n: x.floor }) }].filter(Boolean); }
    const v = view(), odds = giftOdds(tier, where), x = TROPHIES.find((q) => q.boss === THEMES[where].boss.id && q.star === tier), had = v.trophy?.includes(x?.id), full = v.pieces >= EXP_PIECES, L = legendOf(where), G = L.grow, won = [].concat(v.bead || []).includes(L.id), n = v.grow?.[G.id] || 0;
    return [
      { k: 'coin', name: '코인', more: richOf(where, '', 'coins') }, { k: 'stone', name: '원석', more: richOf(where, '', 'stone'), say: '강화제를 만드는 재료예요' },
      { k: 'luck', name: '네잎클로버', p: odds.luck + (had ? odds.trophy : 0), say: '강화할 때 성공률을 올려 줘요' }, { k: 'ward', name: '이끼 부적', p: odds.ward, say: '강화 단계가 내려가는 걸 한 번 막아 줘요' }, { k: 'map', name: '보물지도', p: EXP_BOSS_MAP_P, say: '다음에 떠날 지도 한 장' },
      { k: 'piece', name: '지도 조각', count: `${v.pieces || 0}/${EXP_PIECES}`, had: full, p: pieceOdds(tier, where) }, { k: 'trophy', name: '전리품', title: x?.name, art: x && P(x.id), had, p: odds.trophy, say: '농장에 놓는 보스 장식이에요' },
      { k: 'bell', name: '깨우는 방울', p: odds.bell || 0, say: '쓰러진 친구를 한 번 일으켜 줘요' }, dew(tier, where),
      won && v.grow ? { k: 'grow', name: G.name, id: G.id, n, count: n ? `×${n}` : '', p: growOdds(tier, where), say: `${t(G.petName)} · ${t('체력·힘·재주')} +${growPct(growGain(n + 1))}%` } : { k: 'bead', name: L.name, art: P(L.id), had: won, p: beadOdds(tier, where), say: L.say }, // 이미 얻은 전설은 키우는 것으로 · 전설은 늘 줄의 맨 끝
    ].filter((o) => o.p !== 0);
  }
  function lootRow() {
    const pay = stageOf(where).pay || 1, n = now(); kit.text(t('얻을 수 있는 것'), 424, LOOT_Y - 42, 20, { align: 'left', fill: '#ffe9bd' });
    if (pay > 1) { const s = t('보상 ×{n}', { n: pay }); c.font = "19px 'Jua'"; const w = Math.min(250, c.measureText(s).width + 26); c.save(); c.fillStyle = '#ffd65a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.roundRect(912 - w, LOOT_Y - 56, w, 27, 13); c.stroke(); c.fill(); c.restore(); kit.text(s, 912 - w / 2, LOOT_Y - 42, fit(s, 19, w - 20), { ...INKY, fill: '#5a3208', lw: .01 }); }
    const goods = loot(); lootN = Math.max(8, goods.length); goods.forEach((o, i) => {
      const x = lootX(i), y = LOOT_Y, rare = { bead: GRADE_COLOR.legend, grow: GRADE_COLOR.legend, bell: GRADE_COLOR.epic, pill: '#8ff0cc' }[o.k] || o.rare, key = o.k === 'piece' ? 'lb:land:' : `lb:loot:${o.k}`, up = hover() === key ? 3 : 0; c.save();
      if (rare && !o.had) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + Math.sin(n / 420) * .2; c.drawImage(kit.glow(rare), x - 52, y - 52, 104, 104); c.restore(); }
      c.fillStyle = '#351f0e'; c.strokeStyle = rare || (up ? '#e8b873' : INK); c.lineWidth = rare ? 3.5 : 5; c.beginPath(); c.roundRect(x - 25, y - 23, 50, 46, 10); c.fill(); c.stroke(); if (o.had) c.globalAlpha = .5; const Y = y - up;
      if (o.k === 'coin') kit.coin(x, Y, 13); else if (o.k === 'stone') kit.stone(x, Y, 15); else if (o.k === 'luck') kit.clover(x, Y, 15); else if (o.k === 'ward') kit.ward(x, Y, 15); else if (o.k === 'bell') kit.bell(x, Y, 15.5); else if (o.k === 'pill') kit.pill(x, Y, 15); else if (o.k === 'grow') drawGrowOne(c, o.id, x, Y, 17, { n: o.n + 1 }); else if (o.k === 'map') parchment(x, Y, 1.05, tier); else if (o.k === 'piece') landPiece(c, Math.min(EXP_PIECES, (view().pieces || 0) + 1), x, Y, 150);
      else if (o.name === '???') kit.text('?', x, Y + 1, 34, { fill: '#ffe9a0' });
      else if (art[o.art]) { const im = art[o.art], k = 42 / Math.max(im.width, im.height); c.drawImage(im, x - im.width * k / 2, Y - im.height * k / 2, im.width * k, im.height * k); } else if (o.art) load(o.art).then((im) => { art[o.art] = im; });
      c.restore(); if (o.more && o.more !== 1) kit.text(`×${Math.round(o.more * 10) / 10}`, x + 15, y - 21, 17, { fill: o.more > 1 ? '#cdf59a' : '#ffb39a' }); if (o.had) { c.save(); c.lineCap = c.lineJoin = 'round'; for (const [col, w] of [[INK, 9], ['#8fdc5a', 4.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x + 7, y + 12); c.lineTo(x + 13, y + 18); c.lineTo(x + 23, y + 5); c.stroke(); } c.restore(); }
      if (o.count) kit.text(o.count, x + 13, y - 21, 16, { fill: '#dff7b4' }); const label = t(o.name), cut = fit(label, 17, 496 / lootN) < 12 || lootN > 8 && label.includes(' ') ? label.lastIndexOf(' ') : -1, tint = { fill: rare || '#fff4d6' }; if (cut > 0) [label.slice(0, cut), label.slice(cut + 1)].forEach((s, j) => kit.text(s, x, y + 33 + j * 13, fit(s, 14, 496 / lootN), tint)); else kit.text(label, x, y + 38, fit(label, 17, 496 / lootN), tint); spots().push({ k: key, x, y: y + 6, w: 30, h: 32 });
    });
  }
  function lootNote(k) { // 얻을 것 쪽지: 무엇인지 · 보스 상자에서 나올 확률
    if (noteK !== `loot:${k}`) { noteK = `loot:${k}`; noteP = 0; } noteP = Math.min(1, noteP + .09); const all = loot(), i = all.findIndex((o) => o.k === k), o = all[i], line = (s, x, y, size = 21, col = '#4a2b12') => kit.text(s, x, y, fit(s, size, 310), { ...INKY, fill: col }); if (!o) return;
    const last = o.last ? [o.last, '#2f7a3a'] : o.had ? [t('이미 얻었어요'), '#2f7a3a'] : o.p ? [t('보스 상자에서 {n}%', { n: Math.round(o.p * 100) }), '#2f7a3a'] : [t('별이 많은 지도일수록 많이 나와요'), '#8a5a26'];
    const say = o.say; c.save(); const x = sheetlet(lootX(i), 350, say && last ? 116 : 88, LOOT_Y + 60, 384, 948); line(t(o.title || (o.k === 'luck' ? '행운의 네잎클로버' : o.k === 'stone' ? '강화 원석' : o.name)), x, LOOT_Y + 90, 26); if (say) line(t(say), x, LOOT_Y + 123); if (last) line(last[0], x, LOOT_Y + (say ? 151 : 123), 21, last[1]); c.restore();
  }
  function scroll(x, y, w, r, z, turn, tied) { // 돌돌 말린 나무 두루마리
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(z, z); c.lineJoin = c.lineCap = 'round'; c.fillStyle = 'rgba(8,6,2,.4)'; c.beginPath(); c.roundRect(-w / 2, -r + 9, w, r * 2, r); c.fill();
    const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#8a5829'); g.addColorStop(.35, '#d29a5a'); g.addColorStop(1, '#5a3518'); c.fillStyle = g; c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.roundRect(-w / 2, -r, w, r * 2, r * .7); c.stroke(); c.fill();
    c.strokeStyle = 'rgba(56,30,10,.45)'; c.lineWidth = 2; for (let i = 1; i < 12; i++) { const X = -w / 2 + (w / 12) * i; c.beginPath(); c.moveTo(X, -r + 3); c.quadraticCurveTo(X + 4, 0, X, r - 3); c.stroke(); }
    for (const d of [-1, 1]) { c.fillStyle = '#e8b873'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.ellipse(d * (w / 2 - 2), 0, r * .5, r, 0, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#8a5829'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(d * (w / 2 - 2), 0, r * .25, r * .55, 0, 0, TAU * .8); c.stroke(); }
    if (tied > 0) { c.globalAlpha *= tied; c.fillStyle = '#d8452f'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.roundRect(-13, -r - 3, 26, r * 2 + 6, 6); c.stroke(); c.fill(); } c.restore();
  }
  function satchel() { // 가방 판: 다 펼쳐졌을 때만 눌림
    if (greet && ui.iris === 1) { greet = false; if (!tact) { bag = true; sfx.paper(true); } }
    const n = now(), dt = clamp(n - rollAt, 0, 60), was = roll; rollAt = n; roll = clamp(roll + (bag ? dt : -dt) / ROLL_MS, 0, 1); bulge = Math.max(0, bulge - dt / 300); if (!was !== !roll) bulge = 1; if (!roll || ui.ask) return;
    if (roll === 1) { spots().push({ k: 'lb:hold:', x: 668, y: 265, w: 268, h: 172 }); return inside(); }
    const out = E.io(clamp(roll / .45, 0, 1)), open = E.io(clamp((roll - .45) / .55, 0, 1)), y = 96 + 338 * open, keepN = spots().length;
    if (open > 0) { c.save(); c.beginPath(); c.rect(390, 80, 556, y - 80); c.clip(); inside(); c.restore(); spots().length = keepN; }
    scroll(lerp(BAG_X(), 668, out), lerp(50, y, out), 540, lerp(26, 10, open), lerp(.07, 1, out), (1 - out) * -1.5, 1 - open * 5);
  }
  const BAG_X = () => (run.phase === 'party' ? 936 : 1008);
  function inside() { // 탐험 가방 속: 지도 · 원석 · 강화제 · 특등급 작물
    board(404, 96, 528, 338);
    const own = owned(), v = view(), best = crew().length ? team().reduce((a, p) => a + p.power, 0) : v.roster.filter((p) => !p.rest).map((p) => p.power).sort((a, b) => b - a).slice(0, EXP_PARTY).reduce((a, x) => a + x, 0);
    if (deepest()) heartCard(best); else own.forEach((n, i) => {
      const star = i + 1, x = MAPX[i], y = 172, on = tier === star && n, hot = hover() === `lb:map:${star}`, need = recOf(star, stageFor(star, where, stagesOf(star))); c.save(); if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + Math.sin(now() / 300) * .12; c.drawImage(kit.glow('#ffc13d'), x - 84, y - 84, 168, 168); c.restore(); }
      const g = c.createRadialGradient(x, y - 10, 4, x, y, 62); g.addColorStop(0, '#6b4526'); g.addColorStop(1, '#351f0e'); c.fillStyle = g; c.strokeStyle = on ? '#ffd65a' : hot && n ? '#e8b873' : INK; c.lineWidth = on ? 5 : 6; c.beginPath(); c.roundRect(x - 43, y - 50, 86, 100, 12); c.fill(); c.stroke(); c.globalAlpha = n ? 1 : .22;
      parchment(x, y - 12 - (hot && n ? 3 : 0), 1.75, star); for (let k = 0; k < star; k++) kit.starPath(x + (k - i / 2) * 22, y + 33, 9.5, '#ffd65a'); if (n > 1) kit.text(`×${n}`, x + 32, y - 40, 22); c.restore();
      if (n) kit.text(t('추천 {n}', { n: need }), x, y + 71, fit(t('추천 {n}', { n: need }), 19, 94), { fill: best >= need ? '#cdf59a' : best >= need * EXP_WARN ? '#ffe0a0' : '#ff9a7a' }); spots().push({ k: `lb:map:${star}`, x, y, w: 46, h: 54 });
    });
    c.strokeStyle = 'rgba(56,30,10,.55)'; c.lineWidth = 3; const ruleY = deepest() ? 244 : 258; c.beginPath(); c.moveTo(424, ruleY); c.lineTo(912, ruleY); c.stroke();
    if (deepest()) { const say = t(floorShown(heart()?.floor || 1) ? '낼 지도를 골라요 · 한 층에 한 장, 어느 지도든 똑같아요' : '낼 지도를 골라요 · 들어갈 때 한 장, 어느 지도든 똑같아요'); if (roll === 1) kit.text(say, 662, 73, fit(say, 25, 472), { fill: '#ffe9bd' }); drawFares({ c, kit, gift, now: now(), hover: hover(), spots: spots() }, view(), fareList(view(), held()), fareKey(held()), [418, 253, 500, 61], 'lb:fare:'); } // 🌳 낼 지도 고르기
    else for (const { th, n, x, w } of stageTabs()) { // 스테이지 이름표
      const on = where === th && n, hot = hover() === `lb:theme:${th}`, label = t(THEMES[th].name); c.save(); c.globalAlpha = n ? 1 : .45; c.fillStyle = on ? '#8a5829' : '#4c2d16'; c.strokeStyle = on ? '#ffd65a' : hot && n ? '#e8b873' : INK; c.lineWidth = on ? 4 : 5; c.beginPath(); c.roundRect(x - w / 2, 267, w, 34, 10); c.fill(); c.stroke(); icon('boss', x - w / 2 + 21, 284, 12, th); kit.text(label, x - w / 2 + 42, 285, fit(label, 20, w - 92), { align: 'left', fill: on ? '#ffe9a0' : '#fff4d6' }); if (n) kit.text(`×${n}`, x + w / 2 - 14, 285, 18, { align: 'right' }); c.restore(); spots().push({ k: `lb:theme:${th}`, x, y: 284, w: w / 2, h: 18 });
    }
    lootRow();
    const img = art[crop(v.bag.cropId)]; if (!img && v.bag.cropId) load(crop(v.bag.cropId)).then((i) => { art[crop(v.bag.cropId)] = i; });
    [['stone', '원석', v.bag.stone, (x, y) => kit.stone(x, y, 16)], ['potion', '강화제', v.bag.potion, (x, y) => kit.potion(x, y, 17)], ['crop', '특등급 작물', v.bag.crop, (x, y) => { if (img) { const k = 38 / Math.max(img.width, img.height); c.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k); } kit.starPath(x + 14, y - 14, 7, '#ffd65a'); }], ['fish', '물고기', v.bag.fish, (x, y) => morsel('fish', x, y, 38)], v.bag.luck && ['luck', '네잎클로버', v.bag.luck, (x, y) => kit.clover(x, y, 16)], v.bag.ward && ['ward', '이끼 부적', v.bag.ward, (x, y) => kit.ward(x, y, 16)], v.bag.bell && ['bell', '깨우는 방울', v.bag.bell, (x, y) => kit.bell(x, y, 16)], v.bag.pill && ['pill', '영단', v.bag.pill, (x, y) => kit.pill(x, y, 16)]].filter(Boolean).forEach(([k, l, n, art1], i, all) => {
      const two = all.length > 4, x = 743 + (i % 4) * 52, y = two ? 149 + Math.floor(i / 4) * 58 : 172, hh = two ? 26 : 30, hot = hover() === `lb:item:${k}`; c.fillStyle = '#351f0e'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.roundRect(x - 22, y - hh, 44, hh * 2, 10); c.fill(); c.stroke(); c.save(); if (!n) c.globalAlpha = .3; art1(x, y - (two ? 6 : 3)); c.restore(); kit.text(fmt(n), x, y + (two ? 18 : 47), two ? 18 : 20, { fill: n ? '#fff4d6' : '#a08a6a' }); spots().push({ k: `lb:item:${k}`, x, y, w: 25, h: two ? 28 : 32 }); if (hot) { const s = k === 'pill' ? `${t(l)} · ${t('최대 레벨 펫의 한계를 풀어요')}` : t(l); kit.text(s, two ? 821 : x, two ? 248 : y - 50, fit(s, 20, two ? 216 : 999)); }
    });
  }
  function heartCard(best) { // 🌳 돌문·심장 나무로 들어온 야영지: 갈 곳은 숲의 심장 하나 — 지도 그림 · 이번 층 · 추천 전투력
    const f = heart()?.floor || run.floor || 1, need = recOf(HEART_STAR, 'heart', f), x = 482, y = 178; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + Math.sin(now() / 420) * .14; c.drawImage(kit.glow('#a6f06a'), x - 92, y - 92, 184, 184); c.restore();
    landBoard(c, x, y - 2 + Math.sin(now() / 620) * 2, 108, EXP_PIECES, { t: now() }); const name = t('숲의 심장'), deep = floorShown(f); kit.text(name, 636, deep ? 148 : 162, fit(name, deep ? 34 : 38, 176), { fill: '#f4ffd8' }); if (deep) kit.text(t('{n}층', { n: f }), 636, 186, 32, { fill: '#cdf59a' }); const rec = t('추천 {n}', { n: need }); kit.text(rec, 636, deep ? 222 : 206, fit(rec, 23, 170), { fill: best >= need ? '#cdf59a' : best >= need * EXP_WARN ? '#ffe0a0' : '#ff9a7a' });
  }
  function basketSpot() { // 그루터기 위의 바구니와 버틸 턴
    if (run.phase !== 'party') return; const [x, y] = PACK, n = turns(), hot = hover() === 'lb:pack:', call = !n && crew().length, z = 1 + jig * .16 + (hot ? .07 : 0); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = call ? .55 + Math.sin(now() / 260) * .25 : hot || pack ? .45 : .2; c.drawImage(kit.glow('#ffc13d'), x - 80, y - 80, 160, 160); c.restore();
    kit.basket(x, y + jig * 3, 34 * z, Object.keys(packed().items).slice(-3)); kit.text(n ? t('식량 {n}', { n: lunchMeals(packed()).toLocaleString() }) : t('도시락'), x, y + 54, 22, { fill: !n ? '#ffe9bd' : heavy() ? '#ffb07a' : n < EXP_LUNCH_LOW ? '#ff9a7a' : n < EXP_LUNCH_WARN[run.star] ? '#ffe08a' : '#cdf59a' }); if (n) kit.text(t('약 {n}턴', { n }), x, y + 78, 18, { fill: '#e6d9bb' }); spots().push({ k: 'lb:pack:', x, y: y + 6, r: 52 });
  }
  function packBoard() { // 도시락 담는 판: 작물을 누르면 한 줌 담고, 아래 동그라미로 한 줌 덜어 냄
    if (pack && !ui.ask) { board(404, 96, 528, 198); closer('pack'); const over = heavy(), word = t(over ? '이기면 남은 건 잔치에서 다 먹어 버려요' : IDS.every((id) => !stock(id)) ? '도시락은 특등급 작물로만 싸요' : '턴마다 한 마리가 식량을 {n}씩 먹고 힘내요', { n: eatOf(run.star || 1, riding()) }); if (!run.pack) kit.text(word, 668, 72, fit(word, 27, 500), { fill: over ? '#ffb07a' : '#ffe9bd' }); const { items } = packed();
      for (const id of IDS) { const x = cellX(id), y = 142, n = items[id] || 0, left = stock(id) - n, hot = hover() === `lb:put:${id}`; c.fillStyle = '#351f0e'; c.strokeStyle = n ? '#ffd65a' : hot && left ? '#e8b873' : INK; c.lineWidth = 5; c.beginPath(); c.roundRect(x - 23, y - 30, 46, 60, 10); c.fill(); c.stroke(); c.save(); if (!left) c.globalAlpha = .3; kit.food(id, x, y - 8 - (hot && left ? 3 : 0), 17); c.restore(); kit.text(fmt(left), x, y + 20, 17, { fill: left ? '#fff4d6' : '#a08a6a' }); spots().push({ k: `lb:put:${id}`, x, y, w: 27, h: 32 });
        if (!n) kit.text(t('식량 {n}', { n: EXP_LUNCH[id] }), x, 190, fit(t('식량 {n}', { n: EXP_LUNCH[id] }), 17, 45), { fill: left ? '#f0d3a0' : '#a08a6a' });
        if (n) { kit.text(fmt(n), x, 188, 19, { fill: '#ffd65a' }); const h2 = hover() === `lb:take:${id}`; kit.wood(x, 212, h2 ? 13 : 11, h2 ? '#ffe08a' : ''); c.fillStyle = '#4b2f16'; c.beginPath(); c.roundRect(x - 6, 210, 12, 4, 2); c.fill(); spots().push({ k: `lb:take:${id}`, x, y: 212, r: 17 }); } }
      plank('lb:fill:', 505, 260, 170, t('알아서 담기'), 42, 23); plank('lb:empty:', 658, 260, 110, t('비우기'), 42, 23); const n = turns(); kit.basket(764, 262, 15); kit.text(t('약 {n}턴', { n }), 792, 261, 31, { align: 'left', fill: over ? '#ffb07a' : n < EXP_LUNCH_LOW ? '#ff9a7a' : n < EXP_LUNCH_WARN[run.star] ? '#ffe08a' : '#cdf59a' });
    } if (!gym) for (const f of fly) if (f.kind.startsWith('eat:')) kit.food(f.kind.slice(4), f.x, f.y, f.r);
  }
  function banner() { // 왼쪽 위: 어디로 · 얼마나 센 원정대인지 (깃발이 추천)
    if (tact) return kit.text(t('작전판'), 32, 40, fit(t('작전판'), 40, 156), { align: 'left', fill: kit.grad(40, 40, '#fffbe0', '#b9e36a') });
    if (run.phase !== 'party') return kit.text(t('원정대 야영지'), 32, 40, 40, { align: 'left', fill: kit.grad(40, 40, '#fffbe0', '#b9e36a') });
    const need = recOf(run.star, run.theme, run.floor), name = run.floor ? [t(stageOf(run.theme).name), floorShown(run.floor) && t('{n}층', { n: run.floor })].filter(Boolean).join(' ') : t(run.star ? THEMES[run.theme].name : EXP_GUIDE.name), sum = team().reduce((a, p) => a + p.power, 0); power = lerp(power, sum, .12); if (Math.abs(power - sum) < .6) power = sum; kit.text(name, 32, 40, 40, { align: 'left', fill: kit.grad(40, 40, '#fffbe0', (MOOD[run.theme] || MOOD.moss).title) }); c.font = "40px 'Jua'"; const tw = c.measureText(name).width; for (let i = 0; i < run.star; i++) kit.starPath(32 + tw + 32 + i * 34, 37, 15, '#ffd65a');
    const x = 36, y = 86, w = 330, max = Math.max(need * 1.5, sum), ok = sum >= need, X = x + (w * need) / max; kit.gauge(x, y, w, 18, power / max, power / max, ok ? ['#d3f57f', '#55b03a'] : ['#ffe27a', '#e8942c']); c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 8; c.beginPath(); c.moveTo(X, y + 22); c.lineTo(X, y - 16); c.stroke(); c.strokeStyle = '#fff1c9'; c.lineWidth = 3.5; c.stroke(); c.fillStyle = ok ? '#8fdc5a' : '#e2563a'; c.strokeStyle = INK; c.lineWidth = 3.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(X, y - 17); c.lineTo(X + 20, y - 10); c.lineTo(X, y - 3); c.closePath(); c.stroke(); c.fill();
    kit.text(`${t('원정대 힘')} ${Math.round(power)}`, x, y + 42, 24, { align: 'left', fill: ok ? '#cdf59a' : '#ffe0a0' }); kit.text(t('추천 {n}', { n: need }), x + w, y + 42, 20, { align: 'right', fill: '#e6d9bb' });
    CAN.forEach(([k, , f], i) => { const X = 54 + i * 52, Y = 172, has = team().some(f), hot = hover() === `lb:can:${k}`; lit[i] = lerp(lit[i], has ? 1 : 0, .16); const z = 1 + Math.sin(lit[i] * Math.PI) * .45 + (hot ? .1 : 0); if (lit[i] > .02) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = lit[i] * .5; c.drawImage(kit.glow('#ffd65a'), X - 36, Y - 36, 72, 72); c.restore(); } c.save(); c.globalAlpha = .28 + lit[i] * .72; (k === 'guard' || k === 'healer' ? kit.roleIcon : icon)(k, X, Y, 17 * z); c.restore(); spots().push({ k: `lb:can:${k}`, x: X, y: Y, r: 25 }); });
  }
  // 🐴 탈것: 매어 둔 말을 누르면 농부가 걸어가 올라타고, 탄 채로 누르면 제자리로 돌아가 내림. 펫 넷의 자리와는 상관없음
  const HOME = [118, 436], riding = () => view().mounts?.find((m) => m.uid === view().ride)?.pet; let hitch = '', hopping = false, wish = null, swapAt = 0; // wish: 데려가려고 고른 말
  const steed = () => { const L = view().mounts || []; return L.find((m) => m.uid === wish) || L.find((m) => m.uid === view().ride) || L[0]; };
  const spare = () => { const L = view().mounts || [], at = L.indexOf(steed()); for (let i = 1; i < L.length; i++) { const m = L[(at + i) % L.length]; if (!keep.ride || m.ok) return m; } return null; }; // 바꿔 탈 다음 말
  async function swap() { // 말이 여럿이면 하나만 매어 두고 얼굴패를 눌러 바꿈
    const m = spare(), up = !!keep.ride; if (!m || hitch || hopping || gone) return; if (up) { hopping = true; const r = await api.ride(m.uid); hopping = false; if (!r?.ok) return nope([keep.x, keep.y - 210], t(r?.error || '지금은 탈 수 없어요')); keep.ride = m.pet; }
    wish = m.uid; swapAt = now(); rideSaid = true; const [x, y] = up ? [keep.x, keep.y] : HOME; sfx.whoosh(); dust(x, y, 7); sparkle(x, y - 90, 14, '#ffe08a', 60, true); if (up) keep.joy(t('잘 부탁해!'), 1000); else if (m.ok) keep.say(t('오늘은 {name|을} 타고 갈까?', { name: tr(m.name) }), 2400);
  }
  function swapSpot() {
    const m = spare(), im = m && art[face(m.pet)]; if (!im) return; const hot = hover() === 'lb:swap:', x = 52, y = 250, r = 27 * (hot ? 1.12 : 1) * (1 + .3 * Math.max(0, 1 - (now() - swapAt) / 220)); spots().push({ k: 'lb:swap:', x, y: y + 8, r: 40 });
    c.save(); c.translate(x, y); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = hot ? '#ffe9a0' : '#e8c58c'; c.beginPath(); c.arc(0, 0, r + 4, 0, TAU); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#6f8f58'; c.fill(); c.clip(); c.drawImage(im, -r * 1.06, -r * 1.02, r * 2.12, r * 2.12); c.restore();
    c.save(); c.translate(x + 23, y + 19); c.fillStyle = '#4e8f3a'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 11.5, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineCap = 'round'; for (const s of [0, Math.PI]) { c.beginPath(); c.arc(0, 0, 5.4, s + .35, s + 2.5); c.stroke(); const a = s + 2.5, px = Math.cos(a) * 5.4, py = Math.sin(a) * 5.4; c.beginPath(); c.moveTo(px + 3.6, py - .6); c.lineTo(px, py); c.lineTo(px + .8, py + 3.8); c.stroke(); } c.restore();
    if (hot || !keep.ride) kit.text(keep.ride ? t('바꿔 타기') : tr(m.name), x + 38, y - 6, 18, { align: 'left', fill: hot ? '#ffe9a0' : '#f3e6c8' });
  }
  async function saddle() {
    const m = steed(); if (!m || hitch || hopping || gone) return; if (!m.ok) return nope([HOME[0] + 120, HOME[1] - 170], t('하트를 다섯 개 채우면 태워 줘요'));
    const on = !keep.ride, was = turns(), r = await api.ride(on ? m.uid : null); if (!r?.ok) return nope([HOME[0] + 120, HOME[1] - 170], t(r?.error || '지금은 탈 수 없어요')); sfx.tap(); wish = m.uid; hitch = on ? 'on' : 'off'; if (turns() !== was) gain(was);
  }
  async function hitched() { // 말 곁에 다 왔음: 폴짝 올라타거나 내림
    const on = hitch === 'on', m = steed(); hopping = true; keep.run = 0; keep.face = on ? -1 : 1; if (!on) { keep.ride = ''; keep.x = HOME[0]; keep.y = HOME[1]; } const x0 = keep.x, x1 = on ? HOME[0] : HOME[0] + 104; sfx.whoosh();
    await tween(300, (q) => { keep.x = lerp(x0, x1, q); keep.z = Math.sin(q * Math.PI) * 74 + (on ? q : 1 - q) * 60; }, E.lin); keep.z = 0; keep.face = 1; dust(HOME[0], HOME[1], 4); if (on) { keep.ride = m.pet; sfx.signUp(3); sparkle(HOME[0], HOME[1] - 90, 14, '#ffe08a', 60, true); keep.joy(t('{name}, 잘 부탁해!', { name: tr(m.name) }), 1150); pop(HOME[0] + 236, HOME[1] - 96, t('식량이 {n}% 덜 들어요', { n: Math.round((1 - MOUNTS[m.pet].eat) * 100) }), ['#f1ffd6', '#8fdc5a'], 27, 1900); if (MOUNTS[m.pet].heal) sleep(420).then(() => pop(HOME[0] + 236, HOME[1] - 58, t('이길 때마다 펫들이 나아요'), ['#fff0fb', '#ff9fd0'], 27, 1900)); await sleep(1000); } else { sfx.step(); keep.say(t('여기서 쉬고 있어!'), 1400); await sleep(260); }
    hitch = ''; hopping = false;
  }
  function tether() { const m = steed(); if (!m || keep.ride) return null; return { y: HOME[1], draw() { const n = now(), hot = hover() === 'lb:ride:'; c.save(); c.globalAlpha = .4; c.fillStyle = '#0d1406'; c.beginPath(); c.ellipse(HOME[0] - 4, HOME[1] - 2, 78, 12, 0, 0, TAU); c.fill(); c.restore(); drawMount(c, art, { x: HOME[0], y: HOME[1], k: hot && m.ok ? 1.05 : 1, frame: mountFrame('', n), bare: !m.ok, pet: m.pet }); } }; }
  function rideSpot() { // 누르는 자리와 이름표
    const m = steed(); if (!m || run.phase !== 'party' && !keep.ride && gone || tact) return; const on = !!keep.ride, hot = hover() === 'lb:ride:'; if (hitch || hopping || gone) return; swapSpot();
    if (on) { spots().push({ k: 'lb:ride:', x: keep.x, y: keep.y - 118, w: 84, h: 112 }); if (hot) kit.text(t('말에서 내리기'), keep.x, keep.y + 14, 22, { fill: '#ffe9a0' }); return; }
    spots().push({ k: 'lb:ride:', x: HOME[0], y: HOME[1] - 84, w: 96, h: 92 }); if (m.ok) plank('lb:ride:', HOME[0] - 8, HOME[1] + 24, 92, t('타기'), 36, 22); else kit.text(`${tr(m.name)} ♥ ${m.hearts}/${EXP_HEARTS}`, HOME[0] - 4, HOME[1] + 20, 19, { fill: '#ffd0c8' });
  }
  let strolled = 0, strolling = false;
  function stroll() { // 나무판을 펼치면 농사꾼이 판에 가리지 않게 왼쪽으로 비켜섬
    const n = now(), dt = Math.min(60, n - strolled); strolled = n; if (gone || keep.ox || hopping) return; const up = keep.ride, open = pack || bench || gym || bag, [x, y] = hitch ? [HOME[0] + (hitch === 'on' ? 104 : 0), HOME[1]] : up ? (tact ? [168, 486] : open ? [264, 398] : [536, 408]) : tact ? [148, 482] : pack || bench || gym || bag ? [318, 372] : [552, 404], d = Math.hypot(x - keep.x, y - keep.y); if (d < .5) { if (hitch) { strolling = false; hitched(); return; } if (strolling) { strolling = false; keep.run = 0; keep.face = x < 400 && !(up && tact) ? 1 : -1; } return; }
    strolling = true; keep.run = 1; keep.face = x < keep.x ? -1 : 1; const q = Math.min(1, dt * .5 / d); keep.x += (x - keep.x) * q; keep.y += (y - keep.y) * q;
  }
  function draw() {
    if (bag) spots().push({ k: 'lb:shut:', x: W / 2, y: H / 2, w: W, h: H }); // 맨 밑에 깔린 바깥
    camp(); places(); stroll(); muse(); keep.late = tact; const all = [...units, keep, tether()].filter(Boolean).sort((a, b) => a.y - b.y), one = (u) => (u === keep ? keep.draw() : u.draw ? u.draw() : drawPet(u)); const hand = grip?.on && grip.u; for (const u of all) if (u !== hand && u.y < FIRE[1] + 10) one(u); fire(); for (const u of all) if (u !== hand && u.y >= FIRE[1] + 10) one(u);
    if (Math.random() < .3) part({ low: true, x: FIRE[0] + rnd(-20, 20), y: FIRE[1] - 40, vy: rnd(-150, -60), vx: rnd(-24, 24), size: rnd(5, 11), life: rnd(700, 1500), color: '#ffb04a' }); low(); if (Math.random() < .035) sfx.crackle(); // low: 불티·발밑 먼지는 판보다 먼저 그려 판 밑으로 지나감
    const v = c.createRadialGradient(W / 2, H * .5, 380, W / 2, H * .5, 820); v.addColorStop(0, 'rgba(5,7,16,0)'); v.addColorStop(1, 'rgba(5,7,16,.7)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    for (const uid of crew()) { const u = standing(uid); if (u && u !== grip?.u) { const p = pet(uid); if (p && !u.run) { kit.roleIcon(p.role, u.x - 34, u.y + 6, 11); kit.text(tr(p.name), u.x - 18, u.y + 7, 18, { align: 'left' }); } spots().push({ k: `lb:pet:${uid}`, x: u.x, y: u.y - 60, r: 62 }); } }
    rideSpot(); if (run.phase !== 'party' && view().pieces) { landBoard(c, 142, 146, 200, view().pieces, { t: now() }); kit.text(`${view().pieces}/${EXP_PIECES}`, 142, 222, 24, { fill: '#dff7b4' }); } // 🧩 야영지에 걸어 둔 새 땅의 지도
    if (view().command && !(tact && ui.ask)) plans.easel(668, 368, !(bag || roll || bench || gym || pack || tact)); basketSpot(); banner(); if (tact) plans.sheet(); else sheet(); shelf(); if (tact && !ui.ask) { spots().push({ k: 'lb:hold:', x: 584, y: 300, w: 350, h: 206 }); plans.board(); closer('tact', 936, 104); keep.word2?.(); } benchBoard(); satchel(); gymBoard(); packBoard(); for (const f of fly) if (f.kind === 'skill') { c.fillStyle = '#ffd65a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, f.r * .7, 0, TAU); c.stroke(); c.fill(); } else if (f.kind === 'pill') { const q = (17 - f.r) / 5; kit.pill(f.x, f.y + q * 12, 27 * clamp((1 - q) * 4.5, .02, 1), q * 7, true); } /* 입에 닿으며 쏙 작아짐 */ if (hand) drawPet(hand);
    button('lb:bag:', BAG_X(), 50, t('탐험 가방'), () => { const z = 1 + Math.sin(bulge * Math.PI) * .4; c.scale(z, z); c.fillStyle = '#b9773a'; c.beginPath(); c.roundRect(-15, -8, 30, 23, 6); c.stroke(); c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.beginPath(); c.arc(0, -8, 8, Math.PI, 0); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#e8b873'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 3; c.fillStyle = '#d79550'; c.beginPath(); c.moveTo(-15, -4); c.quadraticCurveTo(0, 12, 15, -4); c.lineTo(15, -8); c.lineTo(-15, -8); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#ffd65a'; c.beginPath(); c.arc(0, 4, 3.4, 0, TAU); c.stroke(); c.fill(); }, 1);
    if (chief() && !(bag || roll || bench || gym || pack || tact)) button('lb:chief:', BAG_X() - 72, 50, t('촌장님께 묻기'), chiefFace, 1);
    if (run.phase === 'party') button('fold', 1008, 50, t('지도 접기'), () => { c.fillStyle = '#f1dfae'; c.beginPath(); c.roundRect(-14, -12, 28, 24, 3); c.stroke(); c.fill(); c.strokeStyle = '#c0532f'; c.lineWidth = 4; c.beginPath(); c.moveTo(-6, -5); c.lineTo(6, 6); c.moveTo(6, -5); c.lineTo(-6, 6); c.stroke(); }, 1);
    button('sfx', 1080, 50, sfx.on ? t('효과음 끄기') : t('효과음 켜기'), null, 1); button('music', 1152, 50, music.on ? t('음악 끄기') : t('음악 켜기'), null, 1); button('home', 1224, 50, t('농장으로'), null, 1);
    if (run.phase !== 'party') { kit.text(noMap(), 1096, 636, fit(noMap(), 21, 340), { fill: '#ffe9bd' }); return; } const ready = crew().length > 0; if (ready) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .4 + Math.sin(now() / 300) * .15; c.drawImage(kit.glow('#ffc13d'), 900, 540, 392, 200); c.restore(); } c.save(); if (!ready) c.globalAlpha = .45; plank('depart', 1096, 636, 262, t('떠나기'), 92, 46); c.restore(); bellSpot(now()); if (!ready) kit.text(t(view().roster.length ? '함께 갈 펫을 골라요' : '하트 5개 펫이 있어야 떠날 수 있어요'), 1096, 702, 21, { fill: '#ffe9bd' });
  }
  const noMap = () => t(owned().some(Boolean) ? '가방에서 보물지도를 펼쳐요' : { away: '심부름꾼이 보물지도를 구하러 갔어요', ask: '심부름센터에 보물지도 소문을 맡겨 봐요', build: '심부름센터가 있으면 보물지도를 구해다 줘요' }[api.rumor()] || '보물지도가 있으면 떠날 수 있어요');
  const chiefFace = () => { const im = art[CHIEF]; if (!im) return; c.save(); c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.clip(); c.fillStyle = '#6f9a4c'; c.fillRect(-24, -24, 48, 48); const k = 62 / im.width; c.drawImage(im, -34, -29, im.width * k, im.height * k); c.restore(); };
  const nobody = () => { sfx.boing(); keep.act('think', 2200); keep.say(t(view().roster.length ? '누구를 데려갈까?' : '하트 5개 펫이 있어야 떠날 수 있어요'), 2200); }; // 아무도 안 고르고 떠나기를 눌렀을 때
  return { draw, note, press, nobody, back() { if (tact) { tact = false; sfx.paper(false); return true; } if (!(bench || bag || gym || pack) || run.phase !== 'party') return false; bench = bag = gym = pack = false; sfx.paper(false); return true; }, get lunch() { return packed().items; }, get bell() { return carry && hasBell(); }, get packing() { return pack; }, get board() { return bench; }, get training() { return gym; }, get canFeed() { const k = recipe(target()); return !!k && view().bag.potion >= k.potion && !!k.ok; }, seat(i) { const p = list().slice(page * PAGE, (page + 1) * PAGE).filter((q) => !q.rest)[i], s = p && seat[String(p.uid)]; return s ? [s[0], s[1] - 34] : null; }, get turns() { return turns(); }, openPack() { openPack(true); }, get planning() { return tact; }, openPlans() { if (!tact) { sfx.paper(true); tact = true; bag = bench = gym = pack = false; } }, openBag() { sfx.paper(true); bag = true; bench = gym = pack = tact = false; }, off(on) { letGo(true); gone = null; if (on) { pick = closeSeats(pick); settle(300); gone = packed(); if (run.star) lastLunch = gone.items; pack = bench = bag = gym = tact = false; if (strolling) { strolling = false; keep.run = 0; } if (hitch) { hitch = ''; keep.ride = riding() || ''; } } }, get picked() { return crew(); }, grab, haul, letGo, get holding() { return !!grip?.on; }, loose: (k) => k.startsWith('lb:pet:') && free() && !!standing(k.slice(7)) && pick.includes(k.slice(7)), get power() { return team().reduce((a, p) => a + p.power, 0); } };
}
