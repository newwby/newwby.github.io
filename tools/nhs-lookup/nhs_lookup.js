// NHS lookup: ICB/area via postcodes.io, Prescribing Cost Centre (PCC) via the NHS ODS ORD API.
// All output is built with DOM nodes + textContent (never innerHTML), so API data can't inject markup.
(() => {
  'use strict';

  const TIMEOUT_MS = 10000;
  const POSTCODES_API = 'https://api.postcodes.io/postcodes/';
  const ORD_API = 'https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations';
  const PCC_ROLE = 'RO177'; // ODS role code: PRESCRIBING COST CENTRE
  const PCC_LIMIT = 50;

  const form = document.getElementById('lookup-form');
  const input = document.getElementById('postcode');
  const pccToggle = document.getElementById('pcc-toggle');
  const formError = document.getElementById('form-error');
  const areaPanel = getPanel('area-panel');
  const pccPanel = getPanel('pcc-panel');

  // Incremented per search; results from an older search are ignored
  let searchId = 0;

  function getPanel(id) {
    const root = document.getElementById(id);
    return { root, status: root.querySelector('.status'), body: root.querySelector('.readout') };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // state: idle | loading | failed | done | off
  function setState(panel, state, message) {
    panel.root.dataset.state = state;
    panel.status.textContent = state;
    panel.body.replaceChildren();
    if (message) panel.body.append(el('p', 'note', message));
  }

  function addFields(panel, rows) {
    const dl = el('dl', 'fields');
    for (const [label, value] of rows) {
      dl.append(el('dt', null, label), el('dd', null, value || '—'));
    }
    panel.body.append(dl);
  }

  // Uppercase, single space before the 3-character inward code (e.g. "nr50gb" -> "NR5 0GB").
  // Partial postcodes (outward code only, e.g. "LN2") are left as-is.
  function normalisePostcode(raw) {
    const compact = raw.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{2,7}$/.test(compact)) return null;
    return compact.length >= 5 ? `${compact.slice(0, -3)} ${compact.slice(-3)}` : compact;
  }

  async function getJson(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal });
      const data = await response.json().catch(() => null);
      return { ok: response.ok, status: response.status, data };
    } finally {
      clearTimeout(timer);
    }
  }

  function describeError(error) {
    if (error.name === 'AbortError') return `Timed out after ${TIMEOUT_MS / 1000}s. Try again.`;
    return 'Network error: service unreachable. Try again.';
  }

  async function lookupArea(postcode, id) {
    if (!postcode.includes(' ')) {
      setState(areaPanel, 'failed', 'ICB lookup needs a full postcode.');
      return;
    }
    setState(areaPanel, 'loading');
    try {
      const { ok, status, data } = await getJson(POSTCODES_API + encodeURIComponent(postcode));
      if (id !== searchId) return;
      if (status === 404) return setState(areaPanel, 'failed', 'Postcode not found.');
      if (!ok || !data || !data.result) return setState(areaPanel, 'failed', `postcodes.io error (${status}).`);

      const r = data.result;
      const codes = r.codes || {};
      // ICBs exist in England only; elsewhere postcodes.io returns a placeholder (e.g. "Scotland" / S99999999)
      const inEngland = r.country === 'England';
      const icbName = inEngland ? r.icb : null;
      const icbCode = inEngland ? codes.icb : null;
      setState(areaPanel, 'done');
      addFields(areaPanel, [
        ['Postcode', r.postcode],
        ['ICB', icbName],
        ['ICB code (ONS)', icbCode],
        ['Sub-ICB location', r.ccg],
        ['Sub-ICB code', codes.ccg_id],
        ['Region', r.region],
        ['NHS region', r.nhs_region],
      ]);
      if (!icbName) {
        const reason = inEngland ? 'No ICB listed for this postcode.' : `ICBs cover England only (${r.country || 'outside England'}).`;
        areaPanel.body.append(el('p', 'note', reason));
      }
    } catch (error) {
      if (id === searchId) setState(areaPanel, 'failed', describeError(error));
    }
  }

  async function lookupPcc(postcode, id) {
    if (!pccToggle.checked) {
      setState(pccPanel, 'off', 'PCC lookup switched off.');
      return;
    }
    setState(pccPanel, 'loading');
    const params = new URLSearchParams({
      PostCode: postcode, PrimaryRoleId: PCC_ROLE, Status: 'Active', Limit: String(PCC_LIMIT),
    });
    try {
      const { ok, status, data } = await getJson(`${ORD_API}?${params}`);
      if (id !== searchId) return;
      if (status === 406) return setState(pccPanel, 'failed', 'Postcode format not recognised by NHS ODS.');
      if (!ok || !data) return setState(pccPanel, 'failed', `NHS ODS error (${status}).`);

      const orgs = Array.isArray(data.Organisations) ? data.Organisations : [];
      setState(pccPanel, 'done');
      if (orgs.length === 0) {
        pccPanel.body.append(el('p', 'note', 'No prescribing cost centres found at this postcode.'));
        return;
      }
      const table = el('table', 'results');
      const head = el('tr');
      ['Code', 'Name', 'Postcode'].forEach((h) => head.append(el('th', null, h)));
      table.append(el('thead'), el('tbody'));
      table.tHead.append(head);
      for (const org of orgs) {
        const row = el('tr');
        row.append(el('td', 'code', org.OrgId), el('td', null, org.Name), el('td', null, org.PostCode));
        table.tBodies[0].append(row);
      }
      pccPanel.body.append(table);
      if (orgs.length >= PCC_LIMIT) {
        pccPanel.body.append(el('p', 'note', `Showing the first ${PCC_LIMIT}. Use a full postcode to narrow results.`));
      }
    } catch (error) {
      if (id === searchId) setState(pccPanel, 'failed', describeError(error));
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const postcode = normalisePostcode(input.value);
    formError.hidden = !!postcode;
    if (!postcode) {
      formError.textContent = input.value.trim() ? 'Enter a valid postcode (letters and numbers only).' : 'Enter a postcode.';
      input.focus();
      return;
    }
    input.value = postcode;
    const id = ++searchId;
    lookupArea(postcode, id);
    lookupPcc(postcode, id);
  });

  pccToggle.addEventListener('change', () => {
    const state = pccPanel.root.dataset.state;
    if (!pccToggle.checked && state !== 'loading') setState(pccPanel, 'off', 'PCC lookup switched off.');
    if (pccToggle.checked && state === 'off') setState(pccPanel, 'idle');
  });
})();
