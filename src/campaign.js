// Political campaign: priority dispatches, war declaration, the Prismara Summit and multiple endings.

import {
  availableCampaignEvents,
  visibleCampaignOptions,
  isSummitAvailable,
  countCompletedSessions,
  resolveEventOption,
  resolveSummitOption,
  checkWar,
  formatHour
} from './core.js';
import { renderPlanet, renderShip, renderCreature, esc } from './art.js';
import { sfx } from './audio.js';
import { svgIcon, zikiIcon, toast } from './ui.js';
import { t } from './i18n.js';

let flowRunning = false;
let flowQueued = false;

const FLAG_LABELS = {
  vainola_wellbeing_pact: 'Väinölä Wellbeing Pact',
  kryllos_chorus_accord: 'Kryllos Chorus Accord',
  thalassar_dream_tide_treaty: 'Thalassar Dream-Tide Treaty',
  ferrosol_safety_pact: 'Ferrosol Foundry Safety Pact',
  epoch_unraveling_accord: 'Epoch Unraveling Accord',
  prismara_tariff_truce: 'Prismara Tariff Truce',
  concord_listening_round: 'Quiet listening round',
  client_evidence_brief: 'Client evidence brief',
  concord_hardline: 'Hardline Concord stance',
  peace_bloc: 'Peace Bloc guarantee',
  transparent_signal: 'Transparent patrol logs',
  signal_escalated: 'Escalated Midnight Signal',
  neutral_talks: 'Neutral crisis talks',
  accord_signed: 'Mutual Care Compact',
  accord_of_accords: 'Accord of Accords',
  table_hardline: 'Hardline tariff push',
  summit_spectacle: 'Summit spectacle'
};

function prettyFlag(flag) {
  const label = FLAG_LABELS[flag];
  if (label) return t(label);
  return flag.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function campaignRoot() {
  let root = document.querySelector('#campaign-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'campaign-root';
    document.body.appendChild(root);
  }
  return root;
}

function effectChips(applied) {
  const chips = [];
  if (applied.tension) {
    const good = applied.tension < 0;
    chips.push(`<span class="effect-chip ${good ? 'good' : 'bad'}">${t('Tension {n}', { n: `${applied.tension > 0 ? '+' : ''}${applied.tension}` })}</span>`);
  }
  if (applied.reputation) {
    const good = applied.reputation > 0;
    chips.push(`<span class="effect-chip ${good ? 'good' : 'bad'}">${t('Reputation {n}', { n: `${applied.reputation > 0 ? '+' : ''}${applied.reputation}` })}</span>`);
  }
  if (applied.ziki) chips.push(`<span class="effect-chip good">${zikiIcon()} ${t('+{n} ziki', { n: applied.ziki })}</span>`);
  return chips.join('');
}

function openEventModal(ctx, event) {
  return new Promise((resolve) => {
    const { state, data } = ctx;
    const root = campaignRoot();
    const layer = document.createElement('div');
    layer.className = `dispatch-layer tone-${event.tone || 'politics'}`;
    const visible = visibleCampaignOptions(event, state);
    layer.innerHTML = `
      <div class="dispatch-shell glass-panel">
        <div class="dispatch-art art-${esc(event.art || 'seal')}">
          <span class="dispatch-rings"></span>
          <span class="dispatch-icon">${svgIcon(event.art === 'signal' ? 'warn' : 'inbox')}</span>
          <span class="dispatch-stamp">${t('PRIORITY DISPATCH')}</span>
        </div>
        <div class="dispatch-body">
          <span class="eyebrow">${esc(event.from || 'Concord of Care')}</span>
          <h1>${esc(event.title)}</h1>
          <p class="dispatch-text">${esc(event.body)}</p>
          <div id="dispatch-choices">
            <div class="dispatch-label">${t('How do you respond?')}</div>
            <div class="dispatch-options">
              ${visible.map((v, n) => `<button class="dispatch-option" data-orig-index="${v.index}"><span class="opt-letter">${n + 1}</span><span>${esc(v.option.text)}</span></button>`).join('')}
            </div>
          </div>
        </div>
      </div>`;
    root.appendChild(layer);
    let chosen = false;
    layer.querySelectorAll('.dispatch-option').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (chosen) return;
        chosen = true;
        const origIndex = Number(btn.dataset.origIndex);
        const res = resolveEventOption(state, data.campaign, event.id, origIndex);
        sfx(res.warStarted ? 'alert' : 'select');
        const choicesEl = layer.querySelector('#dispatch-choices');
        choicesEl.innerHTML = `
          <div class="dispatch-result">
            <div class="dispatch-label">${res.warStarted ? t('The room goes cold.') : t('The dispatch goes out.')}</div>
            <p class="dispatch-outcome">${esc(res.outcome || '')}</p>
            <div class="effect-row">${effectChips(res.applied) || `<span class="effect-chip">${t('No immediate shift')}</span>`}</div>
            ${res.warStarted ? `<div class="notice notice-danger">${svgIcon('warn')} ${t('Tension has crossed the war threshold. The galaxy is about to learn what that means.')}</div>` : ''}
            <button class="btn btn-primary btn-big" id="dispatch-continue">${t('Continue →')}</button>
          </div>`;
        choicesEl.querySelector('#dispatch-continue').addEventListener('click', () => {
          sfx('click');
          layer.remove();
          resolve({ ok: true, result: res });
        });
        ctx.save();
        choicesEl.scrollIntoView({ block: 'nearest' });
      });
    });
    layer.querySelector('.dispatch-shell').scrollTop = 0;
  });
}

function openWarModal(ctx) {
  return new Promise((resolve) => {
    const { state, data } = ctx;
    const root = campaignRoot();
    const layer = document.createElement('div');
    layer.className = 'war-layer';
    layer.innerHTML = `
      <div class="war-shell">
        <div class="war-sirens" aria-hidden="true"></div>
        <span class="war-kicker">${svgIcon('warn')} ${t('Emergency channel · all worlds')}</span>
        <h1>${t('WAR DECLARED')}</h1>
        <p class="war-lead">${t('The Midnight Signal was not a warning. It was the opening shot.')}</p>
        <p>${t('The tariff standoff has crossed the line. Merchant lanes are closed, welfare ships are being stopped at blockades, and every world is choosing a side. Your caseload does not disappear because the galaxy is at war — it grows.')}</p>
        <div class="war-stats">
          <div><span>${t('Tension')}</span><strong>${Math.round(state.tension)}</strong></div>
          <div><span>${t('Day')}</span><strong>${state.clock.day}</strong></div>
          <div><span>${t('Sessions completed')}</span><strong>${countCompletedSessions(state)}</strong></div>
        </div>
        <div class="war-note"><strong>${t('What changes now:')}</strong> ${t('the war remains part of this save. Keep appointments, keep records, keep people safe where you can. A ceasefire table is still possible at the Prismara Summit — and war has its own endings.')}</div>
        <button class="btn btn-danger btn-big" id="war-continue">${t('Continue caring →')}</button>
      </div>`;
    root.appendChild(layer);
    layer.querySelector('#war-continue').addEventListener('click', () => {
      sfx('alert');
      layer.remove();
      resolve();
    });
  });
}

async function drainCampaign(ctx) {
  flowRunning = true;
  try {
    let guard = 0;
    do {
      flowQueued = false;
      if (++guard > 20) break;
      if (!ctx.state) break;
      const { state, data } = ctx;
      const campaign = data.campaign;
      if (!state.meta) state.meta = {};
      // advanceCampaign checks war thresholds and returns what is waiting.
      checkWar(state, campaign);
      ctx.save();
      if (ctx.refresh && ctx.screen === 'game') ctx.refresh();
      if (state.war && state.war.active && !state.meta.warModalSeen) {
        await openWarModal(ctx);
        state.meta.warModalSeen = true;
        ctx.save();
        flowQueued = true;
        continue;
      }
      const events = availableCampaignEvents(state, campaign);
      if (events.length) {
        const ev = events[0];
        sfx(ev.art === 'signal' ? 'alert' : 'message');
        await openEventModal(ctx, ev);
        ctx.save();
        if (ctx.refresh && ctx.screen === 'game') ctx.refresh();
        flowQueued = true;
        continue;
      }
      if (isSummitAvailable(state, campaign) && !state.meta.summitHintShown) {
        state.meta.summitHintShown = true;
        ctx.save();
        if (ctx.screen === 'game') toast(t('The Prismara Summit is now open. Attend from your smart device Home tab or the Summit button at the top.'), { type: 'info', duration: 5600 });
      }
    } while (flowQueued);
  } finally {
    flowRunning = false;
    if (ctx.state) ctx.save();
    if (ctx.refresh && ctx.screen === 'game') ctx.refresh();
  }
}

/** Show any waiting dispatches / war declaration for the current save. Safe to call repeatedly. */
export function runCampaignFlow(ctx) {
  if (!ctx || !ctx.state) return;
  if (flowRunning) {
    flowQueued = true;
    return;
  }
  drainCampaign(ctx).catch((err) => {
    console.error('Campaign flow error', err);
    flowRunning = false;
  });
}

/** Open the finale summit (invoked from HUD/device). */
export function openSummit(ctx) {
  const { state, data } = ctx;
  const campaign = data.campaign;
  if (!state || !isSummitAvailable(state, campaign)) {
    toast(t('The Summit is not open yet.'), { type: 'info' });
    return;
  }
  const existing = campaignRoot().querySelector('.summit-layer, .ending-layer');
  if (existing) return;
  const root = campaignRoot();
  const war = Boolean(state.war && state.war.active);
  const visible = visibleCampaignOptions(campaign.summit, state);
  const layer = document.createElement('div');
  layer.className = `summit-layer ${war ? 'wartime' : ''}`;
  layer.innerHTML = `
    <div class="summit-shell">
      <canvas id="summit-stars" class="starfield-canvas" aria-hidden="true"></canvas>
      <div class="summit-glow"></div>
      <div class="summit-content">
        <div class="summit-head">
          <div class="summit-planets" aria-hidden="true">
            ${renderPlanet(data.planetById.get('prismara'), { size: 120 })}
            ${renderPlanet(data.planetById.get('vainola'), { size: 68 })}
            ${renderPlanet(data.planetById.get('kryllos'), { size: 56 })}
          </div>
          <span class="eyebrow">${esc(campaign.summit.from || t('Concord of Care — Final Dispatch'))}</span>
          <h1>${esc(campaign.summit.title)}</h1>
          <p class="summit-lead">${esc(campaign.summit.body)}</p>
        </div>
        <div class="summit-options" id="summit-options">
          ${visible.map((v, n) => `<button class="summit-option" data-orig-index="${v.index}" style="--i:${n}"><span class="opt-letter">${n + 1}</span><span><strong>${esc(v.option.text)}</strong>${v.option.when && v.option.when.globalFlagsAny ? `<small>${t('Uses the accords you helped broker')}</small>` : ''}</span></button>`).join('')}
        </div>
        <p class="summit-note">${t('Whatever happens next becomes the ending of your commission. You can keep flying afterwards, but the story remembers this choice.')}</p>
      </div>
    </div>`;
  root.appendChild(layer);

  // Local starfield for the summit backdrop (kept lightweight).
  import('./art.js').then(({ createStarfield }) => {
    const canvas = layer.querySelector('#summit-stars');
    if (canvas && canvas.isConnected) {
      const sf = createStarfield(canvas, { reducedMotion: Boolean(state.settings.reducedMotion), density: 0.9, palette: data.planetById.get('prismara')?.palette });
      sf.start();
      layer._sf = sf;
    }
  }).catch(() => {});

  layer.querySelectorAll('.summit-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (layer._chosen) return;
      layer._chosen = true;
      layer.querySelectorAll('.summit-option').forEach((b) => { b.disabled = true; });
      const origIndex = Number(btn.dataset.origIndex);
      const res = resolveSummitOption(state, campaign, origIndex);
      if (res.warStarted) {
        state.meta = state.meta || {};
        state.meta.warModalSeen = true;
      }
      ctx.save();
      sfx(res.warStarted ? 'alert' : 'select');
      if (layer._sf) layer._sf.destroy();
      showEnding(ctx, layer, res);
    });
  });
}

function showEnding(ctx, layer, res) {
  const { state, data } = ctx;
  const ending = res.ending;
  const campaign = data.campaign;
  const planetImages = ['vainola', 'kryllos', 'thalassar', 'ferrosol', 'epoch', 'prismara'].map((id) => data.planetById.get(id)).filter(Boolean);
  const flags = [...new Set(state.globalFlags || [])];
  const war = Boolean(state.war && state.war.active);
  const sessions = countCompletedSessions(state);
  layer.className = `ending-layer ${war ? 'ending-war' : 'ending-peace'}`;
  layer.innerHTML = `
    <div class="ending-scroll">
      <div class="ending-shell">
        <div class="ending-orbits" aria-hidden="true">
          ${planetImages.map((p, i) => `<div class="ending-orbit o${i}" style="--i:${i}">${renderPlanet(p, { size: 46 + (i % 3) * 22 })}</div>`).join('')}
          <div class="ending-ship">${renderShip(state.player.ship, { size: 190, decorative: true })}</div>
        </div>
        <div class="ending-copy">
          <span class="ending-kicker">${t('{ending} · Commission complete', { ending: war ? t('War ending') : t('Peace ending') })}</span>
          <h1 class="ending-title">${esc(ending ? ending.title : t('An Ending'))}</h1>
          <p class="ending-option-outcome"><span>${t('Your intervention at the table:')}</span> ${esc(res.outcome || '')}</p>
          <p class="ending-epilogue">${esc(ending ? ending.text : '')}</p>
          <div class="ending-advice"><strong>${svgIcon('book')} ${t('Reflection for your practice')}</strong><p>${esc(ending ? ending.advice : '')}</p></div>
          <div class="ending-stats">
            <div><span>${t('Reputation')}</span><strong>${Math.round(state.reputation)}</strong></div>
            <div><span>${t('Tension')}</span><strong>${Math.round(state.tension)}</strong></div>
            <div><span>${t('Sessions completed')}</span><strong>${sessions}</strong></div>
            <div><span>${t('Ziki')}</span><strong>${zikiIcon()} ${state.ziki}</strong></div>
            <div><span>${war ? t('At war') : t('Galaxy')}</span><strong>${war ? t('Yes — care continues') : t('Still talking')}</strong></div>
          </div>
          <div class="ending-flags">
            <span class="ending-flags-label">${t('Galactic ripples you helped make')}</span>
            <div class="pill-row">${flags.length ? flags.map((f) => `<span class="pill pill-soft">${esc(prettyFlag(f))}</span>`).join('') : `<span class="muted">${t('No accords on the table this time — only the quiet work you did with clients.')}</span>`}</div>
          </div>
          <div class="ending-actions">
            <button class="btn btn-primary btn-big" id="ending-continue">${t('Continue exploring the galaxy →')}</button>
            <button class="btn btn-ghost" id="ending-title">${t('Return to title')}</button>
          </div>
          <p class="ending-disclaimer">${t('There are several endings. Different roles, cases, accords and choices at the table lead elsewhere. This is a game for learning and entertainment, not professional advice.')}</p>
        </div>
      </div>
    </div>`;

  layer.querySelector('#ending-continue').addEventListener('click', () => {
    sfx('select');
    layer.remove();
    ctx.save();
    if (ctx.refresh) ctx.refresh();
    runCampaignFlow(ctx);
  });
  layer.querySelector('#ending-title').addEventListener('click', () => {
    sfx('back');
    layer.remove();
    ctx.save();
    if (ctx.goTitle) ctx.goTitle();
    else if (ctx.refresh) ctx.refresh();
  });
  const scroll = layer.querySelector('.ending-scroll');
  if (scroll) scroll.scrollTop = 0;
}
