// Short client feedback shown after the conversation and BEFORE the biopsychosocial record is written.
// Gives the player the client's own perspective + 3–4 themes the client mentioned, to support accurate recording.

import { buildClientFeedback, autoFillDocumentation, formatHour, formatDuration } from './core.js';
import { renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { t, clientFeedbackText } from './i18n.js';
import { svgIcon, roleLabel } from './ui.js';
import { openDocumentation } from './documentation.js';

function meetingRoot() {
  let root = document.querySelector('#meeting-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'meeting-root';
    document.body.appendChild(root);
  }
  return root;
}

export function openClientFeedback(ctx, client, session, { borzoiMode = false } = {}) {
  const { state, data } = ctx;
  const active = state.activeSession;
  if (!active || active.clientId !== client.id || active.sessionId !== session.id) return;
  const live = active.live;
  const fb = buildClientFeedback(client, session, live, { config: data.config });
  active.feedbackPending = true;
  const planet = data.planetById.get(client.planetId) || data.planets[0];
  const pal = planet.palette || {};
  const meta = data.docMeta.index;
  const quote = clientFeedbackText(fb);
  const hints = fb.hints.map((h) => ({
    ...h,
    label: (meta[h.id] && meta[h.id].label) || h.id,
    sectionLabel: (data.documentation.sections[h.section] && data.documentation.sections[h.section].label) || h.section,
    categoryLabel: ((data.documentation.categories || []).find((c) => c.id === h.category) || {}).label || h.category
  }));
  const firstName = String(client.name || '').split(/[\s&]+/)[0] || client.name;
  const location = t('In person · {planet}', { planet: planet.name });
  const duration = active.durationMin || (live && live.durationMin) || 30;

  if (borzoiMode) {
    // The borzoi hands over what he heard and drafts a starting version of the report for the player to check.
    active.live = { ...live, borzoiHandover: { outcome: fb.outcome, quote, hintIds: fb.hints.map((h) => h.id), durationMin: duration } };
    if (!active.docPicked) {
      active.docPicked = autoFillDocumentation(session, data.documentation, 0.6);
    }
    ctx.save();
  }

  const root = meetingRoot();
  root.innerHTML = '';
  const layer = document.createElement('div');
  layer.className = 'feedback-layer';
  layer.style.setProperty('--sky-top', pal.skyTop || '#101030');
  layer.style.setProperty('--sky-bottom', pal.skyBottom || '#39327a');
  layer.style.setProperty('--accent', pal.accent || '#ffd166');
  layer.style.setProperty('--accent2', pal.accent2 || '#6ff2e0');
  layer.style.setProperty('--glow', pal.glow || '#ffd27a');
  layer.innerHTML = `
    <div class="feedback-scroll">
      <div class="feedback-shell glass-panel">
        <div class="feedback-top">
          <span class="eyebrow">${svgIcon('heart')} ${esc(borzoiMode ? t('The borzoi reports back') : t('Before you write the record'))} · ${esc(location)} · ${esc(t('Day'))} ${active.startedDay} · ${formatHour(active.startedHour)}</span>
          <div class="pill-row">
            <span class="pill">${esc(roleLabel(data, client.role))}</span>
            <span class="pill pill-soft">${esc(formatDuration(duration))} · ${esc(t('{n} exchanges', { n: live?.decisionCount || 0 }))}</span>
          </div>
        </div>
        <div class="feedback-grid">
          <div class="feedback-person">
            <div class="feedback-portrait">${renderCreature(borzoiMode ? { ...client.portrait } : client.portrait, { size: 210 })}${borzoiMode ? `<div class="feedback-dog-badge" aria-hidden="true">${t('🐕 Borzoi-assisted')}</div>` : ''}</div>
            <h2>${esc(client.name)}</h2>
            <p class="feedback-pronouns">${esc(client.pronouns)} · ${esc(client.species)} · ${esc(client.ageStage)}</p>
          </div>
          <div class="feedback-copy">
            <div class="feedback-heading">
              <span class="eyebrow">${esc(borzoiMode ? t('What the borzoi heard from {name}', { name: firstName }) : t('What {name} took away from today', { name: firstName }))}</span>
              <h1>${esc(borzoiMode ? t('“I did the listening. Here is what I heard.”') : t('The client’s voice'))}</h1>
            </div>
            <blockquote class="feedback-quote">${esc(quote)}</blockquote>
            ${borzoiMode ? `<div class="notice notice-soft feedback-handover-note">${svgIcon('records')} <span>${esc(t('The borzoi has pre-filled part of the report below so you can check it. If you press “Let me do this for you” again on the paper, he will submit it automatically (record score capped at 45%).'))}</span></div>` : `<p class="feedback-help">${esc(t('Use {name}’s own words and the hints below when you write the record. The Ideas section is yours; the structured sections are scored against what happened in the conversation.', { name: firstName }))}</p>`}
            <div class="feedback-hints">
              <div class="feedback-hints-label">${svgIcon('records')} ${esc(t('What {name} mentioned — possible notes for the record', { name: firstName }))}</div>
              <div class="feedback-hint-list">
                ${hints.map((h) => `<span class="feedback-hint"><small>${esc(h.sectionLabel)} · ${esc(h.categoryLabel)}</small><strong>${esc(h.label)}</strong></span>`).join('')}
              </div>
              <p class="feedback-hint-note">${esc(t('Hints are not the whole record — mention only what you can support from the conversation. Less-supported picks cost half a point.'))}</p>
            </div>
            <div class="feedback-actions">
              <button class="btn btn-primary btn-big" id="feedback-continue">${esc(borzoiMode ? t('Check the draft report →') : t('Write the record →'))}</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  root.appendChild(layer);
  layer.querySelector('#feedback-continue').addEventListener('click', () => {
    sfx('page');
    if (state.activeSession) state.activeSession.feedbackPending = false;
    ctx.save();
    openDocumentation(ctx, client, session);
  });
  const scroll = layer.querySelector('.feedback-scroll');
  if (scroll) scroll.scrollTop = 0;
}
