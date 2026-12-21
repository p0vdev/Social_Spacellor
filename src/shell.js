// In-game shell: HUD, 2.5D galaxy map, planet surfaces, travel and time controls.

import {
  advanceTime,
  endDay as coreEndDay,
  travelTo,
  getTravelHours,
  canStartSession,
  isSummitAvailable,
  requestKey,
  formatSlot,
  formatHour,
  formatDay,
  formatTravelHours,
  hashString
} from './core.js';
import {
  createStarfield,
  renderPlanet,
  renderShip,
  renderCreature,
  mixHex,
  withAlpha,
  esc
} from './art.js';
import { sfx } from './audio.js';
import { svgIcon, zikiIcon, toast, openModal, roleLabel, humanList, meterClass } from './ui.js';
import { t } from './i18n.js';

let shellStarfield = null;

export function cleanupShell() {
  if (shellStarfield) {
    shellStarfield.destroy();
    shellStarfield = null;
  }
}

function pendingRequests(state) {
  return Object.entries(state.requests || {}).filter(([, r]) => r.status === 'pending');
}

function bookedRequests(state) {
  return Object.entries(state.requests || {}).filter(([, r]) => r.status === 'booked' || r.status === 'in_session');
}

function statusForClient(state, client) {
  let pendingReq = null;
  let bookedReq = null;
  let activeCount = 0;
  for (const [key, req] of Object.entries(state.requests || {})) {
    if (req.clientId !== client.id) continue;
    if (req.status === 'pending') pendingReq = { key, req };
    if (req.status === 'booked' || req.status === 'in_session') bookedReq = { key, req };
  }
  const done = client.sessions.filter((s) => state.sessions?.[client.id]?.[s.id]?.completed).length;
  if (bookedReq) {
    const session = client.sessions.find((s) => s.id === bookedReq.req.sessionId);
    return { type: 'booked', key: bookedReq.key, request: bookedReq.req, session, text: t('Booked: {slot} — {title}', { slot: formatSlot(bookedReq.req.booked), title: session ? session.title : t('meeting') }), done };
  }
  if (pendingReq) {
    const session = client.sessions.find((s) => s.id === pendingReq.req.sessionId);
    return { type: 'pending', key: pendingReq.key, request: pendingReq.req, session, text: t('Awaiting a time you can keep — {title}', { title: session ? session.title : t('meeting') }), done };
  }
  return { type: 'none', text: done > 0 ? t('No open request right now. Check messages.') : t('No open request yet.'), done };
}

function ridgeSvg(seedStr, width, height, baseY, rough, fill, opacity = 1) {
  const rng = (() => {
    let a = hashString(seedStr) >>> 0;
    return () => {
      a = (a * 1664525 + 1013904223) >>> 0;
      return a / 4294967296;
    };
  })();
  const points = 26;
  const pts = [];
  for (let i = 0; i <= points; i++) {
    const x = (i / points) * width;
    const n = Math.sin(i * 1.7 + rng() * 1.2) * 0.35 + (rng() - 0.5) * 0.7;
    let y = baseY - n * rough;
    // occasional spire
    if (i > 0 && i < points && rng() < 0.18) y -= rough * (0.7 + rng() * 0.9);
    pts.push([Math.round(x), Math.round(Math.max(10, Math.min(height - 4, y)))]);
  }
  let d = `M 0 ${height} L 0 ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    const cx = (px + x) / 2;
    d += ` Q ${px} ${py} ${cx} ${Math.round((py + y) / 2)} T ${x} ${y}`;
  }
  d += ` L ${width} ${height} Z`;
  return `<svg class="ridge-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${fill}" opacity="${opacity}"/></svg>`;
}

function missedMessage(ctx, missed) {
  if (!missed || !missed.length) return '';
  const names = missed.map((m) => ctx.data.clientById.get(m.clientId)?.name || t('a client'));
  return t('You missed {count} {appointments} ({names}). Each client has sent new times — check your smart device.', {
    count: missed.length,
    appointments: missed.length === 1 ? t('appointment') : t('appointments'),
    names: esc(humanList(names))
  });
}

function doWait(ctx, hours = 1) {
  if (ctx.state.activeSession) return;
  const { state, data } = ctx;
  const res = advanceTime(state, hours, { clients: data.clients, config: data.config });
  ctx.save();
  if (res.missed.length) {
    sfx('missed');
    toast(missedMessage(ctx, res.missed), { type: 'warn', duration: 5200 });
  } else {
    sfx('click');
  }
  ctx.refresh();
}

function confirmEndDay(ctx) {
  const { state } = ctx;
  const todayBooked = bookedRequests(state).filter(([, r]) => r.status === 'booked' && r.booked.day === state.clock.day && r.booked.hour >= state.clock.hour);
  const proceed = () => {
    const { data } = ctx;
    const res = coreEndDay(state, { clients: data.clients, config: data.config });
    ctx.save();
    if (res.missed.length) {
      sfx('missed');
      toast(missedMessage(ctx, res.missed), { type: 'warn', duration: 5600 });
    } else {
      sfx('select');
      toast(t('A new day begins: Day {day}, {hour}.', { day: state.clock.day, hour: formatHour(state.clock.hour) }), { type: 'info' });
    }
    ctx.refresh();
  };
  if (todayBooked.length) {
    const names = todayBooked.map(([, r]) => ctx.data.clientById.get(r.clientId)?.name || t('a client'));
    const bookings = todayBooked.length === 1 ? t('1 booked appointment') : t('{count} booked appointments', { count: todayBooked.length });
    openModal({
      title: t('End the day?'),
      icon: 'clock',
      html: `<p>${t('You still have <strong>{bookings}</strong> today with {names}. Ending the day now means missing {them} — trust will drop and the clients will need to reschedule.', {
        bookings,
        names: esc(humanList(names)),
        them: todayBooked.length === 1 ? t('the appointment') : t('the appointments')
      })}</p><p class="muted">${t('You can instead wait hour by hour, or travel to the right planet before the appointment time.')}</p>`,
      buttons: [
        { text: t('Keep working'), kind: 'btn-ghost' },
        { text: t('End day anyway'), kind: 'btn-danger', onClick: proceed }
      ]
    });
  } else {
    proceed();
  }
}

function hudMarkup(ctx) {
  const { state, data } = ctx;
  const planet = data.planetById.get(state.currentPlanetId) || data.planets[0];
  const pending = pendingRequests(state).length;
  const summit = isSummitAvailable(state, data.campaign);
  const rep = Math.round(state.reputation || 0);
  const tension = Math.round(state.tension || 0);
  const war = Boolean(state.war && state.war.active);
  return `
    <header class="hud ${war ? 'hud-war' : ''}">
      <div class="hud-brand" title="Social Spacellor">
        <span class="hud-logo">✶</span><div><strong>Social Spacellor</strong><small>${esc((state.player && state.player.name) || 'Nova')} · ${esc((state.player && state.player.speciesName) || 'Starling')}</small></div>
      </div>
      <div class="hud-chips">
        <span class="hud-chip hud-time">${svgIcon('clock')}<span>${t('Day {day} · {hour}', { day: state.clock.day, hour: formatHour(state.clock.hour) })}</span></span>
        <span class="hud-chip hud-place">${svgIcon('planet')}<span>${esc(planet.name)}</span></span>
        <span class="hud-chip hud-ziki">${zikiIcon()}<strong>${state.ziki}</strong><span>ziki</span></span>
      </div>
      <div class="hud-meters">
        <div class="hud-meter ${meterClass(rep)}" title="${t('Reputation: how much the galaxy trusts your practice')}">
          <span class="hud-meter-label">${t('Reputation')}</span>
          <div class="meter"><span style="width:${rep}%"></span></div>
          <strong>${rep}</strong>
        </div>
        <div class="hud-meter tension-meter ${tension >= 70 ? 'meter-danger' : tension >= 45 ? 'meter-mid' : 'meter-low'}" title="${t('Interplanetary tension: high tension can lead to war')}">
          <span class="hud-meter-label">${t('Tension')}</span>
          <div class="meter"><span style="width:${tension}%"></span></div>
          <strong>${tension}</strong>
        </div>
      </div>
      <div class="hud-actions">
        ${war ? `<span class="war-pill">${svgIcon('warn')} ${t('At war')}</span>` : ''}
        ${summit ? `<button class="btn btn-summit btn-small" id="hud-summit">${svgIcon('star')} ${war ? t('Ceasefire table') : t('Prismara Summit')}</button>` : ''}
        <button class="btn btn-device btn-small" id="hud-device">${svgIcon('device')} ${t('Smart device')}${pending ? `<span class="hud-badge">${pending}</span>` : ''}</button>
        <button class="icon-btn hud-settings" id="hud-settings" aria-label="${t('Options')}">${svgIcon('settings')}</button>
      </div>
    </header>`;
}

function bindHud(ctx, root) {
  const deviceBtn = root.querySelector('#hud-device');
  if (deviceBtn) deviceBtn.addEventListener('click', () => { sfx('device'); ctx.openDevice('home'); });
  const settingsBtn = root.querySelector('#hud-settings');
  if (settingsBtn) settingsBtn.addEventListener('click', () => { sfx('click'); ctx.openSettings(true); });
  const summitBtn = root.querySelector('#hud-summit');
  if (summitBtn) summitBtn.addEventListener('click', () => { sfx('select'); ctx.openSummit(); });
}

function timeControlsMarkup() {
  return `
    <div class="time-controls">
      <button class="btn btn-ghost btn-small" data-time="wait30">${t('Wait 30 min')}</button>
      <button class="btn btn-ghost btn-small" data-time="wait">${t('Wait 1 hour')}</button>
      <button class="btn btn-ghost btn-small" data-time="endday">${t('End day →')}</button>
    </div>`;
}

function bindTimeControls(scope, ctx) {
  scope.querySelectorAll('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.time === 'wait') doWait(ctx, 1);
      else if (btn.dataset.time === 'wait30') doWait(ctx, 0.5);
      else confirmEndDay(ctx);
    });
  });
}

// ---------------------------------------------------------------------------
// Galaxy map view
// ---------------------------------------------------------------------------

function renderMapPanel(ctx, viewEl) {
  const { state, data } = ctx;
  if (!ctx.selectedPlanetId || !data.planetById.has(ctx.selectedPlanetId)) ctx.selectedPlanetId = state.currentPlanetId;
  const planet = data.planetById.get(ctx.selectedPlanetId) || data.planets[0];
  const panel = viewEl.querySelector('#planet-panel');
  if (!panel) return;
  const isHere = planet.id === state.currentPlanetId;
  const travelHours = isHere ? 0 : getTravelHours(state.currentPlanetId, planet.id, data.routes, data.config);
  const activeHere = (state.activeClients || []).map((id) => data.clientById.get(id)).filter((c) => c && c.planetId === planet.id);
  const pc = planet.palette || {};
  const leaderPortrait = renderCreature(planet.leader.portrait, { size: 54, decorative: true });
  panel.innerHTML = `
    <div class="panel-top">
      <div class="panel-planet-head">
        <div class="panel-planet-mini">${renderPlanet(planet, { size: 74, decorative: true })}</div>
        <div>
          <span class="eyebrow">${isHere ? t('You are here') : t('Destination')}</span>
          <h2>${esc(planet.name)}</h2>
          <p class="panel-tagline">${esc(planet.tagline)}</p>
        </div>
      </div>
      <p class="panel-desc">${esc(planet.description)}</p>
      <div class="pill-row"><span class="pill" style="border-color:${pc.accent || '#ffd166'}">${esc(planet.species.name)}</span><span class="pill pill-soft">${t('{count} {clients}', { count: activeHere.length, clients: activeHere.length === 1 ? t('active client') : t('active clients') })}</span>${state.war && state.war.active ? `<span class="pill pill-danger">${t('War zone')}</span>` : ''}</div>
    </div>
    <div class="panel-scroll">
      <div class="info-block"><h3>${svgIcon('heart')} ${t('Culture')}</h3><p>${esc(planet.culture)}</p></div>
      <div class="info-block"><h3>${svgIcon('star')} ${t('Politics & dispute')}</h3><strong>${esc(planet.dispute.title)}</strong><p>${esc(planet.dispute.summary)}</p><p class="muted">${esc(planet.politics)}</p></div>
      <div class="info-block"><h3>${svgIcon('planet')} ${t('A little strange')}</h3><p>${esc(planet.supernatural)}</p></div>
      <div class="info-block leader-block"><h3>${svgIcon('star')} ${t('Leader')}</h3><div class="leader-row"><div class="leader-mini">${leaderPortrait}</div><div><span>${esc(planet.leader.title)}</span><strong>${esc(planet.leader.name)}</strong></div></div></div>
    </div>
    <div class="panel-foot">
      ${isHere
        ? `<button class="btn btn-primary btn-big" id="panel-visit">${t('Step onto {planet} →', { planet: esc(planet.name) })}</button>`
        : `<button class="btn btn-primary btn-big" id="panel-travel">${svgIcon('rocket')} ${t('Travel here')} <small>(${esc(formatTravelHours(travelHours))})</small></button>`}
      <small class="panel-hint">${isHere ? t('Your client meetings happen on the planet surface and on your smart device.') : t('Travelling takes {time}. Every missed half-hour on the way can cost you an appointment — plan around booked meetings.', { time: esc(formatTravelHours(travelHours)) })}</small>
    </div>`;

  const visitBtn = panel.querySelector('#panel-visit');
  if (visitBtn) {
    visitBtn.addEventListener('click', () => {
      sfx('select');
      ctx.view = 'planet';
      ctx.refresh();
    });
  }
  const travelBtn = panel.querySelector('#panel-travel');
  if (travelBtn) {
    travelBtn.addEventListener('click', () => {
      if (viewEl._traveling) return;
      viewEl._traveling = true;
      const dest = planet;
      const { data: d, state: s } = ctx;
      const res = travelTo(s, dest.id, { clients: d.clients, config: d.config, routes: d.routes });
      const routeHours = res.hours || 1;
      ctx.selectedPlanetId = dest.id;
      ctx.save();
      sfx('warp');
      const marker = viewEl.querySelector('#map-ship');
      if (marker) {
        marker.classList.add('travelling');
        marker.style.left = `${dest.map.x}%`;
        marker.style.top = `${dest.map.y}%`;
      }
      viewEl.querySelectorAll('.planet-node').forEach((n) => n.classList.toggle('selected', n.dataset.planet === dest.id));
      travelBtn.disabled = true;
      travelBtn.innerHTML = t('Travelling…');
      const missed = res.missed || [];
      setTimeout(() => {
        if (ctx.screen !== 'game' || ctx.state.currentPlanetId !== dest.id) return;
        ctx.view = 'planet';
        ctx.refresh();
        if (missed.length) {
          sfx('missed');
          toast(missedMessage(ctx, missed), { type: 'warn', duration: 5600 });
        }
      }, Math.min(2300, 700 + 340 * routeHours));
    });
  }
}

function renderMapView(viewEl, ctx) {
  const { state, data } = ctx;
  const current = data.planetById.get(state.currentPlanetId) || data.planets[0];
  const selectedId = data.planetById.has(ctx.selectedPlanetId) ? ctx.selectedPlanetId : current.id;
  ctx.selectedPlanetId = selectedId;
  const pc = current.palette || {};
  viewEl.innerHTML = `
    <div class="map-view" style="--sky-top:${pc.skyTop || '#0d1238'};--sky-bottom:${pc.skyBottom || '#2c2f6e'};--accent:${pc.accent || '#ffd166'};--accent2:${pc.accent2 || '#6ff2e0'};--ground:${pc.ground || '#141433'};--glow:${pc.glow || '#ffd27a'}">
      <canvas id="map-stars" class="starfield-canvas" aria-hidden="true"></canvas>
      <div class="map-nebula nebula-one"></div>
      <div class="map-nebula nebula-two"></div>
      <div class="map-stage" id="map-stage">
        <div class="map-heading"><span class="eyebrow">${t('Concord of Care · Galaxy map')}</span><h2>${t('Six worlds, one caseload')}</h2><p>${t('Pick a planet to read its brief and travel. Your ship, the <em>Good Listener</em>, is parked beside {planet}.', { planet: esc(current.name) })}</p></div>
        <div class="map-routes" aria-hidden="true"></div>
        ${data.planets.map((p) => {
          const activeCount = (state.activeClients || []).map((id) => data.clientById.get(id)).filter((c) => c && c.planetId === p.id).length;
          const pendingCount = pendingRequests(state).filter(([, r]) => data.clientById.get(r.clientId)?.planetId === p.id).length;
          return `<button class="planet-node ${p.id === current.id ? 'current' : ''} ${p.id === selectedId ? 'selected' : ''}" data-planet="${p.id}" style="left:${p.map.x}%;top:${p.map.y}%;--float-delay:${(hashString(p.id) % 40) / 10}s;--glow:${p.palette.glow}" aria-label="${esc(p.name)} — ${esc(p.tagline)}">
            <span class="planet-glow"></span>
            <span class="planet-sprite">${renderPlanet(p, { size: 132, decorative: true })}</span>
            <span class="planet-label"><strong>${esc(p.name)}</strong><small>${esc(p.species.name)}</small></span>
            ${activeCount || pendingCount ? `<span class="planet-badge" title="${t('Active clients / pending requests')}">${activeCount}${pendingCount ? `<i>${pendingCount}</i>` : ''}</span>` : ''}
            ${p.id === current.id ? `<span class="here-pin">${t('You')}</span>` : ''}
          </button>`;
        }).join('')}
        <div class="map-ship" id="map-ship" style="left:${current.map.x}%;top:${current.map.y}%" aria-hidden="true">
          <div class="map-ship-bob">${renderShip(state.player.ship, { size: 118, decorative: true })}</div>
        </div>
        <div class="map-controls glass-panel dark">${timeControlsMarkup()}</div>
      </div>
      <aside class="planet-panel glass-panel" id="planet-panel"></aside>
    </div>`;

  const canvas = viewEl.querySelector('#map-stars');
  shellStarfield = createStarfield(canvas, {
    reducedMotion: Boolean(state.settings.reducedMotion),
    palette: null,
    density: 1.25
  });
  shellStarfield.start();

  const nodes = viewEl.querySelectorAll('.planet-node');
  nodes.forEach((node) => {
    node.addEventListener('click', () => {
      ctx.selectedPlanetId = node.dataset.planet;
      sfx('click');
      nodes.forEach((n) => n.classList.toggle('selected', n === node));
      renderMapPanel(ctx, viewEl);
    });
  });
  bindTimeControls(viewEl, ctx);
  renderMapPanel(ctx, viewEl);
}

// ---------------------------------------------------------------------------
// Planet surface view
// ---------------------------------------------------------------------------

function renderPlanetView(viewEl, ctx) {
  const { state, data } = ctx;
  const planet = data.planetById.get(state.currentPlanetId) || data.planets[0];
  const pal = planet.palette || {};
  const activeHere = (state.activeClients || []).map((id) => data.clientById.get(id)).filter((c) => c && c.planetId === planet.id);
  const leaderPortrait = renderCreature(planet.leader.portrait, { size: 64, decorative: true });
  const layered = [
    { cls: 'ridge-far', fill: mixHex(pal.ground || '#141433', pal.skyBottom || '#2c2f6e', 0.55), bottom: '18%', height: '46%', opacity: 0.72, seed: `${planet.id}-far`, base: 210, rough: 62 },
    { cls: 'ridge-mid', fill: mixHex(pal.ground || '#141433', pal.skyTop || '#090920', 0.35), bottom: '8%', height: '38%', opacity: 0.9, seed: `${planet.id}-mid`, base: 195, rough: 82 },
    { cls: 'ridge-near', fill: mixHex(pal.ground || '#141433', '#05050f', 0.45), bottom: '-2%', height: '28%', opacity: 1, seed: `${planet.id}-near`, base: 185, rough: 58 }
  ];

  viewEl.innerHTML = `
    <div class="planet-view" style="--sky-top:${pal.skyTop || '#101030'};--sky-bottom:${pal.skyBottom || '#39327a'};--accent:${pal.accent || '#ffd166'};--accent2:${pal.accent2 || '#6ff2e0'};--ground:${pal.ground || '#141433'};--glow:${pal.glow || '#ffd27a'}">
      <canvas id="planet-stars" class="starfield-canvas" aria-hidden="true"></canvas>
      <div class="planet-aurora"></div>
      <div class="planet-moon" style="background:radial-gradient(circle at 35% 30%, ${pal.glow || '#ffd27a'}, ${pal.accent || '#ffd166'} 55%, ${withAlpha(pal.skyTop || '#000', 0.75)})"></div>
      ${layered.map((l) => `<div class="planet-ridge ${l.cls}" style="bottom:${l.bottom};height:${l.height};opacity:${l.opacity}">${ridgeSvg(l.seed, 1600, 260, l.base, l.rough, l.fill, 1)}</div>`).join('')}
      <div class="planet-particles" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<span style="left:${(i * 137) % 100}%;animation-delay:${(i * 0.7) % 6}s;animation-duration:${7 + (i % 5)}s;background:${i % 2 ? pal.accent : (pal.glow || '#fff')}"></span>`).join('')}</div>
      <div class="planet-surface-inner">
        <div class="planet-hero">
          <button class="btn btn-ghost btn-small" id="planet-back-map">← ${t('Galaxy map')}</button>
          <div class="planet-heading">
            <span class="eyebrow">${t('Now visiting · {species} homeworld', { species: esc(planet.species.name) })}</span>
            <h1>${esc(planet.name)}</h1>
            <p>${esc(planet.tagline)}</p>
          </div>
          <div class="planet-leader-chip glass-panel dark">
            <div class="leader-mini">${leaderPortrait}</div>
            <div><span>${esc(planet.leader.title)}</span><strong>${esc(planet.leader.name)}</strong></div>
          </div>
        </div>
        <div class="planet-columns">
          <section class="planet-brief surface-card">
            <h2>${t('Planet brief')}</h2>
            <p class="lead">${esc(planet.description)}</p>
            <div class="brief-grid">
              <div class="info-block"><h3>${svgIcon('heart')} ${t('Culture')}</h3><p>${esc(planet.culture)}</p></div>
              <div class="info-block"><h3>${svgIcon('star')} ${t('Politics & dispute')}</h3><strong>${esc(planet.dispute.title)}</strong><p>${esc(planet.dispute.summary)}</p></div>
              <div class="info-block"><h3>${svgIcon('planet')} ${t('A little strange')}</h3><p>${esc(planet.supernatural)}</p></div>
            </div>
          </section>
          <section class="planet-clients surface-card">
            <div class="surface-card-head">
              <div><h2>${t('Your clients on {planet}', { planet: esc(planet.name) })}</h2><small>${activeHere.length ? t('Their next steps appear below. Book and meet through your smart device.') : t('No active clients here yet.')}</small></div>
              <button class="btn btn-primary btn-small" id="surface-device">${svgIcon('device')} ${t('Open smart device')}</button>
            </div>
            <div class="surface-client-list">
              ${activeHere.length ? activeHere.map((c) => {
                const st = statusForClient(state, c);
                const ready = st.type === 'booked' && st.session && canStartSession(state, c, st.session, data.config).ok;
                return `<article class="surface-client-card">
                  <div class="surface-client-portrait">${renderCreature(c.portrait, { size: 86 })}</div>
                  <div class="surface-client-copy">
                    <span class="pill pill-soft">${esc(roleLabel(data, c.role))}</span>
                    <h3>${esc(c.name)}</h3>
                    <p>${esc(c.tagline)}</p>
                    <div class="client-status ${st.type}">${st.type === 'booked' ? svgIcon('calendar') : st.type === 'pending' ? svgIcon('inbox') : svgIcon('check')}<span>${esc(st.text)}</span></div>
                    ${ready ? `<button class="btn btn-primary btn-small" data-start-client="${c.id}">${t('Start session now →')}</button>` : ''}
                  </div>
                </article>`;
              }).join('') : `<div class="empty-state"><strong>${t('Quiet skies for now.')}</strong><span>${t('Complete sessions or enable more roles in Options to meet more clients on {planet}.', { planet: esc(planet.name) })}</span></div>`}
            </div>
          </section>
        </div>
        <div class="planet-controls glass-panel dark">${timeControlsMarkup()}</div>
      </div>
    </div>`;

  const canvas = viewEl.querySelector('#planet-stars');
  shellStarfield = createStarfield(canvas, {
    reducedMotion: Boolean(state.settings.reducedMotion),
    palette: planet.palette,
    density: 0.85
  });
  shellStarfield.start();

  const back = viewEl.querySelector('#planet-back-map');
  if (back) back.addEventListener('click', () => {
    sfx('click');
    ctx.view = 'map';
    ctx.selectedPlanetId = state.currentPlanetId;
    ctx.refresh();
  });
  const dev = viewEl.querySelector('#surface-device');
  if (dev) dev.addEventListener('click', () => { sfx('device'); ctx.openDevice('home'); });
  bindTimeControls(viewEl, ctx);
  viewEl.querySelectorAll('[data-start-client]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const client = data.clientById.get(btn.dataset.startClient);
      if (client && ctx.startSessionFromClient) ctx.startSessionFromClient(client);
    });
  });
}

/** Render the whole in-game shell into ctx.root. */
export function renderShell(ctx) {
  cleanupShell();
  const root = ctx.root;
  if (!root) return;
  const { state } = ctx;
  if (!ctx.view) ctx.view = 'planet';
  const war = Boolean(state.war && state.war.active);
  root.innerHTML = `
    <div class="shell ${war ? 'at-war' : ''}">
      ${hudMarkup(ctx)}
      <div id="shell-view" class="shell-view"></div>
    </div>`;
  bindHud(ctx, root);
  const viewEl = root.querySelector('#shell-view');
  if (ctx.view === 'map') renderMapView(viewEl, ctx);
  else renderPlanetView(viewEl, ctx);
}
