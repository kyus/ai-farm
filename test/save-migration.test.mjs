// 저장 마이그레이션 테스트: `npm test`
// 버전을 올릴 때마다 그 버전의 저장 샘플을 fixtures/ 에 남겨 두면, 예전 저장이 모두 지금 버전까지 올라오는지 확인된다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BACKUP_DAYS, BACKUP_HOURS } from '../src/save-file.js';
import { Game, SAVE_VERSION, SaveTooNewError, LEVELS, levelGift, petHearts } from '../src/game.js';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-test-'));
const quiet = (fn) => {
  const log = console.log;
  console.log = () => {};
  try { return fn(); } finally { console.log = log; }
};

// 샘플 저장을 임시 폴더에 복사해 불러오고, 저장한 결과를 돌려줌
function loadFixture(name) {
  const dir = tmp();
  const file = path.join(dir, 'save.json');
  fs.copyFileSync(path.join(FIX, name), file);
  const game = quiet(() => new Game(file));
  game.save();
  return { dir, file, game, saved: JSON.parse(fs.readFileSync(file, 'utf8')) };
}

for (const name of fs.readdirSync(FIX).filter((f) => f.endsWith('.json'))) {
  test(`${name} → v${SAVE_VERSION} 로 올라오고 게임이 돈다`, () => {
    const { game, saved } = loadFixture(name);
    assert.equal(saved.version, SAVE_VERSION);
    assert.ok(Array.isArray(saved.decor) && Array.isArray(saved.fields) && saved.ground && saved.buildings);
    assert.equal(saved.layoutVer, 2);
    assert.ok(new Set(saved.decor.map((d) => d.uid)).size === saved.decor.length, '장식 uid 가 겹치지 않아야 함');
    assert.ok(game.view(), 'view() 가 깨지지 않아야 함');
    game.tick();
  });
}

test('예전 저장은 원본을 .v1.bak.json 으로 백업한다', () => {
  const { dir } = loadFixture('save-v1.json');
  const bak = path.join(dir, 'save.v1.bak.json');
  assert.ok(fs.existsSync(bak));
  assert.equal(JSON.parse(fs.readFileSync(bak, 'utf8')).version, 1);
});

test('예전 배치(layoutVer 없음)는 허수아비와 이미 산 태양광을 놓아 준다', () => {
  const { saved, game } = loadFixture('save-v1-old-layout.json');
  assert.ok(saved.decor.some((d) => d.id === 'scarecrow'));
  assert.equal(saved.decor.filter((d) => d.id === 'solar').length + (saved.inventory.solar || 0), 2);
  assert.equal(saved.coins, 120 + levelGift(game.level).coins, '자원은 그대로 (놓친 레벨 선물만 한 번)');
});

test('지금 버전 저장은 백업을 만들지 않는다', () => {
  const { dir } = loadFixture('save-v1.json'); // 이제 v2 로 저장됨
  const again = quiet(() => new Game(path.join(dir, 'save.json')));
  assert.equal(again.state.version, SAVE_VERSION);
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.includes('.bak')), ['save.v1.bak.json']);
});

test('더 새 버전 저장은 열지 않고, 파일도 건드리지 않는다', () => {
  const dir = tmp();
  const file = path.join(dir, 'save.json');
  const text = JSON.stringify({ version: SAVE_VERSION + 1, coins: 1 });
  fs.writeFileSync(file, text);
  assert.throws(() => new Game(file), SaveTooNewError);
  assert.equal(fs.readFileSync(file, 'utf8'), text);
});

test('깨진 저장은 옆에 남겨 두고, 백업도 없으면 새 농장으로 시작한다', () => {
  const dir = tmp();
  const file = path.join(dir, 'save.json');
  fs.writeFileSync(file, '{"coins": 12');
  const game = quiet(() => new Game(file));
  assert.equal(game.state.version, SAVE_VERSION);
  const broken = fs.readdirSync(dir).filter((f) => f.startsWith('save.broken-'));
  assert.equal(broken.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, broken[0]), 'utf8'), '{"coins": 12');
});

test('저장이 없으면 새 농장', () => {
  const game = quiet(() => new Game(path.join(tmp(), 'save.json')));
  assert.equal(game.state.version, SAVE_VERSION);
});

test('v8 → v9: 아직 심지 않은 다음 작물 예약은 pin 으로 옮겨지고, 알아서 심기는 꺼진 채', () => {
  const dir = tmp(), file = path.join(dir, 'save.json');
  const raw = JSON.parse(fs.readFileSync(path.join(FIX, 'save-v8.json'), 'utf8'));
  raw.plots[0] = { crop: 'carrot', progress: 0, last: 'tomato' };
  raw.plots[1] = { crop: 'carrot', progress: 0, last: 'carrot' };
  fs.writeFileSync(file, JSON.stringify(raw));
  const g = quiet(() => new Game(file));
  assert.equal(g.state.autoPick, undefined);
  assert.equal(g.state.plots[0].auto, undefined, '처음엔 꺼진 채');
  assert.equal(g.state.plots[0].pin, 'tomato');
  assert.equal(g.state.plots[1].pin, undefined);
});

test('v9 → v10: 농장 전체 알아서 심기를 켜 두었으면 모든 칸이 켜짐', () => {
  const { game } = loadFixture('save-v9.json'); // 샘플은 autoPick: true
  assert.equal(game.state.autoPick, undefined);
  assert.ok(game.state.plots.every((p) => p.auto === true));
});

test('알아서 심기 칸이 있는 저장을 불러오며 밀린 수확·파종을 처리해도 멈추지 않는다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farm-auto-load-'));
  const f = path.join(dir, 'save.json');
  const g = new Game(f);
  g.state.lifetime.coins = LEVELS[10]; // Lv.11: 알아서 심기 열림
  g.state.coins = 1e6;
  g.state.resources = { sun: 1e6, water: 1e6, fert: 0 };
  g.state.upgrades.autoHarvest = 1;
  g.state.upgrades.autoPlant = 1;
  g.state.plots = g.state.plots.map(() => ({ crop: 'carrot', progress: 1e9, last: 'carrot', auto: true }));
  g.save();
  // 꺼져 있던 시간을 만들어 불러오기 때 밀린 수확·파종(알아서 심기)이 돌게
  const saved = JSON.parse(fs.readFileSync(f, 'utf8'));
  saved.lastTick = Date.now() - 3600_000;
  fs.writeFileSync(f, JSON.stringify(saved));
  const again = new Game(f);
  assert.ok(again.state.plots.every((p) => p.auto));
});

test('하루 백업: 그날 처음 저장할 때 직전 저장을 남기고, 최근 7일치만 유지', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-bak-'));
  const file = path.join(dir, 'save.json');
  const g = new Game(file);
  g.save(new Date(2025, 11, 31, 12).getTime()); // 첫 저장: 아직 원본이 없으니 백업 없음
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.includes('.day-')), []);
  for (let d = 1; d <= 10; d++) {
    g.state.coins = d;
    g.save(new Date(2026, 0, d, 12).getTime());
    g.save(new Date(2026, 0, d, 18).getTime()); // 같은 날 다시 저장해도 백업은 그대로
  }
  const baks = fs.readdirSync(dir).filter((f) => f.includes('.day-')).sort();
  assert.equal(baks.length, BACKUP_DAYS);
  assert.equal(baks.at(-1), 'save.day-2026-01-10.json');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'save.day-2026-01-10.json'), 'utf8')).coins, 9, '그날 바꾸기 직전(전날 마지막) 저장');
});

test('v22 → v23: 상점에서 올린 목장·닭장 레벨은 놓인 건물마다 그대로', () => {
  const { saved } = loadFixture('save-v22.json');
  const lv = (id) => saved.decor.filter((d) => d.id === id).map((d) => d.lv);
  assert.ok(lv('chicken-coop').length && lv('chicken-coop').every((n) => n === 2), '닭장 Lv.2');
  assert.equal(saved.upgrades.cowPen, undefined);
  assert.equal(saved.upgrades.coop, undefined);
});

test('v37 → v38: 펫 애정을 새 단위로 옮겨도 모은 하트 수와 다음 하트까지 채운 비율은 그대로', () => {
  const dir = tmp(), file = path.join(dir, 'save.json');
  const s = JSON.parse(fs.readFileSync(path.join(FIX, 'save-v37.json'), 'utf8'));
  s.pets = { 33: { love: 100 }, 34: { love: 50 } }; // 샘플에 있는 두 펫집 (없는 집의 기록은 불러올 때 지워짐)
  fs.writeFileSync(file, JSON.stringify(s));
  const g = quiet(() => new Game(file));
  assert.equal(g.state.pets[33].love, 150); // 하트 5개 → 그대로 5개 (최대)
  assert.equal(g.state.pets[34].love, 60); // 하트 2개 + 반 → 하트 2개 + 반 (45 + 30 × ½)
  assert.deepEqual([33, 34].map((k) => petHearts(g.state.pets[k].love)), [5, 2]);
});

// ---------- 저장 지키기: 갑자기 꺼져 저장이 깨져도 농장이 처음으로 돌아가지 않게 ----------
const HOUR = 3600_000;
// 세 시간 동안 한 시간마다 저장한 농장 (코인 1·2·3 → 마지막 저장은 3, 백업은 1·2)
function keptFarm() {
  const dir = tmp(), file = path.join(dir, 'save.json'), g = quiet(() => new Game(file)), t0 = new Date(2026, 0, 5, 9, 30).getTime();
  for (let n = 1; n <= 3; n++) { g.state.coins = n; g.state.lastTick = t0 + n * HOUR; g.save(t0 + n * HOUR); }
  return { dir, file, t0 };
}
const names = (dir, part) => fs.readdirSync(dir).filter((f) => f.includes(part)).sort();

for (const [name, spoil] of Object.entries({
  '빈 파일': (f) => fs.writeFileSync(f, ''),
  '0으로 채워진 파일': (f) => fs.writeFileSync(f, Buffer.alloc(fs.statSync(f).size)),
  '뒤가 잘린 파일': (f) => fs.truncateSync(f, fs.statSync(f).size >> 1),
  '없어진 파일': (f) => fs.renameSync(f, f + '.gone'),
})) test(`저장이 못 쓰게 되면 가장 최근 백업으로 되살린다: ${name}`, () => {
  const { dir, file, t0 } = keptFarm();
  spoil(file);
  const before = names(dir, '.hour-').map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
  const g = quiet(() => new Game(file));
  assert.equal(g.state.coins, 2);
  assert.equal(g.state.restored.at, t0 + 2 * HOUR);
  assert.equal(names(dir, '.broken-').length, name === '없어진 파일' ? 0 : 1);
  g.save(t0 + 4 * HOUR); // 되살린 뒤 첫 저장: 깨진 파일이 백업으로 남지 않음
  assert.deepEqual(names(dir, '.hour-').map((f) => fs.readFileSync(path.join(dir, f), 'utf8')), before);
  g.save(t0 + 4 * HOUR);
  assert.equal(names(dir, '.hour-').length, before.length + 1, '멀쩡해진 다음 저장부터 다시 남김');
  const again = quiet(() => new Game(file));
  assert.ok(again.view().restored, '알리기 전까지 남아 있음');
  assert.ok(again.act({ type: 'restoredSeen' }).ok);
  assert.equal(again.view().restored, null);
});

test('가장 최근 백업도 깨졌으면 그 앞의 멀쩡한 백업으로 되살린다', () => {
  const { dir, file } = keptFarm();
  fs.writeFileSync(file, '');
  fs.writeFileSync(path.join(dir, names(dir, '.hour-').at(-1)), '');
  assert.equal(quiet(() => new Game(file)).state.coins, 1);
});

test('예전 버전 백업으로 되살려도 지금 버전까지 올리고, 그 백업을 원본으로 남긴다', () => {
  const dir = tmp(), file = path.join(dir, 'save.json'), raw = fs.readFileSync(path.join(FIX, 'save-v22.json'), 'utf8');
  fs.writeFileSync(path.join(dir, 'save.day-2026-01-05.json'), raw);
  fs.writeFileSync(file, '');
  const g = quiet(() => new Game(file));
  assert.equal(g.state.version, SAVE_VERSION);
  assert.equal(fs.readFileSync(path.join(dir, 'save.v22.bak.json'), 'utf8'), raw);
});

test('한 시간 백업은 최근 것만 남기고, 처음 온 농부에겐 되살렸다고 하지 않는다', () => {
  const dir = tmp(), file = path.join(dir, 'save.json'), g = quiet(() => new Game(file)), t0 = new Date(2026, 0, 5, 9, 30).getTime();
  assert.equal(g.view().restored, null);
  for (let n = 0; n < BACKUP_HOURS + 5; n++) g.save(t0 + n * HOUR);
  assert.equal(names(dir, '.hour-').length, BACKUP_HOURS);
  assert.deepEqual(names(dir, '.tmp'), []);
});

test('농장을 처음으로 되돌리는 명령은 없다', () => {
  const g = quiet(() => new Game(path.join(tmp(), 'save.json')));
  g.state.coins = 77;
  assert.equal(g.act({ type: 'reset' }).ok, false);
  assert.equal(g.state.coins, 77);
});

test('같은 저장으로는 농장이 두 개 켜지지 않는다 (포트가 달라도) · 끄면 다시 켜진다', async () => {
  const port = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const home = tmp(), open = async (dir = home) => {
    const p = await port(), child = spawn(process.execPath, ['src/server.js', '--demo'], { cwd: path.join(FIX, '..', '..'), env: { ...process.env, PORT: String(p), AI_FARM_HOME: dir, AI_FARM_NO_UPDATE_CHECK: '1', AI_FARM_VISIT_PORT: String(await port()) } });
    let said = ''; child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
    const gone = new Promise((ok) => child.on('exit', (code) => ok(code)));
    for (let i = 0; i < 150 && child.exitCode === null && !said.includes('🌾'); i++) await new Promise((ok) => setTimeout(ok, 100));
    return { child, gone, p, on: said.includes('🌾'), said: () => said };
  };
  const all = [];
  try {
    const a = await open(); all.push(a); assert.ok(a.on, a.said());
    const b = await open(); all.push(b); assert.equal(await b.gone, 1); assert.match(b.said(), new RegExp(`이미 켜져 있어요 → http://localhost:${a.p}`));
    const c = await open(tmp()); all.push(c); assert.ok(c.on, '저장 폴더가 다르면 따로 켜짐');
    a.child.kill(); await a.gone;
    const d = await open(); all.push(d); assert.ok(d.on, d.said());
  } finally { for (const x of all) x.child.kill(); }
});
