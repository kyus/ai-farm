// 🏘️ 마을 이웃: 농장 열어 두기 · 이웃 농장 구경 · 방명록 · 근처 농장 찾기
//
// - 주인 창구(기본 4317)는 그대로 127.0.0.1 에만 열림. 주인이 '농장 열어 두기'를 켰을 때만 방문용 창구(기본 4327)를
//   같은 네트워크에 연다. 방문용 창구에는 구경용 화면·상태와 방명록만 있고, 농장을 바꾸는 주소는 없다
// - 구경하는 사람에게는 농장 모습만: 코인·자원·일지·일꾼 이름(프로젝트 폴더)·세션은 보내지 않고, 일꾼 자리엔 데모 농부가 일함
// - 설정(share.json)·방명록(guestbook.json)은 게임 저장(save.json)과 따로 둔다
// - 방명록은 자기 농장을 열어 둔 이웃만: 글이 온 주소(실제 연결)의 방문용 창구에 /visit/hello 를 물어 그 농장 이름으로 남김 (이름 사칭 불가)
//   구경은 누구나 (AI Farm 이 없어도 주소만 열면 됨)
// - 근처 농장 찾기: 같은 네트워크에 UDP 멀티캐스트로 "여기 농장 있어요" 를 알리고 모음 (Node 기본 dgram, 의존성 없음)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import dgram from 'node:dgram';
import net from 'node:net';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';

export const FARM_NAME_MAX = 20;
export const DEFAULT_VISIT_PORT = 4327; // 손님 농장의 방문용 창구를 모를 때 물어볼 곳 (기본 PORT+10)
export const GUEST_TEXT_MAX = 100;
export const GUEST_KEEP = 200; // 방명록은 최근 이만큼만
export const GUEST_EVERY_MS = 60_000; // 한 기기(IP)에서 이 간격에 한 번만 쓸 수 있음
export const STAMPS = ['🌻', '🐾', '🍓', '⭐', '🎉'];
export const VISIT_CLIENTS_MAX = 40; // 동시에 구경하는 화면 수
export const NEIGHBOR_TTL_MS = 20_000; // 이 시간 동안 소식이 없으면 목록에서 뺌
export const ANNOUNCE_MS = 5_000;
export const MCAST_GROUP = '239.255.42.99';
export const MCAST_PORT = Number(process.env.AI_FARM_VILLAGE_PORT) || 4328;

// 글자 수는 화면에 보이는 글자(코드 포인트) 기준. 줄바꿈·제어 문자·방향 바꾸는 보이지 않는 문자는 지우고 공백은 하나로
export function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, ' ').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, max).join('').trim();
}

// ---------- 구경용 상태: 그림에 필요한 농장 모습만 골라 담음 (새 필드가 생겨도 저절로 새지 않게 '고른 것만') ----------
const VISIT_KEYS = [
  'level', 'season', 'weather', 'boosted', 'plots', 'fields', 'fieldSign', 'frontierOpen', 'crops', 'decor', 'decorCatalog', 'buildings', 'buildingCatalog',
  'ground', 'groundUnder', 'groundVer', 'fences', 'bridges', 'rails', 'train', 'monorail', 'railTheme', 'cleared', 'snowmen', 'houseTier', 'naruHome', 'tree', 'treePets', 'stream', 'sprinklers',
  'paintCost', 'hiveRange', 'hiveStep', 'hiveMax', 'petSkillRange', 'petHeartsAt', 'autoPickLevel', 'smartPick',
  'stock', 'stockCap', 'orderSlots', 'cowMilk', 'cowStored', 'cowCoins', 'coopEggs', 'petFx', 'fairy', 'decorUp',
];
export const DEMO_FARMERS = ['Bori', 'Dami', 'Toto'];
const JOB_MS = 16_000; // 데모 농부가 한 칸에서 다음 칸으로 옮기는 간격

// 데모 농부의 일: 시간 칸마다 농부별로 밭 하나를 골라 (다 자란 칸은 수확, 아니면 돌보기) 걸어가게 함. 실제로 바뀌는 건 없음
export function demoJobs(plots, crops, now = Date.now()) {
  const n = plots?.length || 0;
  if (!n) return [];
  const grow = Object.fromEntries((crops || []).map((c) => [c.id, c.grow]));
  const used = new Set(), jobs = [];
  DEMO_FARMERS.forEach((_, k) => {
    const slot = Math.floor((now + k * 5_000) / JOB_MS);
    let p = Number((BigInt(slot) * 2654435761n + BigInt(k) * 40503n) % BigInt(n));
    for (let t = 0; t < n && used.has(p); t++) p = (p + 1) % n;
    if (used.has(p)) return;
    used.add(p);
    const c = plots[p];
    jobs.push({ worker: `visit-${k}`, plot: p, kind: c?.crop && c.progress >= (grow[c.crop] ?? Infinity) ? 'harvest' : 'plant' });
  });
  return jobs;
}

export function visitView(v, { name, id, version } = {}, now = Date.now()) {
  const out = Object.fromEntries(VISIT_KEYS.filter((k) => v[k] !== undefined).map((k) => [k, v[k]]));
  // 그림이 읽지만 값은 숨기는 것들: 코인·자원(모자람 표시가 안 뜨게 넉넉히)·주문 내용·공방(멈춤 ⏸ 도 주인만 보는 표시라 빼고 이름만)·밤샘 시간
  out.coins = 0;
  out.res = { sun: 1e12, water: 1e12, fert: 1e12 };
  out.orders = (v.orders || []).map((o) => ({ id: o.id, crop: o.crop, n: o.n, ready: !!o.ready }));
  out.workshops = Object.fromEntries(Object.keys(v.workshops || {}).map((k) => [k, {}]));
  out.upgrades = (v.upgrades || []).map((u) => ({ id: u.id, level: u.level }));
  out.crafted = Object.fromEntries(Object.entries(v.crafted || {}).map(([k, c]) => [k, { made: c?.made || 0 }])); // last(마지막 판매 코인)는 빼고
  out.pets = Object.fromEntries(Object.entries(v.pets || {}).map(([uid, p]) => [uid, { hearts: p.hearts, name: p.name || null, grow: p.grow }]));
  out.prints = Object.fromEntries(Object.entries(v.prints || {}).map(([k, p]) => [k, { cm: p.cm }])); // 🖌️ 걸어 둔 어탁의 길이만 (낚은 날은 빼고)
  out.lateNight = 0;
  out.rainWater = false;
  out.merchant = null;
  out.jobs = demoJobs(v.plots, v.crops, now);
  out.workers = DEMO_FARMERS.map((p, k) => ({ id: `visit-${k}`, project: p, label: '', since: k }));
  out.visit = { name: name || '', id: id || '', version: version || '' };
  return out;
}

// ---------- 설정: 열어 두었는지 · 농장 이름 · 이 농장 id (이웃 목록·다녀온 농장 구분용) ----------
export class ShareConfig {
  constructor(file) {
    this.file = file;
    let s = {};
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
    this.open = !!s.open;
    this.name = cleanText(s.name, FARM_NAME_MAX);
    this.id = /^[a-f0-9]{12}$/.test(s.id || '') ? s.id : crypto.randomBytes(6).toString('hex');
  }
  set(patch) {
    if ('open' in patch) this.open = !!patch.open;
    if ('name' in patch) this.name = cleanText(patch.name, FARM_NAME_MAX);
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ open: this.open, name: this.name, id: this.id }, null, 2));
  }
}

// ---------- 방명록 ----------
export class Guestbook {
  constructor(file) {
    this.file = file;
    let s = {};
    try { s = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
    this.entries = Array.isArray(s.entries) ? s.entries.filter((e) => e && typeof e.id === 'string').slice(0, GUEST_KEEP) : [];
    this.seenAt = Number(s.seenAt) || 0;
    this.lastBy = new Map(); // IP → 마지막으로 쓴 시각 (저장하지 않음 · IP 는 남기지 않음)
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ seenAt: this.seenAt, entries: this.entries }, null, 2));
  }
  // 성공: { ok, entry } · 실패: { ok: false, error, wait? }
  add(body, ip = '', now = Date.now()) {
    const name = cleanText(body?.name, FARM_NAME_MAX), text = cleanText(body?.text, GUEST_TEXT_MAX);
    const stamp = STAMPS.includes(body?.stamp) ? body.stamp : STAMPS[0];
    if (!name) return { ok: false, error: '이름을 적어 주세요' };
    if (!text) return { ok: false, error: '한마디를 적어 주세요' };
    const last = this.lastBy.get(ip);
    if (last != null && now - last < GUEST_EVERY_MS) return { ok: false, error: '조금 뒤에 다시 남겨 주세요', wait: GUEST_EVERY_MS - (now - last) };
    this.lastBy.set(ip, now);
    if (this.lastBy.size > 500) this.lastBy = new Map([...this.lastBy].filter(([, t]) => now - t < GUEST_EVERY_MS));
    const entry = { id: crypto.randomBytes(5).toString('hex'), name, text, stamp, at: now };
    if (/^[a-f0-9]{12}$/.test(body?.farm || '')) entry.farm = body.farm; // 남긴 이웃 농장 id (이름은 바뀔 수 있어서)
    this.entries.unshift(entry);
    this.entries.length = Math.min(this.entries.length, GUEST_KEEP);
    this.save();
    return { ok: true, entry };
  }
  remove(id) {
    const n = this.entries.length;
    this.entries = this.entries.filter((e) => e.id !== id);
    if (this.entries.length !== n) this.save();
    return this.entries.length !== n;
  }
  get unread() { return this.entries.filter((e) => e.at > this.seenAt).length; }
  markSeen(now = Date.now()) { this.seenAt = now; this.save(); }
}

// 이 컴퓨터의 같은 네트워크 주소들 (사설 IPv4)
export function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal || !isPrivateIPv4(a.address)) continue;
      out.push(a.address);
    }
  }
  return out;
}
// 같은 네트워크 주소와 넷마스크 ({ address, netmask }) — 공유기가 와이파이 쪽인지 볼 때
export function lanInterfaces() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal && isPrivateIPv4(a.address)) out.push({ address: a.address, netmask: a.netmask });
  }
  return out;
}
const ipNum = (ip) => ip.split('.').reduce((n, x) => n * 256 + Number(x), 0);
export const sameSubnet = (ip, { address, netmask }) => /^\d+\.\d+\.\d+\.\d+$/.test(netmask || '') && ((ipNum(ip) ^ ipNum(address)) & ipNum(netmask)) >>> 0 === 0 && ip !== address;
export function isPrivateIPv4(ip) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip || '');
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

// ---------- 근처 농장 찾기: 멀티캐스트로 알리고(열어 둔 농장) 듣기(찾는 농장) ----------
// 메시지: { app: 'ai-farm', t: 'here' | 'who', id, name, level, port }. 주소는 메시지가 아니라 실제로 보낸 곳(rinfo)으로
export class Neighbors {
  constructor({ selfId, info }) {
    this.selfId = selfId;
    this.info = info; // () => { open, name, level, port } (알릴 내용)
    this.list = new Map();
    this.sock = null;
    this.wantUntil = 0; // 주인 화면이 이웃 목록을 보는 동안 듣기
  }
  ensure() {
    if (this.sock) return;
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.sock = sock;
    sock.on('error', () => this.stop());
    sock.on('message', (buf, rinfo) => this.onMessage(buf, rinfo));
    sock.bind(MCAST_PORT, () => {
      try { sock.addMembership(MCAST_GROUP); sock.setMulticastLoopback(true); sock.setMulticastTTL(1); } catch { return this.stop(); }
      this.send('who');
      if (this.info().open) this.send('here');
    });
    this.timer = setInterval(() => this.beat(), ANNOUNCE_MS);
  }
  stop() {
    clearInterval(this.timer);
    try { this.sock?.close(); } catch {}
    this.sock = null;
  }
  // 주기: 열어 뒀으면 알리고, 아무도 안 찾고 열지도 않았으면 소켓을 닫음
  beat() {
    const i = this.info();
    if (i.open) this.send('here');
    else if (Date.now() > this.wantUntil) return this.stop();
  }
  send(t) {
    if (!this.sock) return;
    const i = this.info();
    const msg = Buffer.from(JSON.stringify(t === 'here' ? { app: 'ai-farm', t, id: this.selfId, name: i.name, level: i.level, port: i.port } : { app: 'ai-farm', t, id: this.selfId }));
    this.sock.send(msg, MCAST_PORT, MCAST_GROUP, () => {});
  }
  onMessage(buf, rinfo) {
    if (buf.length > 512) return;
    let m;
    try { m = JSON.parse(buf.toString('utf8')); } catch { return; }
    if (m?.app !== 'ai-farm' || typeof m.id !== 'string' || m.id === this.selfId || !/^[a-f0-9]{12}$/.test(m.id)) return;
    // '누구 있어요?' 에는 1초에 한 번만 답함 (누가 마구 물어도 우리가 네트워크에 마구 뿌리지 않게)
    if (m.t === 'who') { if (this.info().open && Date.now() - (this.answeredAt || 0) >= 1000) { this.answeredAt = Date.now(); this.send('here'); } return; }
    if (m.t !== 'here') return;
    const port = Number(m.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535 || !isPrivateIPv4(rinfo.address)) return;
    this.list.set(m.id, { id: m.id, name: cleanText(m.name, FARM_NAME_MAX), level: Math.max(1, Math.min(999, Math.floor(Number(m.level) || 1))), url: `http://${rinfo.address}:${port}/`, seen: Date.now() });
    if (this.list.size > 100) this.list.delete(this.list.keys().next().value);
  }
  // 주인 화면이 이웃 목록을 볼 때: 듣기를 켜 두고(1분) 지금 목록
  look() {
    this.wantUntil = Date.now() + 60_000;
    const fresh = !this.sock;
    this.ensure();
    if (!fresh) this.send('who');
    const now = Date.now();
    for (const [k, v] of this.list) if (now - v.seen > NEIGHBOR_TTL_MS) this.list.delete(k);
    return [...this.list.values()].sort((a, b) => b.level - a.level).map(({ seen, ...n }) => n);
  }
  // 이 주소에서 열어 둔 농장들의 방문용 창구 포트 (방명록 손님 확인용)
  portsFor(ip) {
    return [...this.list.values()].map((n) => new URL(n.url)).filter((u) => u.hostname === ip).map((u) => Number(u.port));
  }
  // 열어 두기를 켜고 끌 때
  refresh() {
    if (this.info().open) { this.ensure(); this.send('here'); }
  }
}

// ---------- 이 컴퓨터에서 같은 네트워크로 나가는 연결이 막혔는지 ----------
// macOS 15+ '로컬 네트워크' 권한이 꺼진 앱(iTerm·VS Code 등)에서 띄운 농장은 들어오는 구경은 받지만,
// 손님 농장에 '누구세요?' 를 되묻는 연결이 바로 EHOSTUNREACH 로 막혀 → 손님이 이름 없는 손님이 되고 방명록을 못 남김.
// 알아채는 곳: (1) 열어 둘 때·주기적으로 공유기(게이트웨이)에 잠깐 연결 (2) 방금 우리에게 들어온 손님에게 되물을 때
// 둘 다 '있는 게 분명한 곳'에 바로(0.5초 안) 막힘 오류가 나는 경우만 막힘으로 봄 (없는 주소·꺼진 포트는 막힘이 아님)
export const LAN_BLOCK_CODES = new Set(['EHOSTUNREACH', 'EPERM', 'EACCES']);
export function tcpTry(ip, port, timeout = 2000) {
  return new Promise((done) => {
    const t0 = Date.now(), s = net.connect({ host: ip, port });
    const end = (code) => { s.destroy(); done({ code, ms: Date.now() - t0 }); };
    s.setTimeout(timeout, () => end('timeout'));
    s.on('connect', () => end('ok'));
    s.on('error', (e) => end(e.code === 'ECONNREFUSED' ? 'refused' : e.code || 'error'));
  });
}
// 기본 게이트웨이 (공유기) 주소: macOS route · Linux /proc/net/route · Windows route print. 못 찾으면 null
export function defaultGateway() {
  return new Promise((done) => {
    const pick = (out, re) => { const m = re.exec(out || ''); done(m && isPrivateIPv4(m[1]) ? m[1] : null); };
    if (process.platform === 'linux') {
      try {
        const row = fs.readFileSync('/proc/net/route', 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((c) => c[1] === '00000000' && c[2] && c[2] !== '00000000').sort((a, b) => Number(a[6]) - Number(b[6]))[0];
        return done(row ? row[2].match(/../g).reverse().map((h) => parseInt(h, 16)).join('.') : null);
      } catch { return done(null); }
    }
    const [cmd, args, re] = process.platform === 'win32'
      ? ['route', ['print', '-4', '0.0.0.0'], /^\s*0\.0\.0\.0\s+0\.0\.0\.0\s+(\d+\.\d+\.\d+\.\d+)/m]
      : ['route', ['-n', 'get', 'default'], /gateway:\s*(\d+\.\d+\.\d+\.\d+)/];
    execFile(cmd, args, { timeout: 3000, windowsHide: true }, (err, out) => (err ? done(null) : pick(out, re)));
  });
}
export const LAN_PROBE_PORTS = [443, 80, 53];
export class LanCheck {
  constructor({ gateway = defaultGateway, tryConnect = tcpTry, lan = lanInterfaces, now = Date.now } = {}) {
    Object.assign(this, { gateway, tryConnect, lan, now });
    this.blocked = null; // { at, code } — 막힘은 공유기 확인(check)으로만 정함
  }
  // 손님에게 되물은 결과. 손님 쪽 방화벽이 거부해도 같은 오류가 나므로 이것만으로 막힘을 정하지 않고,
  // 'suspect' 를 돌려줘서 공유기 확인을 하게 함 · 손님에게 닿았으면(연결·거절) 나갈 수 있는 게 분명하니 풀림
  note(ip, code, ms) {
    if (!isPrivateIPv4(ip)) return null;
    if (LAN_BLOCK_CODES.has(code) && ms < 500) return 'suspect';
    if (code === 'ok' || code === 'ECONNREFUSED') this.blocked = null;
    return null;
  }
  // 와이파이 쪽 공유기에 잠깐 연결해 보기 (포트 여럿 동시에). 답: 'blocked' | 'ok' | 'unknown'
  // 권한·방화벽에 막히면 모든 연결이 바로 막힘 오류로 끝남. 하나라도 연결·거절·시간 초과면 이 컴퓨터는 나갈 수 있는 것
  // (시간 초과 = 공유기가 그 포트를 조용히 버림 — 막힌 소켓은 기다리지 않고 바로 실패함)
  async check() {
    const nets = this.lan();
    const gw = nets.length ? await this.gateway() : null;
    if (!gw || !nets.some((n) => sameSubnet(gw, n))) { this.blocked = null; return 'unknown'; } // VPN 등 와이파이 밖 공유기는 쓰지 않음
    const rs = await Promise.all(LAN_PROBE_PORTS.map((p) => this.tryConnect(gw, p)));
    const hit = rs.every((r) => LAN_BLOCK_CODES.has(r.code) && r.ms < 500);
    this.blocked = hit ? { at: this.now(), code: rs[0].code } : null;
    return hit ? 'blocked' : 'ok';
  }
}

// ---------- 방명록 손님 확인: 글이 온 주소의 방문용 창구에 '누구세요?' ----------
// 손님 농장의 /visit/hello 를 직접 물어봄. 묻는 곳은 요청이 실제로 온 IP 뿐이라 다른 컴퓨터로 새지 않고, 답은 2KB·1.5초까지만
export function fetchHello(ip, port, timeout = 1500, note = null) {
  const t0 = Date.now(), tell = (code) => { try { note?.(code, Date.now() - t0); } catch {} note = null; }; // note: 연결 결과 (막힘 알아채기용)
  return new Promise((resolve) => {
    if (!Number.isInteger(port) || port < 1 || port > 65535) return resolve(null);
    const host = ip.includes(':') ? `[${ip}]` : ip;
    const req = http.get({ host: ip, port, path: '/visit/hello', timeout, headers: { Host: `${host}:${port}` } }, (res) => {
      tell('ok');
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; if (body.length > 2048) req.destroy(); });
      res.on('end', () => { try { resolve(res.statusCode === 200 ? JSON.parse(body) : null); } catch { resolve(null); } });
    });
    // timeout 은 '조용한 시간'이라 조금씩 흘려 보내면 끝나지 않음 → 전체 시간도 끊음
    const kill = setTimeout(() => req.destroy(), timeout);
    req.on('timeout', () => req.destroy());
    req.on('error', (e) => { tell(e.code || 'error'); resolve(null); });
    req.on('close', () => { clearTimeout(kill); resolve(null); });
  });
}
// (ip, 손님 화면이 알려 준 자기 포트) → { id, name } · 내 농장이면 { self: true } · 열어 둔 농장이 없으면 null.
// 같은 손님이 방명록을 열고 쓰는 동안 여러 번 묻지 않게 잠깐 기억 (찾으면 1분, 못 찾으면 3초)
export function guestIdentifier({ selfId, portsFor = () => [], defaultPort = DEFAULT_VISIT_PORT, note = null }) {
  const memo = new Map(), pending = new Map(); // pending: 지금 묻는 중인 IP (한 IP 는 한 번에 하나, 모두 합쳐 16개까지)
  const ask = async (ip, hint) => {
    const h = Number(hint);
    const ports = [...new Set([Number.isInteger(h) ? h : null, defaultPort, ...portsFor(ip)].filter((p) => Number.isInteger(p) && p > 0 && p < 65536))].slice(0, 4);
    const key = `${ip}|${ports.join(',')}`, now = Date.now(), m = memo.get(key);
    if (m && now - m.at < (m.who ? 60_000 : 3_000)) return m.who;
    let who = null;
    for (const port of ports) {
      const r = await fetchHello(ip, port, undefined, note && ((code, ms) => note(ip, code, ms)));
      if (r?.app !== 'ai-farm' || !/^[a-f0-9]{12}$/.test(r.id || '')) continue;
      who = r.id === selfId() ? { self: true } : { id: r.id, name: cleanText(r.name, FARM_NAME_MAX) || 'AI Farm' };
      break;
    }
    if (memo.size > 200) memo.clear();
    memo.set(key, { at: now, who });
    return who;
  };
  return (rawIp, hint) => {
    const ip = String(rawIp || '').replace(/^::ffff:/, '');
    if (pending.has(ip)) return pending.get(ip);
    if (pending.size >= 16) return Promise.resolve(null);
    const p = ask(ip, hint).finally(() => pending.delete(ip));
    pending.set(ip, p);
    return p;
  };
}

// ---------- 방문용 창구: 구경 화면 · 구경용 상태 · 방명록. 농장을 바꾸는 주소는 없음 ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const TEXT = new Set(['.html', '.js', '.css', '.svg', '.json']);
const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };

// 같은 네트워크(사설 IPv4)와 이 컴퓨터에서 온 요청만 받음. 공인 IP 로 바로 연결된 망에서도 밖에서는 못 들어오게
export function isLocalPeer(ip) {
  const a = String(ip || '').replace(/^::ffff:/, '');
  return a === '127.0.0.1' || a === '::1' || isPrivateIPv4(a);
}
// 주소창에 IP·localhost·.local 이름으로 연 것만 (다른 사이트가 DNS 를 바꿔치기해 방문자 브라우저로 들어오는 것 막기)
export function isVisitHost(host) {
  return /^((\d{1,3}\.){3}\d{1,3}|localhost|[a-z0-9-]+\.local)(:\d{1,5})?$/i.test(String(host || ''));
}

export function createVisitServer({ publicDir, getState, hello, guestbook, onGuest, identify = async () => null, allowPeer = isLocalPeer }) {
  const clients = new Set();
  // 🚶 지금 구경 중인 손님: 구경 화면이 붙잡고 있는 실시간 연결(/visit/events)을 주소별로 묶어 셈 (한 사람이 탭을 여럿 열어도 한 명).
  // 주인 화면엔 주소 대신 key(이번 실행에서만 쓰는 소금을 친 해시 앞 8자)·이름(손님도 농장을 열어 뒀으면 그 농장 이름)·들어온 시각만 (guests())
  const guests = new Map(), salt = crypto.randomBytes(8).toString('hex');
  const server = http.createServer((req, res) => {
    // 이 창구는 같은 네트워크에 열려 있으므로, 이상한 요청 하나로 농장 서버 전체가 꺼지지 않게 감쌈
    try { handle(req, res); } catch { if (!res.headersSent) json(res, 400, { error: 'bad request' }); else res.destroy(); }
  });
  const handle = (req, res) => {
    if (!allowPeer(req.socket.remoteAddress) || !isVisitHost(req.headers.host)) return json(res, 403, { error: 'forbidden' });
    const url = new URL(req.url, 'http://visit');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY'); // 다른 사이트가 안 보이게 겹쳐 띄워 누르게 하는 것(클릭재킹) 막기
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    if (url.pathname === '/visit/hello') return json(res, 200, { app: 'ai-farm', ...hello() });
    if (url.pathname === '/visit/state') return json(res, 200, getState());
    if (url.pathname === '/visit/events') {
      if (clients.size >= VISIT_CLIENTS_MAX) return json(res, 503, { error: 'busy' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(`event: state\ndata: ${JSON.stringify(getState())}\n\n`);
      clients.add(res);
      const ip = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
      let g = guests.get(ip);
      if (!g) {
        g = { key: crypto.createHash('sha256').update(salt + ip).digest('hex').slice(0, 8), since: Date.now(), conns: 0, who: undefined };
        guests.set(ip, g);
        Promise.resolve(identify(req.socket.remoteAddress, url.searchParams.get('from'))).then((w) => { g.who = w || null; }, () => { g.who = null; });
      }
      g.conns++;
      req.on('close', () => { clients.delete(res); if (--g.conns <= 0 && guests.get(ip) === g) guests.delete(ip); });
      return;
    }
    // 방명록을 쓸 수 있는지: 손님이 자기 농장을 열어 뒀으면 그 농장 이름 (from: 손님 농장의 방문용 창구 포트, 모르면 기본)
    if (url.pathname === '/visit/me') {
      identify(req.socket.remoteAddress, url.searchParams.get('from')).then(
        (who) => json(res, 200, who?.self ? { ok: false, self: true } : who ? { ok: true, name: who.name } : { ok: false }),
        () => json(res, 200, { ok: false }));
      return;
    }
    if (url.pathname === '/visit/guestbook') {
      if (req.method === 'GET') return json(res, 200, { entries: guestbook.entries.slice(0, 50).map(({ id, name, text, stamp, at }) => ({ id, name, text, stamp, at })), stamps: STAMPS });
      // 다른 사이트가 몰래 쓰지 못하게: JSON 으로만 (다른 출처면 브라우저가 사전 확인에서 막음)
      if (req.method !== 'POST' || !String(req.headers['content-type'] || '').startsWith('application/json')) return json(res, 403, { ok: false, error: 'forbidden' });
      let body = '', size = 0;
      req.on('data', (c) => { size += c.length; if (size <= 2048) body += c; });
      req.on('end', () => {
        if (size > 2048) return json(res, 413, { ok: false, error: 'too big' });
        let b;
        try { b = JSON.parse(body); } catch { return json(res, 400, { ok: false, error: 'bad request' }); }
        if (!b || typeof b !== 'object') return json(res, 400, { ok: false, error: 'bad request' });
        // 이름은 손님이 적는 게 아니라 손님 농장에 물어서: 열어 둔 농장이 없으면 못 씀
        identify(req.socket.remoteAddress, b.from).then((who) => {
          if (who?.self) return json(res, 403, { ok: false, error: '내 농장엔 이웃이 남겨요' });
          if (!who) return json(res, 403, { ok: false, error: '방명록은 내 농장을 열어 둔 이웃만 남길 수 있어요' });
          const r = guestbook.add({ text: b.text, stamp: b.stamp, name: who.name, farm: who.id }, req.socket.remoteAddress || '');
          if (r.ok) onGuest?.(r.entry);
          json(res, r.ok ? 200 : 400, r);
        }, () => json(res, 500, { ok: false, error: '남기지 못했어요' }));
      });
      return;
    }
    if (url.pathname.startsWith('/api/') || url.pathname === '/events') return json(res, 404, { error: 'not found' });
    const file = path.join(publicDir, url.pathname === '/' ? 'visit.html' : url.pathname);
    if (!file.startsWith(publicDir + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end('Not found');
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': (MIME[ext] || 'application/octet-stream') + (TEXT.has(ext) ? '; charset=utf-8' : ''), 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  };
  server.broadcast = () => {
    if (!clients.size) return;
    const msg = `event: state\ndata: ${JSON.stringify(getState())}\n\n`;
    // 받아 가지 않는 화면(읽지 않고 붙잡아 두기만 하는 연결)은 끊음: 안 그러면 보낼 것이 메모리에 끝없이 쌓여 서버가 죽음
    for (const c of clients) {
      if (c.writableLength > 256 * 1024) { c.destroy(); clients.delete(c); continue; }
      c.write(msg);
    }
  };
  server.endClients = () => { for (const c of clients) c.end(); clients.clear(); guests.clear(); };
  // 주인 화면용 손님 목록 (먼저 온 순, 8명까지). 주인이 자기 구경 화면을 연 것(self)은 뺌
  server.guests = () => [...guests.values()].filter((g) => !g.who?.self).sort((a, b) => a.since - b.since).slice(0, 8)
    .map((g) => ({ key: g.key, name: g.who?.name || '', since: g.since }));
  return server;
}
