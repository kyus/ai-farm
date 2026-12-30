// 👴 촌장 할아버지의 원정 길잡이 (촌장의 낡은 지도 = 별 0 에서만): 길목마다 나와 한마디씩 일러 주고(say), 해 볼 차례가 되면 작은 쪽지와 화살표로 짚어 줌(hint).
// 대사는 여기 모아 둠. 화면·시간은 adventure.js 것을 빌려 씀
import { t } from './i18n.js';
import { ROLES } from './expedition.js';
import { W, H, TAU, INK, E, clamp } from './stage-kit.js';

const FACE = '/assets/portraits/chief.webp';
export const GUIDE_ART = [FACE];
const roles = { roles: true }; // 말풍선 아래에 역할 문양과 이름·하는 일을 함께 보임
const JOB = { guard: '앞에서 막기', striker: '세게 때리기', nimble: '덫 풀기', scout: '앞길 살피기', healer: '치료하기' };
const SAY = {
  camp: ['잘 왔네! 여기가 원정대 야영지일세.', '이 지도는 아주 얕은 굴이라네. 내가 곁에서 일러 줄 테니 마음 편히 가 보세.', ['펫마다 맡은 일이 다르다네. 얼굴 옆 문양을 보면 알 수 있지.', roles], '앞줄에 선 둘이 대신 맞아 준다네. 튼튼한 수호 펫을 앞줄로 끌어다 세우면 든든하지.', '치료하는 펫을 꼭 하나 데려가게. 치료 없이는 보스까지 버티기 어렵다네.'],
  lent: ['하트 다섯 개가 찬 펫만 원정에 나선다네. 오늘은 우리 집 아이들을 빌려주지!'],
  door: ['표지판이 보이지? 표지판을 누르면 그 방으로 간다네.', '첫 방엔 슬라임이 사는구먼. 어디 한번 만나 보세!'],
  fight: ['싸움은 펫들이 알아서 한다네. 자네는 뒤에서 힘껏 응원해 주게!'],
  lunch: ['도시락은 특등급 작물로 싼다네. 펫들이 싸울 때마다 먹으면서 힘을 내지.', '다 떨어지면 배고파서 못 싸우니 넉넉히 담게. 오늘은 내 당근을 쓰게나!'],
  fork1: ['잘했네! 방금 얻은 보랏빛 돌이 원석일세. 모으면 펫을 더 세게 키울 수 있지.', '싸우는 동안 도시락을 먹어서 식량이 줄었구먼. 남은 식량은 오른쪽 위에 보인다네.', '이번엔 길이 둘일세. 샘물은 다친 펫을 낫게 하고, 보물 상자엔 원석과 코인이 들었다네.'],
  fork2: ['덫은 밟으면 다친다네. 날쌘 펫이 함께라면 풀고 지나가지.', '수상한 상자는 열어 봐야 안다네. 보물일 수도, 가시 덫일 수도 있지!'],
  fork3: ['잘 가고 있구먼. 앞길이 궁금하면 아래쪽 지도를 펼쳐 보게.', '한 번만 더 이기면 이 굴의 주인이 나온다네.'],
  fork4: ['이 앞이 굴의 주인, 보스가 있는 방일세.', '쓰러지면 챙긴 보물을 셋 중 둘이나 잃고 도시락도 두고 온다네. 힘들다 싶으면 깃발을 눌러 물러나게. 그러면 다 들고 갈 수 있지.', '오늘은 걱정 말고 가 보세!'],
  clear: ['장하구먼! 이제 자네도 어엿한 원정대장일세.', '남은 도시락은 이렇게 잔치로 다 먹는다네. 경험치를 더 얻지만, 너무 많이 싸면 아깝겠지?', '돌아서면 이끼가 길을 덮어 버린다네. 그래서 지도 한 장으로는 한 번만 다녀올 수 있지.', '진짜 보물지도도 한 장 나왔구먼! 별이 많을수록 험하니 단단히 채비하고 떠나게.'],
  piece: ['오오, 이건 아무도 모르는 땅의 지도 조각일세!', '열여섯 조각을 다 맞추면 어디인지 알 수 있을 걸세. 길은 내가 닦고 있다네.', '별이 둘 이상인 지도의 보스가 가끔 품고 있지. 펫들을 키워서 하나씩 모아 보게!'],
  again: ['괜찮네, 처음엔 다 그런 게지. 이 지도는 그대로 있으니 언제든 다시 가 보게.'],
  potion: ['원석 다섯 개면 강화제 하나를 만든다네. 펫을 더 세게 키우는 약이지.'],
  strong: ['보게, 펫이 더 세졌구먼!', '펫을 키우는 길이 하나 더 있다네. 이번엔 훈련하기를 눌러 보게.'],
  gym: ['여기가 훈련 자리일세. 아래에서 키울 펫을 누르면 이 자리에 선다네. 넷까지 세울 수 있지.', '세워 두기만 하면 Claude 가 일하는 동안 저절로 큰다네. 자네는 하던 일을 하면 돼!', '그냥 노는 펫보다 세 배나 빨리 크지. 다음 레벨까지 남은 시간은 얼굴 아래에 보인다네.', '좋아하는 먹이를 주면 그 자리에서 쑥 큰다네. 하루 세 끼까지 먹일 수 있지.'],
  bench: ['원석 다섯 개로 강화제를 하나 만든다네. 원석은 보물지도 원정에서 얻지.', '강화제와 특등급 작물을 함께 먹이면 펫이 한 단계 세진다네. 단계마다 들어가는 작물이 다르지.', '한 단계에 모든 능력이 4%씩 오른다네. 그러니 레벨이 높은 펫일수록 더 많이 세지지!', '높이 오를수록 실패할 때도 있다네. 열 단계를 넘으면 한 단계 내려갈 수도 있으니 조심하게!', '그럴 땐 네잎클로버와 이끼 부적이 힘이 된다네. 보스가 지키던 상자에서 가끔 나오지.'],
  lead: ['허허, 싸움을 보는 눈이 제법 트였구먼! 자네 지휘 레벨이 올랐다네.', '이제 자네가 직접 싸움을 지휘할 수 있다네. 이 작전판에서 첫 스킬을 골라 보게!', '아니다 싶으면 언제든 다시 찍게나. 늙은이는 물러 달라는 말에 약하다네!'],
  full: ['허허, 최대 레벨에 도달한 아이가 있구먼! 거기가 제힘으로 클 수 있는 한계라네.', '영단을 먹이면 그 한계가 풀린다네. 한 알에 다섯 레벨씩, 몇 번이고 넘을 수 있지!', '별이 둘 이상인 지도의 보스가 꼭꼭 숨겨 두고 있다네. 어쩐지 유난히 세더라니!'],
  pill: ['오오, 그건 영단이 아닌가! 보스가 혼자 먹으려고 아껴 둔 걸 용케 가져왔구먼.', '최대 레벨에 도달한 펫에게 먹이면 한계가 풀려 다섯 레벨을 더 클 수 있다네. 거기서 또 막히면 한 알 더 먹이게!', '아직 먹일 아이가 없거든 잘 넣어 두게. 상하는 물건은 아니니!'],
  bye: ['잘했네! 일하다가 돌아와 보면 훌쩍 커 있을 걸세.', '보물지도는 유물을 캐다 나오고, 떠돌이 상인이나 세계수가 내주기도 한다네. 유물 도감에서 펼치면 되지.', '급하면 심부름센터에 소문을 맡기게. 하루에 한 장은 꼭 구해 온다네!', '나머지 지도 조각도 하나씩 모아 보게. 열여섯 개를 다 맞추면 아무도 모르는 땅으로 가는 길이 열릴 걸세!'],
  alone: ['강화제는 잘 넣어 두게. 펫과 정이 들어 하트 다섯 개가 차면 먹일 수 있다네.', '보물지도는 유물을 캐다 나오고, 떠돌이 상인이나 세계수가 내주기도 한다네. 유물 도감에서 펼치면 되지.', '급하면 심부름센터에 소문을 맡기게. 하루에 한 장은 꼭 구해 온다네!'],
  ask: [['펫마다 맡은 일이 다르다네. 얼굴 옆 문양을 보면 알 수 있지.', roles], '치료하는 펫을 꼭 하나 데려가게. 치료 없이는 보스까지 버티기 어렵다네.', '앞줄에 선 둘이 대신 맞아 준다네. 튼튼한 수호 펫을 앞줄로 끌어다 세우면 든든하지.', '도시락은 특등급 작물로 싼다네. 펫들이 싸울 때마다 먹으면서 힘을 내지.', '쓰러지면 챙긴 보물을 셋 중 둘이나 잃고 도시락도 두고 온다네. 힘들다 싶으면 깃발을 눌러 물러나게. 그러면 다 들고 갈 수 있지.', '보물지도는 유물을 캐다 나오고, 떠돌이 상인이나 세계수가 내주기도 한다네. 유물 도감에서 펼치면 되지.', '급하면 심부름센터에 소문을 맡기게. 하루에 한 장은 꼭 구해 온다네!', '최대 레벨에 도달한 펫은 영단을 먹여야 한계가 풀린다네. 별이 둘 이상인 지도의 보스가 가끔 내놓지.'], // 야영지의 촌장 단추: 낡은 지도를 다녀온 뒤에도 다시 물어볼 수 있게
  later: ['강화제는 잘 넣어 두게. 특등급 작물이 모이면 여기서 펫을 더 세게 키울 수 있다네.', '펫을 키우는 길이 하나 더 있다네. 이번엔 훈련하기를 눌러 보게.'],
};

// 여러 줄을 한 글자씩: 앞줄을 다 써야 다음 줄을 시작 (남은 글자 수가 음수면 slice 가 끝에서부터 잘라, 아랫줄이 같이 나왔다 사라졌다 다시 써짐)
export const typeLines = (lines, n) => lines.map((s) => { const cut = s.slice(0, Math.max(0, n)); n -= s.length; return cut; });

export function createGuide({ c, kit, art, tween, sfx, now, calm }) {
  let list = [], at = 0, done = null, p = 0, t0 = 0, closed = -1e9, note = '', noteP = 0;
  const words = () => t([list[at] || ''].flat()[0]), extra = () => [list[at] || ''].flat()[1], shown = () => Math.floor((now() - t0) / 24), typed = () => shown() >= words().length;
  const g = {
    get busy() { return !!done || now() - closed < 340; }, // 닫힌 직후 잠깐은 눌러도 뒤쪽이 눌리지 않게
    say(...keys) { // 다 듣고 나면 끝나는 약속
      list = keys.flatMap((k) => SAY[k] || []); if (!list.length) return Promise.resolve(); at = 0; t0 = now() + 220; note = ''; sfx.paper(true); tween(calm ? 1 : 300, (q) => { p = q; }, E.back); return new Promise((ok) => { done = ok; });
    },
    next() { // 누르면: 쓰는 중이면 마저 보이고, 다 썼으면 다음 말
      if (!done) return; if (now() < t0) return; if (!typed()) { t0 = -1e9; return; } if (at + 1 < list.length) { at++; t0 = now(); sfx.tap(); return; } g.skip();
    },
    skip() { if (!done) return; const ok = done; done = null; closed = now(); sfx.paper(false); tween(calm ? 1 : 180, (q) => { p = 1 - q; }).then(ok); },
    stop() { done = null; p = 0; closed = -1e9; },
    draw(hot) { // 돌려주는 값: 누를 자리들
      if (p <= 0) return []; const a = clamp(p, 0, 1), img = art[FACE], h = 372, w = img ? (img.width / img.height) * h : 0, x0 = 318, y0 = 516, bw = 884, bh = 158; c.save(); c.fillStyle = `rgba(8,9,6,${.46 * a})`; c.fillRect(0, 0, W, H);
      const talk = done && !typed(); if (img) { c.save(); c.translate(176 - (1 - p) * 260, H + 14 + (talk ? Math.abs(Math.sin(now() / 95)) * -5 : Math.sin(now() / 700) * 2)); c.rotate(talk ? Math.sin(now() / 190) * .012 : 0); c.drawImage(img, -w / 2, -h, w, h); c.restore(); }
      c.translate(0, (1 - p) * 90); c.globalAlpha = a; c.lineJoin = 'round'; const path = (d) => { c.beginPath(); for (let i = 0; i <= bw; i += 17) c.lineTo(x0 + i, y0 + d + Math.sin(i / 19) * 2.6); for (let i = 0; i <= bh; i += 13) c.lineTo(x0 + bw + Math.sin(i / 15) * 2.6, y0 + d + i); for (let i = bw; i >= 0; i -= 17) c.lineTo(x0 + i, y0 + d + bh + Math.sin(i / 16) * 3); for (let i = bh; i >= 0; i -= 13) { const y = y0 + d + i; if (Math.abs(i - 78) < 13) { c.lineTo(x0, y0 + d + 92); c.lineTo(x0 - 27, y0 + d + 80); c.lineTo(x0, y0 + d + 64); i = 58; continue; } c.lineTo(x0 + Math.sin(i / 14) * 2.6, y); } c.closePath(); };
      c.fillStyle = 'rgba(8,6,2,.5)'; path(9); c.fill(); const gr = c.createRadialGradient(x0 + bw / 2, y0 + bh / 2, 40, x0 + bw / 2, y0 + bh / 2, 560); gr.addColorStop(0, '#fbeec9'); gr.addColorStop(1, '#dcbb80'); c.fillStyle = gr; c.strokeStyle = INK; c.lineWidth = 8; path(0); c.stroke(); c.fill();
      c.fillStyle = '#8a5829'; c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.roundRect(x0 + 22, y0 - 25, 172, 42, 11); c.stroke(); c.fill(); kit.text(t('촌장 할아버지'), x0 + 108, y0 - 3, 23, { fill: '#fff1c9' });
      const all = words(), size = 29, lines = wrap(all, size, bw - 84); const cuts = typeLines(lines, shown()); lines.forEach((s, i) => { const cut = cuts[i]; if (cut) kit.text(cut, x0 + 40, y0 + bh / 2 + (extra() ? -22 : 4) + (i - (lines.length - 1) / 2) * 39, size, { align: 'left', fill: '#4a2b12', stroke: 'rgba(255,246,218,.9)', lw: 4 }); });
      if (extra()?.roles) { const q = clamp((shown() - all.length + 14) / 14, 0, 1); Object.entries(ROLES).forEach(([k, r], i) => { const x = x0 + 62 + i * 158, y = y0 + 116; c.save(); c.globalAlpha = a * clamp(q * 5 - i, 0, 1); kit.roleIcon(k, x, y, 17); kit.text(t(r.name), x + 26, y - 8, 24, { align: 'left', fill: '#4a2b12', stroke: 'rgba(255,246,218,.9)', lw: 4 }); kit.text(t(JOB[k]), x + 26, y + 16, 18, { align: 'left', fill: '#80552a', stroke: 'rgba(255,246,218,.9)', lw: 3 }); c.restore(); }); }
      const spots = [{ k: 'chief', x: W / 2, y: H / 2, w: W, h: H }]; if (done && typed()) { const y = y0 + bh - 25 + Math.abs(Math.sin(now() / 260)) * 6; c.fillStyle = '#d8622c'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(x0 + bw - 46, y - 9); c.lineTo(x0 + bw - 22, y - 9); c.lineTo(x0 + bw - 34, y + 8); c.closePath(); c.stroke(); c.fill(); }
      if (done && list.length > 1) { const x = x0 + bw - 82, y = y0 - 4, on = hot === 'chief:skip'; c.fillStyle = on ? '#b9773a' : '#6a4120'; c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.roundRect(x - 60, y - 19, 120, 38, 11); c.stroke(); c.fill(); kit.text(t('건너뛰기'), x, y + 1, 20, { fill: on ? '#ffe08a' : '#ecd9ae' }); spots.push({ k: 'chief:skip', x, y, w: 62, h: 22 }); }
      c.restore(); return g.busy ? spots : [];
    },
    // 해 볼 차례 (line: 말 또는 [말, 넣을 값]): 위에 작은 쪽지, 짚을 곳에 통통 튀는 화살표. to: [x, y, 아래에서 위로?] 화살표 끝 (없으면 쪽지만)
    hint(line, to, x = 648, y = 40, max = 500) {
      if (!line || p > 0) return; const s = t(...[line].flat()); if (s !== note) { note = s; noteP = 0; } noteP = Math.min(1, noteP + .07); const z = E.back(noteP), img = art[FACE]; let fs = 24; c.font = `${fs}px 'Jua'`; const room = max - 88; fs = Math.min(fs, fs * room / c.measureText(s).width); c.font = `${fs}px 'Jua'`; const tw = c.measureText(s).width, w = tw + 78;
      c.save(); c.translate(x, y); c.scale(z, z); c.lineJoin = 'round'; c.fillStyle = 'rgba(8,6,2,.45)'; c.beginPath(); c.roundRect(-w / 2 + 2, -16, w, 44, 20); c.fill(); c.fillStyle = '#f8e9c0'; c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.roundRect(-w / 2, -23, w, 46, 21); c.stroke(); c.fill(); kit.text(s, 24, 1, fs, { fill: '#4a2b12', stroke: 'rgba(255,246,218,.9)', lw: 4 });
      kit.wood(-w / 2 + 14, 0, 31, '#ffe08a'); c.fillStyle = '#6f9a4c'; c.beginPath(); c.arc(-w / 2 + 14, 0, 28, 0, TAU); c.fill(); if (img) { c.save(); c.beginPath(); c.arc(-w / 2 + 14, 0, 28, 0, TAU); c.clip(); const k = 62 / img.width; c.drawImage(img, -w / 2 + 14 - 31 - 6, -33, img.width * k * 1.2, img.height * k * 1.2); c.restore(); } c.restore();
      if (to) { const [X, Y, up] = to, b = Math.abs(Math.sin(now() / 240)) * 13; c.save(); c.translate(X, Y + (up ? 1 : -1) * (8 + b)); c.scale(z, up ? -z : z); c.lineJoin = 'round'; c.fillStyle = '#ffcf3f'; c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 0); c.lineTo(-25, -27); c.lineTo(-11, -27); c.lineTo(-11, -56); c.lineTo(11, -56); c.lineTo(11, -27); c.lineTo(25, -27); c.closePath(); c.stroke(); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-6, -52, 5, 24); c.restore(); }
    },
  };
  function wrap(s, size, w) { // 낱말째 줄바꿈
    c.font = `${size}px 'Jua', 'Apple SD Gothic Neo', sans-serif`; const out = []; let line = ''; for (const word of s.split(/(?<= )/)) { if (line && c.measureText(line + word.trimEnd()).width > w) { out.push(line); line = word; } else line += word; } if (line) out.push(line); return out;
  }
  return g;
}
