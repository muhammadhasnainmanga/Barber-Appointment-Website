import { fetchWithCache } from "../../general/js/fetchWithCache.js";

function renderGalleryState({
  title = 'No cuts uploaded yet',
  message = 'Come back soon for fresh fades, tapers, and trims.',
  showRetry = false,
  retryHandler = null
} = {}) {
  const target = document.getElementById('cardStack');
  if (!target) return;

  target.style.height = '260px';
  target.setAttribute('aria-busy', 'false');
  target.innerHTML = `
    <div class="services-empty-state">
      <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <p>${title}</p>
      ${message ? `<span class="services-empty-message">${message}</span>` : ''}
      ${showRetry ? `<button type="button" class="btn btn-primary" id="retryGalleryBtn">Try Again</button>` : ''}
    </div>
  `;

  if (showRetry && typeof retryHandler === 'function') {
    const retryBtn = document.getElementById('retryGalleryBtn');
    retryBtn?.addEventListener('click', retryHandler);
  }
}

async function getSlides() {
  try {
    const {data: Gallery} = await fetchWithCache(
      'cached_gallery',
      window.apiUrl('/api/v1/user-gallery/get-all'),
      { method: 'GET', headers: { 'Content-Type': 'application/json' },}
    );

    if (!Array.isArray(Gallery)) return { slides: [], failed: true };

    if (Gallery.length === 0) return { slides: [], failed: false };

    const normalizedSlides = Gallery.map((item) => ({
      src: item.image_url || item.imageUrl || item.src || '',
      label: item.label || 'Barber cut'
    }));

    return { slides: normalizedSlides, failed: false };
  } catch (error) {
    console.error('Gallery fetch failed:', error);
    return { slides: [], failed: true };
  }
}

function initCardStack(containerId, items) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.style.height = '505.56px';
  container.setAttribute('aria-busy', 'false');

  let deck = [...items];
  let activeCard = null;
  let dragging = false;
  let justSwiped = false;
  let startX = 0;
  let deltaX = 0;

  const VISIBLE_COUNT = 6; // only render the top few — the rest stay queued in `deck`
// 🔧 TWEAK THE FAN SPACING/BLUR HERE
const FAN_STEP_X    = 20;
const FAN_STEP_ROT  = 5;
const FADE_STEP     = 0.24;
const BLUR_STEP     = 0.6;   // 🔧 pehle 1.4 tha, ab kam + suitable
const SCALE_STEP    = 0.035;

function normalizeGalleryImageUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    if (url.hostname === 'res.cloudinary.com' && ['http:', 'https:'].includes(url.protocol)) {
      // Cloudinary's upload response currently saves `url` (HTTP) in Neon.
      // Use HTTPS so the browser can display it on the HTTPS Cloudflare site.
      url.protocol = 'https:';
      return url.href;
    }
    if (url.origin === window.location.origin && url.pathname.startsWith('/assets/cuts_image/')) {
      return url.href;
    }
  } catch {}
  return '';
}

function render() {
  container.innerHTML = '';
  deck.slice(0, VISIBLE_COUNT).forEach((item, i) => {
    const imageUrl = normalizeGalleryImageUrl(item.src);

    const card = document.createElement('div');
    card.className = 'stack-card' + (i === 0 ? ' is-front' : '');

    if (i === 0) {
      card.style.setProperty('--tx', '0px');
      card.style.setProperty('--ty', '0px');
      card.style.setProperty('--rot', '0deg');
      card.style.setProperty('--scale', '1');
      card.style.setProperty('--op', '1');
      card.style.setProperty('--blur', '0px');
    } else {
      // Alternate: odd index → peeks right, even index → peeks left
      const dir = i % 2 === 1 ? 1 : -1;
      const step = Math.ceil(i / 2); // 1,1,2,2,3,3...

      card.style.setProperty('--tx', `${dir * step * FAN_STEP_X}px`);
      card.style.setProperty('--ty', `${step * 6}px`);
      card.style.setProperty('--rot', `${dir * step * FAN_STEP_ROT}deg`);
      card.style.setProperty('--scale', `${1 - step * SCALE_STEP}`);
      card.style.setProperty('--op', `${1 - step * FADE_STEP}`);
      card.style.setProperty('--blur', `${step * BLUR_STEP}px`);
    }
    card.style.setProperty('--z', VISIBLE_COUNT - i);

    card.innerHTML = `
      <span class="stack-image-loader loading-spinner" aria-hidden="true"></span>
      <img src="${window.escapeHtml(imageUrl)}" alt="${window.escapeHtml(item.label)}" draggable="false" />
      <span class="stack-caption">${window.escapeHtml(item.label)}</span>
    `;
    const image = card.querySelector('img');
    image.addEventListener('load', () => card.classList.add('is-image-loaded'), { once: true });
    const handleImageError = () => {
      if (card.classList.contains('is-image-failed')) return;
      card.classList.add('is-image-failed');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'stack-image-retry btn btn-primary';
      retry.textContent = 'Reload photos';
      retry.addEventListener('click', (event) => {
        event.stopPropagation();
        loadGallery();
      });
      card.append(retry);
    };
    image.addEventListener('error', handleImageError, { once: true });
    if (!imageUrl) handleImageError();
    if (image.complete && image.naturalWidth > 0) card.classList.add('is-image-loaded');
    container.appendChild(card);
  });
  activeCard = container.querySelector('.is-front');
}

  const ghostLayer = document.getElementById('ghostLayer');

    function dismiss(direction) {
    if (!activeCard) return;

    // Clone the outgoing card and let IT fly away on its own timeline —
    // the real stack updates immediately, independent of this animation.
    const ghost = activeCard.cloneNode(true);
    ghost.classList.add('is-ghost');
    ghostLayer.appendChild(ghost);

    requestAnimationFrame(() => {
        ghost.style.transition = 'transform 320ms cubic-bezier(.2,.8,.2,1), opacity 320ms ease';
        ghost.style.transform = `translate(${direction * 700}px, 40px) rotate(${direction * 22}deg)`;
        ghost.style.opacity = '0';
    });

    setTimeout(() => ghost.remove(), 340);

    // Promote the next card right now — no waiting on the exit animation.
    deck.push(deck.shift());
    render();
    }

  function onPointerDown(e) {
    if (!activeCard || !activeCard.contains(e.target)) return;
    dragging = true;
    startX = e.clientX;
    activeCard.style.transition = 'none';
  }

  function onPointerMove(e) {
    if (!dragging) return;
    deltaX = e.clientX - startX;
    activeCard.style.transform = `translateX(${deltaX}px) rotate(${deltaX / 18}deg)`;
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;

    if (Math.abs(deltaX) > 90) {
      justSwiped = true;
      dismiss(deltaX > 0 ? 1 : -1);
    } else if (activeCard) {
      activeCard.style.transition = 'transform 320ms ease';
      activeCard.style.transform = '';
    }
    deltaX = 0;
  }

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  // A plain tap (no real drag) also sends the front card away
  container.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    if (justSwiped) { justSwiped = false; return; }
    if (dragging) return;
    dismiss(1);
  });

  render();
}

async function loadGallery() {
  const container = document.getElementById('cardStack');
  if (!container) return;
  container.style.height = '260px';
  container.setAttribute('aria-busy', 'true');
  container.innerHTML = `<div class="gallery-loading" role="status"><span class="loading-spinner" aria-hidden="true"></span><span>Loading recent cuts…</span></div>`;
  const { slides, failed } = await getSlides();
  if (failed) {
    renderGalleryState({ title: 'Could not load gallery right now.', message: 'Please try again in a moment.', showRetry: true, retryHandler: loadGallery });
  } else if (!slides.length) {
    renderGalleryState({ title: 'No cuts uploaded yet.', message: 'Come back soon for fresh fades, tapers, and trims.' });
  } else {
    initCardStack('cardStack', slides);
  }
}

(async () => {
  await loadGallery();
})();
