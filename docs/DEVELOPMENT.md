# 🛠️ AI Farm 개발 문서

[README](../README.md) · [게임 상세](GAME.md)

코드를 고치거나 그림을 바꿀 때 보는 문서예요. 작업할 때 지킬 규칙은 [CLAUDE.md](../CLAUDE.md), 게임 규칙은 [게임 상세](GAME.md)에 있어요.

## 구조

### 데이터 흐름

```
~/.claude/projects/**/*.jsonl   Claude Code 대화 기록 (읽기만 함)
~/.codex/sessions/**/*.jsonl    OpenAI Codex 기록 (있으면, 읽기만 함 — src/codex.js)
        │  2초마다 새로 붙은 줄만 읽음
        ▼
src/collector.js   토큰 사용량 → usage 이벤트, 커밋·푸시·테스트 → work 이벤트, 일하는 세션 목록(일꾼 수)
src/session.js     일꾼을 클릭했을 때: 세션 기록 끝부분 → 제목·요청·한 일 요약 (/api/session)
src/village.js     🏘️ 마을 이웃: 농장 열어 두기(방문용 창구 :4327)·구경용 상태·방명록·근처 농장 찾기 (/api/village)
src/records.js     그림일기 하루 기록(아침 누적 → 오늘 = 지금 − 아침)·업적 목록 (/api/diary, 'achievement' 이벤트)
src/diary-pics.js  그림일기 그림 저장·목록·정리 (~/.ai-farm/diary/날짜.webp, /api/diary/pic)
        │
        ▼
src/game.js        usage → 자원 환산, 작물 성장, 모든 게임 규칙 (상태의 주인)
        │  10초마다 / 종료 시 저장 → ~/.ai-farm/save.json
        ▼
src/server.js      127.0.0.1:4317
        │  GET /events (SSE, 1초마다 상태 전송)      POST /api/action (플레이어 행동)
        ▼                                                ▲
public/app.js  ───── HUD·상점·핫바·꾸미기 모드 ─────────────┘
public/scene.js      캔버스 렌더링 (맵·건물·일꾼·날씨) — 상태를 받아 그리기만 함
public/season.js     계절 (날짜 → 계절, 단풍 색조, 겨울 눈 그림·눈 지붕·눈 바닥, 눈송이·낙엽·꽃잎)
```

**서버가 상태의 주인**이고 화면은 받아서 그리기만 합니다. 브라우저에서 하는 모든 행동(심기·수확·건물 이동·장식 배치…)은
`POST /api/action` 으로 서버에 보내고, 서버가 규칙을 검사해 통과하면 상태를 바꿔 다시 보냅니다.
그래서 탭을 여러 개 열어도, 새로고침해도 같은 농장이 보입니다.

### 파일

| 파일 | 하는 일 | 무언가를 바꾸고 싶을 때 |
|---|---|---|
| `src/records.js` | 하루 기록 키 `DAY_KEYS`, 연속 출근 `streak`, 업적 `ACHIEVEMENTS`(진행도 함수·목표·보상). 해금·하루 넘기기는 `game.js` 의 `checkAchievements`·`day` | 업적 추가·보상, 일기에 세는 항목 |
| `public/diary.js` | 📔 그림일기·🏆 업적 창: 하루 기록 → 일기 제목·문장(`write`), 오늘 농장 그림, 업적 카드 | 일기 문장·도장 조건, 창 모양 |
| `src/session.js` | 세션 기록 끝부분을 읽어 제목·받은 요청·한 일(`toolLine` 으로 도구 한 줄 요약)로 요약. `/api/session?id=` 가 씀 (Host 가 localhost 일 때만) | 서랍에 보이는 내용, 도구 설명 문구 |
| `src/codex.js` | Codex 기록 줄 해석: 세션 id·프로젝트(`codexMeta`), 셸 명령(`codexCommand`), 도구 결과(`codexResult`), 일꾼 카드 한 줄(`codexToolLine`) | Codex 기록 형식이 바뀌었을 때 |
| `src/collector.js` | 기록 파일 tail(Claude·Codex — `readCodex`), 토큰 → usage 이벤트, 커밋·푸시·테스트 감지(`WORK_CMDS`·`workOutcome`)·브라우저 확인(`isBrowserTool`) → work 이벤트, 세션 감지(`activeSessions`), 데모용 가짜 사용량 | 사용량 인식 방식, 작업 감지 명령, 일꾼이 나오고 들어가는 조건 |
| `src/game.js` | 작물 `CROPS`, 업그레이드 `UPGRADES`, 장식 상점 `DECOR`, 반려동물 애정·선물 `PET_*`, 창고 재고·주문 `STOCK_PER_LV`·`ORDER_*`·`makeOrder`, 작업 보상 `WORK_REWARD`, 환산 `usageToResources`, 행동 처리(`act`), 저장/로드 | 밸런스·가격·새 작물·새 행동 |
| `src/server.js` | HTTP 정적 파일, SSE, 행동 API, 저장 위치, `--open`·`--demo` 옵션 | 포트·실행 옵션 |
| `public/index.html` | 화면 뼈대 (HUD, 오른쪽 패널, 꾸미기 바, 도움말 배너) | 화면 요소 추가 |
| `public/style.css` | 모든 UI 스타일 | 색·크기·배치 |
| `public/app.js` | 서버 연결, HUD·상점·피드, 꾸미기 모드(드래그·단축키 R/S/Esc), 도움말 배너 | 버튼·단축키·UI 동작 |
| `public/scene.js` | 아이소메트릭 맵, 에셋 로딩, 깊이 정렬, 일꾼 AI·길찾기, 말풍선 `SAYINGS`, 모자 색 `HATS`, 장식 그림 `DECOR_ART`, 낮/밤·비 | 그림·애니메이션·일꾼 행동 |
| `public/frontier.js` | 🗺️ 개척지 구역 `FRONTIER`(값·레벨·공사 시간·팻말 자리·혜택 문구), 들판 `MEADOW`, 호숫가 바위 능선 `CLIFF`·능선 위 물길 | 구역 추가·값·혜택 |
| `public/pens.js` | 🐄🐔 목장·닭장 자리 판정 `penMoods`(😣 답답·🌿 넉넉), 🪄 한 번에 풀기(간격 띄우기) 계획 `penSpreadPlan` | 답답·넉넉 규칙·배율 |
| `src/star-sky.js`·`src/unicorn.js` | 🔭 별자리 찾기와 ✨ 별 잇기의 규칙·답 (답은 서버만 알고 화면엔 별·숫자·빛줄기만 보냄). 별 잇기 자세 `POSES`(별 자리·선)와 순서·기회 `UNI` | 별 자리·난이도·기회 수 |
| `public/sky-board.js`·`public/new-stars.js` | 밤하늘 창: 별자리 찾기(니콜라·망원경·별지도)와 그 안에서 열리는 별 잇기. 잇기 규칙은 서버와 같이 쓰는 `public/star-lines.js` | 밤하늘 화면·대사·연출 |
| `public/fish-board.js`·`public/fish-fight.js` | 직접 낚시 창(0.24.0)과 힘겨루기 규칙·물고기 성격·미끼 수(`BAIT`, 서버도 같이 씀). 시험은 `test/fishing.test.mjs`. 물고기 그림은 둘 — 농장·바구니엔 작은 `props/ice-fish-<종류>.webp`(`art`, 200px), 카드·도감처럼 크게 보이는 데는 `props/fish-big-<종류>.webp`(`pic`, 720px). 낮 풍경 `assets/sky/<계절>-day.webp` 는 밤 그림의 y 520~1400 을 낮빛으로 바꾼 것 | 물고기 몸짓·연습·안내 문구 |
| `public/taegong.js` | 태공도사(0.24.0). 낚시 창에서 하는 말과 말풍선, 농장 낚시터에 앉은 모습(`Taegong`). 얼굴은 `assets/portraits/taegong-*.webp`, 앉은 모습은 `assets/props/taegong-sit.webp` 한 장(234×255 여덟 칸), 낚싯줄과 바늘은 코드로 그림 | 하는 말·앉는 자리 |
| `src/save-file.js` | 💾 저장 쓰기(디스크에 적힌 것을 확인한 뒤 바꿔 끼움)·하루와 한 시간 백업·깨졌을 때 쓸 백업 찾기·같은 저장으로 이미 켜진 농장 확인 | 저장·백업 방식 |
| `public/assets/` | `tiles/` 바닥, `sprites/` 농부·작물·아이콘(SVG), `buildings/` `nature/` `props/` 일러스트(WebP+PNG), `fonts/` UI 글꼴 | 그림 교체 |
| `tools/` | `build-tiles.mjs` `build-sprites.mjs` (코드로 그리는 에셋), `extract-sprite.py` (생성 이미지 배경 제거·축소) | 에셋 다시 만들기 |
| `.claude-plugin/` `plugin/` | Claude Code 플러그인 마켓플레이스와 플러그인(스킬 `farm`: 켜기·끄기·확인) | 운영 방법이 바뀔 때 `plugin/skills/farm/SKILL.md` |
| `test/` | 저장 마이그레이션 테스트(`npm test`), `fixtures/` 에 버전별 예전 저장 샘플 | 저장 구조 변경 시 |
| `~/.ai-farm/` | `save.json` 저장, `server.log` 로그 (처음부터 다시 하려면 서버를 끄고 `save*.json` 을 모두 다른 폴더로 옮기기 — save.json 만 지우면 백업으로 되살아남) | — |

행동(`POST /api/action` 의 `type`): `plant` `harvest` `harvestAll` `fertilize` `upgrade` `buyDecor` `placeDecor` `moveDecor`
`storeDecor` `moveBuilding` `paintGround` `placeField` `moveField` `clearTrees` `startFrontier`

### 자주 하는 변경이 닿는 곳

- **새 장식 소품** (4곳):
  1. 그림: `tools/extract-sprite.py` 로 `public/assets/props/이름.webp/.png`
  2. `public/scene.js` `IMG_TREES` 에 파일과 발 기준점(`ax`, `ay`: 그림에서 땅에 닿는 점)
  3. `public/scene.js` `TREE_VARIANTS` 에 화면 너비(`w`)
  4. `src/game.js` `DECOR` 에 이름·가격, `public/scene.js` `DECOR_ART` 에 id → 그림 연결

  서버를 재시작하면 상점에 나옵니다. 일꾼이 밟고 지나가도 되는 소품이면 `scene.js` 의 `WALKABLE_DECOR` 에도 넣습니다
- **새 작물**: `src/game.js` `CROPS` + `tools/build-sprites.mjs` 에 성장 단계 그림
- **밸런스**: `src/game.js` 의 `usageToResources`(사용량 → 자원), `CROPS`(성장 시간·판매가), `UPGRADES`(가격·효과)
- **일꾼 말풍선·모자**: `public/scene.js` 의 `SAYINGS`, `HATS`
- **저장 구조 변경**: `src/game.js` 의 `SAVE_VERSION` 을 올리고 `MIGRATIONS` 에 변환 함수 추가 → `test/fixtures/` 에 샘플 → `npm test`
- **그리는 양 검사**: `test/draw-cost.test.mjs` 가 가짜 캔버스로 많이 쌓인 농장을 그리며 한 장에 만든 캔버스·읽은 점·그 자리에서 푼 그림·그리기 명령 수를 셉니다. `DRAW_COST=1 node --test test/draw-cost.test.mjs` 는 센 값을, `DRAW_COST=2` 는 어느 함수에서 나왔는지까지 보여 줍니다
- `src/` 를 바꾸면 서버 재시작, `public/` 만 바꿨다면 브라우저 새로고침이면 됩니다

### 백업 (되돌리기)

서버는 하루에 한 번 `~/.ai-farm/save.day-YYYY-MM-DD.json`(최근 7일치, `BACKUP_DAYS`), 한 시간에 한 번 `save.hour-YYYY-MM-DD-HH.json`(최근 24개, `BACKUP_HOURS`)으로
새로 저장하기 직전의 농장을 남겨요. 멀쩡히 읽히는 저장만 남기고, 깨진 저장은 백업하지 않아요.
실수로 모두 팔았거나 아끼던 장식을 치웠다면: 서버를 끄고(`kill $(lsof -ti tcp:4317)`) 돌아가고 싶은 날의 파일을 `save.json` 으로 복사한 뒤 다시 켜요.
`save.day-` 는 그날 아침(처음 켠 때), `save.hour-` 는 그 시각이 막 됐을 때 상태예요.

### 저장 버전과 업데이트

저장 파일에는 `version` 번호가 있습니다. 새 버전의 프로그램이 예전 저장을 열면:

- **예전 버전 저장** → 원본을 `~/.ai-farm/save.v<N>.bak.json` 으로 백업한 뒤 지금 버전으로 차례차례 변환합니다
- **더 새 버전 저장**(예전 프로그램으로 열었을 때) → 저장을 건드리지 않고 "업데이트해 주세요" 를 띄운 채 서버를 켜지 않습니다
- **깨진 저장**(JSON 이 아님) → `save.broken-<시각>.json` 으로 남겨 두고, 가장 최근의 멀쩡한 백업으로 되살린 뒤 촌장이 화면에서 언제 농장인지 알립니다 (`state.restored`). 백업이 하나도 없을 때만 새 농장으로 시작합니다
- **없어진 저장** → 백업이 있으면 똑같이 되살립니다
- **같은 저장으로 이미 켜진 농장이 있을 때** → 포트가 달라도 켜지 않고 그 주소를 알려 줍니다 (`farmUsing`). 따로 켜려면 `AI_FARM_HOME` 으로 저장 폴더를 나눠요

## 에셋 다시 만들기

```bash
node tools/build-tiles.mjs     # 바닥 타일 → public/assets/tiles
node tools/build-sprites.mjs   # 농부·작물·아이콘 → public/assets/sprites

# 건물·나무·소품 일러스트: 생성 이미지에서 배경 제거 + 웹용 축소 (WebP/PNG)
python3 tools/extract-sprite.py 이미지.png 이름 --width 768 [--holes] [--out public/assets/props]
```

미리보기: `/assets/tiles/preview.html`, `/assets/sprites/preview.html`

UI(`public/style.css`)는 맵 일러스트에 맞춰 둥근 모서리·은은한 그라데이션·부드러운 그림자로 그립니다.
글꼴은 둘입니다. 둘 다 SIL OFL 1.1 이고, 크기를 줄이려고 자주 쓰는 한글 2,350자와 영문만 남겼습니다(그 밖의 글자는 기본 글꼴로 나옴).
- 제목·숫자·큰 버튼·탭: [Jua](https://fonts.google.com/specimen/Jua) — `jua.woff2` (약 350KB, `OFL-Jua.txt`)
- 본문·설명·작은 글자: [Pretendard](https://github.com/orioncactus/pretendard) 400~700 굵기 — `farm-sans.woff2` (약 300KB, `OFL-Pretendard.txt`).
  줄인(바꾼) 판은 라이선스상 예약 이름을 쓸 수 없어 **Farm Sans** 로 이름을 바꿨습니다

본문·설명은 12px 이상, 배지·키 표시 같은 작은 글자도 11px 이상으로 쓰고, 설명 글자는 크림 바탕에서 대비 4.5:1 이상(`--muted`)을 지킵니다.

## Claude Code 에게 고쳐 달라고 할 때

**고치고 늘리기** (레포를 클론한 폴더에서)

| 하고 싶은 것 | 이렇게 말하기 |
|---|---|
| 새 소품 추가 | `~/Downloads/fountain.png 를 장식 소품으로 추가해줘. 가격 300` |
| 그림 교체 | `이 이미지로 헛간 그림 바꿔줘` (이미지를 첨부) |
| 밸런스 조정 | `물이 너무 빨리 쌓여. 캐시 토큰 환산을 절반으로 줄여줘` |
| 새 작물 | `수박 작물 추가해줘. 성장 20분, 판매가 높게` |
| 일꾼 말투 | `일꾼이 퇴근할 때 하는 말에 사투리 몇 개 추가해줘` |
| 버그 리포트 | `일꾼이 울타리를 뚫고 지나가. 고쳐줘` 처럼 **무엇이 어떻게 이상한지** 말하기 |

**잘 부탁하는 요령**

- **보이는 대로 말하기**: "농부가 상점 앞을 지나가는데 매대 뒤로 가려져"처럼 화면에서 본 것을 그대로 쓰면 원인을 빨리 찾습니다
- **실제 저장 지키기**: 테스트는 임시 저장으로 따로 띄우게 되어 있습니다(`CLAUDE.md`). 그래도 큰 변경 전엔 `저장 백업해줘` 한 마디면 안전합니다
- **확인 요청하기**: `고치고 데모로 띄워서 확인까지 해줘` 라고 하면 화면에서 동작을 확인한 뒤 알려 줍니다
- **커밋은 직접 요청**: Claude Code 는 시키기 전엔 커밋·푸시하지 않습니다. 마음에 들면 `커밋하고 푸시해줘`
