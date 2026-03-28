/**
 * reveal.js
 * Fades in elements with the `.reveal` class as they enter the viewport.
 * Uses IntersectionObserver for performance.
 * Each element gets a small staggered delay based on its position in the DOM.
 */

(function initReveal() {
  const elements = document.querySelectorAll('.reveal');

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (!entry.isIntersecting) return;

        /* Stagger delay for sibling elements entering together */
        entry.target.style.transitionDelay = `${i * 0.055}s`;
        entry.target.classList.add('in');

        /* Unobserve after reveal — no need to watch anymore */
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.1,
      rootMargin: '0px 0px -28px 0px',
    }
  );

  elements.forEach(el => observer.observe(el));
})();
