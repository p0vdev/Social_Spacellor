// Biopsychosocial paper record (Biological / Psychological / Social + free-text Ideas) + debrief.

import {
  emptyPicked,
  normalizePicked,
  autoFillDocumentation,
  completeSession,
  postSessionPipeline,
  DEFAULT_SCORING,
  formatHour,
  formatSlot,
  gradeOutcome
} from './core.js';
import { renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { runBorzoi } from './borzoi.js';
import { svgIcon, zikiIcon, toast, typeInto, roleLabel } from './ui.js';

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

/**
 * Open the documentation paper for state.activeSession (pendingDoc true).
 */
export function openDocumentation(ctx, client, session) {
  const { state, data } = ctx;
  const active = state.activeSession;
  if (!active || active.clientId !== client.id || active.sessionId !== session.id) {
    toast('No meeting is waiting for a record.', { type: 'warn' });
    return;
  }
  const bank = data.documentation;
  const config = data.config;
  const sc = { ...DEFAULT_SCORING, ...((config && config.scoring) || {}) };
  const planet = data.planetById.get(client.planetId) || data.planets[0];
  let picked = active.docPicked ? normalizePicked(active.docPicked, bank) : emptyPicked(bank);
  if (!Array.isArray(active.live?.choices)) active.live = { choices: [], rawScore: 0, minPossible: 0, maxPossible: 0, transcript: [], skipped: false };
  let busy = false;

  clearMeetingRoot();
  const layer = document.createElement('div');
  layer.className = 'doc-layer';
  meetingRoot().appendChild(layer);

  function renderForm() {
    busy = false;
    layer.innerHTML = `
      <div class="doc-topbar">
        <div class="doc-topbar-title"><span class="hud-logo">✶</span><div><span class="eyebrow">Biopsychosocial record · ${esc(client.name)} · ${esc(formatSlot({ day: active.startedDay, hour: active.startedHour }))}</span><strong>${esc(session.title)}</strong></div></div>
        <div class="doc-topbar-actions">
          <span class="doc-autosave">${svgIcon('records')} Draft autosaves</span>
          <button class="btn btn-borzoi btn-small" id="doc-borzoi"><span class="borzoi-mini">🐕</span> Let me do this for you</button>
          <button class="btn btn-primary" id="doc-submit-top">Submit record →</button>
        </div>
      </div>
      <div class="doc-scroll" id="doc-scroll">
        <div class="paper-sheet doc-paper">
          <header class="paper-head">
            <div><span class="paper-kicker">Concord of Care · Interstellar Social Services</span><h1>Biopsychosocial record</h1><p class="paper-sub">Observations, assessed needs, protective factors, risks and planned support measures. No diagnoses — describe what you noticed and what will help.</p></div>
            <div class="paper-client-stamp">${renderCreature(client.portrait, { size: 96, decorative: true })}<div><strong>${esc(client.name)}</strong><span>${esc(client.pronouns)} · ${esc(planet.name)}</span></div></div>
          </header>
          <div class="paper-meta-grid">
            <div><span>Role</span><strong>${esc(roleLabel(data, client.role))}</strong></div>
            <div><span>Session</span><strong>${esc(session.title)} (visit ${session.visit})</strong></div>
            <div><span>Date &amp; time</span><strong>Day ${active.startedDay} · ${formatHour(active.startedHour)}</strong></div>
            <div><span>Recorded by</span><strong>${esc((state.player && state.player.name) || 'Spacellor')}</strong></div>
          </div>

          <div class="doc-nav">
            ${Object.entries(bank.sections || {}).map(([sectionId, section]) => `<button class="doc-nav-card" data-goto-section="${sectionId}"><span class="doc-nav-label">${esc(section.label)}</span><strong id="nav-count-${sectionId}">0 selected</strong><small>${esc((section.hint || '').split('—')[0])}</small></button>`).join('')}
            <button class="doc-nav-card ideas" data-goto-section="ideas"><span class="doc-nav-label">Ideas</span><strong>Free text</strong><small>Not scored; your reflection</small></button>
          </div>

          ${Object.entries(bank.sections || {}).map(([sectionId, section]) => `
            <section class="paper-section doc-section" id="doc-sec-${sectionId}" data-section="${sectionId}">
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

          <section class="paper-section doc-section doc-ideas" id="doc-sec-ideas">
            <div class="doc-section-head"><h2>Ideas <small>(free text — not scored)</small></h2><p>What are you wondering about? What would you like to remember, try next, or ask in supervision? Write in your own voice.</p></div>
            <textarea id="doc-ideas" class="ideas-input" rows="6" placeholder="e.g. I noticed how much calmer the room became when we named the feeling out loud. Next time I want to ask more about what support already exists in the family's network…">${esc(active.docIdeas || '')}</textarea>
          </section>

          <footer class="paper-foot"><span>Observations and support needs only — no diagnoses.</span><span>Draft for ${esc(client.name)} · ${esc(session.title)}</span></footer>
        </div>
        <div class="doc-bottom-actions">
          <span>Check the record against what actually happened in the conversation. Less-supported picks cost half a point; missed key notes are simply not counted.</span>
          <button class="btn btn-primary btn-big" id="doc-submit-bottom">Submit record &amp; read debrief →</button>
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
        updateNavCounts();
      });
    });

    const ideasEl = layer.querySelector('#doc-ideas');
    ideasEl.addEventListener('input', () => {
      active.docIdeas = ideasEl.value;
      ctx.save();
    });

    layer.querySelectorAll('[data-goto-section]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = layer.querySelector(`#doc-sec-${btn.dataset.gotoSection}`);
        const scroll = layer.querySelector('#doc-scroll');
        if (target && scroll) {
          scroll.scrollTo({ top: target.offsetTop - 12, behavior: 'smooth' });
          sfx('page');
        }
      });
    });

    layer.querySelector('#doc-borzoi').addEventListener('click', () => {
      if (busy) return;
      sfx('click');
      runBorzoi(() => {
        const autoPicked = autoFillDocumentation(session, bank, 0.6);
        active.docPicked = autoPicked;
        if (!active.docIdeas || !String(active.docIdeas).trim()) {
          active.docIdeas = 'The borzoi glanced at the paper, thumped his tail, and wrote: "Client was listened to. A kind note matters. Follow-up is booked."';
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
    updateNavCounts();
    layer.querySelector('#doc-scroll').scrollTop = 0;
  }

  function updateNavCounts() {
    const counts = countPickedBySection(picked, bank);
    for (const [sectionId, n] of Object.entries(counts)) {
      const el = layer.querySelector(`#nav-count-${sectionId}`);
      if (el) el.textContent = `${n} selected`;
    }
  }

  function submitRecord({ skipped = false, picked: finalPicked = null, ideas = '' }) {
    if (busy) return;
    busy = true;
    sfx('page');
    const live = active.live;
    const cleanPicked = normalizePicked(finalPicked || picked, bank);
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

  function shiftChips(record, live) {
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
    const labels = { trust: 'Trust', needs: 'Needs understood', risk: 'Risk', motivation: 'Motivation', resources: 'Resources', reputation: 'Reputation', tension: 'Tension' };
    const goodWhenUp = { trust: true, needs: true, risk: false, motivation: true, resources: true, reputation: true, tension: false };
    const chips = [];
    for (const [key, val] of Object.entries(totals)) {
      if (!val) continue;
      const good = val > 0 ? goodWhenUp[key] : !goodWhenUp[key];
      const arrow = val > 0 ? '↑' : '↓';
      const verb = good ? 'helped' : 'suffered';
      chips.push(`<span class="shift-chip ${good ? 'shift-good' : 'shift-bad'}">${labels[key]} <strong>${arrow}</strong> ${verb}</span>`);
    }
    if (!chips.length) chips.push('<span class="shift-chip shift-neutral">No big shifts this time — steady presence counts too.</span>');
    return chips.join('');
  }

  function renderDebrief(res, pipeline) {
    const { record, casework, documentation, rewards, outcome, outcomeText } = res;
    const rec = state.sessions[client.id][session.id];
    const debrief = session.debrief || {};
    const qualityLabel = { best: 'Especially helpful', good: 'Helpful', mixed: 'Mixed', poor: 'Not helpful', harmful: 'Harmful' };
    const qualityClass = { best: 'q-best', good: 'q-good', mixed: 'q-mixed', poor: 'q-poor', harmful: 'q-harmful' };
    const outcomeLabel = { strong: 'Strong session', mixed: 'Mixed session', poor: 'Difficult session' }[outcome] || 'Session complete';
    const docFeedback = documentation.feedback || rec.documentationFeedback || '';
    const environmentNote = (pipeline.pendingEvents && pipeline.pendingEvents.length) || pipeline.warStarted
      ? 'A Concord dispatch is waiting. Finish reading this debrief to see it.'
      : pipeline.newRequests && pipeline.newRequests.length
        ? `${pipeline.newRequests.length} new request${pipeline.newRequests.length === 1 ? ' is' : 's are'} waiting on your smart device.`
        : 'Check your smart device for messages and follow-up requests.';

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
              <span class="eyebrow">Debrief · ${esc(client.name)} · ${esc(session.title)}</span>
              <h1>${esc(outcomeLabel)} <span class="outcome-dot ${outcome}"></span></h1>
              <p class="debrief-outcome-text">${esc(outcomeText)}</p>
              <div class="debrief-shift-row"><span class="shift-label">How the relationship &amp; galaxy shifted:</span>${shiftChips(rec, state.activeSession && state.activeSession.live)}</div>
            </div>
            <div class="debrief-portrait">${renderCreature(client.portrait, { size: 190, decorative: true })}</div>
          </header>

          ${rec.skipped ? `<div class="notice notice-warn">${'🐕'} <strong>The borzoi did part of this task.</strong> Conversation score was capped at ${sc.borzoiCaseworkCap}% and record score at ${sc.borzoiDocumentationCap}% — the story still moves on.</div>` : ''}

          <div class="debrief-scores">
            <div class="score-card">
              <span class="score-label">Conversation</span>
              <div class="score-ring" style="--pct:${casework.caseworkPct}"><strong>${casework.caseworkPct}%</strong></div>
              <small>Your choices scored ${casework.rawScore} points across ${rec.choices.length} decision${rec.choices.length === 1 ? '' : 's'}${casework.capApplied ? ' · capped for borzoi' : ''}</small>
            </div>
            <div class="score-card">
              <span class="score-label">Biopsychosocial record</span>
              <div class="score-ring ring-doc" style="--pct:${documentation.documentationPct}"><strong>${documentation.documentationPct}%</strong></div>
              <small>${documentation.correct} of ${documentation.expectedTotal} key notes matched${documentation.wrong ? ` · ${documentation.wrong} less-supported` : ''}${documentation.capApplied ? ' · capped for borzoi' : ''}</small>
            </div>
            <div class="score-card ziki-card">
              <span class="score-label">Ziki earned</span>
              <div class="ziki-total">${zikiIcon()} <strong>+${rewards.total}</strong></div>
              <ul class="ziki-breakdown">
                <li><span>Conversation</span><span>+${rewards.baseCasework}</span></li>
                <li><span>Record</span><span>+${rewards.baseDocumentation}</span></li>
                <li><span>Follow-up bonus</span><span>+${rewards.followUpBonus}</span></li>
                ${rewards.optionZiki ? `<li><span>In-conversation bonus</span><span>+${rewards.optionZiki}</span></li>` : ''}
              </ul>
            </div>
          </div>

          <div class="debrief-grid">
            <section class="debrief-card">
              <h2>${svgIcon('heart')} What went well</h2>
              <p>${esc(debrief.whatWentWell || '')}</p>
              <ul class="debrief-feedback-list">
                ${(rec.choices || []).map((ch) => `<li class="fb-item ${qualityClass[ch.quality] || 'q-mixed'}"><div class="fb-head"><span class="fb-badge">${esc(qualityLabel[ch.quality] || 'Choice')}</span>${ch.method ? `<span class="fb-method">${esc(ch.method)}</span>` : ''}</div><p class="fb-choice">“${esc(ch.text)}”</p><p class="fb-note">${esc(ch.feedback || '')}</p></li>`).join('')}
              </ul>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('map')} Other paths that were open</h2>
              <p>${esc(debrief.alternatives || '')}</p>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('book')} Method &amp; theory</h2>
              <div class="debrief-method-row">${(debrief.method || '').split('/').map((m) => `<span class="pill">${esc(m.trim())}</span>`).join('')}</div>
              <p>${esc(debrief.theory || '')}</p>
            </section>
            <section class="debrief-card">
              <h2>${svgIcon('records')} Your record, scored</h2>
              ${docFeedback ? `<p class="debrief-doc-feedback">${esc(docFeedback)}</p>` : ''}
              <ul class="debrief-record-lines">${documentation.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
              ${documentation.sections.some((s) => s.missed.length || s.wrong.length) ? `
                <div class="doc-feedback-grid">
                  ${documentation.sections.filter((s) => s.missed.length || s.wrong.length).map((s) => `<div><h4>${esc(s.sectionLabel)} · ${esc(s.categoryLabel)}</h4>${s.missed.length ? `<p class="missed-line"><span class="mini-tag missed">Missed</span>${s.missed.map((x) => esc(x.label)).join('; ')}</p>` : ''}${s.wrong.length ? `<p class="wrong-line"><span class="mini-tag wrong">Less-supported</span>${s.wrong.map((x) => esc(x.label)).join('; ')}</p>` : ''}</div>`).join('')}
                </div>` : `<p class="all-matched-note">${svgIcon('check')} Every essential note was picked, with no less-supported picks. Excellent recording.</p>`}
            </section>
          </div>

          <div class="debrief-next">
            <div><strong>What happens next</strong><span>${esc(environmentNote)}</span></div>
            <button class="btn btn-primary btn-big" id="debrief-continue">Continue →</button>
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
    const scroll = layer.querySelector('.debrief-scroll');
    if (scroll) scroll.scrollTop = 0;
  }

  renderForm();
}
