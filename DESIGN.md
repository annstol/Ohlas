# Architektura a hranice systému

[Obsah](README.md) · [Kontrakty API](docs/DATA.md) · [Soukromí](SECURITY.md)

## Technologie

| Vrstva | Volba | Důvod |
|---|---|---|
| Rozhraní | HTML, CSS a moduly JavaScriptu bez frameworku | Málo závislostí, moduly lze testovat přímo v Node.js |
| Graf | D3 (tvar křivky), vlastní SVG | Kontrola nad mezerami v měření |
| Rozpoznávání | Teachable Machine s TensorFlow.js, MediaPipe | Běží v prohlížeči, viz [ADR 01](docs/decisions/README.md) |
| Server | Rozhraní Cloudflare Workers | Jeden soubor obslouží stránku i API |
| Databáze | D1, tedy SQLite přístupné ze serveru přes vazbu `DB` | Relace, unikátní klíče a dávkový zápis |
| Hesla | Argon2id z `@noble/hashes` | Hotová knihovna místo vlastní kryptografie |
| Text | OpenAI Responses API, volá pouze server | Klíč `OPENAI_API_KEY` se nedostane do prohlížeče |
| Sestavení a testy | esbuild, vestavěný `node --test` | Jediné dvě přímé závislosti npm jsou `esbuild` a `@noble/hashes` |

## Kde vznikají data

```mermaid
flowchart TB
 subgraph B["Zařízení diváka"]
  V["Video a ovládání"] --> P["player.js"]
  K["Kamera"] --> C["camera.js a Teachable Machine"]
  C <-->|"snímek a příznaky"| F["face-worker.js a MediaPipe"]
  C -->|"stav a značka"| P
  P --> E["Exposure"]
  P --> A["app.js a editor"]
  A --> T["timeline.js a recommend.js"]
  A <--> L["Lokální stav"]
 end
 V <--> Y["Poskytovatel videa"]
 E -->|"souhrny po úsecích"| W["HTTP Worker"]
 A <-->|"JSON"| W
 W <--> D[("D1")]
 W <-->|"vybraný text a statistiky"| G["OpenAI Responses API"]
```

`face-worker.js` běží v prohlížeči. `worker/index.js` běží na serveru. Shodné slovo v názvech může mást. První pracuje s pixely, druhý s HTTP požadavky. V prohlížeči zůstává i výpočet doporučení. Kód pro společný kontext shrnutí sdílí klient a server.

## Součásti a odpovědnost

| Soubor | Vstup → výstup | Rozhoduje o |
|---|---|---|
| [app.js](web/app.js) | data API, URL a akce → obrazovka | řazení, přihlášení, stav editoru, náhradní data |
| [catalog.js](web/catalog.js) a [demo.js](web/demo.js) | katalog a modelové záznamy → karty a ukázky | identita a délka filmu, režim bez historie |
| [player.js](web/player.js) | zdroj a čas → postup, značky a dávky | pauza, časový posun, uvolnění kamery a náhledy |
| [camera.js](web/camera.js), [attention.js](web/attention.js), [face-worker.js](web/face-worker.js) | snímek → stav a odhad reakce | kalibrace a podmínky rozpoznání |
| [measure.js](web/measure.js) | stav, čas, délka vzorku → úsek | odklad odvrácení, revize, omezení délky |
| [timeline.js](web/timeline.js) | úseky → SVG a značky | vyhlazení, rozložení a odhad vrcholů |
| [recommend.js](web/recommend.js) | historie a publikum → pořadí s důvodem | podobnost, žánr a pozornost |
| [insights.js](web/insights.js) | veřejná data → výběr pro shrnutí | pokrytí, výňatky a rychlá odpověď |
| [index.js](worker/index.js) | HTTP → odpověď a SQL | oprávnění, validace, agregace a cache |
| [ai.js](worker/ai.js) | omezený kontext → text | režim modelu, rozpočet, časový limit |

## Zápis jedné scény

```mermaid
sequenceDiagram
 participant D as Divák
 participant B as Prohlížeč
 participant W as Server
 participant S as D1
 D->>B: Palec v čase 00:47
 B->>B: Ověření duplicity a zápis značky
 B->>B: Zvýšení počítadla v úseku
 Note over B,W: Odesílá se dávka přibližně po 10 s a při ukončení
 alt Přihlášený divák
  B->>W: POST measure v relaci
 W->>S: Vložit nebo nahradit starší revizi
  B->>W: POST progress v relaci
  W->>S: Uložit soukromý průběh
 else Host
  B->>B: Uložit průběh v prohlížeči
 end
 D->>B: Vybrat scénu, popsat a zveřejnit
 B->>W: POST review v relaci
 W->>S: Zapsat veřejnou verzi a odstranit koncept
 W-->>B: Potvrzení
 B->>W: GET data
 W-->>B: Veřejný stav a vlastní knihovna
```

Tři zápisy mají různý význam a nejsou společnou transakcí. Vymazáním recenze se nemění dříve odeslané počítadlo. Odebrání scény v editoru upravuje výběr pro recenzi. Nepřepisuje průběh měření.

## Rozhraní a stavy

Aplikace používá HTML, CSS a moduly JavaScriptu bez serverového překreslení celé stránky při každé volbě. Hash v URL rozlišuje domov, detail a knihovnu. `load` načte společný stav, dekóduje JSON scén a průběhu a spojí vestavěný katalog s dalšími tituly. Cesty jako `#film/7` identifikují obsah, samy o sobě neudělují oprávnění.

Na hlavní straně má při shodě nejlepšího průměru výchozí přednost The Daily Dweebs, pokud je také mezi nejlepšími. Pro kartu se použijí dostupné skutečné publikované známky, při jejich absenci mohou nastoupit ukázkové. Pořadí katalogu při shodě průměru preferuje reálná hodnocení a poté vyšší počet. Nejde o žebříček omezený na určitý počet posledních dnů. U malého vzorku může jediná pětka předběhnout mnoho čtyřek.

Přehrávání je samostatný stav s vlastními posluchači. Při ukončení se odstraní klávesové zkratky, zastaví kamera a interval přehrávače, vyřeší čekající měření a uloží průběh. Rekapitulace může držet lokální zdroj pro opakování. Přechod do editoru předá značky. Při novém načtení stránky se mapování na lokální soubor z paměti ztratí.

## Provozní kompromisy

- `GET /api/data` sestavuje větší počáteční odpověď. S růstem recenzí roste objem přenosu. Pro větší katalog by měl být detail stránkovaný.
- Lokální zpracování omezuje přenos videa z kamery, ale spotřebovává výkon zařízení. Časovač 85 ms nezaručuje určitý počet snímků za sekundu.
- Server během sestavení vloží HTML do balíku. Ostatní zdroje poskytuje vazba `ASSETS`. D1 je dostupná pod `DB`. Změna HTML či serverového kódu vyžaduje nové sestavení.
- TensorFlow.js, Teachable Machine, MediaPipe, D3 a písma se načítají z vlastní domény. Výjimkou je YouTube: při přehrávání se z `youtube.com` načte skript `iframe_api` a vložený přehrávač, viz [bezpečnost](SECURITY.md#známá-slabá-místa). `package-lock.json` pokrývá závislosti npm, nikoli celý obsah adresáře web. Přiložené licenční texty zůstávají u příslušných komponent. Před další distribucí je nutné ověřit původ a oprávnění ke všem médiím.
