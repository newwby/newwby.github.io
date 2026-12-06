/* Projects contact form: compose a mailto: link (no backend, no third party).
   Enhancement only: without JS the form posts text/plain to the mail client. */
(() => {
  const form = document.querySelector('.cta-form');
  if (!form) return;
  const note = form.querySelector('.form-note');

  form.addEventListener('submit', e => {
    if (!form.checkValidity()) return; // let the browser show field errors
    e.preventDefault();
    const v = name => form.elements[name].value.trim();
    const subject = `[${v('type')}] Enquiry from ${v('name')}`;
    const body = `${v('message')}\n\n--\n${v('name')}\nReply to: ${v('email')}`;
    const url = `mailto:${form.dataset.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (note) note.textContent = 'Opening your mail app…';
    window.location.href = url;
  });
})();

/* Sub-nav behaviour (enhancement only; without JS the bar is plain anchor links):
   - phones: the bar stays hidden until the page is scrolled, then slides in
   - scroll-spy: the section you are in gets .is-active (underline) */
(() => {
  const nav = document.querySelector('.proj-nav');
  if (!nav) return;
  const signal = window.shellPage && window.shellPage.signal;
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const pairs = links.map(a => [a, document.getElementById(a.hash.slice(1))]).filter(([, el]) => el);
  let active = null;
  let queued = false;

  function update() {
    queued = false;
    nav.classList.toggle('is-visible', window.scrollY > (nav.classList.contains('is-visible') ? 24 : 80));
    // Active = last heading whose top has passed just under the sticky bars
    const line = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-h')) || 96) + 90;
    let cur = null;
    for (const [a, el] of pairs) if (el.getBoundingClientRect().top <= line) cur = a;
    // Bottom of the page: the last section wins even if its heading never reaches the line
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && pairs.length) cur = pairs[pairs.length - 1][0];
    if (cur === active) return;
    if (active) { active.classList.remove('is-active'); active.removeAttribute('aria-current'); }
    if (cur) { cur.classList.add('is-active'); cur.setAttribute('aria-current', 'true'); }
    active = cur;
  }
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('resize', onScroll, { signal });
  update();
})();
