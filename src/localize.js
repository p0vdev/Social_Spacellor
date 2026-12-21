// Applies the Finnish content overlay (data/i18n/fi.json) onto a deep clone of the English data.
// IDs, flags, answers and scores are never translated; only human-readable fields are replaced.

import { deepClone } from './core.js';

function assignArray(dst, src) {
  if (!Array.isArray(dst) || !Array.isArray(src)) return;
  for (let i = 0; i < Math.min(dst.length, src.length); i++) if (typeof src[i] === 'string') dst[i] = src[i];
}

export function applyFiData(raw, fi) {
  const out = deepClone(raw);
  if (!fi || typeof fi !== 'object') return out;

  // Roles
  if (fi.roles) {
    for (const r of out.roles || []) {
      const o = fi.roles[r.id];
      if (!o) continue;
      if (o.label) r.label = o.label;
      if (o.short) r.short = o.short;
      if (o.description) r.description = o.description;
      if (Array.isArray(o.typicalMethods)) r.typicalMethods = [...o.typicalMethods];
    }
  }

  // Planets
  if (fi.planets) {
    for (const p of out.planets || []) {
      const o = fi.planets[p.id];
      if (!o) continue;
      for (const k of ['tagline', 'description', 'look', 'culture', 'politics', 'supernatural']) if (o[k]) p[k] = o[k];
      if (o.species && p.species) {
        if (o.species.description) p.species.description = o.species.description;
        if (Array.isArray(o.species.traits)) p.species.traits = [...o.species.traits];
      }
      if (o.leader && p.leader && o.leader.title) p.leader.title = o.leader.title;
      if (o.dispute && p.dispute) {
        for (const k of ['title', 'summary']) if (o.dispute[k]) p.dispute[k] = o.dispute[k];
        if (Array.isArray(o.dispute.factions) && Array.isArray(p.dispute.factions)) {
          for (let i = 0; i < Math.min(o.dispute.factions.length, p.dispute.factions.length); i++) {
            if (o.dispute.factions[i].name) p.dispute.factions[i].name = o.dispute.factions[i].name;
            if (o.dispute.factions[i].goal) p.dispute.factions[i].goal = o.dispute.factions[i].goal;
          }
        }
      }
    }
  }

  // Documentation bank
  if (fi.documentation && out.documentation) {
    if (fi.documentation.categories) {
      for (const cat of out.documentation.categories || []) if (fi.documentation.categories[cat.id]) cat.label = fi.documentation.categories[cat.id];
    }
    if (fi.documentation.sections) {
      for (const [sid, section] of Object.entries(out.documentation.sections || {})) {
        const o = fi.documentation.sections[sid];
        if (!o) continue;
        if (o.label) section.label = o.label;
        if (o.hint) section.hint = o.hint;
        if (o.options) {
          for (const [catId, map] of Object.entries(o.options)) {
            const arr = section.options && section.options[catId];
            if (!Array.isArray(arr) || !map) continue;
            for (const opt of arr) if (typeof map[opt.id] === 'string') opt.label = map[opt.id];
          }
        }
      }
    }
  }

  // Cosmetics
  if (fi.cosmetics) {
    for (const item of out.cosmetics || []) {
      const o = fi.cosmetics[item.id];
      if (!o) continue;
      if (o.name) item.name = o.name;
      if (o.description) item.description = o.description;
    }
  }

  // Clients, sessions, nodes and options
  if (fi.clients) {
    for (const c of out.clients || []) {
      const o = fi.clients[c.id];
      if (!o) continue;
      for (const k of ['ageStage', 'tagline', 'summary', 'pronouns']) if (o[k]) c[k] = o[k];
      if (o.situation && c.situation) {
        for (const k of ['developmentalStage', 'biological', 'psychological', 'social']) if (o.situation[k]) c.situation[k] = o.situation[k];
        for (const k of ['serviceNeeds', 'wishes', 'riskFactors', 'protectiveFactors', 'strengths']) {
          if (Array.isArray(o.situation[k]) && Array.isArray(c.situation[k])) assignArray(c.situation[k], o.situation[k]);
        }
      }
      if (o.political && c.political && o.political.stakes) c.political.stakes = o.political.stakes;
      if (Array.isArray(o.methods) && Array.isArray(c.methods)) assignArray(c.methods, o.methods);
      if (o.sessions) {
        for (const s of c.sessions || []) {
          const so = o.sessions[s.id];
          if (!so) continue;
          for (const k of ['title', 'summary', 'requestMessage']) if (so[k]) s[k] = so[k];
          if (so.outcomes && s.outcomes) for (const k of ['strong', 'mixed', 'poor']) if (so.outcomes[k]) s.outcomes[k] = so.outcomes[k];
          if (so.debrief && s.debrief) for (const k of ['method', 'whatWentWell', 'alternatives', 'theory']) if (so.debrief[k]) s.debrief[k] = so.debrief[k];
          if (so.documentation && s.documentation && so.documentation.feedback) s.documentation.feedback = so.documentation.feedback;
          if (so.nodes) {
            for (const [nid, node] of Object.entries(s.nodes || {})) {
              const no = so.nodes[nid];
              if (!no) continue;
              if (no.text) node.text = no.text;
              if (Array.isArray(no.textVariants) && Array.isArray(node.textVariants)) {
                for (let i = 0; i < Math.min(no.textVariants.length, node.textVariants.length); i++) if (no.textVariants[i]) node.textVariants[i].text = no.textVariants[i];
              }
              if (Array.isArray(no.options) && Array.isArray(node.options)) {
                for (let i = 0; i < Math.min(no.options.length, node.options.length); i++) {
                  const oo = no.options[i];
                  const dest = node.options[i];
                  if (!oo) continue;
                  if (oo.text) dest.text = oo.text;
                  if (oo.feedback) dest.feedback = oo.feedback;
                  if (oo.method) dest.method = oo.method;
                }
              }
            }
          }
        }
      }
    }
  }

  // Campaign
  if (fi.campaign && out.campaign) {
    if (fi.campaign.events) {
      for (const ev of out.campaign.events || []) {
        const o = fi.campaign.events[ev.id];
        if (!o) continue;
        for (const k of ['title', 'from', 'body']) if (o[k]) ev[k] = o[k];
        if (Array.isArray(o.options) && Array.isArray(ev.options)) {
          for (let i = 0; i < Math.min(o.options.length, ev.options.length); i++) {
            if (o.options[i].text) ev.options[i].text = o.options[i].text;
            if (o.options[i].outcome) ev.options[i].outcome = o.options[i].outcome;
          }
        }
      }
    }
    if (fi.campaign.summit && out.campaign.summit) {
      const o = fi.campaign.summit;
      for (const k of ['title', 'from', 'body']) if (o[k]) out.campaign.summit[k] = o[k];
      if (Array.isArray(o.options)) {
        for (let i = 0; i < Math.min(o.options.length, (out.campaign.summit.options || []).length); i++) {
          if (o.options[i].text) out.campaign.summit.options[i].text = o.options[i].text;
          if (o.options[i].outcome) out.campaign.summit.options[i].outcome = o.options[i].outcome;
        }
      }
    }
    if (fi.campaign.endings) {
      for (const e of out.campaign.endings || []) {
        const o = fi.campaign.endings[e.id];
        if (!o) continue;
        for (const k of ['title', 'text', 'advice']) if (o[k]) e[k] = o[k];
      }
    }
  }

  // Quiz
  if (fi.quiz && out.quiz) {
    const catMap = fi.quiz.categories || {};
    if (Array.isArray(out.quiz.categories)) out.quiz.categories = out.quiz.categories.map((c) => catMap[c] || c);
    if (fi.quiz.questions) {
      for (const q of out.quiz.questions || []) {
        const o = fi.quiz.questions[q.id];
        if (!o) continue;
        if (o.question) q.question = o.question;
        if (Array.isArray(o.options) && Array.isArray(q.options)) assignArray(q.options, o.options);
        if (o.explanation) q.explanation = o.explanation;
        if (catMap[q.category]) q.category = catMap[q.category];
        if (fi.quiz.difficulty && q.difficulty && fi.quiz.difficulty[q.difficulty]) q.difficulty = fi.quiz.difficulty[q.difficulty];
      }
    }
  }

  // Glossary
  const glossaryOverlay = Array.isArray(fi.glossary) ? fi.glossary : (fi.glossary && Array.isArray(fi.glossary.terms) ? fi.glossary.terms : null);
  if (glossaryOverlay && Array.isArray(out.glossary)) {
    const byOrig = new Map(glossaryOverlay.map((t) => [t.orig, t]));
    out.glossary = out.glossary.map((term) => {
      const o = byOrig.get(term.term);
      if (!o) return term;
      return { ...term, term: o.term || term.term, category: o.category || term.category, definition: o.definition || term.definition, related: Array.isArray(o.related) ? o.related : term.related };
    });
  }

  // Extension modules
  if (fi.extensions) {
    for (const mod of out.extensions || []) {
      const o = fi.extensions[mod.id];
      if (!o) continue;
      if (o.text) mod.text = o.text;
      if (Array.isArray(o.options) && Array.isArray(mod.options)) {
        for (let i = 0; i < Math.min(o.options.length, mod.options.length); i++) {
          if (o.options[i].text) mod.options[i].text = o.options[i].text;
          if (o.options[i].feedback) mod.options[i].feedback = o.options[i].feedback;
          if (o.options[i].method) mod.options[i].method = o.options[i].method;
        }
      }
    }
  }

  return out;
}
