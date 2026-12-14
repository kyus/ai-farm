import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldCrop } from '../public/scene.js';

// 칸: 자라는 작물(crop) · 앞으로 심을 작물(last: 예약하면 바뀜) · 🤖 알아서(auto)
const grow = (c) => ({ crop: c, last: c });
const fill = (n, p) => Array.from({ length: n }, () => ({ ...p }));

test('구획 팻말: 모든 칸이 앞으로 같은 작물을 키울 때만 (심겼는지와 상관없이 예약·기억 기준)', () => {
  assert.equal(fieldCrop(fill(16, grow('carrot')), 0), 'carrot');
  assert.equal(fieldCrop([...fill(10, grow('carrot')), ...fill(6, { crop: null, last: 'carrot' })], 0), 'carrot', '수확 뒤 빈 칸도 다음에 같은 작물이면 그대로');
  assert.equal(fieldCrop([...fill(15, grow('carrot')), grow('corn')], 0), null, '한 칸이라도 섞이면 없음');
  assert.equal(fieldCrop([...fill(8, grow('carrot')), ...fill(8, { crop: 'carrot', last: 'pumpkin' })], 0), null, '반만 호박으로 예약 = 섞임');
  assert.equal(fieldCrop(fill(16, { crop: 'carrot', last: 'pumpkin' }), 0), 'pumpkin', '전부 호박으로 예약하면 지금 당근이 자라도 호박');
  assert.equal(fieldCrop([...fill(15, grow('carrot')), { crop: null, last: null }], 0), null, '앞으로 심을 게 정해지지 않은 칸이 있으면 없음');
  assert.equal(fieldCrop(fill(16, { crop: null, last: null }), 0), null, '새 밭');
  const auto = (crop, last, pin) => ({ crop, last, auto: true, ...(pin ? { pin } : {}) });
  assert.equal(fieldCrop(fill(16, auto('pumpkin', 'tomato')), 0, true), 'pumpkin', '🤖 알아서 칸은 기억한 작물 말고 지금 자라는 작물');
  assert.equal(fieldCrop([...fill(15, grow('pumpkin')), auto('pumpkin', 'tomato')], 0, true), 'pumpkin', '알아서 칸과 고정 칸이 같은 작물이면 같이 셈');
  assert.equal(fieldCrop([...fill(15, auto('pumpkin')), auto(null, 'tomato')], 0, true, 'pumpkin'), 'pumpkin', '빈 알아서 칸은 지금 고를 작물');
  assert.equal(fieldCrop([...fill(15, auto('pumpkin')), auto(null, 'tomato')], 0, true, 'corn'), null, '지금 고를 작물이 다르면 섞임');
  assert.equal(fieldCrop([...fill(15, auto('pumpkin')), auto('pumpkin', null, 'corn')], 0, true), null, '알아서 칸도 🔖 예약이 있으면 예약 작물');
  assert.equal(fieldCrop([...fill(15, grow('carrot')), { ...grow('carrot'), auto: true }], 0, false), 'carrot', '알아서 심기가 아직 안 열렸으면 기억한 작물대로');
  assert.equal(fieldCrop([...fill(16, grow('corn')), ...fill(16, grow('pumpkin'))], 1), 'pumpkin', '구획마다 따로');
  assert.equal(fieldCrop(fill(6, grow('corn')), 0), 'corn', '아직 칸이 다 안 열린 첫 구획도 그 칸들로');
  assert.equal(fieldCrop(fill(16, grow('corn')), 1), null, '없는 구획');
});

test('구획 팻말 자리: 처음엔 꼭대기 · 세 자리 중에서만 고름 · 손님 화면에도', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { Game } = await import('../src/game.js');
  const { visitView } = await import('../src/village.js');
  const log = console.log; console.log = () => {};
  const g = new Game(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-farm-sign-')), 'save.json'));
  console.log = log;
  assert.equal(g.view().fieldSign, 'top');
  assert.equal(g.act({ type: 'setFieldSign', spot: 'gate' }).ok, true);
  assert.equal(g.view().fieldSign, 'gate');
  assert.equal(g.act({ type: 'setFieldSign', spot: 'roof' }).ok, false);
  assert.equal(g.view().fieldSign, 'gate');
  assert.equal(visitView(g.view(), { name: 'x', id: 'aaaaaaaaaaaa' }).fieldSign, 'gate');
});
