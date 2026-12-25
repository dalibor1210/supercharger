import { parseInvoice, toLines, COUNTRIES } from './parser.js';

const KEY = 'punjenja-podaci-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (d) => new Intl.NumberFormat('hr-HR', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
const eur = n => nf(2).format(n) + ' €', kwh = n => nf(1).format(n) + ' kWh', int = n => nf(0).format(n);
const MON = ['sij', 'velj', 'ožu', 'tra', 'svi', 'lip', 'srp', 'kol', 'ruj', 'lis', 'stu', 'pro'];
const cname = r => COUNTRIES[r.country_code] || r.country_code || 'Nepoznato';
// Datum može biti potpun (2026-04-07) ili samo mjesec (2026-11).
const fdate = d => { const [y, m, x] = (d || '').split('-'); return x ? `${+x}. ${+m}. ${y}.` : m ? `${MON[m - 1]} ${y}.` : 'bez datuma'; };

let records = [], view = 'stats', map, layer, picked = null, editing = null, saveOk = true;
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

function table(head, groups) {
  return `<table><thead><tr><th scope="col">${head}</th><th scope="col">Broj</th><th scope="col">Trošak</th><th scope="col">€/kWh</th></tr></thead><tbody>` +
    groups.map(([k, sub, rs]) => { const t = sum(rs); return `<tr><td>${esc(k)}<small>${sub ? esc(sub) + ' · ' : ''}${kwh(t.kwh)}</small></td><td>${t.n}</td><td>${eur(t.eur)}</td><td>${t.avg ? nf(2).format(t.avg) : '–'}</td></tr>`; }).join('') + '</tbody></table>';
}

function buckets(rs) {
  const y = $('#fYear').value;
  if (y) return MON.map((m, i) => ({ id: `${y}-${String(i + 1).padStart(2, '0')}`, label: m, long: `${m} ${y}.` })).map(b => ({ ...b, t: sum(rs.filter(r => r.date.startsWith(b.id))) }));
  return [...new Set(rs.map(r => r.date.slice(0, 4)).filter(Boolean))].sort().map(b => ({ id: b, label: b + '.', long: b + '.', t: sum(rs.filter(r => r.date.startsWith(b))) }));
}

function renderStats(rs) {
  const t = sum(rs), bs = buckets(rs), max = Math.max(1, ...bs.map(b => b.t.eur));
  const st = [...group(rs, r => r.station + '|' + r.country_code)].map(([, g]) => [g[0].station, cname(g[0]), g]).sort((a, b) => b[2].length - a[2].length || sum(b[2]).eur - sum(a[2]).eur);
  const co = [...group(rs, cname)].map(([k, g]) => [k, '', g]).sort((a, b) => b[2].length - a[2].length);
  if (!bs.some(b => b.id === picked)) picked = (bs.filter(b => b.t.n).at(-1) || {}).id;
  const p = bs.find(b => b.id === picked), missing = rs.filter(r => r.eur === null).length, permin = rs.filter(r => !r.kwh).length;
  $('#v-stats').innerHTML = `
  <div class="hero"><strong>${eur(t.eur)}</strong><span>ukupno za ${int(t.n)} ${t.n % 10 === 1 && t.n % 100 !== 11 ? 'račun' : 'računa'}</span></div>
  <div class="facts"><div><b>${kwh(t.kwh)}</b><small>energija</small></div><div><b>${nf(2).format(t.avg)} €</b><small>po kWh</small></div><div><b>${st.length}</b><small>punionica</small></div></div>
  ${bs.length ? `<h2>Trošak po ${$('#fYear').value ? 'mjesecima' : 'godinama'}</h2><div class="chart"><p class="read" aria-live="polite">${p ? `<b>${p.long}</b> ${eur(p.t.eur)} · ${kwh(p.t.kwh)} · ${p.t.n}×` : ''}</p>
  <div class="bars">${bs.map(b => `<button data-pick="${b.id}" aria-pressed="${b.id === picked}" aria-label="${b.long} ${eur(b.t.eur)}"><i style="height:${b.t.eur / max * 100}%"></i></button>`).join('')}</div>
  <div class="axis" aria-hidden="true">${bs.map(b => `<span>${b.label}</span>`).join('')}</div></div>` : ''}
  <h2>Države</h2>${table('Država', co)}
  <h2>Punionice</h2>${table('Punionica', st)}
  ${permin ? `<p class="note">Bez kWh na računu (naplata po minuti): ${permin}. Ulazi u trošak, ali ne u prosječnu cijenu.</p>` : ''}
  ${missing ? `<p class="note">Bez preračuna u eure: ${missing}. Iznos upiši u popisu punjenja.</p>` : ''}`;
}

function renderList(rs) {
  const s = [...rs].sort((a, b) => (b.date || '0').localeCompare(a.date || '0') || b.invoice.localeCompare(a.invoice));
  $('#v-list').innerHTML = `<p class="note">Dodirni punjenje za ispravak.</p>` + s.map(r => `<button class="item" data-edit="${esc(r.invoice)}"><b>${esc(r.station)}</b><b>${r.eur === null ? `${nf(2).format(r.amount)} ${esc(r.currency)}` : eur(r.eur)}</b><small>${fdate(r.date)} · ${esc(cname(r))}</small><small>${r.kwh ? kwh(r.kwh) : r.minutes ? r.minutes + ' min' : ''}</small></button>`).join('');
}

function renderMap(rs) {
  if (!window.L) { $('#mapNote').textContent = 'Karta se nije učitala. Provjeri vezu s internetom pa ponovno otvori aplikaciju.'; return; }
  if (!map) {
    map = L.map('map').setView([46, 14.5], 6);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }
  map.invalidateSize(); layer.clearLayers();
  const pts = [], gs = [...group(rs, r => r.station + '|' + r.country_code).values()].sort((a, b) => b.length - a.length);
  let none = 0;
  for (const g of gs) {
    const c = g.find(r => r.lat !== null && r.lon !== null); if (!c) { none++; continue; }
    const t = sum(g); pts.push([c.lat, c.lon]);
    L.circleMarker([c.lat, c.lon], { radius: 6 + Math.sqrt(t.n) * 3, color: '#fff', weight: 2, fillColor: '#08755f', fillOpacity: .85 })
      .bindPopup(`<b>${esc(c.station)}</b>, ${esc(cname(c))}<br>${t.n}× · ${kwh(t.kwh)}<br>${eur(t.eur)}`).addTo(layer);
  }
  if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 11 });
  $('#mapNote').textContent = 'Položaji su približni; veći krug znači više punjenja.' + (none ? ` Bez položaja na karti: ${none}.` : '');
}

function render() {
  const has = records.length > 0; fillFilters();
  $('#empty').hidden = has || view === 'data'; $('#filters').hidden = !has || view === 'data';
  for (const v of ['stats', 'map', 'list', 'data']) $('#v-' + v).hidden = v !== view || (!has && v !== 'data');
  document.querySelectorAll('nav button').forEach(b => b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (!has) return;
  const rs = filtered();
  if (view === 'stats') renderStats(rs); else if (view === 'list') renderList(rs); else if (view === 'map') renderMap(rs);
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
  view = 'data'; render();
  const out = $('#importResult'), found = [], errors = [];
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
    else if (o.date.length < 10 && n.date.length === 10) { o.date = n.date; fixed++; } else same++;
  }
  records = [...by.values()];
  for (const r of records) if (r.lat === null) { const k = records.find(x => x.lat !== null && x.station === r.station && x.country_code === r.country_code); if (k) { r.lat = k.lat; r.lon = k.lon; } }
  save();
  const done = () => { out.innerHTML = `<p><b>Dodano: ${added}.</b>${fixed ? ` Dopunjen datum: ${fixed}.` : ''}${same ? ` Već postoji: ${same}.` : ''}</p>${saveOk ? '' : '<p class="err">Preglednik nije dopustio spremanje. Izvezi kopiju prije zatvaranja.</p>'}${errors.length ? `<p class="err">Nije uvezeno: ${errors.length}</p><ul>${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}`; };
  done(); fillFilters(); await enrich(); done();
}

// Dopuna za nove račune: tečaj ECB-a i položaj punionice (šalje se samo naziv i pošta punionice).
async function enrich() {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); };
  for (const r of records.filter(r => r.eur === null && r.date.length === 10)) try {
    const rate = (await get(`https://api.frankfurter.dev/v1/${r.date}?base=EUR&symbols=${encodeURIComponent(r.currency)}`)).rates[r.currency];
    if (rate > 0) r.eur = Math.round(r.amount / rate * 100) / 100;
  } catch { /* iznos se može upisati ručno */ }
  for (const g of group(records.filter(r => r.lat === null && r.station !== 'Nepoznata stanica'), r => r.station + '|' + r.country_code).values()) try {
    const h = await get('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=' + g[0].country_code.toLowerCase() + '&q=' + encodeURIComponent(g[0].station));
    if (h[0]) for (const r of g) { r.lat = +(+h[0].lat).toFixed(3); r.lon = +(+h[0].lon).toFixed(3); }
    await new Promise(ok => setTimeout(ok, 1100));
  } catch { /* ostaje bez položaja */ }
  save();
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
  $('#edit').close(); if (view === 'data') view = 'list'; render(); if (r.lat === null) enrich().then(render);
});
$('#editCancel').onclick = () => $('#edit').close();
$('#editDel').onclick = () => { if (confirm('Obrisati ovo punjenje?')) { records = records.filter(r => r !== editing); save(); $('#edit').close(); render(); } };

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const ACT = {
  import: () => $('#file').click(), add: () => openEdit(null),
  json: () => download('punjenja-kopija.json', JSON.stringify(records, null, 1), 'application/json'),
  csv: () => { const q = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, n = v => v === null ? '' : String(v).replace('.', ',');
    download('punjenja.csv', '\ufeff' + [['Račun', 'Datum', 'Punionica', 'Država', 'kWh', 'Minute', 'Iznos', 'Valuta', 'EUR'].join(';'), ...records.map(r => [q(r.invoice), q(r.date), q(r.station), q(cname(r)), n(r.kwh), n(r.minutes), n(r.amount), q(r.currency), n(r.eur)].join(';'))].join('\r\n'), 'text/csv'); },
  wipe: () => { if (confirm(`Obrisati svih ${records.length} punjenja s ovog uređaja? To se ne može poništiti.`)) { records = []; save(); $('#importResult').innerHTML = ''; view = 'stats'; render(); } }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) ACT[d.act](); else if (d.view) { view = d.view; render(); scrollTo(0, 0); } else if (d.edit) openEdit(d.edit); else if (d.pick) { picked = d.pick; renderStats(filtered()); }
});
$('#file').addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await importFiles(f); });
$('#fYear').onchange = $('#fCountry').onchange = render;
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
