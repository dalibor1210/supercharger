// Tekstovi na tri jezika: [hrvatski, njemački, engleski]
import { isCountry } from './countries.js?v=12';
export const LANGS = ['hr', 'de', 'en'];
const D = {
  title: ['Supercharger Statistika & Karta', 'Supercharger Statistik & Karte', 'Supercharger Stats & Map'],
  subtitle: ['Lokalna analiza Tesla PDF/ZIP računa', 'Lokale Auswertung von Tesla-Rechnungen (PDF/ZIP)', 'Local analysis of Tesla PDF/ZIP invoices'],
  addInv: ['📂 Dodaj račune', '📂 Rechnungen hinzufügen', '📂 Add invoices'],
  ratesBtn: ['💱 Tečajevi', '💱 Wechselkurse', '💱 Exchange rates'],
  saveJson: ['Spremi kopiju JSON', 'Sicherung als JSON speichern', 'Save JSON backup'],
  loadJson: ['Učitaj kopiju JSON', 'JSON-Sicherung laden', 'Load JSON backup'],
  clear: ['🗑️ Očisti', '🗑️ Leeren', '🗑️ Clear'],
  guideBtn: ['❓ Upute', '❓ Anleitung', '❓ Guide'],
  framed: ['Aplikaciju gledaš unutar druge stranice. Za trajno spremanje podataka otvori je u zasebnoj kartici.', 'Du siehst die App innerhalb einer anderen Seite. Öffne sie in einem eigenen Tab, damit deine Daten dauerhaft gespeichert bleiben.', 'You are viewing the app inside another page. Open it in its own tab to keep your data saved.'],
  ownTab: ['Otvori u zasebnoj kartici ↗', 'In eigenem Tab öffnen ↗', 'Open in its own tab ↗'],
  demo: ['👀 Pogledaj primjer', '👀 Beispiel ansehen', '👀 See an example'], demoOn: ['Ovo su izmišljeni podaci za primjer.', 'Das sind erfundene Beispieldaten.', 'This is made-up example data.'], demoOff: ['Zatvori primjer', 'Beispiel schließen', 'Close example'],
  legal: ['Neslužbena aplikacija, nije povezana s Teslom. Autor: Dalibor Grakalic', 'Inoffizielle App, nicht mit Tesla verbunden. Autor: Dalibor Grakalic', 'Unofficial app, not affiliated with Tesla. Author: Dalibor Grakalic'],
  kofi: ['☕ Časti me kavom', '☕ Spendier mir einen Kaffee', '☕ Buy me a coffee'],
  currency: ['Valuta prikaza', 'Anzeigewährung', 'Display currency'],
  curLoad: ['Dohvaćam tečajeve…', 'Wechselkurse werden geladen…', 'Loading exchange rates…'],
  curFail: ['Tečajevi se nisu učitali, zato prikazujem eure. Provjeri vezu i odaberi valutu ponovno.', 'Die Wechselkurse konnten nicht geladen werden, daher siehst du Euro. Prüfe die Verbindung und wähle die Währung erneut.', 'Exchange rates did not load, so amounts are in euros. Check your connection and choose the currency again.'],
  language: ['Jezik', 'Sprache', 'Language'],
  empty: ['Dodirni „Dodaj račune“ i odaberi Tesline račune (ZIP ili PDF) ili svoju kopiju (JSON). Podaci ostaju samo u ovom pregledniku.', 'Tippe auf „Rechnungen hinzufügen“ und wähle deine Tesla-Rechnungen (ZIP oder PDF) oder deine Sicherung (JSON). Die Daten bleiben nur in diesem Browser.', 'Tap “Add invoices” and choose your Tesla invoices (ZIP or PDF) or your backup (JSON). Your data stays in this browser only.'],
  year: ['Godina', 'Jahr', 'Year'], country: ['Država', 'Land', 'Country'], search: ['Pretraži', 'Suchen', 'Search'],
  searchPh: ['Pretraži punjač, račun, grad...', 'Ladestation, Rechnung, Ort suchen...', 'Search charger, invoice, city...'],
  viewNav: ['Prikaz', 'Ansicht', 'View'],
  tabMap: ['🗺️ Karta', '🗺️ Karte', '🗺️ Map'], tabCountries: ['🏁 Po državama', '🏁 Nach Ländern', '🏁 By country'], tabStations: ['⚡ Po punjačima', '⚡ Nach Stationen', '⚡ By charger'], tabYears: ['📅 Po godinama', '📅 Nach Jahren', '📅 By year'], tabList: ['🧾 Računi', '🧾 Rechnungen', '🧾 Invoices'],
  layCountries: ['🌍 Države', '🌍 Länder', '🌍 Countries'], layStations: ['⚡ Punjači', '⚡ Stationen', '⚡ Chargers'], layCluster: ['🧲 Grupiraj', '🧲 Gruppieren', '🧲 Group'], showAll: ['⤢ Prikaži sve', '⤢ Alle zeigen', '⤢ Show all'],
  mapType: ['Vrsta karte', 'Kartentyp', 'Map type'], mapDark: ['Tamna karta (OSM)', 'Dunkle Karte (OSM)', 'Dark map (OSM)'], mapStd: ['Standardna (OSM)', 'Standard (OSM)', 'Standard (OSM)'], mapSat: ['Satelitska', 'Satellit', 'Satellite'],
  full: ['Karta preko cijelog ekrana', 'Karte im Vollbild', 'Full-screen map'], fullExit: ['Zatvori cijeli ekran', 'Vollbild beenden', 'Exit full screen'],
  sideTitle: ['Punjači na karti', 'Stationen auf der Karte', 'Chargers on the map'],
  addManual: ['➕ Upiši ručno', '➕ Manuell eintragen', '➕ Add manually'], excel: ['Izvoz za Excel', 'Export für Excel', 'Export for Excel'],
  date: ['Datum', 'Datum', 'Date'], station: ['Punionica', 'Ladestation', 'Charger'], energyK: ['Energija (kWh)', 'Energie (kWh)', 'Energy (kWh)'], amountE: ['Iznos ({0})', 'Betrag ({0})', 'Amount ({0})'],
  del: ['Obriši', 'Löschen', 'Delete'], cancel: ['Odustani', 'Abbrechen', 'Cancel'], save: ['Spremi', 'Speichern', 'Save'], close: ['Zatvori', 'Schließen', 'Close'],
  rates: ['Tečajevi', 'Wechselkurse', 'Exchange rates'], resetEcb: ['Vrati ECB', 'EZB-Kurse', 'Reset to ECB'],
  unknown: ['Nepoznato', 'Unbekannt', 'Unknown'], unknownSt: ['Nepoznata stanica', 'Unbekannte Station', 'Unknown charger'], noDate: ['bez datuma', 'ohne Datum', 'no date'],
  allYears: ['Sve godine', 'Alle Jahre', 'All years'], allCountries: ['Sve države', 'Alle Länder', 'All countries'], all: ['Sve', 'Alle', 'All'],
  kCharges: ['Punjenja', 'Ladevorgänge', 'Charges'], kLast: ['Zadnje: {0}', 'Zuletzt: {0}', 'Last: {0}'], kEnergy: ['Energija', 'Energie', 'Energy'], kAvg: ['Prosjek: {0}', 'Schnitt: {0}', 'Average: {0}'], kCost: ['Ukupni trošak', 'Gesamtkosten', 'Total cost'], kNoRate: ['Bez tečaja: {0}', 'Ohne Kurs: {0}', 'No rate: {0}'], kCountries: ['Države', 'Länder', 'Countries'], kStations: ['Punjači', 'Stationen', 'Chargers'], kUnique: ['Jedinstvenih lokacija', 'Verschiedene Standorte', 'Unique locations'],
  noData: ['Nema podataka.', 'Keine Daten.', 'No data.'], places: ['{0} lokacija', '{0} Standorte', '{0} locations'],
  tapFix: ['Dodirni punjenje za ispravak.', 'Tippe auf einen Ladevorgang, um ihn zu korrigieren.', 'Tap a charge to correct it.'],
  pinMany: ['Punjači: {0}, punjenja: {1}', 'Stationen: {0}, Ladevorgänge: {1}', 'Chargers: {0}, charges: {1}'],
  mapFail: ['Karta se nije učitala. Provjeri vezu s internetom pa ponovno otvori aplikaciju.', 'Die Karte wurde nicht geladen. Prüfe die Internetverbindung und öffne die App erneut.', 'The map did not load. Check your connection and reopen the app.'],
  locating: ['Tražim položaje punjača, preostalo: {0}', 'Standorte werden gesucht, noch offen: {0}', 'Finding charger locations, remaining: {0}'], noPlace: ['Bez položaja na karti: {0}.', 'Ohne Position auf der Karte: {0}.', 'Without a map location: {0}.'],
  reading: ['Čitam datoteke…', 'Dateien werden gelesen…', 'Reading files…'], readN: ['Pročitano računa: {0}', 'Gelesene Rechnungen: {0}', 'Invoices read: {0}'],
  added: ['Dodano: {0}.', 'Hinzugefügt: {0}.', 'Added: {0}.'], filled: ['Dopunjeno: {0}.', 'Ergänzt: {0}.', 'Completed: {0}.'], exists: ['Već postoji: {0}.', 'Bereits vorhanden: {0}.', 'Already there: {0}.'], notImp: ['Nije uvezeno: {0}', 'Nicht importiert: {0}', 'Not imported: {0}'],
  noStore: ['Preglednik nije dopustio spremanje. Izvezi kopiju prije zatvaranja.', 'Der Browser hat das Speichern nicht erlaubt. Speichere vor dem Schließen eine Sicherung.', 'The browser did not allow saving. Export a backup before closing.'],
  eZip: ['ZIP čitač se nije učitao', 'ZIP-Leser wurde nicht geladen', 'the ZIP reader did not load'], eNoCharges: ['nema punjenja u datoteci', 'keine Ladevorgänge in der Datei', 'no charges in the file'], eNoPdf: ['nema PDF računa u ZIP-u', 'keine PDF-Rechnungen im ZIP', 'no PDF invoices in the ZIP'], eType: ['nepoznata vrsta datoteke', 'unbekannter Dateityp', 'unknown file type'], eJson: ['datoteka nije ispravan JSON', 'die Datei ist kein gültiges JSON', 'the file is not valid JSON'],
  eInvoice: ['nema broja računa', 'keine Rechnungsnummer gefunden', 'no invoice number found'], eDate: ['datum nije pronađen', 'Datum nicht gefunden', 'date not found'], eAmount: ['iznos nije pronađen', 'Betrag nicht gefunden', 'amount not found'], eKwh: ['kWh nije pronađen', 'kWh nicht gefunden', 'kWh not found'], eKwhMany: ['više vrijednosti kWh', 'mehrere kWh-Werte', 'more than one kWh value'],
  editT: ['Ispravi punjenje', 'Ladevorgang korrigieren', 'Edit charge'], newT: ['Novo punjenje', 'Neuer Ladevorgang', 'New charge'], invoiceN: ['Račun {0}', 'Rechnung {0}', 'Invoice {0}'], onlyMonth: ['poznat je samo mjesec ({0})', 'nur der Monat ist bekannt ({0})', 'only the month is known ({0})'],
  vNum: ['kWh i iznos moraju biti brojevi, npr. 42,5.', 'kWh und Betrag müssen Zahlen sein, z. B. 42,5.', 'kWh and amount must be numbers, e.g. 42.5.'], vDate: ['Odaberi datum.', 'Wähle ein Datum.', 'Choose a date.'], vStore: ['Preglednik nije dopustio spremanje.', 'Der Browser hat das Speichern nicht erlaubt.', 'The browser did not allow saving.'],
  delQ: ['Obrisati ovo punjenje?', 'Diesen Ladevorgang löschen?', 'Delete this charge?'], wipeQ: ['Obrisati sva punjenja ({0}) s ovog uređaja? To se ne može poništiti.', 'Alle Ladevorgänge ({0}) von diesem Gerät löschen? Das kann nicht rückgängig gemacht werden.', 'Delete all charges ({0}) from this device? This cannot be undone.'],
  ratesHelp: ['Koliko strane valute vrijedi 1 €. Promjena vrijedi za sve račune u toj valuti.', 'Wie viel Fremdwährung 1 € entspricht. Die Änderung gilt für alle Rechnungen in dieser Währung.', 'How much foreign currency 1 € buys. A change applies to all invoices in that currency.'], ratesN: ['računa: {0}', 'Rechnungen: {0}', 'invoices: {0}'], allEur: ['Svi računi su u eurima.', 'Alle Rechnungen sind in Euro.', 'All invoices are in euros.'], vRate: ['Tečaj mora biti broj veći od nule, npr. 24,49.', 'Der Kurs muss eine Zahl größer als null sein, z. B. 24,49.', 'The rate must be a number above zero, e.g. 24.49.'], ratesBusy: ['Još tražim položaje punjača. Pokušaj za minutu.', 'Die Standorte werden noch gesucht. Versuche es in einer Minute.', 'Still finding charger locations. Try again in a minute.'],
  csvInv: ['Račun', 'Rechnung', 'Invoice'], csvMin: ['Minute', 'Minuten', 'Minutes'], csvAmt: ['Iznos', 'Betrag', 'Amount'], csvCur: ['Valuta', 'Währung', 'Currency'], fileName: ['punjenja', 'ladevorgaenge', 'charges']
};
let i = 0;
export const lang = () => LANGS[i];
export const setLang = l => { i = Math.max(0, LANGS.indexOf(l)); document.documentElement.lang = lang(); };
export const T = (k, ...a) => (D[k] ? D[k][i] : k).replace(/\{(\d)\}/g, (_, n) => a[n]);
export const known = k => Object.hasOwn(D, k);

const names = {};
export function country(c, l = lang()) {
  if (!isCountry(c)) return c;
  if (l === 'hr' && HR[c]) return HR[c];
  try { return (names[l] ??= new Intl.DisplayNames([l, 'en'], { type: 'region' })).of(c); } catch { return c; }
}
const HR = { US: 'SAD', GB: 'Velika Britanija', AE: 'UAE' };
const MON = [['sij', 'velj', 'ožu', 'tra', 'svi', 'lip', 'srp', 'kol', 'ruj', 'lis', 'stu', 'pro'], ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']];
// Datum može biti potpun (2026-04-07) ili samo mjesec (2026-11).
export function fdate(d) {
  const [y, m, x] = (d || '').split('-');
  if (!m) return T('noDate');
  const dot = i === 0 ? '.' : '';
  return !x ? `${MON[i][m - 1]} ${y}${dot}` : i === 0 ? `${+x}. ${+m}. ${y}.` : i === 1 ? `${x}.${m}.${y}` : `${+x} ${MON[2][m - 1]} ${y}`;
}
export const fyear = y => i === 0 ? y + '.' : y;
const nf = d => new Intl.NumberFormat(['hr-HR', 'de-DE', 'en-GB'][i], { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
export const num = (n, d) => nf(d).format(n);
// Iznos u valuti prikaza; jen, von i slične nemaju decimala, osim kod cijene po kWh.
let cur = 'EUR';
export const setMoney = c => { cur = c; };
export const symbol = (c = cur) => new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency').value;
export function eur(n, unit = false) {
  const o = { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', useGrouping: 'always' };
  const d = new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits;
  if (unit) o.minimumFractionDigits = o.maximumFractionDigits = d || 1;
  return new Intl.NumberFormat(['hr-HR', 'de-DE', 'en-GB'][i], o).format(n);
}
export const kwh = n => num(n, 1) + ' kWh';
export const dec = n => i === 2 ? String(n) : String(n).replace('.', ',');
