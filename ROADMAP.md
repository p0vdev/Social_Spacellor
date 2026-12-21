# Social Spacellor — Roadmap

Living document. **Done / Next / Ideas** are updated after every milestone.

## Current status: v2 complete 🎉

v1 (milestones 0 and A–K) is complete and remains playable; v2 is also complete and verified by automated checks plus desktop/mobile browser smoke tests, with v1 saves still compatible.

### v2 milestone — feature batch, localisation, feedback & borzoi handover: ✅ Done

- **Creator updates:** 6 body shapes, 6 limb styles, 7 base eye styles, 8 mouths, 9 patterns, 10 clothes + none, 8 accessories + none; 8 ship hulls, 11 base paints, 8 hull parts + none; new **Move eyes & clothes** sliders (eye spacing, eye height, clothes sideways/up-down/size) with defaults applied to creatures and old saves; base picker chips + ship preview labels are localised in Finnish.
- **Persistent FI / EN toggle:** fixed top-right on every screen, default EN, stored in `localStorage` key `social_spacellor_lang` (not tied to saves); full UI dictionaries for title/creator/settings, shell/device/shop, quiz/glossary/study, meeting/feedback/record/debrief and campaign/borzoi/main; switching while a blocking overlay is open is deferred until it closes; device re-renders on its current tab.
- **Full Finnish content:** generated `data/i18n/fi.json` (8,781 unique strings) covering roles, planets, all 30 clients/sessions/nodes/options, documentation labels, cosmetics, campaign, quiz, glossary, extensions and inbox-related content; `src/localize.js` swaps clones at runtime without touching IDs/flags. English always uses *school counsellor* (never *kuraattori*, enforced by validator); Finnish uses *koulukuraattori* while Oren Lyss's inner "Curator" stays *kuraattori*. Finnish glossary categories, school role, cosmetic names, quiz categories/difficulty and ending titles manually polished.
- **Time, durations & exchanges:** half-hour clock (`stepHours: 0.5`), 15 offered start times 09:00–16:00 (30-min meetings can use custom 16:30; 60-min cannot start 16:30), 30/60-minute selector per pending request, session data normalised (79×30 min, 12×60 min), 30 min = exactly 5 exchanges / 60 min = 10 exchanges via `data/extensions.json` (10 generic adaptive modules with client placeholders) prepended before the base closing node; completing a meeting advances the clock by its duration.
- **Travel:** `data/routes.json` with symmetric per-route durations 1.5–2.5 h (shown on map panel/Travel button, server fallback 1 h); travel can miss multiple half-hour bookings along the route; Wait 30 min / Wait 1 hour controls.
- **Scheduling choices:** 30-min calendar rows 09:00–16:30; **None of these times work?** modal with *Ask {name} for more times later* (`awaitingNewTimes`, timed reoffer after 1 h via `advanceTime` + inbox messages) and *Suggest my own times* (1–2 proposals, earliest valid accepted, conflict reporting, `custom: true`); **Rebook a different time** on booked cards (keeps duration, checks fit/conflicts); template-based inbox rendering so request/missed/more-times/custom/war/dispatch messages follow the active language.
- **Client feedback before the record:** `src/feedback.js` shows the client's quote (built from wish/service need), session outcome, and 3–4 possible record hints (section/category/ID); then the simpler tabbed record (`src/documentation.js`: Biological / Psychological / Social / Ideas, live chip counts, autosaved draft, optional Borzoi handover card).
- **Borzoi upgrades:** wider SVG stage (`0 0 620 310`) with a clearly longer snout; plays the user-supplied `assets/audio/let-me-do-it-for-you.mp3` (fade, ~7 s, **Let him finish** skip, synthesized fallback); on dialogue auto-complete he goes to feedback in borzoi mode, stores `live.borzoiHandover` with the client quote, shows the handover card in feedback/documentation, pre-fills 60% of the draft record, keeps 45% caps, and adds a debrief card with **Show the report** modal (with readable score box).
- **Save compatibility & tests:** `hydrateSave` fills v2 defaults (creature placement, request duration/awaiting/reoffer/revision/custom, feedbackPending fallback); old v1 active live dialogues without `targetExchanges`/`extensionQueue` finish naturally; legacy `pendingDoc` without `feedbackPending` opens documentation directly; validator extended (routes, extensions, duration 30/60, English terminology); `test-core.mjs` extended from 26 to **38 tests**; `test-content.mjs` plays real 30/60-minute meetings with extensions and borzoi skips; browser smoke tests (1440×900 + 390×844) passed with zero console errors.
- **Docs & dev tooling:** `scripts/build-i18n.mjs` (build-time translation generator with cache reuse, suspicious-string audit and source-aware terminology tuning), updated README / ARCHITECTURE / ROADMAP / CONTENT_REVIEW, user-MP3 credit note.

### v1 milestones

**Milestone 0 — Planning & architecture:** ✅ Done
- `ARCHITECTURE.md`, `ROADMAP.md`, `README.md`, `CONTENT_REVIEW.md`, initial commit.

**Milestone A — Engine + save system + title:** ✅ Done
- `src/core.js` (pure rules), `src/state.js` (localStorage autosave, JSON export/import, hydrate defaults), `src/data.js`, `src/title.js`, `src/settings.js`, `scripts/serve.mjs`, `scripts/validate-data.mjs`, `scripts/test-core.mjs` (26 tests).
- Title screen with parallax starfield, save summary, continue/new/import/export, practice academy and Options.

**Milestone B — Character & ship creator:** ✅ Done
- Layered SVG creature: 4 bodies, 5 limb styles, 5 base eyes, 6 mouths, 7 patterns, base clothes/accessories, 3 colours + 8 palette presets, size/stretch sliders.
- 6 ship hulls, 9 base paints, 6 parts. Identity, species, role cards, "Surprise me" and borzoi auto-create.

**Milestone C — Space map + 6 planets:** ✅ Done
- 2.5D parallax galaxy map with Canvas starfield, floating planet sprites, ship marker and animated 1-hour travel.
- Planet surfaces with palette gradients, moon, three seeded ridge layers, rising particles, planet brief, leader chip and client cards.
- Six planets: Väinölä, Kryllos, Thalassar, Ferrosol, Epoch, Prismara.

**Milestone D — Smart device + scheduling:** ✅ Done
- Home (ziki, requests, booked appointments, summit), Calendar (7-day grid with conflict highlighting), Inbox (read/unread, expand), Records, Shop, Academy.
- Offered slots, booking, double-booking warnings, missed-appointment penalties + reschedule messages, stale-offer refresh, confirm-before-ending-day, travel-time collision handling.

**Milestone E — Dialogue/casework engine:** ✅ Done
- 3–5 option nodes, conditional options, `textVariants`, `startVariants`, hidden variables, reputation/tension/ziki effects, client/global flags, active-session autosave/resume.
- 30 clients, 91 sessions, 409 nodes, 1,528 options; 6 political leader cases with tension effects and brokerable accords.

**Milestone F — Documentation paper + debrief:** ✅ Done
- Paper form with Biological / Psychological / Social pick-lists (148 chips, 5 categories per section) + free-text Ideas; autosaving draft; scored against session-specific expected picks with missed/less-supported feedback; records archive and re-readable paper records.
- Debrief: narrative outcome, conversation/record scores, ziki breakdown, relationship shifts, what went well, choice-by-choice feedback, alternatives, method & theory, record feedback.

**Milestone G — Cosmetics shop + ziki:** ✅ Done
- 25 cosmetic items (eyes, patterns, clothes, accessories, ship paints, ship parts) previewed on the player's own creature/ship; buy/equip/unequip with ziki; 3,230 ziki total catalogue.
- Ziki from conversations (0.35 × %), records (0.35 × %), follow-up bonus (+10 ziki and +1 reputation at ≥75% record), political bonuses, quiz rewards.

**Milestone H — Quiz 156 + glossary 82:** ✅ Done
- `data/quiz_parts/*.json` (6 × 26) merged to `data/quiz.json`: 10 categories, balanced answer keys, explanations; 10-question and quick-5 rounds; streaks, rewards, practice mode overlay.
- 82-term searchable glossary with category filters and related-term chips.

**Milestone I — "Let me do this for you" borzoi:** ✅ Done
- Original SVG long-nosed borzoi with scarf, satchel and galloping leg/tail/head animation, scrolling ground, dust puffs and speech caption; ~4.3 s WebAudio melody with kazoo lead, oom-pah bass, clip-clop percussion and ta-da chord.
- Available in creator, Home auto-booking, quiz (0 ziki + streak reset), dialogue (50% effect strength, score cap 45%) and record paper (score cap 45%).

**Milestone J — Content writing (6 parallel subagents, same model):** ✅ Done
- One subagent per planet wrote five clients, all sessions/dialogue/docs/debriefs, and 26 quiz questions.
- Clients have 3 sessions each, except Orrin Slateback on Ferrosol who has 4 visits (91 sessions total); documentation targets 15–18 picks per session; all roles represented across planets (family 5, couples 3, individual 5, art-based 4, rehabilitation 3, service guidance 6, school 4).
- `scripts/test-content.mjs` proves every role solo can finish a campaign and all 91 sessions across 30 clients can be completed.

**Milestone K — Campaign, war branch, endings, polish, balance, playtesting:** ✅ Done
- Three-step political arc: e1 at 3 sessions, e2 at 6, summit from 6 sessions & Day 4. War threshold 78 checked after ≥3 sessions. Seven endings including Accord of Accords, three peace/catch-all endings and two war endings. Game continues after war and after endings.
- Responsive polish at 1440×900 and 800×618; end-to-end browser flows verified (title, creator, borzoi, map travel, booking, missed/double-book rules, meeting/resume, record scoring, debrief, shop, quiz + borzoi, glossary, dispatches, war, summit, endings, Options, import/export).
- Validator: 0 errors / 0 warnings. Core tests: 26/26 pass (extended to 38/38 in v2). Content simulation: all pass.

## Done (summary)

- [x] Pure engine, save/load/export/import, data validator and tests
- [x] Procedural SVG art (creature, ship, planet, ridges, leader), Canvas starfield, WebAudio music/SFX/borzoi melody
- [x] Title, Options, Academy practice overlay, Creator
- [x] Galaxy map, travel, planet surfaces, time controls
- [x] Smart device: Home, Calendar, Inbox, Records, Shop, Academy
- [x] Meetings, dialogue engine, persistent story, active-session resume
- [x] Biopsychosocial paper, scoring, debriefs, re-readable records
- [x] Campaign dispatches, war modal/branch, summit, 7 endings
- [x] 6 planets, 30 clients, 91 sessions, 156 quiz questions, 82 glossary terms, 25 cosmetics
- [x] README, ARCHITECTURE, ROADMAP, CONTENT_REVIEW

### v2 (done)

- [x] Eye/clothes placement sliders, new base parts/clothes, clearer localised picker chips
- [x] Persistent FI/EN toggle + full UI dictionaries + generated Finnish content overlay
- [x] 30/60-minute meetings (5/10 exchanges), half-hour clock, duration-aware booking/time advance
- [x] Per-route travel times (1.5–2.5 h) with multi-miss travel
- [x] Rebooking, own-time proposals, ask-for-more-times with timed reoffer + inbox messages
- [x] Client feedback screen before the record; simpler tabbed record form
- [x] Borzoi MP3, longer nose, dialogue handover/report modal/pre-filled record
- [x] English terminology: school counsellor only (validator-enforced); Oren's Curator kept distinct in Finnish
- [x] v1 save compatibility, 38 core tests, content simulation, browser smoke (desktop + mobile)

## Next (post-v2, nice-to-have)

- **Human review by a sosionomi student** using `CONTENT_REVIEW.md` — every planet is still ☐ To review; this is the most important next step before sharing widely.
- **Native-speaker proofread of the Finnish overlay/dictionaries** — the Finnish content in `data/i18n/fi.json` is machine-translated with manual terminology polish and needs a human read for nuance and naturalness (see `CONTENT_REVIEW.md`).
- Listen-through of audio on real speakers (ambient/SFX balances and the borzoi MP3 level; headless smoke tests confirmed the MP3 element was triggered without errors, not subjective mix quality).
- Optional: touch-screen ergonomics check on a real phone/tablet (390×844 and compact 800×618 viewports were tested; phones are supported by CSS breakpoints but not device-tested).
- Optional: full keyboard-only traversal of every overlay and a screen-reader pass (the new feedback screen and tabbed record should be included).
- Add a few more male/they/them or non-binary human-like leader/creator presets if desired (client diversity already includes a range of pronouns and species).

## Ideas

- More planets and client packs via data-only additions (remember `data/routes.json` entries for every new pair).
- A standalone wardrobe screen inside the creator for switching owned cosmetics freely (shop currently equips directly).
- Reflection journal export (all debriefs and free-text Ideas as a study portfolio).
- Voice-note "audio letters" from clients synthesized with short WebAudio chirps.
- Ship habitat terrarium / cosmetics that react to client stories.
- More adaptive extension modules or per-planet extension packs for even more varied 10-exchange meetings.
- Seasonal festival events or a New Game+ carrying only cosmetics and quiz mastery.
- Community case packs validated by `scripts/validate-data.mjs`.
- Difficulty settings for appointment scheduling (e.g. fewer offered slots, more travel time).
- Optional additional languages using the same content-overlay + UI-dictionary pipeline.

## Known notes / unfinished edges

- Case content and quiz questions are AI-written first drafts in the voice of a study companion; they passed structural, link, flag, documentation and simulation checks, but tone and professional nuance still need human review (see `CONTENT_REVIEW.md`).
- Finnish content (`data/i18n/fi.json`) is machine-translated (build-time Google endpoint) with manual terminology polish (koulukuraattori, glossary category/terms, role labels, cosmetic names, quiz categories, endings); a native Finnish speaker should still proofread for nuance and naturalness. UI strings in `ui.*.fi.json` were written by the localization pass and should be spot-checked on real flows.
- `scripts/validate-data.mjs` carries an early duplicated flag-audit pass from iterative development; it is correct and passes cleanly, but could be simplified in a future refactor.
- A greedy best-option heuristic in `scripts/test-content.mjs` scores 94% rather than 100% on one Ferrosol session (Orrin s3) because higher-scoring follow-up options depend on earlier flag choices. All full-credit documentation targets still score 100%; players who choose the flag-setting earlier options can reach 100%.
- Raw WebAudio output and the borzoi MP3 element were verified to execute without exceptions in headless Chromium (MP3 `play()` called, no console errors), not judged by ear in this environment.
- Saves are browser-local (`localStorage` key `social_spacellor_save_v1`); clearing site data removes the autosave unless exported first. Language preference is stored separately under `social_spacellor_lang` (default EN).
