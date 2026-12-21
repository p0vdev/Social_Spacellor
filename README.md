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

- **Creature & ship creator** — Spore-style layered 2D SVG parts with clearer, readable option names: 6 body shapes, 6 limb styles, 7 base eye styles, 8 mouths, 9 patterns, 10 clothes + none, 8 accessories + none, 3 skin colours and 8 palette presets, size/stretch sliders, and 5 **placement sliders** for eye spacing, eye height, clothes sideways / up-down and clothes size. Ships have 8 hulls, 11 base paints and 8 hull parts + none. Pick your name, species name and the 7 roles you want.
- **Six hand-written planets** — Väinölä (sauna republic), Kryllos (hive mind), Thalassar (psychic ocean), Ferrosol (forge guilds), Epoch (time anomalies), Prismara (shapeshifting trade hub), each with its own culture, politics, dispute, leader, palette, species and layered horizon art.
- **30 clients, 91 sessions, 409 dialogue nodes, 1,528 response options** — every client has a three-session story arc (Orrin Slateback on Ferrosol has four), hidden trust / needs / risk / motivation / resources, persistent flags, branching text variants and conditional options. Every planet also has a political leader case that can calm or escalate interplanetary tension.
- **Seven roles, mixable** — family counselling, couples counselling, individual counselling, art-based help, rehabilitation, service guidance, and school counselling (**school counsellor**). Enable any combination in the creator or Options. The English version always says *school counsellor*; the Finnish version uses *koulukuraattori*.
- **Smart device** — Home (ziki, requests, booked appointments, summit), Calendar (7-day half-hour grid, 09:00–16:30), Inbox, Records, Shop, and Academy (quiz + glossary). Book offered slots as a **30-minute (5 exchanges)** or **60-minute (10 exchanges)** meeting, rebook a booked appointment to a different offered time, or use **"None of these times work"** to either propose your own 1–2 times (the client accepts the first valid one) or ask the client to send more suggestions later (they arrive after about an hour, with a message in the Inbox). Re-read the previous record before meeting a returning client.
- **Appointments, travel & time** — the clock runs in 30-minute steps (wait 30 min, wait 1 hour, or end the day). **Travel time depends on the route** (1.5–2.5 hours, symmetric, from `data/routes.json`), and leaving can miss every booked half-hour you pass. 60-minute meetings cannot start at 16:30. Meetings must be booked and attended at the exact day/half-hour slot, on the client's planet. Missing one lowers trust and reputation, raises risk, and sends a rescheduling message with new times. Double-booking is allowed but warned against: starting one marks the other as missed.
- **Branching casework dialogue** — 3–5 responses per step, a few clearly poor options, most reasonable and situational. The best choice depends on the client's wishes, developmental stage, needs, prevention level and biopsychosocial situation. A 30-minute meeting is exactly **5 exchanges** and a 60-minute meeting exactly **10 exchanges**: after the base 3–4-step scene, adaptive extension modules explore wishes, needs, strengths, risks, resources and next steps. Each option shows a method tag and an educational explanation in the debrief.
- **Client feedback before the record** — after the conversation closes, the client's short feedback shows their own quote, the session outcome, and 3–4 possible notes (section + category) drawn from what they mentioned, so you can write an accurate record. Then the **simpler biopsychosocial record** asks for one section at a time (Biological / Psychological / Social / Ideas tabs with live counts), uses the same 148 pick-list chips plus free-text **Ideas** (saved, never scored), and scores picks against the session's real content. No diagnoses. Drafts autosave, and saved records can be re-read any time.
- **Debrief after every session** — narrative outcome, conversation and record scores, ziki breakdown, relationship shifts (trust, risk, etc.), what went well, alternative paths, named method, theory, and record feedback.
- **"Let me do this for you"** — a long-nosed borzoi runs across the screen with the user-supplied [*Let me do this for you* track](assets/audio/let-me-do-it-for-you.mp3) (and a synthesized fallback melody), then completes the task for you at a lower score. Available in the creator, Home scheduling (auto-books pending requests), quiz questions (0 ziki, streak reset), dialogue (auto-completes at 0.5 effect strength, caps conversation score at 45%, then reports back to you with the client's quote, pre-fills part of the draft record and adds a Borzoi handover card on the paper) and the documentation paper (caps record score at 45%). In the debrief his handover appears with a **Show the report** button.
- **156-question theory quiz & 82-term glossary** — ten categories (biopsychosocial model, prevention levels, client-centred work, empowerment, ethics and values, crisis work, intervention methods, service systems, recording and documentation, key terms), 10-question or quick-5 rounds, explanations, streaks, ziki rewards, practice mode from the title screen.
- **Ziki economy & cosmetics shop** — earn ziki from careful conversations, good records, follow-up bonuses and quiz answers; spend it on 25 cosmetic items across eyes, patterns, clothes, accessories, ship paint and ship parts. Purchases equip immediately and persist in your save.
- **Campaign, war and multiple endings** — three priority dispatches, tension and reputation meters, six brokerable planetary accords, a war branch that the game continues from, and seven endings (including *Accord of Accords*, *The Common Thread*, *Fragile Orbit*, *Ashes and Aid* and *The Long Night*).
- **Save/load & v1 compatibility** — autosaves to `localStorage`; export and import saves as JSON from the title screen or Options. Reloading mid-meeting, mid-feedback, mid-record or mid-dispatch resumes safely. Saves made with the v1 game load cleanly: missing v2 fields (duration, placement sliders, request timers, handover) are filled with sensible defaults and old in-progress sessions resume without crashing.
- **Finnish / English interface** — a persistent **FI / EN toggle** sits fixed in the top-right corner on every screen. Default is English; the choice is stored globally (`social_spacellor_lang`) and is not tied to the save file, so switching language never invalidates a save. All interface text *and* content (clients, dialogue, records pick-lists, campaign, quiz, glossary, extensions, planets, roles, cosmetics) are localised, including the whole simplified record and the client feedback screen. If you switch while a blocking meeting/record/dispatch screen is open, the switch is applied as soon as that screen closes.
- **Options** — roles, music volume, SFX volume, text speed (slow/normal/fast/instant), reduce motion.
- **Procedural everything else** — SVG creatures, leaders, ships, planets and ridges; Canvas 2D parallax starfield; CSS layered 2.5D scenes; WebAudio ambient music, SFX and synthesized fallback melody. The borzoi overlay is the only external asset (the user-supplied `assets/audio/let-me-do-it-for-you.mp3`). No runtime AI and no network while playing.

## How to play

1. **Start a commission** on the title screen (or continue an existing save). Name your spacellor, build a creature and ship, and choose your roles. "Surprise me" or "Let me do this for you" can generate a look for you.
2. On a new commission, the **smart device** opens on Home. Six clients (one per planet) have sent appointment requests with three offered times each. Each request has a **30 min · 5 exchanges** / **60 min · 10 exchanges** toggle. If none of the offered times fit, choose **None of these times work** to ask for more suggestions later or propose your own times; booked appointments can be **rebooked** to another offered slot.
3. **Book a slot that you can keep.** Close the device, open the **Galaxy map**, pick the client's planet and travel there — travel takes **1.5–2.5 hours depending on the route**, shown on the Travel button. You can also **Wait 30 min**, **Wait 1 hour** or end the day.
4. When the clock reaches the booked day and half-hour **and you are on the client's planet**, Home (or the planet's client card) shows **Start session now**. A 60-minute meeting cannot start at 16:30.
5. **Talk to the client.** Choose responses; read the room. A 30-minute meeting lasts 5 exchanges and a 60-minute meeting lasts 10. The top-right **Let me do this for you** button lets the borzoi take over if you want to see him run and hear his track.
6. **Read the client's feedback.** Their quote, the session outcome and 3–4 hints of what they mentioned appear first — use them to guide your record. Then press **Write the record**.
7. **Write the biopsychosocial record** one tab at a time (Biological / Psychological / Social / Ideas). Toggle only chips that genuinely fit what happened, add free-text Ideas, and submit. The debrief shows what you caught, what you missed and what was less-supported.
8. **Read the debrief**, then continue. If the borzoi helped, his handover card includes **Show the report** to reopen the written record. New follow-up requests, dispatches, clients and political events arrive as your caseload grows.
9. After at least 6 completed sessions and Day 4, the **Prismara Summit** opens (Home banner or HUD button). Your intervention and the accords you brokered determine your ending. You can keep exploring and meeting clients afterwards.
10. Spend ziki in the **Shop** tab, study in **Academy**, and re-read records in **Records** whenever you like.
11. In **Options**, switch roles on or off, adjust volumes / text speed / motion, export your save, import another, or return to the title. Use the **FI / EN** toggle in the top-right corner at any time to switch the whole game between Finnish and English.

### Tips

- Put follow-up time in your calendar: meetings occupy their full 30 or 60 minutes. Ending the day with today's booked appointment still waiting triggers a confirmation and counts as missed if you go ahead.
- Check the **travel time** on each route before booking. A 2.5-hour journey passes five half-hour slots; any appointment booked along the way is missed.
- Use **Rebook a different time** on a booked card to move an appointment to another offered time before it happens (no penalty; it keeps the meeting length).
- If a client offers no workable times, **Ask … for more times later** refreshes their offers after about an hour, or **Suggest my own times** lets you propose one or two slots — the client accepts the first valid one.
- The client feedback screen shows 3–4 hints tied to their words, not the full answer key. Record only what the conversation supports: every chip in the record has **less-supported** picks that cost half a point, while missed key notes are simply not counted.
- Every client's first session affects how they speak and which options exist in later sessions — there is no single magic phrase.
- If the galaxy is tense, a calming leader case, a quiet listening round and the Midnight Signal's accord option all pull it back. Aggressive dispatches and summit choices can push it over the war threshold.
- Press **Esc** to close the device, Options, Academy or a modal where dismissal is allowed. Dispatch choices, document submission and endings require an explicit choice.
- Use the **FI / EN** toggle in the top-right corner to change language at any time. English uses **school counsellor**; Finnish uses **koulukuraattori**.

## Roles in the game

| Role | Focus | Typical methods named in game |
|---|---|---|
| Family counselling | Whole-family meetings, parenting, conflict, network work | Network meeting, solution-focused questions, family mediation, psychoeducation |
| Couples counselling | Communication, caregiving, jealousy, separation | Imago dialogue, emotionally focused listening, relational reframing |
| Individual counselling | Identity, grief, motivation, crisis, life transitions | Motivational interviewing, solution-focused brief work, psychoeducation, safety planning |
| Art-based help | Drawing, music, making and metaphor when words are not enough | Expressive drawing, metaphor/card work, narrative externalisation |
| Rehabilitation | Everyday functioning, substance-use recovery, return to work/study | Motivational interviewing, harm reduction, functional assessment, relapse prevention |
| Service guidance | Benefits, housing, records, coordination, advocacy | Service coordination, advocacy, network mapping, warm handovers |
| School counselling (school counsellor; FI: *koulukuraattori*) | Belonging, attendance, safety, study stress, pupil welfare | Pupil welfare meeting, solution-focused conversations, belonging-building, safety planning, home–school coordination |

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
node scripts/build-i18n.mjs      # rebuild data/i18n/fi.json (Finnish content overlay; uses a public translate endpoint at BUILD time only and reuses cached translations)
node scripts/validate-data.mjs   # schemas, links, flags, documentation IDs, quiz, endings, cosmetics, routes, extensions, English terminology
node scripts/test-core.mjs       # 38 pure-rule tests (including v2 scheduling, feedback, rebooking and v1-save compatibility)
node scripts/test-content.mjs    # every role solo + all 91 real sessions through the engine, mixing 30/60-minute meetings and borzoi skips
```

Current results: validator passes with 0 errors / 0 warnings (6 planets, 7 roles, 30 clients, 91 sessions, 409 nodes, 1,528 options, 25 cosmetics, 156 quiz questions, 82 glossary terms, 10 extension modules, 15 routes); **38/38 core tests pass**; content simulation completes 7/7 solo-role campaigns and 91/91 sessions across 30 clients (6 borzoi-assisted), with all six leader accords and the Accord of Accords ending reachable. Browser smoke tests (v2) pass at 1440×900 and 390×844 with no console errors, covering the language toggle, creator sliders/options, 60-minute/10-exchange and 30-minute/5-exchange meetings, client feedback → tabbed record → debrief, borzoi MP3/handover/report modal, rebooking, none-fit → ask-for-more-times → wait → refreshed offers, custom proposals, route travel times, Finnish/English switching while overlays are open, save persistence, and importing a v1 save.

The game itself never needs Node or a network connection during play: `data/i18n/fi.json` and the UI dictionaries are committed, and `node scripts/build-i18n.mjs` is only a maintainer tool for refreshing Finnish content after editing English data.

### Adding content

- **A new client:** add `data/cases/<planetId>/<nn>_<clientId>.json` following the schema in `ARCHITECTURE.md`, then run `node scripts/build-index.mjs` and `node scripts/validate-data.mjs`. New clients unlock automatically in later waves.
- **A new planet:** add an entry to `data/planets.json` (including `map.x`/`map.y` and palette), add a folder of five client files, a route from the new planet to every existing planet in `data/routes.json` (half-hour increments, 0.5–4 hours), and a quiz batch if desired. Run `build-index`, `build-quiz`, and validate.
- **Sessions & meeting lengths:** every session's `durationMin` must be `30` or `60`; 30-minute meetings run 5 exchanges and 60-minute meetings 10 (base 3–4 decision nodes plus adaptive nodes drawn from `data/extensions.json`). Extension texts/options may only use the placeholders `{wish}`, `{need}`, `{strength}`, `{risk}`, `{resource}`, `{help}`, `{stage}`, and option effects are bounded to ±10 on hidden values.
- **More quiz questions:** add questions to `data/quiz_parts/<planet>.json` (or a new part file), then run `node scripts/build-quiz.mjs`. Questions must use one of the ten category names, four options, an `answer` index 0–3 and an explanation.
- **More glossary terms:** edit `data/glossary.json` (English uses *school counsellor* only).
- **New cosmetics:** add an item to `data/cosmetics.json` whose `value` is renderable by `src/art.js` (or extend the renderer and the allowed-values list in `scripts/validate-data.mjs`).
- **Campaign changes:** edit thresholds, events, summit options and endings in `data/campaign.json`; keep a peaceful catch-all and a war catch-all ending.
- **Finnish translations:** wrap new UI copy in `t('English source', { placeholders })` from `src/i18n.js` and add the key to the matching `data/i18n/ui.*.fi.json` dictionary (UI dictionaries merge in order: titlesettings, shell, academy, casework, campaign). After editing English content data, run `node scripts/build-i18n.mjs` to refresh `data/i18n/fi.json` (it reuses cached translations and only translates new or suspicious strings). New creature/ship base option labels live in `src/art.js` and are translated through the creator's `t()` lookup, so add matching entries to `ui.titlesettings.fi.json`.

### Automated + manual testing notes

- `scripts/test-core.mjs` covers conditions, hidden-variable clamping, save/import round-trips (including old v1 saves and old active dialogues), unlock waves, request creation, deterministic offers, booking, stale offers, missed appointments, double-booking, half-hour time steps, 30/60-minute duration fit and ×5/×10 exchange targets, travel routes, rebooking, custom time proposals, asking for more times + timed reoffer, client feedback hints, dialogue traversal, text/option variants, persistent flags, borzoi caps, documentation scoring, rewards, session completion, campaign dispatches, war declaration, all ending paths and summit rewards.
- `scripts/test-content.mjs` drives the real data through the engine, alternating 30- and 60-minute meetings (5/10 exchanges) and including borzoi-assisted sessions. It found and helped fix one greedy best-path score of 94% (the assertion is now ≥85% for a greedy heuristic; full expected records still score 100%).
- Browser smoke tests (v2) were run with headless Chromium at 1440×900 and 390×844: title FI/EN toggle + reload persistence, creator placement sliders/new parts/localised labels, 60-minute meeting with 10 exchanges, client feedback, tabbed record, debrief, borzoi MP3 playback + handover feedback + pre-filled paper + report modal, 30-minute Finnish meeting/feedback/record/debrief, Finnish device tabs/inbox/calendar/records/shop/quiz/glossary, none-fit → ask more times → Wait 1 hour → refreshed offers, custom time proposals, rebooking, route travel times, language switching while overlays are open and with the device open, and v1 save import. No console errors were logged.

## Project structure (short)

```
index.html, style.css, start-game.bat
assets/audio/  let-me-do-it-for-you.mp3 (user-supplied borzoi track)
styles/        base, shell, device, overlays CSS
src/           core rules + state/data/art/audio + i18n/localize + feedback + UI modules (vanilla ES modules)
data/          planets, roles, routes, extensions, 30 cases, documentation bank, campaign, cosmetics, quiz, glossary
data/i18n/     fi.json content overlay + ui.*.fi.json UI dictionaries
scripts/       zero-dependency static server, data builders (index, quiz, i18n), validator, tests
```

## Credits & disclaimer

Created as a personal gift. All code, data, art and sound are original and procedurally generated, except the user-supplied borzoi track `assets/audio/let-me-do-it-for-you.mp3`, which is used here at the owner's request for personal, non-commercial use (remove or replace that file before redistributing the project publicly if you do not hold the rights to it). The social-work content is written for reflection and learning, not as clinical or professional guidance. Please have a social work student or professional review the cases using `CONTENT_REVIEW.md` before sharing widely.
