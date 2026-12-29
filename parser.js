// Čitanje Teslinih računa. Ulaz su retci s koordinatama stupaca, izlaz jedan zapis.
export const COUNTRIES = {
  HR: 'Hrvatska', SI: 'Slovenija', AT: 'Austrija', DE: 'Njemačka', IT: 'Italija', CZ: 'Češka', PL: 'Poljska',
  HU: 'Mađarska', SK: 'Slovačka', CH: 'Švicarska', FR: 'Francuska', NL: 'Nizozemska', BE: 'Belgija', LU: 'Luksemburg',
  RS: 'Srbija', BA: 'Bosna i Hercegovina', ME: 'Crna Gora', RO: 'Rumunjska', BG: 'Bugarska', GR: 'Grčka',
  ES: 'Španjolska', PT: 'Portugal', DK: 'Danska', SE: 'Švedska', NO: 'Norveška', FI: 'Finska', IE: 'Irska', GB: 'Ujedinjeno Kraljevstvo', LT: 'Litva', LV: 'Latvija', EE: 'Estonija',
  LI: 'Lihtenštajn', TR: 'Turska', US: 'Sjedinjene Države', CA: 'Kanada'
};
const PREFIX = { 4015: 'AT', 4037: 'SI', 4039: 'HR', 4020: 'DE', 4060: 'IT', 4033: 'PL', 4032: 'CZ', 4031: 'FR', 3000: 'US' };
const MONTHS = { jan: 1, feb: 2, mar: 3, 'mär': 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12 };
const pad = n => String(n).padStart(2, '0');

// items: [{str, x, y, w}] sa svih stranica (y raste prema dolje)
export function toLines(items) {
  const rows = [];
  for (const it of items.filter(i => i.str.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - it.y) < 2.5) row.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows.map(r => {
    r.items.sort((a, b) => a.x - b.x);
    let text = '', end = null;
    for (const i of r.items) {
      if (end !== null) text += i.x - end > 8 ? '   ' : i.x - end > 0.5 ? ' ' : '';
      text += i.str; end = i.x + i.w;
    }
    return { y: r.y, items: r.items, text: text.trim() };
  });
}

function findDate(text) {
  let m = text.match(/^\s*(20\d\d)[\/.-](\d\d)[\/.-](\d\d)\b/m);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = text.match(/^\s*(\d{1,2})-(\p{L}{3})\p{L}*\.?-(20\d\d)/mu);
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(m[1])}`;
  return '';
}

function findStation(lines) {
  const i = lines.findIndex(l => /Ladestation|Nabíjecí stanice|Charging Location/i.test(l.text));
  if (i < 0) return stationByShape(lines);
  const head = lines[i].items.find(t => /Ladestation|Nabíjecí|Charging Location/i.test(t.str)) || lines[i].items[0];
  const out = [];
  for (const l of lines.slice(i + 1, i + 7)) {
    if (/Event-Datum|Datum ud|Beschreibung|Date of Event/.test(l.text)) break;
    const s = l.items.filter(t => t.x >= head.x - 12).map(t => t.str.trim()).join(' ').trim();
    if (/^S\/N/.test(s)) break;
    if (s) out.push(s);
    if (out.length === 4) break;
  }
  return out;
}

// Bez poznate oznake: adresa u desnom stupcu koja završava kraticom države, najbliža tablici.
function stationByShape(lines) {
  const end = lines.findIndex(l => ROW.test(l.text));
  const top = end < 0 ? lines : lines.slice(0, end), left = Math.min(...top.flatMap(l => l.items.map(t => t.x)));
  const col = x => top.map(l => l.items.filter(t => Math.abs(t.x - x) < 12).map(t => t.str.trim()).join(' ').trim());
  for (let i = top.length - 1; i >= 0; i--) for (const t of top[i].items) {
    if (t.x < left + 60) continue;
    const c = col(t.x), m = c[i].match(/^(?=.*\d)[A-Z0-9][A-Z0-9 -]{2,9} .+[ ,]([A-Z]{2})$/);
    if (!m || !COUNTRIES[m[1]]) continue;
    const out = [c[i]];
    for (let k = i - 1; k >= 0 && k >= i - 6 && out.length < 3; k--) {
      if (!c[k]) continue;
      out.unshift(c[k]);
      if (/^[^\d,]+, [^\d,]+$/.test(c[k])) return out; // npr. „Maribor, Slovenia“
    }
    return [c[i]];
  }
  return [];
}

// Redak tablice počinje datumom i sadrži količinu.
const ROW = /^\s*(?:20\d\d[\/.-]\d\d[\/.-]\d\d|\d{1,2}-\p{L}+\.?-20\d\d)\b.*\b(?:kWh|min)\b/u;
const num = s => Number(/,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''));
const qty = s => Number(/,/.test(s) && !/\./.test(s) ? s.replace(',', '.') : s.replace(/,/g, ''));

// Čitanje bez oslanjanja na riječi, za račune na ostalim jezicima. Teslin raspored je svuda isti:
// ispod tablice idu osnovica, porez i ukupno „(EUR) 19.97“. Iznos vrijedi samo ako se zbroj slaže.
function byShape(lines) {
  const rows = lines.filter(l => ROW.test(l.text));
  if (!rows.length) throw new Error('eDate');
  const all = (re) => rows.flatMap(l => [...l.text.matchAll(re)].map(m => qty(m[1])));
  const kwh = all(/(?:^|\s)(\d+(?:[.,]\d+)?) kWh/g).reduce((a, b) => a + b, 0);
  const minutes = kwh ? 0 : all(/(?:^|\s)(\d+(?:[.,]\d+)?) min\b/g).reduce((a, b) => a + b, 0);
  if (!kwh && !minutes) throw new Error('eKwh');
  const sums = [];
  for (const l of lines.slice(lines.indexOf(rows.at(-1)) + 1)) {
    const m = l.text.match(/^(.*\p{L}.*?)\s+(\d[\d.,]*)$/u); if (!m) continue;
    const v = num(m[2]), cur = (m[1].match(/\(([A-Z]{3})\)$/) || [])[1];
    if (cur && v > 0 && sums.some((a, i) => sums.some((b, k) => k > i && Math.abs(a + b - v) < 0.015)))
      return { kwh: Math.round(kwh * 1e4) / 1e4, minutes, amount: v, currency: cur };
    sums.push(v);
  }
  throw new Error('eAmount');
}

// Njemački i češki računi: provjereno na pravima.
function byWords(text, lines) {
  const total = text.match(/(?:Gesamtbetrag|Celková cena)\s*\(([A-Z]{3})\)\s+([\d.,]+)\s*$/m);
  if (!total) throw new Error('eAmount');
  const amount = num(total[2]), currency = total[1];

  const minutes = [...text.matchAll(/Stufe.*?(\d+) min\b/g)].reduce((s, m) => s + Number(m[1]), 0);
  let k = [...text.matchAll(/(?:^|\s)(\d+(?:\.\d+)?) kWh/gm)].map(m => Number(m[1]));
  if (!k.length) k = [...text.matchAll(/(?:^|\s{2,})(\d+\.\d{4})(?=\s{2,}|$)/gm)].map(m => Number(m[1]));
  if (!k.length && !minutes) throw new Error('eKwh');
  if (k.length > 1) return byShape(lines); // više tarifa: zbroji uz provjeru iznosa
  if (!Number.isFinite(amount)) throw new Error('eAmount');
  return { kwh: k[0] || 0, minutes, amount, currency };
}

export function parseInvoice(lines, fileName) {
  const text = lines.map(l => l.text).join('\n');
  const invoice = (fileName.match(/\d{4}P\d{10}/) || text.match(/\d{4}P\d{10}/) || [])[0];
  if (!invoice) throw new Error('eInvoice');
  const date = findDate(text);
  if (!date) throw new Error('eDate');

  const known = /Gesamtbetrag|Celková cena/.test(text);
  const { kwh, minutes, amount, currency } = known ? byWords(text, lines) : byShape(lines);

  const st = findStation(lines);
  const address = st.join(' | ');
  const cc = (address.match(/\b([A-Z]{2})$/) || [])[1];
  const country_code = COUNTRIES[cc] ? cc : PREFIX[invoice.slice(0, 4)] || '';
  let station = '';
  if (/^[^|,]+,/.test(st[0] || '')) station = st[0].split(',')[0].trim();
  else station = ((address.match(/(?:^|\| )(?=[^|]*\d)[A-Z0-9][A-Z0-9 -]{2,9} ([^|,]+?)(?:,[^|]*)?(?: [A-Z]{2})?$/) || [])[1] || '').trim();
  if (/Dugoselska/.test(address)) station = 'Rugvica';
  if (station === 'Otocac') station = 'Otočac';
  return { invoice, date, country_code, station: station || 'Nepoznata stanica', address, lat: null, lon: null,
    kwh, minutes, amount, currency, eur: currency === 'EUR' ? amount : null };
}
