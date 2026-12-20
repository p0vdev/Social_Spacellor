// Searchable glossary of social work theory, methods, services and Finnish vocabulary.

import { esc } from './art.js';
import { sfx } from './audio.js';

export function renderGlossaryApp(container, ctx) {
  const terms = ctx.data.glossary || [];
  const categories = [...new Set(terms.map((t) => t.category))].sort();
  let activeCategory = 'All';
  let query = '';

  container.innerHTML = `
    <div class="glossary-app">
      <header class="glossary-head">
        <div>
          <span class="eyebrow">Concord of Care · Handbook</span>
          <h2>Glossary</h2>
          <p>Plain-language definitions of the ideas, methods, services and Finnish terms you meet in the field. <strong>${terms.length}</strong> entries.</p>
        </div>
      </header>
      <div class="glossary-tools">
        <label class="search-field"><span aria-hidden="true">⌕</span><input id="glossary-search" type="search" placeholder="Search terms or definitions…" autocomplete="off" /></label>
        <div class="glossary-cats" id="glossary-cats">
          <button class="filter-chip active" data-cat="All">All</button>
          ${categories.map((c) => `<button class="filter-chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
      </div>
      <div class="glossary-count" id="glossary-count"></div>
      <div class="glossary-list" id="glossary-list"></div>
    </div>`;

  const listEl = container.querySelector('#glossary-list');
  const countEl = container.querySelector('#glossary-count');
  const searchEl = container.querySelector('#glossary-search');

  function applyRelated(term) {
    searchEl.value = term;
    query = term.toLowerCase();
    renderList();
    searchEl.focus();
    sfx('click');
  }

  function renderList() {
    const q = query.trim().toLowerCase();
    const filtered = terms.filter((t) => {
      if (activeCategory !== 'All' && t.category !== activeCategory) return false;
      if (!q) return true;
      const hay = `${t.term} ${t.category} ${t.definition} ${(t.related || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
    countEl.textContent = `Showing ${filtered.length} of ${terms.length} entries${activeCategory !== 'All' ? ` in ${activeCategory}` : ''}${q ? ` matching “${query.trim()}”` : ''}.`;
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state"><strong>No entries found.</strong><span>Try another word or category.</span></div>`;
      return;
    }
    listEl.innerHTML = filtered
      .map(
        (t) => `
        <article class="glossary-card">
          <div class="glossary-card-head">
            <h3>${esc(t.term)}</h3>
            <span class="pill pill-soft">${esc(t.category)}</span>
          </div>
          <p>${esc(t.definition)}</p>
          ${(t.related || []).length ? `<div class="glossary-related"><span>Related:</span>${t.related.map((r) => `<button class="related-chip" data-related="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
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
