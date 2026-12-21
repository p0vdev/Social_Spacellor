// Small DOM helpers, toasts, modals, icons, typing and file utilities.

import { getLang } from './i18n.js';

export function qs(sel, root = document) {
  return root.querySelector(sel);
}

export function qsa(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

/**
 * Create an element. props: class, id, html, text, dataset, style, onclick, oninput, onChange, attrs...
 * Remaining string/number/Node children are appended.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null) continue;
      if (k === 'class' || k === 'className') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else el.style[sk] = sv;
        }
      } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'value' || k === 'type' || k === 'min' || k === 'max' || k === 'step' || k === 'placeholder' || k === 'title' || k === 'href' || k === 'target' || k === 'readOnly') {
        if (k === 'readOnly') el.readOnly = Boolean(v);
        else el[k] = v;
      } else el.setAttribute(k, v);
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) child.forEach((c) => el.appendChild(c instanceof Node ? c : document.createTextNode(String(c))));
    else el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function svgIcon(name, cls = '') {
  const icons = {
    device: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 18.5h4"/><circle cx="12" cy="7" r="1.4" fill="currentColor" stroke="none"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
    inbox: '<path d="M4 5h16v14H4z"/><path d="M4 7l8 6 8-6"/>',
    records: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 11h6M10 14.5h6M10 18h4"/>',
    shop: '<path d="M4 8h16l-1.2 12H5.2z"/><path d="M8.5 8V6a3.5 3.5 0 017 0v2"/>',
    academy: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c1.5 1.4 3.2 2 5 2s3.5-.6 5-2v-4.5M21 9v5"/>',
    map: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    send: '<path d="M4 11l16-7-6 16-3-6z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 9v5M12 17.5v.5"/>',
    book: '<path d="M4 5c3-1 5-1 8 0 3-1 5-1 8 0v14c-3-1-5-1-8 0-3-1-5-1-8 0z"/><path d="M12 5v14"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 115 1.2c-.8 1.2-2.5 1.3-2.5 3"/><circle cx="12" cy="17" r=".7" fill="currentColor" stroke="none"/>',
    rocket: '<path d="M12 3c4 2 6 6 6 11l-3 4h-6l-3-4c0-5 2-9 6-11z"/><circle cx="12" cy="10" r="1.8"/><path d="M9 18l-2 3M15 18l2 3"/>',
    planet: '<circle cx="12" cy="12" r="6"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-20 12 12)"/>'
  };
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.star}</svg>`;
}

export function zikiIcon(cls = '') {
  return `<svg class="icon ziki-icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="url(#zikiGold)"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#a86b0c" stroke-width="1.4" opacity=".55"/><path d="M8.5 8.5h7l-7 7h7" fill="none" stroke="#6b4307" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><defs><radialGradient id="zikiGold" cx="35%" cy="30%" r="75%"><stop offset="0%" stop-color="#fff3b0"/><stop offset="55%" stop-color="#ffd45e"/><stop offset="100%" stop-color="#e09a22"/></radialGradient></defs></svg>`;
}

let toastTimer = 0;
export function toast(message, { type = 'info', duration = 3600 } = {}) {
  const root = qs('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="toast-dot"></span><span>${message}</span>`;
  root.appendChild(el);
  // allow at most 4 visible toasts
  while (root.children.length > 4) root.removeChild(root.firstChild);
  setTimeout(() => {
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 260);
  }, duration);
  toastTimer = Date.now();
}

/**
 * Generic modal. Returns { close }. `buttons` = [{text, kind, onClick(close), keepOpen}]
 */
export function openModal({ title = '', body = '', html = '', buttons = [], className = '', dismissible = true, onClose = null, icon = '' } = {}) {
  const root = qs('#overlay-root');
  const wrapper = document.createElement('div');
  wrapper.className = 'modal-backdrop';
  const modal = document.createElement('div');
  modal.className = `modal-card ${className}`;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    wrapper.classList.add('modal-leaving');
    setTimeout(() => wrapper.remove(), 160);
    if (onClose) onClose();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissible) close();
  };
  document.addEventListener('keydown', onKey);
  if (title) {
    const head = document.createElement('div');
    head.className = 'modal-head';
    head.innerHTML = `<h3>${icon ? svgIcon(icon) : ''}<span>${title}</span></h3>`;
    if (dismissible) {
      const x = document.createElement('button');
      x.className = 'icon-btn modal-x';
      x.setAttribute('aria-label', 'Close');
      x.innerHTML = svgIcon('close');
      x.addEventListener('click', close);
      head.appendChild(x);
    }
    modal.appendChild(head);
  }
  const content = document.createElement('div');
  content.className = 'modal-body';
  if (html) content.innerHTML = html;
  else if (body) content.innerHTML = `<p>${body}</p>`;
  modal.appendChild(content);
  if (buttons.length) {
    const foot = document.createElement('div');
    foot.className = 'modal-foot';
    buttons.forEach((b) => {
      const btn = document.createElement('button');
      btn.className = `btn ${b.kind || 'btn-ghost'}`;
      btn.innerHTML = b.text;
      btn.addEventListener('click', () => {
        if (b.onClick) {
          const keep = b.onClick(close, modal);
          if (keep === true) return;
        }
        if (!b.keepOpen) close();
      });
      foot.appendChild(btn);
    });
    modal.appendChild(foot);
  }
  wrapper.appendChild(modal);
  if (dismissible) {
    wrapper.addEventListener('click', (e) => {
      if (e.target === wrapper) close();
    });
  }
  root.appendChild(wrapper);
  const focusTarget = modal.querySelector('button, input, select, textarea');
  if (focusTarget) setTimeout(() => focusTarget.focus(), 40);
  return { close, modal, content };
}

export function downloadText(filename, text, mime = 'application/json') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsText(file);
  });
}

export function textSpeedMs(speed) {
  switch (speed) {
    case 'slow':
      return 26;
    case 'fast':
      return 6;
    case 'instant':
      return 0;
    default:
      return 13;
  }
}

/** Typewriter helper. Returns { cancel, finish } and calls onDone when complete. */
export function typeInto(el, text, speed, onDone = null) {
  if (!el) return { cancel() {}, finish() {} };
  const ms = textSpeedMs(speed);
  if (!ms || !text) {
    el.textContent = text || '';
    if (onDone) onDone();
    return { cancel() {}, finish() {} };
  }
  let i = 0;
  let timer = null;
  let done = false;
  el.textContent = '';
  const finish = () => {
    if (done) return;
    done = true;
    if (timer) clearInterval(timer);
    el.textContent = text;
    if (onDone) onDone();
  };
  timer = setInterval(() => {
    i += 1;
    el.textContent = text.slice(0, i);
    if (i >= text.length) finish();
  }, ms);
  return {
    cancel() {
      if (timer) clearInterval(timer);
      done = true;
    },
    finish
  };
}

export function humanList(items, conj = null) {
  const arr = items.filter(Boolean);
  const word = conj || (getLang() === 'fi' ? 'ja' : 'and');
  if (!arr.length) return '';
  if (arr.length === 1) return String(arr[0]);
  if (arr.length === 2) return `${arr[0]} ${word} ${arr[1]}`;
  return `${arr.slice(0, -1).join(', ')} ${word} ${arr[arr.length - 1]}`;
}

export function titleCase(str) {
  return String(str || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function roleLabel(data, roleId) {
  const r = data && data.roleById && data.roleById.get(roleId);
  return r ? r.label : titleCase(roleId);
}

export function speakerName(speaker, client, player) {
  switch (speaker) {
    case 'player':
      return player && player.name ? player.name : 'You';
    case 'client':
      return (client && client.name) || 'Client';
    case 'narrator':
      return 'Narrator';
    case 'partner':
      return 'Partner';
    case 'family':
      return 'Family member';
    case 'leader':
      return (client && client.name) || 'Leader';
    case 'colleague':
      return 'Colleague';
    case 'system':
      return 'Spacellor Device';
    default:
      return (client && client.name) || 'Client';
  }
}

export function meterClass(value) {
  if (value >= 70) return 'meter-high';
  if (value >= 40) return 'meter-mid';
  return 'meter-low';
}
