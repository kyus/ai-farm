# Release notes

**English** | [한국어](CHANGELOG.md)

What changed in each version, in plain words. When the server restarts with a new version, the village chief
brings the news to any open farm tab, listing what changed since the version that tab is showing (the `-` lines below, as written).

<!-- How to write: one '- ' line per change under '## version — date'. Shown on screen as-is, so keep it short and put the big things first.
     Write the same version section in the Korean CHANGELOG.md too -->

## 0.7.1 — 2026-12-08

- Decorations bought with 'Buy' stay in your hand after placing — each click on the map buys and places one more (Esc to stop)
- Decorations you already own get a '+' next to '📍' to buy one more for later
- When there aren't enough resources for a plot's crop, it now stays empty until there are, instead of getting a cheaper crop like carrots (🤖 auto-pick plots too)
- Workshops (cheese, jam, bakery) can be ⏸ paused from their card — ingredients like milk pile up in the barn meanwhile, and a ⏸ badge shows above the workshop on the map
- Click a 🐄 cow pen or 🐔 chicken coop to ⬆ expand that building — each level makes its milk or fertilizer 25% faster
- Expanded pens and coops get a cuter look at Lv.3 and Lv.6, and chicks follow their mother hen around expanded coops
- The next-goal line now points out expanding, and tells you when plots are waiting for resources. Hovering a pen or coop shows its level, with ⬆ when you can afford to expand it
- Sunflower beds no longer float toward the back of their tile
- 🔆 Solar panels are now 🪴 sun greenhouses that fit the farm's art style (same ☀️ +20%/Lv; three looks: plain, open roof vent, ivy)
- In winter, snow on the three workshop roofs now follows the tiles exactly (trim and chimneys stay clear)
- Clicking the order board now makes the board bounce, and if the orders are already in view only the order cards wiggle (the panel opens and glows only when it was closed or scrolled away). The panel no longer turns see-through for a moment

## 0.7.0 — 2026-12-08

- 👴 New farmers get a walkthrough from the village chief: plant, grow, then harvest
- 🎯 Above the seed bar, one thing worth doing next (deliver, harvest, plant, something new to buy, or coins left to the next level)
- 🐾 Pets and chickens walk around decorations instead of pacing one strip in tight spots
- 🏷️ Hover a farmer to see the full session name when its tag is cut short
- 🙈 Hide names now also hides project names in push toasts and the work feed
- 🔌 Plugin: "update the farm" fetches the new version and restarts (with git pull for cloned repos)

## 0.6.2 — 2026-12-08

- 🎁 Tooltips now show when you hover the next-level preview beside your level and the badge on the Decorate button

## 0.6.1 — 2026-12-08

- ⬆️ When a new version is out, it shows next to the title; if you use npx, one click on Update now downloads it and restarts the farm (cloned repos get a git pull hint)
- 🏷️ Name tags and worker cards show the session name, with the project name in small print below, so you can tell farmers apart
- 🔄 After the server restarts with a new version, a refresh always loads the new screen
- 🐱 Fixed pets such as cats twitching in place in tight spots instead of walking away
- 🙈 "Hide names" under the worker cards: while you share your screen, farmers show as "Claude 1" and session and project names are hidden in the drawer, live feed, log, recap and diary too
- 🧱 Fixed a rare bug where every object vanished from the map and zoom and pan stopped working (a drawing error no longer freezes the screen)
- 🌇 Dusk (around 6 PM) and dawn no longer look hazy; the farm glows in clear sunset colors
- 🐔 Chickens no longer walk through decorations and fields
- 🤖 The demo now includes a Codex farmer
- 📐 Fixed the seed bar overlapping the open panel in narrow windows, and the sound tip covering the panel
- 🏷️ Name tags step aside instead of overlapping when farmers stand close
- 🔨 In narrow windows the decorate tabs fade at the edge when there are more, and scroll with the wheel
- ⚡ A refresh downloads only the files that changed

## 0.6.0 — 2026-12-08

- 🏷️ Several sessions in the same folder are now told apart by their session name: the /rename name or auto title in Claude Code, the thread name in Codex (or the start of the request)

## 0.5.2 — 2026-12-08

- 🔨 The Done button stays inside the decorate bar in narrow windows or with the right panel open
- 🖥️ The seed bar, bottom help line and decorate tip sit centered over the map, clear of the right panel, the Decorate button and the worker cards

## 0.5.1 — 2026-12-07

- 🖥️ The storage and orders panel on the right and the decorate tip no longer hide under the top bar; they start level with the worker cards on the left

## 0.5.0 — 2026-12-07

- 🛒 Things you buy go straight into your hands: buy a field, solar panel, decoration or building and just click where it goes
- 📦 A new "To place" tab in Decorate lists everything you own but haven't placed, with a reminder by the Decorate button
- 🏛️ Build the barn and town hall straight from the shop
- 🧳 The traveling merchant waits until you actually look at the farm (up to 12 hours); the greeting steps aside to a strip after 10 seconds
- 📜 The worker drawer opens beside the worker cards on the left, so you can deliver orders and sell with it open
- 🖥️ The top bar stays on one line in narrow windows, and a tip under 🔔 tells you when sound is locked
- 📜 When a new version arrives, the village chief tells you what changed
- 🔔 Notices no longer pile up — they show one at a time
- 💾 Your farm is backed up once a day (last 7 days, to undo mistakes)

## 0.4.0 — 2026-12-07

- 🤖 OpenAI Codex support: Codex sends out its own navy farmer with a `>_` face to the same farm
- 📊 Claude and Codex replies and tokens are counted separately in the panel, log and picture diary
- 🏷️ Claude and Codex face badges on the worker cards at the top left

## 0.3.0 — 2026-12-07

- 🖥️ While a session checks the screen in a browser, its farmer shows a 🖥️ above their head
- 📔 Browser checks are counted in the work log and picture diary

## 0.2.0 — 2026-12-07

- 🏷️ The current version shows next to the title, with 🆕 when the server restarts with a new one
- 🔔 An 8-bit victory jingle when Claude finishes its work (even with the farm tab in the background)
- 🏭 Click a workshop or the cow pen for a card showing what it makes and how it's doing

## 0.1.0 — 2026-12-04

- 🌾 First release: an idle farm that grows as you use Claude Code — crops, workers, decorating, pets, a traveling merchant, seasons, a picture diary and achievements
