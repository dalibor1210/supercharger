import { parseInvoice, toLines } from './parser.js?v=14';
import { CODES, NUM } from './countries.js?v=14';
import { T, LANGS, lang, setLang, known, country, fdate, fyear, num, eur, kwh, dec, setMoney, symbol } from './i18n.js?v=14';
import { GUIDE } from './guide.js?v=14';

const KEY = 'punjenja-podaci-v1', UIKEY = 'punjenja-prikaz';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = { HR: '#06b6d4', SI: '#10b981', AT: '#ef2b48', DE: '#f59e0b', IT: '#8b5cf6', CZ: '#ec4899', PL: '#f97316', HU: '#84cc16', SK: '#3b82f6', CH: '#f43f5e', FR: '#6366f1', US: '#3b82f6', JP: '#e879a6', CA: '#d9462b', CN: '#eab308', AU: '#14b8a6' };
// Ostale države: stalna boja izračunata iz kratice.
const color = c => COLORS[c] || (/^[A-Z]{2}$/.test(c) ? `hsl(${(c.charCodeAt(0) * 47 + c.charCodeAt(1) * 101) % 360} 70% 52%)` : '#94a3b8');
const flag = c => /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt())) : '📍';
const ui = { base: 'dark', countries: true, stations: true, cluster: true };
try { Object.assign(ui, JSON.parse(localStorage.getItem(UIKEY))); } catch { /* zadane postavke */ }
const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch { /* nije bitno */ } };
const cname = r => country(r.country_code) || T('unknown');
const UNKNOWN = 'Nepoznata stanica'; // zapis u podacima; na ekranu se prevodi
const sname = r => r.station === UNKNOWN ? T('unknownSt') : r.station;
const pkwh = n => eur(n, true) + '/kWh';
const errText = e => known(e.message) ? T(e.message) : e.message;

let records = [], map, busy = false, tab = 'map', editing = null, showResult = null, saveOk = true, kept = null; // kept: pravi podaci dok je otvoren primjer
try { records = (JSON.parse(localStorage.getItem(KEY)) || []).map(clean).filter(Boolean); } catch { records = []; }

function clean(r) {
  if (!r || typeof r !== 'object' || !r.invoice) return null;
  const n = v => Number.isFinite(+v) && v !== null && v !== '' ? +v : null;
  return { invoice: String(r.invoice), date: /^20\d\d-\d\d(-\d\d)?$/.test(r.date) ? r.date : '',
    country_code: String(r.country_code || '').slice(0, 2).toUpperCase(), station: String(r.station || UNKNOWN),
    address: String(r.address || ''), lat: n(r.lat), lon: n(r.lon), kwh: n(r.kwh) || 0, minutes: n(r.minutes) || 0,
    amount: n(r.amount) ?? n(r.eur) ?? 0, currency: String(r.currency || 'EUR'), eur: n(r.eur) };
}
// ---------- valuta prikaza ----------
// Podaci ostaju u valuti računa i u eurima; ovdje se samo preračunavaju za prikaz, po tečaju dana punjenja.
const CURS = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'CNY', 'CZK', 'PLN', 'HUF', 'RON', 'SEK', 'NOK', 'DKK', 'ISK', 'TRY', 'ILS', 'KRW', 'TWD', 'HKD', 'SGD', 'THB', 'MYR', 'PHP', 'IDR', 'INR', 'NZD', 'MXN', 'AED', 'SAR', 'QAR', 'JOD', 'MAD', 'KZT', 'CLP', 'COP', 'BRL', 'ZAR'];
const FXKEY = 'punjenja-tecajevi';
let cur = 'EUR', fx = {}, fxBusy = false;
try { fx = JSON.parse(localStorage.getItem(FXKEY)) || {}; } catch { fx = {}; }
const fday = d => (d || '').length === 10 ? d : d ? d + '-15' : '';
const rateOf = d => cur === 'EUR' ? 1 : fx[cur]?.[fday(d)];
const val = r => r.currency === cur ? r.amount : r.eur === null ? null : cur === 'EUR' ? r.eur : rateOf(r.date) ? r.eur * rateOf(r.date) : null;
const missingDays = c => c === 'EUR' ? [] : [...new Set(records.filter(r => r.currency !== c && r.eur !== null && r.date && !fx[c]?.[fday(r.date)]).map(r => fday(r.date)))].sort();
async function loadRates(c) {
  const days = missingDays(c); if (!days.length) return;
  const from = new Date(Date.parse(days[0]) - 8 * 864e5).toISOString().slice(0, 10), to = days.at(-1);
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('fx'); return r.json(); };
  let list = [];
  try { list = Object.entries((await get(`https://api.frankfurter.dev/v1/${from}..${to}?base=EUR&symbols=${c}`)).rates).map(([d, x]) => [d, x[c]]); } catch { /* ECB nema tu valutu */ }
  if (!list.length) list = (await get(`https://api.frankfurter.dev/v2/rates?from=${from}&to=${to}&base=EUR&quotes=${c}`)).map(x => [x.date, x.rate]);
  list = list.filter(x => x[1] > 0).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (!list.length) throw new Error('fx');
  fx[c] ??= {};
  for (const d of days) fx[c][d] = (list.filter(x => x[0] <= d).at(-1) || list[0])[1]; // vikend: zadnji radni dan
  try { localStorage.setItem(FXKEY, JSON.stringify(fx)); } catch { /* dohvatit će se ponovno */ }
}
function useCur(c) { cur = c; setMoney(c); $('#cur').value = c; $('#amountL').textContent = T('amountE', symbol()); }
async function setCur(c) {
  if (fxBusy) { $('#cur').value = cur; return; }
  const note = $('#curNote'); note.hidden = true; fxBusy = true;
  if (missingDays(c).length) { note.textContent = T('curLoad'); note.hidden = false; }
  try { await loadRates(c); note.hidden = true; useCur(c); ui.cur = c; saveUi(); }
  catch { note.textContent = T('curFail'); note.hidden = false; useCur('EUR'); }
  fxBusy = false; render();
}

function save() {
  if (kept) return true;
  try { localStorage.setItem(KEY, JSON.stringify(records)); saveOk = true; } catch { saveOk = false; }
  return saveOk;
}
const sum = rs => { const t = { n: rs.length, kwh: 0, eur: 0, paid: 0, min: 0 };
  for (const r of rs) { t.kwh += r.kwh; t.min += r.minutes; const v = val(r) || 0; t.eur += v; if (r.kwh) t.paid += v; }
  t.avg = t.kwh ? t.paid / t.kwh : 0; return t; };
const group = (rs, f) => { const m = new Map(); for (const r of rs) { const k = f(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return m; };
const filtered = () => records.filter(r => (!$('#fYear').value || r.date.startsWith($('#fYear').value)) && (!$('#fCountry').value || r.country_code === $('#fCountry').value) && match(r));
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const match = r => { const q = plain($('#fText').value.trim()); return !q || plain([r.station, r.invoice, r.address, ...LANGS.map(l => country(r.country_code, l))].join(' ')).includes(q); };

function fillFilters() {
  const set = (el, all, opts) => { const v = el.value; el.innerHTML = `<option value="">${all}</option>` + opts.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join(''); el.value = opts.some(o => o[0] === v) ? v : ''; };
  set($('#fYear'), T('allYears'), [...new Set(records.map(r => r.date.slice(0, 4)).filter(Boolean))].sort().reverse().map(y => [y, fyear(y)]));
  set($('#fCountry'), T('allCountries'), [...new Map(records.map(r => [r.country_code, cname(r)]))].sort((a, b) => a[1].localeCompare(b[1], lang())));
}

const byStation = rs => [...group(rs, r => r.station + '|' + r.country_code).values()].map(g => ({ g, t: sum(g), r: g[0], last: g.map(r => r.date).sort().at(-1) })).sort((a, b) => b.t.n - a.t.n || b.t.eur - a.t.eur);
const energy = t => t.kwh ? kwh(t.kwh) : t.min + ' min';

function renderStats(rs) {
  const t = sum(rs), st = byStation(rs), withK = rs.filter(r => r.kwh).length;
  const cs = [...group(rs, r => r.country_code)].map(([c, g]) => ({ c, t: sum(g), name: cname(g[0]) })).sort((a, b) => b.t.n - a.t.n);
  const last = rs.map(r => r.date).sort().at(-1), missing = rs.filter(r => val(r) === null).length;
  $('#kpis').innerHTML = [[T('kCharges'), num(t.n, 0), last ? T('kLast', fdate(last)) : ''], [T('kEnergy'), kwh(t.kwh), withK ? T('kAvg', kwh(t.kwh / withK)) : ''],
    [T('kCost'), `<span class="cy">${eur(t.eur)}</span>`, missing ? T('kNoRate', missing) : t.avg ? pkwh(t.avg) : ''], [T('kCountries'), cs.length, cs.map(c => flag(c.c)).join(' ')], [T('kStations'), st.length, T('kUnique')]]
    .map(([l, v, s]) => `<div class="kpi"><div class="label">${l}</div><div class="val">${v}</div><div class="sub">${s}</div></div>`).join('');
  const rows = l => { const max = Math.max(1, ...l.map(x => x.t.eur)); return l.map(x => `<div class="stat"><div><b>${esc(x.name)}</b><b class="cy">${eur(x.t.eur)}</b></div><div><small>${x.t.n}x · ${energy(x.t)}</small><small>${x.t.avg ? pkwh(x.t.avg) : ''}</small></div><div class="bar"><i style="width:${x.t.eur / max * 100}%;background:${x.col}"></i></div></div>`).join('') || `<p class="note">${T('noData')}</p>`; };
  $('#p-countries').innerHTML = rows(cs.map(c => ({ ...c, name: flag(c.c) + ' ' + c.name, col: color(c.c) })));
  $('#p-stations').innerHTML = rows(st.map(s => ({ t: s.t, name: flag(s.r.country_code) + ' ' + sname(s.r), col: color(s.r.country_code) })));
  const y = $('#fYear').value, per = group(rs.filter(r => r.date), r => r.date.slice(0, y ? 7 : 4));
  $('#p-years').innerHTML = rows([...per].sort((a, b) => a[0].localeCompare(b[0])).map(([k, g]) => ({ t: sum(g), name: y ? fdate(k) : fyear(k), col: 'var(--accent)' })));
  // Pločice država broje sve osim filtra države, da se može prebacivati.
  const cur = $('#fCountry').value, all = group(records.filter(r => (!y || r.date.startsWith(y)) && match(r)), r => r.country_code);
  $('#chips').innerHTML = `<button data-chip="" aria-pressed="${!cur}">🌍 ${T('all')} (${all.size})</button>` + [...all].sort((a, b) => b[1].length - a[1].length).map(([c, g]) => `<button data-chip="${esc(c)}" aria-pressed="${cur === c}"><span class="dot" style="background:${color(c)}"></span>${flag(c)} ${esc(cname(g[0]))} (${g.length})</button>`).join('');
  $('#sideCount').textContent = T('places', st.length);
  $('#side').innerHTML = st.map((s, i) => `<button class="item" data-go="${i}"><b>${flag(s.r.country_code)} ${esc(sname(s.r))}</b><b class="cy">${eur(s.t.eur)}</b><small>${s.t.n}x · ${energy(s.t)}</small><small>${fdate(s.last)}</small></button>`).join('');
}

function renderList(rs) {
  const s = [...rs].sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || b.invoice.localeCompare(a.invoice));
  $('#v-list').innerHTML = `<p class="note">${T('tapFix')}</p>` + s.map(r => `<button class="item" data-edit="${esc(r.invoice)}"><b>${flag(r.country_code)} ${esc(sname(r))}</b><b class="cy">${val(r) === null ? `${num(r.amount, 2)} ${esc(r.currency)}` : eur(val(r))}</b><small>${fdate(r.date)} · ${esc(cname(r))}</small><small>${r.kwh ? kwh(r.kwh) : r.minutes ? r.minutes + ' min' : ''}</small></button>`).join('');
}

// ---------- karta ----------
const LABEL = { HR: [45.6, 17.3], SI: [46.05, 14.7], AT: [47.35, 13.3], DE: [50.6, 10.2], IT: [42.6, 13.2], CZ: [49.85, 15.1], PL: [52, 19.3], HU: [47.1, 19.4], SK: [48.7, 19.5], CH: [46.8, 8.2], FR: [46.8, 2.5] };
const bases = {}, layers = {}, shapes = {};
let baseNow, shapesAsked = false, pins = [];

// Granice država (Natural Earth, TopoJSON): lukovi su zapisani kao razlike cijelih brojeva.
function decode(topo) {
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [y * sy + ty, x * sx + tx]; }); });
  const ring = ids => ids.flatMap((i, k) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return k ? a.slice(1) : a; });
  for (const g of topo.objects.countries.geometries) {
    const c = NUM[Number(g.id)];
    if (c && g.arcs) shapes[c] = [...(shapes[c] || []), ...(g.type === 'Polygon' ? [g.arcs] : g.arcs).map(p => p.map(ring))];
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
// Sredina najvećeg dijela države, za natpis.
function center(c) {
  let best = null, area = 0;
  for (const [r] of Object.hasOwn(shapes, c) ? shapes[c] : []) {
    let a = Infinity, b = -Infinity, d = Infinity, e = -Infinity;
    for (const [y, x] of r) { a = Math.min(a, y); b = Math.max(b, y); d = Math.min(d, x); e = Math.max(e, x); }
    if ((b - a) * (e - d) > area) { area = (b - a) * (e - d); best = [(a + b) / 2, (d + e) / 2]; }
  }
  return best;
}
function drawCountries(rs) {
  if (!map) return;
  layers.shape.clearLayers(); layers.label.clearLayers();
  if (!ui.countries) return;
  loadShapes();
  for (const [c, g] of group(rs, r => r.country_code)) {
    if (Object.hasOwn(shapes, c)) L.polygon(shapes[c], { color: color(c), weight: 2, fillColor: color(c), fillOpacity: .16, interactive: false }).addTo(layers.shape);
    const at = LABEL[c] || center(c) || (g.find(r => r.lat !== null) && [g.find(r => r.lat !== null).lat, g.find(r => r.lat !== null).lon]);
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
    const m = L.marker(p.at, { title: many ? T('pinMany', l.length, n) : sname(p.r), icon: L.divIcon({ className: '', iconSize: [size, size], html: `<div class="pin${many ? ' many' : ''}" style="background:${color(c)}">${n}</div>` }) }).addTo(layers.pin);
    // Punjači na istoj točki ne mogu se razdvojiti približavanjem, pa se otvara popis.
    const span = i => Math.max(...l.map(x => x.at[i])) - Math.min(...l.map(x => x.at[i]));
    if (many && Math.max(span(0), span(1)) < 0.001) m.bindPopup(`<b>${T('pinMany', l.length, n)}</b>` + l.map(x => `<br>${flag(x.r.country_code)} ${esc(sname(x.r))}: ${x.t.n}x · ${eur(x.t.eur)}`).join(''), { maxHeight: 240 });
    else if (many) m.on('click', () => map.fitBounds(l.map(x => x.at), { padding: [50, 50], maxZoom: 17 }));
    else m.bindPopup(`<b>${flag(c)} ${esc(sname(p.r))}</b><br>${n}x · ${energy(p.t)}<br><b>${eur(p.t.eur)}</b>${p.t.avg ? ` · ${pkwh(p.t.avg)}` : ''}<br>${T('kLast', fdate(p.last))}`);
  }
}
function fit() { if (map && pins.length) map.fitBounds(pins.map(p => p.at), { padding: [34, 34], maxZoom: 11 }); }
// Cijeli ekran: karta prekrije stranicu, a gdje preglednik dopušta sakriju se i njegove trake.
// Tipka Natrag na mobitelu vraća na stranicu.
const wrap = $('#mapWrap');
const isFull = () => wrap.classList.contains('full');
function setFull(on) {
  wrap.classList.toggle('full', on); document.documentElement.classList.toggle('noscroll', on); labelFull();
  if (map) { map.invalidateSize(); setTimeout(() => map.invalidateSize(), 300); }
}
function labelFull() { const b = $('#fullBtn'); b.textContent = isFull() ? '✕' : '⛶'; b.title = T(isFull() ? 'fullExit' : 'full'); b.setAttribute('aria-label', b.title); }
async function toggleFull() {
  if (isFull()) { if (document.fullscreenElement) await document.exitFullscreen(); else if (history.state?.full) history.back(); else setFull(false); return; }
  setFull(true);
  try { await wrap.requestFullscreen({ navigationUI: 'hide' }); } catch { if (isFull()) history.pushState({ full: true }, ''); }
}
document.addEventListener('fullscreenchange', () => setFull(!!document.fullscreenElement));
addEventListener('popstate', () => { if (isFull() && !document.fullscreenElement) setFull(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && isFull() && !document.fullscreenElement) toggleFull(); });

function applyLang() {
  document.title = T('title'); $('#lang').value = lang();
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); });
  document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', T(e.dataset.a)));
  document.querySelectorAll('[data-p]').forEach(e => { e.placeholder = T(e.dataset.p); });
  if ($('#guide').open) fillGuide();
  $('#amountL').textContent = T('amountE', symbol());
  $('#cur').innerHTML = CURS.map(c => { const s = symbol(c); return `<option value="${c}">${c}${s === c ? '' : ' ' + s}</option>`; }).join(''); $('#cur').value = cur;
  labelFull(); if (showResult) showResult();
}

function renderMap(rs, refit = true) {
  document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', !!ui[b.dataset.layer]));
  if (tab !== 'map') return;
  if (!window.L) { $('#mapNote').textContent = T('mapFail'); return; }
  if (!map) initMap(); else map.invalidateSize();
  const st = byStation(rs), had = pins.length;
  pins = st.map(s => ({ ...s, c: s.g.find(r => r.lat !== null && r.lon !== null) })).filter(s => s.c).map(s => ({ ...s, at: [s.c.lat, s.c.lon] }));
  if (refit || !had) fit();
  drawCountries(rs); drawPins();
  const none = st.length - pins.length;
  $('#mapNote').textContent = none ? (busy ? T('locating', none) : T('noPlace', none)) : '';
}

function render() {
  const rs = (fillFilters(), filtered());
  if (!fxBusy && missingDays(cur).length) { setCur(cur); return; } // nova punjenja: dohvati i njihove tečajeve
  $('#empty').hidden = records.length > 0; $('#demoBar').hidden = !kept;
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
const loadZip = () => window.JSZip ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jszip.min.js'; s.onload = ok; s.onerror = () => no(new Error('eZip')); document.head.append(s); });

async function importFiles(files) {
  if (kept) demoOff();
  const out = $('#importResult'); out.hidden = false;
  const found = [], errors = [];
  const say = t => { out.innerHTML = `<p>${esc(t)}</p>`; };
  const pdf = async (buf, name) => { try { found.push(await readPdf(buf, name)); say(T('readN', found.length)); } catch (e) { errors.push([name, e]); } };
  say(T('reading'));
  for (const f of files) try {
    if (/\.json$/i.test(f.name)) {
      const d = JSON.parse(await f.text()), l = (Array.isArray(d) ? d : []).map(clean).filter(Boolean);
      if (!l.length) throw new Error('eNoCharges'); found.push(...l);
    } else if (/\.zip$/i.test(f.name)) {
      await loadZip(); const z = await JSZip.loadAsync(await f.arrayBuffer());
      const l = Object.values(z.files).filter(x => !x.dir && /\.pdf$/i.test(x.name));
      if (!l.length) throw new Error('eNoPdf');
      for (const x of l) await pdf(await x.async('arraybuffer'), x.name.split('/').pop());
    } else if (/\.pdf$/i.test(f.name)) await pdf(await f.arrayBuffer(), f.name);
    else throw new Error('eType');
  } catch (e) { errors.push([f.name, e instanceof SyntaxError ? new Error('eJson') : e]); }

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
  const done = () => { out.innerHTML = `<p><b>${T('added', added)}</b>${fixed ? ' ' + T('filled', fixed) : ''}${same ? ' ' + T('exists', same) : ''}</p>${saveOk ? '' : `<p class="err">${T('noStore')}</p>`}${errors.length ? `<p class="err">${T('notImp', errors.length)}</p><ul>${errors.map(e => `<li>${esc(e[0] + ': ' + errText(e[1]))}</li>`).join('')}</ul>` : ''}`; };
  showResult = done; done(); render(); await enrich(); done(); render();
}

// Dopuna za nove račune: tečaj ECB-a i položaj punionice (šalje se samo naziv i adresa punionice).
// Tečaj ECB-a iz prosinca 2026., ako dohvat ne uspije.
const RATES = { CZK: 24.493, PLN: 4.4447 };
// Ulica punionice iz adrese „Mjesto, Država | Ulica 1 | 10000 Grad“.
function streetOf(r) {
  const p = r.address.split(' | '); if (/^[^,\d]+, [^,\d]+/.test(p[0])) p.shift();
  if (/^(?=.*\d)[A-Z0-9][A-Z0-9 -]{2,9} /.test(p.at(-1) || '')) p.pop();
  return /\p{L}{4}/u.test(p[0] || '') ? p[0].trim() : '';
}
const GEOKEY = 'punjenja-ulice';
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos(a.lat * Math.PI / 180));
async function enrich() {
  if (busy) return;
  busy = true;
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw 0; return r.json(); };
  const find = async (q, cc) => (await get('https://nominatim.openstreetmap.org/search?format=json&limit=1' + (cc ? '&countrycodes=' + cc.toLowerCase() : '') + '&q=' + encodeURIComponent(q)))[0];
  const pause = () => new Promise(ok => setTimeout(ok, 1100));
  try {
    const noEur = records.filter(r => r.eur === null && r.date.length === 10);
    for (const r of noEur) {
      let rate;
      try { rate = (await get(`https://api.frankfurter.dev/v1/${r.date}?base=EUR&symbols=${encodeURIComponent(r.currency)}`)).rates[r.currency]; } catch { /* slijedi pričuva */ }
      // ECB nema sve valute; druga verzija istog servisa ima i ostale (npr. AED, TWD).
      if (!(rate > 0)) try { rate = (await get(`https://api.frankfurter.dev/v2/rates?date=${r.date}&base=EUR&quotes=${encodeURIComponent(r.currency)}`))[0].rate; } catch { /* slijedi pričuva */ }
      if (!(rate > 0) && r.date.startsWith('2026-12')) rate = RATES[r.currency];
      if (rate > 0) r.eur = Math.round(r.amount / rate * 100) / 100;
    }
    if (noEur.length) { save(); render(); }
    const todo = records.filter(r => r.lat === null && r.station !== UNKNOWN);
    let failed = 0; const fresh = new Set();
    for (const g of group(todo, r => r.station + '|' + r.country_code).values()) {
      try {
        // „Tokyo, Japan - Odaiba“ → „Tokyo, Japan“; bez toga sam naziv punionice.
        const full = (g[0].address.split(' | ')[0].match(/^[^,\d]+, [^,\d]+/) || [g[0].station])[0].split(' - ')[0].trim();
        let h = await find(full, g[0].country_code);
        // Ako naziv nije mjesto, pokušaj s poštom iz adrese.
        const post = (g[0].address.match(/(?:^|\| )((?=[^|]*\d)[A-Z0-9][A-Z0-9 -]{2,9} [^|]+)$/) || [])[1];
        if (!h && post) { await pause(); h = await find(post.replace(/[ ,]+[A-Z]{2}$/, ''), g[0].country_code); }
        if (!h) { await pause(); h = await find(`${g[0].station}, ${country(g[0].country_code, 'en')}`); }
        if (h) { fresh.add(g[0].station + '|' + g[0].country_code); for (const r of g) { r.lat = +(+h.lat).toFixed(3); r.lon = +(+h.lon).toFixed(3); } save(); renderMap(filtered(), false); }
        failed = 0;
      } catch { if (++failed === 3) break; }
      await pause();
    }
    // Točniji položaj po ulici, jednom za svaku punionicu; prihvaća se samo blizu već nađenog mjesta.
    let done = []; try { done = JSON.parse(localStorage.getItem(GEOKEY)) || []; } catch { /* prazno */ }
    done = done.filter(k => !fresh.has(k));
    failed = 0;
    for (const [k, g] of group(records.filter(r => r.lat !== null && !r.invoice.startsWith('DEMO-')), r => r.station + '|' + r.country_code)) {
      const st = g.map(streetOf).find(Boolean); if (!st || done.includes(k)) continue;
      try {
        let h = await find(`${st}, ${g[0].station}`, g[0].country_code); const bare = st.replace(/\s+\d.*$/, '');
        if (!h && bare !== st) { await pause(); h = await find(`${bare}, ${g[0].station}`, g[0].country_code); }
        const at = h && { lat: +(+h.lat).toFixed(4), lon: +(+h.lon).toFixed(4) };
        if (at && km(at, g[0]) < 30) { for (const r of g) Object.assign(r, at); save(); renderMap(filtered(), false); }
        done.push(k); try { localStorage.setItem(GEOKEY, JSON.stringify(done)); } catch { /* bez pamćenja */ }
        failed = 0;
      } catch { if (++failed === 3) break; }
      await pause();
    }
  } finally { busy = false; save(); renderMap(filtered(), false); }
}

// ---------- ispravak i ručni unos ----------
function openEdit(id) {
  editing = records.find(r => r.invoice === id) || null; const f = $('#editForm'), r = editing;
  f.country_code.innerHTML = [...new Set(records.map(r => r.country_code).filter(c => CODES.includes(c)))].concat('').map(k => [k, k ? country(k) : '──────────']).sort((a, b) => !a[0] - !b[0] || a[1].localeCompare(b[1], lang())).concat(CODES.map(k => [k, country(k)]).sort((a, b) => a[1].localeCompare(b[1], lang()))).map(([k, v]) => `<option value="${k}"${k ? '' : ' disabled'}>${esc(v)}</option>`).join('');
  $('#stations').innerHTML = [...new Set(records.map(x => x.station))].map(s => `<option value="${esc(s)}">`).join('');
  $('#editTitle').textContent = T(r ? 'editT' : 'newT');
  $('#editInfo').textContent = !r ? '' : T('invoiceN', r.invoice) + (r.currency !== 'EUR' ? ` · ${num(r.amount, 2)} ${r.currency}` : '') + (r.date.length === 7 ? ' · ' + T('onlyMonth', fdate(r.date)) : '');
  f.date.value = r ? (r.date.length === 10 ? r.date : '') : new Date().toLocaleDateString('sv'); f.station.value = r ? r.station : ''; f.country_code.value = r ? r.country_code : 'HR';
  f.kwh.value = r ? dec(r.kwh || '') : ''; f.eur.value = r && val(r) !== null ? dec(Math.round(val(r) * 100) / 100) : ''; f.eur.dataset.old = f.eur.value;
  $('#editErr').textContent = ''; $('#editDel').hidden = !r; $('#edit').showModal();
}
$('#editForm').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, read = v => v.trim() ? Number(v.trim().replace(',', '.')) : 0;
  const k = read(f.kwh.value), a = read(f.eur.value);
  if (!(k >= 0) || !(a >= 0)) { $('#editErr').textContent = T('vNum'); return; }
  if (!editing && !f.date.value) { $('#editErr').textContent = T('vDate'); return; }
  const r = editing || { invoice: 'R-' + Date.now(), address: '', minutes: 0, currency: cur, amount: a, eur: cur === 'EUR' ? a : null, date: '', lat: null, lon: null };
  const moved = r.station !== f.station.value.trim() || r.country_code !== f.country_code.value;
  Object.assign(r, { date: f.date.value || r.date, station: f.station.value.trim(), country_code: f.country_code.value, kwh: k });
  if (f.eur.value !== f.eur.dataset.old || !editing) {
    const rate = rateOf(r.date), inEur = cur === 'EUR' ? a : rate ? Math.round(a / rate * 100) / 100 : r.currency === cur && r.eur !== null && r.amount ? Math.round(r.eur * a / r.amount * 100) / 100 : null;
    if (r.currency === cur) r.amount = a;
    if (inEur !== null || r.currency === cur) r.eur = inEur;
  }
  if (moved) { const s = records.find(x => x !== r && x.station === r.station && x.country_code === r.country_code && x.lat !== null); r.lat = s ? s.lat : null; r.lon = s ? s.lon : null; }
  if (!editing) records.push(r);
  if (!save()) { $('#editErr').textContent = T('vStore'); return; }
  $('#edit').close(); render(); if (r.lat === null || r.eur === null) enrich().then(render);
});
$('#editCancel').onclick = () => $('#edit').close();
$('#editDel').onclick = () => { ask(T('delQ')).then(ok => { if (!ok) return; records = records.filter(r => r !== editing); save(); $('#edit').close(); render(); }); };

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
// ---------- tečajevi ----------
const foreign = () => group(records.filter(r => r.currency !== 'EUR' && r.amount > 0), r => r.currency);
function openRates() {
  const f = foreign();
  $('#ratesBody').innerHTML = f.size ? `<p class="note">${T('ratesHelp')}</p>` + [...f].map(([c, g]) => { const ok = g.filter(r => r.eur), a = ok.reduce((s, r) => s + r.amount, 0), e = ok.reduce((s, r) => s + r.eur, 0); return `<label>1 € = ${esc(c)} (${T('ratesN', g.length)})<input inputmode="decimal" data-cur="${esc(c)}" value="${e ? dec((a / e).toFixed(3)) : ''}"></label>`; }).join('') : `<p>${T('allEur')}</p>`;
  document.querySelectorAll('#ratesBody input').forEach(i => { i.dataset.old = i.value; });
  $('#ratesErr').textContent = ''; $('#ratesAuto').hidden = !f.size; $('#rates').showModal();
}
$('#ratesCancel').onclick = () => $('#rates').close();
$('#ratesForm').addEventListener('submit', e => {
  e.preventDefault(); const f = foreign(), ch = [...document.querySelectorAll('#ratesBody input')].filter(i => i.value !== i.dataset.old).map(i => [i.dataset.cur, Number(i.value.trim().replace(',', '.'))]);
  if (ch.some(([, v]) => !(v > 0))) { $('#ratesErr').textContent = T('vRate'); return; }
  for (const [c, v] of ch) for (const r of f.get(c)) r.eur = Math.round(r.amount / v * 100) / 100;
  save(); $('#rates').close(); render();
});
$('#ratesAuto').onclick = async () => {
  if (busy) { $('#ratesErr').textContent = T('ratesBusy'); return; }
  const old = [...foreign().values()].flat().filter(r => r.date.length === 10).map(r => [r, r.eur]);
  for (const [r] of old) r.eur = null;
  $('#rates').close(); await enrich();
  for (const [r, v] of old) if (r.eur === null) r.eur = v;
  save(); render();
};

// Vlastita potvrda: ugrađeni confirm() ne radi pouzdano kad je aplikacija u okviru druge stranice.
function ask(text) {
  return new Promise(done => {
    const d = $('#ask'); let yes = false; $('#askText').textContent = text;
    $('#askYes').onclick = () => { yes = true; d.close(); }; $('#askNo').onclick = () => d.close();
    d.onclose = () => done(yes); d.showModal();
  });
}
function fillGuide() {
  const g = GUIDE[lang()]; $('#guideTitle').textContent = g.title;
  $('#guideBody').innerHTML = `<p>${esc(g.intro)}</p>` + g.s.map(([h, l]) => `<h3>${esc(h)}</h3><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
}
function openGuide() { fillGuide(); $('#guide').showModal(); $('#guide').scrollTop = 0; }
$('#guideX').onclick = () => $('#guide').close();

// Primjer s izmišljenim punjenjima; ne sprema se i ne dira prave podatke.
function demoOn() {
  if (kept) return;
  const P = [['Zagreb', 'HR', 45.79, 16.07, 9], ['Rijeka', 'HR', 45.34, 14.41, 5], ['Zadar', 'HR', 44.12, 15.27, 4], ['Osijek', 'HR', 45.55, 18.69, 2], ['Ljubljana', 'SI', 46.06, 14.51, 6], ['Koper', 'SI', 45.55, 13.73, 2], ['Wien', 'AT', 48.2, 16.37, 7], ['Salzburg', 'AT', 47.81, 13.04, 4], ['Klagenfurt', 'AT', 46.62, 14.31, 3], ['München', 'DE', 48.14, 11.58, 5], ['Nürnberg', 'DE', 49.45, 11.08, 2], ['Venezia', 'IT', 45.49, 12.24, 3], ['Verona', 'IT', 45.44, 10.99, 2], ['Praha', 'CZ', 50.08, 14.44, 3], ['Wrocław', 'PL', 51.11, 17.04, 2]];
  let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  kept = records; records = [];
  for (const [station, country_code, lat, lon, n] of P) for (let i = 0; i < n; i++) {
    const e = Math.round((18 + rnd() * 38) * 10) / 10, c = Math.round(e * (0.34 + rnd() * 0.16) * 100) / 100, p = x => String(x).padStart(2, '0');
    records.push({ invoice: `DEMO-${records.length + 1}`, date: `${2024 + Math.floor(rnd() * 3)}-${p(1 + Math.floor(rnd() * 12))}-${p(1 + Math.floor(rnd() * 28))}`, country_code, station, address: '', lat, lon, kwh: e, minutes: 0, amount: c, currency: 'EUR', eur: c });
  }
  resetFilters(); render();
}
function demoOff() { if (!kept) return; records = kept; kept = null; resetFilters(); render(); }
function resetFilters() { $('#fYear').value = ''; $('#fCountry').value = ''; $('#fText').value = ''; }

const ACT = {
  import: () => $('#file').click(), add: () => openEdit(null),
  json: () => download(T('fileName') + '-backup.json', JSON.stringify(records, null, 1), 'application/json'),
  csv: () => { const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, n = v => v === null ? '' : dec(v), sep = lang() === 'en' ? ',' : ';';
    download(T('fileName') + '.csv', '\ufeff' + [[T('csvInv'), T('date'), T('station'), T('country'), 'kWh', T('csvMin'), T('csvAmt'), T('csvCur'), 'EUR', ...(cur === 'EUR' ? [] : [cur])].join(sep), ...records.map(r => [q(r.invoice), q(r.date), q(sname(r)), q(cname(r)), n(r.kwh), n(r.minutes), n(r.amount), q(r.currency), n(r.eur), ...(cur === 'EUR' ? [] : [n(val(r) === null ? null : Math.round(val(r) * 100) / 100)])].join(sep))].join('\r\n'), 'text/csv'); },
  fit: () => fit(), full: toggleFull, rates: openRates,
  wipe: () => ask(T('wipeQ', records.length)).then(ok => { if (!ok) return; if (kept) { demoOff(); return; } records = []; save(); $('#importResult').hidden = true; showResult = null; render(); }),
  guide: openGuide, demo: demoOn, demoOff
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
$('#lang').onchange = e => { ui.lang = e.target.value; saveUi(); setLang(ui.lang); applyLang(); fillFilters(); const rs = filtered(); renderStats(rs); renderList(rs); renderMap(rs, false); };
// Prvi put prema jeziku uređaja; tko već ima podatke, ostaje na hrvatskom dok ne odabere drugo.
if (!LANGS.includes(ui.lang)) { const n = (navigator.language || '').slice(0, 2); ui.lang = records.length || ['hr', 'bs', 'sr', 'sl'].includes(n) ? 'hr' : n === 'de' ? 'de' : 'en'; }
// Poveznice: ?lang=de odabire jezik, #upute otvara upute, #primjer otvara primjer.
const wanted = new URLSearchParams(location.search).get('lang');
if (LANGS.includes(wanted)) ui.lang = wanted;
const REGION = { US: 'USD', GB: 'GBP', CH: 'CHF', JP: 'JPY', CA: 'CAD', AU: 'AUD', CN: 'CNY', CZ: 'CZK', PL: 'PLN', HU: 'HUF', RO: 'RON', SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', TR: 'TRY', IL: 'ILS', KR: 'KRW', TW: 'TWD', HK: 'HKD', SG: 'SGD', TH: 'THB', NZ: 'NZD', MX: 'MXN', AE: 'AED' };
if (!CURS.includes(ui.cur)) ui.cur = records.length ? 'EUR' : REGION[(navigator.language || '').split('-').at(-1)] || 'EUR';
setLang(ui.lang); applyLang();
if (!missingDays(ui.cur).length) useCur(ui.cur); else { fxBusy = true; loadRates(ui.cur).then(() => useCur(ui.cur)).catch(() => { $('#curNote').textContent = T('curFail'); $('#curNote').hidden = false; }).finally(() => { fxBusy = false; render(); }); }
$('#cur').onchange = e => setCur(e.target.value);
if (window.top !== window) { $('#framed').hidden = false; $('#ownTab').href = location.origin + location.pathname + '?lang=' + ui.lang; }
if (location.hash === '#primjer') demoOn(); else render();
if (location.hash === '#upute') openGuide();
enrich();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
