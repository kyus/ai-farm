# 🌾 Project_AI_Farm

[English](README.en.md) | **한국어**

로컬에서 Claude Code(그리고 OpenAI Codex)를 쓸수록 자원이 쌓이는 **방치형 농장 게임**.
서버를 켜두면 `~/.claude/projects/**/*.jsonl` (Claude Code 대화 기록)을 실시간으로 추적해서,
새 응답이 생길 때마다 토큰 사용량을 자원으로 바꿔 농장에 넣어줍니다.
**OpenAI Codex**(CLI·데스크톱 앱)를 쓴다면 `~/.codex/sessions` 기록도 함께 읽어, Codex 일꾼이 따로 나와 같은 농장에서 일해요.
claude.ai 웹·Claude 앱의 **일반 대화는 세지 않아요** — 내 컴퓨터에 기록이 남는 Claude Code(터미널·IDE·데스크톱 앱의 Code)와 Codex 만 셉니다.

![AI Farm 홍보영상](docs/promo-poster.jpg)

| 🌸 봄 | ☀️ 여름 | 🍂 가을 | ❄️ 겨울 | 🌙 겨울밤 |
|:---:|:---:|:---:|:---:|:---:|
| ![봄](docs/seasons/spring.jpg) | ![여름](docs/seasons/summer.jpg) | ![가을](docs/seasons/autumn.jpg) | ![겨울](docs/seasons/winter.jpg) | ![겨울밤](docs/seasons/winter-night.jpg) |

계절은 날짜대로 바뀌고(소원 우물로 1시간 동안 바꿀 수도 있어요), 저녁이면 건물·가로등에 불이 들어와요.

## Claude Code 로 설치하기

Claude Code 에 이렇게 말하면 이 README 를 읽고 확인·실행·브라우저 열기·다음에 켜는 방법 안내까지 해 줍니다.

```
github.com/kyus/ai-farm 의 README 를 읽고 그대로 설치해줘
```

켜기만 빨리 하려면: `npx ai-farm@latest --open 을 백그라운드로 실행해서 AI Farm 띄워줘`

**Claude Code 가 이 README 로 설치한다면** 이 순서대로:

1. `node -v` 가 20 이상인지 본다. 낮으면 Node 업데이트를 안내하고 멈춘다 (`npm install` 은 필요 없음)
2. 이미 켜져 있는지 본다: `curl -s http://localhost:4317/api/health` 가 `{"app":"ai-farm",...}` 면 새로 띄우지 말고 브라우저로 열기만
3. 백그라운드로 띄운다 (계속 켜 두는 서버라 포그라운드면 세션이 막힘):
   `mkdir -p ~/.ai-farm && nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &`
4. 몇 초 뒤 `~/.ai-farm/server.log` 를 본다. `🌾 AI Farm → http://localhost:4317` 이면 성공 (npx 가 처음이면 내려받느라 10초 넘게 걸릴 수 있음).
   `포트 4317 가 이미 사용 중` 이면 2번처럼 이미 켜진 농장인지 보고, 아니면 `PORT=4318` 로 다시
5. 사용자에게 알려 준다: Claude Code 를 쓰면 자원이 들어오고 일하는 세션마다 일꾼이 나옴 · 켠 **뒤의** 사용량만 셈 ·
   농장 탭을 한 번 클릭해야 효과음이 남 · 끄기는 `kill $(lsof -ti tcp:4317)` (또는 "농장 꺼줘")
6. 플러그인을 권한다 — 사용자가 직접 두 줄 입력: `/plugin marketplace add kyus/ai-farm` → `/plugin install ai-farm@ai-farm` (Claude 가 설정 폴더에 파일을 복사하지 않음).
   설치하지 않으면 **다음에 켜는 방법**을 꼭 알려 준다 (로그의 `💡 다음에 켤 때:` 줄, 아래 [다음에 켤 때](#다음에-켤-때))

직접 실행한다면 터미널에 한 줄이면 됩니다 (클론 필요 없음, 켤 때마다 최신 버전):

```bash
npx ai-farm@latest --open
```

코드를 고치며 쓰고 싶다면 클론해서 `npm run open`.

### 다음에 켤 때

**새 Claude Code 세션은 AI Farm 을 기억하지 못합니다.** 그래서 플러그인이 없으면 "농장 켜줘" 만으로는 무엇을 켤지 모릅니다.

| 상황 | 어디서 | 이렇게 |
|---|---|---|
| 플러그인 설치함 (추천, 아래) | 아무 폴더·아무 세션 | "농장 켜줘" / "농장 꺼줘" / "농장 켜져 있어?" |
| npx 로만 써 왔음 | 아무 폴더·아무 세션 | "npx ai-farm@latest --open 을 백그라운드로 실행해서 AI Farm 띄워줘" (또는 처음처럼 "github.com/kyus/ai-farm 의 README 를 읽고 켜줘") |
| 클론해서 써 왔음 | **클론한 폴더**에서 연 세션 | "농장 켜줘" (그 폴더의 `CLAUDE.md` 가 방법을 알려 줌) |
| 터미널에서 직접 | 아무 데서나 | `npx ai-farm@latest --open` (창을 닫으면 꺼짐 — 계속 켜 두려면 Claude 에게 백그라운드로 부탁) |

농장 저장은 `~/.ai-farm/save.json` 하나라서, 어느 방법으로 켜도 이어서 합니다.
서버를 켜면 로그(`~/.ai-farm/server.log`)에도 `💡 다음에 켤 때:` 로 그 방법이 찍힙니다.
**Claude Code 로 설치를 도왔다면**, 끝에 사용자에게 이 '다음에 켤 때' 방법(또는 플러그인 설치)을 꼭 알려 주세요.

### Claude Code 플러그인 (선택, 추천)

플러그인을 설치하면 **어느 폴더, 어느 세션에서든** "농장 켜줘", "농장 꺼줘", "농장 켜져 있어?" 를 알아듣습니다.
Claude Code 에서 이 두 줄을 차례로 입력하세요 (사용자가 직접 입력해 설치를 승인하는 방식입니다):

```
/plugin marketplace add kyus/ai-farm
/plugin install ai-farm@ai-farm
```

`/plugin` 화면의 검색은 추가된 마켓플레이스 안에서만 찾아요. AI Farm 은 공식 목록에 없어서, 첫 줄로 마켓플레이스를 추가해야 보여요.
터미널에서는 한 줄로: `claude plugin install ai-farm --marketplace kyus/ai-farm`

- **처음이어도 플러그인만 있으면 됩니다.** AI Farm 을 한 번도 안 켜 본 컴퓨터에서 플러그인을 설치하고 "농장 켜줘" 라고 하면,
  Node 확인 → npx 로 내려받아 백그라운드 실행 → 브라우저 열기 → 첫 안내까지 해 줍니다 (npx 로 먼저 설치할 필요 없음).
- 플러그인에는 스킬 하나(`farm`)만 들어 있습니다. 서버를 켜고·끄고·확인하는 방법만 알려 주고, 게임 코드는 들어 있지 않습니다.
  평소엔 세션마다 짧은 설명(약 60토큰)만 실리고, 농장 이야기를 할 때만 전체 지침을 읽습니다.
- **"켜줘" 는 새로 띄우는 게 아닙니다.** 이미 켜져 있으면 그 농장을 브라우저로 열기만 하고, 꺼져 있을 때만 띄웁니다.
  한 컴퓨터에 농장 서버는 하나입니다(같은 포트로 두 번 띄워도 두 번째는 바로 끝남).
- 마지막으로 켠 곳(클론 폴더인지 npx 인지)을 `~/.ai-farm/server.json` 에 기억해서 다음에도 같은 곳에서 띄웁니다.
- 지우기: `/plugin uninstall ai-farm@ai-farm`

### 알아 둘 것

- 필요한 것: Node.js 20 이상. `npm install` 은 필요 없습니다(의존성 없음).
- 읽는 것: 내 컴퓨터의 `~/.claude/projects`(그리고 있으면 `~/.codex/sessions`) 기록에서 **토큰 수와 작업 폴더 이름만** 읽습니다.
  서버는 `127.0.0.1` 에만 열리고, 밖으로 보내는 데이터는 없습니다. (🏘️ 마을의 **농장 열어 두기**를 켰을 때만 같은 네트워크에 구경용 창구가 따로 열려요 — 농장 모습과 방명록만)
- 바깥과의 연결은 새 버전 확인 하나뿐이에요 (npm·GitHub 에서 받기만). 새 버전이 나오면 제목 옆에 `⬆️` 가 뜨고, npx 로 켰다면 **[지금 업데이트]** 로 바로 올릴 수 있어요. 끄려면 `AI_FARM_NO_UPDATE_CHECK=1` 을 주고 켜세요
- 농장 저장: `~/.ai-farm/save.json` (클론·npx 어느 쪽으로 실행해도 같은 저장을 씀, `AI_FARM_HOME` 으로 위치 변경)
  예전 버전의 `data/save.json` 이 있으면 처음 켤 때 한 번 복사해 옵니다(원본은 그대로).

## 실행

```bash
npm start          # http://localhost:4317
npm run open       # 켜고 브라우저도 자동으로 열기 (= npm start -- --open)
npm run demo       # Claude 없이 가짜 사용량으로 테스트 (별도 세이브 ~/.ai-farm/save-demo.json)
PORT=5000 npm start
```

Node.js 20 이상이면 되고, 설치할 의존성은 없습니다.

## 서버 켜기·끄기·상태 확인 (백그라운드)

농장 서버는 **계속 켜 두는 프로그램**입니다. 터미널을 닫아도 돌도록 백그라운드로 띄우고,
끌 때는 **정상 종료 신호(SIGTERM)** 로 꺼야 마지막 상태가 저장됩니다.
아래 명령은 macOS·Linux 기준이고, 기본 포트 4317 을 씁니다(포트를 바꿨다면 4317 대신 그 번호).

Claude Code 에는 이렇게 말하면 됩니다: "AI Farm 켜줘", "AI Farm 켜져 있는지 봐줘", "AI Farm 꺼줘", "AI Farm 재시작해줘".
(플러그인이 있거나 클론한 폴더에서 말할 때. 아니면 위 [다음에 켤 때](#다음에-켤-때) 의 전체 문장으로)

### 켜기

먼저 이미 켜져 있는지 확인합니다(같은 포트로 두 번 띄우면 두 번째는 `포트 4317 가 이미 사용 중` 으로 바로 끝납니다).

```bash
mkdir -p ~/.ai-farm
# 클론 없이 (npx)
nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &
# 또는 클론한 폴더 안에서
nohup npm run open > ~/.ai-farm/server.log 2>&1 &
```

몇 초 뒤 로그에 `🌾 AI Farm → http://localhost:4317` 이 보이면 켜진 것입니다. `--open` 을 빼면 브라우저는 열지 않습니다.

### 상태 확인

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4317   # 200 이면 켜짐, 000 이면 꺼짐
lsof -ti tcp:4317                                                 # 켜져 있으면 서버 PID 가 나옴
tail -n 20 ~/.ai-farm/server.log                                   # 최근 로그 (수집된 사용량, 오류)
```

### 끄기

```bash
kill $(lsof -ti tcp:4317)
```

로그 끝에 `💾 저장 완료. 다음에 또 만나요!` 가 찍히면 저장하고 꺼진 것입니다. 포그라운드로 띄웠다면 `Ctrl+C` 와 같습니다.

- `kill -9` 는 쓰지 마세요. 저장 없이 즉시 죽어서 마지막 저장(10초마다) 이후 분량이 사라집니다.
- `pkill node` 나 `pkill -f server.js` 처럼 넓은 패턴은 다른 Node 프로그램까지 끌 수 있으니, 위처럼 **포트로 PID 를 찾아** 끄세요.

### 재시작·업데이트

끄고 다시 켜면 됩니다. 저장(`~/.ai-farm/save.json`)은 그대로 이어지고, 꺼져 있던 시간만큼(기본 최대 12시간, 🏛️ 마을회관 레벨에 따라 최대 72시간) 작물이 자랍니다.
npx 로 켜면 켤 때 npm 에 올라간 최신 버전을 받아 옵니다. 클론해서 쓴다면 `git pull` 후 다시 켭니다.

```bash
kill $(lsof -ti tcp:4317); sleep 2
nohup npx --yes ai-farm@latest > ~/.ai-farm/server.log 2>&1 &
```

새 버전으로 켜지면 열려 있던 화면에서 촌장 할아버지가 바뀐 점을 알려 줘요 ([업데이트 노트](CHANGELOG.md)).

### Windows (PowerShell)

```powershell
# 켜기 (창 없이)
Start-Process -WindowStyle Hidden npx -ArgumentList '--yes','ai-farm@latest','--open'
# 상태 확인
Get-NetTCPConnection -LocalPort 4317 -State Listen
# 끄기
Stop-Process -Id (Get-NetTCPConnection -LocalPort 4317 -State Listen).OwningProcess
```

Windows 의 `Stop-Process` 는 정상 종료 신호를 보내지 않아, 마지막 저장(10초마다) 이후 분량이 사라질 수 있습니다.

**WSL 에서 Claude Code·Codex 를 쓴다면** 농장도 WSL 안에서 켜세요 (위 macOS·Linux 명령 그대로). 기록이 WSL 쪽 홈(`~/.claude`, `~/.codex`)에 쌓여서
Windows 에서 켠 농장은 볼 수 없어요. 브라우저는 Windows 에서 `http://localhost:4317` 로 열면 됩니다.
Codex 만 WSL 이라면 Windows 에서 켤 때 `CODEX_HOME` 을 WSL 의 `.codex` 폴더(`\\wsl$\<배포판>\home\<이름>\.codex`)로 지정하세요.
클라우드에서 도는 작업(웹의 Claude Code, ChatGPT 웹의 Codex 클라우드 작업)은 내 컴퓨터에 기록이 남지 않아 세지 못해요.

## 자원이 쌓이는 원리

| 자원 | 어디서 오나 | 쓰는 곳 |
|---|---|---|
| ☀️ 햇빛 | 출력 토큰 | 씨앗 심기 |
| 💧 물 | 입력·캐시 읽기 토큰, 도구 사용, 비 | 씨앗 심기 |
| 🧪 비료 | 캐시 생성 토큰 | 자라는 작물 앞당기기 |
| 🪙 코인 | 작물 수확·주문 납품 | 밭·건물·장식 |

- Codex 사용량도 같은 방식으로 바꿔요. 서버를 켠 **뒤의** 사용량만 셉니다
- 마지막 응답 뒤 60초 동안은 모든 작물이 **2배 빨리** 자라요

## 무엇을 할 수 있나

![Claude 농부와 Codex 농부](docs/farmers.png)

- 👩‍🌾 **일꾼**: 일하는 세션마다 농부가 나와 수확하고 다시 심어요. 커밋·푸시·테스트에도 반응해요
- 🌱 **농사**: 밭을 눌러 심고, 비료 주고, 수확해요. 벌수록 농장 레벨이 올라 새 작물과 건물이 열려요
- 🏠 **건물과 주문**: 창고·공방·목장을 짓고 마을 사람들의 주문을 납품해요
- 🔨 **꾸미기**: 장식·길·울타리·물길로 농장을 꾸며요
- 🐾 **펫**: 집을 지어 입양하고, 쓰다듬어 하트를 채우면 특기가 생겨요
- 🏕️ **원정**: 펫들과 함께 던전으로 떠나요
- 🔭 **별 관측소와 유적 발굴지**: 밤하늘에서 별자리를 찾고, 땅속 유물을 파내요
- 🍂 **계절과 날씨**: 이 컴퓨터 날짜대로 계절이 바뀌고 비와 눈이 와요
- 📔 **그림일기와 업적**: 하루 동안 일한 것과 농장 소식이 일기로 남아요
- 🏘️ **마을 이웃**: 같은 네트워크의 농장을 구경하고 방명록을 남겨요 (농장 열어 두기를 켰을 때만)

브라우저를 닫아도 서버가 켜져 있으면 작물은 계속 자라요. 게임 안에서 `?` 를 누르면 단축키가 나와요.

## Claude Code 에게 이렇게 말하세요

플러그인을 설치했거나 클론한 폴더에서 말할 때 쓰는 문장이에요.

| 하고 싶은 것 | 이렇게 말하기 |
|---|---|
| 처음 설치하고 켜기 | `npx ai-farm@latest --open 을 백그라운드로 실행해서 AI Farm 띄워줘` |
| 켜져 있는지 확인 | `AI Farm 켜져 있는지 봐줘` |
| 끄기 | `AI Farm 꺼줘. kill -9 말고 정상 종료로` |
| 재시작·업데이트 | `AI Farm 재시작해줘` (npx 는 켤 때 최신 버전을 받음) |
| 로그 보기 | `AI Farm 로그 최근 거 보여줘` |
| 사용량 없이 구경 | `AI Farm 데모 모드로 띄워줘` |
| 저장 백업 | `~/.ai-farm/save.json 백업해줘` |
| 처음부터 다시 | `AI Farm 끄고 ~/.ai-farm 의 save*.json 을 모두 다른 폴더로 옮긴 다음 다시 켜줘` |

서버가 한 시간마다·매일 남기는 백업으로 되돌리는 방법은 [백업](docs/DEVELOPMENT.md#백업-되돌리기)에 있어요.

## 더 알아보기

설치하고 즐기는 데는 읽지 않아도 되는 문서예요.

- [게임 상세](docs/GAME.md): 자원 환산율, 게임 규칙, 화면 동작
- [개발 문서](docs/DEVELOPMENT.md): 코드 구조, 저장 버전, 그림 만들기
- [기여 안내](CONTRIBUTING.md) · [업데이트 노트](CHANGELOG.md)

## 라이선스

- **코드**: [BSL 1.1](LICENSE) (Business Source License) — 개인·회사 모두 내 컴퓨터나 내 서버에 깔아 쓰고, 고치고, 배포할 수 있어요. 가족·친구·동료처럼 아는 사람끼리 서버 하나를 같이 쓰는 것도 괜찮아요. 다만 불특정 다수에게 호스팅 서비스로 내놓는 것(유료든 무료든)과, 이 코드로 AI Farm 과 같은·비슷한 제품이나 서비스를 상업적으로 제공하는 것은 안 됩니다. 내 농장 구경 링크를 공개하는 건 괜찮지만, 그걸로 방문객을 회원·가입자로 끌어들이는 건 안 돼요. 각 버전은 공개된 날부터 4년이 지나면 MIT 로 풀려요
  - 0.17.0 까지 공개된 버전은 그때 붙어 있던 MIT 그대로입니다
- **그림** (`public/assets/` 의 그림, `docs/` 스크린샷): [CC BY-NC 4.0](LICENSE-ASSETS.md) — 출처를 밝히면 비영리로 자유롭게, 상업적 이용은 따로 문의
- **폰트**: Jua · Pretendard(Farm Sans) 는 SIL OFL 1.1 ([LICENSE-ASSETS.md](LICENSE-ASSETS.md))

**개인정보**: Claude Code 대화 기록(`~/.claude/projects`)과 Codex 기록(`~/.codex/sessions`)은 내 컴퓨터 안에서 사용량을 세는 데만 읽습니다. 서버는 `127.0.0.1` 에만 열리고, 기록이나 농장 저장을 밖으로 보내지 않습니다. 🏘️ **농장 열어 두기**를 켜면(기본은 꺼짐) 같은 네트워크에 구경용 창구가 따로 열리는데, 여기엔 농장 모습(코인·일지·작업 이름 없이)과 방명록만 있습니다. 바깥과의 연결은 새 버전 확인(GitHub 에서 파일 받기) 하나뿐이고 `AI_FARM_NO_UPDATE_CHECK=1` 로 끌 수 있습니다.

**상표**: AI Farm 은 Anthropic·OpenAI 와 관련 없는 비공식 프로젝트입니다. Claude 와 Claude Code 는 Anthropic 의, OpenAI 와 Codex 는 OpenAI 의 상표입니다.
