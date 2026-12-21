// The in-game smart device: Home (ziki, requests, summit), Calendar, Inbox, Records, Shop, Academy.

import {
  bookRequest,
  rebookRequest,
  proposeCustomTimes,
  askForMoreTimes,
  canStartSession,
  isSummitAvailable,
  formatHour,
  formatDay,
  formatSlot,
  formatDuration,
  normalizeSessionDuration,
  slotFitsDuration,
  scoreDocumentation,
  DEFAULT_SCORING,
  requestKey
} from './core.js';
import { renderCreature, renderShip, esc } from './art.js';
import { sfx } from './audio.js';
import { runBorzoi } from './borzoi.js';
import { renderShopTab } from './shop.js';
import { renderQuizApp } from './quiz.js';
import { renderGlossaryApp } from './glossary.js';
import { svgIcon, zikiIcon, toast, roleLabel, humanList, meterClass, openModal } from './ui.js';
import { t, docFeedbackLines, sessionKindLabel } from './i18n.js';

const TABS = [
  { id: 'home', label: 'Home', icon: 'device' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'inbox', label: 'Inbox', icon: 'inbox' },
  { id: 'records', label: 'Records', icon: 'records' },
  { id: 'shop', label: 'Shop', icon: 'shop' },
  { id: 'academy', label: 'Academy', icon: 'academy' }
];

let current = null;

export function isDeviceOpen() {
  return Boolean(current);
}

export function closeDevice({ refresh = true } = {}) {
  if (!current) return;
  const { layer, onKey, ctx, options } = current;
  document.removeEventListener('keydown', onKey);
  layer.remove();
  current = null;
  if (options && options.onClose) options.onClose();
  if (refresh) ctx.refresh();
}

export function openDevice(ctx, initialTab = 'home') {
  if (current) closeDevice({ refresh: false });
  const { state, data } = ctx;
  if (!state) return null;
  const layer = document.createElement('div');
  layer.className = 'device-layer';
  layer.innerHTML = `
    <div class="device-backdrop" data-device-close></div>
    <div class="device-shell" role="dialog" aria-modal="true" aria-label="${t('Spacellor smart device')}">
      <header class="device-head">
        <div class="device-brand"><span class="device-brand-icon">${svgIcon('device')}</span><div><span class="eyebrow">${t('Spacellor Device')}</span><strong id="dev-location"></strong></div></div>
        <div class="device-status">
          <span id="dev-clock" class="dev-chip"></span>
          <span id="dev-ziki" class="dev-chip dev-ziki-chip"></span>
          <button class="icon-btn" id="device-close" aria-label="${t('Put device away')}">${svgIcon('close')}</button>
        </div>
      </header>
      <nav class="device-tabs" aria-label="${t('Device sections')}">
        ${TABS.map((tab) => `<button class="device-tab" data-tab="${tab.id}">${svgIcon(tab.icon)}<span>${t(tab.label)}</span><i class="tab-badge" id="badge-${tab.id}" hidden></i></button>`).join('')}
      </nav>
      <div class="device-body" id="device-body"></div>
    </div>`;
  document.querySelector('#device-root').appendChild(layer);

  const ui = {
    tab: TABS.some((t) => t.id === initialTab) ? initialTab : 'home',
    recordDetail: null,
    recordSection: 'all',
    expandedMsgs: new Set(),
    inboxFilter: 'all',
    academyTab: 'quiz',
    lastScroll: 0,
    durations: {},
    rebooking: {}
  };

  const body = layer.querySelector('#device-body');

  const onKey = (e) => {
    if (e.key === 'Escape') {
      sfx('deviceClose');
      closeDevice({ refresh: true });
    }
  };
  document.addEventListener('keydown', onKey);

  function updateHeader() {
    const p = data.planetById.get(state.currentPlanetId) || data.planets[0];
    const loc = layer.querySelector('#dev-location');
    if (loc) loc.textContent = `${esc(p.name)}`;
    const clockEl = layer.querySelector('#dev-clock');
    if (clockEl) clockEl.textContent = t('Day {day} · {hour}', { day: state.clock.day, hour: formatHour(state.clock.hour) });
    const z = layer.querySelector('#dev-ziki');
    if (z) z.innerHTML = `${zikiIcon()} <strong>${state.ziki}</strong> ziki`;
    const pending = pendingList().length;
    const unread = (state.inbox || []).filter((m) => !m.read).length;
    const bh = layer.querySelector('#badge-home');
    if (bh) {
      bh.hidden = pending === 0;
      bh.textContent = pending;
    }
    const bi = layer.querySelector('#badge-inbox');
    if (bi) {
      bi.hidden = unread === 0;
      bi.textContent = unread;
    }
    layer.querySelectorAll('.device-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === ui.tab));
  }

  function requestEntries() {
    return Object.entries(state.requests || {}).map(([key, req]) => {
      const client = data.clientById.get(req.clientId);
      const session = client ? client.sessions.find((s) => s.id === req.sessionId) : null;
      const planet = client ? data.planetById.get(client.planetId) : null;
      return { key, req, client, session, planet };
    }).filter((e) => e.client && e.session);
  }

  function pendingList() {
    return requestEntries()
      .filter((e) => e.req.status === 'pending')
      .sort((a, b) => {
        const amin = Math.min(...(a.req.offered || []).map((s) => s.day * 100 + s.hour), 99999);
        const bmin = Math.min(...(b.req.offered || []).map((s) => s.day * 100 + s.hour), 99999);
        return amin - bmin;
      });
  }

  function bookedList() {
    return requestEntries()
      .filter((e) => e.req.status === 'booked')
      .sort((a, b) => a.req.booked.day * 100 + a.req.booked.hour - (b.req.booked.day * 100 + b.req.booked.hour));
  }

  function defaultDurationFor(session) {
    return normalizeSessionDuration(session, data.config);
  }

  function getDurationFor(e) {
    const key = e.key;
    const cached = ui.durations[key];
    if (cached === 30 || cached === 60) return cached;
    const dur = defaultDurationFor(e.session);
    ui.durations[key] = dur;
    return dur;
  }

  function bookedAt(day, hour) {
    return requestEntries().filter((e) => e.req.status === 'booked' && e.req.booked && e.req.booked.day === day && Math.round(e.req.booked.hour * 2) === Math.round(hour * 2));
  }

  function lastRecordFor(clientId) {
    const perClient = state.sessions && state.sessions[clientId];
    if (!perClient) return null;
    const entries = Object.entries(perClient).filter(([, rec]) => rec && rec.completed);
    if (!entries.length) return null;
    entries.sort((a, b) => (b[1].day * 100 + b[1].hour) - (a[1].day * 100 + a[1].hour));
    return `${clientId}:${entries[0][0]}`;
  }

  function goTab(tab) {
    if (!TABS.some((t) => t.id === tab)) return;
    ui.tab = tab;
    if (tab !== 'records') ui.recordDetail = null;
    sfx('click');
    renderTab();
  }

  function reportError(res) {
    sfx('error');
    toast(res.message || t('That did not work.'), { type: 'warn' });
  }

  function tryBook(key, slot, durationMin) {
    const entry = requestEntries().find((e) => e.key === key);
    const dur = durationMin || (entry ? getDurationFor(entry) : null);
    const res = bookRequest(state, key, slot, dur, data.config);
    if (!res.ok) {
      reportError(res);
      if (res.reason === 'slot_in_past') {
        ctx.save();
        updateHeader();
        renderTab();
      }
      return;
    }
    ctx.save();
    sfx('select');
    if (res.conflicts.length) {
      const names = res.conflicts.map((k) => data.clientById.get(state.requests[k]?.clientId)?.name || t('another client'));
      toast(t('Booked for {slot}. Heads up: this double-books you with {names}. Starting one will mark the other as missed.', { slot: formatSlot(slot), names: esc(humanList(names)) }), { type: 'warn', duration: 5600 });
    } else {
      toast(t('Booked with {name} for {slot} ({duration}) on {planet}.', {
        name: esc(entry?.client?.name || t('client')),
        slot: formatSlot(slot),
        duration: formatDuration(dur),
        planet: esc(entry?.planet?.name || t('their planet'))
      }), { type: 'success' });
    }
    ui.lastScroll = 0;
    updateHeader();
    renderTab();
  }

  function tryRebook(key, slot) {
    const res = rebookRequest(state, key, slot, null, data.config);
    if (!res.ok) {
      reportError(res);
      return;
    }
    ui.rebooking[key] = false;
    ctx.save();
    sfx('select');
    const entry = requestEntries().find((e) => e.key === key);
    if (res.conflicts.length) {
      const names = res.conflicts.map((k) => data.clientById.get(state.requests[k]?.clientId)?.name || t('another client'));
      toast(t('Rebooked for {slot}. Heads up: this now overlaps with {names}.', { slot: formatSlot(res.slot), names: esc(humanList(names)) }), { type: 'warn', duration: 5600 });
    } else {
      toast(t('Rebooked with {name} for {slot} ({duration}).', {
        name: esc(entry?.client?.name || t('client')), slot: formatSlot(res.slot), duration: formatDuration(res.request.durationMin || 30)
      }), { type: 'success' });
    }
    ui.lastScroll = 0;
    updateHeader();
    renderTab();
  }

  function doAskMoreTimes(key) {
    const entry = requestEntries().find((e) => e.key === key);
    const res = askForMoreTimes(state, key, data.config, data.clients);
    if (!res.ok) {
      reportError(res);
      return;
    }
    ctx.save();
    sfx('message');
    ui.lastScroll = 0;
    updateHeader();
    renderTab();
    toast(t('Asked {name} for more times. New suggestions should arrive around {when}.', {
      name: esc(entry?.client?.name || t('the client')),
      when: formatSlot(res.reofferAt)
    }), { type: 'success', duration: 5200 });
  }

  function doPropose(key, slots, durationMin) {
    const entry = requestEntries().find((e) => e.key === key);
    const res = proposeCustomTimes(state, key, slots, durationMin, data.config, data.clients);
    if (!res.ok) {
      reportError(res);
      return false;
    }
    ctx.save();
    sfx('select');
    ui.lastScroll = 0;
    updateHeader();
    renderTab();
    if (res.conflicts.length) {
      const names = res.conflicts.map((k) => data.clientById.get(state.requests[k]?.clientId)?.name || t('another client'));
      toast(t('{name} accepted {slot}! Heads up: it overlaps with {names}.', {
        name: esc(entry?.client?.name || t('The client')),
        slot: formatSlot(res.slot),
        names: esc(humanList(names))
      }), { type: 'warn', duration: 5600 });
    } else {
      toast(t('{name} accepted your proposed time: {slot} ({duration}).', {
        name: esc(entry?.client?.name || t('The client')),
        slot: formatSlot(res.slot),
        duration: formatDuration(durationMin)
      }), { type: 'success', duration: 4800 });
    }
    return true;
  }

  function openNoneFitDialog(key) {
    const entry = requestEntries().find((e) => e.key === key);
    if (!entry) return;
    const { client, session } = entry;
    const dur = getDurationFor(entry);
    openModal({
      title: t('None of these times work?'),
      icon: 'calendar',
      html: `<p>${t('You can either ask <strong>{name}</strong> to send a few more times a little later, or suggest times that suit you and let the client accept one. You are currently planning a <strong>{duration}</strong> meeting.', { name: esc(client.name), duration: esc(formatDuration(dur)) })}</p>`,
      buttons: [
        { text: t('Cancel'), kind: 'btn-ghost' },
        { text: t('Ask {name} for more times later', { name: esc(client.name) }), kind: 'btn-secondary', onClick: () => { doAskMoreTimes(key); } },
        { text: t('Suggest my own times'), kind: 'btn-primary', onClick: () => { openCustomProposalDialog(key); } }
      ]
    });
  }

  function openCustomProposalDialog(key) {
    const entry = requestEntries().find((e) => e.key === key);
    if (!entry) return;
    const { client, session } = entry;
    const dur = getDurationFor(entry);
    const hours = ((data.config.clock && data.config.clock.meetingHours) || [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16])
      .map((h) => Math.round(h * 2) / 2)
      .filter((h) => slotFitsDuration({ hour: h }, dur, data.config));
    const days = Array.from({ length: 7 }, (_, i) => state.clock.day + 1 + i);
    const dayOptions = (selected) => days.map((d) => `<option value="${d}" ${d === selected ? 'selected' : ''}>${formatDay(d)}</option>`).join('');
    const hourOptions = (selected) => hours.map((h) => `<option value="${h}" ${h === selected ? 'selected' : ''}>${formatHour(h)}</option>`).join('');
    const firstHour = hours[Math.min(hours.length - 1, 2)] ?? hours[0];
    const secondHour = hours[Math.min(hours.length - 1, 5)] ?? hours[0];
    const firstDay = days[0];
    const secondDay = days[Math.min(days.length - 1, 1)];
    openModal({
      title: t('Suggest times to {name}', { name: esc(client.name) }),
      icon: 'calendar',
      className: 'proposal-modal',
      html: `<p>${t('Propose one or two times that suit you for a <strong>{duration}</strong> meeting. {name} will accept the first workable proposal and it becomes a booked appointment (you can still rebook later).', { duration: esc(formatDuration(dur)), name: esc(client.name) })}</p>
        <div class="proposal-grid">
          <label class="field"><span>${t('Proposal 1 — Day')}</span><select id="prop1-day">${dayOptions(firstDay)}</select></label>
          <label class="field"><span>${t('Proposal 1 — Time')}</span><select id="prop1-hour">${hourOptions(firstHour)}</select></label>
          <label class="field"><span>${t('Proposal 2 — Day (optional)')}</span><select id="prop2-day"><option value="">—</option>${dayOptions(secondDay)}</select></label>
          <label class="field"><span>${t('Proposal 2 — Time (optional)')}</span><select id="prop2-hour"><option value="">—</option>${hourOptions(secondHour)}</select></label>
        </div>
        <small class="proposal-note">${t('Times are within the working day (09:00–17:00). A 60-minute meeting is not offered at 16:30.')}</small>`,
      buttons: [
        { text: t('Cancel'), kind: 'btn-ghost' },
        {
          text: t('Send proposal'),
          kind: 'btn-primary',
          onClick: (close, modal) => {
            const d1 = Number(modal.querySelector('#prop1-day').value);
            const h1 = Number(modal.querySelector('#prop1-hour').value);
            const d2raw = modal.querySelector('#prop2-day').value;
            const h2raw = modal.querySelector('#prop2-hour').value;
            const slots = [{ day: d1, hour: h1 }];
            if (d2raw !== '' && h2raw !== '') slots.push({ day: Number(d2raw), hour: Number(h2raw) });
            const ok = doPropose(key, slots, dur);
            return !ok; // keep the modal open when validation fails
          }
        }
      ]
    });
  }

  function borzoiAutoBook() {
    const pending = pendingList();
    if (!pending.length) return;
    runBorzoi(() => {
      let booked = 0;
      let conflicts = 0;
      const taken = new Set(bookedList().map((e) => `${e.req.booked.day}:${Math.round(e.req.booked.hour * 2)}`));
      for (const e of pending) {
        if (e.req.awaitingNewTimes) continue;
        const dur = getDurationFor(e);
        const slots = [...(e.req.offered || [])].filter((s) => slotFitsDuration(s, dur, data.config)).sort((a, b) => a.day * 100 + a.hour - (b.day * 100 + b.hour));
        if (!slots.length) continue;
        const free = slots.find((s) => !taken.has(`${s.day}:${Math.round(s.hour * 2)}`));
        const pick = free || slots[0];
        const res = bookRequest(state, e.key, pick, dur, data.config);
        if (res.ok) {
          booked += 1;
          taken.add(`${pick.day}:${Math.round(pick.hour * 2)}`);
          if (res.conflicts.length || !free) conflicts += 1;
        }
      }
      ctx.save();
      if (booked) {
        sfx(conflicts ? 'message' : 'success');
        toast(conflicts
          ? t('The borzoi booked {count} {appointments} (30 or 60 min). {overlaps} {overlapNoun} with another booking — check the calendar and don\'t spread yourself too thin.', {
            count: booked,
            appointments: booked === 1 ? t('appointment') : t('appointments'),
            overlaps: conflicts,
            overlapNoun: conflicts === 1 ? t('overlap') : t('overlaps')
          })
          : t('The borzoi booked {count} {appointments} at sensible times. Good boy.', {
            count: booked,
            appointments: booked === 1 ? t('appointment') : t('appointments')
          }), { type: conflicts ? 'warn' : 'success', duration: 5000 });
      } else {
        sfx('error');
        toast(t('The borzoi could not book anything right now.'), { type: 'warn' });
      }
      ui.lastScroll = 0;
      updateHeader();
      renderTab();
    });
  }

  // -------------------------------------------------------------------------
  // HOME
  // -------------------------------------------------------------------------

  function renderHomeTab(container) {
    const player = state.player || { name: 'Spacellor' };
    const planet = data.planetById.get(state.currentPlanetId) || data.planets[0];
    const pending = pendingList();
    const booked = bookedList();
    const summit = isSummitAvailable(state, data.campaign);
    const war = Boolean(state.war && state.war.active);
    const hour = state.clock.hour;
    const greeting = hour < 12 ? t('Good morning') : hour < 17 ? t('Good afternoon') : t('Good evening');
    const ended = state.events && state.events.ended;
    const ending = ended ? (data.campaign.endings || []).find((e) => e.id === state.events.endingId) : null;

    container.innerHTML = `
      <div class="home-tab">
        <section class="home-hero">
          <div class="home-hello">
            <span class="eyebrow">${greeting}, ${esc(player.name)}</span>
            <h2>${war ? t('The galaxy is at war. The care continues.') : t('Who needs a spacellor today?')}</h2>
            <p>${t('You are on <strong>{planet}</strong>. Day {day}, {hour}. Book a time you can keep, be on the client\'s planet at that exact time, and remember to re-read their last record before you meet.', { planet: esc(planet.name), day: state.clock.day, hour: formatHour(state.clock.hour) })}</p>
          </div>
          <div class="home-stats">
            <div class="home-ziki"><span>Ziki</span><strong>${zikiIcon()} ${state.ziki}</strong></div>
            <div class="home-mini-meters">
              <div class="hud-meter ${meterClass(state.reputation)}"><span>${t('Reputation')}</span><div class="meter"><span style="width:${state.reputation}%"></span></div><strong>${Math.round(state.reputation)}</strong></div>
              <div class="hud-meter ${state.tension >= 70 ? 'meter-danger' : meterClass(state.tension)}"><span>${t('Tension')}</span><div class="meter"><span style="width:${state.tension}%"></span></div><strong>${Math.round(state.tension)}</strong></div>
            </div>
          </div>
        </section>

        ${summit ? `<section class="summit-banner">
          <div><span class="eyebrow">${war ? t('Ceasefire table · Final dispatch') : t('Prismara Summit · Final dispatch')}</span><h3>${esc(data.campaign.summit.title)}</h3><p>${war ? t('The fighting has not stopped the talking. The Concord has opened a ceasefire table — and your name is on the guest list.') : t('The closing session is waiting. One intervention from you could tip the room toward a care compact — or over the edge.')}</p></div>
          <button class="btn btn-summit btn-big" id="home-summit">${svgIcon('star')} ${t('Attend the {event} →', { event: war ? t('ceasefire table') : t('summit') })}</button>
        </section>` : ''}
        ${ended && ending ? `<section class="summit-banner ending-banner"><div><span class="eyebrow">${t('Commission complete')}</span><h3>${esc(ending.title)}</h3><p>${t('Your ending is recorded. You can keep flying, keep appointments and keep caring — the save is still yours.')}</p></div></section>` : ''}

        <section class="request-section">
          <div class="device-section-head">
            <div><h3>${t('Appointment requests')} <span class="count-pill">${pending.length}</span></h3><small>${t('Pick a time a client offered. Meeting slots run in 30-minute steps from 09:00; 60-minute meetings start by 16:00. Each request can be 30 min (5 exchanges) or 60 min (10 exchanges).')}</small></div>
            ${pending.length ? `<button class="btn btn-borzoi btn-small" id="home-borzoi-book"><span class="borzoi-mini">🐕</span> ${t('Let me do this for you')}</button>` : ''}
          </div>
          <div class="request-list">
            ${pending.length ? pending.map((e) => requestCard(e, { pending: true })).join('') : `<div class="empty-state"><strong>${t('No new requests waiting.')}</strong><span>${t('Finish a meeting, enable more roles in Options, or open the inbox — clients will reach out as your caseload grows.')}</span></div>`}
          </div>
        </section>

        <section class="request-section">
          <div class="device-section-head">
            <div><h3>${t('Booked appointments')} <span class="count-pill">${booked.length}</span></h3><small>${t('Start a meeting at the exact booked time, on the client\'s planet. You can rebook a different offered time before it starts.')}</small></div>
          </div>
          <div class="request-list">
            ${booked.length ? booked.map((e) => requestCard(e, { pending: false })).join('') : `<div class="empty-state"><strong>${t('Nothing booked yet.')}</strong><span>${t('Choose a time from the requests above and it will appear on your calendar.')}</span></div>`}
          </div>
        </section>
      </div>`;

    const summitBtn = container.querySelector('#home-summit');
    if (summitBtn) summitBtn.addEventListener('click', () => {
      sfx('select');
      closeDevice({ refresh: false });
      ctx.openSummit();
    });
    const borzoiBtn = container.querySelector('#home-borzoi-book');
    if (borzoiBtn) borzoiBtn.addEventListener('click', () => { sfx('click'); borzoiAutoBook(); });

    container.querySelectorAll('[data-book-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.bookKey;
        const req = state.requests[key];
        if (!req) return;
        const slot = req.offered[Number(btn.dataset.slotIdx)];
        if (slot) tryBook(key, slot, ui.durations[key]);
      });
    });
    container.querySelectorAll('[data-duration-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.durationKey;
        const val = Number(btn.dataset.durationVal);
        if (val !== 30 && val !== 60) return;
        ui.durations[key] = val;
        sfx('click');
        ui.lastScroll = 0;
        updateHeader();
        renderTab();
      });
    });
    container.querySelectorAll('[data-none-fit-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx('click');
        openNoneFitDialog(btn.dataset.noneFitKey);
      });
    });
    container.querySelectorAll('[data-rebook-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.rebookToggle;
        ui.rebooking[key] = !ui.rebooking[key];
        sfx('click');
        updateHeader();
        renderTab();
      });
    });
    container.querySelectorAll('[data-rebook-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.rebookKey;
        const req = state.requests[key];
        if (!req) return;
        const slot = req.offered[Number(btn.dataset.slotIdx)];
        if (slot) tryRebook(key, slot);
      });
    });
    container.querySelectorAll('[data-start-meeting]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.startMeeting;
        const e = requestEntries().find((x) => x.key === key);
        if (!e) return;
        sfx('select');
        closeDevice({ refresh: false });
        if (ctx.startSessionFromClient) ctx.startSessionFromClient(e.client);
      });
    });
    container.querySelectorAll('[data-record-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.recordDetail = btn.dataset.recordJump;
        ui.tab = 'records';
        ui.lastScroll = 0;
        sfx('page');
        renderTab();
      });
    });
  }

  function requestCard(e, { pending = false } = {}) {
    const { key, req, client, session, planet } = e;
    const lastRec = lastRecordFor(client.id);
    const conflicts = pending ? [] : bookedAt(req.booked.day, req.booked.hour).filter((x) => x.key !== key);
    const ready = pending ? null : canStartSession(state, client, session, data.config);
    const sessionPlanet = planet || data.planets[0];
    const dur = pending ? getDurationFor(e) : (req.durationMin === 30 || req.durationMin === 60 ? req.durationMin : defaultDurationFor(session));
    const awaiting = Boolean(req.awaitingNewTimes);
    let actionHtml = '';
    if (pending) {
      const durationToggle = `<div class="duration-row" role="group" aria-label="${t('Meeting length')}">
        <span class="duration-label">${t('Meeting length:')}</span>
        <button type="button" class="duration-chip ${dur === 30 ? 'active' : ''}" data-duration-key="${esc(key)}" data-duration-val="30">${t('30 min · 5 exchanges')}</button>
        <button type="button" class="duration-chip ${dur === 60 ? 'active' : ''}" data-duration-key="${esc(key)}" data-duration-val="60">${t('60 min · 10 exchanges')}</button>
      </div>`;
      if (awaiting) {
        actionHtml = `${durationToggle}
          <div class="awaiting-times">${svgIcon('clock')} <span>${t('You asked {name} for more times. New suggestions should arrive around <strong>{when}</strong> — you can keep working, wait or end the day while you wait.', { name: esc(client.name), when: formatSlot(req.reofferAt || { day: state.clock.day, hour: state.clock.hour }) })}</span></div>`;
      } else {
        const validSlots = (req.offered || []).map((s, idx) => ({ s, idx })).filter(({ s }) => slotFitsDuration(s, dur, data.config) && !(s.day < state.clock.day || (s.day === state.clock.day && Math.round(s.hour * 2) <= Math.round(state.clock.hour * 2))));
        actionHtml = `${durationToggle}
          <div class="slot-buttons">
            ${validSlots.map(({ s, idx }) => `<button class="slot-btn" data-book-key="${esc(key)}" data-slot-idx="${idx}"><span class="slot-day">${formatDay(s.day)}</span><strong>${formatHour(s.hour)}</strong><small>${t('Book')}</small></button>`).join('')}
            ${validSlots.length ? '' : `<span class="slot-empty">${t('No offered slot fits this meeting length right now — ask for new times.')}</span>`}
          </div>
          <div class="request-actions-row">
            <button type="button" class="btn btn-ghost btn-small none-fit-btn" data-none-fit-key="${esc(key)}">${t('None of these times work')}</button>
            <small class="slot-hint">${t('Offered by {name}. A 60-minute meeting cannot start at 16:30. Missing or overlapping a booking has consequences.', { name: esc(client.name) })}</small>
          </div>`;
      }
    } else {
      let hint = '';
      let btn = '';
      if (ready.ok) {
        btn = `<button class="btn btn-primary btn-big" data-start-meeting="${esc(key)}">${svgIcon('arrow')} ${t('Start session now')}</button>`;
      } else if (ready.reason === 'wrong_planet') {
        hint = `<span class="hint-warn">${svgIcon('planet')} ${t('You are on {here} — travel to {planet} before {hour}.', {
          here: esc(data.planetById.get(state.currentPlanetId)?.name || t('another planet')),
          planet: esc(sessionPlanet.name),
          hour: formatHour(req.booked.hour)
        })}</span>`;
      } else if (ready.reason === 'wrong_time') {
        const future = req.booked.day > state.clock.day || (req.booked.day === state.clock.day && req.booked.hour > state.clock.hour);
        hint = `<span class="hint-info">${svgIcon('clock')} ${t('Booked for {slot}. Now it is Day {day} · {hour}. {next}', {
          slot: formatSlot(req.booked),
          day: state.clock.day,
          hour: formatHour(state.clock.hour),
          next: future ? t('You can wait in 30-minute steps on the planet view or map.') : t('This time has passed.')
        })}</span>`;
      } else {
        hint = `<span class="hint-warn">${esc(ready.message || t('Not ready yet.'))}</span>`;
      }
      const futureBooked = req.booked.day > state.clock.day || (req.booked.day === state.clock.day && Math.round(req.booked.hour * 2) > Math.round(state.clock.hour * 2));
      const alternatives = (req.offered || []).map((s, idx) => ({ s, idx })).filter(({ s }) => slotFitsDuration(s, dur, data.config) && !(s.day === req.booked.day && Math.round(s.hour * 2) === Math.round(req.booked.hour * 2)) && !(s.day < state.clock.day || (s.day === state.clock.day && Math.round(s.hour * 2) <= Math.round(state.clock.hour * 2))));
      const canRebook = futureBooked && alternatives.length > 0;
      const conflictNames = esc(humanList(conflicts.map((c) => c.client.name)));
      actionHtml = `
        ${conflicts.length ? `<div class="conflict-note">${svgIcon('warn')} ${conflicts.length === 1
          ? t('Double-booked! {names} is also booked for this exact time. Starting one marks the other as missed.', { names: conflictNames })
          : t('Double-booked! {names} are also booked for this exact time. Starting one marks the other as missed.', { names: conflictNames })}</div>` : ''}
        <div class="booked-action">${btn}${hint}</div>
        ${canRebook ? `<div class="rebook-row">
          <button type="button" class="link-btn" data-rebook-toggle="${esc(key)}">${svgIcon('calendar')} ${ui.rebooking[key] ? t('Hide alternative times') : t('Rebook a different time')}</button>
          ${ui.rebooking[key] ? `<div class="rebook-box"><small>${t('Pick another time offered by {name} (keeps {duration}; no penalty for moving before the appointment):', { name: esc(client.name), duration: esc(formatDuration(dur)) })}</small><div class="slot-buttons">${alternatives.map(({ s, idx }) => `<button class="slot-btn slot-btn-alt" data-rebook-key="${esc(key)}" data-slot-idx="${idx}"><span class="slot-day">${formatDay(s.day)}</span><strong>${formatHour(s.hour)}</strong><small>${t('Rebook')}</small></button>`).join('')}</div></div>` : ''}
        </div>` : ''}`;
    }
    const missedBadge = req.missedCount ? `<span class="pill pill-danger">${t('Missed {count}× — trust is fragile', { count: req.missedCount })}</span>` : '';
    const awaitingBadge = awaiting ? `<span class="pill pill-warn">${t('Waiting for new times')}</span>` : '';
    return `<article class="request-card ${pending ? 'pending' : 'booked'} ${!pending && ready.ok ? 'ready' : ''} ${awaiting ? 'awaiting' : ''}">
      <div class="request-portrait">${renderCreature(client.portrait, { size: 96 })}</div>
      <div class="request-main">
        <div class="request-top">
          <div class="request-title"><span class="pill pill-soft">${esc(roleLabel(data, client.role))}</span><span class="pill" style="border-color:${sessionPlanet.palette?.accent || '#ffd166'}">${esc(sessionPlanet.name)}</span>${missedBadge}${awaitingBadge}</div>
          <h4>${esc(client.name)}</h4>
          <div class="request-session">${esc(session.title)} <span class="kind-chip">${esc(sessionKindLabel(session.kind))} · ${esc(formatDuration(dur))}</span></div>
          <blockquote class="request-quote">“${esc(session.requestMessage || '')}”</blockquote>
          <p class="request-summary">${esc(session.summary || '')}</p>
        </div>
        ${!pending ? `<div class="booked-slot"><span class="booked-chip">${svgIcon('calendar')} ${formatSlot(req.booked)}</span><span class="pill pill-soft">${esc(formatDuration(req.durationMin || dur))}</span>${req.custom ? `<span class="pill">${t('Your proposed time')}</span>` : ''}${conflicts.length ? `<span class="pill pill-danger">${t('Overlap')}</span>` : ''}</div>` : ''}
        ${actionHtml}
        ${lastRec ? `<button class="link-btn" data-record-jump="${esc(lastRec)}">${svgIcon('records')} ${t('Re-read the last record before you meet')}</button>` : ''}
      </div>
    </article>`;
  }

  // -------------------------------------------------------------------------
  // CALENDAR
  // -------------------------------------------------------------------------

  function renderCalendarTab(container) {
    const hours = (data.config.clock && data.config.clock.meetingHours) || [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16];
    const today = state.clock.day;
    const days = Array.from({ length: 7 }, (_, i) => today + i);
    const hKey = (h) => Math.round(Number(h) * 2);
    let hasConflict = false;
    const cells = {};
    for (const d of days) {
      for (const h of hours) {
        const entries = bookedAt(d, h);
        if (entries.length > 1) hasConflict = true;
        cells[`${d}:${hKey(h)}`] = entries;
      }
    }
    container.innerHTML = `
      <div class="calendar-tab">
        <div class="device-section-head">
          <div><h3>${t('Calendar · next 7 days')}</h3><small>${t('Today is Day {day}, {hour}. Rows are 30-minute slots; shaded slots are in the past. Booked meetings show their length. Pending requests appear only after you book them.', { day: today, hour: formatHour(state.clock.hour) })}</small></div>
          <div class="calendar-legend"><span><i class="legend-dot booked"></i>${t('Booked')}</span><span><i class="legend-dot conflict"></i>${t('Double-booked')}</span><span><i class="legend-dot now"></i>${t('Now')}</span></div>
        </div>
        ${hasConflict ? `<div class="conflict-banner">${svgIcon('warn')} ${t('You have overlapping bookings. Keep both and one client will be left waiting — double-booking is marked as missed.')}</div>` : ''}
        <div class="calendar-scroll">
          <div class="calendar-grid" style="grid-template-columns: 72px repeat(${days.length}, minmax(142px, 1fr));">
            <div class="cal-corner">${t('Time')}</div>
            ${days.map((d) => `<div class="cal-day ${d === today ? 'today' : ''}"><strong>${formatDay(d)}</strong><small>${d === today ? t('Today') : d === today + 1 ? t('Tomorrow') : t('Upcoming')}</small></div>`).join('')}
            ${hours.map((h) => `
              <div class="cal-hour">${formatHour(h)}</div>
              ${days.map((d) => {
                const entries = cells[`${d}:${hKey(h)}`] || [];
                const isPast = d === today && hKey(h) < hKey(state.clock.hour);
                const isNow = d === today && hKey(h) === hKey(state.clock.hour);
                return `<div class="cal-cell ${isPast ? 'past' : ''} ${isNow ? 'now' : ''} ${entries.length > 1 ? 'has-conflict' : ''}">
                  ${entries.map((e) => {
                    const pc = e.planet?.palette?.accent || '#ffd166';
                    const dur = e.req.durationMin === 30 || e.req.durationMin === 60 ? e.req.durationMin : defaultDurationFor(e.session);
                    return `<div class="calendar-chip ${entries.length > 1 ? 'conflict' : ''}" style="--chip-accent:${pc}" title="${esc(e.client.name)} · ${esc(e.session.title)} · ${esc(e.planet?.name || '')} · ${esc(formatDuration(dur))}">
                      <span class="chip-dot"></span>
                      <div><strong>${esc(e.client.name)}</strong><small>${esc(e.planet?.name || '')} · ${esc(e.session.title)} · ${esc(formatDuration(dur))}</small></div>
                    </div>`;
                  }).join('')}
                  ${isNow && !entries.length ? `<span class="now-empty">${t('now')}</span>` : ''}
                </div>`;
              }).join('')}
            `).join('')}
          </div>
        </div>
        <p class="calendar-note">${t('A 30-minute meeting advances the clock by 30 minutes when you submit the record; a 60-minute meeting advances it by 1 hour. To start a session, be on the client\'s planet at the exact booked time. 60-minute meetings cannot start at 16:30.')}</p>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // INBOX
  // -------------------------------------------------------------------------

  /** Render an inbox message in the active language. Falls back to stored English text for legacy saves. */
  function localizedInboxMessage(m) {
    const p = m.params || {};
    let from = m.from;
    let subject = m.subject;
    let body = m.body;
    const client = data.clientById.get(p.clientId || m.clientId);
    const session = client && (client.sessions || []).find((s) => s.id === (p.sessionId || m.sessionId));
    const req = m.requestKey ? state.requests[m.requestKey] : null;
    const fmtSlots = (arr) => (arr || []).map(formatSlot).join('; ');
    switch (m.template) {
      case 'inbox.request': {
        if (client) from = client.name;
        subject = t('Appointment request: {title}', { title: session?.title || p.title || '' });
        body = t('{message} I would like to meet. Times that suit me: {slots}. — {name}', {
          message: session?.requestMessage || p.message || '',
          slots: fmtSlots(p.slots || (req && req.offered)) || t('(new times to follow)'),
          name: client?.name || ''
        });
        break;
      }
      case 'inbox.moreTimesAck': {
        if (client) from = client.name;
        subject = t('More times later: {title}', { title: session?.title || p.title || '' });
        body = t('Of course — I will check my schedule and send you a few more times a little later. (Expected around {when}.) — {name}', {
          when: formatSlot(p.when || { day: m.day, hour: m.hour }),
          name: client?.name || ''
        });
        break;
      }
      case 'inbox.moreTimes': {
        if (client) from = client.name;
        subject = t('More appointment times: {title}', { title: session?.title || p.title || '' });
        body = t('Here are some more times that work for me: {slots}. Let me know which one suits you. — {name}', {
          slots: fmtSlots(p.slots || (req && req.offered)),
          name: client?.name || ''
        });
        break;
      }
      case 'inbox.customAccepted': {
        if (client) from = client.name;
        subject = t('Confirmed: {title}', { title: session?.title || p.title || '' });
        body = t('That time works for me! See you on {slot}. — {name}', { slot: formatSlot(p.slot || (req && req.booked) || { day: m.day, hour: m.hour }), name: client?.name || '' });
        break;
      }
      case 'inbox.missed.body':
      case 'inbox.missed.bodyDouble': {
        if (client) from = client.name;
        subject = t('Missed appointment: {title}', { title: session?.title || p.title || '' });
        const doubleBooked = m.template === 'inbox.missed.bodyDouble' || Boolean(p.doubleBooked);
        body = doubleBooked
          ? t('I waited for you on {slot}, but you were with someone else. I felt let down. I still want to talk — could we try one of the new times I sent?', { slot: formatSlot(p.slot || { day: m.day, hour: m.hour }) })
          : t('I waited for you on {slot}, but you did not come. I felt let down. I still want to try — could we meet at one of the new times I sent?', { slot: formatSlot(p.slot || { day: m.day, hour: m.hour }) });
        break;
      }
      case 'inbox.welcome': {
        from = t('Concord of Care');
        subject = t('Welcome aboard, {name}', { name: p.playerName || 'Spacellor' });
        body = t("Your commission as an interstellar social worker is active. Your first clients have sent appointment requests to this device. Book a time you can keep, travel to the client's planet before the hour, and remember: miss an appointment and someone is left waiting.");
        break;
      }
      case 'inbox.war': {
        from = t('Concord of Care — Emergency Channel');
        subject = t('WAR DECLARED — the Midnight Signal answered');
        body = t("The tariff standoff has crossed the line. Shots have been fired across the merchant lane and the Concord Table has broken off talks. Your caseload is now a frontline. The game continues: keep appointments, keep records, keep people safe where you can. A ceasefire table is still possible at the Prismara Summit.");
        break;
      }
      case 'inbox.dispatch': {
        const ev = (data.campaign.events || []).find((e) => e.id === p.eventId);
        const opt = ev && ev.options && ev.options[p.optionIndex];
        if (ev) {
          from = ev.from || from;
          subject = t('Dispatch resolved: {title}', { title: ev.title });
          body = opt?.outcome || body;
        }
        break;
      }
      default:
        // Legacy save messages without template metadata: localise the common client request kind when possible.
        if (m.kind === 'request' && client && session) {
          from = client.name;
          subject = t('Appointment request: {title}', { title: session.title });
          body = t('{message} I would like to meet. Times that suit me: {slots}. — {name}', {
            message: session.requestMessage || '',
            slots: fmtSlots(req?.offered) || t('(new times to follow)'),
            name: client.name
          });
        }
    }
    return { from, subject, body };
  }

  function renderInboxTab(container) {
    const all = state.inbox || [];
    const unread = all.filter((m) => !m.read).length;
    const filter = ui.inboxFilter;
    const shown = all.filter((m) => filter === 'all' || (filter === 'unread' && !m.read));
    const KIND_LABEL = { request: 'Appointment request', missed: 'Missed appointment', campaign: 'Concord dispatch', system: 'System' };
    const KIND_CLASS = { request: 'kind-request', missed: 'kind-missed', campaign: 'kind-campaign', system: 'kind-system' };

    container.innerHTML = `
      <div class="inbox-tab">
        <div class="device-section-head">
          <div><h3>${t('Inbox')} ${unread ? `<span class="count-pill">${t('{count} unread', { count: unread })}</span>` : ''}</h3><small>${t('Messages from clients who would like to meet, leaders and the Concord of Care. Open a request message and book or rebook on Home.')}</small></div>
          <div class="inbox-actions">
            <div class="segmented">
              <button class="${filter === 'all' ? 'active' : ''}" data-inbox-filter="all">${t('All ({count})', { count: all.length })}</button>
              <button class="${filter === 'unread' ? 'active' : ''}" data-inbox-filter="unread">${t('Unread ({count})', { count: unread })}</button>
            </div>
            ${unread ? `<button class="btn btn-ghost btn-small" id="inbox-read-all">${t('Mark all read')}</button>` : ''}
          </div>
        </div>
        <div class="inbox-list">
          ${shown.length ? shown.map((m) => {
            const open = ui.expandedMsgs.has(m.id);
            const view = localizedInboxMessage(m);
            return `<article class="message-card ${m.read ? '' : 'unread'} ${KIND_CLASS[m.kind] || ''}" data-msg="${esc(m.id)}">
              <div class="message-head">
                <div class="message-from"><span class="unread-dot"></span><strong>${esc(view.from)}</strong><span class="pill pill-soft">${esc(t(KIND_LABEL[m.kind] || 'Message'))}</span></div>
                <span class="message-time">${t('Day {day} · {hour}', { day: m.day, hour: formatHour(m.hour) })}</span>
              </div>
              <h4>${esc(view.subject)}</h4>
              ${open ? `<p class="message-body">${esc(view.body).replace(/\n/g, '<br>')}</p>${m.requestKey && state.requests[m.requestKey]?.status === 'pending' ? `<button class="btn btn-primary btn-small" data-goto-home="1">${t('Book or rebook a time on Home →')}</button>` : ''}` : `<p class="message-preview">${esc((view.body || '').slice(0, 120))}${(view.body || '').length > 120 ? '…' : ''} <span class="read-more">${t('Read message')}</span></p>`}
            </article>`;
          }).join('') : `<div class="empty-state"><strong>${t('No messages here.')}</strong><span>${filter === 'unread' ? t('You are all caught up.') : t('New appointment requests and dispatches will arrive as your commission unfolds.')}</span></div>`}
        </div>
      </div>`;

    container.querySelectorAll('[data-inbox-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.inboxFilter = btn.dataset.inboxFilter;
        sfx('click');
        renderTab();
      });
    });
    const readAll = container.querySelector('#inbox-read-all');
    if (readAll) readAll.addEventListener('click', () => {
      all.forEach((m) => { m.read = true; });
      ctx.save();
      sfx('select');
      updateHeader();
      renderTab();
    });
    container.querySelectorAll('.message-card').forEach((card) => {
      card.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-goto-home]')) {
          ui.tab = 'home';
          renderTab();
          return;
        }
        const id = card.dataset.msg;
        const msg = all.find((m) => m.id === id);
        if (!msg) return;
        if (ui.expandedMsgs.has(id)) ui.expandedMsgs.delete(id);
        else ui.expandedMsgs.add(id);
        if (!msg.read) {
          msg.read = true;
          ctx.save();
          updateHeader();
          sfx('page');
        } else {
          sfx('click');
        }
        renderTab();
      });
    });
  }

  // -------------------------------------------------------------------------
  // RECORDS
  // -------------------------------------------------------------------------

  function collectRecords() {
    const out = [];
    for (const [clientId, perClient] of Object.entries(state.sessions || {})) {
      const client = data.clientById.get(clientId);
      if (!client) continue;
      for (const [sessionId, rec] of Object.entries(perClient || {})) {
        if (!rec || !rec.completed) continue;
        const session = client.sessions.find((s) => s.id === sessionId);
        if (!session) continue;
        out.push({ key: `${clientId}:${sessionId}`, client, session, rec });
      }
    }
    out.sort((a, b) => (b.rec.day * 100 + b.rec.hour) - (a.rec.day * 100 + a.rec.hour));
    return out;
  }

  function renderRecordsTab(container) {
    const records = collectRecords();
    if (ui.recordDetail) {
      const item = records.find((r) => r.key === ui.recordDetail);
      if (!item) {
        ui.recordDetail = null;
        return renderRecordsTab(container);
      }
      renderRecordDetail(container, item, records);
      return;
    }
    container.innerHTML = `
      <div class="records-tab">
        <div class="device-section-head">
          <div><h3>${t('Case records')} <span class="count-pill">${records.length}</span></h3><small>${t('Your biopsychosocial paper records. Re-read them before the next meeting — continuity is part of care.')}</small></div>
        </div>
        <div class="records-list">
          ${records.length ? records.map((r) => `
            <article class="record-card">
              <div class="record-portrait">${renderCreature(r.client.portrait, { size: 72 })}</div>
              <div class="record-main">
                <div class="record-head"><span class="pill pill-soft">${esc(roleLabel(data, r.client.role))}</span><span class="notice-small">${t('Day {day} · {hour}', { day: r.rec.day, hour: formatHour(r.rec.hour) })}</span>${r.rec.skipped ? `<span class="pill pill-warn">${t('Borzoi-assisted')}</span>` : ''}</div>
                <h4>${esc(r.client.name)} <span>— ${esc(r.session.title)}</span></h4>
                <div class="record-scores">
                  <span class="score-pill">${t('Conversation')} <strong>${r.rec.caseworkPct}%</strong></span>
                  <span class="score-pill">${t('Record')} <strong>${r.rec.documentationPct}%</strong></span>
                  <span class="ziki-pill">+${r.rec.zikiEarned} ziki</span>
                </div>
              </div>
              <button class="btn btn-primary btn-small record-open" data-open-record="${esc(r.key)}">${t('Read record')} ${svgIcon('arrow')}</button>
            </article>`).join('') : `<div class="empty-state"><strong>${t('No records yet.')}</strong><span>${t('After each meeting, you will write a Biological / Psychological / Social record with free-text Ideas. It is saved here for the next visit.')}</span></div>`}
        </div>
      </div>`;
    container.querySelectorAll('[data-open-record]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.recordDetail = btn.dataset.openRecord;
        sfx('page');
        ui.lastScroll = 0;
        renderTab();
      });
    });
  }

  function renderRecordDetail(container, item, records) {
    const { client, session, rec } = item;
    const planet = data.planetById.get(client.planetId);
    const bank = data.documentation;
    const meta = data.docMeta.index;
    const picked = rec.documentationPicked || {};
    const sc = { ...DEFAULT_SCORING, ...((data.config && data.config.scoring) || {}) };
    const docResult = scoreDocumentation(session, picked, bank, { wrongPenalty: sc.documentationWrongPenalty, skipped: rec.skipped, cap: sc.borzoiDocumentationCap });
    const methods = [...new Set((rec.choices || []).map((c) => c.method).filter(Boolean))];
    const sectionHtml = Object.entries(bank.sections || {}).map(([sectionId, section]) => {
      const blocks = (bank.categories || []).map((cat) => {
        const ids = picked[sectionId] && Array.isArray(picked[sectionId][cat.id]) ? picked[sectionId][cat.id] : [];
        if (!ids.length) return '';
        return `<div class="paper-cat"><span class="paper-cat-label">${esc(cat.label)}</span><div class="paper-chips">${ids.map((id) => `<span class="paper-chip">${esc(meta[id]?.label || id)}</span>`).join('')}</div></div>`;
      }).join('');
      return `<section class="paper-section"><h4>${esc(section.label)}</h4>${blocks || `<p class="paper-empty">${t('No entries recorded in this section.')}</p>`}</section>`;
    }).join('');
    container.innerHTML = `
      <div class="record-detail">
        <div class="record-detail-top">
          <button class="btn btn-ghost btn-small" id="record-back">← ${t('All records')}</button>
          <span class="notice-small">${t('Saved record · re-read before the next meeting')}</span>
        </div>
        <div class="paper-sheet record-paper">
          <header class="paper-head">
            <div><span class="paper-kicker">${t('Concord of Care · Interstellar Social Services')}</span><h2>${t('Biopsychosocial record')}</h2></div>
            <div class="paper-score-box"><span>${t('Conversation')}</span><strong>${rec.caseworkPct}%</strong><span>${t('Record')}</span><strong>${rec.documentationPct}%</strong></div>
          </header>
          <div class="paper-meta-grid">
            <div><span>${t('Client')}</span><strong>${esc(client.name)}</strong></div>
            <div><span>${t('Pronouns / stage')}</span><strong>${esc(client.pronouns)} · ${esc(client.ageStage)}</strong></div>
            <div><span>${t('Planet')}</span><strong>${esc(planet ? planet.name : client.planetId)}</strong></div>
            <div><span>${t('Role')}</span><strong>${esc(roleLabel(data, client.role))}</strong></div>
            <div><span>${t('Session')}</span><strong>${esc(session.title)} (${t('visit {n}', { n: session.visit })})</strong></div>
            <div><span>${t('Date & time')}</span><strong>${t('Day {day} · {hour}', { day: rec.day, hour: formatHour(rec.hour) })}</strong></div>
          </div>
          ${rec.skipped ? `<div class="paper-stamp">${t('Borzoi-assisted — scores capped at {casework}% conversation / {documentation}% record', { casework: sc.borzoiCaseworkCap, documentation: sc.borzoiDocumentationCap })}</div>` : ''}
          ${sectionHtml}
          <section class="paper-section paper-ideas"><h4>${t('Ideas')} <small>(${t('free text, not scored')})</small></h4><p class="paper-ideas-text">${esc(rec.ideas || '').replace(/\n/g, '<br>') || `<em>${t('No ideas written.')}</em>`}</p></section>
          ${rec.borzoiSummary && rec.borzoiSummary.quote ? `<section class="paper-section"><h4>${t('Client’s voice')} <small>(${t('borzoi handover')})</small></h4><p class="paper-ideas-text">${esc(rec.borzoiSummary.quote)}</p></section>` : ''}
          <div class="paper-debrief-grid">
            <div><h5>${t('Narrative outcome')}</h5><p>${esc(rec.outcomeText || '')}</p></div>
            <div><h5>${t('Record feedback')}</h5><p>${esc(docResult.feedback || rec.documentationFeedback || '')}</p><ul class="paper-feedback-list">${docFeedbackLines(docResult).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>
          </div>
          ${methods.length ? `<div class="paper-methods"><span>${t('Methods noticed in the conversation:')}</span>${methods.map((m) => `<span class="pill pill-soft">${esc(m)}</span>`).join('')}</div>` : ''}
          <div class="paper-foot"><span>${t('Observations and support needs only — no diagnoses.')}</span><span>${t('Recorded by {name}', { name: esc(state.player?.name || 'Spacellor') })}</span></div>
        </div>
      </div>`;
    container.querySelector('#record-back').addEventListener('click', () => {
      ui.recordDetail = null;
      sfx('back');
      ui.lastScroll = 0;
      renderTab();
    });
  }

  // -------------------------------------------------------------------------
  // ACADEMY
  // -------------------------------------------------------------------------

  function renderAcademyTab(container) {
    container.innerHTML = `
      <div class="academy-app">
        <div class="academy-subtabs">
          <button class="${ui.academyTab === 'quiz' ? 'active' : ''}" data-academy-tab="quiz">${svgIcon('quiz')} ${t('Theory quiz')}</button>
          <button class="${ui.academyTab === 'glossary' ? 'active' : ''}" data-academy-tab="glossary">${svgIcon('book')} ${t('Glossary')}</button>
        </div>
        <div id="academy-content"></div>
      </div>`;
    const content = container.querySelector('#academy-content');
    const paint = () => {
      container.querySelectorAll('[data-academy-tab]').forEach((b) => b.classList.toggle('active', b.dataset.academyTab === ui.academyTab));
      content.innerHTML = '';
      if (ui.academyTab === 'quiz') {
        renderQuizApp(content, ctx, { guest: false, onChange: () => { updateHeader(); } });
      } else {
        renderGlossaryApp(content, ctx);
      }
    };
    container.querySelectorAll('[data-academy-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (ui.academyTab === btn.dataset.academyTab) return;
        ui.academyTab = btn.dataset.academyTab;
        sfx('click');
        ui.lastScroll = 0;
        paint();
      });
    });
    paint();
  }

  // -------------------------------------------------------------------------
  // Tab routing
  // -------------------------------------------------------------------------

  function renderTab() {
    if (!current) return;
    layer.querySelectorAll('.device-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === ui.tab));
    updateHeader();
    body.scrollTop = ui.lastScroll || 0;
    switch (ui.tab) {
      case 'calendar':
        renderCalendarTab(body);
        break;
      case 'inbox':
        renderInboxTab(body);
        break;
      case 'records':
        renderRecordsTab(body);
        break;
      case 'shop':
        renderShopTab(body, ctx, () => {
          ctx.save();
          updateHeader();
        });
        break;
      case 'academy':
        renderAcademyTab(body);
        break;
      case 'home':
      default:
        renderHomeTab(body);
        break;
    }
    body.scrollTop = ui.lastScroll || 0;
  }

  layer.querySelector('#device-close').addEventListener('click', () => {
    sfx('deviceClose');
    closeDevice({ refresh: true });
  });
  layer.querySelector('[data-device-close]').addEventListener('click', () => {
    sfx('deviceClose');
    closeDevice({ refresh: true });
  });
  layer.querySelectorAll('.device-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      ui.lastScroll = 0;
      goTab(tab.dataset.tab);
    });
  });
  body.addEventListener('scroll', () => { ui.lastScroll = body.scrollTop; }, { passive: true });

  current = { layer, onKey, ctx, ui, options: { onClose: null }, refresh: () => { updateHeader(); renderTab(); } };
  renderTab();
  return current;
}

/** Re-render the open device in the active language (called by main after switching language). */
export function refreshDeviceLanguage() {
  if (!current) return;
  const { ctx, ui } = current;
  openDevice(ctx, (ui && ui.tab) || 'home');
}
