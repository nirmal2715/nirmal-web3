(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');

  let fallbackTimer = null;

  const clearHeroStyles = () => {
    const selector = '.hero-topbar, .hero-wordmark, .hero-coil, .hero-cutout, .hero-eyebrow, .hero-nav-group, .hero-headline, .hero-card, .hero-corner, .proof-item';
    document.querySelectorAll(selector).forEach((element) => {
      element.style.removeProperty('opacity');
      element.style.removeProperty('transform');
      element.style.removeProperty('filter');
      element.style.removeProperty('visibility');
    });
  };

  const reveal = () => {
    root.classList.add('hero-revealed');
    clearHeroStyles();
    document.querySelector('.page-loader')?.remove();
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    fallbackTimer = null;
    document.dispatchEvent(new CustomEvent('portfolio:fallback-reveal'));
  };

  const cancelFallback = () => {
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    fallbackTimer = null;
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('hero-revealed');
    window.addEventListener('DOMContentLoaded', reveal, { once: true });
  } else {
    fallbackTimer = window.setTimeout(reveal, 2500);
  }

  window.PortfolioBootstrap = { reveal, cancelFallback };
})();
