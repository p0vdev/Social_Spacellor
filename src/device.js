// The in-game smart device: Home (ziki, requests, summit), Calendar, Inbox, Records, Shop, Academy.

import {
  bookRequest,
  canStartSession,
  isSummitAvailable,
  formatHour,
  formatDay,
  formatSlot,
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
import { svgIcon, zikiIcon, toast, roleLabel, humanList, meterClass } from './ui.js';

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
    <div class="device-shell" role="dialog" aria-modal="true" aria-label="Spacellor smart device">
      <header class="device-head">
        <div class="device-brand"><span class="device-brand-icon">${svgIcon('device')}</span><div><span class="eyebrow">Spacellor Device</span><strong id="dev-location"></strong></div></div>
        <div class="device-status">
          <span id="dev-clock" class="dev-chip"></span>
          <span id="dev-ziki" class="dev-chip dev-ziki-chip"></span>
          <button class="icon-btn" id="device-close" aria-label="Put device away">${svgIcon('close')}</button>
        </div>
      </header>
      <nav class="device-tabs" aria-label="Device sections">
        ${TABS.map((t) => `<button class="device-tab" data-tab="${t.id}">${svgIcon(t.icon)}<span>${t.label}</span><i class="tab-badge" id="badge-${t.id}" hidden></i></button>`).join('')}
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
    lastScroll: 0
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
    if (clockEl) clockEl.textContent = `Day ${state.clock.day} · ${formatHour(state.clock.hour)}`;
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

  function bookedAt(day, hour) {
    return requestEntries().filter((e) => e.req.status === 'booked' && e.req.booked && e.req.booked.day === day && e.req.booked.hour === hour);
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
    toast(res.message || 'That did not work.', { type: 'warn' });
  }

  function tryBook(key, slot) {
    const res = bookRequest(state, key, slot);
    if (!res.ok) {
      reportError(res);
      if (res.reason === 'slot_in_past') {
        ctx.save();
        updateHeader();
        renderTab();
      }
      return;
    }
    const entry = requestEntries().find((e) => e.key === key);
    ctx.save();
    sfx('select');
    if (res.conflicts.length) {
      const names = res.conflicts.map((k) => data.clientById.get(state.requests[k]?.clientId)?.name || 'another client');
      toast(`Booked for ${formatSlot(slot)}. Heads up: this double-books you with ${esc(humanList(names))}. Starting one will mark the other as missed.`, { type: 'warn', duration: 5600 });
    } else {
      toast(`Booked with ${entry?.client?.name || 'client'} for ${formatSlot(slot)} on ${entry?.planet?.name || 'their planet'}.`, { type: 'success' });
    }
    ui.lastScroll = 0;
    updateHeader();
    renderTab();
  }

  function borzoiAutoBook() {
    const pending = pendingList();
    if (!pending.length) return;
    runBorzoi(() => {
      let booked = 0;
      let conflicts = 0;
      const taken = new Set(bookedList().map((e) => `${e.req.booked.day}:${e.req.booked.hour}`));
      for (const e of pending) {
        const slots = [...(e.req.offered || [])].sort((a, b) => a.day * 100 + a.hour - (b.day * 100 + b.hour));
        if (!slots.length) continue;
        const free = slots.find((s) => !taken.has(`${s.day}:${s.hour}`));
        const pick = free || slots[0];
        const res = bookRequest(state, e.key, pick);
        if (res.ok) {
          booked += 1;
          taken.add(`${pick.day}:${pick.hour}`);
          if (res.conflicts.length || !free) conflicts += 1;
        }
      }
      ctx.save();
      if (booked) {
        sfx(conflicts ? 'message' : 'success');
        toast(conflicts
          ? `The borzoi booked ${booked} appointment${booked === 1 ? '' : 's'}. ${conflicts} overlap${conflicts === 1 ? 's' : ''} with another booking — check the calendar and don't spread yourself too thin.`
          : `The borzoi booked ${booked} appointment${booked === 1 ? '' : 's'} at sensible times. Good boy.`, { type: conflicts ? 'warn' : 'success', duration: 5000 });
      } else {
        sfx('error');
        toast('The borzoi could not book anything right now.', { type: 'warn' });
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
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const ended = state.events && state.events.ended;
    const ending = ended ? (data.campaign.endings || []).find((e) => e.id === state.events.endingId) : null;

    container.innerHTML = `
      <div class="home-tab">
        <section class="home-hero">
          <div class="home-hello">
            <span class="eyebrow">${greeting}, ${esc(player.name)}</span>
            <h2>${war ? 'The galaxy is at war. The care continues.' : 'Who needs a spacellor today?'}</h2>
            <p>You are on <strong>${esc(planet.name)}</strong>. Day ${state.clock.day}, ${formatHour(state.clock.hour)}. Book a time you can keep, be on the client's planet at that hour, and remember to re-read their last record before you meet.</p>
          </div>
          <div class="home-stats">
            <div class="home-ziki"><span>Ziki</span><strong>${zikiIcon()} ${state.ziki}</strong></div>
            <div class="home-mini-meters">
              <div class="hud-meter ${meterClass(state.reputation)}"><span>Reputation</span><div class="meter"><span style="width:${state.reputation}%"></span></div><strong>${Math.round(state.reputation)}</strong></div>
              <div class="hud-meter ${state.tension >= 70 ? 'meter-danger' : meterClass(state.tension)}"><span>Tension</span><div class="meter"><span style="width:${state.tension}%"></span></div><strong>${Math.round(state.tension)}</strong></div>
            </div>
          </div>
        </section>

        ${summit ? `<section class="summit-banner">
          <div><span class="eyebrow">${war ? 'Ceasefire table · Final dispatch' : 'Prismara Summit · Final dispatch'}</span><h3>${esc(data.campaign.summit.title)}</h3><p>${war ? 'The fighting has not stopped the talking. The Concord has opened a ceasefire table — and your name is on the guest list.' : 'The closing session is waiting. One intervention from you could tip the room toward a care compact — or over the edge.'}</p></div>
          <button class="btn btn-summit btn-big" id="home-summit">${svgIcon('star')} Attend the ${war ? 'ceasefire table' : 'summit'} →</button>
        </section>` : ''}
        ${ended && ending ? `<section class="summit-banner ending-banner"><div><span class="eyebrow">Commission complete</span><h3>${esc(ending.title)}</h3><p>Your ending is recorded. You can keep flying, keep appointments and keep caring — the save is still yours.</p></div></section>` : ''}

        <section class="request-section">
          <div class="device-section-head">
            <div><h3>Appointment requests <span class="count-pill">${pending.length}</span></h3><small>Pick one of the times a client offered. Times are in Galactic Standard hours (09:00–16:00).</small></div>
            ${pending.length ? `<button class="btn btn-borzoi btn-small" id="home-borzoi-book"><span class="borzoi-mini">🐕</span> Let me do this for you</button>` : ''}
          </div>
          <div class="request-list">
            ${pending.length ? pending.map((e) => requestCard(e, { pending: true })).join('') : `<div class="empty-state"><strong>No new requests waiting.</strong><span>Finish a meeting, enable more roles in Options, or open the inbox — clients will reach out as your caseload grows.</span></div>`}
          </div>
        </section>

        <section class="request-section">
          <div class="device-section-head">
            <div><h3>Booked appointments <span class="count-pill">${booked.length}</span></h3><small>Start a meeting at the exact booked hour, on the client's planet.</small></div>
          </div>
          <div class="request-list">
            ${booked.length ? booked.map((e) => requestCard(e, { pending: false })).join('') : `<div class="empty-state"><strong>Nothing booked yet.</strong><span>Choose a time from the requests above and it will appear on your calendar.</span></div>`}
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
        if (slot) tryBook(key, slot);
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
    container.querySelectorAll('[data-travel-hint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.tab = 'home';
        closeDevice({ refresh: true });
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
    let actionHtml = '';
    if (pending) {
      actionHtml = `
        <div class="slot-buttons">
          ${(req.offered || []).map((s, idx) => `<button class="slot-btn" data-book-key="${esc(key)}" data-slot-idx="${idx}"><span class="slot-day">${formatDay(s.day)}</span><strong>${formatHour(s.hour)}</strong><small>Book</small></button>`).join('')}
        </div>
        <small class="slot-hint">Offered by ${esc(client.name)} · booked appointments can be missed if you are late, elsewhere, or double-booked.</small>`;
    } else {
      let hint = '';
      let btn = '';
      if (ready.ok) {
        btn = `<button class="btn btn-primary btn-big" data-start-meeting="${esc(key)}">${svgIcon('arrow')} Start session now</button>`;
      } else if (ready.reason === 'wrong_planet') {
        hint = `<span class="hint-warn">${svgIcon('planet')} You are on ${esc(data.planetById.get(state.currentPlanetId)?.name || 'another planet')} — travel to ${esc(sessionPlanet.name)} before ${formatHour(req.booked.hour)}.</span>`;
      } else if (ready.reason === 'wrong_time') {
        const future = req.booked.day > state.clock.day || (req.booked.day === state.clock.day && req.booked.hour > state.clock.hour);
        hint = `<span class="hint-info">${svgIcon('clock')} Booked for ${formatSlot(req.booked)}. Now it is Day ${state.clock.day} · ${formatHour(state.clock.hour)}. ${future ? 'You can wait hour by hour on the planet view or map.' : 'This time has passed.'}</span>`;
      } else {
        hint = `<span class="hint-warn">${esc(ready.message || 'Not ready yet.')}</span>`;
      }
      actionHtml = `
        ${conflicts.length ? `<div class="conflict-note">${svgIcon('warn')} Double-booked! ${esc(humanList(conflicts.map((c) => c.client.name)))} ${conflicts.length === 1 ? 'is' : 'are'} also booked for this exact hour. Starting one marks the other as missed.</div>` : ''}
        <div class="booked-action">${btn}${hint}</div>`;
    }
    const missedBadge = req.missedCount ? `<span class="pill pill-danger">Missed ${req.missedCount}× — trust is fragile</span>` : '';
    return `<article class="request-card ${pending ? 'pending' : 'booked'} ${!pending && ready.ok ? 'ready' : ''}">
      <div class="request-portrait">${renderCreature(client.portrait, { size: 96 })}</div>
      <div class="request-main">
        <div class="request-top">
          <div class="request-title"><span class="pill pill-soft">${esc(roleLabel(data, client.role))}</span><span class="pill" style="border-color:${sessionPlanet.palette?.accent || '#ffd166'}">${esc(sessionPlanet.name)}</span>${missedBadge}</div>
          <h4>${esc(client.name)}</h4>
          <div class="request-session">${esc(session.title)} <span class="kind-chip">${esc(session.kind || 'meeting')} · ${session.durationMin || 60} min</span></div>
          <p class="request-summary">${esc(session.summary || '')}</p>
        </div>
        ${!pending ? `<div class="booked-slot"><span class="booked-chip">${svgIcon('calendar')} ${formatSlot(req.booked)}</span>${conflicts.length ? '<span class="pill pill-danger">Overlap</span>' : ''}</div>` : ''}
        ${actionHtml}
        ${lastRec ? `<button class="link-btn" data-record-jump="${esc(lastRec)}">${svgIcon('records')} Re-read the last record before you meet</button>` : ''}
      </div>
    </article>`;
  }

  // -------------------------------------------------------------------------
  // CALENDAR
  // -------------------------------------------------------------------------

  function renderCalendarTab(container) {
    const hours = (data.config.clock && data.config.clock.meetingHours) || [9, 10, 11, 12, 13, 14, 15, 16];
    const today = state.clock.day;
    const days = Array.from({ length: 7 }, (_, i) => today + i);
    let hasConflict = false;
    const cells = {};
    for (const d of days) {
      for (const h of hours) {
        const entries = bookedAt(d, h);
        if (entries.length > 1) hasConflict = true;
        cells[`${d}:${h}`] = entries;
      }
    }
    container.innerHTML = `
      <div class="calendar-tab">
        <div class="device-section-head">
          <div><h3>Calendar · next 7 days</h3><small>Today is Day ${today}, ${formatHour(state.clock.hour)}. Shaded hours are in the past. Pending requests appear only after you book them.</small></div>
          <div class="calendar-legend"><span><i class="legend-dot booked"></i>Booked</span><span><i class="legend-dot conflict"></i>Double-booked</span><span><i class="legend-dot now"></i>Now</span></div>
        </div>
        ${hasConflict ? `<div class="conflict-banner">${svgIcon('warn')} You have overlapping bookings. Keep both and one client will be left waiting — double-booking is marked as missed.</div>` : ''}
        <div class="calendar-scroll">
          <div class="calendar-grid" style="grid-template-columns: 72px repeat(${days.length}, minmax(138px, 1fr));">
            <div class="cal-corner">Time</div>
            ${days.map((d) => `<div class="cal-day ${d === today ? 'today' : ''}"><strong>${formatDay(d)}</strong><small>${d === today ? 'Today' : d === today + 1 ? 'Tomorrow' : 'Upcoming'}</small></div>`).join('')}
            ${hours.map((h) => `
              <div class="cal-hour">${formatHour(h)}</div>
              ${days.map((d) => {
                const entries = cells[`${d}:${h}`];
                const isPast = d === today && h < state.clock.hour;
                const isNow = d === today && h === state.clock.hour;
                return `<div class="cal-cell ${isPast ? 'past' : ''} ${isNow ? 'now' : ''} ${entries.length > 1 ? 'has-conflict' : ''}">
                  ${entries.map((e) => {
                    const pc = e.planet?.palette?.accent || '#ffd166';
                    return `<div class="calendar-chip ${entries.length > 1 ? 'conflict' : ''}" style="--chip-accent:${pc}" title="${esc(e.client.name)} · ${esc(e.session.title)} · ${esc(e.planet?.name || '')}">
                      <span class="chip-dot"></span>
                      <div><strong>${esc(e.client.name)}</strong><small>${esc(e.planet?.name || '')} · ${esc(e.session.title)}</small></div>
                    </div>`;
                  }).join('')}
                  ${isNow && !entries.length ? '<span class="now-empty">now</span>' : ''}
                </div>`;
              }).join('')}
            `).join('')}
          </div>
        </div>
        <p class="calendar-note">A meeting takes the booked hour, plus one hour of documentation time (the clock advances when you submit the record). To start a session, you must be on the client's planet at the exact booked hour.</p>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // INBOX
  // -------------------------------------------------------------------------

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
          <div><h3>Inbox ${unread ? `<span class="count-pill">${unread} unread</span>` : ''}</h3><small>Messages from clients, leaders and the Concord of Care.</small></div>
          <div class="inbox-actions">
            <div class="segmented">
              <button class="${filter === 'all' ? 'active' : ''}" data-inbox-filter="all">All (${all.length})</button>
              <button class="${filter === 'unread' ? 'active' : ''}" data-inbox-filter="unread">Unread (${unread})</button>
            </div>
            ${unread ? '<button class="btn btn-ghost btn-small" id="inbox-read-all">Mark all read</button>' : ''}
          </div>
        </div>
        <div class="inbox-list">
          ${shown.length ? shown.map((m) => {
            const open = ui.expandedMsgs.has(m.id);
            return `<article class="message-card ${m.read ? '' : 'unread'} ${KIND_CLASS[m.kind] || ''}" data-msg="${esc(m.id)}">
              <div class="message-head">
                <div class="message-from"><span class="unread-dot"></span><strong>${esc(m.from)}</strong><span class="pill pill-soft">${esc(KIND_LABEL[m.kind] || 'Message')}</span></div>
                <span class="message-time">Day ${m.day} · ${formatHour(m.hour)}</span>
              </div>
              <h4>${esc(m.subject)}</h4>
              ${open ? `<p class="message-body">${esc(m.body).replace(/\n/g, '<br>')}</p>${m.requestKey && state.requests[m.requestKey]?.status === 'pending' ? `<button class="btn btn-primary btn-small" data-goto-home="1">Book a time on Home →</button>` : ''}` : `<p class="message-preview">${esc((m.body || '').slice(0, 120))}${(m.body || '').length > 120 ? '…' : ''} <span class="read-more">Read message</span></p>`}
            </article>`;
          }).join('') : `<div class="empty-state"><strong>No messages here.</strong><span>${filter === 'unread' ? 'You are all caught up.' : 'New appointment requests and dispatches will arrive as your commission unfolds.'}</span></div>`}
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
          <div><h3>Case records <span class="count-pill">${records.length}</span></h3><small>Your biopsychosocial paper records. Re-read them before the next meeting — continuity is part of care.</small></div>
        </div>
        <div class="records-list">
          ${records.length ? records.map((r) => `
            <article class="record-card">
              <div class="record-portrait">${renderCreature(r.client.portrait, { size: 72 })}</div>
              <div class="record-main">
                <div class="record-head"><span class="pill pill-soft">${esc(roleLabel(data, r.client.role))}</span><span class="notice-small">Day ${r.rec.day} · ${formatHour(r.rec.hour)}</span>${r.rec.skipped ? '<span class="pill pill-warn">Borzoi-assisted</span>' : ''}</div>
                <h4>${esc(r.client.name)} <span>— ${esc(r.session.title)}</span></h4>
                <div class="record-scores">
                  <span class="score-pill">Conversation <strong>${r.rec.caseworkPct}%</strong></span>
                  <span class="score-pill">Record <strong>${r.rec.documentationPct}%</strong></span>
                  <span class="ziki-pill">+${r.rec.zikiEarned} ziki</span>
                </div>
              </div>
              <button class="btn btn-primary btn-small record-open" data-open-record="${esc(r.key)}">Read record ${svgIcon('arrow')}</button>
            </article>`).join('') : `<div class="empty-state"><strong>No records yet.</strong><span>After each meeting, you will write a Biological / Psychological / Social record with free-text Ideas. It is saved here for the next visit.</span></div>`}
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
      return `<section class="paper-section"><h4>${esc(section.label)}</h4>${blocks || '<p class="paper-empty">No entries recorded in this section.</p>'}</section>`;
    }).join('');
    container.innerHTML = `
      <div class="record-detail">
        <div class="record-detail-top">
          <button class="btn btn-ghost btn-small" id="record-back">← All records</button>
          <span class="notice-small">Saved record · re-read before the next meeting</span>
        </div>
        <div class="paper-sheet record-paper">
          <header class="paper-head">
            <div><span class="paper-kicker">Concord of Care · Interstellar Social Services</span><h2>Biopsychosocial record</h2></div>
            <div class="paper-score-box"><span>Conversation</span><strong>${rec.caseworkPct}%</strong><span>Record</span><strong>${rec.documentationPct}%</strong></div>
          </header>
          <div class="paper-meta-grid">
            <div><span>Client</span><strong>${esc(client.name)}</strong></div>
            <div><span>Pronouns / stage</span><strong>${esc(client.pronouns)} · ${esc(client.ageStage)}</strong></div>
            <div><span>Planet</span><strong>${esc(planet ? planet.name : client.planetId)}</strong></div>
            <div><span>Role</span><strong>${esc(roleLabel(data, client.role))}</strong></div>
            <div><span>Session</span><strong>${esc(session.title)} (visit ${session.visit})</strong></div>
            <div><span>Date &amp; time</span><strong>Day ${rec.day} · ${formatHour(rec.hour)}</strong></div>
          </div>
          ${rec.skipped ? `<div class="paper-stamp">Borzoi-assisted — scores capped at ${sc.borzoiCaseworkCap}% conversation / ${sc.borzoiDocumentationCap}% record</div>` : ''}
          ${sectionHtml}
          <section class="paper-section paper-ideas"><h4>Ideas <small>(free text, not scored)</small></h4><p class="paper-ideas-text">${esc(rec.ideas || '').replace(/\n/g, '<br>') || '<em>No ideas written.</em>'}</p></section>
          <div class="paper-debrief-grid">
            <div><h5>Narrative outcome</h5><p>${esc(rec.outcomeText || '')}</p></div>
            <div><h5>Record feedback</h5><p>${esc(docResult.feedback || rec.documentationFeedback || '')}</p><ul class="paper-feedback-list">${docResult.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>
          </div>
          ${methods.length ? `<div class="paper-methods"><span>Methods noticed in the conversation:</span>${methods.map((m) => `<span class="pill pill-soft">${esc(m)}</span>`).join('')}</div>` : ''}
          <div class="paper-foot"><span>Observations and support needs only — no diagnoses.</span><span>Recorded by ${esc(state.player?.name || 'Spacellor')}</span></div>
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
          <button class="${ui.academyTab === 'quiz' ? 'active' : ''}" data-academy-tab="quiz">${svgIcon('quiz')} Theory quiz</button>
          <button class="${ui.academyTab === 'glossary' ? 'active' : ''}" data-academy-tab="glossary">${svgIcon('book')} Glossary</button>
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

  current = { layer, onKey, ctx, ui, options: { onClose: null } };
  renderTab();
  return current;
}
