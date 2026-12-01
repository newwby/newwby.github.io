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
