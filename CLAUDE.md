# AI Farm — Claude Code 작업 지침

## 설치·실행을 부탁받았을 때

이 앱은 의존성이 없는 Node 서버 하나다. **`npm install` 은 필요 없다.**

1. `node -v` 로 20 이상인지 확인한다. 낮으면 사용자에게 Node 업데이트를 안내하고 멈춘다.
2. 서버는 **백그라운드로** 띄운다 (계속 켜져 있어야 하는 프로그램이라 포그라운드로 띄우면 세션이 막힌다).
   클론 없이 쓰려면 npx, 레포를 이미 클론했다면 그 폴더에서 npm 으로:
   ```bash
   mkdir -p ~/.ai-farm
   nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &        # 클론 없이
   nohup npm run open > ~/.ai-farm/server.log 2>&1 &                         # 클론한 폴더에서
   ```
   `--open`: 뜨면 기본 브라우저로 농장을 연다
3. 몇 초 뒤 로그(`~/.ai-farm/server.log`)를 확인한다.
   - `🌾 AI Farm → http://localhost:4317` 이 보이면 성공
   - `포트 4317 가 이미 사용 중` 이면 이미 켜져 있거나 다른 프로그램이 쓰는 중이다.
     `curl -s localhost:4317 >/dev/null` 로 이미 농장이 떠 있는지 먼저 보고, 아니면 `PORT=4318` 처럼 바꿔 띄운다
4. 브라우저는 `--open` 이 열어 준다. 안 열렸다고 하면(로그에 '브라우저를 자동으로 열지 못했어요') 직접 연다:
   macOS `open http://localhost:4317`, Linux `xdg-open ...`, Windows `start ...`. 포트를 바꿨다면 그 포트로
5. 사용자에게 알려 줄 것:
   - Claude Code 를 쓰면 자원이 들어오고, 일하는 세션 수만큼 일꾼이 나온다
   - 서버를 켠 **뒤의** 사용량만 센다 (켜기 전 기록은 세지 않음)
   - 끌 때는 `Ctrl+C` 나 `kill <pid>` (정상 종료 때 저장된다)
6. 끝으로 **플러그인 설치 여부를 사용자에게 묻는다**: "Claude Code 플러그인을 설치하면 어느 폴더에서든 '농장 켜줘/꺼줘' 로 쓸 수 있어요. 설치할까요?"
   - 원하면 Claude Code 에 직접 입력할 두 줄을 알려 준다: `/plugin marketplace add kyus/ai-farm` → `/plugin install ai-farm@ai-farm`
     (`/plugin` 검색은 추가된 마켓플레이스만 찾으므로 첫 줄이 꼭 필요)
   - 슬래시 명령은 사용자가 입력하는 것이다. Claude 가 `~/.claude/` 설정 폴더에 스킬 파일을 직접 복사하지 않는다
7. **플러그인을 설치하지 않으면 다음에 켜는 방법을 꼭 알려 준다.** 플러그인이 없으면 새 세션의 Claude 는 AI Farm 을 모르므로
   "농장 켜줘" 만으로는 안 된다. 서버 로그의 `💡 다음에 켤 때:` 줄을 그대로 전하면 된다
   - npx 로 켰다면: 아무 폴더의 Claude Code 에 **"npx ai-farm@latest --open 을 백그라운드로 실행해서 AI Farm 띄워줘"**
   - 클론한 폴더에서 켰다면: **그 폴더에서** Claude Code 에 "농장 켜줘"
   - 농장 저장은 `~/.ai-farm/save.json` 이라 어느 방법으로 켜도 이어서 한다. 나중에라도 플러그인을 설치하면 어디서든 "농장 켜줘" 가 된다

**이미 켜져 있으면 새로 띄우지 않는다.** 켜져 있는지는 `curl -s http://localhost:4317/api/health` 가 `{"app":"ai-farm",...}` 를 주는지로 본다.
`~/.ai-farm/server.json` 에 마지막으로 켠 서버의 포트·코드 폴더(`root`)·PID 가 있다.

켜기·끄기·상태 확인·재시작의 정확한 명령은 `README.md` 의 '서버 켜기·끄기·상태 확인' 절을 그대로 따른다.
요약 (기본 포트 4317):
- 켜져 있나: `curl -s -o /dev/null -w "%{http_code}" http://localhost:4317` → 200 켜짐, 000 꺼짐
- 끄기: `kill $(lsof -ti tcp:4317)` → 로그에 `💾 저장 완료` 가 찍히면 정상 종료
- 재시작: 끄고 2초 기다린 뒤 다시 켜기. 이미 켜져 있으면 새로 띄우지 말고 사용자에게 알린다

Claude 사용량 없이 화면만 보고 싶다면 `npm run demo` (포트 4318, 별도 저장 `~/.ai-farm/save-demo.json`).

저장은 실행 방법과 상관없이 `~/.ai-farm/save.json` 이다 (`AI_FARM_HOME` 환경변수로 바꿀 수 있음).

## 하지 말 것

- 사용자가 요청하기 전에는 커밋·푸시하지 않는다.

- `~/.ai-farm/save.json` 을 지우거나 덮어쓰지 않는다. 사용자의 농장 저장이다. 초기화는 사용자가 원할 때만.
  레포의 `data/save.json` 은 예전 위치다. 새 위치로 복사된 뒤에도 백업으로 남겨 둔다.
- `kill -9` 로 끄지 않는다. 마지막 10초 분량의 저장이 사라질 수 있다.
- 주인 창구(기본 4317)를 `0.0.0.0` 등 외부에 열지 않는다. 로컬 Claude 기록을 다루는 앱이라 `127.0.0.1` 고정이다.
  예외는 사용자가 🏘️ '농장 열어 두기'를 켰을 때의 **방문용 창구**(기본 4327, `src/village.js`) 하나뿐이고, 여기엔 구경용 상태·방명록만 둔다.
  방문용 창구에 `/api/*` 나 개인 기록(코인·일지·세션·프로젝트 이름)을 내보내는 주소를 붙이지 않는다. 구경용 상태는 `visitView` 에서 **고른 것만** 담는다
- 주인 창구의 모든 요청은 `src/server.js` 의 `ownerOnly`(Host 가 localhost·127.0.0.1 · 바꾸는 요청은 Origin 이 우리 주소)를 거친다. 새 주소를 그 앞에 두거나 이 확인을 빼지 않는다 (`test/owner-guard.test.mjs`)

## 개발할 때

- 코드 구조는 `docs/DEVELOPMENT.md`, 게임 규칙은 `docs/GAME.md` 를 본다. 서버가 상태의 주인이고(`src/game.js`), 화면은 `public/`
- **문서 나누기**: `README.md` 는 설치하는 Claude 와 처음 온 사람이 읽는다. 소개·설치·켜고 끄기만 짧게 두고 코드 이름·수치·숨은 내용은 쓰지 않는다.
  새 기능의 상세 규칙은 `docs/GAME.md`, 구조·저장·에셋은 `docs/DEVELOPMENT.md` 에 쓴다. README 의 '무엇을 할 수 있나'는 큰 즐길 거리가 새로 생겼을 때만 한 줄 고친다 (`README.en.md` 도 함께)
- 서버 코드(`src/`)를 바꾸면 서버를 다시 띄워야 한다. `public/` 은 새로고침만 하면 된다
- **다시 그려도 스크롤이 튀지 않게**: 상태는 약 1초마다 오고 열린 창들이 그때마다 다시 그려진다. 스크롤 칸(`overflow: auto|scroll`)이 든 HTML 을 `innerHTML` 로 통째로 새로 쓰면 보던 자리가 맨 위로 돌아간다.
  `public/keep-scroll.js` 의 `setHtmlKeepScroll(el, html, { reset })` 을 쓴다 (내용이 같으면 안 그리고, 다르면 스크롤 자리를 옮김 · 탭을 바꿀 때만 `reset: true`).
  정말 한 번만 그리는 창이면 바로 윗줄에 `// keep-scroll-ok: 이유`. `test/keep-scroll.test.mjs` 가 검사한다
- **농장 화면을 쓸데없이 다시 그리지 않게**: `scene.js` 의 `frame()` 은 1초에 60~120번 돈다. 그 안에서 목록을 새로 만들거나 캔버스를 만들거나 그림의 점을 읽지 않는다 (한 번 만들어 두고 쓴다).
  어쩔 수 없이 무거운 일은 `this.spare('이름', 한 장에 몇 번)` 으로 나누고, 큰 그림은 `this.unpacked(img)` 로 풀어 둔 것을 그린다.
  `test/draw-cost.test.mjs` 가 많이 쌓인 농장을 그려 보며 횟수를 센다. 걸리면 고치는 게 먼저고, 한도(`LIMIT`)는 사용자에게 먼저 물어보고 올린다.
  이 검사는 횟수만 세므로, 농장에 새로 그리는 것을 넣을 땐 무거운 저장을 복사한 임시 농장에서 한 장 그리는 시간과 확대·축소 끊김을 전후로 잰다
- **버전**: 사용자에게 보이는 변경을 main 에 올릴 때 `package.json` 의 `version` 을 올린다 (고침 0.1.x, 기능 0.x.0).
  화면 제목 옆에 이 버전이 보이고, 서버가 새 버전으로 다시 켜지면 열린 화면에 촌장 할아버지가 '마을 소식'으로 새로고침을 권한다.
  **버전을 올리면 `CHANGELOG.md`(한국어)와 `CHANGELOG.en.md`(영어)에 그 버전 절을 쓴다** (`## 0.5.0 — 날짜` 아래 `- ` 한 줄씩, 사용자 눈높이로 짧게).
  마을 소식에 화면이 보고 있던 버전 이후의 줄이 그대로 나간다. 빠지면 `npm test` 가 실패한다.
  시험: 화면을 `http://localhost:4319/?asVersion=0.4.0` 으로 열면 그 버전으로 열린 것처럼 마을 소식이 뜬다
  `?fromVersion=0.4.0` 은 그 버전을 쓰다가 탭을 닫아 둔 사이 업데이트된 사람처럼: 이 브라우저의 본 버전 기록을 되돌리고 실제 흐름 그대로(한 번만) 소식이 뜬다
  **npm 배포**: 버전을 올린 커밋을 main 에 push 하면 GitHub Actions(`.github/workflows/publish.yml`)가 그 버전을 npm 에 올린다 (토큰 없이 trusted publishing · 이미 있는 버전이면 건너뜀).
  손으로 `npm publish` 하지 않는다. 패키지 이름 `ai-farm`, 담기는 파일은 `package.json` 의 `files`, 올리기 전에 `npm test` 가 돈다. push 뒤 Actions 가 성공했는지 `npm view ai-farm version` 으로 확인한다.
  npx 사용자는 npm 의 최신 버전을 받고, 새 버전 알림도 npm 기준이라 올리기 전엔 알림이 뜨지 않는다.
  예전에 `github:kyus/ai-farm` 으로 켠 사용자는 서버를 다시 켤 때 main 의 최신 코드를 받으므로, main 은 늘 돌아가는 상태로 둔다
- 테스트할 때는 실제 저장을 건드리지 말고 따로 띄운다. 가장 안전한 건 임시 폴더를 쓰는 것:
  `AI_FARM_HOME=$(mktemp -d) PORT=4319 node src/server.js`
  실제 농장을 복사해 보고 싶으면 `~/.ai-farm/save.json` 을 그 임시 폴더에 복사해 둔다
- 테스트 서버를 끌 때는 포트로 찾아서 끈다 (`lsof -ti :4319 | xargs kill`).
  `pkill -f "node src/server.js"` 같은 넓은 패턴은 사용자가 켜 둔 진짜 서버까지 끈다
- `bin` 은 `src/server.js` (`#!/usr/bin/env node`). npx 실행을 확인하려면
  `npm pack` 한 tgz 로 `npx --yes --package=<tgz> ai-farm` 을 띄워 본다
- **저장 구조를 바꿀 때** (필드 추가·이름 변경·배치 이동 등):
  1. `src/game.js` 의 `SAVE_VERSION` 을 1 올린다
  2. `MIGRATIONS[이전 버전]` 에 예전 저장 → 새 구조로 고치는 함수를 추가한다. **예전 마이그레이션은 고치거나 지우지 않는다**
  3. 새 버전 저장 샘플을 `test/fixtures/save-v<새 버전>.json` 으로 남긴다 (개인 기록 `log` 는 비우고)
  4. `npm test` 로 모든 예전 샘플이 새 버전까지 올라오는지 확인한다
  - 불러올 때 버전이 낮으면 원본을 `save.v<N>.bak.json` 으로 백업하고 올린다. 더 높으면 서버를 띄우지 않는다(덮어쓰기 방지)
- 운영 방법(켜기·끄기·포트·로그 위치)을 바꾸면 `plugin/skills/farm/SKILL.md` 도 함께 고치고 `plugin/.claude-plugin/plugin.json` 의 `version` 을 올린다.
  검사: `claude plugin validate .` 와 `claude plugin validate plugin`
- 그림 에셋 추출: `python3 tools/extract-sprite.py 원본.png 이름 --width N [--holes] --out public/assets/props`
  - 나뭇가지·물줄기 사이처럼 외곽과 이어지지 않은 흰 틈은 `--holes` 로 지운다. 좁은 틈이 남으면 `--hole-rim` 을 더한다
    (둘레가 진한 외곽선인 작은 흰 영역만 지우고, 물속 반짝임처럼 둘레가 밝은 흰색은 남김). 바꾼 뒤엔 진한 배경에 얹어 틈을 눈으로 확인
  - 몸체와 움직이는 부품(풍차 날개 등)을 같은 캔버스에 따로 그렸다면 `--box x0,y0,x1,y1` 로 같은 영역을 잘라 앵커를 맞춘다 (`scene.js` 의 `SAILS` 참고).
    풍차 날개는 정면에서 본 십자 그림(`windmill-rotor`, 축 머리 포함·축 중심이 이미지 정중앙)을 화면에서 `SAILS.m` 으로 눕혀 돌리고,
    뒤쪽 굴대(`windmill-axle`)만 고정으로 그린다
  - 건물 업그레이드 단계 그림(`barn-2`·`hall-3` …)은 `scene.js` 의 `IMG_BUILDINGS` 에 넣고, 어느 레벨부터 쓰는지는 `BLD_TIERS`.
    예전 그림과 발자국 비율이 다르면 `front` 대신 바닥 왼쪽·오른쪽 끝 `left`·`right` 로 맞춘다 (크기는 양 끝 거리, 위치는 그 가운데)
    높은 단계 그림에 건물이 더 많이 들어 있어 같은 발자국에 맞추면 문·창이 작아 보이면, `BLD_GROW` 에 그 단계 배율을 넣어
    그림과 발자국을 함께 키운다 (앞벽·문 쪽은 제자리, 뒤와 양옆으로 커짐 — `growShift`. 저장 자리는 1단계 집터 그대로. 마을회관: 2단계 1.2배, 3단계 1.4배)
  - 동물 동작 시트(`pet-*.webp`, `scene.js` 의 `PETS`): Gemini 4열×3줄(걷기·뛰기·앉기/꼬리/잠) 시트에서 칸마다 가장 큰 덩어리만 떼어
    발바닥 높이를 맞춘 4열 아틀라스로 만든다. 고양이는 4줄째 사냥(뛰어오르기·날기·잡기·노리기)을 따로 받은 시트에서 붙인다.
    흰 털(회색 고양이 주둥이 등)이 지워지므로 사냥 시트는 `--holes` 없이 배경을 지운다
  - 🚝 모노레일 계절 테마 그림: `python3 -I tools/cut-monorail.py <spring|summer|autumn|winter> 열차.png 선로.png` (Gemini 가 가이드 `guide-2-train`·`guide-3-track` 대로 그린 두 장).
    부품 순서는 위→아래, 왼쪽→오른쪽 (열차 ↘·→·↓ / 곧은·기둥·끝·곡선∩·∪·<). 놓는 자리·크기는 그림 크기와 상관없이 `scene.js` 의 `RAIL_PIECES` 상자에 맞춤.
    🚉 정류장은 네 테마를 2×2 한 장으로 받아 `python3 -I tools/cut-monorail.py --stations 정류장.png` (다리·시곗바늘 없이 — 기둥과 바늘은 게임이 그림).
    올라가는 나선 계단도 같은 순서 한 장으로 `--stairs 나선계단.png` (한 바퀴마다 똑같은 모양이어야 함 — 높은 선로에선 `drawStairs` 가 한 바퀴씩 이어 붙임)
  - 집 장식은 `game.js` `DECOR` 의 `cat: 'pets'` 탭, 그 집에 사는 동물은 같은 항목의 `pet`(동물 시트 이름). 꾸미기 칸 뱃지는 `pet-<동물>-face.webp`(앉기 동작에서 머리만 자른 것). 닭은 같은 방식의 `pet-chicken` 시트(`CHICKEN`)
