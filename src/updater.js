// 새 버전 확인: npm 에 올라간 ai-farm 의 최신 버전을 30분마다 보고, 지금보다 새것이면 화면에 알림.
// 바뀐 점(업데이트 노트)은 GitHub main 의 CHANGELOG 에서 그 버전까지만 읽음.
// 보내는 것은 파일 요청뿐 (기록·사용량은 보내지 않음). AI_FARM_NO_UPDATE_CHECK=1 이면 끔.
// npx 로 켠 경우엔 화면의 [지금 업데이트] 로 새 버전을 받아 다시 켤 수 있음 (클론한 폴더는 git pull 안내만)
import { execFile, spawn } from 'node:child_process';
import { cmpVersion, parseChangelog } from './changelog.js';

export const UPDATE_BASE = process.env.AI_FARM_UPDATE_BASE || 'https://raw.githubusercontent.com/kyus/ai-farm/main/';
export const REGISTRY = process.env.AI_FARM_REGISTRY || 'https://registry.npmjs.org/';
export const NPM_NAME = 'ai-farm';
export const NPX_SPEC = process.env.AI_FARM_NPX_SPEC || NPM_NAME;

// npx 캐시 폴더(_npx)에서 돌고 있으면 npx 로 켠 것.
// 실행은 npx --package=<spec> ai-farm (npm 이름이든 github: 주소든 시험용 tgz 든 같은 꼴)
export const installVia = (root) => (/[\\/]_npx[\\/]/.test(root) ? 'npx' : 'git');

async function get(url, ms = 10_000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'Cache-Control': 'no-cache' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

// npm 의 최신 버전과 그 사이 바뀐 점 (current 보다 새것이 없으면 null).
// main 에 버전을 올렸어도 npm 에 올리기 전이면 알리지 않음 (알림과 받을 수 있는 코드가 늘 맞게)
export async function fetchLatest(current, base = UPDATE_BASE, registry = REGISTRY) {
  const version = JSON.parse(await get(`${registry}${NPM_NAME}/latest`)).version;
  if (!/^\d+\.\d+\.\d+$/.test(version || '') || cmpVersion(version, current) <= 0) return null;
  const changes = {};
  for (const [lang, file] of [['ko', 'CHANGELOG.md'], ['en', 'CHANGELOG.en.md']]) {
    try {
      changes[lang] = parseChangelog(await get(`${base}${file}`))
        .filter((s) => cmpVersion(s.version, current) > 0 && cmpVersion(s.version, version) <= 0)
        .sort((a, b) => cmpVersion(b.version, a.version));
    } catch { changes[lang] = []; }
  }
  return { version, changes, at: Date.now() };
}

const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

// 받을 코드를 하나로 고정: 미리 받기(prefetch)와 다시 켜기(relaunch)가 같은 코드를 쓰게 (그 사이 새 버전이 또 나와도).
// npm 이름(ai-farm · ai-farm@latest) → ai-farm@<알림에 뜬 버전>. 버전을 모르면 그대로
// github:주인/저장소 → github:주인/저장소#<main 의 커밋 앞 12자리>. 커밋을 못 읽으면(오프라인·API 한도) 그대로
//   (40자리 전체 해시는 npm 10 의 npx 가 'GitFetcher requires an Arborist constructor' 로 못 받음 — 짧은 해시는 됨)
// 이미 버전·#가 붙었거나 tgz 같은 다른 주소도 그대로
export async function pinSpec(spec = NPX_SPEC, { version, api = process.env.AI_FARM_GITHUB_API || 'https://api.github.com/' } = {}) {
  const n = /^([a-z0-9][\w.-]*)(?:@latest)?$/i.exec(spec);
  if (n && !/\.tgz$/i.test(spec)) return /^\d+\.\d+\.\d+$/.test(version || '') ? `${n[1]}@${version}` : spec;
  const m = /^github:([\w.-]+)\/([\w.-]+)$/.exec(spec);
  if (!m) return spec;
  try {
    const r = await fetch(`${api}repos/${m[1]}/${m[2]}/commits/main`, { signal: AbortSignal.timeout(10_000), headers: { Accept: 'application/vnd.github.sha' } });
    const sha = r.ok ? (await r.text()).trim() : '';
    return /^[0-9a-f]{40}$/.test(sha) ? `${spec}#${sha.slice(0, 12)}` : spec;
  } catch { return spec; }
}
// 고정한 주소로 못 받았을 때 차례로 다시 해 볼 주소들 (npm 이나 캐시 쪽 문제를 비켜 가게)
//   ai-farm@<버전> → ai-farm@latest · github:주인/저장소#<커밋> → github:주인/저장소 (main 최신)
// 받은 버전이 지금보다 새것인지는 받은 뒤에 따로 확인함
export function fallbackSpecs(spec) {
  const n = /^([a-z0-9][\w.-]*)@\d+\.\d+\.\d+$/i.exec(spec);
  if (n && !/\.tgz$/i.test(spec)) return [`${n[1]}@latest`];
  const g = /^(github:[\w.-]+\/[\w.-]+)#[0-9a-f]{7,40}$/.exec(spec);
  return g ? [g[1]] : [];
}
// 받은 버전이 지금보다 새것일 때만 다시 켬. 같거나 예전 것(캐시·main 되돌림)으로 다시 켜면
// 저장이 코드보다 새것이라 서버가 뜨지 않을 수 있음
export const isUpgrade = (got, current) => /^\d+\.\d+\.\d+$/.test(got || '') && cmpVersion(got, current) > 0;

// 새 버전을 미리 받아 두고 실제로 실행되는지 확인 (--version 은 저장을 건드리지 않고 버전만 찍고 끝남)
export function prefetch(spec = NPX_SPEC) {
  return new Promise((resolve, reject) => {
    execFile(npxCmd, ['--yes', `--package=${spec}`, 'ai-farm', '--version'], { timeout: 300_000, shell: process.platform === 'win32' }, (err, out, errOut) => {
      const v = /(\d+\.\d+\.\d+)\s*$/.exec(String(out).trim())?.[1];
      if (err || !v) reject(new Error(String(errOut || err?.message || '버전을 읽지 못했어요').trim().split('\n').slice(-3).join(' ')));
      else resolve(v);
    });
  });
}

// 새 버전으로 다시 켜기: 지금 프로세스와 같은 출력(로그 파일)·환경·인자로 띄우고, 지금 프로세스와 떨어뜨려 둠
export function relaunch(args, spec = NPX_SPEC) {
  const child = spawn(npxCmd, ['--yes', `--package=${spec}`, 'ai-farm', ...args], {
    detached: true,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: process.env,
    shell: process.platform === 'win32',
  });
  child.unref();
  return child;
}
