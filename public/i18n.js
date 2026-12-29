// 다국어 (한국어·영어). 원문(한국어)이 곧 키: t('수확 전부') → 영어면 사전(i18n-en.js)의 값, 사전에 없으면 원문 그대로
// 자리표시 {name}. 한국어 조사는 {name|을} 처럼 쓰면 받침에 맞춰 을/를 (은·이·을·과·으로 와 그 짝). 영어에선 조사를 버림
// 값이 문자열이면 사전에서 한 번 더 찾아 번역(작물·장식 이름 등), { k, v } 객체면 그 문장을 번역해서 넣음
// 서버도 이 파일을 불러 한국어 문장(일지 text·오류)을 만든다 → 브라우저 전용 API 는 함수 안에서만 씀
import { EN } from './i18n-en.js';

export const LANGS = ['ko', 'en'];
const STORE = 'ai-farm-lang';
let lang = 'ko';

export const getLang = () => lang;
// 저장해 둔 선택 → 없으면 브라우저 언어 (한국어면 ko, 나머지는 en)
export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem(STORE); } catch {}
  const nav = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || '';
  lang = LANGS.includes(saved) ? saved : /^ko\b/i.test(nav) ? 'ko' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  return lang;
}
export function setLang(l) {
  if (!LANGS.includes(l)) return;
  lang = l;
  try { localStorage.setItem(STORE, l); } catch {}
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

// 받침 있는지: 한글은 글자로, 숫자는 읽는 소리로(0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔), 그 밖(영문·기호)은 없는 것으로
const PAIRS = { 은: ['은', '는'], 는: ['은', '는'], 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 과: ['과', '와'], 와: ['과', '와'], 으로: ['으로', '로'], 로: ['으로', '로'] };
const final = (w) => {
  const ch = String(w).trim().slice(-1), c = ch.charCodeAt(0) - 0xac00;
  if (c >= 0 && c < 11172) return c % 28; // 0 = 받침 없음, 8 = ㄹ
  return '013678'.includes(ch) ? (ch === '1' || ch === '7' || ch === '8' ? 8 : 1) : 0;
};
export function josa(word, p) {
  const P = PAIRS[p];
  if (!P) return word + p;
  const b = final(word);
  if (P[0] === '으로') return word + (b && b !== 8 ? '으로' : '로');
  return word + (b ? P[0] : P[1]);
}

// 번역할 문장 하나: 문자열(원문 키) 또는 { k, v }
// 말할 때의 수: 한국어는 '3개' 대신 '세 개' (열까지, '개·번째' 앞에 붙임), 영어는 숫자 그대로
const SPOKEN = ['', '한 ', '두 ', '세 ', '네 ', '다섯 ', '여섯 ', '일곱 ', '여덟 ', '아홉 ', '열 '];
export const spoken = (n, L = lang) => (L === 'ko' && SPOKEN[n]) || n;
export function tr(x, L = lang) {
  if (x == null) return '';
  if (typeof x === 'object' && typeof x.k === 'string') return t(x.k, x.v, L);
  if (typeof x === 'string') return L === 'ko' ? x : EN[x] ?? x;
  return String(x);
}
export function t(key, vars, L = lang) {
  const tpl = L === 'ko' ? key : EN[key] ?? key;
  if (!vars) return tpl;
  return tpl.replace(/\{(\w+)(?:\|([가-힣]+))?\}/g, (m, name, p) => {
    if (!(name in vars)) return m;
    const v = tr(vars[name], L);
    return p && L === 'ko' ? josa(v, p) : v;
  });
}
// { k, v } 를 만듦 (서버가 보내는 번역할 문장)
export const msg = (k, v) => (v ? { k, v } : { k });
