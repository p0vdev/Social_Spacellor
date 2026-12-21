// Lightweight runtime i18n. UI source strings are English keys; Finnish translations live in
// data/i18n/ui.*.fi.json and are merged into one dictionary at boot. Data content (clients,
// dialogue, quiz, glossary, planets, ...) is localised separately via data/i18n/fi.json and
// swapped into ctx.data, while this module only handles interface chrome and messages.

import { setCoreLocale } from './core.js';

let currentLang = 'en';
let uiDictionary = {};
export const LANGUAGE_STORAGE_KEY = 'social_spacellor_lang';

export function normalizeLang(lang) {
  return lang === 'fi' ? 'fi' : 'en';
}

export function initI18n(uiFi = {}, lang = 'en') {
  uiDictionary = uiFi && typeof uiFi === 'object' ? uiFi : {};
  currentLang = normalizeLang(lang);
  setCoreLocale(currentLang);
  try {
    if (typeof document !== 'undefined') document.documentElement.lang = currentLang;
  } catch (_e) { /* ignore */ }
}

export function getLang() {
  return currentLang;
}

export function setI18nLang(lang) {
  currentLang = normalizeLang(lang);
  setCoreLocale(currentLang);
  try {
    if (typeof document !== 'undefined') document.documentElement.lang = currentLang;
  } catch (_e) { /* ignore */ }
}

export function storedLang() {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (v === 'fi' || v === 'en') return v;
    }
  } catch (_e) { /* ignore */ }
  return 'en';
}

export function storeLang(lang) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_STORAGE_KEY, normalizeLang(lang));
  } catch (_e) { /* ignore */ }
}

/** Translate a UI string. `text` is the English source string (also the dictionary key). */
export function t(text, params = null) {
  let str = String(text);
  if (currentLang === 'fi') {
    const hit = uiDictionary[str];
    if (typeof hit === 'string' && hit.length) str = hit;
  }
  if (params && typeof params === 'object') {
    str = str.replace(/\{(\w+)\}/g, (m, key) => (params[key] !== undefined && params[key] !== null ? String(params[key]) : m));
  }
  return str;
}

/** Format a list of items with the active language's "and" separator. */
export function tList(items) {
  const arr = (items || []).filter(Boolean).map(String);
  if (!arr.length) return '';
  if (arr.length === 1) return arr[0];
  if (currentLang === 'fi') return `${arr.slice(0, -1).join(', ')} ja ${arr[arr.length - 1]}`;
  if (arr.length === 2) return `${arr[0]} and ${arr[1]}`;
  return `${arr.slice(0, -1).join(', ')}, and ${arr[arr.length - 1]}`;
}

/** Human-readable label for a session kind ("initial" / "return" / "political"). */
export function sessionKindLabel(kind) {
  if (kind === 'return') return t('Return visit');
  if (kind === 'political') return t('Political meeting');
  return t('Initial visit');
}

/** Build localised documentation feedback lines from a scoreDocumentation() result. */
export function docFeedbackLines(result) {
  const lines = [];
  if (result.expectedTotal) {
    lines.push(t('Matched {correct} of {total} key notes{extra}.', {
      correct: result.correct,
      total: result.expectedTotal,
      extra: result.wrong ? t(', with {n} less-supported note{s}', { n: result.wrong, s: result.wrong === 1 ? '' : 's' }) : ''
    }));
  }
  const missing = [];
  for (const sec of result.sections || []) for (const m of sec.missed || []) if (!missing.some((x) => x.id === m.id)) missing.push(m);
  if (missing.length) {
    lines.push(t('Not yet recorded: {list}{more}.', {
      list: missing.slice(0, 10).map((m) => m.label).join('; '),
      more: missing.length > 10 ? '; …' : ''
    }));
  }
  const wrong = [];
  for (const sec of result.sections || []) for (const w of sec.wrong || []) if (!wrong.some((x) => x.id === w.id)) wrong.push(w);
  if (wrong.length) {
    lines.push(t('Less-supported picks (worth checking against the dialogue): {list}{more}.', {
      list: wrong.slice(0, 8).map((w) => w.label).join('; '),
      more: wrong.length > 8 ? '; …' : ''
    }));
  }
  if (!result.expectedTotal) lines.push(t('No documentation targets were defined for this session.'));
  return lines;
}

export function setUiDictionary(dict) {
  uiDictionary = dict && typeof dict === 'object' ? dict : {};
}

export const CLIENT_FEEDBACK_TEMPLATES = {
  strong: '“Thank you. I felt really heard today. You did not tell me what to do — we looked together at what I hope for: {wish}, and I feel more hopeful about this: {need}.”',
  mixed: '“Some of what you said helped, especially talking about this: {wish}. I am still not sure about this: {need}; maybe we can go a bit slower next time.”',
  poor: '“I am not sure you really understood what I was trying to say about this: {wish}. I do not feel ready to share much more yet.”'
};

export function clientFeedbackText(feedback) {
  return t(CLIENT_FEEDBACK_TEMPLATES[feedback.outcome] || CLIENT_FEEDBACK_TEMPLATES.mixed, feedback.params);
}
