# 🌾 Project_AI_Farm

로컬에서 Claude Code 를 쓸수록 자원이 쌓이는 **방치형 농장 게임**.
서버를 켜두면 `~/.claude/projects/**/*.jsonl` (Claude Code 대화 기록)을 실시간으로 추적해서,
새 응답이 생길 때마다 토큰 사용량을 자원으로 바꿔 농장에 넣어줍니다.

## 실행

```bash
npm start          # http://localhost:4317
npm run demo       # Claude 없이 가짜 사용량으로 테스트 (별도 세이브)
PORT=5000 npm start
```

Node.js 20 이상이면 되고, 설치할 의존성은 없습니다.

## 자원: Claude 사용량 환산

| 자원 | 출처 | 환산 |
|---|---|---|
| ☀️ 햇빛 | 출력 토큰 | 40토큰당 1 (태양광 패널 +20%/Lv) |
| 💧 물 | 캐시 읽기 토큰 + 입력 토큰 + 도구 사용 | 캐시 4,000토큰당 1 · 입력 200토큰당 1 · 도구 1회당 0.5 (저수지 +20%/Lv) |
| 🧪 비료 | 캐시 생성 토큰 | 8,000토큰당 1 |
| 🪙 코인 | 작물 수확 | 작물별 판매가 |

- **비 오는 날**: 30분 단위로 약 20% 확률로 비가 옵니다. 비가 오는 동안 💧 물이 초당 0.15씩 모입니다(저수지 +20%/Lv). 모닥불은 꺼지고 연기만 납니다.
- **Claude 부스트**: 마지막 Claude 응답 후 60초 동안 모든 작물이 **2배 속도**로 자랍니다.
- **집계 범위**: 서버를 켠 시점 이후의 사용량만 셉니다. 켜기 전 기록은 세지 않아요.
- 한 응답이 기록 파일에 여러 줄로 남기 때문에 `message.id` 기준으로 한 번만 셉니다. 서브에이전트 기록도 포함됩니다.

## 플레이

- **빈 밭 클릭**: 선택한 씨앗을 심습니다 (💧 + ☀️ 소모).
- **자라는 밭 클릭**: 🧪 비료로 남은 성장을 50% 앞당깁니다.
- **다 자란 밭 클릭**: 수확해서 🪙 코인을 얻습니다.
- 누적 수익으로 **농장 레벨**이 올라 새 작물(🥕 → 🍅 → 🌽 → 🍓 → 🎃 → 🍉)이 열립니다.
- 상점: 밭 확장, 스프링클러(성장 속도), 태양광 패널·저수지(수집량), 자동 수확기, 자동 파종기.
- **방치**: 게임은 서버에서 돌아가므로 브라우저를 닫아도 작물이 자랍니다. 서버를 꺼둔 시간도
  최대 12시간까지 부스트 없이 성장한 것으로 계산합니다.

## 화면

외곽선이 또렷한 카툰풍 **아이소메트릭 벡터(SVG) 그래픽**입니다. 에셋은 모두 생성 스크립트로 만들며, 화면 배율에 맞춰 래스터화해 그립니다.

- 반목조 농가(굴뚝 연기), 돌벽 창고, 돌바닥 광장, 우물, 모닥불, 줄무늬 차양 판매대(출하 장소)
- 활엽수·침엽수·단풍나무 숲, 연못, 흙길, 울타리 친 밭(최대 4×4), Claude 로봇 허수아비
- 농부가 격자를 따라 걸어 다니며 심기·수확·비료 때 밭으로 가고, 가끔 말풍선으로 말합니다. 밤엔 집에 들어갑니다
- Claude 사용량이 들어오면 밭에 비·햇살 파티클, 부스트 중엔 흙이 젖고 허수아비 안테나가 깜빡임
- 실제 시계 기준 낮/저녁/밤 (밤엔 창문·모닥불 불빛, 반딧불), 구름 그림자, 나비
- 숫자키 1~6 으로 씨앗 선택, 밭에 마우스를 올리면 남은 시간 툴팁

## 에셋 다시 만들기

```bash
node tools/build-tiles.mjs     # 바닥 타일 → public/assets/tiles
node tools/build-sprites.mjs   # 농부·작물·아이콘 → public/assets/sprites

# 건물·나무·소품 일러스트: 생성 이미지에서 배경 제거 + 웹용 축소 (WebP/PNG)
python3 tools/extract-sprite.py 이미지.png 이름 --width 768 [--holes] [--out public/assets/props]
```

미리보기: `/assets/tiles/preview.html`, `/assets/sprites/preview.html`

## 구조

```
src/collector.js  Claude 기록 파일 tail → usage 이벤트 (2초 주기 폴링)
src/game.js       게임 규칙·밸런스(CROPS, UPGRADES, usageToResources), 저장/로드
src/server.js     HTTP + SSE(/events) + 행동 API(POST /api/action)
public/scene.js   맵 배치, 에셋 로딩·래스터화, 깊이 정렬, 농부 AI, 파티클, 낮/밤
public/assets/    tiles/ (바닥 타일), sprites/ (농부·작물·아이콘 SVG),
                  buildings/ nature/ props/ (일러스트 WebP)
tools/            build-tiles.mjs, build-sprites.mjs, extract-sprite.py — 에셋 생성·추출 스크립트
public/app.js     HUD·핫바·상점·피드, 서버 연결
data/save.json    세이브 파일 (초기화하려면 서버를 끄고 삭제)
```
