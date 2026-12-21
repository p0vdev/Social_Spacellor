// "Let me do this for you" — the long-nosed borzoi overlay.
// Draws an original SVG sighthound, plays the WebAudio borzoi melody, then runs onDone().

import { playBorzoiTrack, stopBorzoiTrack, unlockAudio } from './audio.js';
import { t } from './i18n.js';

const BORZOI_SVG = () => `
<svg viewBox="0 0 620 310" class="borzoi-svg" role="img" aria-label="${t('A long-nosed borzoi dog in a little scarf, running in to help')}">
  <defs>
    <linearGradient id="borzoiCoat" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#fffaf2"/><stop offset="60%" stop-color="#f6ead9"/><stop offset="100%" stop-color="#e7d2bc"/>
    </linearGradient>
    <linearGradient id="borzoiPatch" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#b9a9a0"/><stop offset="100%" stop-color="#8a7974"/>
    </linearGradient>
    <clipPath id="borzoiBodyClip">
      <path d="M 116 142 C 138 100 192 94 228 114 C 262 94 300 104 316 138 C 322 162 292 186 246 184 C 198 192 150 180 126 164 C 104 154 104 150 116 142 Z"/>
    </clipPath>
  </defs>

  <!-- speed puffs behind -->
  <g class="borzoi-puffs" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.65">
    <path d="M 16 152 H 64" class="puff puff-a"/><path d="M 0 178 H 42" class="puff puff-b"/><path d="M 24 126 H 52" class="puff puff-c"/>
  </g>

  <!-- feathered tail -->
  <g class="borzoi-tail">
    <path d="M 128 138 C 96 124 74 92 44 92 C 64 104 72 116 78 126 C 60 118 44 118 28 122 C 58 128 78 142 104 158 C 112 160 124 150 128 138 Z" fill="#f6ead9" stroke="#bda892" stroke-width="3" stroke-linejoin="round"/>
    <path d="M 104 142 C 82 132 68 118 54 108 M 96 148 C 78 140 62 134 46 130" fill="none" stroke="#d8c3ad" stroke-width="3" stroke-linecap="round"/>
  </g>

  <!-- far legs -->
  <g class="leg leg-back-b">
    <path d="M 160 174 C 148 196 158 210 144 232 C 138 244 140 254 146 264 L 166 264 C 162 252 164 242 172 228 C 184 208 180 190 176 176 Z" fill="#e7d2bc" stroke="#bda892" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="158" cy="266" rx="17" ry="7" fill="#f6ead9" stroke="#bda892" stroke-width="3"/>
  </g>
  <g class="leg leg-front-b">
    <path d="M 266 172 C 258 194 268 208 258 230 C 252 244 256 254 264 264 L 284 264 C 278 252 278 240 286 226 C 298 206 294 188 288 172 Z" fill="#e7d2bc" stroke="#bda892" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="276" cy="266" rx="17" ry="7" fill="#f6ead9" stroke="#bda892" stroke-width="3"/>
  </g>

  <!-- body -->
  <path d="M 116 142 C 138 100 192 94 228 114 C 262 94 300 104 316 138 C 322 162 292 186 246 184 C 198 192 150 180 126 164 C 104 154 104 150 116 142 Z" fill="url(#borzoiCoat)" stroke="#bda892" stroke-width="3.4"/>
  <g clip-path="url(#borzoiBodyClip)">
    <ellipse cx="176" cy="128" rx="38" ry="26" fill="url(#borzoiPatch)" opacity="0.85" transform="rotate(-12 176 128)"/>
    <ellipse cx="280" cy="132" rx="25" ry="20" fill="url(#borzoiPatch)" opacity="0.75" transform="rotate(12 280 132)"/>
    <path d="M 124 154 C 170 176 260 176 314 150" fill="none" stroke="#d7c2ad" stroke-width="2.5" opacity="0.6"/>
  </g>
  <!-- chest ruff -->
  <path d="M 302 142 C 318 152 314 172 296 184 C 300 170 290 160 278 158 C 288 150 296 144 302 142 Z" fill="#fffaf2" stroke="#bda892" stroke-width="2.6"/>

  <!-- near legs -->
  <g class="leg leg-back-a">
    <path d="M 132 156 C 120 180 128 196 114 220 C 106 236 110 250 116 264 L 136 264 C 130 250 134 236 142 222 C 154 198 152 176 148 158 Z" fill="#f6ead9" stroke="#bda892" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="128" cy="267" rx="17" ry="7" fill="#fffaf2" stroke="#bda892" stroke-width="3"/>
  </g>
  <g class="leg leg-front-a">
    <path d="M 286 168 C 282 190 292 206 288 226 C 284 242 288 252 296 264 L 316 264 C 308 250 306 238 310 224 C 318 202 310 184 304 166 Z" fill="#f6ead9" stroke="#bda892" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="308" cy="267" rx="17" ry="7" fill="#fffaf2" stroke="#bda892" stroke-width="3"/>
  </g>

  <!-- neck + head (the magnificent long nose) -->
  <g class="borzoi-head">
    <path d="M 278 140 C 286 112 306 88 334 82 C 352 78 368 88 372 102 C 402 100 470 105 540 120 C 574 127 592 136 592 145 C 580 157 506 151 440 143 C 412 139 384 140 364 138 C 348 146 326 148 306 146 Z" fill="url(#borzoiCoat)" stroke="#bda892" stroke-width="3.4" stroke-linejoin="round"/>
    <!-- the magnificently long snout: shading + top patch -->
    <path d="M 372 100 C 416 100 496 109 552 124 C 512 128 430 122 366 114 Z" fill="url(#borzoiPatch)" opacity="0.75"/>
    <path d="M 330 84 C 344 82 356 88 360 98 C 346 100 334 98 324 108 Z" fill="url(#borzoiPatch)" opacity="0.6"/>
    <path d="M 416 114 Q 470 118 536 132" fill="none" stroke="#d8c3ad" stroke-width="2.6" stroke-linecap="round" opacity="0.7"/>
    <!-- extra-long nose at the very tip -->
    <ellipse cx="588" cy="139" rx="14" ry="11" fill="#2c2530"/>
    <ellipse cx="584" cy="135" rx="4.4" ry="2.8" fill="#8a7d8f" transform="rotate(-20 584 135)"/>
    <!-- goofy mouth + tongue -->
    <path d="M 584 151 C 554 162 514 159 486 148" fill="none" stroke="#5a4757" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M 498 150 C 492 168 508 178 518 165 C 525 157 522 149 517 146 Z" fill="#ff8fa3" stroke="#c95b79" stroke-width="2.5" stroke-linejoin="round"/>
    <!-- big wonky eye -->
    <circle cx="364" cy="108" r="12.5" fill="#fff" stroke="#3d3142" stroke-width="3"/>
    <circle cx="369" cy="108" r="5.8" fill="#3d3142"/>
    <circle cx="371" cy="105" r="2" fill="#fff"/>
    <path d="M 350 94 Q 362 86 376 94" fill="none" stroke="#6c5a62" stroke-width="3.2" stroke-linecap="round"/>
    <!-- rose ear -->
    <path d="M 330 86 C 318 70 310 68 302 72 C 306 84 314 94 328 98 Z" fill="#b9a9a0" stroke="#7d6d69" stroke-width="3" stroke-linejoin="round"/>
    <path d="M 316 79 C 316 85 320 90 326 93" fill="none" stroke="#7d6d69" stroke-width="2.4" stroke-linecap="round"/>

    <!-- tiny spacellor scarf & satchel strap -->
    <path d="M 300 124 C 316 134 336 138 356 136 L 352 152 C 332 154 312 150 296 140 Z" fill="#2fb7a6" stroke="#146b62" stroke-width="3"/>
    <path d="M 306 138 C 320 158 318 180 304 196 L 288 186 C 300 170 300 152 292 138 Z" fill="#3ed0bd" stroke="#146b62" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="303" cy="165" r="4" fill="#ffd166" stroke="#a67516" stroke-width="1.6"/>
    <path d="M 318 130 C 338 134 356 134 368 131" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-dasharray="2 5" stroke-linecap="round"/>
  </g>

  <!-- satchel on shoulder -->
  <g class="borzoi-satchel">
    <path d="M 286 114 C 260 120 236 136 218 160" fill="none" stroke="#1e7f76" stroke-width="6" stroke-linecap="round"/>
    <rect x="186" y="146" width="54" height="42" rx="11" fill="#2fb7a6" stroke="#146b62" stroke-width="3.2" transform="rotate(8 213 167)"/>
    <path d="M 194 158 Q 216 168 238 160" fill="none" stroke="#146b62" stroke-width="2.8"/>
    <circle cx="218" cy="168" r="5" fill="#ffd166" stroke="#146b62" stroke-width="2"/>
    <path d="M 206 178 h 24" stroke="#bff8ef" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
  </g>
</svg>`;

let activeFinish = null;

/**
 * Run the borzoi overlay: melody + animation, then call onDone.
 * Clicking/tapping the overlay after 500 ms lets the borzoi finish early.
 */
export function runBorzoi(onDone = () => {}) {
  if (activeFinish) {
    // If already running, finish the previous immediately to avoid stuck overlays.
    activeFinish();
  }
  unlockAudio();
  const layer = document.createElement('div');
  layer.className = 'borzoi-layer';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', t('Let me do this for you'));
  layer.innerHTML = `
    <div class="borzoi-sky">
      <div class="borzoi-stars"></div>
      <div class="borzoi-caption">
        <span class="borzoi-kicker">${t('A long-nosed borzoi has arrived')}</span>
        <h2 class="borzoi-title">“${t('Let me do this for you!')}”</h2>
        <p class="borzoi-sub">${t('He is already doing it. He is trying his best.')}</p>
      </div>
      <div class="borzoi-track">
        <div class="borzoi-ground"></div>
        <div class="borzoi-runner">
          <div class="borzoi-bob">${BORZOI_SVG()}</div>
        </div>
        <div class="borzoi-dust"><span></span><span></span><span></span><span></span><span></span></div>
      </div>
      <div class="borzoi-foot">
        <span class="borzoi-badge">${t('Professional good boy · task in progress')}</span>
        <button type="button" class="btn btn-ghost btn-small borzoi-fast">${t('Let him finish')}</button>
      </div>
    </div>`;
  document.body.appendChild(layer);
  let finished = false;
  let timer = null;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (timer) clearTimeout(timer);
    activeFinish = null;
    stopBorzoiTrack();
    layer.classList.add('borzoi-leaving');
    setTimeout(() => {
      layer.remove();
      onDone();
    }, 300);
  };
  activeFinish = finish;
  layer.addEventListener('click', (e) => {
    if (e.target.closest('.borzoi-fast')) {
      finish();
      return;
    }
    // click anywhere after half a second lets him finish
    if (performance.now() - start > 450) finish();
  });
  const start = performance.now();
  // The user-supplied meme track plays from its start; the overlay stays for a fun-sized ~6.6 s snippet and fades out.
  let ms = 6900;
  try {
    const audio = playBorzoiTrack();
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0 && audio.duration < 7) ms = Math.max(3000, Math.round(audio.duration * 1000) + 800);
  } catch (_e) {
    ms = 5000;
  }
  timer = setTimeout(finish, ms);
}

export function isBorzoiRunning() {
  return Boolean(activeFinish);
}
