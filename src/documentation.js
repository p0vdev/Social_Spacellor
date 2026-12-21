// Simpler biopsychosocial paper record (one section at a time: Biological / Psychological / Social / Ideas)
// and the session debrief. Client feedback happens before this screen (src/feedback.js).

import {
  emptyPicked,
  normalizePicked,
  autoFillDocumentation,
  completeSession,
  postSessionPipeline,
  DEFAULT_SCORING,
  formatHour,
  formatSlot,
  formatDuration,
  buildClientFeedback,
  scoreDocumentation
} from './core.js';
import { renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { runBorzoi } from './borzoi.js';
import { svgIcon, zikiIcon, toast, openModal } from './ui.js';
import { t, docFeedbackLines, clientFeedbackText } from './i18n.js';

const SECTION_ORDER = ['bio', 'psych', 'social', 'ideas'];

function meetingRoot() {
  let root = document.querySelector('#meeting-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'meeting-root';
    document.body.appendChild(root);
  }
  return root;
}

function clearMeetingRoot() {
  const root = meetingRoot();
  while (root.firstChild) root.removeChild(root.firstChild);
}

function countPickedBySection(picked, bank) {
  const counts = {};
  for (const [sectionId, cats] of Object.entries(bank.sections || {})) {
    let total = 0;
    for (const cat of bank.categories || []) {
      total += (picked[sectionId] && Array.isArray(picked[sectionId][cat.id]) ? picked[sectionId][cat.id].length : 0);
    }
    counts[sectionId] = total;
  }
  return counts;
}

/** Readable paper summary for a saved record (used in the report modal and debrief). */
export function reportPreviewHtml(ctx, client, session, rec) {
  const { data } = ctx;
  const bank = data.documentation;
  const meta = data.docMeta.index;
  const picked = rec.documentationPicked || {};
  const planet = data.planetById.get(client.planetId);
  const role = data.roleById.get(client.role);
  const sectionsHtml = Object.entries(bank.sections || {}).map(([sectionId, section]) => {
    const blocks = (bank.categories || []).map((cat) => {
      const ids = picked[sectionId] && Array.isArray(picked[sectionId][cat.id]) ? picked[sectionId][cat.id] : [];
      if (!ids.length) return '';
      return `<div class="paper-cat"><span class="paper-cat-label">${esc(cat.label)}</span><div class="paper-chips">${ids.map((id) => `<span class="paper-chip">${esc((meta[id] && meta[id].label) || id)}</span>`).join('')}</div></div>`;
    }).join('');
    return `<section class="paper-section"><h4>${esc(section.label)}</h4>${blocks || `<p class="paper-empty">${esc(t('No entries recorded in this section.'))}</p>`}</section>`;
  }).join('');
  return `
    <div class="paper-sheet record-paper compact-report">
      <header class="paper-head">
        <div><span class="paper-kicker">${esc(t('Concord of Care · Interstellar Social Services'))}</span><h2>${esc(t('Biopsychosocial record'))}</h2></div>
        <div class="paper-score-box"><span>${esc(t('Conversation'))}</span><strong>${rec.caseworkPct}%</strong><span>${esc(t('Record'))}</span><strong>${rec.documentationPct}%</strong></div>
      </header>
      <div class="paper-meta-grid">
        <div><span>${esc(t('Client'))}</span><strong>${esc(client.name)}</strong></div>
        <div><span>${esc(t('Role'))}</span><strong>${esc(role ? role.label : client.role)}</strong></div>
        <div><span>${esc(t('Planet'))}</span><strong>${esc(planet ? planet.name : client.planetId)}</strong></div>
        <div><span>${esc(t('Session'))}</span><strong>${esc(session.title)} (${esc(t('visit {n}', { n: session.visit }))})</strong></div>
        <div><span>${esc(t('Date & time'))}</span><strong>${esc(t('Day {day} · {time} · {duration}', { day: rec.day, time: formatHour(rec.hour), duration: formatDuration(rec.durationMin || session.durationMin) }))}</strong></div>
        <div><span>${esc(t('Recorded by'))}</span><strong>${esc((ctx.state.player && ctx.state.player.name) || 'Spacellor')}</strong></div>
      </div>
      ${rec.skipped ? `<div class="paper-stamp">${esc(t('Borzoi-assisted — conversation capped at {casework}%, record at {record}%', { casework: ctx.data.config.scoring.borzoiCaseworkCap, record: ctx.data.config.scoring.borzoiDocumentationCap }))}</div>` : ''}
      ${sectionsHtml}
      <section class="paper-section paper-ideas"><h4>${esc(t('Ideas'))} <small>${esc(t('(free text, not scored)'))}</small></h4><p class="paper-ideas-text">${esc(rec.ideas || '').replace(/\n/g, '<br>') || `<em>${esc(t('No ideas written.'))}</em>`}</p></section>
      ${rec.borzoiSummary && rec.borzoiSummary.quote ? `<section class="paper-section"><h4>${esc(t('Client’s voice'))} <small>${esc(t('(borzoi handover)'))}</small></h4><p class="paper-ideas-text">${esc(rec.borzoiSummary.quote)}</p></section>` : ''}
      <div class="paper-foot"><span>${esc(t('Observations and support needs only — no diagnoses.'))}</span><span>${esc(client.name)} · ${esc(session.title)}</span></div>
    </div>`;
}

function openReportModal(ctx, client, session, rec) {
  openModal({
    title: `${esc(client.name)} — ${esc(session.title)}`,
    icon: 'records',
    html: reportPreviewHtml(ctx, client, session, rec),
    className: 'report-modal',
    buttons: [{ text: esc(t('Close')), kind: 'btn-ghost' }]
  });
}

/** Open the documentation paper for state.activeSession (pendingDoc true). */
export function openDocumentation(ctx, client, session) {
  const { state, data } = ctx;
  const active = state.activeSession;
  if (!active || active.clientId !== client.id || active.sessionId !== session.id) {
    toast(t('No meeting is waiting for a record.'), { type: 'warn' });
    return;
  }
  const bank = data.documentation;
  const config = data.config;
  const sc = { ...DEFAULT_SCORING, ...((config && config.scoring) || {}) };
  const planet = data.planetById.get(client.planetId) || data.planets[0];
  let picked = active.docPicked ? normalizePicked(active.docPicked, bank) : emptyPicked(bank);
  if (!active.live) active.live = { choices: [], rawScore: 0, minPossible: 0, maxPossible: 0, transcript: [], skipped: false };
  if (!Array.isArray(active.live.choices)) active.live.choices = [];
  const handover = active.live.borzoiHandover || null;
  const durationMin = active.durationMin || active.live.durationMin || session.durationMin;
  let currentSection = 'bio';
  let busy = false;

  clearMeetingRoot();
  const layer = document.createElement('div');
  layer.className = 'doc-layer';
  meetingRoot().appendChild(layer);

  function sectionLabelFor(id) {
    if (id === 'ideas') return t('Ideas');
    const sec = bank.sections && bank.sections[id];
    return sec ? sec.label : id;
  }

  function renderForm() {
    busy = false;
    layer.innerHTML = `
      <div class="doc-topbar">
        <div class="doc-topbar-title"><span class="hud-logo">✶</span><div><span class="eyebrow">${esc(t('Biopsychosocial record · {client} · {when}', { client: client.name, when: formatSlot({ day: active.startedDay, hour: active.startedHour }) }))}</span><strong>${esc(session.title)}</strong></div></div>
        <div class="doc-topbar-actions">
          <span class="doc-autosave">${svgIcon('records')} ${esc(t('Draft autosaves'))}</span>
          <button class="btn btn-borzoi btn-small" id="doc-borzoi"><span class="borzoi-mini">🐕</span> ${esc(t('Let me do this for you'))}</button>
          <button class="btn btn-primary" id="doc-submit-top">${esc(t('Submit record →'))}</button>
        </div>
      </div>
      <div class="doc-scroll" id="doc-scroll">
        <div class="paper-sheet doc-paper simple-report">
          <header class="paper-head">
            <div><span class="paper-kicker">${esc(t('Concord of Care · Interstellar Social Services'))}</span><h1>${esc(t('Biopsychosocial record'))}</h1><p class="paper-sub">${esc(t('A simpler form: choose one section at a time, tick only what the conversation supports, and leave your own reflection in Ideas. No diagnoses.'))}</p></div>
            <div class="paper-client-stamp">${renderCreature(client.portrait, { size: 96, decorative: true })}<div><strong>${esc(client.name)}</strong><span>${esc(client.pronouns)} · ${esc(planet.name)}</span></div></div>
          </header>
          <div class="paper-meta-grid">
            <div><span>${esc(t('Role'))}</span><strong>${esc(data.roleById.get(client.role) ? data.roleById.get(client.role).label : client.role)}</strong></div>
            <div><span>${esc(t('Session'))}</span><strong>${esc(session.title)} (${esc(t('visit {n}', { n: session.visit }))})</strong></div>
            <div><span>${esc(t('Date & time'))}</span><strong>${esc(t('Day {day} · {time} · {duration}', { day: active.startedDay, time: formatHour(active.startedHour), duration: formatDuration(durationMin) }))}</strong></div>
            <div><span>${esc(t('Recorded by'))}</span><strong>${esc((state.player && state.player.name) || 'Spacellor')}</strong></div>
          </div>

          ${handover ? `<div class="borzoi-handover">
            <div class="borzoi-handover-head"><span class="borzoi-handover-title"><span class="borzoi-mini">🐕</span> ${esc(t('Borzoi handover'))}</span><span class="pill pill-soft">${esc(formatDuration(handover.durationMin || durationMin))}</span></div>
            <blockquote class="borzoi-quote">${esc(handover.quote || t('The borzoi listened carefully, made space for what mattered, and wrote a short record for you to check.'))}</blockquote>
            <p class="borzoi-handover-note">${esc(t('He has pre-filled part of the report from what he heard. Check every tick, change anything that does not fit, add your Ideas — or press “Let me do this for you” and he will submit it for you (record score capped at 45%).'))}</p>
          </div>` : ''}

          <div class="doc-tabs" role="tablist" aria-label="${esc(t('Record sections'))}">
            ${SECTION_ORDER.map((sid) => `<button type="button" class="doc-tab" data-doc-tab="${sid}" role="tab" aria-selected="${sid === currentSection}"><span class="doc-tab-name">${esc(sectionLabelFor(sid))}</span><span class="doc-tab-count" data-count-for="${sid}">0</span></button>`).join('')}
          </div>

          <div class="doc-panels">
            ${Object.entries(bank.sections || {}).map(([sectionId, section]) => `
              <section class="doc-tab-panel" data-panel="${sectionId}" ${sectionId === currentSection ? '' : 'hidden'}>
                <div class="doc-section-head"><h2>${esc(section.label)}</h2><p>${esc(section.hint || '')}</p></div>
                ${(bank.categories || []).map((cat) => `
                  <div class="doc-category">
                    <h3>${esc(cat.label)}</h3>
                    <div class="pick-grid">
                      ${((section.options && section.options[cat.id]) || []).map((opt) => {
                        const on = Boolean(picked[sectionId][cat.id].includes(opt.id));
                        return `<button type="button" class="pick-chip ${on ? 'active' : ''}" data-section="${sectionId}" data-cat="${cat.id}" data-id="${esc(opt.id)}" aria-pressed="${on}"><span class="pick-check">${on ? '✓' : ''}</span><span>${esc(opt.label)}</span></button>`;
                      }).join('')}
                    </div>
                  </div>`).join('')}
              </section>`).join('')}
            <section class="doc-tab-panel doc-ideas-panel" data-panel="ideas" ${currentSection === 'ideas' ? '' : 'hidden'}>
              <div class="doc-section-head"><h2>${esc(t('Ideas'))} <small>${esc(t('(free text — not scored)'))}</small></h2><p>${esc(t('What are you wondering about? What would you like to remember, try next, or ask in supervision? Write in your own voice.'))}</p></div>
              <textarea id="doc-ideas" class="ideas-input" rows="7" placeholder="${esc(t("e.g. I noticed how much calmer the room became when we named the feeling out loud. Next time I want to ask more about what support already exists in the family's network…"))}">${esc(active.docIdeas || '')}</textarea>
            </section>
          </div>

          <div class="doc-wizard-nav">
            <button type="button" class="btn btn-ghost btn-small" id="doc-prev">${esc(t('← Previous'))}</button>
            <span class="doc-step" id="doc-step"></span>
            <button type="button" class="btn btn-primary btn-small" id="doc-next">${esc(t('Next →'))}</button>
          </div>
          <footer class="paper-foot"><span>${esc(t('Observations and support needs only — no diagnoses.'))}</span><span>${esc(t('Draft for {client} · {session}', { client: client.name, session: session.title }))}</span></footer>
        </div>
        <div class="doc-bottom-actions">
          <span>${esc(t('Less-supported picks cost half a point; missed key notes are simply not counted. You can move between sections freely and edit before submitting.'))}</span>
          <button class="btn btn-primary btn-big" id="doc-submit-bottom">${esc(t('Submit record & read debrief →'))}</button>
        </div>
      </div>`;

    layer.querySelectorAll('.pick-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const { section, cat, id } = chip.dataset;
        const arr = picked[section][cat];
        const idx = arr.indexOf(id);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(id);
        chip.classList.toggle('active', idx < 0);
        chip.setAttribute('aria-pressed', idx < 0);
        chip.querySelector('.pick-check').textContent = idx < 0 ? '✓' : '';
        active.docPicked = picked;
        sfx('click');
        ctx.save();
        updateCounts();
      });
    });

    const ideasEl = layer.querySelector('#doc-ideas');
    ideasEl.addEventListener('input', () => {
      active.docIdeas = ideasEl.value;
      ctx.save();
    });

    layer.querySelectorAll('[data-doc-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        sfx('click');
        showSection(tab.dataset.docTab, { scrollTop: true });
      });
    });
    layer.querySelector('#doc-prev').addEventListener('click', () => {
      const i = SECTION_ORDER.indexOf(currentSection);
      if (i > 0) { sfx('click'); showSection(SECTION_ORDER[i - 1], { scrollTop: true }); }
    });
    layer.querySelector('#doc-next').addEventListener('click', () => {
      const i = SECTION_ORDER.indexOf(currentSection);
      if (i < SECTION_ORDER.length - 1) { sfx('click'); showSection(SECTION_ORDER[i + 1], { scrollTop: true }); }
      else doSubmit();
    });

    layer.querySelector('#doc-borzoi').addEventListener('click', () => {
      if (busy) return;
      sfx('click');
      runBorzoi(() => {
        const autoPicked = autoFillDocumentation(session, bank, 0.6);
        active.docPicked = autoPicked;
        if (!active.docIdeas || !String(active.docIdeas).trim()) {
          active.docIdeas = t('The borzoi glanced at the paper, thumped his tail, and wrote: "Client was listened to. A kind note matters. Follow-up is booked."');
        }
        ctx.save();
        submitRecord({ skipped: true, picked: autoPicked, ideas: active.docIdeas || '' });
      });
    });

    const doSubmit = () => {
      if (busy) return;
      active.docPicked = picked;
      active.docIdeas = ideasEl.value;
      submitRecord({ skipped: false, picked, ideas: ideasEl.value });
    };
    layer.querySelector('#doc-submit-top').addEventListener('click', doSubmit);
    layer.querySelector('#doc-submit-bottom').addEventListener('click', doSubmit);
    updateCounts();
    showSection(currentSection, { scrollTop: false });
  }

  function updateCounts() {
    const counts = countPickedBySection(picked, bank);
    for (const [sectionId, n] of Object.entries(counts)) {
      const el = layer.querySelector(`[data-count-for="${sectionId}"]`);
      if (el) el.textContent = String(n);
    }
  }

  function showSection(sectionId, { scrollTop = false } = {}) {
    if (!SECTION_ORDER.includes(sectionId)) sectionId = 'bio';
    currentSection = sectionId;
    layer.querySelectorAll('.doc-tab-panel').forEach((panel) => { panel.hidden = panel.dataset.panel !== sectionId; });
    layer.querySelectorAll('.doc-tab').forEach((tab) => {
      const activeTab = tab.dataset.docTab === sectionId;
      tab.classList.toggle('active', activeTab);
      tab.setAttribute('aria-selected', String(activeTab));
    });
    const idx = SECTION_ORDER.indexOf(sectionId);
    const stepEl = layer.querySelector('#doc-step');
    if (stepEl) stepEl.textContent = t('Step {i} of {n} · {section}', { i: idx + 1, n: SECTION_ORDER.length, section: sectionLabelFor(sectionId) });
    const prev = layer.querySelector('#doc-prev');
    const next = layer.querySelector('#doc-next');
    if (prev) prev.disabled = idx === 0;
    if (next) next.textContent = idx === SECTION_ORDER.length - 1 ? t('Submit record & read debrief →') : t('Next: {section} →', { section: sectionLabelFor(SECTION_ORDER[idx + 1]) });
    if (scrollTop) {
      const scroller = layer.querySelector('#doc-scroll');
      if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function submitRecord({ skipped = false, picked: finalPicked = null, ideas = '' }) {
    if (busy) return;
    busy = true;
    sfx('page');
    const live = active.live;
    const cleanPicked = normalizePicked(finalPicked || picked, bank);
    // Ensure the borzoi handover (client voice) is stored when the borzoi submitted the paper.
    if (skipped && live && !live.borzoiHandover) {
      const fb = buildClientFeedback(client, session, live, { config });
      live.borzoiHandover = { outcome: fb.outcome, quote: clientFeedbackText(fb), hintIds: fb.hints.map((h) => h.id), durationMin };
    }
    const res = completeSession(state, client, session, live, {
      picked: cleanPicked,
      ideas,
      bank,
      config,
      skipped,
      clients: data.clients
    });
    let pipeline = { newClients: [], newRequests: [], pendingEvents: [], warStarted: false };
    try {
      pipeline = postSessionPipeline(state, { clients: data.clients, planets: data.planets, config, campaign: data.campaign });
    } catch (err) {
      console.warn('Post-session pipeline failed', err);
    }
    ctx.save();
    sfx(skipped ? 'message' : 'success');
    renderDebrief(res, pipeline);
  }

  function shiftChips(record) {
    const totals = { trust: 0, needs: 0, risk: 0, motivation: 0, resources: 0, reputation: 0, tension: 0 };
    for (const ch of record.choices || []) {
      const a = ch.effectsApplied || {};
      totals.trust += a.hidden?.trust || 0;
      totals.needs += a.hidden?.needs || 0;
      totals.risk += a.hidden?.risk || 0;
      totals.motivation += a.hidden?.motivation || 0;
      totals.resources += a.hidden?.resources || 0;
      totals.reputation += a.reputation || 0;
      totals.tension += a.tension || 0;
    }
    const labels = { trust: t('Trust'), needs: t('Needs understood'), risk: t('Risk'), motivation: t('Motivation'), resources: t('Resources'), reputation: t('Reputation'), tension: t('Tension') };
    const goodWhenUp = { trust: true, needs: true, risk: false, motivation: true, resources: true, reputation: true, tension: false };
    const chips = [];
    for (const [key, val] of Object.entries(totals)) {
      if (!val) continue;
      const good = val > 0 ? goodWhenUp[key] : !goodWhenUp[key];
      const arrow = val > 0 ? '↑' : '↓';
      chips.push(`<span class="shift-chip ${good ? 'shift-good' : 'shift-bad'}">${esc(labels[key])} <strong>${arrow}</strong> ${esc(good ? t('helped') : t('suffered'))}</span>`);
    }
    if (!chips.length) chips.push(`<span class="shift-chip shift-neutral">${esc(t('No big shifts this time — steady presence counts too.'))}</span>`);
    return chips.join('');
  }

  function renderDebrief(res, pipeline) {
    const { record, casework, documentation, rewards, outcome, outcomeText } = res;
    const rec = state.sessions[client.id][session.id];
    const debrief = session.debrief || {};
    const qualityLabel = { best: t('Especially helpful'), good: t('Helpful'), mixed: t('Mixed'), poor: t('Not helpful'), harmful: t('Harmful') };
    const qualityClass = { best: 'q-best', good: 'q-good', mixed: 'q-mixed', poor: 'q-poor', harmful: 'q-harmful' };
    const outcomeLabel = { strong: t('Strong session'), mixed: t('Mixed session'), poor: t('Difficult session') }[outcome] || t('Session complete');
    const docFeedback = documentation.feedback || rec.documentationFeedback || '';
    const lines = docFeedbackLines(documentation);
    const borzoi = rec.borzoiSummary || (rec.skipped && rec.liveBorzoiSummary) || null;
    const environmentNote = (pipeline.pendingEvents && pipeline.pendingEvents.length) || pipeline.warStarted
      ? t('A Concord dispatch is waiting. Finish reading this debrief to see it.')
      : pipeline.newRequests && pipeline.newRequests.length
        ? t(pipeline.newRequests.length === 1 ? '{n} new request is waiting on your smart device.' : '{n} new requests are waiting on your smart device.', { n: pipeline.newRequests.length })
        : t('Check your smart device for messages and follow-up requests.');

    clearMeetingRoot();
    const layer = document.createElement('div');
    layer.className = 'debrief-layer';
    layer.style.setProperty('--sky-top', (planet.palette && planet.palette.skyTop) || '#101030');
    layer.style.setProperty('--accent', (planet.palette && planet.palette.accent) || '#ffd166');
    layer.style.setProperty('--accent2', (planet.palette && planet.palette.accent2) || '#6ff2e0');
    layer.innerHTML = `
      <div class="debrief-scroll">
        <div class="debrief-shell">
          <header class="debrief-hero">
            <div class="debrief-hero-copy">
              <span class="eyebrow">${esc(t('Debrief · {client} · {session} · {duration}', { client: client.name, session: session.title, duration: formatDuration(rec.durationMin || durationMin) }))}</span>
              <h1>${esc(outcomeLabel)} <span class="outcome-dot ${outcome}"></span></h1>
              <p class="debrief-outcome-text">${esc(outcomeText)}</p>
              <div class="debrief-shift-row"><span class="shift-label">${esc(t('How the relationship & galaxy shifted:'))}</span>${shiftChips(rec)}</div>
            </div>
            <div class="debrief-portrait">${renderCreature(client.portrait, { size: 190, decorative: true })}</div>
          </header>

          ${rec.skipped ? `<div class="notice notice-warn">${'🐕'} <strong>${esc(t('The borzoi did part of this task.'))}</strong> ${esc(t('Conversation score was capped at {casework}% and record score at {record}% — the story still moves on.', { casework: sc.borzoiCaseworkCap, record: sc.borzoiDocumentationCap }))}</div>` : ''}

          <div class="debrief-scores">
            <div class="score-card">
              <span class="score-label">${esc(t('Conversation'))}</span>
              <div class="score-ring" style="--pct:${casework.caseworkPct}"><strong>${casework.caseworkPct}%</strong></div>
              <small>${esc(t('Your choices scored {points} points across {n} exchanges{cap}', { points: casework.rawScore, n: rec.choices.length, cap: casework.capApplied ? t(' · capped for borzoi') : '' }))}</small>
            </div>
            <div class="score-card">
              <span class="score-label">${esc(t('Biopsychosocial record'))}</span>
              <div class="score-ring ring-doc" style="--pct:${documentation.documentationPct}"><strong>${documentation.documentationPct}%</strong></div>
              <small>${esc(t('{correct} of {total} key notes matched{extra}', { correct: documentation.correct, total: documentation.expectedTotal, extra: `${documentation.wrong ? t(' · {n} less-supported', { n: documentation.wrong }) : ''}${documentation.capApplied ? t(' · capped for borzoi') : ''}` }))}</small>
            </div>
            <div class="score-card ziki-card">
              <span class="score-label">${esc(t('Ziki earned'))}</span>
              <div class="ziki-total">${zikiIcon()} <strong>+${rewards.total}</strong></div>
              <ul class="ziki-breakdown">
                <li><span>${esc(t('Conversation'))}</span><span>+${rewards.baseCasework}</span></li>
                <li><span>${esc(t('Record'))}</span><span>+${rewards.baseDocumentation}</span></li>
                <li><span>${esc(t('Follow-up bonus'))}</span><span>+${rewards.followUpBonus}</span></li>
                ${rewards.optionZiki ? `<li><span>${esc(t('In-conversation bonus'))}</span><span>+${rewards.optionZiki}</span></li>` : ''}
              </ul>
            </div>
          </div>

          ${borzoi ? `<section class="debrief-card debrief-borzoi">
            <div class="debrief-borzoi-head">
              <div><h2><span class="borzoi-mini">🐕</span> ${esc(t('Borzoi’s handover'))}</h2><p class="debrief-borzoi-quote">${esc(borzoi.quote || '')}</p></div>
              <button class="btn btn-ghost btn-small" id="debrief-show-report">${svgIcon('records')} ${esc(t('Show the report'))}</button>
            </div>
            <p class="debrief-borzoi-note">${esc(t('What the borzoi heard from {name}, plus the report he wrote (or helped draft). You can show it again from Records.', { name: client.name }))}</p>
          </section>` : ''}

          <div class="debrief-grid">
            <section class="debrief-card">
              <h2>${svgIcon('heart')} ${esc(t('What went well'))}</h2>
              <p>${esc(debrief.whatWentWell || '')}</p>
              <ul class="debrief-feedback-list">
                ${(rec.choices || []).map((ch) => `<li class="fb-item ${qualityClass[ch.quality] || 'q-mixed'}"><div class="fb-head"><span class="fb-badge">${esc(qualityLabel[ch.quality] || t('Choice'))}</span>${ch.method ? `<span class="fb-method">${esc(ch.method)}</span>` : ''}</div><p class="fb-choice">“${esc(ch.text)}”</p><p class="fb-note">${esc(ch.feedback || '')}</p></li>`).join('')}
              </ul>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('map')} ${esc(t('Other paths that were open'))}</h2>
              <p>${esc(debrief.alternatives || '')}</p>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('book')} ${esc(t('Method & theory'))}</h2>
              <div class="debrief-method-row">${(debrief.method || '').split('/').map((m) => `<span class="pill">${esc(m.trim())}</span>`).join('')}</div>
              <p>${esc(debrief.theory || '')}</p>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('records')} ${esc(t('Your record, scored'))}</h2>
              ${docFeedback ? `<p class="debrief-doc-feedback">${esc(docFeedback)}</p>` : ''}
              <ul class="debrief-record-lines">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
              ${documentation.sections.some((s) => s.missed.length || s.wrong.length) ? `
                <div class="doc-feedback-grid">
                  ${documentation.sections.filter((s) => s.missed.length || s.wrong.length).map((s) => `<div><h4>${esc(s.sectionLabel)} · ${esc(s.categoryLabel)}</h4>${s.missed.length ? `<p class="missed-line"><span class="mini-tag missed">${esc(t('Missed'))}</span>${s.missed.map((x) => esc(x.label)).join('; ')}</p>` : ''}${s.wrong.length ? `<p class="wrong-line"><span class="mini-tag wrong">${esc(t('Less-supported'))}</span>${s.wrong.map((x) => esc(x.label)).join('; ')}</p>` : ''}</div>`).join('')}
                </div>` : `<p class="all-matched-note">${svgIcon('check')} ${esc(t('Every essential note was picked, with no less-supported picks. Excellent recording.'))}</p>`}
            </section>
          </div>

          <div class="debrief-next">
            <div><strong>${esc(t('What happens next'))}</strong><span>${esc(environmentNote)}</span></div>
            <button class="btn btn-primary btn-big" id="debrief-continue">${esc(t('Continue →'))}</button>
          </div>
        </div>
      </div>`;
    meetingRoot().appendChild(layer);
    layer.querySelector('#debrief-continue').addEventListener('click', () => {
      sfx('select');
      if (state.sessions[client.id] && state.sessions[client.id][session.id]) state.sessions[client.id][session.id].debriefSeen = true;
      ctx.save();
      clearMeetingRoot();
      if (ctx.afterDebrief) ctx.afterDebrief();
    });
    const showBtn = layer.querySelector('#debrief-show-report');
    if (showBtn) showBtn.addEventListener('click', () => { sfx('page'); openReportModal(ctx, client, session, rec); });
    const scroll = layer.querySelector('.debrief-scroll');
    if (scroll) scroll.scrollTop = 0;
  }

  renderForm();
}
