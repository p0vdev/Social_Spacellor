// Procedural 2.5D art: SVG creatures, ships, planets + Canvas 2D parallax starfield.
// Everything here is original and generated from parts/palettes.

import { hashString } from './core.js';

export const BASE_CREATURE_OPTIONS = {
  body: [
    { value: 'orb', label: 'Orb' },
    { value: 'pear', label: 'Pear' },
    { value: 'bean', label: 'Bean' },
    { value: 'tall', label: 'Tall' },
    { value: 'blob', label: 'Blob' },
    { value: 'diamond', label: 'Diamond' }
  ],
  limbs: [
    { value: 'stubby', label: 'Stubby' },
    { value: 'long', label: 'Long' },
    { value: 'tentacle', label: 'Tentacle' },
    { value: 'insect', label: 'Insect' },
    { value: 'fin', label: 'Fin' },
    { value: 'wing', label: 'Wing' }
  ],
  eyes: [
    { value: 'button', label: 'Button' },
    { value: 'stalk', label: 'Stalk' },
    { value: 'cluster', label: 'Cluster' },
    { value: 'lantern', label: 'Lantern' },
    { value: 'visor', label: 'Visor' },
    { value: 'wide', label: 'Wide-eyed' },
    { value: 'sleepy', label: 'Sleepy' }
  ],
  mouth: [
    { value: 'soft', label: 'Soft smile' },
    { value: 'grin', label: 'Big grin' },
    { value: 'beak', label: 'Beak' },
    { value: 'mandibles', label: 'Mandibles' },
    { value: 'tendrils', label: 'Tendrils' },
    { value: 'tiny', label: 'Tiny' },
    { value: 'fang', label: 'Little fangs' },
    { value: 'laugh', label: 'Open laugh' }
  ],
  pattern: [
    { value: 'none', label: 'Plain' },
    { value: 'spots', label: 'Spots' },
    { value: 'stripes', label: 'Stripes' },
    { value: 'stars', label: 'Stars' },
    { value: 'scales', label: 'Scales' },
    { value: 'checker', label: 'Checker' },
    { value: 'waves', label: 'Waves' },
    { value: 'hearts', label: 'Hearts' },
    { value: 'diamonds', label: 'Diamonds' }
  ],
  clothes: [
    { value: null, label: 'None' },
    { value: 'scarf', label: 'Cosy scarf' },
    { value: 'cardigan', label: 'Cardigan' },
    { value: 'raincoat', label: 'Raincoat' },
    { value: 'lab_coat', label: 'Lab coat' },
    { value: 'party_cape', label: 'Party cape' },
    { value: 'poncho', label: 'Poncho' },
    { value: 'tunic', label: 'Forest tunic' },
    { value: 'apron', label: 'Artisan apron' },
    { value: 'parka', label: 'Fur-trim parka' },
    { value: 'vest', label: 'Quilted vest' }
  ],
  accessory: [
    { value: null, label: 'None' },
    { value: 'round_glasses', label: 'Round glasses' },
    { value: 'star_halo', label: 'Star halo' },
    { value: 'ear_flower', label: 'Ear flower' },
    { value: 'satchel', label: 'Satchel' },
    { value: 'antenna_headband', label: 'Antenna headband' },
    { value: 'monocle', label: 'Monocle' },
    { value: 'beret', label: 'Beret' },
    { value: 'backpack', label: 'Backpack' }
  ]
};

export const BASE_SHIP_OPTIONS = {
  hull: [
    { value: 'saucer', label: 'Saucer' },
    { value: 'capsule', label: 'Capsule' },
    { value: 'cruiser', label: 'Cruiser' },
    { value: 'tug', label: 'Tug' },
    { value: 'crescent', label: 'Crescent' },
    { value: 'jelly', label: 'Jelly' },
    { value: 'dart', label: 'Dart' },
    { value: 'bubble', label: 'Bubble' }
  ],
  paint: [
    { value: 'aurora', label: 'Aurora' },
    { value: 'ember', label: 'Ember' },
    { value: 'tide', label: 'Tide' },
    { value: 'violet', label: 'Violet' },
    { value: 'sunset', label: 'Sunset' },
    { value: 'candy', label: 'Candy' },
    { value: 'void', label: 'Void' },
    { value: 'moss', label: 'Moss' },
    { value: 'gold', label: 'Gold' },
    { value: 'mint', label: 'Mint' },
    { value: 'midnight', label: 'Midnight' }
  ],
  part: [
    { value: null, label: 'None' },
    { value: 'dish', label: 'Comms dish' },
    { value: 'fin', label: 'Tail fin' },
    { value: 'ring', label: 'Halo ring' },
    { value: 'lantern', label: 'Hanging lantern' },
    { value: 'garden', label: 'Glass garden' },
    { value: 'booster', label: 'Side boosters' },
    { value: 'sail', label: 'Solar sail' },
    { value: 'lights', label: 'String lights' }
  ]
};

export const PAINTS = {
  aurora: { hull1: '#8fd3ff', hull2: '#3b6fd8', trim: '#ffd166', glow: '#7cf7d4', window: '#c8f8ff', flame: '#ffb347' },
  ember: { hull1: '#ffb347', hull2: '#b33a1a', trim: '#ffe2b3', glow: '#ff7b3d', window: '#ffe9c9', flame: '#ffd166' },
  tide: { hull1: '#6ff2e0', hull2: '#16618c', trim: '#ff9de2', glow: '#79f2ff', window: '#d6ffff', flame: '#a8f0ff' },
  violet: { hull1: '#b58cff', hull2: '#4b2d8f', trim: '#ffd97d', glow: '#d8b4ff', window: '#f0e4ff', flame: '#ff9de2' },
  sunset: { hull1: '#ff9a76', hull2: '#8d2f70', trim: '#ffe08a', glow: '#ffbe7b', window: '#fff0d9', flame: '#ffcf5c' },
  candy: { hull1: '#ffb3d9', hull2: '#ff6fa5', trim: '#7af0ff', glow: '#ffd1ec', window: '#fff5fb', flame: '#8ff0ff' },
  void: { hull1: '#4a4f86', hull2: '#14162e', trim: '#67f5d3', glow: '#8a7dff', window: '#c7d2ff', flame: '#67f5d3' },
  moss: { hull1: '#a8d977', hull2: '#31634a', trim: '#ffe08a', glow: '#b9ff9a', window: '#e9ffd9', flame: '#ffd166' },
  gold: { hull1: '#ffe08a', hull2: '#b07a1d', trim: '#fff6cf', glow: '#ffe9a8', window: '#fffbe8', flame: '#fff0b3' },
  rose: { hull1: '#ff9cc0', hull2: '#6b2b55', trim: '#ffd9a6', glow: '#ffb8d8', window: '#fff0f7', flame: '#ffd166' },
  cloud: { hull1: '#ffffff', hull2: '#9fc7ea', trim: '#ffd98a', glow: '#d6efff', window: '#ffffff', flame: '#ffd166' },
  lava: { hull1: '#ff9a3d', hull2: '#2b2320', trim: '#ffcf5c', glow: '#ff6a2a', window: '#ffe3b8', flame: '#ffdb70' },
  sakura: { hull1: '#ffd1e8', hull2: '#b18be0', trim: '#fff3c9', glow: '#ffc2e0', window: '#fff8ff', flame: '#ffe08a' },
  mint: { hull1: '#b8ffe0', hull2: '#1f8f7c', trim: '#fff0a8', glow: '#8affd9', window: '#f2fffb', flame: '#fff0a8' },
  midnight: { hull1: '#5f7cff', hull2: '#141a55', trim: '#ffd166', glow: '#95aaff', window: '#dfe6ff', flame: '#ffd166' }
};

const BASE_PAINT_VALUES = BASE_SHIP_OPTIONS.paint.map((p) => p.value);
const BASE_CREATURE_LISTS = {
  eyes: BASE_CREATURE_OPTIONS.eyes,
  pattern: BASE_CREATURE_OPTIONS.pattern,
  clothes: BASE_CREATURE_OPTIONS.clothes,
  accessory: BASE_CREATURE_OPTIONS.accessory
};

/** Merge base options with owned cosmetics for the creator/wardrobe pickers. */
export function creatorOptions(data, ownedIds = []) {
  const owned = new Set(ownedIds);
  const creature = {
    body: [...BASE_CREATURE_OPTIONS.body],
    limbs: [...BASE_CREATURE_OPTIONS.limbs],
    eyes: [...BASE_CREATURE_OPTIONS.eyes],
    mouth: [...BASE_CREATURE_OPTIONS.mouth],
    pattern: [...BASE_CREATURE_OPTIONS.pattern],
    clothes: [...BASE_CREATURE_OPTIONS.clothes],
    accessory: [...BASE_CREATURE_OPTIONS.accessory]
  };
  const ship = {
    hull: [...BASE_SHIP_OPTIONS.hull],
    paint: [...BASE_SHIP_OPTIONS.paint],
    part: [...BASE_SHIP_OPTIONS.part]
  };
  for (const item of data.cosmetics || []) {
    if (!owned.has(item.id)) continue;
    if (item.target === 'creature' && creature[item.slot]) creature[item.slot].push({ value: item.value, label: item.name, cosmeticId: item.id });
    if (item.target === 'ship' && ship[item.slot]) ship[item.slot].push({ value: item.value, label: item.name, cosmeticId: item.id });
  }
  return { creature, ship };
}

export function cosmeticValueLabel(data, target, slot, value) {
  const base = (target === 'creature' ? BASE_CREATURE_OPTIONS[slot] : BASE_SHIP_OPTIONS[slot]) || [];
  const found = base.find((o) => o.value === value);
  if (found) return found.label;
  const item = (data.cosmetics || []).find((i) => i.target === target && i.slot === slot && i.value === value);
  return item ? item.name : String(value);
}

// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

function parseHex(hex) {
  let h = String(hex || '#888888').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) h = '888888';
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function toHex(r, g, b) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function mixHex(a, b, t = 0.5) {
  const A = parseHex(a);
  const B = parseHex(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

export function shadeHex(hex, percent) {
  const v = Math.round(2.55 * percent);
  const [r, g, b] = parseHex(hex);
  return toHex(r + v, g + v, b + v);
}

export function withAlpha(hex, alpha = 1) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let svgSeq = 0;
function uid(prefix) {
  svgSeq += 1;
  return `${prefix}${svgSeq}`;
}

function starPoints(cx, cy, outer, inner, points = 5, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / points;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function heartPath(cx, cy, s = 1) {
  return `M ${cx} ${cy + 11 * s} C ${cx - 17 * s} ${cy - 2 * s} ${cx - 12 * s} ${cy - 17 * s} ${cx} ${cy - 6 * s} C ${cx + 12 * s} ${cy - 17 * s} ${cx + 17 * s} ${cy - 2 * s} ${cx} ${cy + 11 * s} Z`;
}

// ---------------------------------------------------------------------------
// Creature SVG
// ---------------------------------------------------------------------------

const BODY_PATHS = {
  orb: { d: 'M -68 0 C -68 -44 -40 -72 0 -72 C 40 -72 68 -44 68 0 C 68 44 40 72 0 72 C -40 72 -68 44 -68 0 Z', top: -72, bottom: 72 },
  pear: { d: 'M 0 -70 C 40 -70 52 -34 46 2 C 42 32 68 66 38 74 C 22 79 -22 79 -38 74 C -68 66 -42 32 -46 2 C -52 -34 -40 -70 0 -70 Z', top: -70, bottom: 76 },
  bean: { d: 'M -14 -78 C 34 -84 60 -44 50 2 C 42 44 22 78 -12 74 C -56 68 -66 26 -50 -16 C -40 -48 -44 -74 -14 -78 Z', top: -78, bottom: 76 },
  tall: { d: 'M -48 -28 C -48 -72 -28 -96 0 -96 C 28 -96 48 -72 48 -28 C 48 22 58 70 0 76 C -58 70 -48 22 -48 -28 Z', top: -96, bottom: 76 },
  blob: { d: 'M -72 8 C -78 -34 -46 -68 -8 -70 C 28 -76 70 -50 76 -6 C 82 38 50 76 6 74 C -36 78 -68 48 -72 8 Z', top: -72, bottom: 76 },
  diamond: { d: 'M 0 -84 C 26 -62 58 -24 64 4 C 58 36 28 68 0 82 C -28 68 -58 36 -64 4 C -58 -24 -26 -62 0 -84 Z', top: -84, bottom: 82 }
};

function renderLimbs(c) {
  const limb = shadeHex(c.primary, -10);
  const limbDark = shadeHex(c.secondary, -12);
  const accent = c.accent;
  const sec = c.secondary;
  const id = uid('limb');
  let out = '';
  switch (c.limbs) {
    case 'long':
      out += `<g fill="none" stroke="${limb}" stroke-width="17" stroke-linecap="round">
        <path d="M -50 2 C -80 12 -94 38 -88 64"/><path d="M 50 2 C 80 12 94 38 88 64"/>
        <path d="M -26 60 C -34 82 -36 94 -34 102"/><path d="M 26 60 C 34 82 36 94 34 102"/>
      </g>
      <g fill="${limb}"><ellipse cx="-88" cy="68" rx="17" ry="13"/><ellipse cx="88" cy="68" rx="17" ry="13"/><ellipse cx="-34" cy="106" rx="20" ry="11"/><ellipse cx="34" cy="106" rx="20" ry="11"/></g>`;
      break;
    case 'tentacle':
      out += `<g fill="none" stroke="${limbDark}" stroke-width="13" stroke-linecap="round">
        <path d="M -36 58 C -54 84 -26 96 -46 116"/><path d="M -12 66 C -22 92 4 100 -10 122"/>
        <path d="M 12 66 C 22 92 -4 100 10 122"/><path d="M 36 58 C 54 84 26 96 46 116"/>
        <path d="M -52 6 C -82 18 -84 42 -68 56"/><path d="M 52 6 C 82 18 84 42 68 56"/>
      </g>
      <g fill="${accent}"><circle cx="-46" cy="116" r="6"/><circle cx="46" cy="116" r="6"/><circle cx="-10" cy="122" r="5"/><circle cx="10" cy="122" r="5"/></g>`;
      break;
    case 'insect':
      out += `<g opacity="0.55" fill="${withAlpha(accent, 0.6)}" stroke="${withAlpha(accent, 0.9)}" stroke-width="2">
        <path d="M -20 -28 C -68 -80 -98 -42 -56 -4 Z"/><path d="M 20 -28 C 68 -80 98 -42 56 -4 Z"/>
      </g>
      <g fill="none" stroke="${limbDark}" stroke-width="7" stroke-linecap="round">
        <path d="M -44 12 L -86 2 L -98 22"/><path d="M -46 32 L -88 42 L -96 66"/><path d="M -36 54 L -68 82 L -72 104"/>
        <path d="M 44 12 L 86 2 L 98 22"/><path d="M 46 32 L 88 42 L 96 66"/><path d="M 36 54 L 68 82 L 72 104"/>
      </g>`;
      break;
    case 'fin':
      out += `<g fill="${limbDark}" opacity="0.95">
        <path d="M -56 -18 C -96 -10 -104 34 -72 50 C -76 22 -66 4 -48 2 Z"/>
        <path d="M 56 -18 C 96 -10 104 34 72 50 C 76 22 66 4 48 2 Z"/>
        <path d="M -30 64 C -50 96 -22 116 0 92 C 22 116 50 96 30 64 Z" fill="${limb}" opacity="0.9"/>
      </g>
      <g fill="none" stroke="${withAlpha('#ffffff', 0.35)}" stroke-width="3" stroke-linecap="round">
        <path d="M -72 -2 C -84 12 -84 26 -78 36"/><path d="M 72 -2 C 84 12 84 26 78 36"/><path d="M 0 82 L 0 102"/>
      </g>`;
      break;
    case 'wing':
      out += `<g stroke="${limbDark}" stroke-width="3" stroke-linejoin="round">
        <path d="M -40 -6 C -92 -76 -126 -40 -104 18 C -94 0 -80 -8 -68 4 C -76 24 -66 42 -52 50 C -60 26 -50 10 -38 18 Z" fill="${withAlpha(sec, 0.92)}"/>
        <path d="M 40 -6 C 92 -76 126 -40 104 18 C 94 0 80 -8 68 4 C 76 24 66 42 52 50 C 60 26 50 10 38 18 Z" fill="${withAlpha(sec, 0.92)}"/>
      </g>
      <g fill="none" stroke="${withAlpha('#ffffff', 0.42)}" stroke-width="2.6" stroke-linecap="round">
        <path d="M -62 -24 L -100 -36 M -64 -8 L -108 -4 M -60 10 L -94 28 M 62 -24 L 100 -36 M 64 -8 L 108 -4 M 60 10 L 94 28"/>
      </g>
      <g fill="${limb}"><ellipse cx="-22" cy="72" rx="18" ry="11"/><ellipse cx="22" cy="72" rx="18" ry="11"/><ellipse cx="-52" cy="12" rx="12" ry="21" transform="rotate(20 -52 12)"/><ellipse cx="52" cy="12" rx="12" ry="21" transform="rotate(-20 52 12)"/></g>`;
      break;
    case 'stubby':
    default:
      out += `<g fill="${limb}">
        <ellipse cx="-64" cy="18" rx="20" ry="32" transform="rotate(18 -64 18)"/>
        <ellipse cx="64" cy="18" rx="20" ry="32" transform="rotate(-18 64 18)"/>
        <ellipse cx="-28" cy="73" rx="27" ry="15"/><ellipse cx="28" cy="73" rx="27" ry="15"/>
      </g>
      <g fill="${withAlpha(accent, 0.5)}"><ellipse cx="-28" cy="68" rx="20" ry="7"/><ellipse cx="28" cy="68" rx="20" ry="7"/></g>`;
  }
  return out;
}

function renderPattern(c) {
  const clip = uid('clip');
  const body = BODY_PATHS[c.body] || BODY_PATHS.orb;
  const p = c.primary;
  const sec = c.secondary;
  const acc = c.accent;
  let inner = '';
  switch (c.pattern) {
    case 'spots': {
      const spots = [[-38, -44, 11], [18, -52, 8], [-50, 8, 9], [44, 22, 12], [-2, 48, 8], [-24, 58, 5], [54, -18, 5], [-8, -6, 6], [26, 58, 5], [-36, 28, 5]];
      inner = spots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${sec}" opacity="0.78"/>`).join('');
      break;
    }
    case 'stripes':
      inner = `<g fill="${acc}" opacity="0.55">` +
        Array.from({ length: 9 }, (_, i) => {
          const x = -96 + i * 24;
          return `<rect x="${x}" y="-110" width="11" height="230" transform="rotate(-16 0 0)"/>`;
        }).join('') + '</g>';
      break;
    case 'stars': {
      const stars = [[-38, -46, 8], [22, -54, 6], [-48, 6, 7], [42, 16, 9], [0, 44, 7], [48, -18, 5], [-22, 54, 5], [-6, -8, 5], [28, 56, 4]];
      inner = stars.map(([x, y, r], i) => `<polygon points="${starPoints(x, y, r, r * 0.45)}" fill="${i % 2 ? acc : sec}" opacity="0.85"/>`).join('');
      break;
    }
    case 'scales':
      inner = `<g fill="none" stroke="${sec}" stroke-width="2.6" opacity="0.65">` +
        Array.from({ length: 8 }, (_, row) => {
          const y = -70 + row * 20;
          return Array.from({ length: 7 }, (_, col) => {
            const x = -72 + col * 22 + (row % 2 ? 11 : 0);
            return `<path d="M ${x} ${y} q 10 12 20 0"/>`;
          }).join('');
        }).join('') + '</g>';
      break;
    case 'checker':
      inner = `<g opacity="0.45">` +
        Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, col) => {
          if ((r + col) % 2) return '';
          return `<rect x="${-99 + col * 22}" y="${-88 + r * 22}" width="22" height="22" fill="${acc}"/>`;
        }).join('')).join('') + '</g>';
      break;
    case 'waves':
      inner = `<g fill="none" stroke="${sec}" stroke-width="5" opacity="0.7" stroke-linecap="round">` +
        [-58, -36, -14, 8, 30, 52, 70].map((y) => `<path d="M -90 ${y} q 18 -12 36 0 t 36 0 t 36 0 t 36 0 t 36 0"/>`).join('') + '</g>';
      break;
    case 'floral': {
      const flowers = [[-38, -42], [22, -52], [-46, 14], [42, 24], [-6, 54], [52, -14], [4, 0]];
      inner = flowers.map(([x, y], idx) => {
        const col = idx % 2 ? sec : acc;
        let petals = '';
        for (let k = 0; k < 5; k++) {
          const a = (k * 2 * Math.PI) / 5;
          petals += `<circle cx="${(x + Math.cos(a) * 6).toFixed(1)}" cy="${(y + Math.sin(a) * 6).toFixed(1)}" r="4.6" fill="${col}" opacity="0.85"/>`;
        }
        return `<g>${petals}<circle cx="${x}" cy="${y}" r="3.2" fill="#fff8dc"/></g>`;
      }).join('');
      break;
    }
    case 'circuit':
      inner = `<g fill="none" stroke="${acc}" stroke-width="2.4" opacity="0.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -54 -40 H -24 L -10 -26 H 16"/><path d="M 38 -48 V -20 L 22 -4"/><path d="M -52 8 H -30 L -14 24 H 14"/>
        <path d="M 44 12 H 24 L 10 28 V 52"/><path d="M -30 58 H -6 L 8 44"/><path d="M -8 -62 V -46 L 6 -32"/>
      </g>
      <g fill="${sec}">${[[-54, -40], [16, -26], [38, -48], [22, -4], [-52, 8], [14, 24], [44, 12], [10, 52], [-30, 58], [8, 44], [-8, -62], [6, -32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4"/>`).join('')}</g>`;
      break;
    case 'bubbles':
      inner = `<g fill="${withAlpha(acc, 0.2)}" stroke="${sec}" stroke-width="2.4" opacity="0.8">
        <circle cx="-36" cy="-38" r="14"/><circle cx="24" cy="-48" r="8"/><circle cx="-46" cy="18" r="9"/><circle cx="40" cy="16" r="15"/><circle cx="-8" cy="52" r="10"/><circle cx="50" cy="-16" r="5"/><circle cx="0" cy="-4" r="5"/><circle cx="4" cy="24" r="4"/>
      </g>`;
      break;
    case 'confetti': {
      const bits = [[-38, -44, 14, acc], [10, -54, -20, sec], [32, -38, 32, '#ff7aa8'], [-48, 4, -12, sec], [42, 20, 20, acc], [-6, 42, 8, '#7cf7d4'], [18, 56, -30, acc], [-24, 58, 28, '#ff7aa8'], [54, -16, 15, sec], [-4, -8, -22, '#fff3c4'], [-16, 22, 40, acc]];
      inner = bits.map(([x, y, rot, col]) => `<rect x="${x}" y="${y}" width="9" height="5" rx="1.5" fill="${col}" opacity="0.9" transform="rotate(${rot} ${x} ${y})"/>`).join('');
      break;
    }
    case 'hearts': {
      const hearts = [[-34, -42, 8], [22, -50, 6], [-46, 8, 7], [40, 20, 9], [-4, 46, 7], [48, -16, 5], [-22, 56, 5], [2, -4, 5], [26, 56, 4]];
      inner = hearts.map(([x, y, s], i) => `<path d="${heartPath(x, y, s / 10)}" fill="${i % 2 ? acc : sec}" opacity="0.82"/>`).join('');
      break;
    }
    case 'diamonds': {
      const diamonds = [[-34, -42, 8], [22, -52, 6], [-46, 8, 7], [42, 20, 9], [-4, 46, 7], [48, -16, 5], [-22, 58, 5], [2, -4, 5], [26, 58, 4], [-10, 24, 4]];
      inner = diamonds.map(([x, y, r], i) => `<polygon points="${x},${y - r} ${x + r * 0.72},${y} ${x},${y + r} ${x - r * 0.72},${y}" fill="${i % 2 ? sec : acc}" opacity="0.82"/>`).join('');
      break;
    }
    default:
      inner = '';
  }
  const belly = `<ellipse cx="0" cy="34" rx="36" ry="34" fill="${withAlpha(acc, 0.16)}"/>`;
  return `<clipPath id="${clip}"><path d="${body.d}"/></clipPath><g clip-path="url(#${clip})">${belly}${inner}</g>`;
}

function renderEyes(style, c, defs, eyeSpacing = 27, eyeHeight = -16) {
  const dark = '#211b3a';
  const left = -eyeSpacing;
  const right = eyeSpacing;
  const y = eyeHeight;
  let out = '';
  const both = (fn) => fn(left, y, -1) + fn(right, y, 1);
  switch (style) {
    case 'stalk': {
      const sx = left * 0.72;
      const exL = left * 1.14;
      const exR = right * 1.14;
      const ey = Math.max(-88, y - 52);
      out += `<g fill="none" stroke="${shadeHex(c.primary, -18)}" stroke-width="5" stroke-linecap="round">
        <path d="M ${sx} ${y - 16} Q ${exL} ${y - 36} ${exL} ${ey}"/><path d="M ${-sx} ${y - 16} Q ${exR} ${y - 36} ${exR} ${ey}"/></g>`;
      out += `<circle cx="${exL}" cy="${ey - 2}" r="14" fill="#fffdf8" stroke="${shadeHex(c.primary, -22)}" stroke-width="2.5"/><circle cx="${exL - 4}" cy="${ey - 1}" r="6.5" fill="${dark}"/><circle cx="${exL - 6}" cy="${ey - 4}" r="2.2" fill="#fff"/>
        <circle cx="${exR}" cy="${ey - 2}" r="14" fill="#fffdf8" stroke="${shadeHex(c.primary, -22)}" stroke-width="2.5"/><circle cx="${exR + 4}" cy="${ey - 1}" r="6.5" fill="${dark}"/><circle cx="${exR + 2}" cy="${ey - 4}" r="2.2" fill="#fff"/>`;
      break;
    }
    case 'cluster': {
      out += both((x, yy, side) => {
        const pts = [[0, 0, 9], [side * -14, 8, 7], [side * 12, 14, 6.5]];
        return pts.map(([dx, dy, r]) => {
          const cx = x + dx;
          const cy = yy + dy;
          return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffdf8" stroke="${shadeHex(c.primary, -22)}" stroke-width="2"/><circle cx="${cx + side * 1.5}" cy="${cy}" r="${r * 0.48}" fill="${dark}"/><circle cx="${cx + side * 0.5}" cy="${cy - r * 0.25}" r="1.5" fill="#fff"/>`;
        }).join('');
      });
      break;
    }
    case 'lantern': {
      out += both((x) => `<circle cx="${x}" cy="${y}" r="21" fill="${withAlpha(c.accent, 0.28)}"/><circle cx="${x}" cy="${y}" r="13" fill="${c.accent}" stroke="${shadeHex(c.secondary, -10)}" stroke-width="2.5"/><circle cx="${x - 3}" cy="${y - 4}" r="4.5" fill="#fffbe8" opacity="0.9"/><path d="M ${x - 10} ${y - 15} Q ${x} ${y - 20} ${x + 10} ${y - 15}" fill="none" stroke="${shadeHex(c.secondary, -20)}" stroke-width="3" stroke-linecap="round"/>`);
      break;
    }
    case 'visor': {
      const vw = Math.max(88, eyeSpacing * 2 + 54);
      out += `<rect x="${(-vw / 2).toFixed(1)}" y="${y - 19}" width="${vw}" height="36" rx="18" fill="#181633" stroke="${c.accent}" stroke-width="3"/>
        <path d="M ${(-vw / 2 + 9).toFixed(1)} ${y - 12} Q ${(-vw / 2 + 17).toFixed(1)} ${y - 16} ${(-vw / 2 + 27).toFixed(1)} ${y - 13}" stroke="${withAlpha('#ffffff', 0.5)}" stroke-width="3" fill="none" stroke-linecap="round"/>
        <rect x="${(left * 0.7 - 11).toFixed(1)}" y="${y - 4}" width="22" height="9" rx="4.5" fill="${c.accent}"/><rect x="${(right * 0.7 - 11).toFixed(1)}" y="${y - 4}" width="22" height="9" rx="4.5" fill="${c.accent}"/>`;
      break;
    }
    case 'wide': {
      out += both((x, yy, side) => `<circle cx="${x}" cy="${yy}" r="16" fill="#fffdf8" stroke="${shadeHex(c.primary, -22)}" stroke-width="2.6"/><circle cx="${x + side * 2}" cy="${yy + 1}" r="7.2" fill="${dark}"/><circle cx="${x + side * 2 - 3}" cy="${yy - 2}" r="2.7" fill="#fff"/><path d="M ${x - 13} ${yy - 19} Q ${x} ${yy - 25} ${x + 13} ${yy - 19}" fill="none" stroke="${shadeHex(c.secondary, -22)}" stroke-width="2.8" stroke-linecap="round"/>`);
      break;
    }
    case 'sleepy': {
      out += both((x) => `<ellipse cx="${x}" cy="${y + 2}" rx="14" ry="10" fill="${dark}"/><path d="M ${x - 15} ${y - 2} Q ${x} ${y + 5} ${x + 15} ${y - 2}" fill="none" stroke="${shadeHex(c.secondary, -10)}" stroke-width="4.2" stroke-linecap="round"/><circle cx="${x - 4}" cy="${y + 4}" r="2.6" fill="${withAlpha('#ffffff', 0.8)}"/>`);
      break;
    }
    case 'star': {
      out += both((x) => `<circle cx="${x}" cy="${y}" r="15" fill="#fffdf8" stroke="${shadeHex(c.primary, -20)}" stroke-width="2.4"/><polygon points="${starPoints(x, y, 10.5, 4.6)}" fill="${c.accent}" stroke="${dark}" stroke-width="1.4"/>`);
      break;
    }
    case 'heart': {
      out += both((x) => `<path d="${heartPath(x, y + 1, 0.95)}" fill="#ff5d8f" stroke="${dark}" stroke-width="2.2"/><ellipse cx="${x - 4}" cy="${y - 5}" rx="3" ry="2" fill="#fff" opacity="0.8" transform="rotate(-25 ${x - 4} ${y - 5})"/>`);
      break;
    }
    case 'galaxy': {
      const gid = uid('galaxy');
      defs.push(`<radialGradient id="${gid}" cx="45%" cy="35%" r="75%"><stop offset="0%" stop-color="${c.accent}"/><stop offset="55%" stop-color="#4a2b8f"/><stop offset="100%" stop-color="#14102e"/></radialGradient>`);
      out += both((x) => {
        const sx = x < 0 ? -6 : 6;
        return `<circle cx="${x}" cy="${y}" r="15" fill="url(#${gid})" stroke="${shadeHex(c.primary, -25)}" stroke-width="2.4"/><path d="M ${x - 9} ${y + 4} Q ${x} ${y - 5} ${x + 9} ${y + 4}" stroke="#ffffff" stroke-width="2" fill="none" opacity="0.65"/><circle cx="${x + sx}" cy="${y - 5}" r="2.4" fill="#fff"/><circle cx="${x - 3}" cy="${y + 7}" r="1.5" fill="#fff"/>`;
      });
      break;
    }
    case 'prism': {
      const gid = uid('prism');
      defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="${c.accent}"/><stop offset="100%" stop-color="${c.secondary}"/></linearGradient>`);
      out += both((x) => `<polygon points="${x},${y - 16} ${x + 12},${y} ${x},${y + 16} ${x - 12},${y}" fill="url(#${gid})" stroke="#ffffff" stroke-width="2"/><path d="M ${x} ${y - 16} L ${x} ${y + 16} M ${x - 7} ${y - 5} L ${x + 7} ${y + 5} M ${x + 7} ${y - 5} L ${x - 7} ${y + 5}" stroke="${withAlpha('#ffffff', 0.55)}" stroke-width="1.4" fill="none"/>`);
      break;
    }
    case 'button':
    default:
      out += both((x) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="14" fill="${dark}"/><circle cx="${x - 4}" cy="${y - 5}" r="4" fill="#fff"/><circle cx="${x + 4}" cy="${y + 5}" r="1.8" fill="${withAlpha('#ffffff', 0.65)}"/>`);
  }
  return out;
}

function renderMouth(style, c) {
  const dark = '#2a2140';
  const acc = c.accent;
  switch (style) {
    case 'grin':
      return `<path d="M -23 24 Q 0 52 23 24 Q 0 30 -23 24 Z" fill="${dark}"/><path d="M -17 27 Q 0 38 17 27 Q 0 32 -17 27 Z" fill="#fffdf8"/><path d="M -7 40 Q 0 34 7 40 Q 0 48 -7 40 Z" fill="#ff8fa3"/>`;
    case 'beak':
      return `<path d="M -13 24 Q 0 20 13 24 L 0 41 Z" fill="#ffbf47" stroke="${dark}" stroke-width="2.4" stroke-linejoin="round"/><path d="M -9 26 Q 0 31 9 26" stroke="${withAlpha(dark, 0.45)}" stroke-width="2" fill="none"/>`;
    case 'mandibles':
      return `<g fill="none" stroke="${shadeHex(c.secondary, -18)}" stroke-width="5" stroke-linecap="round"><path d="M -19 24 Q -33 34 -13 43"/><path d="M 19 24 Q 33 34 13 43"/></g><ellipse cx="0" cy="32" rx="6" ry="4.5" fill="${dark}"/>`;
    case 'tendrils':
      return `<g fill="none" stroke="${dark}" stroke-width="4" stroke-linecap="round"><path d="M -10 26 Q -16 36 -8 44"/><path d="M 0 26 Q 7 36 0 48"/><path d="M 10 26 Q 16 36 8 44"/></g><g fill="${acc}"><circle cx="-8" cy="44" r="2.2"/><circle cx="0" cy="48" r="2.2"/><circle cx="8" cy="44" r="2.2"/></g>`;
    case 'tiny':
      return `<ellipse cx="0" cy="30" rx="5.5" ry="4.5" fill="${dark}"/><ellipse cx="-1.5" cy="29" rx="1.5" ry="1" fill="${withAlpha('#ffffff', 0.7)}"/>`;
    case 'fang':
      return `<path d="M -18 26 Q 0 40 18 26" stroke="${dark}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M -11 31 L -8 39 L -4 33 Z M 11 31 L 8 39 L 4 33 Z" fill="#fffdf8" stroke="${dark}" stroke-width="1.5" stroke-linejoin="round"/>`;
    case 'laugh':
      return `<path d="M -24 22 Q 0 60 24 22 Q 0 30 -24 22 Z" fill="${dark}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/><path d="M -18 25 Q 0 36 18 25 Q 0 31 -18 25 Z" fill="#fffdf8"/><path d="M -10 42 Q 0 35 10 42 Q 0 52 -10 42 Z" fill="#ff8fa3"/><path d="M -27 18 Q -36 13 -38 6 M 27 18 Q 36 13 38 6" fill="none" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`;
    case 'soft':
    default:
      return `<path d="M -17 26 Q 0 40 17 26" stroke="${dark}" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M -11 31 Q 0 36 11 31" stroke="${withAlpha(dark, 0.22)}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
}

function renderClothes(style, c) {
  const acc = c.accent;
  const sec = c.secondary;
  switch (style) {
    case 'scarf':
      return `<g><rect x="-56" y="42" width="112" height="19" rx="9.5" fill="${acc}" stroke="${shadeHex(acc, -28)}" stroke-width="2.8"/><path d="M 22 54 L 45 88 L 22 90 L 8 56 Z" fill="${sec}" stroke="${shadeHex(sec, -24)}" stroke-width="2.6"/><path d="M 20 66 L 39 68 M 24 77 L 43 79" stroke="${acc}" stroke-width="4" stroke-linecap="round"/><path d="M -44 47 Q -30 55 -16 47 M 16 47 Q 30 55 44 47" stroke="${withAlpha('#ffffff', 0.4)}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M -6 61 Q 0 66 6 61" stroke="${shadeHex(acc, -28)}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    case 'cardigan':
      return `<g><path d="M -50 -36 C -74 -8 -72 42 -42 68 L -18 68 C -34 32 -38 -4 -34 -38 Z" fill="#f4a261" stroke="#9c4b22" stroke-width="2.4"/><path d="M 50 -36 C 74 -8 72 42 42 68 L 18 68 C 34 32 38 -4 34 -38 Z" fill="#f4a261" stroke="#9c4b22" stroke-width="2.4"/><path d="M -34 -38 L -12 -22 L -20 -8 Z M 34 -38 L 12 -22 L 20 -8 Z" fill="#ffd8a8" stroke="#9c4b22" stroke-width="2"/><g fill="#ffe8c2" stroke="#9c4b22" stroke-width="1.5"><circle cx="-29" cy="-2" r="3.2"/><circle cx="-27" cy="18" r="3.2"/><circle cx="-25" cy="38" r="3.2"/></g><path d="M -52 50 Q -42 44 -30 52" stroke="#9c4b22" stroke-width="2.2" fill="none"/><path d="M 52 50 Q 42 44 30 52" stroke="#9c4b22" stroke-width="2.2" fill="none"/></g>`;
    case 'raincoat':
      return `<g><path d="M -58 -28 C -68 16 -62 58 -42 74 Q 0 84 42 74 C 62 58 68 16 58 -28 Q 0 -42 -58 -28 Z" fill="#ffd166" stroke="#a67516" stroke-width="2.6"/><path d="M 0 -34 V 78" stroke="#a67516" stroke-width="2.4" stroke-dasharray="4 5"/><path d="M -52 -24 L -22 -4 L -4 -26 M 52 -24 L 22 -4 L 4 -26" fill="#ffe9a8" stroke="#a67516" stroke-width="2.2"/><g fill="#7a5410"><circle cx="10" cy="-6" r="3.4"/><circle cx="10" cy="18" r="3.4"/><circle cx="10" cy="42" r="3.4"/></g><path d="M -44 42 H -18 V 58 H -44 Z" fill="#ffe9a8" stroke="#a67516" stroke-width="2"/></g>`;
    case 'lab_coat':
      return `<g><path d="M -52 -34 C -74 -4 -70 46 -42 70 L -18 70 C -34 32 -38 -2 -34 -38 Z" fill="#f7f7fb" stroke="#9aa6c0" stroke-width="2.4"/><path d="M 52 -34 C 74 -4 70 46 42 70 L 18 70 C 34 32 38 -2 34 -38 Z" fill="#f7f7fb" stroke="#9aa6c0" stroke-width="2.4"/><path d="M -34 -38 L -10 -16 L -20 -6 Z M 34 -38 L 10 -16 L 20 -6 Z" fill="#dfe7f5" stroke="#9aa6c0" stroke-width="2"/><rect x="34" y="22" width="22" height="24" rx="3" fill="#ffffff" stroke="#9aa6c0" stroke-width="2"/><rect x="42" y="12" width="4" height="14" rx="2" fill="#3b82f6"/><rect x="48" y="14" width="4" height="12" rx="2" fill="#ef4444"/></g>`;
    case 'party_cape':
      return `<g><path d="M -54 -36 Q 0 -46 54 -36 L 64 36 Q 32 28 0 42 Q -32 28 -64 36 Z" fill="${acc}" stroke="${shadeHex(acc, -25)}" stroke-width="2.6"/><path d="M -58 26 Q -30 18 0 32 Q 30 18 58 26" fill="none" stroke="${sec}" stroke-width="4" opacity="0.8"/><polygon points="${starPoints(-26, 0, 7, 3)}" fill="#fff3c4"/><polygon points="${starPoints(26, 6, 6, 2.6)}" fill="#fff3c4"/><path d="M 0 -38 Q 6 -30 0 -22 Q -6 -30 0 -38 Z" fill="${sec}"/></g>`;
    case 'poncho':
      return `<g><path d="M -48 -35 Q 0 -46 48 -35 L 82 34 Q 42 54 0 50 Q -42 54 -82 34 Z" fill="${sec}" stroke="${shadeHex(sec, -25)}" stroke-width="2.6"/><path d="M -74 28 Q -38 45 0 42 Q 38 45 74 28" fill="none" stroke="${acc}" stroke-width="5" stroke-dasharray="9 7"/><path d="M 0 -38 V 44" stroke="${withAlpha(acc, 0.65)}" stroke-width="2.2" stroke-dasharray="3 6"/><path d="M -30 40 L -32 54 M -15 44 L -16 58 M 15 44 L 16 58 M 30 40 L 32 54" stroke="${acc}" stroke-width="4" stroke-linecap="round"/></g>`;
    case 'cosy_hoodie':
      return `<g><path d="M -36 -58 Q 0 -88 36 -58 Q 46 -44 38 -32 L -38 -32 Q -46 -44 -36 -58 Z" fill="#6c63ff" stroke="#322d85" stroke-width="2.5"/><path d="M -54 -30 C -68 10 -62 54 -42 72 Q 0 82 42 72 C 62 54 68 10 54 -30 Q 0 -40 -54 -30 Z" fill="#8b84ff" stroke="#322d85" stroke-width="2.5"/><path d="M -34 44 Q 0 30 34 44 L 30 68 Q 0 76 -30 68 Z" fill="#7269e8" stroke="#322d85" stroke-width="2" opacity="0.9"/><path d="M -14 -30 Q -18 -4 -11 18 M 14 -30 Q 18 -4 11 18" stroke="#fff3c4" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="-11" cy="19" r="3.2" fill="#fff3c4"/><circle cx="11" cy="19" r="3.2" fill="#fff3c4"/></g>`;
    case 'star_jacket':
      return `<g><path d="M -52 -32 C -70 -2 -68 46 -42 70 L -20 70 C -34 32 -36 -2 -32 -38 Z" fill="#232b5c" stroke="#ffd166" stroke-width="2.6"/><path d="M 52 -32 C 70 -2 68 46 42 70 L 20 70 C 34 32 36 -2 32 -38 Z" fill="#232b5c" stroke="#ffd166" stroke-width="2.6"/><path d="M -32 -38 L -8 -18 L -20 -8 Z M 32 -38 L 8 -18 L 20 -8 Z" fill="#ffd166" stroke="#a67516" stroke-width="1.8"/><g fill="#ffe9a8">${[[-44, 8], [-36, 36], [-52, 48], [40, 6], [44, 34], [34, 54], [-28, 58], [26, 24]].map(([x, y], i) => `<polygon points="${starPoints(x, y, 4.5 + (i % 2), 1.8 + (i % 2) * 0.4)}"/>`).join('')}</g></g>`;
    case 'diplomat_coat':
      return `<g><path d="M -52 -36 C -74 -4 -72 48 -42 74 L -10 74 C -26 36 -32 0 -28 -40 Z" fill="#1f7a7a" stroke="#0e4a4a" stroke-width="2.6"/><path d="M 52 -36 C 74 -4 72 48 42 74 L 10 74 C 26 36 32 0 28 -40 Z" fill="#1f7a7a" stroke="#0e4a4a" stroke-width="2.6"/><path d="M -28 -40 L -6 -22 L -14 -6 Z M 28 -40 L 6 -22 L 14 -6 Z" fill="#2fa3a3" stroke="#0e4a4a" stroke-width="2"/><path d="M -12 -36 L -22 70 M 12 -36 L 22 70" stroke="#ffd166" stroke-width="3"/><g fill="#ffd166" stroke="#a67516" stroke-width="1.4"><circle cx="-27" cy="4" r="4"/><circle cx="-28" cy="24" r="4"/><circle cx="-29" cy="44" r="4"/></g><path d="M -48 -30 Q -36 -26 -30 -36 M 48 -30 Q 36 -26 30 -36" stroke="#ffd166" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    case 'starlit_overalls':
      return `<g><path d="M -38 2 H 38 L 46 72 Q 0 82 -46 72 Z" fill="#3d6fa8" stroke="#1d3f67" stroke-width="2.6"/><path d="M -36 4 L -48 -34 L -34 -38 L -24 2 Z M 36 4 L 48 -34 L 34 -38 L 24 2 Z" fill="#3d6fa8" stroke="#1d3f67" stroke-width="2.6"/><rect x="-22" y="22" width="44" height="30" rx="6" fill="#315c8f" stroke="#1d3f67" stroke-width="2"/><circle cx="-28" cy="2" r="4.6" fill="#ffd166" stroke="#a67516" stroke-width="1.5"/><circle cx="28" cy="2" r="4.6" fill="#ffd166" stroke="#a67516" stroke-width="1.5"/><polygon points="${starPoints(0, 35, 9, 4)}" fill="#ffe08a"/></g>`;
    case 'tunic':
      return `<g><path d="M -56 28 Q 0 20 56 28 L 64 68 Q 0 82 -64 68 Z" fill="#2f7d68" stroke="#16493c" stroke-width="2.8"/><path d="M -30 28 Q 0 40 30 28" fill="#3fa98a" stroke="#16493c" stroke-width="2.4"/><path d="M -52 52 Q 0 60 52 52" stroke="#ffd166" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="0" cy="55" r="5" fill="#ffd166" stroke="#a67516" stroke-width="1.6"/><path d="M -34 62 L -32 78 M -18 65 L -16 81 M 18 65 L 16 81 M 34 62 L 32 78" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/><path d="M -46 38 Q -38 36 -34 44 M 46 38 Q 38 36 34 44" stroke="#ffd166" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`;
    case 'apron':
      return `<g><path d="M -36 28 H 36 L 46 74 Q 0 84 -46 74 Z" fill="#f7efe0" stroke="#9a7d5a" stroke-width="2.8"/><path d="M -34 30 L -46 12 M 34 30 L 46 12" stroke="#9a7d5a" stroke-width="5" stroke-linecap="round"/><path d="M -42 50 Q 0 58 42 50" stroke="#c97b5a" stroke-width="3.5" fill="none"/><rect x="-18" y="40" width="36" height="24" rx="5" fill="#efe2ca" stroke="#9a7d5a" stroke-width="2"/><path d="M 5 39 V 55 M 5 45 L 16 47" stroke="#e26a5f" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="66" r="5" fill="#e6b45a" stroke="#9a7d5a" stroke-width="1.6"/></g>`;
    case 'parka':
      return `<g><path d="M -58 32 C -70 48 -66 68 -46 78 Q 0 86 46 78 C 66 68 70 48 58 32 Q 0 20 -58 32 Z" fill="#3e6da8" stroke="#1d3a63" stroke-width="2.8"/><path d="M -48 34 Q 0 48 48 34" fill="none" stroke="#f4ead4" stroke-width="9" stroke-linecap="round"/><path d="M 0 40 V 80" stroke="#1d3a63" stroke-width="3"/><path d="M -44 60 H -14 M 14 60 H 44" stroke="#f4ead4" stroke-width="5" stroke-linecap="round"/><circle cx="-6" cy="46" r="3.6" fill="#ffd166"/><circle cx="-6" cy="61" r="3.6" fill="#ffd166"/><circle cx="-6" cy="73" r="3.6" fill="#ffd166"/><path d="M 32 48 L 38 56 M 38 48 L 32 56" stroke="#f4ead4" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'vest':
      return `<g><path d="M -50 20 C -74 38 -70 62 -42 76 L -18 74 C -32 56 -36 38 -32 20 Z" fill="#c46a3b" stroke="#6e341b" stroke-width="2.8"/><path d="M 50 20 C 74 38 70 62 42 76 L 18 74 C 32 56 36 38 32 20 Z" fill="#c46a3b" stroke="#6e341b" stroke-width="2.8"/><path d="M -58 38 H -32 M -60 50 H -28 M -58 62 H -32 M 58 38 H 32 M 60 50 H 28 M 58 62 H 32" stroke="#8f4626" stroke-width="2.4"/><path d="M -28 24 L -16 32 L -24 42 Z M 28 24 L 16 32 L 24 42 Z" fill="#f2c6a0" stroke="#6e341b" stroke-width="2"/><circle cx="-30" cy="34" r="3" fill="#ffd166"/><circle cx="-26" cy="56" r="3" fill="#ffd166"/><circle cx="30" cy="34" r="3" fill="#ffd166"/><circle cx="26" cy="56" r="3" fill="#ffd166"/></g>`;
    default:
      return '';
  }
}

function renderAccessory(style, c, bodyTop, defs) {
  const acc = c.accent;
  const sec = c.secondary;
  switch (style) {
    case 'round_glasses':
      return `<g fill="${withAlpha('#ffffff', 0.14)}" stroke="#2a2140" stroke-width="3.6"><circle cx="-27" cy="-16" r="19"/><circle cx="27" cy="-16" r="19"/><path d="M -8 -16 Q 0 -22 8 -16" fill="none"/></g>`;
    case 'round_glasses_gold':
      return `<g fill="${withAlpha('#ffffff', 0.16)}" stroke="#e6b422" stroke-width="4"><circle cx="-27" cy="-16" r="19"/><circle cx="27" cy="-16" r="19"/><path d="M -8 -16 Q 0 -22 8 -16" fill="none"/><path d="M -46 -16 L -58 -22 M 46 -16 L 58 -22" fill="none" stroke-width="3"/></g>`;
    case 'monocle':
      return `<g><circle cx="27" cy="-16" r="18" fill="${withAlpha('#ffffff', 0.14)}" stroke="#e6b422" stroke-width="4"/><path d="M 39 -2 Q 58 18 42 46" fill="none" stroke="#e6b422" stroke-width="2" stroke-dasharray="2 4"/><circle cx="42" cy="48" r="4" fill="#e6b422"/></g>`;
    case 'star_halo': {
      const gid = uid('halo');
      defs.push(`<radialGradient id="${gid}"><stop offset="0%" stop-color="${withAlpha('#fff2a8', 0.55)}"/><stop offset="100%" stop-color="${withAlpha('#fff2a8', 0)}"/></radialGradient>`);
      const hy = bodyTop - 26;
      return `<g><ellipse cx="0" cy="${hy}" rx="54" ry="16" fill="url(#${gid})"/><ellipse cx="0" cy="${hy}" rx="38" ry="9" fill="none" stroke="#ffe066" stroke-width="4.5"/><polygon points="${starPoints(-24, hy - 8, 5, 2.2)}" fill="#fff3c4"/><polygon points="${starPoints(24, hy - 9, 4.4, 2)}" fill="#fff3c4"/><polygon points="${starPoints(0, hy + 9, 3.6, 1.6)}" fill="#fff3c4"/></g>`;
    }
    case 'ear_flower':
      return `<g transform="translate(56 -24)"><g fill="#ff9ec4" stroke="#c94f83" stroke-width="1.5">${[0, 1, 2, 3, 4].map((k) => { const a = (k * 2 * Math.PI) / 5; return `<ellipse cx="${(Math.cos(a) * 8).toFixed(1)}" cy="${(Math.sin(a) * 8).toFixed(1)}" rx="6" ry="4.4" transform="rotate(${(a * 180) / Math.PI} ${(Math.cos(a) * 8).toFixed(1)} ${(Math.sin(a) * 8).toFixed(1)})"/>`; }).join('')}</g><circle cx="0" cy="0" r="4.5" fill="#ffe066" stroke="#c99a1e" stroke-width="1.5"/></g>`;
    case 'satchel':
      return `<g><path d="M 44 -34 C 58 -8 60 12 54 26" fill="none" stroke="${shadeHex(sec, -10)}" stroke-width="7" stroke-linecap="round"/><rect x="36" y="22" width="40" height="34" rx="8" fill="#b5653d" stroke="#5c321e" stroke-width="2.6"/><path d="M 36 34 Q 56 44 76 34" fill="none" stroke="#5c321e" stroke-width="2.4"/><circle cx="56" cy="39" r="4" fill="#ffe08a" stroke="#5c321e" stroke-width="1.5"/></g>`;
    case 'antenna_headband': {
      const band = bodyTop + 22;
      return `<g><path d="M -43 ${band} Q 0 ${band - 24} 43 ${band}" fill="none" stroke="${acc}" stroke-width="5.5" stroke-linecap="round"/><path d="M -28 ${band - 8} Q -34 ${bodyTop - 12} -28 ${bodyTop - 28}" fill="none" stroke="${shadeHex(acc, -15)}" stroke-width="3.2" stroke-linecap="round"/><path d="M 28 ${band - 8} Q 34 ${bodyTop - 12} 28 ${bodyTop - 28}" fill="none" stroke="${shadeHex(acc, -15)}" stroke-width="3.2" stroke-linecap="round"/><circle cx="-28" cy="${bodyTop - 32}" r="7" fill="${acc}" stroke="${shadeHex(acc, -25)}" stroke-width="2"/><circle cx="28" cy="${bodyTop - 32}" r="7" fill="${sec}" stroke="${shadeHex(sec, -25)}" stroke-width="2"/></g>`;
    }
    case 'headphones':
      return `<g><path d="M -52 -24 C -52 -86 52 -86 52 -24" fill="none" stroke="#2c2a4a" stroke-width="9" stroke-linecap="round"/><rect x="-72" y="-28" width="26" height="36" rx="11" fill="#5b5be0" stroke="#2c2a4a" stroke-width="3"/><rect x="46" y="-28" width="26" height="36" rx="11" fill="#5b5be0" stroke="#2c2a4a" stroke-width="3"/><circle cx="-59" cy="-10" r="5" fill="${acc}"/><circle cx="59" cy="-10" r="5" fill="${acc}"/></g>`;
    case 'tiny_crown': {
      const cy = bodyTop - 7;
      return `<g><polygon points="-27,${cy} -32,${cy - 24} -14,${cy - 11} 0,${cy - 30} 14,${cy - 11} 32,${cy - 24} 27,${cy}" fill="#ffd166" stroke="#a67516" stroke-width="2.4" stroke-linejoin="round"/><rect x="-27" y="${cy - 3}" width="54" height="8" rx="3" fill="#ffe9a8" stroke="#a67516" stroke-width="2"/><circle cx="-18" cy="${cy + 1}" r="2.2" fill="#ff6fa5"/><circle cx="0" cy="${cy + 1}" r="2.2" fill="#6ff2e0"/><circle cx="18" cy="${cy + 1}" r="2.2" fill="#ff6fa5"/><circle cx="0" cy="${cy - 30}" r="3.4" fill="#ff6fa5"/></g>`;
    }
    case 'camera':
      return `<g><path d="M -30 -38 Q -36 10 -16 30 M 30 -38 Q 34 6 18 30" fill="none" stroke="#3a3550" stroke-width="4" stroke-linecap="round"/><rect x="-22" y="30" width="44" height="30" rx="7" fill="#3a3550" stroke="#1f1b2e" stroke-width="2.4"/><circle cx="0" cy="45" r="10" fill="#9bd7ff" stroke="#1f1b2e" stroke-width="2.6"/><circle cx="-3" cy="42" r="3" fill="#fff" opacity="0.8"/><rect x="10" y="33" width="8" height="4" rx="2" fill="${acc}"/></g>`;
    case 'beret': {
      const by = bodyTop - 18;
      return `<g transform="rotate(-9 0 ${by})"><ellipse cx="0" cy="${by}" rx="39" ry="14" fill="#9a3f5f" stroke="#4f1f30" stroke-width="2.8"/><path d="M -32 ${by + 3} Q 0 ${by + 11} 32 ${by + 3}" fill="none" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/><path d="M -6 ${by - 12} Q 4 ${by - 24} 9 ${by - 12}" fill="none" stroke="#4f1f30" stroke-width="3.4" stroke-linecap="round"/><circle cx="-19" cy="${by - 2}" r="3.2" fill="#ffd166" opacity="0.9"/></g>`;
    }
    case 'backpack':
      return `<g><path d="M 46 -28 C 70 -34 90 -16 90 10 C 90 34 74 48 50 44 Z" fill="#8a5a35" stroke="#4e2f1a" stroke-width="2.8"/><path d="M 54 -18 C 70 -22 82 -10 82 8" fill="none" stroke="#c58c5c" stroke-width="3" stroke-linecap="round"/><rect x="62" y="8" width="23" height="23" rx="6" fill="#b57a4a" stroke="#4e2f1a" stroke-width="2"/><circle cx="73.5" cy="17" r="3.2" fill="#ffd166" stroke="#4e2f1a" stroke-width="1.4"/><path d="M 46 -26 Q 30 -34 20 -18" fill="none" stroke="#4e2f1a" stroke-width="5" stroke-linecap="round"/><path d="M 56 -30 L 58 -12" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/></g>`;
    case 'moth':
      return `<g transform="translate(66 -52)"><ellipse cx="-9" cy="0" rx="12" ry="8" fill="${withAlpha(acc, 0.8)}" transform="rotate(-22 -9 0)"/><ellipse cx="9" cy="0" rx="12" ry="8" fill="${withAlpha(acc, 0.8)}" transform="rotate(22 9 0)"/><ellipse cx="-9" cy="6" rx="7" ry="5" fill="${withAlpha('#ffffff', 0.6)}"/><ellipse cx="9" cy="6" rx="7" ry="5" fill="${withAlpha('#ffffff', 0.6)}"/><ellipse cx="0" cy="2" rx="4.5" ry="9" fill="#4a3b5c"/><path d="M -3 -7 Q -8 -16 -12 -14 M 3 -7 Q 8 -16 12 -14" fill="none" stroke="#4a3b5c" stroke-width="1.6" stroke-linecap="round"/><circle cx="-11" cy="-13" r="1.8" fill="${acc}"/><circle cx="11" cy="-13" r="1.8" fill="${acc}"/></g>`;
    default:
      return '';
  }
}

/**
 * Render a layered SVG creature. config = { body, limbs, eyes, mouth, pattern, primary, secondary, accent, size, stretch, clothes, accessory }
 */
export function renderCreature(config = {}, { size = 240, className = '', decorative = false } = {}) {
  const c = {
    body: config.body || 'orb',
    limbs: config.limbs || 'stubby',
    eyes: config.eyes || 'button',
    mouth: config.mouth || 'soft',
    pattern: config.pattern || 'spots',
    primary: config.primary || '#8fd3ff',
    secondary: config.secondary || '#7c5cff',
    accent: config.accent || '#ffd166',
    size: Number.isFinite(Number(config.size)) ? Number(config.size) : 1,
    stretch: Number.isFinite(Number(config.stretch)) ? Number(config.stretch) : 1,
    eyeSpacing: Number.isFinite(Number(config.eyeSpacing)) ? Math.max(18, Math.min(38, Number(config.eyeSpacing))) : 27,
    eyeHeight: Number.isFinite(Number(config.eyeHeight)) ? Math.max(-30, Math.min(-2, Number(config.eyeHeight))) : -16,
    clothes: config.clothes || null,
    clothesOffsetX: Number.isFinite(Number(config.clothesOffsetX)) ? Math.max(-20, Math.min(20, Number(config.clothesOffsetX))) : 0,
    clothesOffsetY: Number.isFinite(Number(config.clothesOffsetY)) ? Math.max(-20, Math.min(20, Number(config.clothesOffsetY))) : 0,
    clothesScale: Number.isFinite(Number(config.clothesScale)) ? Math.max(0.85, Math.min(1.15, Number(config.clothesScale))) : 1,
    accessory: config.accessory || null
  };
  const body = BODY_PATHS[c.body] || BODY_PATHS.orb;
  const defs = [];
  const bodyGrad = uid('body');
  defs.push(`<radialGradient id="${bodyGrad}" cx="35%" cy="25%" r="85%"><stop offset="0%" stop-color="${shadeHex(c.primary, 18)}"/><stop offset="55%" stop-color="${c.primary}"/><stop offset="100%" stop-color="${shadeHex(c.secondary, -4)}"/></radialGradient>`);
  const sx = Math.max(0.5, Math.min(1.5, c.size * c.stretch * 0.9));
  const sy = Math.max(0.5, Math.min(1.4, c.size * 0.9));
  const shadowRx = 58 * Math.min(1.35, sx);
  const eyesMarkup = renderEyes(c.eyes, c, defs, c.eyeSpacing, c.eyeHeight);
  const mouthMarkup = renderMouth(c.mouth, c);
  const rawClothing = renderClothes(c.clothes, c);
  const clothing = rawClothing
    ? `<g transform="translate(${c.clothesOffsetX} ${c.clothesOffsetY}) translate(0 40) scale(${c.clothesScale}) translate(0 -40)">${rawClothing}</g>`
    : '';
  const accessory = renderAccessory(c.accessory, c, body.top, defs);
  const cheekY = Math.max(-6, c.eyeHeight + 25);
  const cheekX = Math.max(32, c.eyeSpacing + 16);
  const cheek = `<ellipse cx="${-cheekX}" cy="${cheekY}" rx="10" ry="6" fill="${withAlpha(c.accent, 0.34)}"/><ellipse cx="${cheekX}" cy="${cheekY}" rx="10" ry="6" fill="${withAlpha(c.accent, 0.34)}"/>`;
  const aria = decorative ? 'aria-hidden="true"' : `role="img" aria-label="Custom creature with ${esc(c.body)} body, ${esc(c.eyes)} eyes and ${esc(c.pattern)} pattern"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260" width="${size}" height="${Math.round(size * (260 / 240))}" class="creature-svg ${esc(className)}" ${aria}>
    <defs>${defs.join('')}</defs>
    <ellipse cx="120" cy="242" rx="${shadowRx.toFixed(1)}" ry="9" fill="#050510" opacity="0.34"/>
    <g transform="translate(120 146) scale(${sx.toFixed(3)} ${sy.toFixed(3)})">
      ${renderLimbs(c)}
      <path d="${body.d}" fill="url(#${bodyGrad})" stroke="${shadeHex(c.secondary, -26)}" stroke-width="3.2"/>
      ${renderPattern(c)}
      <path d="${body.d}" fill="none" stroke="${withAlpha('#ffffff', 0.22)}" stroke-width="2.2" transform="translate(-3 -4) scale(0.985)"/>
      ${clothing}
      ${cheek}
      ${eyesMarkup}
      ${mouthMarkup}
      ${accessory}
    </g>
  </svg>`;
}

// ---------------------------------------------------------------------------
// Ship SVG
// ---------------------------------------------------------------------------

function paintOf(ship) {
  return PAINTS[ship && ship.paint] || PAINTS.aurora;
}

function renderShipPart(part, ship, p) {
  switch (part) {
    case 'dish':
      return `<g><path d="M 174 52 L 196 52 L 193 28 L 177 28 Z" fill="${shadeHex(p.hull2, -18)}"/><ellipse cx="185" cy="26" rx="26" ry="9" fill="${p.hull1}" stroke="${p.trim}" stroke-width="3" transform="rotate(-22 185 26)"/><path d="M 192 18 L 200 8" stroke="${p.trim}" stroke-width="3" stroke-linecap="round"/><circle cx="201" cy="7" r="4" fill="${p.glow}"/><g fill="none" stroke="${withAlpha(p.trim, 0.7)}" stroke-width="2.2" stroke-linecap="round"><path d="M 206 12 Q 216 16 218 28"/><path d="M 212 5 Q 228 12 230 28"/></g></g>`;
    case 'fin':
      return `<g><path d="M 96 66 L 118 24 L 138 28 L 142 68 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M 112 30 L 122 64" stroke="${p.trim}" stroke-width="4" stroke-linecap="round"/></g>`;
    case 'ring':
      return `<g fill="none"><ellipse cx="130" cy="92" rx="104" ry="30" stroke="${withAlpha(p.trim, 0.7)}" stroke-width="5" transform="rotate(-12 130 92)"/><ellipse cx="130" cy="92" rx="114" ry="34" stroke="${withAlpha(p.glow, 0.35)}" stroke-width="2" transform="rotate(-12 130 92)"/></g>`;
    case 'lantern':
      return `<g><path d="M 62 112 L 62 134" stroke="${p.trim}" stroke-width="3"/><circle cx="62" cy="146" r="25" fill="${withAlpha(p.glow, 0.22)}"/><rect x="54" y="132" width="16" height="24" rx="6" fill="${p.trim}" stroke="${shadeHex(p.trim, -30)}" stroke-width="2"/><circle cx="62" cy="148" r="6" fill="#fff6c4"/><circle cx="62" cy="156" r="3" fill="${p.glow}"/></g>`;
    case 'garden':
      return `<g><path d="M 146 60 Q 156 34 166 60 Z" fill="${p.hull1}" stroke="${p.trim}" stroke-width="2"/><ellipse cx="176" cy="50" rx="24" ry="20" fill="${withAlpha('#c7ffef', 0.28)}" stroke="${p.trim}" stroke-width="3"/><path d="M 164 58 Q 166 44 172 52 Q 176 38 184 52 Q 190 44 194 58 Z" fill="#70d67b"/><circle cx="176" cy="47" r="4" fill="#ff9ec4"/><circle cx="188" cy="53" r="3" fill="#ffe066"/></g>`;
    case 'booster':
      return `<g><rect x="26" y="84" width="20" height="44" rx="9" fill="${p.hull2}" stroke="${p.trim}" stroke-width="2.6"/><rect x="232" y="84" width="20" height="44" rx="9" fill="${p.hull2}" stroke="${p.trim}" stroke-width="2.6"/><path class="ship-flame" d="M 28 128 Q 36 154 36 128 Z" fill="${p.flame}"/><path class="ship-flame ship-flame-2" d="M 230 128 Q 238 154 238 128 Z" fill="${p.flame}"/></g>`;
    case 'library':
      return `<g><rect x="150" y="30" width="52" height="36" rx="8" fill="${withAlpha('#d9f2ff', 0.35)}" stroke="${p.trim}" stroke-width="3"/><g>${[0, 1, 2, 3].map((i) => `<rect x="${157 + i * 10}" y="${36 + (i % 2) * 4}" width="7" height="24" rx="1.5" fill="${['#ff8fa3', '#ffd166', '#7cf7d4', '#b58cff'][i]}"/>`).join('')}</g><path d="M 176 30 V 66" stroke="${p.trim}" stroke-width="2.4"/></g>`;
    case 'flag':
      return `<g><path d="M 58 84 L 58 22" stroke="${p.trim}" stroke-width="3.4" stroke-linecap="round"/><path class="ship-flag" d="M 60 24 Q 84 18 106 26 Q 86 34 60 32 Z" fill="${p.trim}" stroke="${shadeHex(p.trim, -24)}" stroke-width="2"/><circle cx="58" cy="20" r="4" fill="${p.glow}"/></g>`;
    case 'kite': {
      const gid = uid('kite');
      return `<g><path d="M 206 72 Q 224 38 236 20" fill="none" stroke="${withAlpha(p.trim, 0.8)}" stroke-width="2" stroke-dasharray="4 4"/><g transform="translate(236 18) rotate(18)"><polygon points="0,-24 17,0 0,24 -17,0" fill="${p.hull1}" stroke="${p.trim}" stroke-width="2.6"/><path d="M 0 -24 L 0 24 M -17 0 L 17 0" stroke="${withAlpha('#ffffff', 0.6)}" stroke-width="1.8"/><path d="M 0 24 Q 10 36 2 42 Q -8 46 0 52" fill="none" stroke="${p.trim}" stroke-width="2.2"/></g></g>`;
    }
    case 'cactus':
      return `<g><ellipse cx="152" cy="62" rx="13" ry="5" fill="#c56b4a"/><rect x="146" y="42" width="12" height="19" rx="6" fill="#62c774" stroke="#2e7b43" stroke-width="2"/><path d="M 152 52 Q 140 50 141 42 M 152 50 Q 163 49 163 43" stroke="#2e7b43" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="152" cy="40" r="3" fill="#ff9ec4"/></g>`;
    case 'sail':
      return `<g><path d="M 166 56 L 166 12" stroke="${p.trim}" stroke-width="3.4" stroke-linecap="round"/><path d="M 168 14 Q 212 -4 250 26 Q 210 30 168 52 Z" fill="${withAlpha(p.hull1, 0.58)}" stroke="${p.trim}" stroke-width="2.8" stroke-linejoin="round"/><path d="M 190 14 L 178 40 M 212 16 L 198 34 M 232 22 L 214 30" stroke="${withAlpha(p.trim, 0.75)}" stroke-width="2"/><circle cx="166" cy="11" r="4" fill="${p.glow}"/></g>`;
    case 'lights': {
      const bulbs = [[82, 60, '#ffd166'], [108, 44, '#ff8fa3'], [138, 36, '#7cf7d4'], [168, 39, '#ffd166'], [196, 50, '#b58cff']];
      return `<g><path d="M 58 76 Q 128 22 226 66" fill="none" stroke="${p.hull2}" stroke-width="2.6" stroke-linecap="round"/>${bulbs.map(([x, y, col]) => `<circle cx="${x}" cy="${y + 7}" r="11" fill="${withAlpha(col, 0.24)}"/><circle cx="${x}" cy="${y + 7}" r="5" fill="${col}" stroke="${shadeHex(col, -25)}" stroke-width="1.4"/>`).join('')}</g>`;
    }
    default:
      return '';
  }
}

/**
 * Render the player's ship. ship = { hull, paint, part }
 */
export function renderShip(ship = {}, { size = 220, className = '', decorative = false } = {}) {
  const s = { hull: ship.hull || 'saucer', paint: ship.paint || 'aurora', part: ship.part || null };
  const p = paintOf(s);
  const gid = uid('ship');
  const gid2 = uid('shipw');
  const flame = `<g class="ship-flames"><path class="ship-flame" d="M 24 94 Q 4 100 24 106 Q 12 100 24 94 Z" fill="${p.flame}" opacity="0.95"/><path class="ship-flame ship-flame-2" d="M 24 88 Q 8 94 24 100 Z" fill="#fff3c4" opacity="0.75"/></g>`;
  let hull = '';
  let windows = '';
  let base = '';
  switch (s.hull) {
    case 'capsule':
      base = `<g>${flame}<path d="M 36 92 C 36 66 72 56 110 56 L 196 56 C 232 56 246 72 246 92 C 246 112 232 128 196 128 L 110 128 C 72 128 36 118 36 92 Z" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4"/><path d="M 196 56 Q 228 62 230 92 Q 228 122 196 128 Z" fill="${withAlpha(p.hull1, 0.55)}" stroke="${p.trim}" stroke-width="2.4"/><path d="M 96 56 L 80 34 L 126 56 Z M 96 128 L 80 150 L 126 128 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><rect x="42" y="84" width="198" height="9" rx="4.5" fill="${withAlpha(p.trim, 0.75)}"/></g>`;
      windows = `<circle cx="176" cy="92" r="18" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3.4"/><circle cx="150" cy="92" r="10" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="2.6"/>`;
      break;
    case 'cruiser':
      base = `<g>${flame}<path d="M 28 96 L 74 74 L 190 66 L 248 90 L 212 100 L 214 118 L 176 124 L 96 126 L 58 112 Z" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4" stroke-linejoin="round"/><path d="M 122 120 L 106 148 L 160 122 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M 76 74 L 98 54 L 140 66 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M 64 78 L 160 70" stroke="${withAlpha(p.trim, 0.85)}" stroke-width="4" stroke-linecap="round"/></g>`;
      windows = `<path d="M 150 76 Q 180 72 206 84 L 190 96 L 150 96 Z" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3"/><circle cx="96" cy="86" r="6" fill="${p.glow}" opacity="0.85"/>`;
      break;
    case 'tug':
      base = `<g>${flame}<rect x="44" y="64" width="142" height="68" rx="24" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4"/><rect x="150" y="42" width="56" height="52" rx="16" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3.2"/><rect x="28" y="74" width="26" height="48" rx="9" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3"/><rect x="30" y="62" width="20" height="24" rx="6" fill="${shadeHex(p.trim, -12)}" stroke="${p.trim}" stroke-width="2.4"/><path d="M 46 132 L 46 144 L 84 144 L 84 132 M 132 132 L 132 144 L 170 144 L 170 132" fill="none" stroke="${p.hull2}" stroke-width="7" stroke-linecap="round"/></g>`;
      windows = `<rect x="164" y="54" width="30" height="22" rx="9" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3"/><circle cx="76" cy="94" r="10" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="2.6"/>`;
      break;
    case 'crescent':
      base = `<g>${flame}<path d="M 44 88 C 52 44 142 30 202 62 C 164 64 128 76 112 98 C 134 116 174 120 214 112 C 150 146 58 126 44 88 Z" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4"/><path d="M 92 60 C 130 56 164 58 202 62" fill="none" stroke="${withAlpha(p.trim, 0.7)}" stroke-width="3" stroke-linecap="round"/><path d="M 64 100 Q 104 128 166 126" fill="none" stroke="${withAlpha(p.hull2, 0.7)}" stroke-width="4" stroke-linecap="round"/></g>`;
      windows = `<circle cx="138" cy="96" r="16" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3.4"/><circle cx="172" cy="98" r="9" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="2.6"/>`;
      break;
    case 'jelly':
      base = `<g>${flame}<path d="M 52 108 C 52 50 108 34 142 34 C 186 34 220 62 220 108 Z" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4"/><path d="M 62 106 Q 76 140 98 114 Q 118 144 140 114 Q 160 142 182 112 Q 198 134 212 106 Z" fill="${withAlpha(p.glow, 0.42)}" stroke="${withAlpha(p.glow, 0.85)}" stroke-width="3"/><g fill="${withAlpha(p.trim, 0.6)}"><circle cx="94" cy="70" r="7"/><circle cx="140" cy="56" r="9"/><circle cx="182" cy="76" r="6"/></g></g>`;
      windows = `<ellipse cx="142" cy="88" rx="26" ry="15" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3.2"/><circle cx="114" cy="96" r="7" fill="${p.glow}" opacity="0.9"/>`;
      break;
    case 'dart':
      base = `<g>${flame}<path d="M 24 96 L 106 78 L 220 80 L 260 94 L 222 102 L 182 124 L 118 124 L 74 110 Z" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.4" stroke-linejoin="round"/><path d="M 92 80 L 120 42 L 146 80 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M 102 124 L 126 150 L 150 122 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3" stroke-linejoin="round"/><path d="M 64 90 L 200 84" stroke="${withAlpha(p.trim, 0.85)}" stroke-width="4" stroke-linecap="round"/><path d="M 196 80 L 260 94" stroke="${p.glow}" stroke-width="3" stroke-linecap="round"/></g>`;
      windows = `<path d="M 132 84 Q 164 76 192 86 L 178 100 L 138 100 Z" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3"/><circle cx="92" cy="92" r="6" fill="${p.glow}" opacity="0.9"/>`;
      break;
    case 'bubble':
      base = `<g>${flame}<circle cx="136" cy="88" r="62" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.6"/><path d="M 88 76 Q 116 26 166 40 Q 190 50 196 78" fill="${withAlpha(p.hull1, 0.45)}" stroke="${p.trim}" stroke-width="2.6"/><ellipse cx="136" cy="132" rx="56" ry="17" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3.2"/><g fill="${p.trim}"><circle cx="58" cy="132" r="7"/><circle cx="92" cy="145" r="5"/><circle cx="180" cy="145" r="5"/><circle cx="214" cy="132" r="7"/><circle cx="136" cy="150" r="4"/></g><path d="M 88 104 Q 136 122 184 104" fill="none" stroke="${withAlpha(p.trim, 0.6)}" stroke-width="3"/></g>`;
      windows = `<circle cx="136" cy="78" r="25" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3.4"/><path d="M 120 72 Q 132 65 146 70" fill="none" stroke="#ffffff" stroke-width="2.8" opacity="0.7" stroke-linecap="round"/><circle cx="136" cy="108" r="7" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="2.4"/>`;
      break;
    case 'saucer':
    default:
      base = `<g>${flame}<ellipse cx="130" cy="98" rx="104" ry="34" fill="url(#${gid})" stroke="${p.trim}" stroke-width="3.6"/><path d="M 78 82 C 84 50 108 42 130 42 C 152 42 176 50 182 82 Z" fill="${p.hull2}" stroke="${p.trim}" stroke-width="3.4"/><ellipse cx="130" cy="104" rx="80" ry="13" fill="none" stroke="${withAlpha(p.trim, 0.7)}" stroke-width="3"/><g fill="${p.glow}"><circle cx="62" cy="102" r="5"/><circle cx="94" cy="114" r="4"/><circle cx="166" cy="114" r="4"/><circle cx="198" cy="102" r="5"/></g><path d="M 38 98 Q 130 120 222 98" fill="none" stroke="${withAlpha(p.hull1, 0.55)}" stroke-width="2.4"/></g>`;
      windows = `<ellipse cx="130" cy="68" rx="24" ry="15" fill="url(#${gid2})" stroke="${p.trim}" stroke-width="3.2"/><path d="M 114 62 Q 124 56 136 60" fill="none" stroke="#ffffff" stroke-width="2.6" opacity="0.7" stroke-linecap="round"/>`;
  }
  const part = renderShipPart(s.part, s, p);
  const rings = s.part === 'ring' ? part : '';
  const rest = s.part === 'ring' ? '' : part;
  const aria = decorative ? 'aria-hidden="true"' : `role="img" aria-label="Custom starship painted ${esc(s.paint)}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" width="${size}" height="${Math.round(size * (180 / 280))}" class="ship-svg ${esc(className)}" ${aria}>
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.hull1}"/><stop offset="55%" stop-color="${mixHex(p.hull1, p.hull2, 0.55)}"/><stop offset="100%" stop-color="${p.hull2}"/></linearGradient>
      <radialGradient id="${gid2}" cx="35%" cy="30%" r="80%"><stop offset="0%" stop-color="#ffffff"/><stop offset="40%" stop-color="${p.window}"/><stop offset="100%" stop-color="${p.glow}"/></radialGradient>
    </defs>
    <ellipse cx="136" cy="158" rx="92" ry="11" fill="#04040f" opacity="0.3"/>
    ${rings}
    ${base}
    ${windows}
    ${rest}
  </svg>`;
}

// ---------------------------------------------------------------------------
// Planet SVG
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function renderPlanet(planet, { size = 160, className = '', decorative = true } = {}) {
  const p = (planet && planet.palette) || { skyTop: '#0b2438', skyBottom: '#1d5c63', accent: '#f6b45c', accent2: '#7cd9c4', ground: '#12343b', glow: '#ffd27a' };
  const rng = mulberry32(hashString((planet && planet.id) || planet?.name || 'planet'));
  const gid = uid('planet');
  const glowId = uid('pglow');
  const clipId = uid('pclip');
  const ringRot = -16 + Math.floor(rng() * 14) - 7;
  let surface = '';
  const blobCount = 6 + Math.floor(rng() * 3);
  for (let i = 0; i < blobCount; i++) {
    const cx = 34 + rng() * 152;
    const cy = 42 + rng() * 136;
    const rx = 12 + rng() * 30;
    const ry = 7 + rng() * 17;
    const rot = Math.round(rng() * 180);
    const col = i % 3 === 0 ? p.accent2 : i % 3 === 1 ? p.accent : mixHex(p.accent, p.accent2, rng());
    surface += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${col}" opacity="${(0.18 + rng() * 0.28).toFixed(2)}" transform="rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
  }
  const bands = `<g opacity="0.25">${[0, 1, 2].map((i) => `<path d="M 24 ${72 + i * 36} Q 110 ${58 + i * 36} 196 ${76 + i * 36}" fill="none" stroke="${i % 2 ? p.glow : p.accent}" stroke-width="${5 + i * 2}" stroke-linecap="round"/>`).join('')}</g>`;
  const ring = `<g transform="rotate(${ringRot} 110 110)"><ellipse cx="110" cy="110" rx="102" ry="25" fill="none" stroke="${withAlpha(p.accent, 0.55)}" stroke-width="4"/><ellipse cx="110" cy="110" rx="93" ry="21" fill="none" stroke="${withAlpha(p.glow, 0.4)}" stroke-width="2" stroke-dasharray="12 8"/></g>`;
  const frontArc = `<path d="M 15 104 A 102 25 0 0 0 205 116" transform="rotate(${ringRot} 110 110)" fill="none" stroke="${withAlpha(p.accent, 0.82)}" stroke-width="4.5" stroke-linecap="round"/>`;
  const aria = decorative ? 'aria-hidden="true"' : `role="img" aria-label="Planet ${esc(planet?.name || '')}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="${size}" height="${size}" class="planet-svg ${esc(className)}" ${aria}>
    <defs>
      <radialGradient id="${glowId}"><stop offset="0%" stop-color="${withAlpha(p.glow, 0.5)}"/><stop offset="55%" stop-color="${withAlpha(p.accent, 0.18)}"/><stop offset="100%" stop-color="${withAlpha(p.glow, 0)}"/></radialGradient>
      <radialGradient id="${gid}" cx="34%" cy="28%" r="80%"><stop offset="0%" stop-color="${shadeHex(p.glow, 18)}"/><stop offset="32%" stop-color="${p.accent2}"/><stop offset="68%" stop-color="${p.skyBottom}"/><stop offset="100%" stop-color="${shadeHex(p.skyTop, -12)}"/></radialGradient>
      <clipPath id="${clipId}"><circle cx="110" cy="110" r="76"/></clipPath>
    </defs>
    <circle cx="110" cy="110" r="104" fill="url(#${glowId})"/>
    ${ring}
    <circle cx="110" cy="110" r="76" fill="url(#${gid})"/>
    <g clip-path="url(#${clipId})">${surface}${bands}<ellipse cx="80" cy="72" rx="54" ry="28" fill="${withAlpha('#ffffff', 0.12)}" transform="rotate(-28 80 72)"/><ellipse cx="150" cy="165" rx="64" ry="30" fill="${withAlpha('#050510', 0.28)}"/></g>
    <circle cx="110" cy="110" r="76" fill="none" stroke="${withAlpha('#ffffff', 0.3)}" stroke-width="2.4"/>
    ${frontArc}
    <g fill="#ffffff"><circle cx="26" cy="44" r="1.8" opacity="0.8"/><circle cx="196" cy="52" r="1.4" opacity="0.65"/><circle cx="188" cy="170" r="1.8" opacity="0.7"/><circle cx="38" cy="160" r="1.2" opacity="0.55"/></g>
  </svg>`;
}

export function renderLeaderPortrait(planet, opts = {}) {
  const portrait = (planet && planet.leader && planet.leader.portrait) || {};
  return renderCreature(portrait, opts);
}

export function renderClientPortrait(client, opts = {}) {
  return renderCreature((client && client.portrait) || {}, opts);
}

// ---------------------------------------------------------------------------
// Canvas 2D parallax starfield
// ---------------------------------------------------------------------------

/**
 * Create a parallax starfield on a canvas. Returns controls.
 * opts: { reducedMotion?: boolean, palette?: planet.palette | null, density?: number }
 */
export function createStarfield(canvas, { reducedMotion = false, palette = null, density = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let shooting = null;
  let raf = null;
  let running = false;
  let destroyed = false;
  let lastTime = 0;
  let time = 0;
  let target = { x: 0, y: 0 };
  let pointer = { x: 0, y: 0 };
  let reduce = reducedMotion;
  let currentPalette = palette;

  const layerColors = () => ({
    far: '#ffffff',
    mid: currentPalette ? currentPalette.accent2 || '#bfe8ff' : '#bfe8ff',
    near: currentPalette ? currentPalette.accent || '#ffe4a8' : '#ffe4a8',
    glow: currentPalette ? currentPalette.glow || '#ffffff' : '#ffffff'
  });

  function seed() {
    const area = Math.max(1, width * height);
    const count = Math.round(Math.max(70, Math.min(320, (area / 6200) * density)));
    stars = [];
    const rng = mulberry32(987654 + Math.floor(area % 100000));
    for (let i = 0; i < count; i++) {
      const r = rng();
      const layer = r < 0.55 ? 0 : r < 0.87 ? 1 : 2;
      stars.push({
        x: rng() * width,
        y: rng() * height,
        layer,
        depth: layer === 0 ? 0.2 : layer === 1 ? 0.5 : 1,
        r: layer === 0 ? 0.5 + rng() * 0.7 : layer === 1 ? 0.9 + rng() * 1.0 : 1.3 + rng() * 1.5,
        phase: rng() * Math.PI * 2,
        speed: 0.4 + rng() * 1.3,
        baseAlpha: layer === 0 ? 0.35 + rng() * 0.35 : layer === 1 ? 0.55 + rng() * 0.3 : 0.8 + rng() * 0.2
      });
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width || canvas.clientWidth || window.innerWidth || 800);
    height = Math.max(1, rect.height || canvas.clientHeight || window.innerHeight || 600);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    draw(time, true);
  }

  function spawnShooting() {
    const startX = Math.random() * width * 0.7;
    const startY = Math.random() * height * 0.35;
    shooting = { x: startX, y: startY, vx: 190 + Math.random() * 180, vy: 55 + Math.random() * 50, life: 1 };
  }

  function draw(t, force = false) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    // gentle drift of the layers even without pointer movement
    const px = pointer.x * 16;
    const py = pointer.y * 10;
    const colors = layerColors();
    const cols = [colors.far, colors.mid, colors.near];
    for (const s of stars) {
      const ox = (s.x + px * s.depth + Math.sin(t * 0.02 + s.phase) * 3 * s.depth) % width;
      const oy = (s.y + py * s.depth) % height;
      const x = ox < 0 ? ox + width : ox;
      const y = oy < 0 ? oy + height : oy;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 0.0012 * s.speed + s.phase);
      const alpha = reduce ? s.baseAlpha : Math.min(1, s.baseAlpha * twinkle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cols[s.layer];
      if (s.layer === 2) {
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.28;
        ctx.beginPath();
        ctx.arc(x, y, s.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!reduce) {
      if (!shooting && Math.random() < 0.0035) spawnShooting();
      if (shooting) {
        shooting.x += shooting.vx * 0.016;
        shooting.y += shooting.vy * 0.016;
        shooting.life -= 0.016;
        ctx.strokeStyle = withAlpha(colors.glow, Math.max(0, shooting.life) * 0.8);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y);
        ctx.lineTo(shooting.x - shooting.vx * 0.12, shooting.y - shooting.vy * 0.12);
        ctx.stroke();
        if (shooting.life <= 0 || shooting.x > width + 60 || shooting.y > height + 60) shooting = null;
      }
      drawSatellite(t, colors, px, py);
    }
  }

  function drawSatellite(t, colors, px, py) {
    // A tiny distant ship drifting across the background for depth.
    const period = 55000;
    const progress = (t % period) / period;
    const x = width * 1.08 - progress * width * 1.16;
    const y = height * 0.2 + Math.sin(progress * 6.28) * height * 0.04;
    const bob = Math.sin(t * 0.001) * 2;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(x + px * 0.65, y + bob + py * 0.65);
    ctx.rotate(-0.35);
    ctx.fillStyle = colors.mid;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.glow;
    ctx.beginPath();
    ctx.arc(1, -1.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = colors.near;
    ctx.beginPath();
    ctx.ellipse(-14, 0, 9, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function loop(now) {
    if (!running || destroyed) return;
    const dt = Math.min(60, now - (lastTime || now));
    lastTime = now;
    time += dt;
    pointer.x += (target.x - pointer.x) * 0.045;
    pointer.y += (target.y - pointer.y) * 0.045;
    draw(time);
    raf = requestAnimationFrame(loop);
  }

  function onPointerMove(e) {
    target.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    target.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  }

  function onResize() {
    resize();
  }

  function start() {
    if (running || destroyed) return;
    running = true;
    lastTime = 0;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => resize());
      ro.observe(canvas);
    }
    resize();
    if (reduce) {
      draw(0, true);
    } else {
      raf = requestAnimationFrame(loop);
    }
  }

  let ro = null;

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    if (ro) {
      ro.disconnect();
      ro = null;
    }
  }

  function destroy() {
    destroyed = true;
    stop();
  }

  function setReducedMotion(value) {
    reduce = Boolean(value);
    if (reduce) {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      draw(0, true);
    } else if (running && !raf) {
      lastTime = 0;
      raf = requestAnimationFrame(loop);
    }
  }

  function setPalette(p) {
    currentPalette = p || null;
    draw(time, true);
  }

  return { start, stop, destroy, resize, setPalette, setReducedMotion };
}
