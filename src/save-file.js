// 💾 저장 파일 지키기: 컴퓨터가 갑자기 꺼져도 깨지지 않게 쓰고, 깨졌거나 없어졌으면 가장 최근의 멀쩡한 백업을 찾는다
import fs from 'node:fs';
import path from 'node:path';
import { localDay } from './records.js';

export const BACKUP_DAYS = 7; // 하루 백업(save.day-날짜.json)을 며칠치 남길지
export const BACKUP_HOURS = 24; // 한 시간 백업(save.hour-날짜-시.json)을 몇 개 남길지
const hourKey = (t) => `${localDay(t)}-${String(new Date(t).getHours()).padStart(2, '0')}`;
const KINDS = [
  { kind: 'day', keep: BACKUP_DAYS, key: localDay, name: /^\d{4}-\d{2}-\d{2}$/ },
  { kind: 'hour', keep: BACKUP_HOURS, key: hourKey, name: /^\d{4}-\d{2}-\d{2}-\d{2}$/ },
];

// 저장 글을 읽어 객체로. 깨졌으면(빈 파일·0으로 채워짐·잘림) null
export function parseSave(text) {
  try {
    const s = JSON.parse(text);
    if (s && typeof s === 'object' && !Array.isArray(s)) return s;
  } catch {}
  return null;
}
// 농장이 제대로 들어 있는 파일이면 { text, state }, 아니면 null
function readFarm(file) {
  try {
    const text = fs.readFileSync(file, 'utf8'), state = parseSave(text);
    return Array.isArray(state?.plots) ? { text, state } : null;
  } catch { return null; }
}

// 옆에 다 쓰고, 디스크에 정말 적힌 것을 확인한 뒤 이름을 바꿔 끼움. 확인 없이 바꾸면 갑자기 꺼졌을 때 이름만 바뀌고 속은 빈 파일이 남을 수 있음
export function writeSafe(file, text) {
  const tmp = file + '.tmp', fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, text);
    try { fs.fsyncSync(fd); } catch {} // 확인을 못 하는 디스크(일부 네트워크 폴더)면 그냥 씀
  } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}

// 하루·한 시간에 한 번, 새로 저장하기 직전의 저장을 남김. 멀쩡한 것만 남겨 깨진 파일이 백업을 차지하지 않게.
// done: { day, hour } 이미 남긴 때 (부르는 쪽이 들고 있음). 남기지 못했으면 다음 저장 때 다시
export function keepBackups(file, done, now = Date.now()) {
  const base = file.replace(/\.json$/, '');
  for (const { kind, keep, key, name } of KINDS) {
    const k = key(now);
    if (done[kind] === k) continue;
    const out = `${base}.${kind}-${k}.json`;
    if (!readFarm(out)) {
      const farm = readFarm(file);
      if (!farm) continue; // 새 농장의 첫 저장이거나 깨진 저장
      writeSafe(out, farm.text);
    }
    done[kind] = k;
    const dir = path.dirname(file), head = `${path.basename(base)}.${kind}-`;
    const old = fs.readdirSync(dir).filter((f) => f.startsWith(head) && f.endsWith('.json') && name.test(f.slice(head.length, -5))).sort().slice(0, -keep);
    for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
  }
}

// 남겨 둔 백업(한 시간·하루·버전 올리기 전) 가운데 가장 늦게까지 이어진 멀쩡한 농장 { file, state }. 없으면 null
export function newestBackup(file) {
  const dir = path.dirname(file), head = path.basename(file, '.json') + '.';
  let names = [], best = null;
  try { names = fs.readdirSync(dir); } catch { return null; }
  for (const f of names) {
    if (!f.startsWith(head) || !/^(day-[\d-]+|hour-[\d-]+|v\d+\.bak)\.json$/.test(f.slice(head.length))) continue;
    const state = readFarm(path.join(dir, f))?.state, at = Number(state?.lastTick) || 0;
    if (state && (!best || at > best.at)) best = { file: path.join(dir, f), state, at };
  }
  return best;
}

// 이 저장으로 이미 켜져 있는 농장의 정보, 없으면 null. 둘이 같은 저장을 번갈아 덮어쓰면 농장이 예전으로 돌아감 (포트가 다르면 둘 다 켜지므로 켤 때 확인).
// 켤 때 남긴 server.json 의 포트 + 켜려는 포트들에 직접 물어봄 (강제로 꺼지면 server.json 만 남으므로 파일만으로 정하지 않음)
export async function farmUsing(file, runFile, ports = []) {
  let run = null;
  try { run = JSON.parse(fs.readFileSync(runFile, 'utf8')); } catch {}
  const alive = () => { try { process.kill(run.pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const asks = [...new Set([run?.port, ...ports].filter(Number.isInteger))].map(async (port) => {
    try {
      const h = await (await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(3000) })).json();
      return h?.app === 'ai-farm' && h.save === file ? h : null;
    } catch (e) {
      // 대답이 늦을 뿐 살아 있는 농장이면 켜져 있는 것으로 봄
      return e.name === 'TimeoutError' && port === run?.port && run.save === file && !run.stoppedAt && Number.isInteger(run.pid) && alive() ? run : null;
    }
  });
  return (await Promise.all(asks)).find(Boolean) || null;
}
