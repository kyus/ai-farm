import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { savePic, listPics, prunePics, picPath, validDay, PIC_MAX_BYTES } from '../src/diary-pics.js';
import { DAYS_KEPT } from '../src/records.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'farm-pics-'));
// WebP 머리(RIFF····WEBP) + 내용
const webp = (n = 64) => Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(n)]);

test('그림일기 그림: WebP 만 저장하고 같은 날은 덮어씀', () => {
  const dir = tmp();
  assert.equal(savePic(dir, '2026-12-06', webp(10)).ok, true);
  assert.equal(savePic(dir, '2026-12-06', webp(20)).ok, true);
  assert.equal(fs.statSync(picPath(dir, '2026-12-06')).size, 12 + 20);
  assert.equal(savePic(dir, '2026-12-06', Buffer.from('<svg></svg>')).ok, false, 'WebP 가 아니면 거절');
  assert.equal(savePic(dir, '2026-12-06', webp(PIC_MAX_BYTES)).ok, false, '너무 크면 거절');
  assert.deepEqual(listPics(dir), ['2026-12-06']);
});

test('그림일기 그림: 날짜가 아닌 이름으로 폴더 밖을 가리킬 수 없음', () => {
  const dir = tmp();
  for (const bad of ['../save', '2026-12-6', '2026-12-06/../../x', '', null]) {
    assert.equal(validDay(bad), false);
    assert.equal(picPath(dir, bad), null);
    assert.equal(savePic(dir, bad, webp()).ok, false);
  }
  assert.deepEqual(listPics(path.join(dir, 'none')), [], '폴더가 없으면 빈 목록');
});

test('그림일기 그림: 하루 기록처럼 오래된 날은 지움', () => {
  const dir = tmp();
  const now = new Date('2026-12-06T12:00:00').getTime();
  const day = (back) => { const d = new Date(now); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  for (const back of [0, 1, DAYS_KEPT, DAYS_KEPT + 1, 90]) savePic(dir, day(back), webp());
  assert.equal(prunePics(dir, now), 2);
  assert.deepEqual(listPics(dir), [day(DAYS_KEPT), day(1), day(0)]);
});
