// Shared pointer glow used by the homepage and booking page.
(function () {
  if (window.matchMedia('(hover: none)').matches) return;

  const glow = document.createElement('div');
  glow.className = 'site-cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.appendChild(glow);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentX = 0;
  let currentY = 0;
  let targetX = 0;
  let targetY = 0;
  let frame = 0;

  function animateGlow() {
    currentX += (targetX - currentX) * 0.12;
    currentY += (targetY - currentY) * 0.12;
    glow.style.left = `${currentX}px`;
    glow.style.top = `${currentY}px`;

    if (Math.abs(targetX - currentX) > 0.5 || Math.abs(targetY - currentY) > 0.5) {
      frame = requestAnimationFrame(animateGlow);
    } else {
      frame = 0;
    }
  }

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;

    const overMedia = event.target instanceof Element
      && event.target.closest('img, picture, video, .stack-card, .about-photo');
    document.body.classList.toggle('cursor-over-media', Boolean(overMedia));
    document.body.classList.add('cursor-glow-visible');

    targetX = event.clientX;
    targetY = event.clientY;

    if (reducedMotion) {
      currentX = targetX;
      currentY = targetY;
      glow.style.left = `${currentX}px`;
      glow.style.top = `${currentY}px`;
    } else if (!frame) {
      frame = requestAnimationFrame(animateGlow);
    }
  }, { passive: true });

  function hideGlow() {
    document.body.classList.remove('cursor-glow-visible', 'cursor-over-media');
  }

  document.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) hideGlow();
  });
  window.addEventListener('blur', hideGlow);
})();
