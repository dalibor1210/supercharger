import { parseInvoice, toLines, COUNTRIES } from './parser.js';

const KEY = 'punjenja-podaci-v1', UIKEY = 'punjenja-prikaz';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (d) => new Intl.NumberFormat('hr-HR', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
const eur = n => nf(2).format(n) + ' €', kwh = n => nf(1).format(n) + ' kWh', int = n => nf(0).format(n);
const COLORS = { HR: '#06b6d4', SI: '#10b981', AT: '#ef2b48', DE: '#f59e0b', IT: '#8b5cf6', CZ: '#ec4899', PL: '#f97316', HU: '#84cc16', SK: '#3b82f6', CH: '#f43f5e', FR: '#6366f1' };
const color = c => COLORS[c] || '#94a3b8';
const flag = c => /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt())) : '📍';
const ui = { base: 'dark', countries: true, stations: true, cluster: true };
try { Object.assign(ui, JSON.parse(localStorage.getItem(UIKEY))); } catch { /* zadane postavke */ }
const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch { /* nije bitno */ } };
const MON = ['sij', 'velj', 'ožu', 'tra', 'svi', 'lip', 'srp', 'kol', 'ruj', 'lis', 'stu', 'pro'];
const cname = r => COUNTRIES[r.country_code] || r.country_code || 'Nepoznato';
// Datum može biti potpun (2026-04-07) ili samo mjesec (2026-11).
const fdate = d => { const [y, m, x] = (d || '').split('-'); return x ? `${+x}. ${+m}. ${y}.` : m ? `${MON[m - 1]} ${y}.` : 'bez datuma'; };

let records = [], map, busy = false, tab = 'map', editing = null, saveOk = true;
try { records = (JSON.parse(localStorage.getItem(KEY)) || []).map(clean).filter(Boolean); } catch { records = []; }

function clean(r) {
  if (!r || typeof r !== 'object' || !r.invoice) return null;
  const n = v => Number.isFinite(+v) && v !== null && v !== '' ? +v : null;
  return { invoice: String(r.invoice), date: /^20\d\d-\d\d(-\d\d)?$/.test(r.date) ? r.date : '',
    country_code: String(r.country_code || '').slice(0, 2).toUpperCase(), station: String(r.station || 'Nepoznata stanica'),
    address: String(r.address || ''), lat: n(r.lat), lon: n(r.lon), kwh: n(r.kwh) || 0, minutes: n(r.minutes) || 0,
    amount: n(r.amount) ?? n(r.eur) ?? 0, currency: String(r.currency || 'EUR'), eur: n(r.eur) };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(records)); saveOk = true; } catch { saveOk = false; }
  return saveOk;
}
const sum = rs => { const t = { n: rs.length, kwh: 0, eur: 0, paid: 0, min: 0 };
  for (const r of rs) { t.kwh += r.kwh; t.min += r.minutes; t.eur += r.eur || 0; if (r.kwh) t.paid += r.eur || 0; }
  t.avg = t.kwh ? t.paid / t.kwh : 0; return t; };
const group = (rs, f) => { const m = new Map(); for (const r of rs) { const k = f(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return m; };
const filtered = () => records.filter(r => (!$('#fYear').value || r.date.startsWith($('#fYear').value)) && (!$('#fCountry').value || r.country_code === $('#fCountry').value) && match(r));
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const match = r => { const q = plain($('#fText').value.trim()); return !q || plain([r.station, r.invoice, r.address, cname(r)].join(' ')).includes(q); };

function fillFilters() {
  const set = (el, all, opts) => { const v = el.value; el.innerHTML = `<option value="">${all}</option>` + opts.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join(''); el.value = opts.some(o => o[0] === v) ? v : ''; };
  set($('#fYear'), 'Sve godine', [...new Set(records.map(r => r.date.slice(0, 4)).filter(Boolean))].sort().reverse().map(y => [y, y + '.']));
  set($('#fCountry'), 'Sve države', [...new Map(records.map(r => [r.country_code, cname(r)]))].sort((a, b) => a[1].localeCompare(b[1], 'hr')));
}

const byStation = rs => [...group(rs, r => r.station + '|' + r.country_code).values()].map(g => ({ g, t: sum(g), r: g[0], last: g.map(r => r.date).sort().at(-1) })).sort((a, b) => b.t.n - a.t.n || b.t.eur - a.t.eur);
const energy = t => t.kwh ? kwh(t.kwh) : t.min + ' min';

function renderStats(rs) {
  const t = sum(rs), st = byStation(rs), withK = rs.filter(r => r.kwh).length;
  const cs = [...group(rs, r => r.country_code)].map(([c, g]) => ({ c, t: sum(g), name: cname(g[0]) })).sort((a, b) => b.t.n - a.t.n);
  const last = rs.map(r => r.date).sort().at(-1), missing = rs.filter(r => r.eur === null).length;
  $('#kpis').innerHTML = [['Punjenja', int(t.n), last ? 'Zadnje: ' + fdate(last) : ''], ['Energija', kwh(t.kwh), withK ? 'Prosjek: ' + kwh(t.kwh / withK) : ''],
    ['Ukupni trošak', `<span class="cy">${eur(t.eur)}</span>`, missing ? `Bez tečaja: ${missing}` : t.avg ? nf(2).format(t.avg) + ' €/kWh' : ''], ['Države', cs.length, cs.map(c => flag(c.c)).join(' ')], ['Punjači', st.length, 'Jedinstvenih lokacija']]
    .map(([l, v, s]) => `<div class="kpi"><div class="label">${l}</div><div class="val">${v}</div><div class="sub">${s}</div></div>`).join('');
  const rows = l => { const max = Math.max(1, ...l.map(x => x.t.eur)); return l.map(x => `<div class="stat"><div><b>${esc(x.name)}</b><b class="cy">${eur(x.t.eur)}</b></div><div><small>${x.t.n}x · ${energy(x.t)}</small><small>${x.t.avg ? nf(2).format(x.t.avg) + ' €/kWh' : ''}</small></div><div class="bar"><i style="width:${x.t.eur / max * 100}%;background:${x.col}"></i></div></div>`).join('') || '<p class="note">Nema podataka.</p>'; };
  $('#p-countries').innerHTML = rows(cs.map(c => ({ ...c, name: flag(c.c) + ' ' + c.name, col: color(c.c) })));
  $('#p-stations').innerHTML = rows(st.map(s => ({ t: s.t, name: flag(s.r.country_code) + ' ' + s.r.station, col: color(s.r.country_code) })));
  const y = $('#fYear').value, per = group(rs.filter(r => r.date), r => r.date.slice(0, y ? 7 : 4));
  $('#p-years').innerHTML = rows([...per].sort((a, b) => a[0].localeCompare(b[0])).map(([k, g]) => ({ t: sum(g), name: y ? fdate(k) : k + '.', col: 'var(--accent)' })));
  // Pločice država broje sve osim filtra države, da se može prebacivati.
  const cur = $('#fCountry').value, all = group(records.filter(r => (!y || r.date.startsWith(y)) && match(r)), r => r.country_code);
  $('#chips').innerHTML = `<button data-chip="" aria-pressed="${!cur}">🌍 Sve (${all.size})</button>` + [...all].sort((a, b) => b[1].length - a[1].length).map(([c, g]) => `<button data-chip="${esc(c)}" aria-pressed="${cur === c}"><span class="dot" style="background:${color(c)}"></span>${flag(c)} ${esc(cname(g[0]))} (${g.length})</button>`).join('');
  $('#sideCount').textContent = `${st.length} lokacija`;
  $('#side').innerHTML = st.map((s, i) => `<button class="item" data-go="${i}"><b>${flag(s.r.country_code)} ${esc(s.r.station)}</b><b class="cy">${eur(s.t.eur)}</b><small>${s.t.n}x · ${energy(s.t)}</small><small>${fdate(s.last)}</small></button>`).join('');
}

function renderList(rs) {
  const s = [...rs].sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || b.invoice.localeCompare(a.invoice));
  $('#v-list').innerHTML = `<p class="note">Dodirni punjenje za ispravak.</p>` + s.map(r => `<button class="item" data-edit="${esc(r.invoice)}"><b>${flag(r.country_code)} ${esc(r.station)}</b><b class="cy">${r.eur === null ? `${nf(2).format(r.amount)} ${esc(r.currency)}` : eur(r.eur)}</b><small>${fdate(r.date)} · ${esc(cname(r))}</small><small>${r.kwh ? kwh(r.kwh) : r.minutes ? r.minutes + ' min' : ''}</small></button>`).join('');
}

// ---------- karta ----------
const ISO = { HR: 191, SI: 705, AT: 40, DE: 276, IT: 380, CZ: 203, PL: 616, HU: 348, SK: 703, CH: 756, FR: 250, NL: 528, BE: 56, LU: 442, RS: 688, BA: 70, ME: 499, RO: 642, BG: 100, GR: 300, ES: 724, PT: 620, DK: 208, SE: 752, NO: 578 };
const LABEL = { HR: [45.6, 17.3], SI: [46.05, 14.7], AT: [47.35, 13.3], DE: [50.6, 10.2], IT: [42.6, 13.2], CZ: [49.85, 15.1], PL: [52, 19.3], HU: [47.1, 19.4], SK: [48.7, 19.5], CH: [46.8, 8.2], FR: [46.8, 2.5] };
const bases = {}, layers = {}, shapes = {};
let baseNow, shapesAsked = false, pins = [];

// Granice država (Natural Earth, TopoJSON): lukovi su zapisani kao razlike cijelih brojeva.
function decode(topo) {
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [y * sy + ty, x * sx + tx]; }); });
  const ring = ids => ids.flatMap((i, k) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return k ? a.slice(1) : a; });
  for (const g of topo.objects.countries.geometries) {
    const c = Object.keys(ISO).find(k => ISO[k] === Number(g.id));
    if (c && g.arcs) shapes[c] = (g.type === 'Polygon' ? [g.arcs] : g.arcs).map(p => p.map(ring));
  }
}
function loadShapes() {
  if (shapesAsked) return; shapesAsked = true;
  fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(t => { decode(t); drawCountries(filtered()); }).catch(() => { shapesAsked = false; });
}

function initMap() {
  map = L.map('map').setView([47.2, 14.5], 5);
  const osm = '&copy; OpenStreetMap';
  // Tamna je ista OSM karta zatamnjena u pregledniku, pa ne treba ključ.
  bases.dark = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: osm, className: 'dark-tiles' });
  bases.osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: osm });
  bases.sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Tiles &copy; Esri' });
  for (const k of ['shape', 'label', 'pin']) layers[k] = L.layerGroup().addTo(map);
  setBase(); map.on('zoomend', () => { drawPins(); drawCountries(filtered()); });
}
function setBase() {
  if (!Object.hasOwn(bases, ui.base)) ui.base = 'dark';
  if (baseNow) map.removeLayer(baseNow);
  baseNow = bases[ui.base].addTo(map); $('#base').value = ui.base;
}
function drawCountries(rs) {
  if (!map) return;
  layers.shape.clearLayers(); layers.label.clearLayers();
  if (!ui.countries) return;
  loadShapes();
  for (const [c, g] of group(rs, r => r.country_code)) {
    if (Object.hasOwn(shapes, c)) L.polygon(shapes[c], { color: color(c), weight: 2, fillColor: color(c), fillOpacity: .16, interactive: false }).addTo(layers.shape);
    const at = LABEL[c] || (g.find(r => r.lat !== null) && [g.find(r => r.lat !== null).lat, g.find(r => r.lat !== null).lon]);
    if (at && map.getZoom() < 8) L.marker(at, { interactive: false, keyboard: false, zIndexOffset: -5000, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="clabel" style="border-color:${color(c)}">${flag(c)} ${esc(cname(g[0]))} <i style="background:${color(c)}">${g.length}</i></div>` }) }).addTo(layers.label);
  }
}
function drawPins() {
  if (!map) return;
  layers.pin.clearLayers();
  if (!ui.stations) return;
  const groups = [];
  for (const p of pins) {
    const pt = map.latLngToLayerPoint(p.at);
    const near = ui.cluster && groups.find(g => Math.hypot(g.pt.x - pt.x, g.pt.y - pt.y) < 38);
    if (near) near.l.push(p); else groups.push({ pt, l: [p] });
  }
  for (const { l } of groups) {
    const n = l.reduce((s, p) => s + p.t.n, 0), size = Math.min(50, 26 + Math.sqrt(n) * 3.4), many = l.length > 1, p = l[0], c = p.r.country_code;
    const m = L.marker(p.at, { title: many ? `${l.length} punjača, ${n} punjenja` : p.r.station, icon: L.divIcon({ className: '', iconSize: [size, size], html: `<div class="pin${many ? ' many' : ''}" style="background:${color(c)}">${n}</div>` }) }).addTo(layers.pin);
    if (many) m.on('click', () => map.fitBounds(l.map(x => x.at), { padding: [50, 50], maxZoom: 13 }));
    else m.bindPopup(`<b>${flag(c)} ${esc(p.r.station)}</b><br>${n}x · ${energy(p.t)}<br><b>${eur(p.t.eur)}</b>${p.t.avg ? ` · ${nf(2).format(p.t.avg)} €/kWh` : ''}<br>Zadnje: ${fdate(p.last)}`);
  }
}
function fit() { if (map && pins.length) map.fitBounds(pins.map(p => p.at), { padding: [34, 34], maxZoom: 11 }); }
function renderMap(rs, refit = true) {
  document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', !!ui[b.dataset.layer]));
  if (tab !== 'map') return;
  if (!window.L) { $('#mapNote').textContent = 'Karta se nije učitala. Provjeri vezu s internetom pa ponovno otvori aplikaciju.'; return; }
  if (!map) initMap(); else map.invalidateSize();
  const st = byStation(rs), had = pins.length;
  pins = st.map(s => ({ ...s, c: s.g.find(r => r.lat !== null && r.lon !== null) })).filter(s => s.c).map(s => ({ ...s, at: [s.c.lat, s.c.lon] }));
  if (refit || !had) fit();
  drawCountries(rs); drawPins();
  const none = st.length - pins.length;
  $('#mapNote').textContent = none ? (busy ? `Tražim položaje punjača, preostalo: ${none}` : `Bez položaja na karti: ${none}.`) : '';
}

function render() {
  const rs = (fillFilters(), filtered());
  $('#empty').hidden = records.length > 0;
  document.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== tab; });
  document.querySelectorAll('[data-tab]').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  renderStats(rs); renderList(rs); renderMap(rs);
}

// ---------- uvoz ----------
let pdfjs;
async function readPdf(buf, name) {
  if (!pdfjs) { pdfjs = await import('./vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', location.href).href; }
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }), doc = await task.promise, items = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i), h = pg.getViewport({ scale: 1 }).height;
    for (const t of (await pg.getTextContent()).items) if (t.str) items.push({ str: t.str, x: t.transform[4], y: (i - 1) * 5000 + h - t.transform[5], w: t.width });
  }
  await task.destroy();
  return parseInvoice(toLines(items), name);
}
const loadZip = () => window.JSZip ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jszip.min.js'; s.onload = ok; s.onerror = () => no(new Error('ZIP čitač se nije učitao')); document.head.append(s); });

async function importFiles(files) {
  const out = $('#importResult'); out.hidden = false;
  const found = [], errors = [];
  const say = t => { out.innerHTML = `<p>${esc(t)}</p>`; };
  const pdf = async (buf, name) => { try { found.push(await readPdf(buf, name)); say(`Pročitano računa: ${found.length}`); } catch (e) { errors.push(`${name}: ${e.message}`); } };
  say('Čitam datoteke…');
  for (const f of files) try {
    if (/\.json$/i.test(f.name)) {
      const d = JSON.parse(await f.text()), l = (Array.isArray(d) ? d : []).map(clean).filter(Boolean);
      if (!l.length) throw new Error('nema punjenja u datoteci'); found.push(...l);
    } else if (/\.zip$/i.test(f.name)) {
      await loadZip(); const z = await JSZip.loadAsync(await f.arrayBuffer());
      const l = Object.values(z.files).filter(x => !x.dir && /\.pdf$/i.test(x.name));
      if (!l.length) throw new Error('nema PDF računa u ZIP-u');
      for (const x of l) await pdf(await x.async('arraybuffer'), x.name.split('/').pop());
    } else if (/\.pdf$/i.test(f.name)) await pdf(await f.arrayBuffer(), f.name);
    else throw new Error('nepoznata vrsta datoteke');
  } catch (e) { errors.push(`${f.name}: ${e instanceof SyntaxError ? 'datoteka nije ispravan JSON' : e.message}`); }

  const by = new Map(records.map(r => [r.invoice, r])); let added = 0, fixed = 0, same = 0;
  for (const n of found) {
    const o = by.get(n.invoice);
    if (!o) { by.set(n.invoice, n); added++; }
    else {
      let f = false;
      if (o.date.length < 10 && n.date.length === 10) { o.date = n.date; f = true; }
      if (o.lat === null && n.lat !== null) { o.lat = n.lat; o.lon = n.lon; f = true; }
      if (o.eur === null && n.eur !== null) { o.eur = n.eur; f = true; }
      f ? fixed++ : same++;
    }
  }
  records = [...by.values()];
  for (const r of records) if (r.lat === null) { const k = records.find(x => x.lat !== null && x.station === r.station && x.country_code === r.country_code); if (k) { r.lat = k.lat; r.lon = k.lon; } }
  save();
  const done = () => { out.innerHTML = `<p><b>Dodano: ${added}.</b>${fixed ? ` Dopunjeno: ${fixed}.` : ''}${same ? ` Već postoji: ${same}.` : ''}</p>${saveOk ? '' : '<p class="err">Preglednik nije dopustio spremanje. Izvezi kopiju prije zatvaranja.</p>'}${errors.length ? `<p class="err">Nije uvezeno: ${errors.length}</p><ul>${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}`; };
  done(); render(); await enrich(); done(); render();
}

// Dopuna za nove račune: tečaj ECB-a i položaj punionice (šalje se samo naziv i pošta punionice).
// Tečaj ECB-a iz prosinca 2026., ako dohvat ne uspije.
const RATES = { CZK: 24.493, PLN: 4.4447 };
async function enrich() {
  if (busy) return;
  busy = true;
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw 0; return r.json(); };
  const find = async (q, cc) => (await get('https://nominatim.openstreetmap.org/search?format=json&limit=1' + (cc ? '&countrycodes=' + cc.toLowerCase() : '') + '&q=' + encodeURIComponent(q)))[0];
  const pause = () => new Promise(ok => setTimeout(ok, 1100));
  try {
    const fx = records.filter(r => r.eur === null && r.date.length === 10);
    for (const r of fx) {
      let rate;
      try { rate = (await get(`https://api.frankfurter.dev/v1/${r.date}?base=EUR&symbols=${encodeURIComponent(r.currency)}`)).rates[r.currency]; } catch { /* slijedi pričuva */ }
      if (!(rate > 0) && r.date.startsWith('2026-12')) rate = RATES[r.currency];
      if (rate > 0) r.eur = Math.round(r.amount / rate * 100) / 100;
    }
    if (fx.length) { save(); render(); }
    const todo = records.filter(r => r.lat === null && r.station !== 'Nepoznata stanica');
    let failed = 0;
    for (const g of group(todo, r => r.station + '|' + r.country_code).values()) {
      try {
        let h = await find(g[0].station, g[0].country_code);
        // Ako naziv nije mjesto, pokušaj s poštom iz adrese.
        const post = (g[0].address.match(/\b\d{4,5} [^|,]+/) || [])[0];
        if (!h && post) { await pause(); h = await find(post.replace(/ [A-Z]{2}$/, ''), g[0].country_code); }
        if (h) { for (const r of g) { r.lat = +(+h.lat).toFixed(3); r.lon = +(+h.lon).toFixed(3); } save(); renderMap(filtered(), false); }
        failed = 0;
      } catch { if (++failed === 3) break; }
      await pause();
    }
  } finally { busy = false; save(); renderMap(filtered(), false); }
}

// ---------- ispravak i ručni unos ----------
function openEdit(id) {
  editing = records.find(r => r.invoice === id) || null; const f = $('#editForm'), r = editing;
  f.country_code.innerHTML = Object.entries(COUNTRIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#stations').innerHTML = [...new Set(records.map(x => x.station))].map(s => `<option value="${esc(s)}">`).join('');
  $('#editTitle').textContent = r ? 'Ispravi punjenje' : 'Novo punjenje';
  $('#editInfo').textContent = !r ? '' : `Račun ${r.invoice}` + (r.currency !== 'EUR' ? ` · ${nf(2).format(r.amount)} ${r.currency}` : '') + (r.date.length === 7 ? ` · poznat je samo mjesec (${fdate(r.date)})` : '');
  f.date.value = r ? (r.date.length === 10 ? r.date : '') : new Date().toLocaleDateString('sv'); f.station.value = r ? r.station : ''; f.country_code.value = r ? r.country_code : 'HR';
  f.kwh.value = r ? String(r.kwh || '').replace('.', ',') : ''; f.eur.value = r && r.eur !== null ? String(r.eur).replace('.', ',') : '';
  $('#editErr').textContent = ''; $('#editDel').hidden = !r; $('#edit').showModal();
}
$('#editForm').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, num = v => v.trim() ? Number(v.trim().replace(',', '.')) : 0;
  const k = num(f.kwh.value), a = num(f.eur.value);
  if (!(k >= 0) || !(a >= 0)) { $('#editErr').textContent = 'kWh i iznos moraju biti brojevi, npr. 42,5.'; return; }
  if (!editing && !f.date.value) { $('#editErr').textContent = 'Odaberi datum.'; return; }
  const r = editing || { invoice: 'R-' + Date.now(), address: '', minutes: 0, currency: 'EUR', amount: a, date: '', lat: null, lon: null };
  const moved = r.station !== f.station.value.trim() || r.country_code !== f.country_code.value;
  Object.assign(r, { date: f.date.value || r.date, station: f.station.value.trim(), country_code: f.country_code.value, kwh: k, eur: a });
  if (r.currency === 'EUR') r.amount = a;
  if (moved) { const s = records.find(x => x !== r && x.station === r.station && x.country_code === r.country_code && x.lat !== null); r.lat = s ? s.lat : null; r.lon = s ? s.lon : null; }
  if (!editing) records.push(r);
  if (!save()) { $('#editErr').textContent = 'Preglednik nije dopustio spremanje.'; return; }
  $('#edit').close(); render(); if (r.lat === null) enrich().then(render);
});
$('#editCancel').onclick = () => $('#edit').close();
$('#editDel').onclick = () => { if (confirm('Obrisati ovo punjenje?')) { records = records.filter(r => r !== editing); save(); $('#edit').close(); render(); } };

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
// ---------- tečajevi ----------
const foreign = () => group(records.filter(r => r.currency !== 'EUR' && r.amount > 0), r => r.currency);
function openRates() {
  const f = foreign();
  $('#ratesBody').innerHTML = f.size ? '<p class="note">Koliko strane valute vrijedi 1 €. Promjena vrijedi za sve račune u toj valuti.</p>' + [...f].map(([c, g]) => { const ok = g.filter(r => r.eur), a = ok.reduce((s, r) => s + r.amount, 0), e = ok.reduce((s, r) => s + r.eur, 0); return `<label>1 € = ${esc(c)} (računa: ${g.length})<input inputmode="decimal" data-cur="${esc(c)}" value="${e ? (a / e).toFixed(3).replace('.', ',') : ''}"></label>`; }).join('') : '<p>Svi računi su u eurima.</p>';
  document.querySelectorAll('#ratesBody input').forEach(i => { i.dataset.old = i.value; });
  $('#ratesErr').textContent = ''; $('#ratesAuto').hidden = !f.size; $('#rates').showModal();
}
$('#ratesCancel').onclick = () => $('#rates').close();
$('#ratesForm').addEventListener('submit', e => {
  e.preventDefault(); const f = foreign(), ch = [...document.querySelectorAll('#ratesBody input')].filter(i => i.value !== i.dataset.old).map(i => [i.dataset.cur, Number(i.value.trim().replace(',', '.'))]);
  if (ch.some(([, v]) => !(v > 0))) { $('#ratesErr').textContent = 'Tečaj mora biti broj veći od nule, npr. 24,49.'; return; }
  for (const [c, v] of ch) for (const r of f.get(c)) r.eur = Math.round(r.amount / v * 100) / 100;
  save(); $('#rates').close(); render();
});
$('#ratesAuto').onclick = async () => {
  if (busy) { $('#ratesErr').textContent = 'Još tražim položaje punjača. Pokušaj za minutu.'; return; }
  const old = [...foreign().values()].flat().filter(r => r.date.length === 10).map(r => [r, r.eur]);
  for (const [r] of old) r.eur = null;
  $('#rates').close(); await enrich();
  for (const [r, v] of old) if (r.eur === null) r.eur = v;
  save(); render();
};

const ACT = {
  import: () => $('#file').click(), add: () => openEdit(null),
  json: () => download('punjenja-kopija.json', JSON.stringify(records, null, 1), 'application/json'),
  csv: () => { const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, n = v => v === null ? '' : String(v).replace('.', ',');
    download('punjenja.csv', '\ufeff' + [['Račun', 'Datum', 'Punionica', 'Država', 'kWh', 'Minute', 'Iznos', 'Valuta', 'EUR'].join(';'), ...records.map(r => [q(r.invoice), q(r.date), q(r.station), q(cname(r)), n(r.kwh), n(r.minutes), n(r.amount), q(r.currency), n(r.eur)].join(';'))].join('\r\n'), 'text/csv'); },
  fit: () => fit(), rates: openRates,
  wipe: () => { if (confirm(`Obrisati svih ${records.length} punjenja s ovog uređaja? To se ne može poništiti.`)) { records = []; save(); $('#importResult').hidden = true; render(); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) ACT[d.act](); else if (d.edit) openEdit(d.edit);
  else if (d.tab) { tab = d.tab; render(); }
  else if ('chip' in d) { $('#fCountry').value = d.chip; render(); }
  else if (d.layer) { ui[d.layer] = !ui[d.layer]; saveUi(); renderMap(filtered(), false); }
  else if (d.go) { const s = byStation(filtered())[d.go], p = pins.find(x => x.r === s.r); if (p) { map.setView(p.at, 13); $('#map').scrollIntoView({ block: 'center' }); } }
});
$('#file').addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await importFiles(f); });
$('#fYear').onchange = $('#fCountry').onchange = render;
$('#fText').oninput = render;
$('#base').onchange = e => { ui.base = e.target.value; saveUi(); if (map) setBase(); };
// Leaflet se učitava prije ovog modula (defer), pa je karta odmah spremna.
render();
enrich();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
