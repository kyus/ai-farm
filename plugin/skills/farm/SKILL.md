---
name: farm
description: AI Farm(Claude Code 사용량으로 자라는 방치형 농장 게임) 서버를 켜고, 끄고, 켜져 있는지 확인하고, 브라우저로 연다. 사용자가 "농장 켜줘", "농장 열어줘", "농장 꺼줘", "농장 켜져 있어?", "농장 재시작", "농장 업데이트해줘", "AI Farm 띄워줘", "farm 로그 보여줘", 영어로 "start the farm", "open AI Farm", "stop the farm", "is the farm running?", "restart AI Farm", "update the farm" 처럼 AI Farm 이나 '농장'(farm) 서버를 다루길 원하면 이 스킬을 사용할 것. 사용자가 영어로 말하면 영어로 답한다. 실제 농사·작물·밭 같은 현실 농업 질문에는 쓰지 않는다.
---

# AI Farm 켜기·끄기·확인

AI Farm 은 백그라운드에서 계속 도는 작은 Node 서버(기본 포트 4317)다. **한 컴퓨터에 하나만** 띄운다.
"켜줘" 는 **이미 켜져 있으면 새로 띄우지 않고** 그 농장을 브라우저로 여는 것이다.

- 실행 정보: `~/.ai-farm/server.json` — 마지막으로 켠 서버의 `pid`, `port`, `url`, `root`(코드 폴더), `version`, `startedAt`,
  정상 종료했으면 `stoppedAt`. **켜져 있는지는 이 파일이 아니라 health 로 판단한다** (강제 종료되면 파일만 남음)
- 확인 주소: `http://localhost:<port>/api/health` → `{"app":"ai-farm", ...}` 이면 AI Farm
- 저장: `~/.ai-farm/save.json` (절대 지우거나 덮어쓰지 않는다) · 로그: `~/.ai-farm/server.log`
- `AI_FARM_HOME` 환경변수가 있으면 `~/.ai-farm` 대신 그 폴더

## 1. 켜져 있는지 확인 (모든 요청의 첫 단계)

```bash
cat ~/.ai-farm/server.json 2>/dev/null
curl -s --max-time 2 http://localhost:4317/api/health
```

- `server.json` 이 있으면 그 `port` 로 health 를 확인한다
- health 가 `"app":"ai-farm"` 을 돌려주면 **켜져 있음**, 응답이 없으면 꺼져 있음
- 4317 포트에 다른 프로그램이 있으면(health 가 ai-farm 이 아님) 그 프로그램을 끄지 않는다. 다른 포트(`PORT=4327`)로 띄운다

## 2. 켜기 ("농장 켜줘", "농장 열어줘")

**이미 켜져 있으면**: 새로 띄우지 말고 브라우저만 연다. 사용자에게 "이미 켜져 있어서 열기만 했다" 고 알린다.

```bash
open http://localhost:4317        # macOS · Linux: xdg-open · Windows: start
```

**꺼져 있으면**: `node -v` 가 20 이상인지 확인하고 백그라운드로 띄운다.
띄우기 전에 `~/.ai-farm/save.json` 이 있는지 봐 둔다 (없으면 **처음 쓰는 사용자** — 아래 첫 안내를 한다).
처음이어도 따로 설치할 것은 없다: npx 가 코드를 내려받아 띄우는 것이 곧 설치다 (`npm install` 필요 없음).
어디서 띄울지는 아래 순서로 정한다 (사용자가 고친 코드가 있을 수 있으니 클론이 있으면 클론이 우선).

1. 사용자가 말한 폴더, 또는 `server.json` 의 `root` 가 AI Farm 레포 클론이면(`root/package.json` 의 name 이 `ai-farm`(예전 이름 `project-ai-farm`)이고
   `root/.git` 이 있으며 경로에 `_npx` 가 없음) 그 클론에서. 지금 작업 폴더가 그 레포여도 마찬가지:
   ```bash
   mkdir -p ~/.ai-farm
   cd <레포 폴더> && nohup npm run open > ~/.ai-farm/server.log 2>&1 &
   ```
2. 아니면 npx 로 (클론 필요 없음, 켤 때 최신 버전):
   ```bash
   mkdir -p ~/.ai-farm
   nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &
   ```

3~5초 뒤 확인한다:

```bash
tail -n 5 ~/.ai-farm/server.log
curl -s --max-time 2 http://localhost:4317/api/health
```

- `🌾 AI Farm → http://localhost:4317` 과 health 응답이 보이면 성공. `--open` 이 브라우저를 연다
- `⛔ 저장(vN)이 ... 새 버전에서 만들어졌어요` → 프로그램이 저장보다 예전 버전이다. 클론이면 `git pull` 후, 아니면 npx 로 다시 띄운다. 저장 파일은 건드리지 않는다
- `⛔ 이 농장은 이미 켜져 있어요` → 같은 저장으로 다른 포트에 이미 떠 있다. 새로 띄우지 말고 거기 적힌 주소를 연다
- `저장 파일이 깨져 있어요`·`저장 파일이 없어졌어요` → 가장 최근 백업으로 되살린 것이다. 언제 농장인지 로그 그대로 알려 준다
- `포트 4317 가 이미 사용 중` → 1단계로 돌아가 무엇이 떠 있는지 확인한다
- npx 가 처음이면 내려받느라 10초 넘게 걸릴 수 있다. 조금 더 기다렸다 다시 확인한다

켠 뒤 사용자에게 알려 줄 것: 주소, Claude Code 를 쓰는 동안 자원이 들어오고 일하는 세션 수만큼 일꾼이 나와 농사를 짓는다는 것,
서버를 켠 **뒤의** 사용량만 센다는 것.

**처음 쓰는 사용자**(띄우기 전 `save.json` 이 없었음)에게는 짧게 더 알려 준다:
- 농장 탭을 한 번 클릭해야 효과음(일이 끝나면 울리는 소리 등)이 난다 (브라우저 자동 재생 정책)
- 빈 밭을 눌러 씨앗을 심고, 다 자라면 눌러 거둔다. 브라우저를 닫아도 서버가 켜져 있으면 계속 자란다
- 서버는 계속 켜 두는 프로그램이다. 끌 땐 "농장 꺼줘" (정상 종료해야 저장됨). 다음에도 어느 폴더에서든 "농장 켜줘"
- 저장은 `~/.ai-farm/save.json`, 화면 언어는 브라우저 언어를 따른다 (🌐 버튼으로 바꿈)
- 자세한 설명: https://github.com/kyus/ai-farm

## 3. 끄기 ("농장 꺼줘")

```bash
kill $(lsof -ti tcp:4317)          # 포트로 PID 를 찾아 정상 종료(SIGTERM)
sleep 2; tail -n 2 ~/.ai-farm/server.log
```

- 로그 끝에 `💾 저장 완료` 가 보이면 저장하고 꺼진 것이다
- **`kill -9`, `pkill node`, `pkill -f server.js` 는 쓰지 않는다.** 앞의 것은 저장 없이 죽고, 뒤의 것들은 다른 Node 프로그램까지 끈다
- `server.json` 에 다른 포트가 적혀 있으면 그 포트로 끈다
- Windows: `Stop-Process -Id (Get-NetTCPConnection -LocalPort 4317 -State Listen).OwningProcess` (마지막 저장 후 최대 10초 분량은 사라질 수 있음)

## 4. 그 밖의 요청

- **상태 확인**: 1단계 결과와 `server.json` 의 `startedAt`, `version`, 최근 로그 몇 줄을 알려 준다
- **재시작**: 끄고(3) 2초 뒤 켠다(2). 저장은 이어진다
- **업데이트** ("농장 업데이트해줘", 화면 제목 옆에 `⬆️ v새버전` 이 떴을 때): `server.json` 의 `root` 로 어떻게 켰는지 본다
  - `root` 에 `_npx` 가 들어 있으면(npx): 그냥 재시작하면 된다. `ai-farm@latest` 라 켤 때마다 npm 의 최신을 받는다. 화면의 **[지금 업데이트]** 를 눌러도 같다
  - 아니면(클론한 폴더): 그 폴더에서 `git status --short` 로 고친 파일이 없는지 보고, `git pull --ff-only` 한 뒤 재시작한다.
    고친 파일이 있거나 pull 이 실패하면 멈추고 사용자에게 알린다 (사용자의 변경을 덮어쓰지 않는다)
  - 끝나면 `/api/health` 의 `version` 으로 새 버전이 떴는지 확인해 알려 준다
- **로그**: `tail -n 30 ~/.ai-farm/server.log`
- **데모**(Claude 사용량 없이 구경): 레포 폴더에서 `npm run demo` 또는 `npx --yes ai-farm@latest --demo`. 포트 4318, 저장은 `save-demo.json` 으로 따로
- **저장 초기화**: 사용자가 분명히 원할 때만. 먼저 서버를 끄고, `~/.ai-farm/old-farm-<날짜>/` 폴더를 만들어 `save*.json` 을 모두 그리로 옮긴 뒤 켠다 (`save.json` 만 지우면 백업으로 되살아난다)
- 게임 코드를 고치는 일은 이 스킬의 범위가 아니다. 레포를 클론한 폴더에서 그 레포의 `CLAUDE.md` 를 따른다
