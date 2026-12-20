# Social Spacellor — Content Review

All case content is fictional and written for learning and reflection. It is **not** clinical advice, diagnosis, or a replacement for supervised practice.

## Professional accuracy checklist (every case)

- [ ] No illness diagnosis; observations, needs, functioning, strengths, support only.
- [ ] Respectful, person-first language; no graphic exploitation.
- [ ] Self-determination & participation; best response is not deciding for the client.
- [ ] Confidentiality & clear boundaries; safety limits explained honestly.
- [ ] Strengths & protective factors named.
- [ ] Realistic services & methods; debrief names the method.
- [ ] Prevention level consistent with situation.
- [ ] Hidden variables change plausibly.
- [ ] Crisis content safe: safety planning, crisis contacts, no methods/details.
- [ ] All names/species/institutions invented.

## Human review tracker (sosionomi student)

| Planet | Clients | Topics needing careful review | Status |
|---|---|---|---|
| Väinölä | 5 | Family conflict & child welfare concern, school attendance, substance use recovery, couple caregiving strain, political budget dispute | ☐ To review |
| Kryllos | 5 | Hive-mind autonomy & identity, youth leaving collective, school belonging, service guidance, political secession tension | ☐ To review |
| Thalassar | 5 | Grief & loss, self-harm/suicidal ideation (indirect, safety-focused), couple crisis, psychic dream-sharing consent, political treaty | ☐ To review |
| Ferrosol | 5 | Substance use (emberbrew), workplace injury & rehabilitation, family expectations, financial/housing strain, guild political conflict | ☐ To review |
| Epoch | 5 | Time-displacement & disorientation, memory anomalies, school stress, family roles, political temporal policy | ☐ To review |
| Prismara | 5 | Relationship/family diversity, media pressure & reputation, school belonging, service access, presidential political dispute & war risk | ☐ To review |

## Review instructions

1. Read `data/cases/<planet>/<client>.json` plus documentation picks.
2. Run `node scripts/validate-data.mjs`.
3. Ask: respectful and plausible? Avoids diagnosis and blame? Honours wishes? Risks handled safely?
4. Record wording changes here and update JSON. Mark row reviewed when all five clients are checked.
5. Pay special attention to crisis content (Thalassar) and child welfare / substance use content (Väinölä, Ferrosol).

Automated checks verify structure, not tone or professional nuance.
