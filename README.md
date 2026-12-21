# Social Spacellor

A cozy 2.5D browser game made as a personal gift for someone studying to become a Finnish-style social services professional (*sosionomi*). You are an interstellar social worker — a **spacellor** — flying between six very different planets, helping alien clients with their lives, writing respectful biopsychosocial records, and trying to keep the galaxy from falling into war.

> **Learning & entertainment only.** Social Spacellor is not professional advice, diagnosis, or a substitute for supervised social-work practice. All clients, planets, species and institutions are fictional. Case content is awaiting human review by a social work student — see [`CONTENT_REVIEW.md`](CONTENT_REVIEW.md).

## Run locally

No build step and no dependencies. Because the game uses ES modules and loads JSON data files, serve this folder over HTTP:

**Option 1 — Python (already installed on most machines):**

```bash
python -m http.server 8080
```

Then open <http://localhost:8080>.

**Option 2 — Node (zero dependencies):**

```bash
node scripts/serve.mjs
```

Then open <http://localhost:8080>.

**Option 3 — Windows:** double-click `start-game.bat`. It starts Python (or Node) on port 8080 and opens the browser.

> Opening `index.html` directly with `file://` is blocked by browser security for ES modules and local JSON. The page detects this and shows the two commands above instead. Everything else runs offline once the page has loaded; no network connection is needed while playing.

### Play on another laptop (no files to move)

**Option A — same Wi-Fi, hosted from this laptop (fastest):**

1. On this laptop, in the project folder, run `python -m http.server 8080` (or `node scripts/serve.mjs`, which now binds all interfaces and prints the address to use).
2. Find this laptop's Wi-Fi IPv4 address: run `ipconfig` and look under the wireless adapter for `IPv4 Address` (for example `192.168.1.42`).
3. On the other laptop, open `http://192.168.1.42:8080` (use your actual address and port).
4. Keep this laptop awake with the terminal open while playing. On first run Windows may ask whether to allow Python/Node through the firewall — allow it for **Private networks**. Both laptops must be on the same Wi-Fi without "AP/client isolation" (some guest networks block device-to-device traffic).

**Option B — GitHub Pages (no laptop needs to stay on):**

1. Open <https://github.com/p0vdev/Social_Spacellor/settings/pages> once.
2. Under **Build and deployment**, choose **Deploy from a branch** → branch **`main`** → folder **`/ (root)`** → **Save**. The repo already includes `.nojekyll` so all files are served as-is.
3. After about a minute the game is available to both laptops at **https://p0vdev.github.io/Social_Spacellor/** — no files to copy and no local server needed.

**Saves are per browser, not synced.** Each laptop has its own `localStorage` progress. To move a commission between them, open **Options → Export save (.json)** on one laptop and **Import save file** on the other (title screen or Options). Exporting before switching laptops is recommended.

**Option C — copy the folder:** Copy the whole project folder (USB, OneDrive, etc.) and double-click `start-game.bat` on the other laptop; it still needs Python or Node installed there. That is only necessary if you want an offline copy on that laptop.

## Features

- **Creature & ship creator** — Spore-style layered 2D SVG parts: 4 body shapes, 5 limb styles, 5 base eye styles, 6 mouths, 7 patterns, clothes, accessories, 3 skin colours and 8 palettes, size/stretch sliders, plus 6 ship hulls, 9 paints and 6 hull parts. Pick your name, species name and the 7 roles you want.
- **Six hand-written planets** — Väinölä (sauna republic), Kryllos (hive mind), Thalassar (psychic ocean), Ferrosol (forge guilds), Epoch (time anomalies), Prismara (shapeshifting trade hub), each with its own culture, politics, dispute, leader, palette, species and layered horizon art.
- **30 clients, 91 sessions, 409 dialogue nodes, 1,528 response options** — every client has a three-session story arc (Orrin Slateback on Ferrosol has four), hidden trust / needs / risk / motivation / resources, persistent flags, branching text variants and conditional options. Every planet also has a political leader case that can calm or escalate interplanetary tension.
- **Seven roles, mixable** — family counselling, couples counselling, individual counselling, art-based help, rehabilitation, service guidance, and school counselling (*kuraattori*). Enable any combination in the creator or Options.
- **Smart device** — Home (ziki, requests, booked appointments, summit), Calendar, Inbox, Records, Shop, and Academy (quiz + glossary). Book offered appointment slots, re-read the previous record before meeting a returning client, and get reminders of what is still missing.
- **Appointments matter** — meetings must be booked and attended at the exact Galactic Standard hour, on the client's planet. Missing one lowers trust and reputation, raises risk, and sends a rescheduling message with new times. Double-booking is allowed but warned against: starting one marks the other as missed. Travelling takes one hour, waiting advances the clock, and ending the day asks before skipping booked appointments.
- **Branching casework dialogue** — 3–5 responses per step, a few clearly poor options, most reasonable and situational. The best choice depends on the client's wishes, developmental stage, needs, prevention level and biopsychosocial situation. Each option shows a method tag and an educational explanation in the debrief.
- **Biopsychosocial paper record** — Biological, Psychological and Social sections built from 148 pick-list chips (observations, assessed needs, protective factors, risks, planned support measures) plus free-text **Ideas** (saved, never scored). The game scores picks against the session's real content, lists missed and less-supported picks, and gives feedback. No diagnoses. Drafts autosave, and saved records can be re-read any time.
- **Debrief after every session** — narrative outcome, conversation and record scores, ziki breakdown, relationship shifts (trust, risk, etc.), what went well, alternative paths, named method, theory, and record feedback.
- **"Let me do this for you"** — a long-nosed borzoi runs across the screen with a goofy WebAudio gallop melody and completes the task for you at a lower score. Available in the creator, Home scheduling (auto-books pending requests), quiz questions (0 ziki, streak reset), dialogue (auto-completes at 50% effect strength and caps conversation score at 45%) and the documentation paper (caps record score at 45%).
- **156-question theory quiz & 82-term glossary** — ten categories (biopsychosocial model, prevention levels, client-centred work, empowerment, ethics and values, crisis work, intervention methods, service systems, recording and documentation, key terms), 10-question or quick-5 rounds, explanations, streaks, ziki rewards, practice mode from the title screen.
- **Ziki economy & cosmetics shop** — earn ziki from careful conversations, good records, follow-up bonuses and quiz answers; spend it on 25 cosmetic items across eyes, patterns, clothes, accessories, ship paint and ship parts. Purchases equip immediately and persist in your save.
- **Campaign, war and multiple endings** — three priority dispatches, tension and reputation meters, six brokerable planetary accords, a war branch that the game continues from, and seven endings (including *Accord of Accords*, *The Common Thread*, *Fragile Orbit*, *Ashes and Aid* and *The Long Night*).
- **Save/load** — autosaves to `localStorage`; export and import saves as JSON from the title screen or Options. Reloading mid-meeting, mid-record or mid-dispatch resumes safely.
- **Options** — roles, music volume, SFX volume, text speed (slow/normal/fast/instant), reduce motion.
- **Procedural everything** — SVG creatures, leaders, ships, planets and ridges; Canvas 2D parallax starfield; CSS layered 2.5D scenes; WebAudio ambient music, SFX and borzoi melody. No external assets, no runtime AI, no network while playing.

## How to play

1. **Start a commission** on the title screen (or continue an existing save). Name your spacellor, build a creature and ship, and choose your roles. "Surprise me" or "Let me do this for you" can generate a look for you.
2. On a new commission, the **smart device** opens on Home. Six clients (one per planet) have sent appointment requests with three offered times each.
3. **Book a slot that you can keep.** Close the device, open the **Galaxy map**, pick the client's planet and travel there (1 hour). You can also wait hour by hour or end the day from the map or planet view.
4. When the clock reaches the booked day and hour **and you are on the client's planet**, Home (or the planet's client card) shows **Start session now**.
5. **Talk to the client.** Choose responses; read the room. The top-right button lets the borzoi take over if you want to see him run.
6. **Write the biopsychosocial record.** Toggle the chips that genuinely fit what happened, add free-text Ideas, and submit. Use the record feedback after submitting to see what you caught and what you missed.
7. **Read the debrief**, then continue. New follow-up requests, dispatches, clients and political events arrive as your caseload grows.
8. After at least 6 completed sessions and Day 4, the **Prismara Summit** opens (Home banner or HUD button). Your intervention and the accords you brokered determine your ending. You can keep exploring and meeting clients afterwards.
9. Spend ziki in the **Shop** tab, study in **Academy**, and re-read records in **Records** whenever you like.
10. In **Options**, switch roles on or off, adjust volumes / text speed / motion, export your save, import another, or return to the title.

### Tips

- Put follow-up time in your calendar: ending the day with today's booked appointment still waiting triggers a confirmation and counts as missed if you go ahead.
- The record pick-lists have **less-supported** picks that cost half a point. Only tick what the conversation actually showed.
- Every client's first session affects how they speak and which options exist in later sessions — there is no single magic phrase.
- If the galaxy is tense, a calming leader case, a quiet listening round and the Midnight Signal's accord option all pull it back. Aggressive dispatches and summit choices can push it over the war threshold.
- Press **Esc** to close the device, Options, Academy or a modal where dismissal is allowed. Dispatch choices, document submission and endings require an explicit choice.

## Roles in the game

| Role | Focus | Typical methods named in game |
|---|---|---|
| Family counselling | Whole-family meetings, parenting, conflict, network work | Network meeting, solution-focused questions, family mediation, psychoeducation |
| Couples counselling | Communication, caregiving, jealousy, separation | Imago dialogue, emotionally focused listening, relational reframing |
| Individual counselling | Identity, grief, motivation, crisis, life transitions | Motivational interviewing, solution-focused brief work, psychoeducation, safety planning |
| Art-based help | Drawing, music, making and metaphor when words are not enough | Expressive drawing, metaphor/card work, narrative externalisation |
| Rehabilitation | Everyday functioning, substance-use recovery, return to work/study | Motivational interviewing, harm reduction, functional assessment, relapse prevention |
| Service guidance | Benefits, housing, records, coordination, advocacy | Service coordination, advocacy, network mapping, warm handovers |
| School counselling (*kuraattori*) | Belonging, attendance, safety, study stress, pupil welfare | Pupil welfare meeting, solution-focused conversations, home–school coordination |

The political leader cases sit under **service guidance** on Väinölä, Kryllos, Thalassar and Prismara, and under **individual counselling** on Ferrosol (Brenna Kol) and Epoch (Kaelith Orr). Every role has enough clients to reach the summit solo (tested in `scripts/test-content.mjs`).

## Project docs

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — folder structure, schemas, rules, module notes and implementation details
- [`ROADMAP.md`](ROADMAP.md) — living done / next / ideas list
- [`CONTENT_REVIEW.md`](CONTENT_REVIEW.md) — professional-accuracy checklist, per-planet human-review tracker and reviewer notes

## Developer checks

All require only Node (v18+; tested on Node 26):

```bash
node scripts/build-index.mjs     # regenerate data/cases/index.json from planet folders
node scripts/build-quiz.mjs      # merge data/quiz_parts/*.json → data/quiz.json
node scripts/validate-data.mjs   # schemas, links, flags, documentation IDs, quiz, endings, cosmetics
node scripts/test-core.mjs       # 26 pure-rule tests
node scripts/test-content.mjs    # every role solo + all 91 real sessions through the engine
```

Current results: validator passes with 0 errors / 0 warnings; 26/26 core tests pass; content simulation completes 7/7 solo-role campaigns and 91/91 sessions across 30 clients, with all six leader accords and the Accord of Accords ending reachable.

### Adding content

- **A new client:** add `data/cases/<planetId>/<nn>_<clientId>.json` following the schema in `ARCHITECTURE.md`, then run `node scripts/build-index.mjs` and `node scripts/validate-data.mjs`. New clients unlock automatically in later waves.
- **A new planet:** add an entry to `data/planets.json` (including `map.x`/`map.y` and palette), add a folder of five client files, and add a quiz batch if desired. Run `build-index`, `build-quiz`, and validate.
- **More quiz questions:** add questions to `data/quiz_parts/<planet>.json` (or a new part file), then run `node scripts/build-quiz.mjs`. Questions must use one of the ten category names, four options, an `answer` index 0–3 and an explanation.
- **More glossary terms:** edit `data/glossary.json`.
- **New cosmetics:** add an item to `data/cosmetics.json` whose `value` is renderable by `src/art.js` (or extend the renderer and the allowed-values list in `scripts/validate-data.mjs`).
- **Campaign changes:** edit thresholds, events, summit options and endings in `data/campaign.json`; keep a peaceful catch-all and a war catch-all ending.

### Automated + manual testing notes

- `scripts/test-core.mjs` covers conditions, hidden-variable clamping, save/import round-trips, unlock waves, request creation, deterministic offers, booking, stale offers, missed appointments, double-booking, travel-time interactions, dialogue traversal, text/option variants, persistent flags, borzoi caps, documentation scoring, rewards, session completion, campaign dispatches, war declaration, all ending paths and summit rewards.
- `scripts/test-content.mjs` drives the real data through the engine. It found and helped fix one greedy best-path score of 94% (the assertion is now ≥85% for a greedy heuristic; full expected records still score 100%).
- During the build, browser smoke tests were run with Chromium at 1440×900 and 800×618: title, creator, borzoi overlay, game shell, map travel, device Home booking, calendar, records paper, shop purchase, quiz answering + borzoi, glossary search, meeting dialogue + resume after reload, documentation scoring, debrief, dispatch choices, war modal, summit, ending screen, Options, Academy practice overlay and JSON import/export.

## Project structure (short)

```
index.html, style.css, start-game.bat
styles/        base, shell, device, overlays CSS
src/           core rules + state/data/art/audio + UI modules (vanilla ES modules)
data/          planets, roles, 30 cases, documentation bank, campaign, cosmetics, quiz, glossary
scripts/       zero-dependency static server, data builders, validator, tests
```

## Credits & disclaimer

Created as a personal gift. Code, data, art and sound are original and procedurally generated; no copyrighted assets are used. The social-work content is written for reflection and learning, not as clinical or professional guidance. Please have a social work student or professional review the cases using `CONTENT_REVIEW.md` before sharing widely.
