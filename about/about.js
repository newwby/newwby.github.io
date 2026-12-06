/* About: scroll-spy for the sticky section nav (DESIGN.md §9.2).
   Enhancement only: without JS the nav is plain anchor links. */
(() => {
  const links = [...document.querySelectorAll('.about-nav a[href^="#"]')];
  const pairs = links
    .map(a => [a, document.getElementById(a.hash.slice(1))])
    .filter(([, s]) => s);
  if (!pairs.length) return;
  // SPA: global listeners end when shell.js swaps this page out (DESIGN.md §8.4)
  const signal = window.shellPage && window.shellPage.signal;

  let current = null;
  function setActive(a) {
    if (a === current) return;
    if (current) {
      current.classList.remove('is-active');
      current.removeAttribute('aria-current');
    }
    a.classList.add('is-active');
    a.setAttribute('aria-current', 'true');
    current = a;
  }

  // Active = last section whose top has passed the marker line. The line sits at 35% of the
  // viewport, then slides down to the bottom over the last half-screen of scroll, so short
  // closing sections still get their turn.
  const bar = document.querySelector('.about-nav');
  function update() {
    const vh = window.innerHeight;
    const remaining = document.documentElement.scrollHeight - (window.scrollY + vh);
    const tail = Math.max(0, Math.min(1, 1 - remaining / (vh * 0.5)));
    const line = vh * 0.35 + vh * 0.6 * tail;
    let active = pairs[0][0];
    for (const [a, s] of pairs) if (s.getBoundingClientRect().top <= line) active = a;
    setActive(active);
  }

  // A clicked item stays active until the visitor scrolls by hand
  // (the jump may end at the page bottom, short of the marker line).
  let locked = false;
  links.forEach(a => a.addEventListener('click', () => { locked = true; setActive(a); }));
  const unlock = () => { locked = false; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t =>
    window.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('.about-nav')) unlock(); }, { passive: true, signal }));

  let queued = false;
  function showBar() {
    if (bar) bar.classList.toggle('is-visible', window.scrollY > (bar.classList.contains('is-visible') ? 24 : 80));
  }
  function onScroll() {
    showBar();
    if (locked || queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('resize', onScroll, { signal });
  showBar();
  update();
})();
