# Social Spacellor — Architecture

> A cozy 2.5D space-social-work game. Vanilla HTML + CSS + ES modules, no build step, no network, no runtime AI.

## 1. Design principles

- **Data-driven:** planets, clients, dialogue, documentation targets, quiz questions, glossary, campaign events, and shop items live in `/data/*.json`. New planets or clients should only require new data files (plus an index entry).
- **Pure core, thin UI:** all rules (dialogue traversal, flags, conditions, scoring, scheduling, time, campaign/endings) live in `src/core.js`, which has no DOM dependencies and is tested from Node. UI modules render screens and call `core`.
- **No copyrighted assets:** every portrait, planet, ship, background, icon, and sound is generated procedurally (SVG/CSS/Canvas 2D + WebAudio).
- **2.5D, not 3D:** layered SVG sprites, parallax starfields (Canvas 2D), depth shadows, scale and hover animations.
- **Respectful social-work content:** no diagnosis, strengths and needs language, self-determination, participation, confidentiality, realistic services. See `CONTENT_REVIEW.md`.

## 2. Folder structure

```
/
├─ index.html                Entry point (title screen, app root, overlays)
├─ style.css                 All styling (theme, layout, paper form, device, animations)
├─ README.md                 How to run, controls, features
├─ ARCHITECTURE.md           This file — schemas and modules
├─ ROADMAP.md                Living done / next / ideas
├─ CONTENT_REVIEW.md         Human-review checklist and per-case status
├─ data/
│  ├─ game.json              Global config: hours, starting values, scoring weights, storage keys
│  ├─ roles.json             The 7 roles (id, label, description, typical methods)
│  ├─ planets.json           6+ planets, species, culture, politics, dispute, palettes, leader
│  ├─ cases/
│  │  ├─ index.json          Manifest: ordered list of client file paths (per planet)
│  │  ├─ vainola/<n>_<id>.json
│  │  ├─ kryllos/…
│  │  ├─ thalassar/…
│  │  ├─ ferrosol/…
│  │  ├─ epoch/…
│  │  └─ prismara/…
│  ├─ documentation.json     Pick-list bank (section → category → options)
│  ├─ campaign.json          Political events, war threshold, ending rules
│  ├─ cosmetics.json         Shop items for creature and ship
│  ├─ quiz.json              Final merged bank, 150+ questions
│  ├─ quiz_parts/<planet>.json  Source batches merged into quiz.json
│  └─ glossary.json          Searchable glossary terms
├─ src/
│  ├─ core.js                Pure game rules (imported by browser + Node validator/tests)
│  ├─ state.js               Save/load, export/import, defaults, autosave
│  ├─ data.js                Fetch/cache JSON data files
│  ├─ audio.js               WebAudio ambient music, SFX, borzoi melody
│  ├─ art.js                 SVG creature / ship / planet / leader / starfield renderers
│  ├─ borzoi.js              "Let me do this for you" overlay + melody + callback
│  ├─ ui.js                  DOM helpers, toasts, modal, text typing, icons
│  ├─ creator.js             Character + ship creator + role selection
│  ├─ shell.js               In-game HUD, galaxy map, planet surface, travel, time controls
│  ├─ device.js              Smart device: requests, calendar, inbox, records, shop, academy
│  ├─ casework.js            Meeting dialogue UI + debrief screen
│  ├─ documentation.js       Biopsychosocial paper form UI + scoring feedback
│  ├─ shop.js                Cosmetics shop UI
│  ├─ quiz.js                Quiz mode UI
│  ├─ glossary.js            Glossary UI
│  ├─ campaign.js            Event dispatches, war state, summit, endings UI
│  ├─ settings.js            Settings / pause overlay
│  └─ main.js                Boot, title screen, routing between title/game/ending
└─ scripts/
   ├─ validate-data.mjs      Schema + link integrity + content checks (Node)
   ├─ build-quiz.mjs         Merge quiz_parts into quiz.json and assign IDs
   ├─ build-index.mjs        Regenerate cases/index.json from planet folders
   ├─ serve.mjs              Tiny zero-dependency static server (optional)
   └─ test-core.mjs          Unit tests for pure rules
```

## 3. Runtime model

1. `main.js` loads all data via `data.js` (`fetch`), reads the save from `localStorage`, and renders the title screen.
2. **New game** → creator (`creator.js`) → `state.js` creates save from `data/game.json` start values → intro dispatch → game shell.
3. **Game shell** (`shell.js`) shows HUD + galaxy map or planet surface. Traveling advances the clock by 1 hour; waiting/ending day advance time and trigger missed-appointment handling.
4. **Smart device** (`device.js`) is an overlay with tabs: Home (ziki, requests, summit), Calendar, Inbox, Records, Shop, Academy (quiz + glossary).
5. **Booked appointment:** when `clock.day/hour` matches and the player is on the client's planet, the request shows **Start session** (otherwise it shows what is missing). Starting marks any other booking at that same slot as missed (double-booking matters).
6. **Meeting** (`casework.js`) runs a dialogue graph, applies effects/flags on each choice. On finish it opens the **Documentation paper** (`documentation.js`). Submitting the record scores it, saves the record, applies time advance + unlocks + campaign events, and shows the **Debrief**.
7. **Campaign events** fire from completion/day triggers. Tension can start a war; the game continues in war mode. The finale summit unlocks after enough sessions/days and computes one of several endings.
8. Everything mutates a single `state` object, persisted to `localStorage` after each meaningful action. Export/import round-trips the JSON.

> Note: ES modules and `fetch` need HTTP. Use `python -m http.server`, `node scripts/serve.mjs`, or `start-game.bat`. Opening `index.html` via `file://` shows a friendly instruction card. See README.

## 4. Data schemas

All JSON is UTF-8, arrays use `camelCase` keys, IDs are `snake_case` (planet/client/session/node) or prefixed strings for options/flags.

### 4.1 `data/game.json`

```json
{
  "version": 1,
  "storageKey": "social_spacellor_save_v1",
  "start": { "day": 1, "hour": 9, "ziki": 80, "reputation": 45, "tension": 30, "planetId": "vainola" },
  "clock": { "firstHour": 9, "lastHour": 17, "meetingHours": [9, 10, 11, 12, 13, 14, 15, 16], "travelHours": 1, "sessionHours": 1 },
  "scoring": {
    "zikiCaseworkWeight": 0.35, "zikiDocumentationWeight": 0.35,
    "documentationWrongPenalty": 0.5,
    "followUpBonusThreshold": 75, "followUpBonusZiki": 10,
    "borzoiCaseworkCap": 45, "borzoiDocumentationCap": 45,
    "missingTrustPenalty": -12, "missingRiskIncrease": 8, "missingReputationPenalty": -2
  }
}
```

### 4.2 `data/roles.json`

`{ "roles": [ { "id": "family_counselling", "label": "Family counselling", "short": "Family", "description": "…", "typicalMethods": ["Network meeting", "Solution-focused questions"] } ] }`

Role IDs (fixed): `family_counselling`, `couples_counselling`, `individual_counselling`, `art_based`, `rehabilitation`, `service_guidance`, `school_counselling`.

### 4.3 `data/planets.json`

`{ "planets": [ { "id", "name", "tagline", "description", "look", "culture", "politics", "supernatural", "species": { "name", "description", "traits" }, "palette": { "skyTop", "skyBottom", "accent", "accent2", "ground", "glow" }, "leader": { "name", "title", "portrait": {…} }, "dispute": { "title", "summary", "factions": [ { "name", "goal" } ] }, "map": { "x", "y" } } ] }`

`map.x`/`map.y` are percentages inside the galaxy map stage. `portrait` uses the creature-part schema (section 4.6).

### 4.4 Client case files — `data/cases/<planetId>/<n>_<clientId>.json`

`data/cases/index.json` is `{ "files": ["vainola/01_aino_kallio.json", …] }` in unlock order grouped by planet, regenerated by `scripts/build-index.mjs`.

```json
{
  "id": "aino_kallio", "name": "Aino Kallio", "planetId": "vainola", "role": "family_counselling",
  "species": "Sisuari", "pronouns": "she/her", "ageStage": "Parent of two, mid-life",
  "tagline": "One short human line for the client card.", "summary": "2–3 sentences.",
  "portrait": { "body": "pear", "limbs": "stubby", "eyes": "lantern", "mouth": "soft", "pattern": "stripes", "primary": "#…", "secondary": "#…", "accent": "#…" },
  "situation": { "developmentalStage": "…", "serviceNeeds": ["…"], "preventionLevel": "universal|selective|indicated", "wishes": ["…"], "biological": "…", "psychological": "…", "social": "…", "riskFactors": ["…"], "protectiveFactors": ["…"], "strengths": ["…"] },
  "hidden": { "trust": 35, "needs": 70, "risk": 45, "motivation": 40, "resources": 55 },
  "methods": ["solution-focused", "network meeting"],
  "political": { "isLeader": false, "stakes": "…" },
  "sessions": [ { "id": "s1", "visit": 1, "title": "…", "kind": "initial|return|political", "durationMin": 60, "summary": "…", "requestMessage": "…",
    "requires": { "session": null, "flagsAll": [], "flagsAny": [], "notFlags": [], "minTrust": null, "maxTrust": null },
    "start": "n1", "startVariants": [ { "when": { "flagsAll": ["…"] }, "node": "n2" } ],
    "nodes": { "n1": { "speaker": "client", "text": "…", "textVariants": [ { "when": { "flagsAll": ["…"] }, "text": "…" } ],
      "options": [ { "text": "…", "quality": "best|good|mixed|poor|harmful", "score": 4, "method": "…",
        "effects": { "trust": 8, "needs": 5, "risk": 0, "motivation": 3, "resources": 0, "reputation": 0, "tension": 0, "ziki": 0 },
        "setFlags": ["validated"], "globalFlags": [], "when": { "flagsAll": [], "flagsAny": [], "notFlags": [], "minTrust": null, "minRisk": null, "globalFlagsAll": [] },
        "feedback": "…", "next": "n2" } ] },
      "end": { "end": true, "speaker": "client", "text": "…" } },
    "outcomes": { "strong": "…", "mixed": "…", "poor": "…" },
    "debrief": { "method": "…", "whatWentWell": "…", "alternatives": "…", "theory": "…" },
    "documentation": { "bio": { "observations": ["bio_obs_sleep_disturbance"], "needs": [], "protective": [], "risks": [], "planned": [] }, "psych": {…}, "social": {…}, "feedback": "…" } } ]
}
```

**Rules for sessions & dialogue**

- 3 sessions per client minimum (visit 1 initial + 2 returns). Featured/political clients may have 4. `kind` is `initial` for visit 1, `return` for later, `political` for a civic-leader/faction case.
- `requires.session` is the previous session id (or `null` for visit 1). Return sessions become bookable only after prerequisites and flag/trust conditions are met. Avoid two eligible sessions for the same visit; prefer one session per visit and use flags + variants/conditional options for branching.
- `start` names the first node. `startVariants` optionally redirects returning clients to another node (first matching variant wins).
- Every node has `speaker` (`client|partner|family|leader|colleague|narrator|player|system`), `text`, and either `options` (3–5 in the full node; conditional options may reduce visible count) or `"end": true`. Every option `next` names a node in the session or `"END"`. No dead ends or unreachable nodes.
- `textVariants[].when` uses condition schema; first matching variant replaces base `text`.
- Options: `score` integer −5…+5; most options reasonable (`score` 1–4), a few clearly poor (`-1`…`-4`). "Best" depends on THIS client's situation. `effects` keys optional deltas. Bounds: hidden −20…+20; reputation −5…+5; tension −10…+10; ziki 0…15. Use `tension` mainly in political/leader cases. Flags: `setFlags` per client; `globalFlags` campaign-wide. Every flag referenced in a condition must be settable by some option in the same client (or global via campaign/clients). Use flags in later sessions so earlier choices matter.
- `documentation` pick IDs must exist in `data/documentation.json`. Add 10–18 expected picks per session across all three sections and several categories; only picks genuinely supported by dialogue/situation. `feedback` explains reasoning.
- `hidden` start values 0–100. `needs` = needs understood/met (higher better), `risk` = concern (higher worse). `outcomes` and `debrief` required on every session.

**Condition schema**

`{ "flagsAll": [], "flagsAny": [], "notFlags": [], "globalFlagsAll": [], "globalFlagsAny": [], "notGlobalFlags": [], "minTrust": null, "maxTrust": null, "minRisk": null, "maxRisk": null, "minMotivation": null, "minResources": null, "minReputation": null, "maxReputation": null, "minTension": null, "maxTension": null }`

Missing keys mean no constraint. On an option's `when`, referencing hidden values is allowed. `startVariants` items: `{ "when": { … }, "node": "id" }`.

### 4.5 `data/documentation.json`

`{ "categories": [ { "id": "observations", "label": "Observations" }, … ], "sections": { "bio": { "label": "Biological", "hint": "…", "options": { "observations": [ { "id": "bio_obs_sleep_disturbance", "label": "Sleep disturbance" } ], … } }, "psych": {…}, "social": {…} } }`

Form sections: **Biological**, **Psychological**, **Social** (pick-lists) + **Ideas** (free text, saved, not scored). Picks prefixed `bio_`, `psy_`, `soc_`.

### 4.6 Creature & ship config

Creature: `{ body, limbs, eyes, mouth, pattern, primary, secondary, accent, size, stretch, clothes, accessory }`.
Base values: body `orb|pear|bean|tall`; limbs `stubby|long|tentacle|insect|fin`; eyes `button|stalk|cluster|lantern|visor`; mouth `soft|grin|beak|mandibles|tendrils|tiny`; pattern `none|spots|stripes|stars|scales|checker|waves`; clothes `null|scarf|cardigan|raincoat|lab_coat|party_cape|poncho`; accessory `null|round_glasses|star_halo|ear_flower|satchel|antenna_headband|monocle`.
Ship: `{ hull, paint, part }`. Hull `saucer|capsule|cruiser|tug|crescent|jelly`; paint `aurora|ember|tide|violet|sunset|candy|void|moss|gold`; part `null|dish|fin|ring|lantern|garden|booster`.

### 4.7 `data/cosmetics.json`

`{ "items": [ { "id": "eyes_star", "name": "Starlight Eyes", "target": "creature", "slot": "eyes", "value": "star", "price": 120, "description": "…" } ] }`

`target`: `creature|ship`; `slot`: `eyes|pattern|clothes|accessory|paint|part`. Buying adds `id` to `ownedCosmetics`; creator pickers then offer `value`.

### 4.8 `data/campaign.json`

```json
{
  "warThreshold": 78, "finaleMinSessions": 10, "finaleMinDay": 6, "unlockEverySessions": 2,
  "events": [ { "id": "e1_tariff", "trigger": { "completedSessions": 4 }, "title": "…", "from": "Concord of Care", "body": "…", "art": "signal",
    "options": [ { "text": "…", "effects": { "tension": -6, "reputation": 3 }, "globalFlags": ["trade_talks"], "outcome": "…" } ] } ],
  "summit": { "title": "…", "body": "…", "options": [ { "text": "…", "effects": { "tension": -8, "reputation": 4 }, "globalFlags": ["accord_signed"], "outcome": "…" } ] },
  "endings": [ { "id": "common_thread", "title": "The Common Thread", "when": { "war": false, "minReputation": 65, "maxTension": 35 },
    "text": "…", "advice": "…" } ]
}
```

- Events with `trigger.completedSessions` fire once when total completed sessions reach the number. Shown as dispatches; recorded in `save.events.triggered`.
- War activates when `tension >= warThreshold` at a campaign check after at least 4 sessions; game continues with war alerts and war-specific endings.
- Summit unlocks when `completedSessions >= finaleMinSessions && clock.day >= finaleMinDay`. `endings[].when` keys: `war`, `minReputation`, `maxTension`, `globalFlagsAll`, `globalFlagsAny`, `notGlobalFlags`. First match wins; keep a catch-all final ending.

### 4.9 `data/quiz.json`

`{ "version": 1, "categories": ["Biopsychosocial model", "Prevention levels", "Client-centred work", "Empowerment", "Ethics and values", "Crisis work", "Intervention methods", "Service systems", "Recording & documentation", "Key terms"], "questions": [ { "id": "vainola_01", "category": "…", "difficulty": "core|applied|challenge", "question": "…", "options": ["A","B","C","D"], "answer": 0, "explanation": "2–3 sentences." } ] }`

4 options, `answer` 0–3, unique IDs, 150+ questions. `quiz_parts/<planet>.json` = `{ "questions": [...] }` (26 per planet), merged by `scripts/build-quiz.mjs`.

### 4.10 `data/glossary.json`

`{ "terms": [ { "term": "Biopsychosocial model", "category": "Theory", "definition": "…", "related": ["Holistic assessment"] } ] }`

### 4.11 Save state

```json
{
  "version": 1, "createdAt": "ISO", "updatedAt": "ISO",
  "player": { "name": "Nova", "speciesName": "Starling", "creature": {…}, "ship": {…} },
  "settings": { "roles": ["family_counselling"], "musicVolume": 0.35, "sfxVolume": 0.6, "textSpeed": "normal", "reducedMotion": false },
  "clock": { "day": 1, "hour": 9 }, "currentPlanetId": "vainola",
  "ziki": 80, "reputation": 45, "tension": 30, "war": { "active": false, "startedDay": null },
  "hidden": { "<clientId>": { "trust": 0, "needs": 0, "risk": 0, "motivation": 0, "resources": 0 } },
  "clientFlags": { "<clientId>": [] }, "globalFlags": [],
  "activeClients": ["clientId"], "unlockedCountByPlanet": { "vainola": 1 },
  "sessions": { "<clientId>": { "<sessionId>": { "completed": true, "day": 1, "hour": 9, "caseworkPct": 80, "documentationPct": 75, "documentationPicked": {…}, "ideas": "…", "choices": [ { "node": "n1", "option": 0, "text": "…", "score": 4, "method": "…", "feedback": "…" } ], "outcome": "strong", "outcomeText": "…", "zikiEarned": 42, "skipped": false, "debriefSeen": true } } },
  "requests": { "<clientId>:<sessionId>": { "clientId": "…", "sessionId": "…", "status": "pending|booked|in_session|completed|missed", "offered": [ { "day": 2, "hour": 10 } ], "booked": { "day": 2, "hour": 10 }, "createdDay": 1, "missedCount": 0 } },
  "activeSession": null,
  "inbox": [ { "id": "msg_…", "day": 1, "from": "…", "subject": "…", "body": "…", "read": false, "kind": "request|missed|campaign|system" } ],
  "events": { "triggered": [], "history": [], "summitDone": false, "endingId": null, "ended": false },
  "ownedCosmetics": [], "recordIds": ["clientId:sessionId"],
  "quiz": { "answered": {}, "streak": 0, "bestStreak": 0, "totalCorrect": 0, "totalAnswered": 0, "zikiEarned": 0 }
}
```

Missing keys are filled from defaults on load (forward-compatible).

## 5. Core rules (`src/core.js`)

- `clamp`, `evaluateCondition(when, ctx)`, `applyEffects(target, effects, scale)`
- `resolveNodeText(node, ctx)`, `visibleOptions(node, ctx)`
- `startSession(…)`, `chooseOption(live, optionIndex, ctx)`, `autoResolveSession(client, session, ctx)`
- `scoreDialogue(session, live)` → `caseworkPct` 0–100; `scoreDocumentation(session, picked, bank)` → `documentationPct`, matches/misses/extras; `gradeCaseworkOutcome(pct)`
- `computeSessionRewards(…)`; `generateOffers(…)`
- `unlockEligibleClients(…)`, `ensureRequests(…)`, `bookRequest(…)`, `advanceTime(…)`
- `completeSession(…)`, `advanceCampaign(…)`, `resolveEnding(…)`

UI modules never re-implement rules.

## 6. 2.5D art system (`src/art.js`)

- **Creature SVG:** layered shadow, limbs, tail/fin, body (4 shapes), pattern overlay clipped to body, face (eyes × 5, mouth × 6), clothes, accessory, cosmetics. Stretch/scale transform.
- **Ship SVG:** glow, hull (6 shapes), paint gradients, engine flame, part overlay, cockpit window.
- **Planet SVG:** radial-gradient sphere, seeded surface bands/continents, ring/atmosphere, glow.
- **Space scene:** Canvas 2D starfield with 3 parallax layers; CSS nebula; map nodes positioned by `map.x/y`; ship travels between nodes.
- **Planet surface:** layered CSS/SVG horizon silhouettes + Canvas starfield.

## 7. Economy & progression

- Ziki per session: `round(caseworkPct * 0.35 + documentationPct * 0.35)` + up to 10 follow-up bonus (documentation ≥ 75) + option `ziki` + campaign rewards. Borzoi caps scores at ≤45.
- Shop prices 40–320; start ziki 80. Quiz: +5 first correct, +1 repeat, +1 streak bonus per 3 correct (max +5); wrong or borzoi gives 0.
- Clients unlock progressively: first eligible per planet at start, then one more per planet every 2 completed sessions.

## 8. Automated checks

- `node scripts/validate-data.mjs` — schemas, unique IDs, references, dialogue reachability/dead ends, flag references, doc pick IDs, quiz, campaign, endings, cosmetics.
- `node scripts/test-core.mjs` — unit tests for conditions, scoring, booking, missed appointments, double-booking, borzoi, unlocks, campaign/war/endings, save round-trip.
- Browser smoke test via Playwright or manual.
