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
├─ start-game.bat            Windows one-click launcher (Python or Node static server)
├─ style.css                 Entry stylesheet; imports the four files under styles/
├─ styles/
│  ├─ base.css               Theme variables, controls, pills, title, creator, settings, modal, toast
│  ├─ shell.css              In-game HUD, galaxy map, planet surface, travel/time controls
│  ├─ device.css             Smart device, Home, calendar, inbox, records/paper, shop, quiz, glossary, study overlay
│  └─ overlays.css           Meeting, documentation form, debrief, dispatches, war, summit, endings, borzoi, responsive rules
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
│  ├─ campaign.json          Political events, war threshold, summit, ending rules
│  ├─ cosmetics.json         Shop items for creature and ship
│  ├─ quiz.json              Final merged bank: 156 questions across 10 categories
│  ├─ quiz_parts/<planet>.json  Source batches (6 × 26 questions) merged into quiz.json
│  └─ glossary.json          82 searchable glossary terms
├─ src/
│  ├─ core.js                Pure game rules (imported by browser + Node validator/tests)
│  ├─ state.js               Save/load, export/import, defaults, autosave
│  ├─ data.js                Fetch/cache JSON data files
│  ├─ audio.js               WebAudio ambient music, SFX, borzoi melody
│  ├─ art.js                 SVG creature / ship / planet / leader / starfield renderers
│  ├─ borzoi.js              "Let me do this for you" overlay + melody + callback
│  ├─ ui.js                  DOM helpers, toasts, modal, text typing, icons
│  ├─ title.js               Title screen, save summary, import/export entry points
│  ├─ creator.js             Character + ship creator + role selection
│  ├─ shell.js               In-game HUD, galaxy map, planet surface, travel, time controls
│  ├─ device.js              Smart device: requests, calendar, inbox, records, shop, academy
│  ├─ casework.js            Meeting dialogue UI (typewriter, transcript, conditional options, borzoi)
│  ├─ documentation.js       Biopsychosocial paper form UI, scoring feedback and debrief screen
│  ├─ shop.js                Cosmetics shop UI
│  ├─ quiz.js                Quiz mode UI (rounds, categories, streaks, explanations)
│  ├─ glossary.js            Glossary UI
│  ├─ study.js               Standalone title "Spacellor Academy" practice overlay (quiz + glossary)
│  ├─ campaign.js            Priority dispatches, war declaration, summit and ending overlays
│  ├─ settings.js            Options: roles, volumes, text speed, reduced motion, save data
│  └─ main.js                Boot, title/creator/game routing, overlays, active-session resume
└─ scripts/
   ├─ validate-data.mjs      Schema + link integrity + content checks (Node)
   ├─ test-core.mjs          26 unit/integration tests for pure rules and save round-trip (Node)
   ├─ test-content.mjs       Full-dataset simulation: every role solo to an ending + all 91 sessions (Node)
   ├─ build-quiz.mjs         Merge quiz_parts into quiz.json (planet order, 156 questions)
   ├─ build-index.mjs        Regenerate cases/index.json from planet folders
   └─ serve.mjs              Tiny zero-dependency static server (optional)
```

## 3. Runtime model

1. `main.js` loads all data via `data.js` (`fetch`), reads the save from `localStorage`, and renders the title screen.
2. **New game** → creator (`creator.js`) → `state.js` creates save from `data/game.json` start values → intro dispatch → game shell.
3. **Game shell** (`shell.js`) shows HUD + galaxy map or planet surface. Traveling advances the clock by 1 hour; waiting/ending day advance time and trigger missed-appointment handling.
4. **Smart device** (`device.js`) is an overlay with tabs: Home (ziki, requests, summit), Calendar, Inbox, Records, Shop, Academy (quiz + glossary).
5. **Booked appointment:** when `clock.day/hour` matches and the player is on the client's planet, the request shows **Start session**. Starting marks any other booking at that same slot as missed (double-booking matters).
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
    "zikiCaseworkWeight": 0.35,
    "zikiDocumentationWeight": 0.35,
    "documentationWrongPenalty": 0.5,
    "followUpBonusThreshold": 75,
    "followUpBonusZiki": 10,
    "followUpReputationBonus": 1,
    "borzoiCaseworkCap": 45,
    "borzoiDocumentationCap": 45,
    "missingTrustPenalty": -12,
    "missingRiskIncrease": 8,
    "missingReputationPenalty": -2
  }
}
```

### 4.2 `data/roles.json`

```json
{ "roles": [
  { "id": "family_counselling", "label": "Family counselling", "short": "Family",
    "description": "…", "typicalMethods": ["Network meeting", "Solution-focused questions"] }
] }
```

Role IDs (fixed): `family_counselling`, `couples_counselling`, `individual_counselling`, `art_based`, `rehabilitation`, `service_guidance`, `school_counselling`.

### 4.3 `data/planets.json`

```json
{ "planets": [
  {
    "id": "vainola",
    "name": "Väinölä",
    "tagline": "The Sauna Republic of Second Chances",
    "description": "2–3 sentences shown on the planet card.",
    "look": "Visual description used by CSS/SVG palettes.",
    "culture": "Inhabitants resemble each other through shared customs…",
    "politics": "Who holds power, which factions, what is at stake.",
    "supernatural": "Sci-fi / supernatural element and how it touches social issues.",
    "species": { "name": "Sisuari", "description": "…", "traits": ["…", "…"] },
    "palette": { "skyTop": "#…", "skyBottom": "#…", "accent": "#…", "accent2": "#…", "ground": "#…", "glow": "#…" },
    "leader": { "name": "Aino Vellamo", "title": "Chancellor", "portrait": { "body": "orb", "limbs": "stubby", "eyes": "lantern", "mouth": "soft", "pattern": "stripes", "primary": "#…", "secondary": "#…", "accent": "#…" } },
    "dispute": { "title": "The Wellbeing Guarantee", "summary": "…", "factions": [ { "name": "…", "goal": "…" } ] },
    "map": { "x": 18, "y": 34 }
  }
] }
```

`map.x`/`map.y` are percentages inside the galaxy map stage. `portrait` uses the same creature-part schema as the player (section 4.6).

### 4.4 Client case files — `data/cases/<planetId>/<n>_<clientId>.json`

`data/cases/index.json` is simply `{ "files": ["vainola/01_aino_kallio.json", …] }` in unlock order (grouped by planet). The build script regenerates it; the validator checks it.

```json
{
  "id": "aino_kallio",
  "name": "Aino Kallio",
  "planetId": "vainola",
  "role": "family_counselling",
  "species": "Sisuari",
  "pronouns": "she/her",
  "ageStage": "Parent of two, mid-life",
  "tagline": "One short human line for the client card.",
  "summary": "2–3 sentences: who they are, what brings them here, strengths.",
  "portrait": {
    "body": "pear", "limbs": "stubby", "eyes": "lantern", "mouth": "soft",
    "pattern": "stripes", "primary": "#…", "secondary": "#…", "accent": "#…"
  },
  "situation": {
    "developmentalStage": "…",
    "serviceNeeds": ["…"],
    "preventionLevel": "universal | selective | indicated",
    "wishes": ["…"],
    "biological": "…", "psychological": "…", "social": "…",
    "riskFactors": ["…"], "protectiveFactors": ["…"], "strengths": ["…"]
  },
  "hidden": { "trust": 35, "needs": 70, "risk": 45, "motivation": 40, "resources": 55 },
  "methods": ["solution-focused", "network meeting"],
  "political": { "isLeader": false, "stakes": "…" },
  "sessions": [
    {
      "id": "s1",
      "visit": 1,
      "title": "First meeting: The empty chair",
      "kind": "initial | return | political",
      "durationMin": 60,
      "summary": "Shown on the booking card.",
      "requestMessage": "Client's message requesting the first appointment.",
      "requires": { "session": null, "flagsAll": [], "flagsAny": [], "notFlags": [], "minTrust": null, "maxTrust": null },
      "start": "n1",
      "startVariants": [ { "when": { "flagsAll": ["…"] }, "node": "n2" } ],
      "nodes": {
        "n1": {
          "speaker": "client",
          "text": "What the client says (or narrator describes).",
          "textVariants": [ { "when": { "flagsAll": ["…"] }, "text": "Alternative text for returning/flagged clients." } ],
          "options": [
            {
              "text": "Spacellor response, first person or action.",
              "quality": "best | good | mixed | poor | harmful",
              "score": 4,
              "method": "Reflecting feeling",
              "effects": { "trust": 8, "needs": 5, "risk": 0, "motivation": 3, "resources": 0, "reputation": 0, "tension": 0, "ziki": 0 },
              "setFlags": ["validated"],
              "globalFlags": [],
              "when": { "flagsAll": [], "flagsAny": [], "notFlags": [], "minTrust": null, "maxTrust": null, "minRisk": null, "maxRisk": null, "globalFlagsAll": [] },
              "feedback": "Why this helps or harms — shown in the debrief.",
              "next": "n2"
            }
          ]
        },
        "end": { "end": true, "speaker": "client", "text": "Closing line." }
      },
      "outcomes": {
        "strong": "Narrative closing paragraph when casework ≥ 70.",
        "mixed": "Narrative closing paragraph when 40–69.",
        "poor": "Narrative closing paragraph when < 40."
      },
      "debrief": {
        "method": "Reflecting feeling / solution-focused questioning",
        "whatWentWell": "…",
        "alternatives": "…",
        "theory": "…"
      },
      "documentation": {
        "bio": { "observations": ["bio_obs_sleep_disturbance"], "needs": [], "protective": [], "risks": [], "planned": [] },
        "psych": { "observations": [], "needs": [], "protective": [], "risks": [], "planned": [] },
        "social": { "observations": [], "needs": [], "protective": [], "risks": [], "planned": [] },
        "feedback": "One sentence explaining the correct picks (shown after scoring)."
      }
    }
  ]
}
```

**Rules for sessions & dialogue**

- 3 sessions per client minimum (visit 1 initial + 2 return visits). Featured/political clients may have 4. `visit` increases 1, 2, 3, (4); `kind` is `initial` for visit 1, `return` for later, `political` for a civic-leader/faction case.
- `requires.session` is the previous session id (or `null` for visit 1). Return sessions become bookable only after prerequisites and any flag/trust conditions are met. Extra conditions (`flagsAll`, `flagsAny`, `notFlags`, `minTrust`, `maxTrust`) default to empty/null. Avoid two eligible sessions for the same visit; prefer one session per visit and use flags + variants/conditional options for branching.
- `start` names the first node. `startVariants` optionally redirects returning clients to another node (first matching variant wins).
- Every node has `speaker` (`client`, `partner`, `family`, `leader`, `colleague`, `narrator`, `player`, `system`), `text`, and either `options` (3–5 in the full node; conditional options may reduce visible count to 2+ on some paths) or `"end": true`. Avoid dead ends: every option's `next` names a node in the same session or `"END"`. Terminal nodes have `"end": true` and no options. No unreachable nodes.
- `textVariants[].when` uses the condition schema below; first matching variant replaces base `text`. Nodes can be entered multiple ways; all paths should reach an `end` node or `"END"`.
- Options: `score` integer −5…+5; most options reasonable (`score` 1–4), a few clearly poor (`-1`…`-4`, quality `poor`/`harmful`). "Best" depends on THIS client's situation, not a universal formula. `effects` keys are optional deltas (default 0). Bounds: hidden vars trust/needs/risk/motivation/resources −20…+20; reputation −5…+5; tension −10…+10; ziki 0…15. Use `tension` mainly in political/leader cases (and sparingly elsewhere); negative = calming, positive = escalating.
- Flags: `setFlags` are stored per client; `globalFlags` are stored campaign-wide (use for political outcomes, e.g. `vainola_pact_kept`). Use flags in later sessions (via `when`, `textVariants`, `startVariants`, or `requires`) so earlier choices visibly matter. Every flag referenced in a condition must be settable by some option in the same client (or `globalFlags` via `setFlags` in some client/campaign when checking `globalFlagsAll`).
- `documentation` pick IDs must exist in `data/documentation.json`. Add 10–18 expected picks per session, distributed across all three sections and several categories; use only picks genuinely supported by the dialogue/situation. `feedback` explains the clinical reasoning.
- `hidden` start values 0–100. `needs` = how well needs are understood/met (higher better), `risk` = level of concern (higher worse), trust/motivation/resources higher better.
- `outcomes` and `debrief` are required on every session.

**Condition schema (used by `requires`, `when`, `startVariants`, `textVariants`)**

```json
{
  "flagsAll": ["flag_a"], "flagsAny": ["flag_b", "flag_c"], "notFlags": ["flag_d"],
  "globalFlagsAll": ["vainola_pact"], "globalFlagsAny": [], "notGlobalFlags": [],
  "minTrust": 50, "maxTrust": null, "minRisk": null, "maxRisk": 70,
  "minMotivation": null, "minResources": null
}
```

Missing keys mean "no constraint". On an option's `when`, referencing `resources` or hidden values is allowed. For `startVariants[].when` use `{ "when": { … } }` as shown.

### 4.5 `data/documentation.json`

```json
{
  "categories": [
    { "id": "observations", "label": "Observations" },
    { "id": "needs", "label": "Assessed needs" },
    { "id": "protective", "label": "Protective factors" },
    { "id": "risks", "label": "Risks / concerns" },
    { "id": "planned", "label": "Planned support measures" }
  ],
  "sections": {
    "bio": { "label": "Biological", "hint": "…", "options": { "observations": [ { "id": "bio_obs_sleep_disturbance", "label": "Sleep disturbance" } ], "needs": [], "protective": [], "risks": [], "planned": [] } },
    "psych": { … },
    "social": { … }
  }
}
```

The paper form has sections **Biological**, **Psychological**, **Social** (structured pick-lists) and **Ideas** (free text, saved, not scored). IDs are prefixed `bio_`, `psy_`, `soc_` and contain `_obs_`, `_need_`, `_pro_`, `_risk_`, `_plan_`.

### 4.6 Creature & ship config (save state, portrait)

Creature: `{ "body", "limbs", "eyes", "mouth", "pattern", "primary", "secondary", "accent", "size", "stretch", "clothes", "accessory" }`.
Base values: body `orb|pear|bean|tall`; limbs `stubby|long|tentacle|insect|fin`; eyes `button|stalk|cluster|lantern|visor`; mouth `soft|grin|beak|mandibles|tendrils|tiny`; pattern `none|spots|stripes|stars|scales|checker|waves`; clothes `null|scarf|cardigan|raincoat|lab_coat|party_cape|poncho`; accessory `null|round_glasses|star_halo|ear_flower|satchel|antenna_headband|monocle`.
Ship: `{ "hull", "paint", "part" }`. Hull `saucer|capsule|cruiser|tug|crescent|jelly`; paint `aurora|ember|tide|violet|sunset|candy|void|moss|gold`; part `null|dish|fin|ring|lantern|garden|booster`.
Cosmetic shop items unlock additional `eyes`, `pattern`, `clothes`, `accessory`, `paint`, or `part` values (see `data/cosmetics.json`); base values are free.

### 4.7 `data/cosmetics.json`

```json
{ "items": [
  { "id": "eyes_star", "name": "Starlight Eyes", "target": "creature", "slot": "eyes", "value": "star",
    "price": 120, "description": "…" }
] }
```

`target`: `creature` | `ship`. `slot`: `eyes` | `pattern` | `clothes` | `accessory` | `paint` | `part`. Buying adds `id` to save `ownedCosmetics`; the corresponding picker in the creator/wardrobe then offers `value`.

### 4.8 `data/campaign.json`

```json
{
  "warThreshold": 78,
  "finaleMinSessions": 10,
  "finaleMinDay": 6,
  "unlockEverySessions": 2,
  "events": [
    { "id": "e1_tariff", "trigger": { "completedSessions": 4 }, "title": "…", "from": "Concord of Care",
      "body": "…", "art": "signal",
      "options": [
        { "text": "…", "effects": { "tension": -6, "reputation": 3 }, "globalFlags": ["trade_talks"], "outcome": "…" }
      ] }
  ],
  "summit": { "title": "…", "body": "…",
    "options": [ { "text": "…", "effects": { "tension": -8, "reputation": 4 }, "globalFlags": ["accord_signed"], "outcome": "…" } ] },
  "endings": [
    { "id": "common_thread", "title": "The Common Thread", "when": { "war": false, "minReputation": 65, "maxTension": 35 },
      "text": "…", "advice": "…" }
  ]
}
```

- Events with `trigger.completedSessions` fire once when total completed sessions reach the number (oldest first). They are shown as dispatches (modal) and recorded in `save.events.triggered`.
- War becomes active when `tension >= warThreshold` at a campaign check (after sessions/events) once at least 4 sessions are complete. Once active, `save.war.active = true`; the game continues with war alerts and a war-specific ending.
- `summit` unlocks when `completedSessions >= finaleMinSessions && clock.day >= finaleMinDay` and the finals event is not done. Choosing an option leads to ending resolution. `endings[].when` keys: `war` (bool), `minReputation`, `maxTension`, `globalFlagsAll`, `globalFlagsAny`, `notGlobalFlags`. Endings are evaluated in order; first match wins. Always keep a catch-all final ending.
- Event/summit option effects: `tension` −15…+12, `reputation` −5…+5, `ziki` 0…30, `setGlobalFlags`/`globalFlags` optional, `outcome` string, `requires` optional condition (same schema, global flags/rep/tension supported via `minReputation`? Keep simple: global flags).

### 4.9 `data/quiz.json`

```json
{ "version": 1, "categories": ["Biopsychosocial model", "Prevention levels", "Client-centred work", "Empowerment", "Ethics and values", "Crisis work", "Intervention methods", "Service systems", "Recording & documentation", "Key terms"],
  "questions": [
    { "id": "vainola_01", "category": "Biopsychosocial model", "difficulty": "core | applied | challenge",
      "question": "…", "options": ["A", "B", "C", "D"], "answer": 0,
      "explanation": "2–3 sentences explaining why the answer is right and the others are wrong." }
  ] }
```

4 options per question, `answer` 0–3, unique IDs, 150+ questions, explanations required. `quiz_parts/<planet>.json` has `{ "questions": [ … ] }` (26 per planet) and is merged by `scripts/build-quiz.mjs`.

### 4.10 `data/glossary.json`

```json
{ "terms": [ { "term": "Biopsychosocial model", "category": "Theory", "definition": "…", "related": ["Holistic assessment"] } ] }
```

### 4.11 Save state (`localStorage`, exported JSON)

```json
{
  "version": 1, "createdAt": "ISO", "updatedAt": "ISO",
  "player": {
    "name": "Nova", "speciesName": "Starling",
    "creature": { … section 4.6 … }, "ship": { … section 4.6 … }
  },
  "settings": { "roles": ["family_counselling", "..."], "musicVolume": 0.35, "sfxVolume": 0.6, "textSpeed": "normal", "reducedMotion": false },
  "clock": { "day": 1, "hour": 9 },
  "currentPlanetId": "vainola",
  "ziki": 80, "reputation": 45, "tension": 30,
  "war": { "active": false, "startedDay": null },
  "hidden": { "<clientId>": { "trust": 0, "needs": 0, "risk": 0, "motivation": 0, "resources": 0 } },
  "clientFlags": { "<clientId>": ["flag"] },
  "globalFlags": [],
  "activeClients": ["clientId"],
  "unlockedCountByPlanet": { "vainola": 1 },
  "sessions": { "<clientId>": { "<sessionId>": {
    "completed": true, "day": 1, "hour": 9, "caseworkPct": 80, "documentationPct": 75,
    "documentationPicked": { "bio": { "observations": [], "needs": [], "protective": [], "risks": [], "planned": [] }, "psych": {…}, "social": {…} },
    "ideas": "…", "choices": [ { "node": "n1", "option": 0, "text": "…", "score": 4, "method": "…", "feedback": "…" } ],
    "outcome": "strong", "novelOutcomeText": "…", "zikiEarned": 42, "skipped": false, "debriefSeen": true
  } } },
  "requests": { "<clientId>:<sessionId>": {
    "clientId": "…", "sessionId": "…", "status": "pending | booked | in_session | completed | missed",
    "offered": [ { "day": 2, "hour": 10 } ], "booked": { "day": 2, "hour": 10 },
    "createdDay": 1, "missedCount": 0
  } },
  "activeSession": { "clientId": "…", "sessionId": "…", "nodeId": "n2", "choices": [ … ], "accumulated": { … }, "pendingDoc": false, "docDraft": null },
  "inbox": [ { "id": "msg_…", "day": 1, "from": "…", "subject": "…", "body": "…", "read": false, "kind": "request | missed | campaign | system" } ],
  "events": { "triggered": [], "history": [ { "id": "e1_tariff", "day": 4, "optionIndex": 0, "outcome": "…" } ], "summitDone": false, "endingId": null, "ended": false },
  "ownedCosmetics": [], "recordIds": ["clientId:sessionId"],
  "quiz": { "answered": { "<questionId>": { "correct": true, "firstTry": true } }, "streak": 0, "bestStreak": 0, "totalCorrect": 0, "totalAnswered": 0, "zikiEarned": 0 }
}
```

`saveVersion` migration: `state.js` fills missing keys from defaults on load.

## 5. Core rules (`src/core.js`)

- `clamp(n, min, max)`, `evaluateCondition(when, ctx)` — ctx `{ flags, globalFlags, hidden, global:{reputation,tension} }`.
- `applyEffects(target, effects, scale=1)` — clamps hidden/global values; returns actual deltas.
- `resolveNodeText(node, ctx)`, `visibleOptions(node, ctx)`.
- `startSession(coreState, client, session)` → live session object; `chooseOption(live, optionIndex)` → `{ next, end, option }`; applies effects/flags, updates node id. `autoResolveSession(client, session, hidden, flags, globalFlags)` returns choices/accumulated for borzoi.
- `scoreDialogue(session, live)` → `{ caseworkPct, rawScore, maxScore, minScore }` using min/max score across visited nodes + chosen options. Missing node option min/max uses all visible/raw options; terminal paths handled.
- `scoreDocumentation(session, picked, bank)` → `{ documentationPct, correct, wrong, missed, matched, feedbackLines, details }`.
- `gradeCaseworkOutcome(pct)` → `"strong" | "mixed" | "poor"`.
- `computeSessionRewards({caseworkPct, documentationPct, optionZiki, skipped, config})` → `{ ziki, baseCasework, baseDocumentation, followUpBonus }`.
- `generateOffers(state, clientIndex, sessionIndex, minDay)` → deterministic 2–3 future slots on different days/hours in `meetingHours` (no duplicates).
- `unlockEligibleClients(state, manifestClients, roles)` and `ensureRequests(state, clients, roles, gameConfig)` — creates pending requests for eligible sessions; sends inbox message.
- `bookRequest(state, key, slot)`, `advanceTime(state, hours, {clients, gameConfig})` — processes missed appointments with penalties (and reschedules the request with new offers + message), triggers day/hour changes, unlocks and campaign check.
- `completeSession(state, {client, session, live/dialogueResult, docPicked, ideas, bank, config, skipped})` — computes scores/rewards, updates hidden, stores session record, advances clock (processes missed), unlocks next sessions/clients, campaign events.
- `advanceCampaign(state, campaign)` — returns newly triggered event queue, war transitions, summit eligibility.
- `resolveEnding(state, campaign, summitOptionIndex)` → ending object.
- `makeDefaultRoles`, etc.

UI modules never re-implement rules.

## 6. 2.5D art system (`src/art.js`)

- **Creature SVG:** layered groups back-to-front: shadow ellipse, limbs, tail/fin, body path (4 shapes), pattern overlay clipped to body, face (eyes × 5, mouth × 6), clothes, accessory, cosmetics. Stretch/scale transform. All procedural paths/ellipses; palette hex colors. `renderCreature(config, {size, mood, idSuffix})`.
- **Ship SVG:** glow, hull path (6 shapes), paint gradients (9 paint palettes), engine flame, part overlay, cockpit window, player emblem. `renderShip(ship, {size, animate})`.
- **Planet SVG:** radial-gradient sphere, surface bands/continents seeded from planet id, ring/atmosphere, glow, species-silhouette vibe. `renderPlanet(planet, {size})`.
- **Space scene:** Canvas 2D starfield with 3 parallax layers reacting to pointer; CSS nebula blobs; planet nodes positioned by `map.x/y`; ship icon travels between nodes.
- **Planet surface:** layered CSS/SVG horizon silhouettes + Canvas starfield/particles. Palettes from planet data.

## 7. Economy & progression

- Ziki earned per session: `round(caseworkPct * 0.35 + documentationPct * 0.35)` + up to 10 follow-up bonus (documentation ≥ 75) + any option `effects.ziki` + campaign rewards. Borzoi-capped scores (≤45 each) produce much less.
- Shop prices 40–320 ziki; start with 80 ziki. Quiz: +5 ziki first correct, +1 for repeat, +1 streak bonus per 3 correct (max +5); wrong or borzoi gives 0.
- Clients unlock progressively: first eligible per planet at start, then one additional per planet every `unlockEverySessions` (2) completed sessions. Each client has 3+ sessions.
- Reputation 0–100, Tension 0–100. Multiple endings defined in `campaign.json`.

## 8. Automated checks

- `node scripts/validate-data.mjs` — validates JSON schemas, unique IDs, role/planet/client references, index consistency, dialogue link reachability/dead ends, condition flag references, documentation pick IDs, session counts, quiz 150+/answer keys/explanations, campaign/ending catch-all, cosmetics values.
- `node scripts/test-core.mjs` — 26 tests for conditions, scoring, booking, missed appointments, double-booking, borzoi caps, unlock flow, campaign/war/endings, save round-trip.
- `node scripts/test-content.mjs` — plays the real data files through the pure engine: every role solo to an ending, then all 91 sessions across 30 clients with all roles enabled (including borzoi-assisted sessions). Confirms all clients unlock, every session's best path scores ≥ 85, expected records score 100, war/ending branches resolve, and the final ending is reachable.
- Browser smoke tests were run at desktop (1440×900) and compact (800×618) viewports, covering title, creator, borzoi overlay, game shell, map travel, smart device (home/calendar/records/shop/quiz/glossary), meeting, documentation, debrief, dispatch, war, summit and ending UI.

## 9. Implementation notes (v1)

- **Content totals:** 6 planets, 30 clients, 91 sessions (every client has 3 sessions; Orrin Slateback on Ferrosol has 4), 409 dialogue nodes, 1,528 response options, 156 quiz questions (26 per planet), 82 glossary terms, 25 cosmetic items.
- **Roles by planet:** Väinölä (family, school, rehabilitation, couples, service/political), Kryllos (school, individual, art-based, family, service/political), Thalassar (individual/grief, couples, art-based, individual/crisis, service/political), Ferrosol (rehabilitation ×2, family, service guidance, individual/political), Epoch (service guidance, art-based, school, family, individual/political), Prismara (couples, school, family, art-based, service/political).
- **Actual `src/core.js` API:** `evaluateCondition`, `buildContext`, `ensureClientState`, `applyEffects`, `resolveNodeText`, `visibleOptions`, `resolveStartNode`, `startDialogue`, `stepDialogue`, `autoCompleteDialogue`, `autoResolveDialogue`, `scoreDialogue`, `gradeOutcome`, `emptyPicked`, `normalizePicked`, `scoreDocumentation`, `autoFillDocumentation`, `computeSessionRewards`, `generateOffers`, `sessionPrerequisitesMet`, `ensureRequests`, `applyUnlockWave`, `bookRequest`, `refreshPendingOffers`, `markRequestMissed`, `advanceTime`, `hoursUntilNextDay`, `endDay`, `travelTo`, `canStartSession`, `startMeeting`, `finishDialoguePhase`, `completeSession`, `availableCampaignEvents`, `visibleCampaignOptions`, `checkWar`, `advanceCampaign`, `resolveEventOption`, `isSummitAvailable`, `chooseEnding`, `resolveSummitOption`, `postSessionPipeline`, `initGameState`. The older pseudocode list above is kept for design intent; these are the exported names the UI imports.
- **Dialogue loop:** each selected option applies hidden/global effects, records flags, appends the player's line and the next resolved node to `live.transcript`, and scores the path using the min/max of every option at each visited decision node. `live.skipped` caps the score at 45%. `next: "END"` ends directly; a terminal `"end": true` node displays its text and enables the Finish button.
- **Active session persistence:** `state.activeSession` stores `{clientId, sessionId, requestKey, live, skipped, pendingDoc, docPicked, docIdeas, startedDay, startedHour}`. It autosaves after each dialogue choice and chip toggle, so reloading mid-meeting resumes the dialogue or the half-written paper form. Submitting the record calls `completeSession` + `postSessionPipeline`, clears `activeSession`, and opens the debrief; the campaign flow runs when the debrief is closed.
- **Campaign tuning:** `warThreshold: 78`, `warMinSessions: 3`, `finaleMinSessions: 6`, `finaleMinDay: 4`, `unlockEverySessions: 2`. Six leader cases can set `vainola_wellbeing_pact`, `kryllos_chorus_accord`, `thalassar_dream_tide_treaty`, `ferrosol_safety_pact`, `epoch_unraveling_accord`, `prismara_tariff_truce`; having any of them unlocks the "Uses the accords you helped broker" option in the Midnight Signal and the summit's "Accord of Accords" option. Seven endings are ordered in `campaign.json` (three peaceful/catch-all, Accord of Accords, and war-specific endings).
- **Unlocking:** `applyUnlockWave` uses `wave = 1 + floor(completedSessions / unlockEverySessions)` and activates eligible (enabled-role) clients per planet in manifest order. Existing active clients stay in the caseload if a role is later disabled; re-enabling roles and saving Options catches up in the next wave.
- **Save additions:** `meta.warModalSeen` and `meta.summitHintShown` support dispatch flow; `inbox` messages carry `kind` (`request`, `missed`, `campaign`, `system`). All are filled with defaults by `hydrateSave`.
- **Rendering layers:** `#app` holds title/creator/game shell; `#overlay-root` holds modal/settings/study; `#device-root` holds the smart device; `#campaign-root` holds dispatches/war/summit/endings; `#meeting-root` holds meeting, documentation and debrief; `#toast-root` holds bottom-right notifications. Borzoi overlay is appended to `<body>` with z-index 9000.
- **Audio:** one lazily-created WebAudio context with separate music/SFX gains, a generated ambient pad + sparkle loop, short synthesized SFX, and a ~4.3 s kazoo-like borzoi gallop melody. Audio unlock is attached to the first pointer/key gesture.
