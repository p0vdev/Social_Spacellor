// Meeting dialogue UI with branching options, typewriter text, transcript and borzoi skip.

import { stepDialogue, visibleOptions, buildContext, autoCompleteDialogue, getDialogueNode, formatHour, formatSlot, formatDuration } from './core.js';
import { renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { runBorzoi } from './borzoi.js';
import { svgIcon, toast, typeInto, speakerName, roleLabel } from './ui.js';
import { openClientFeedback } from './feedback.js';
import { t, sessionKindLabel } from './i18n.js';

const GENERIC_SPEAKER_KEYS = {
  narrator: 'Narrator',
  system: 'Spacellor Device',
  partner: 'Partner',
  family: 'Family member',
  colleague: 'Colleague'
};

function localizedSpeakerName(speaker, client, player) {
  const key = GENERIC_SPEAKER_KEYS[speaker];
  if (key) return t(key);
  if (speaker === 'player' && !(player && player.name)) return t('You');
  if (speaker === 'leader' && !(client && client.name)) return t('Leader');
  if (speaker !== 'leader' && !(client && client.name)) return t('Client');
  return speakerName(speaker, client, player);
}

function meetingRoot() {
  let root = document.querySelector('#meeting-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'meeting-root';
    document.body.appendChild(root);
  }
  return root;
}

function clearMeeting() {
  const root = meetingRoot();
  while (root.firstChild) root.removeChild(root.firstChild);
}

/** Open (or resume) the full-screen meeting dialogue for the current activeSession. */
export function openMeeting(ctx, client, session) {
  const { state, data } = ctx;
  const active = state.activeSession;
  if (!active || active.clientId !== client.id || active.sessionId !== session.id) {
    toast(t('No active meeting to resume.'), { type: 'warn' });
    return;
  }
  const root = meetingRoot();
  clearMeeting();
  const layer = document.createElement('div');
  layer.className = 'meeting-layer';
  const planet = data.planetById.get(client.planetId) || data.planets[0];
  const pal = planet.palette || {};
  layer.style.setProperty('--sky-top', pal.skyTop || '#101030');
  layer.style.setProperty('--sky-bottom', pal.skyBottom || '#39327a');
  layer.style.setProperty('--accent', pal.accent || '#ffd166');
  layer.style.setProperty('--accent2', pal.accent2 || '#6ff2e0');
  layer.style.setProperty('--ground', pal.ground || '#141433');
  layer.style.setProperty('--glow', pal.glow || '#ffd27a');
  root.appendChild(layer);

  let currentTyper = null;
  let busy = false;

  function finishConversation() {
    if (busy) return;
    active.pendingDoc = true;
    active.feedbackPending = true;
    ctx.save();
    sfx('select');
    if (currentTyper) currentTyper.cancel();
    currentTyper = null;
    openClientFeedback(ctx, client, session);
  }

  function handleBorzoi() {
    if (busy) return;
    sfx('click');
    runBorzoi(() => {
      const live = state.activeSession.live;
      autoCompleteDialogue(state, client, session, live, { scale: 0.5 });
      live.skipped = true;
      active.skipped = true;
      active.pendingDoc = true;
      active.feedbackPending = true;
      ctx.save();
      ctx.afterLanguageRefresh?.();
      sfx('message');
      toast(t('The borzoi handled the conversation. He will report back and draft the record — scores stay capped at 45%.'), { type: 'info', duration: 4800 });
      openClientFeedback(ctx, client, session, { borzoiMode: true });
    });
  }

  function choose(visibleIndex) {
    if (busy) return;
    const live = state.activeSession.live;
    const beforeLen = live.transcript.length;
    const res = stepDialogue(state, client, session, live, visibleIndex);
    if (!res.ok) {
      toast(res.error === 'invalid_option' ? t('That response is no longer available.') : t('The conversation has already ended.'), { type: 'warn' });
      render();
      return;
    }
    if (currentTyper) currentTyper.cancel();
    ctx.save();
    sfx('select');
    render(res);
    void beforeLen;
  }

  function render(stepResult = null) {
    const live = state.activeSession.live;
    const transcript = live.transcript || [];
    const latestNodeIdx = transcript.length && transcript[transcript.length - 1].type === 'node' ? transcript.length - 1 : -1;
    const venue = t('In person · {planet}', { planet: planet.name });
    const nodeNow = getDialogueNode(session, live);
    const atEndNow = Boolean(live.ended || live.atEnd || !nodeNow || nodeNow.end);
    const target = Number.isFinite(live.targetExchanges) ? live.targetExchanges : null;
    const exchangeLabel = target ? t('Exchange {i}/{target} · {duration}', { i: Math.min(live.decisionCount + (atEndNow ? 0 : 1), target), target, duration: formatDuration(live.durationMin || active.durationMin || session.durationMin) }) : '';
    layer.innerHTML = `
      <div class="meeting-bg" aria-hidden="true"><div class="meeting-glow"></div><div class="meeting-orb orb-a"></div><div class="meeting-orb orb-b"></div></div>
      <div class="meeting-topbar">
        <div class="meeting-brand"><span class="hud-logo">✶</span><div><span class="eyebrow">${esc(venue)} · ${esc(formatSlot({ day: active.startedDay, hour: active.startedHour }))}</span><strong>${esc(session.title)}</strong></div></div>
        <div class="meeting-top-actions">
          ${exchangeLabel ? `<span class="pill exchange-pill">${esc(exchangeLabel)}</span>` : ''}
          <button class="btn btn-borzoi btn-small" id="meeting-borzoi"><span class="borzoi-mini">🐕</span> ${esc(t('Let me do this for you'))}</button>
        </div>
      </div>
      <div class="meeting-layout">
        <aside class="meeting-person glass-panel">
          <div class="meeting-portrait">${renderCreature(client.portrait, { size: 260 })}</div>
          <div class="meeting-person-meta">
            <div class="pill-row"><span class="pill">${esc(roleLabel(data, client.role))}</span><span class="pill pill-soft">${esc(t('Visit {n} · {kind}', { n: session.visit, kind: sessionKindLabel(session.kind) }))}</span></div>
            <h2>${esc(client.name)}</h2>
            <p class="meeting-pronouns">${esc(client.pronouns)} · ${esc(client.species)} · ${esc(client.ageStage)}</p>
            <p class="meeting-tagline">“${esc(client.tagline)}”</p>
            <div class="meeting-tip"><strong>${svgIcon('heart')} ${esc(t('Keep in mind'))}</strong><span>${esc(t('Best responses depend on {name}\'s situation, wishes and stage of change — not on a single magic phrase. Listen for needs, strengths and risk.', { name: client.name.split(' ')[0] }))}</span></div>
          </div>
        </aside>
        <section class="meeting-panel glass-panel">
          <div class="meeting-transcript" id="meeting-transcript" aria-live="polite">
            ${transcript.map((entry, idx) => {
              if (entry.type === 'choice') {
                return `<div class="bubble-row player-row">
                  <div class="bubble-avatar">${renderCreature(state.player.creature, { size: 34, decorative: true })}</div>
                  <div class="bubble bubble-player"><span class="bubble-name">${esc((state.player && state.player.name) || t('You'))}</span><p>${esc(entry.text)}</p></div>
                </div>`;
              }
              const name = localizedSpeakerName(entry.speaker, client, state.player);
              const isNarrator = entry.speaker === 'narrator' || entry.speaker === 'system';
              const avatar = isNarrator ? '' : `<div class="bubble-avatar">${renderCreature(entry.speaker === 'player' ? state.player.creature : client.portrait, { size: 34, decorative: true })}</div>`;
              const isLatest = idx === latestNodeIdx && idx === transcript.length - 1;
              return `<div class="bubble-row ${isNarrator ? 'narrator-row' : ''}">
                ${avatar}
                <div class="bubble bubble-node ${entry.speaker === 'player' ? 'bubble-player' : ''}"><span class="bubble-name">${esc(name)}</span><p class="${isLatest ? 'typed-text' : ''}" data-node-index="${idx}">${esc(entry.text)}</p></div>
              </div>`;
            }).join('')}
          </div>
          <div class="meeting-options" id="meeting-options"></div>
        </section>
      </div>`;

    const transcriptEl = layer.querySelector('#meeting-transcript');
    const optionsEl = layer.querySelector('#meeting-options');
    const latestNode = latestNodeIdx >= 0 ? transcript[latestNodeIdx] : null;
    const latestP = latestNodeIdx >= 0 ? transcriptEl.querySelector(`[data-node-index="${latestNodeIdx}"]`) : null;

    if (latestP && latestNode) {
      const p = latestP;
      const text = latestNode.text || '';
      const idxAtStart = latestNodeIdx;
      p.textContent = '';
      currentTyper = typeInto(p, text, (state.settings && state.settings.textSpeed) || 'normal', () => {
        if (idxAtStart === latestNodeIdx) scrollBottom();
      });
      if (latestP && latestP.closest('.bubble-row')) {
        latestP.closest('.bubble-row').addEventListener('click', () => {
          if (currentTyper) currentTyper.finish();
        });
      }
    }

    layer.querySelector('#meeting-borzoi').addEventListener('click', handleBorzoi);

    const node = getDialogueNode(session, live);
    const atEnd = Boolean(live.ended || live.atEnd || !node || node.end);
    if (atEnd) {
      optionsEl.innerHTML = `
        <div class="meeting-finish">
          <div><strong>${esc(t('Conversation complete.'))}</strong><span>${esc(t('Next, write the biopsychosocial record while it is fresh. The conversation is scored now; the record is scored separately.'))}</span></div>
          <button class="btn btn-primary btn-big" id="meeting-finish">${esc(t('Finish conversation → write the record'))}</button>
        </div>`;
      optionsEl.querySelector('#meeting-finish').addEventListener('click', finishConversation);
    } else {
      const visible = visibleOptions(node, buildContext(state, client));
      optionsEl.innerHTML = `
        <div class="options-label"><span>${esc(t('How do you respond?'))}</span><small>${esc(t('{n} possible responses · choose one', { n: visible.length }))}</small></div>
        <div class="option-list">
          ${visible.map((v, i) => `<button class="dialogue-option" data-opt="${i}"><span class="opt-letter">${String.fromCharCode(65 + i)}</span><span>${esc(v.option.text)}</span></button>`).join('')}
        </div>`;
      optionsEl.querySelectorAll('.dialogue-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          choose(Number(btn.dataset.opt));
        });
      });
    }

    requestAnimationFrame(scrollBottom);
    if (stepResult) {
      // If the choice ended on an option.next === "END" with no new node, newest transcript entry is a choice and atEnd shows the finish button.
    }
  }

  function scrollBottom() {
    const el = layer.querySelector('#meeting-transcript');
    if (el) el.scrollTop = el.scrollHeight;
  }

  render();
}
