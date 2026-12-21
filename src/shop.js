// Cosmetics shop: spend ziki on creature clothes/eyes/patterns/accessories and ship paints/parts.

import { renderCreature, renderShip, esc } from './art.js';
import { sfx } from './audio.js';
import { zikiIcon, toast } from './ui.js';
import { t } from './i18n.js';

const SLOT_LABELS = {
  eyes: 'Eyes',
  pattern: 'Pattern',
  clothes: 'Clothing',
  accessory: 'Accessory',
  paint: 'Hull paint',
  part: 'Hull part'
};

export function renderShopTab(container, ctx, notifyChange = null) {
  const { data, state } = ctx;
  let filter = 'all';
  const items = data.cosmetics || [];

  function previewFor(item) {
    if (item.target === 'creature') {
      const config = { ...state.player.creature, [item.slot]: item.value };
      return renderCreature(config, { size: 142, decorative: true });
    }
    const ship = { ...state.player.ship, [item.slot]: item.value };
    return renderShip(ship, { size: 196, decorative: true });
  }

  function isEquipped(item) {
    if (item.target === 'creature') return state.player.creature[item.slot] === item.value;
    return state.player.ship[item.slot] === item.value;
  }

  function render() {
    const ziki = state.ziki || 0;
    const ownedCount = items.filter((i) => state.ownedCosmetics.includes(i.id)).length;
    const filtered = items.filter((i) => filter === 'all' || i.target === filter);
    container.innerHTML = `
      <div class="shop-app">
        <header class="shop-head">
          <div>
            <span class="eyebrow">${t('Prismara Bazaar · Mail-order catalogue')}</span>
            <h2>${t('Cosmetics shop')}</h2>
            <p>${t('Spend the ziki you earn from careful casework and good records. Every purchase is yours to wear or bolt onto the <em>Good Listener</em>.')}</p>
          </div>
          <div class="shop-wallet"><span>${t('Your ziki')}</span><strong>${zikiIcon()} ${ziki}</strong><small>${t('{owned} / {total} owned', { owned: ownedCount, total: items.length })}</small></div>
        </header>
        <div class="shop-filters">
          <button class="filter-chip ${filter === 'all' ? 'active' : ''}" data-filter="all">${t('All items')}</button>
          <button class="filter-chip ${filter === 'creature' ? 'active' : ''}" data-filter="creature">${t('Creature')}</button>
          <button class="filter-chip ${filter === 'ship' ? 'active' : ''}" data-filter="ship">${t('Ship')}</button>
        </div>
        <div class="shop-grid">
          ${filtered.map((item) => {
            const owned = state.ownedCosmetics.includes(item.id);
            const equipped = isEquipped(item);
            const canAfford = ziki >= item.price;
            let action = '';
            if (owned) {
              if (equipped) {
                action = `<span class="shop-equipped">${item.target === 'ship' && item.slot === 'paint' ? t('Currently painted') : item.target === 'ship' ? t('Installed') : t('Wearing')}</span>${(item.slot === 'clothes' || item.slot === 'accessory') ? `<button class="btn btn-ghost btn-small shop-btn" data-unequip="${item.id}">${t('Take off')}</button>` : ''}`;
              } else {
                action = `<button class="btn btn-primary btn-small shop-btn" data-equip="${item.id}">${item.target === 'ship' ? t('Apply') : t('Wear')}</button>`;
              }
            } else {
              action = `<button class="btn btn-primary btn-small shop-btn" data-buy="${item.id}" ${canAfford ? '' : 'disabled'}>${t('Buy · {price}', { price: `${zikiIcon()} ${item.price}` })}</button>${canAfford ? '' : `<small class="shop-short">${t('Not enough ziki yet — try a few more sessions or quiz rounds.')}</small>`}`;
            }
            return `<article class="shop-card ${owned ? 'owned' : ''} ${equipped ? 'equipped' : ''}" data-target="${item.target}">
              <div class="shop-preview">${previewFor(item)}</div>
              <div class="shop-card-body">
                <div class="shop-card-meta"><span class="pill pill-soft">${item.target === 'ship' ? t('Ship') : t('Creature')} · ${t(SLOT_LABELS[item.slot] || item.slot)}</span>${owned ? `<span class="pill pill-ok">${t('Owned')}</span>` : ''}</div>
                <h3>${esc(item.name)}</h3>
                <p>${esc(item.description)}</p>
                <div class="shop-card-foot">${action}</div>
              </div>
            </article>`;
          }).join('')}
        </div>
      </div>`;

    container.querySelectorAll('.filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.dataset.filter;
        sfx('click');
        render();
      });
    });
    container.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => buy(btn.dataset.buy));
    });
    container.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.addEventListener('click', () => equip(btn.dataset.equip));
    });
    container.querySelectorAll('[data-unequip]').forEach((btn) => {
      btn.addEventListener('click', () => unequip(btn.dataset.unequip));
    });
  }

  function afterChange() {
    ctx.save();
    if (notifyChange) notifyChange();
  }

  function equipItem(item) {
    if (item.target === 'creature') state.player.creature[item.slot] = item.value;
    else state.player.ship[item.slot] = item.value;
  }

  function buy(id) {
    const item = data.cosmeticById.get(id);
    if (!item || state.ownedCosmetics.includes(id)) return;
    if ((state.ziki || 0) < item.price) {
      sfx('error');
      toast(t('Not enough ziki for that yet.'), { type: 'warn' });
      return;
    }
    state.ziki -= item.price;
    state.ownedCosmetics.push(item.id);
    equipItem(item);
    sfx('buy');
    toast(t('{name} purchased and equipped!', { name: esc(item.name) }), { type: 'success' });
    afterChange();
    render();
  }

  function equip(id) {
    const item = data.cosmeticById.get(id);
    if (!item || !state.ownedCosmetics.includes(id)) return;
    equipItem(item);
    sfx('select');
    toast(t('{name} equipped.', { name: esc(item.name) }), { type: 'success' });
    afterChange();
    render();
  }

  function unequip(id) {
    const item = data.cosmeticById.get(id);
    if (!item) return;
    if (item.target === 'creature' && (item.slot === 'clothes' || item.slot === 'accessory')) {
      state.player.creature[item.slot] = null;
      sfx('click');
      afterChange();
      render();
    }
  }

  render();
}
