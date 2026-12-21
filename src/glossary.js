// Searchable glossary of social work theory, methods, services and Finnish vocabulary.

import { esc } from './art.js';
import { sfx } from './audio.js';
import { t } from './i18n.js';

export function renderGlossaryApp(container, ctx) {
  const terms = ctx.data.glossary || [];
  const categories = [...new Set(terms.map((entry) => entry.category))].sort();
  let activeCategory = 'All';
  let query = '';

  container.innerHTML = `
    <div class="glossary-app">
      <header class="glossary-head">
        <div>
          <span class="eyebrow">${t('Concord of Care · Handbook')}</span>
          <h2>${t('Glossary')}</h2>
          <p>${t('Plain-language definitions of the ideas, methods, services and Finnish terms you meet in the field. <strong>{n}</strong> entries.', { n: terms.length })}</p>
        </div>
      </header>
      <div class="glossary-tools">
        <label class="search-field"><span aria-hidden="true">⌕</span><input id="glossary-search" type="search" placeholder="${t('Search terms or definitions…')}" autocomplete="off" /></label>
        <div class="glossary-cats" id="glossary-cats">
          <button class="filter-chip active" data-cat="All">${t('All')}</button>
          ${categories.map((c) => `<button class="filter-chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
      </div>
      <div class="glossary-count" id="glossary-count"></div>
      <div class="glossary-list" id="glossary-list"></div>
    </div>`;

  const listEl = container.querySelector('#glossary-list');
  const countEl = container.querySelector('#glossary-count');
  const searchEl = container.querySelector('#glossary-search');

  function applyRelated(relatedTerm) {
    searchEl.value = relatedTerm;
    query = relatedTerm.toLowerCase();
    renderList();
    searchEl.focus();
    sfx('click');
  }

  function renderList() {
    const q = query.trim().toLowerCase();
    const qLabel = query.trim();
    const filtered = terms.filter((entry) => {
      if (activeCategory !== 'All' && entry.category !== activeCategory) return false;
      if (!q) return true;
      const hay = `${entry.term} ${entry.category} ${entry.definition} ${(entry.related || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
    const shown = filtered.length;
    if (activeCategory === 'All' && !qLabel && shown === terms.length) {
      countEl.textContent = t('Showing all entries.');
    } else if (qLabel && activeCategory !== 'All') {
      countEl.textContent = t('Showing {shown} of {total} entries in {category} matching “{query}”.', { shown, total: terms.length, category: activeCategory, query: qLabel });
    } else if (qLabel) {
      countEl.textContent = t('Showing {shown} of {total} entries matching “{query}”.', { shown, total: terms.length, query: qLabel });
    } else if (activeCategory !== 'All') {
      countEl.textContent = t('Showing {shown} of {total} entries in {category}.', { shown, total: terms.length, category: activeCategory });
    } else {
      countEl.textContent = t('Showing {shown} of {total} entries.', { shown, total: terms.length });
    }
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state"><strong>${t('No entries found.')}</strong><span>${t('Try another word or category.')}</span></div>`;
      return;
    }
    listEl.innerHTML = filtered
      .map(
        (entry) => `
        <article class="glossary-card">
          <div class="glossary-card-head">
            <h3>${esc(entry.term)}</h3>
            <span class="pill pill-soft">${esc(entry.category)}</span>
          </div>
          <p>${esc(entry.definition)}</p>
          ${(entry.related || []).length ? `<div class="glossary-related"><span>${t('Related:')}</span>${entry.related.map((r) => `<button class="related-chip" data-related="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
        </article>`
      )
      .join('');
    listEl.querySelectorAll('.related-chip').forEach((btn) => {
      btn.addEventListener('click', () => applyRelated(btn.dataset.related));
    });
  }

  searchEl.addEventListener('input', () => {
    query = searchEl.value;
    renderList();
  });
  container.querySelectorAll('#glossary-cats .filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.cat;
      container.querySelectorAll('#glossary-cats .filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
      sfx('click');
      renderList();
    });
  });

  renderList();
}
