// NHS lookup: ICB/area via postcodes.io; nearest Prescribing Cost Centres (PCC) via the NHS ODS ORD API.
// All output is built with DOM nodes + textContent (never innerHTML), so API data can't inject markup.
(() => {
  'use strict';

  const TIMEOUT_MS = 10000;
  const POSTCODES_API = 'https://api.postcodes.io';
  const ORD_API = 'https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations';
  const PCC_ROLE = 'RO177'; // ODS role: PRESCRIBING COST CENTRE
  const GP_ROLE = 'RO76';   // ODS role: GP PRACTICE
  const RESULTS_SHOWN = 5;
  const MAX_RADIUS_M = 25000;  // postcodes.io maximum for nearby outcodes (~15.5 miles)
  const OUTCODE_BATCH = 6;     // postcode districts searched in parallel per round
  const METRES_PER_MILE = 1609.344;

  const form = document.getElementById('lookup-form');
  const input = document.getElementById('postcode');
  const pccToggle = document.getElementById('pcc-toggle');
  const gpToggle = document.getElementById('gp-toggle');
  const formError = document.getElementById('form-error');
  const areaPanel = getPanel('area-panel');
  const pccPanel = getPanel('pcc-panel');

  // Incremented per run; results from an older run are ignored (separate per panel)
  let areaRunId = 0;
  let pccRunId = 0;
  let lastPostcode = null;
  let lastPlace = null;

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
  // Outward code only (e.g. "LN2") is left as-is.
  function normalisePostcode(raw) {
    const compact = raw.toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{2,7}$/.test(compact)) return null;
    return compact.length >= 5 ? `${compact.slice(0, -3)} ${compact.slice(-3)}` : compact;
  }

  // A lookup failure with a message fit to show the user
  class LookupError extends Error {}

  async function request(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const data = await response.json().catch(() => null);
      return { ok: response.ok, status: response.status, data };
    } catch (error) {
      throw new LookupError(error.name === 'AbortError'
        ? `Timed out after ${TIMEOUT_MS / 1000}s. Try again.`
        : 'Network error: service unreachable. Try again.');
    } finally {
      clearTimeout(timer);
    }
  }

  // Where the search is centred: full postcode, or outward code (district) centroid.
  async function getPlace(postcode) {
    const isFull = postcode.includes(' ');
    const path = isFull ? `/postcodes/${encodeURIComponent(postcode)}` : `/outcodes/${encodeURIComponent(postcode)}`;
    const { ok, status, data } = await request(POSTCODES_API + path);
    if (status === 404) throw new LookupError('Postcode not found.');
    if (!ok || !data || !data.result) throw new LookupError(`postcodes.io error (${status}).`);
    return { isFull, result: data.result, outcode: isFull ? data.result.outcode : data.result.outcode };
  }

  function distanceMiles(a, b) {
    const rad = (deg) => (deg * Math.PI) / 180;
    const dLat = rad(b.latitude - a.latitude);
    const dLon = rad(b.longitude - a.longitude);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return (2 * 6371000 * Math.asin(Math.sqrt(h))) / METRES_PER_MILE;
  }

  async function pccsInOutcode(outcode, gpOnly) {
    const params = new URLSearchParams({ PostCode: outcode, PrimaryRoleId: PCC_ROLE, Status: 'Active', Limit: '1000' });
    if (gpOnly) params.set('NonPrimaryRoleId', GP_ROLE);
    const { ok, status, data } = await request(`${ORD_API}?${params}`);
    if (status === 406) return []; // ODS rejects some district formats; skip that district
    if (!ok || !data) throw new LookupError(`NHS ODS error (${status}).`);
    return Array.isArray(data.Organisations) ? data.Organisations : [];
  }

  // Coordinates for up to 100 postcodes per call
  async function locatePostcodes(postcodes) {
    const located = new Map();
    for (let i = 0; i < postcodes.length; i += 100) {
      const { ok, status, data } = await request(`${POSTCODES_API}/postcodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postcodes: postcodes.slice(i, i + 100) }),
      });
      if (!ok || !data) throw new LookupError(`postcodes.io error (${status}).`);
      for (const { query, result } of data.result || []) {
        if (result) located.set(query, result);
      }
    }
    return located;
  }

  // Search postcode districts outward from the centre until enough PCCs are found
  async function findNearest(place, gpOnly) {
    const { ok, status, data } = await request(
      `${POSTCODES_API}/outcodes/${encodeURIComponent(place.outcode)}/nearest?radius=${MAX_RADIUS_M}&limit=100`);
    if (!ok || !data) throw new LookupError(`postcodes.io error (${status}).`);
    const outcodes = (data.result || []).map((o) => o.outcode);
    if (!outcodes.includes(place.outcode)) outcodes.unshift(place.outcode);

    const found = new Map();
    let searched = 0;
    let extraRound = false;
    while (searched < outcodes.length) {
      const batch = outcodes.slice(searched, searched + OUTCODE_BATCH);
      searched += batch.length;
      const lists = await Promise.all(batch.map((o) => pccsInOutcode(o, gpOnly)));
      lists.flat().forEach((org) => found.set(org.OrgId, org));
      // Once enough are found, search one more ring of districts so near-boundary PCCs aren't missed
      if (found.size >= RESULTS_SHOWN) {
        if (extraRound) break;
        extraRound = true;
      }
    }

    const orgs = [...found.values()];
    const located = await locatePostcodes([...new Set(orgs.map((o) => o.PostCode))]);
    const centre = place.result;
    const ranked = orgs
      .map((org) => {
        const loc = located.get(org.PostCode);
        return { org, miles: loc ? distanceMiles(centre, loc) : Infinity };
      })
      .sort((a, b) => a.miles - b.miles);
    return { ranked, districts: searched };
  }

  function renderPccs(ranked, gpOnly, districts) {
    const kind = gpOnly ? 'GP practice PCCs' : 'PCCs';
    setState(pccPanel, 'done');
    if (ranked.length === 0) {
      pccPanel.body.append(el('p', 'note', `No ${kind} found within ${(MAX_RADIUS_M / METRES_PER_MILE).toFixed(1)} miles.`));
      return;
    }
    const table = el('table', 'results');
    const head = el('tr');
    ['Code', 'Name', 'Postcode', 'Miles'].forEach((h) => head.append(el('th', null, h)));
    table.append(el('thead'), el('tbody'));
    table.tHead.append(head);
    for (const { org, miles } of ranked.slice(0, RESULTS_SHOWN)) {
      const row = el('tr');
      row.append(
        el('td', 'code', org.OrgId),
        el('td', null, org.Name),
        el('td', null, org.PostCode),
        el('td', null, Number.isFinite(miles) ? miles.toFixed(1) : '—'),
      );
      table.tBodies[0].append(row);
    }
    pccPanel.body.append(table);
    pccPanel.body.append(el('p', 'note',
      `Found ${ranked.length} ${kind} across ${districts} nearby postcode districts; showing nearest ${Math.min(RESULTS_SHOWN, ranked.length)}. Straight-line distance.`));
  }

  function renderArea(place) {
    const r = place.result;
    const codes = r.codes || {};
    // ICBs exist in England only; elsewhere postcodes.io returns a placeholder (e.g. "Scotland" / S99999999)
    const inEngland = r.country === 'England';
    const icbName = inEngland ? r.icb : null;
    setState(areaPanel, 'done');
    addFields(areaPanel, [
      ['Postcode', r.postcode],
      ['ICB', icbName],
      ['ICB code (ONS)', inEngland ? codes.icb : null],
      ['Sub-ICB location', r.ccg],
      ['Sub-ICB code', codes.ccg_id],
      ['Region', r.region],
      ['NHS region', r.nhs_region],
    ]);
    if (!icbName) {
      const reason = inEngland ? 'No ICB listed for this postcode.' : `ICBs cover England only (${r.country || 'outside England'}).`;
      areaPanel.body.append(el('p', 'note', reason));
    }
  }

  async function runPcc(placePromise, id) {
    if (!pccToggle.checked) {
      setState(pccPanel, 'off', 'PCC lookup switched off.');
      return;
    }
    setState(pccPanel, 'loading');
    const gpOnly = gpToggle.checked;
    try {
      const place = await placePromise;
      const { ranked, districts } = await findNearest(place, gpOnly);
      if (id === pccRunId) renderPccs(ranked, gpOnly, districts);
      const country = place.result.country;
      if (id === pccRunId && country && country !== 'England') {
        pccPanel.body.append(el('p', 'note', `NHS ODS lists prescribing cost centres mainly for England; results for ${country} may be incomplete.`));
      }
    } catch (error) {
      if (id !== pccRunId) return;
      setState(pccPanel, 'failed', error instanceof LookupError ? error.message : 'Unexpected error. Try again.');
      if (!(error instanceof LookupError)) console.error(error);
    }
  }

  async function runArea(placePromise, id) {
    if (!lastPostcode.includes(' ')) {
      setState(areaPanel, 'failed', 'ICB lookup needs a full postcode.');
      return;
    }
    setState(areaPanel, 'loading');
    try {
      const place = await placePromise;
      if (id === areaRunId) renderArea(place);
    } catch (error) {
      if (id !== areaRunId) return;
      setState(areaPanel, 'failed', error instanceof LookupError ? error.message : 'Unexpected error. Try again.');
    }
  }

  function search(postcode) {
    lastPostcode = postcode;
    lastPlace = getPlace(postcode);
    lastPlace.catch(() => {}); // handled by each panel
    runArea(lastPlace, ++areaRunId);
    runPcc(lastPlace, ++pccRunId);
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
    search(postcode);
  });

  // Toggles re-run the PCC panel for the last postcode (area panel unchanged)
  function rerunPcc() {
    gpToggle.disabled = !pccToggle.checked;
    if (lastPlace) {
      runPcc(lastPlace, ++pccRunId);
    } else {
      setState(pccPanel, pccToggle.checked ? 'idle' : 'off', pccToggle.checked ? undefined : 'PCC lookup switched off.');
    }
  }
  pccToggle.addEventListener('change', rerunPcc);
  gpToggle.addEventListener('change', rerunPcc);
})();
