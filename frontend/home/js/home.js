// ============================================
// SZCUTZ — Home Page Logic
// ============================================

//gallery logic is on card stack

// ---------- Services ----------
// Static for now — this exact shape is what GET /api/user/services
// will return once the backend exists, so swapping this out later
// is a one-line change (fetch instead of a literal array)
import { fetchWithCache } from "../../general/js/fetchWithCache.js";

const navToggle = document.querySelector('.nav-toggle');
const siteHeader = document.querySelector('.site-header');
const navPanel = document.getElementById('homeNavPanel');

function scrollToHomeSection(event, link) {
  const hash = link.hash;
  if (!hash || hash === '#') return;
  const target = document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!target) return;

  event.preventDefault();
  const canonicalHomePath = document.querySelector('meta[name="szcutz-home-url"]')?.content;
  history.pushState(null, '', canonicalHomePath ? `${canonicalHomePath}${hash}` : hash);
  requestAnimationFrame(() => target.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  }));
}

function closeNavigation() {
  siteHeader?.classList.remove('menu-open');
  navToggle?.setAttribute('aria-expanded', 'false');
  navToggle?.setAttribute('aria-label', 'Open menu');
}

navToggle?.addEventListener('click', () => {
  const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
  siteHeader?.classList.toggle('menu-open', !isOpen);
  navToggle.setAttribute('aria-expanded', String(!isOpen));
  navToggle.setAttribute('aria-label', isOpen ? 'Open menu' : 'Close menu');
});

navPanel?.addEventListener('click', (event) => {
  const clickedLink = event.target.closest('a');
  if (!clickedLink) return;

  navPanel.querySelectorAll('.main-nav a').forEach((link) => {
    link.classList.toggle('is-active', link === clickedLink);
  });
  closeNavigation();
  scrollToHomeSection(event, clickedLink);
});

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || navPanel?.contains(link)) return;
  scrollToHomeSection(event, link);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNavigation();
});

async function loadServices() {
  const stage = document.querySelector('.services-carousel-stage');
  const track = document.querySelector('.services-carousel-track');
  const previousButton = document.querySelector('.service-carousel-prev');
  const nextButton = document.querySelector('.service-carousel-next');
  const countLabel = document.getElementById('serviceCarouselCount');
  const caption = document.querySelector('.service-carousel-caption');
  if (!stage || !track) return;

  track.innerHTML = `<div class="service-carousel-loading" role="status"><span class="loading-spinner" aria-hidden="true"></span><span>Loading services…</span></div>`;
  stage.setAttribute('aria-busy', 'true');
  previousButton.hidden = true;
  nextButton.hidden = true;
  countLabel.textContent = '— / —';
  caption.textContent = 'Services';

  let activeIndex = 0;
  let services = [];
  let cards = [];
  let cardsBuilt = false;
  let swipeStartX = null;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function renderCarousel() {
    const total = services.length;
    const current = services[activeIndex];
    const previousIndex = (activeIndex - 1 + total) % total;
    const nextIndex = (activeIndex + 1) % total;

    if (!cardsBuilt) {
      track.innerHTML = services.map((service, index) => {
        const serviceName = escapeHtml(service.name);
        const servicePrice = escapeHtml(service.price);
        const serviceDuration = escapeHtml(service.duration);
        const serviceId = encodeURIComponent(String(service.id ?? ''));
        const slideNumber = String(index + 1).padStart(2, '0');
        const totalNumber = String(total).padStart(2, '0');

        return `
        <article class="service-card" data-position="hidden" aria-hidden="true" inert>
          <div class="service-card-visual" aria-hidden="true">
            <span class="service-card-index">SZCUTZ <i>—</i> ${slideNumber}</span>
            <span class="service-visual-ring" aria-hidden="true"></span>
            <span class="service-visual-mark">
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="13" cy="35" r="6"/><circle cx="35" cy="35" r="6"/>
                <path d="m17.5 31 18-19M30.5 31l-18-19M24 24l8 8"/>
              </svg>
            </span>
            <span class="service-card-visual-label">THE BARBER<br/>SERVICE SERIES</span>
            <span class="service-card-visual-index">${slideNumber}<small> / ${totalNumber}</small></span>
          </div>
          <div class="service-card-content">
            <span class="service-card-kicker"><span></span> Signature service</span>
            <h3>${serviceName}</h3>
            <p class="service-card-note">Precise work. Clean finish. Easy booking.</p>
            <a class="btn btn-primary" href="../../../frontend/appointment/html/appoinment.html?type=appointment&amp;service=${serviceId}">
              Book this service <span class="btn-arrow" aria-hidden="true">→</span>
            </a>
            <div class="service-meta">
              <span class="service-meta-item"><strong>PKR ${servicePrice}</strong><small>Price</small></span>
              <span class="service-meta-item"><strong>${serviceDuration}</strong><small>Duration</small></span>
            </div>
          </div>
        </article>`;
      }).join('');
      cards = [...track.querySelectorAll('.service-card')];
      cardsBuilt = true;
    }

    cards.forEach((card, index) => {
      let position = 'hidden';
      if (index === activeIndex) position = 'current';
      else if (total > 2 && index === previousIndex) position = 'previous';
      else if (index === nextIndex) position = 'next';

      card.dataset.position = position;
      card.setAttribute('aria-hidden', String(position !== 'current'));
      card.toggleAttribute('inert', position !== 'current');
    });

    previousButton.disabled = total < 2;
    nextButton.disabled = total < 2;
    countLabel.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    caption.textContent = current?.name || 'Explore our services';
  }

  function showEmptyState(message, canRetry = false) {
    stage.setAttribute('aria-busy', 'false');
    track.innerHTML = `<div class="service-carousel-empty"><p>${message}</p>${canRetry ? '<button type="button" class="btn btn-primary" id="retryServicesBtn">Try Again</button>' : ''}</div>`;
    previousButton.hidden = true;
    nextButton.hidden = true;
    countLabel.textContent = '— / —';
    caption.textContent = 'Services';
    document.getElementById('retryServicesBtn')?.addEventListener('click', loadServices);
  }

  try {
    const { data } = await fetchWithCache(
      'cached_services',
      window.apiUrl('/api/v1/user/get-services'),
      { method: 'GET', headers: { 'Content-Type': 'application/json' } }
    );

    if (!Array.isArray(data)) {
      showEmptyState('Could not load services right now.', true);
      return;
    }

    services = data;
    if (!services.length) {
      showEmptyState('Services are not available right now.');
      return;
    }

    previousButton.hidden = false;
    nextButton.hidden = false;
    stage.setAttribute('aria-busy', 'false');
    renderCarousel();

    const move = (direction) => {
      activeIndex = (activeIndex + direction + services.length) % services.length;
      renderCarousel();
    };

    previousButton.addEventListener('click', () => move(-1));
    nextButton.addEventListener('click', () => move(1));

    stage.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    });

    stage.addEventListener('pointerdown', (event) => {
      if (event.target.closest('a, button')) return;
      swipeStartX = event.clientX;
    });
    stage.addEventListener('pointerup', (event) => {
      if (swipeStartX === null) return;
      const distance = event.clientX - swipeStartX;
      swipeStartX = null;
      if (Math.abs(distance) > 55) move(distance < 0 ? 1 : -1);
    });
    stage.addEventListener('pointercancel', () => { swipeStartX = null; });
  } catch (error) {
    console.error('Error while getting services for frontend:', error);
    showEmptyState('Could not load services right now.', true);
  }
}

loadServices();

