# Supercharger Statistika & Karta

Aplikacija za mobitel i računalo: trošak, energija i karta Supercharger punjenja.

- pregled po godinama, državama i punjačima
- karta s tri podloge (standardna, satelitska i tamna), i preko cijelog ekrana
- hrvatski, njemački i engleski, s uputama u aplikaciji (`#upute`) i primjerom (`#primjer`)
- uvoz Teslinih računa (ZIP ili PDF) i datoteke JSON, ručni unos i ispravci
- izvoz u JSON (sigurnosna kopija) i CSV (Excel)

## Privatnost

U repozitoriju nema osobnih podataka. Punjenja se spremaju samo u preglednik uređaja.
Za nove račune aplikacija po potrebi dohvaća tečaj (frankfurter.dev, šalje datum i valutu)
i položaj punionice (OpenStreetMap Nominatim, šalje naziv punionice i državu).

## Objava

Settings → General → Change visibility → Public, zatim Settings → Pages → Branch: `main`, mapa `/ (root)` → Save.

Neslužbena aplikacija, nije povezana s Teslom. Karta: © OpenStreetMap, Leaflet. Granice država: Natural Earth (world-atlas). PDF.js i JSZip su u mapi `vendor` sa svojim licencama.
