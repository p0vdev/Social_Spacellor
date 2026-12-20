# Social Spacellor — Roadmap

Living document. **Done / Next / Ideas** are updated after every milestone.

## Current status: v1 complete 🎉

All planned v1 milestones (0 and A–K) are done and verified by automated checks plus desktop/compact browser smoke tests.

### Milestones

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
- Validator: 0 errors / 0 warnings. Core tests: 26/26 pass. Content simulation: all pass.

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

## Next (post-v1, nice-to-have)

- **Human review by a sosionomi student** using `CONTENT_REVIEW.md` — every planet is still ☐ To review; this is the most important next step before sharing widely.
- Listen-through of generated WebAudio on real speakers (melody/ambient balances; browser smoke tests confirmed audio runs without errors, not subjective mix quality).
- Optional: touch-screen ergonomics check on a real phone/tablet (compact 800×618 viewport was tested; phones under 420 px are supported by CSS breakpoints but not device-tested).
- Optional: full keyboard-only traversal of every overlay and a screen-reader pass.
- Add a few more male/they/them or non-binary human-like leader/creator presets if desired (client diversity already includes a range of pronouns and species).

## Ideas

- More planets and client packs via data-only additions.
- A wardrobe screen inside the creator for switching owned cosmetics freely (shop currently equips directly).
- Reflection journal export (all debriefs and free-text Ideas as a study portfolio).
- Voice-note "audio letters" from clients synthesized with short WebAudio chirps.
- Ship habitat terrarium / cosmetics that react to client stories.
- Optional Finnish vocabulary toggle alongside English for sosionomi students.
- Seasonal festival events or a New Game+ carrying only cosmetics and quiz mastery.
- Community case packs validated by `scripts/validate-data.mjs`.
- Difficulty settings for appointment scheduling (e.g. fewer offered slots, more travel time).

## Known notes / unfinished edges

- Case content and quiz questions are AI-written first drafts in the voice of a study companion; they passed structural, link, flag, documentation and simulation checks, but tone and professional nuance still need human review (see `CONTENT_REVIEW.md`).
- `scripts/validate-data.mjs` carries an early duplicated flag-audit pass from iterative development; it is correct and passes cleanly, but could be simplified in a future refactor.
- A greedy best-option heuristic in `scripts/test-content.mjs` scores 94% rather than 100% on one Ferrosol session (Orrin s3) because higher-scoring follow-up options depend on earlier flag choices. All full-credit documentation targets still score 100%; players who choose the flag-setting earlier options can reach 100%.
- Raw WebAudio output was verified to execute without exceptions in headless Chromium, not judged by ear in this environment.
- Saves are browser-local (`localStorage` key `social_spacellor_save_v1`); clearing site data removes the autosave unless exported first.
