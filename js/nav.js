/**
 * nav.js
 * Handles:
 *  - Navbar becomes opaque when scrolling down
 *  - Active nav link highlight based on scroll position
 */

const nav      = document.getElementById('nav');
const sections = document.querySelectorAll('section[id], footer[id]');
const navLinks = document.querySelectorAll('.nav-list a');

/* ── Solid background once the user scrolls past the hero ── */
function onScroll() {
  nav.classList.toggle('solid', window.scrollY > 20);
  updateActiveLink();
}

/* ── Highlight the link whose section is currently in view ── */
function updateActiveLink() {
  const midViewport = window.scrollY + window.innerHeight * 0.5;

  sections.forEach(section => {
    const top    = section.offsetTop;
    const bottom = top + section.offsetHeight;

    if (midViewport >= top && midViewport < bottom) {
      const id = section.getAttribute('id');
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
      });
    }
  });
}

window.addEventListener('scroll', onScroll, { passive: true });

/* Run once on load so the state is correct without scrolling */
onScroll();
