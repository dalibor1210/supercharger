import { parseInvoice, toLines, COUNTRIES } from './parser.js';

const KEY = 'punjenja-podaci-v1', MAPKEY = 'punjenja-karta';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (d) => new Intl.NumberFormat('hr-HR', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
const eur = n => nf(2).format(n) + ' €', kwh = n => nf(1).format(n) + ' kWh', int = n => nf(0).format(n);
const MON = ['sij', 'velj', 'ožu', 'tra', 'svi', 'lip', 'srp', 'kol', 'ruj', 'lis', 'stu', 'pro'];
const cname = r => COUNTRIES[r.country_code] || r.country_code || 'Nepoznato';
// Datum može biti potpun (2026-04-07) ili samo mjesec (2026-11).
const fdate = d => { const [y, m, x] = (d || '').split('-'); return x ? `${+x}. ${+m}. ${y}.` : m ? `${MON[m - 1]} ${y}.` : 'bez datuma'; };

let records = [], map, layer, touched = false, busy = false, editing = null, saveOk = true;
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
const sum = rs => { const t = { n: rs.length, kwh: 0, eur: 0, paid: 0 };
  for (const r of rs) { t.kwh += r.kwh; t.eur += r.eur || 0; if (r.kwh) t.paid += r.eur || 0; }
  t.avg = t.kwh ? t.paid / t.kwh : 0; return t; };
const group = (rs, f) => { const m = new Map(); for (const r of rs) { const k = f(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return m; };
const filtered = () => records.filter(r => (!$('#fYear').value || r.date.startsWith($('#fYear').value)) && (!$('#fCountry').value || r.country_code === $('#fCountry').value));

function fillFilters() {
  const set = (el, all, opts) => { const v = el.value; el.innerHTML = `<option value="">${all}</option>` + opts.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join(''); el.value = opts.some(o => o[0] === v) ? v : ''; };
  set($('#fYear'), 'Sve godine', [...new Set(records.map(r => r.date.slice(0, 4)).filter(Boolean))].sort().reverse().map(y => [y, y + '.']));
  set($('#fCountry'), 'Sve države', [...new Map(records.map(r => [r.country_code, cname(r)]))].sort((a, b) => a[1].localeCompare(b[1], 'hr')));
}

function renderStats(rs) {
  const t = sum(rs), row = c => `<tr>${c.map(x => `<td>${x}</td>`).join('')}</tr>`;
  const by = f => [...group(rs, f).values()].map(g => [g[0], sum(g)]).sort((a, b) => b[1].n - a[1].n || b[1].eur - a[1].eur);
  const st = by(r => r.station + '|' + r.country_code);
  $('#kpis').innerHTML = [['Ukupno punjenja', int(t.n)], ['Ukupno kWh', nf(1).format(t.kwh)], ['Ukupno EUR', eur(t.eur)], ['Punjači', st.length]]
    .map(([l, v]) => `<div class="kpi"><div class="label">${l}</div><div class="val">${v}</div></div>`).join('');
  $('#countryTable tbody').innerHTML = by(cname).map(([r, x]) => row([esc(cname(r)), x.n, nf(1).format(x.kwh), eur(x.eur)])).join('');
  $('#stationTable tbody').innerHTML = st.map(([r, x]) => row([esc(r.station), esc(cname(r)), x.n, nf(1).format(x.kwh), eur(x.eur)])).join('');
  const missing = rs.filter(r => r.eur === null).length;
  $('#statNote').textContent = missing ? `Bez preračuna u eure: ${missing}. Iznos upiši u popisu punjenja.` : '';
}

function renderList(rs) {
  const s = [...rs].sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || b.invoice.localeCompare(a.invoice));
  $('#v-list').innerHTML = `<p class="note">Dodirni punjenje za ispravak.</p>` + s.map(r => `<button class="item" data-edit="${esc(r.invoice)}"><b>${esc(r.station)}</b><b>${r.eur === null ? `${nf(2).format(r.amount)} ${esc(r.currency)}` : eur(r.eur)}</b><small>${fdate(r.date)} · ${esc(cname(r))}</small><small>${r.kwh ? kwh(r.kwh) : r.minutes ? r.minutes + ' min' : ''}</small></button>`).join('');
}

function renderMap(rs) {
  if (!window.L) { $('#mapNote').textContent = 'Karta se nije učitala. Provjeri vezu s internetom pa ponovno otvori aplikaciju.'; return; }
  if (!map) {
    map = L.map('map').setView([47.2, 15.2], 5);
    const osm = '&copy; OpenStreetMap';
    const maps = {
      'Standardna': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: osm }),
      'Satelitska': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics' }),
// Ista OSM karta, zatamnjena u pregledniku: ne treba ključ ni drugi poslužitelj.
      'Tamna': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: osm, className: 'dark-tiles' })
    };
    let chosen; try { chosen = localStorage.getItem(MAPKEY); } catch { /* nije bitno */ }
    (Object.hasOwn(maps, chosen) ? maps[chosen] : maps['Standardna']).addTo(map);
    L.control.layers(maps, null, { collapsed: false }).addTo(map);
    map.on('dragstart', () => { touched = true; });
    map.on('baselayerchange', e => { try { localStorage.setItem(MAPKEY, e.name); } catch { /* nije bitno */ } });
    layer = L.layerGroup().addTo(map);
  }
  map.invalidateSize(); layer.clearLayers();
  const pts = [], gs = [...group(rs, r => r.station + '|' + r.country_code).values()].sort((a, b) => b.length - a.length);
  let none = 0;
  for (const g of gs) {
    const c = g.find(r => r.lat !== null && r.lon !== null); if (!c) { none++; continue; }
    const t = sum(g); pts.push([c.lat, c.lon]);
    L.circleMarker([c.lat, c.lon], { radius: Math.min(18, 6 + t.n * 1.4), color: '#e31937', fillColor: '#e31937', fillOpacity: .65 })
      .bindPopup(`<b>${esc(c.station)}</b>, ${esc(cname(c))}<br>${t.n}× · ${kwh(t.kwh)}<br>${eur(t.eur)}`).addTo(layer);
  }
  if (pts.length && !touched) map.fitBounds(pts, { padding: [30, 30], maxZoom: 11 });
  $('#mapNote').textContent = (none ? (busy ? `Tražim položaje punjača, preostalo: ${none}` : `Bez položaja na karti: ${none}.`) : '');
}

function render() {
  const rs = (fillFilters(), filtered());
  $('#empty').hidden = records.length > 0;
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
        if (h) { for (const r of g) { r.lat = +(+h.lat).toFixed(3); r.lon = +(+h.lon).toFixed(3); } save(); renderMap(filtered()); }
        failed = 0;
      } catch { if (++failed === 3) break; }
      await pause();
    }
  } finally { busy = false; save(); renderMap(filtered()); }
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
const ACT = {
  import: () => $('#file').click(), add: () => openEdit(null),
  json: () => download('punjenja-kopija.json', JSON.stringify(records, null, 1), 'application/json'),
  csv: () => { const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, n = v => v === null ? '' : String(v).replace('.', ',');
    download('punjenja.csv', '\ufeff' + [['Račun', 'Datum', 'Punionica', 'Država', 'kWh', 'Minute', 'Iznos', 'Valuta', 'EUR'].join(';'), ...records.map(r => [q(r.invoice), q(r.date), q(r.station), q(cname(r)), n(r.kwh), n(r.minutes), n(r.amount), q(r.currency), n(r.eur)].join(';'))].join('\r\n'), 'text/csv'); },
  wipe: () => { if (confirm(`Obrisati svih ${records.length} punjenja s ovog uređaja? To se ne može poništiti.`)) { records = []; save(); $('#importResult').hidden = true; render(); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) ACT[d.act](); else if (d.edit) openEdit(d.edit);
});
$('#file').addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await importFiles(f); });
$('#fYear').onchange = $('#fCountry').onchange = () => { touched = false; render(); };
// Leaflet se učitava prije ovog modula (defer), pa je karta odmah spremna.
render();
enrich();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
