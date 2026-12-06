// 그림일기 그림: 하루에 한 장, 그날 농장 화면을 크레파스 느낌으로 옮긴 WebP (화면이 만들어 보냄)
// <저장 폴더>/diary/YYYY-MM-DD.webp 로 두고, 하루 기록(days)과 같이 DAYS_KEPT 일이 지나면 지움.
// save.json 에는 넣지 않음 (그림은 크고, 저장 구조를 바꾸지 않으려고)
import fs from 'node:fs';
import path from 'node:path';
import { DAYS_KEPT, localDay } from './records.js';

export const PIC_MAX_BYTES = 400 * 1024; // 560×300 WebP 는 보통 30~60KB
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const validDay = (day) => typeof day === 'string' && DAY_RE.test(day);
// WebP 파일인지: 'RIFF' ···· 'WEBP'
const isWebp = (buf) => buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';

export function picPath(dir, day) {
  if (!validDay(day)) return null;
  return path.join(dir, `${day}.webp`);
}

// 그림 저장 (같은 날이면 덮어씀 → 그날의 마지막 모습). 반쯤 쓰인 파일이 남지 않게 임시 파일 → 이름 바꾸기
export function savePic(dir, day, buf) {
  if (!validDay(day)) return { ok: false, error: 'bad day' };
  if (!Buffer.isBuffer(buf) || buf.length > PIC_MAX_BYTES || !isWebp(buf)) return { ok: false, error: 'bad image' };
  fs.mkdirSync(dir, { recursive: true });
  const file = picPath(dir, day), tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file);
  return { ok: true, day };
}

// 그림이 있는 날들
export function listPics(dir) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names.filter((n) => n.endsWith('.webp') && validDay(n.slice(0, -5))).map((n) => n.slice(0, -5)).sort();
}

// 오늘 포함 keep 일보다 오래된 그림 지우기
export function prunePics(dir, now = Date.now(), keep = DAYS_KEPT + 1) {
  const cut = new Date(now);
  cut.setDate(cut.getDate() - (keep - 1));
  const oldest = localDay(cut.getTime());
  let removed = 0;
  for (const day of listPics(dir)) {
    if (day < oldest) { fs.rmSync(picPath(dir, day), { force: true }); removed++; }
  }
  return removed;
}
