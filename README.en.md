# 🌾 AI Farm

**English** | [한국어](README.md)

An **idle farming game that grows as you use Claude Code** (and OpenAI Codex) on your own computer.
Leave the server running and it follows your Claude Code conversation logs (`~/.claude/projects/**/*.jsonl`) in real time,
turning the tokens of every new response into resources for your farm.
Using **OpenAI Codex** (CLI or desktop app) too? It also reads `~/.codex/sessions`, and Codex sends out its own farmer to the same farm.
**Regular chats on claude.ai or in the Claude app are not counted** — only Claude Code (terminal, IDE, the desktop app's Code) and Codex, which keep logs on your computer.

![AI Farm](docs/promo-poster.jpg)

| 🌸 Spring | ☀️ Summer | 🍂 Autumn | ❄️ Winter | 🌙 Winter night |
|:---:|:---:|:---:|:---:|:---:|
| ![Spring](docs/seasons/spring.jpg) | ![Summer](docs/seasons/summer.jpg) | ![Autumn](docs/seasons/autumn.jpg) | ![Winter](docs/seasons/winter.jpg) | ![Winter night](docs/seasons/winter-night.jpg) |

Seasons follow your computer's date (a wishing well can change them for an hour), and lights come on in the evening.
The game screen is in English when your browser language isn't Korean (switch with the 🌐 button).

## Install with Claude Code

Tell Claude Code this, and it will read this README, check your setup, start the farm, open your browser and tell you how to start it next time:

```
Read the README at github.com/kyus/ai-farm and install it as it says
```

Just want it running fast: `Run npx ai-farm@latest --open in the background to start AI Farm`

**If you're Claude Code installing from this README**, follow these steps:

1. Check `node -v` is 20 or newer. If not, tell the user to update Node and stop (no `npm install` needed)
2. Check whether it's already running: if `curl -s http://localhost:4317/api/health` returns `{"app":"ai-farm",...}`, don't start another one — just open it in the browser
3. Start it in the background (it's a long-running server; running it in the foreground blocks the session):
   `mkdir -p ~/.ai-farm && nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &`
4. After a few seconds read `~/.ai-farm/server.log`. `🌾 AI Farm → http://localhost:4317` means success (the first npx run can take 10+ seconds to download).
   `포트 4317 가 이미 사용 중` means the port is busy: check it as in step 2, otherwise retry with `PORT=4318`
5. Tell the user: using Claude Code brings in resources and each working session sends out a farmer · only usage **after** the server started counts ·
   click the farm tab once to enable sound effects · stop it with `kill $(lsof -ti tcp:4317)` (or "stop the farm")
6. Suggest the plugin — the user types two lines themselves: `/plugin marketplace add kyus/ai-farm` → `/plugin install ai-farm@ai-farm` (don't copy files into their settings folder).
   If they skip it, **tell them how to start it next time** (the `💡 다음에 켤 때:` lines in the log, and [Next time you start it](#next-time-you-start-it) below)

Or run it yourself in a terminal (no clone needed, always the latest version):

```bash
npx ai-farm@latest --open
```

To hack on the code, clone the repo and run `npm run open`.

- Requires **Node.js 20+**. No `npm install` — there are no dependencies.
- Only usage **after** the server starts is counted.
- When the server restarts with a new version, the village chief tells any open farm tab what changed ([release notes](CHANGELOG.en.md)) and suggests a reload; if the tab was closed during the update, the news shows once the next time you open the farm. Click the version next to the title to see them again.
- Once a day the server keeps a backup, `~/.ai-farm/save.day-YYYY-MM-DD.json` (last 7 days). To undo a mistake, stop the server and copy that file over `save.json`.
- Your farm is saved in `~/.ai-farm/save.json` (the same file however you start it; change the folder with `AI_FARM_HOME`).
- Just want to look around without Claude? `npm run demo` (port 4318, separate save).

### Next time you start it

**A new Claude Code session does not remember AI Farm.** Without the plugin, "start the farm" alone won't tell it what to start.

| Your setup | Where | Say |
|---|---|---|
| Plugin installed (recommended, below) | Any folder, any session | "start the farm" / "stop the farm" / "is the farm running?" |
| You've been using npx | Any folder, any session | "Run npx ai-farm@latest --open in the background to start AI Farm" (or, as the first time, "Read the README at github.com/kyus/ai-farm and start it") |
| You cloned the repo | A session opened **in the clone** | "start the farm" (the folder's `CLAUDE.md` explains how) |
| Terminal | Anywhere | `npx ai-farm@latest --open` (stops when you close the window — ask Claude to run it in the background to keep it on) |

The server also prints this as `💡 다음에 켤 때:` ("next time") in `~/.ai-farm/server.log`.
**If you're Claude Code helping someone install AI Farm**, finish by telling them how to start it next time (or how to install the plugin).

### Claude Code plugin (optional, recommended)

With the plugin, **any folder and any session** understands "start the farm", "stop the farm" and "is the farm running?".
Type these two lines in Claude Code yourself (you approve the install by typing them):

```
/plugin marketplace add kyus/ai-farm
/plugin install ai-farm@ai-farm
```

Search in `/plugin` only looks inside marketplaces you've added. AI Farm isn't in the official directory, so add its marketplace with the first line.
From a terminal, one line: `claude plugin install ai-farm --marketplace kyus/ai-farm`

- **You don't need anything else first.** On a computer that has never run AI Farm, install the plugin and say "start the farm":
  it checks Node, downloads and starts the farm in the background with npx, opens your browser and gives a short first-time intro.
- The plugin contains a single skill (`farm`) that only knows how to start, stop and check the server — no game code.
- "Start" never launches a second copy: if the farm is already running it just opens it in your browser.
- Uninstall: `/plugin uninstall ai-farm@ai-farm`

### Start / stop by hand (macOS · Linux)

```bash
mkdir -p ~/.ai-farm
nohup npx --yes ai-farm@latest --open > ~/.ai-farm/server.log 2>&1 &        # start in the background
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4317               # 200 = running, 000 = stopped
kill $(lsof -ti tcp:4317)                                                     # stop (saves first)
```

Don't use `kill -9` (you'd lose up to 10 seconds of progress), and avoid broad patterns like `pkill node`.
On Windows (PowerShell): `Start-Process -WindowStyle Hidden npx -ArgumentList '--yes','ai-farm@latest','--open'`.
If you run Claude Code or Codex **inside WSL**, start the farm inside WSL too (the logs live in the WSL home) and open `http://localhost:4317` from Windows.
Cloud runs (Claude Code on the web, Codex cloud tasks) leave no logs on your computer, so they aren't counted.

## Resources: Claude · Codex usage → farm

| Resource | From | Rate |
|---|---|---|
| ☀️ Sunlight | Output tokens | 1 per 25 tokens (+20%/Lv sun greenhouses) |
| 💧 Water | Cache-read + input tokens + tool calls | 1 per 4,000 cache / 200 input tokens, 0.5 per tool call (+5% per 🌊 stream tile connected to the pond) — rain adds more |
| 🧪 Fertilizer | Cache-creation tokens | 1 per 8,000 tokens |
| 🪙 Coins | Selling crops | Each crop's price |

Codex usage converts the same way (input minus cached, cached, cache-write and output tokens). The panel, feed, diary and daily recap
show Claude and Codex separately, and a Codex session's farmer has a navy body with a mint `>_` screen face.

For 60 seconds after each Claude or Codex response, every crop grows **twice as fast**.

## Playing

- **Plant, fertilize, harvest**: click an empty plot to plant the selected seed (💧 + ☀️), a growing plot to fertilize it, a ripe plot to harvest.
  Lifetime earnings raise your **farm level** — it never ends — unlocking crops from 🥕 to 🫐, decorations, workshops and a travelling merchant.
- **In-season crops**: each season two crops are in season and sell for **×1.5** (spring 🍓🍅, summer 🍉🫐, autumn 🎃🌽, winter 🥕🍓), marked on their seed slots.
- **Workers**: every Claude Code or Codex session that's working sends a farmer out to harvest and replant for you.

  ![Claude farmers and Codex farmers](docs/farmers.png)

  Claude farmers (left) are orange with two eyes; Codex farmers (right) are navy with a mint `>_` screen face and a mint name tag.
  The worker cards at the top left show the same face badge.
  Each card and name tag shows the **session name** in bold with the project folder in small print below it: the `/rename` name or auto title in Claude Code, the thread name in Codex (`~/.codex/session_index.jsonl`), or the start of the request.
  With no session name, only the folder is shown. Name tags are cut at 18 characters; hover a farmer to see the full name. When sharing your screen, **🙈 Hide names** under the cards shows farmers as "Claude 1" and hides session and project names in the drawer, live feed, log, recap and diary too.
  When a session finishes its work, the farmer heads home with an 8-bit victory jingle.
  Commits, pushes and tests set off fireworks, sparkles or rain clouds, and while a session checks the screen in a browser
  (Chrome DevTools, Claude in Chrome, Playwright…) its farmer shows a 🖥️ above their head.
- **No shop** — everything happens where it belongs: click a 🔒 locked plot to expand the field, click the 🏠 farmhouse for the auto-harvester and auto-planter, and buy things you place (field sections, solar, sprinklers, streams) in 🔨 Decorate.
- **Fences** — in the 🧱 Fences tab of 🔨 Decorate, paint wooden, white picket, stone wall or hedge fences along the bottom edges of tiles (10🪙 a piece) add 🚪 gates, and remove pieces with the fence eraser. Workers and animals only pass through gates; edges that would cut off the fields or the stall are refused.
  Things you place (new fields of 4×4, up to 10, and sun greenhouses) are bought from their slot in 🔨 Decorate, and you level the barn and town hall by clicking them on the map — so everything works with the side panel closed.
  Sun greenhouses, barn and town hall level up without a cap — they just get pricier.
- **🌊 Streams** (0.8.0, replacing the reservoir upgrade): paint water with the stream brush in 🔨 Decorate → Tools. Each tile connected to the pond adds +5% 💧 collection. Erasing gives the tile back for free. Only stepping stones go on water; workers and pets cross there. Old reservoir levels turn into 4 stream tiles each, laid out from the pond the first time you open the farm
- **Buildings**: a barn stores crops and opens an order board for villagers (each order pays coins, or the same value in ☀️ Morning Sun, 💧 Real Dew or 🧪 Vita 600 — picked at random, favouring what you're short on); a town hall keeps crops growing while the server is off and boosts order rewards. With the side panel closed, clicking the order board or the barn pops up just the barn & orders window beside it.
  Workshops turn barn stock into pricier goods — jam, cheese (from the cow pen's milk) and bread. Click a workshop to see what it's making. Pause one (⏸) to let its ingredients pile up in the barn.
- **Cow pens and coops**: click one to expand just that building — each level makes it 25% faster, and it gets a new look at Lv.3 and Lv.6.
  Chicks follow their mother hen around expanded coops. Hover a pen or coop to see its level, with a bouncing ⬆ when you can afford the next one.
- **No stand-in crops**: if a plot can't afford its crop (☀️ / 💧), it waits empty instead of planting something cheaper; the next-goal line tells you how many plots are waiting.
- **Decorate**: buy and drag decorations, paint paths, clear the forest, flip and resize trees.
  Clicking a slot or its Buy button (a new field, a sun greenhouse, a decoration or building) only picks the item up, with its price shown. You pay when you click where it goes, and Esc puts it back unpaid. Anything that costs more than half your coins asks first. Nothing can be sold back.
  Things you own but haven't placed wait in the **📦 To place** tab, and a reminder bubble appears by the 🔨 button.
- **Travelling merchant** (farm Lv.12+): drops by every few hours and **waits until you actually look at the farm** (up to 12 hours),
  then stays 40 minutes from that moment. While the tab is in the background its title reads "🛒 Merchant here"; a 🛒 strip in the header shows the time left.
- **Pets**: place a house to adopt a dog, cat, rabbit and more. Pat them, give treats, collect gifts; at 5 hearts each species gains a skill.
  Dogs sleep inside their doghouse at night, and cats nap on rooftops.
- **Picture diary & achievements**: a daily crayon picture diary of your farm and your Claude work, plus 30 achievements and a pet book of all 18 pets (ones you haven't adopted show greyed out, with how to get them) — when one unlocks you pick its reward: coins 🪙, Morning Sun ☀️, Real Dew 💧 or Vita 600 🧪 of the same value, with what you're short on listed first. Claude and Codex are counted separately.
- **Seasons & weather**: spring blossoms, autumn leaves, winter snow and snowmen; rainy days fill your water.
- **Idle**: the game runs on the server, so crops keep growing with the browser closed, and for up to 12 hours (more with a town hall) while the server is off.
- **Keys**: E decorate, H harvest all, P side panel, D diary, M music, number keys pick seeds, ? lists them all. 🔔 toggles sound effects, 🎵 the background music.

You don't need these to install or play, but the full [game rules](docs/GAME.md) and [code structure](docs/DEVELOPMENT.md) are written up in Korean.

## License

- **Code**: [BSL 1.1](LICENSE) (Business Source License) — use, modify and redistribute it freely, including running it on your own machines or servers, personally or at work, and sharing one server among people you know (family, friends, coworkers). Offering it to the general public as a hosted service (paid or free), or as a commercial product or service with the same or similar functionality, is not permitted. Sharing a link to your own farm for visitors is fine, but not as a way to draw visitors in as users or members of a service. Each version becomes MIT four years after its release
  - Versions up to 0.17.0 remain under the MIT license they were released with
- **Art** (images in `public/assets/`, screenshots in `docs/`): [CC BY-NC 4.0](LICENSE-ASSETS.md) — free for non-commercial use with credit; ask for commercial use
- **Fonts**: Jua and Pretendard (renamed Farm Sans) under the SIL OFL 1.1 ([LICENSE-ASSETS.md](LICENSE-ASSETS.md))

**Privacy**: Claude Code logs (`~/.claude/projects`) and Codex logs (`~/.codex/sessions`) are read only on your computer, to count usage (token counts and project folder names).
The server listens on `127.0.0.1` only and never sends your logs or farm save anywhere.
Its only outside connection is the update check: every 30 minutes it reads the latest version number from npm and the release notes from GitHub.
When a new version is out, `⬆️ vNEW` appears next to the title. If you started the farm with npx, **Update now** downloads it, saves and restarts (if the download fails, your farm keeps running; if the new version doesn't start, it goes back to the current one and the village chief tells you — that version isn't offered again). If you cloned the repo, run `git pull` and restart.
Set `AI_FARM_NO_UPDATE_CHECK=1` to turn the check off.

**Trademarks**: AI Farm is an unofficial project, not affiliated with Anthropic or OpenAI. Claude and Claude Code are trademarks of Anthropic; OpenAI and Codex are trademarks of OpenAI.
