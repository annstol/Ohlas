# Ohlas · Filmové recenze v čase

**Který film stojí za večer a proč?** Dva filmy mohou mít čtyři hvězdičky. U jednoho se diváci shodnou na skvělém závěru. U druhého závěr rozděluje publikum. Ohlas propojuje hodnocení s průběhem sledování a s komentáři u konkrétních scén. Čtenář si může ověřit, z čeho autor recenze vychází.

[Otevřít aplikaci](https://film-mate.classicpaper16.chatgpt.site/) · [Ukázka k obhajobě](docs/OBHAJOBA.md) · [Bezpečnost a soukromí](SECURITY.md) · [Protokol 43 testů](evidence/testy.txt)

**Téma** – recenze filmů · **Rozhraní** – čeština · **Automatické testy** – 24. 12. 2026, 43 z 43 · **Ruční zkoušky** – [plán M1–M8](docs/TESTING.md#ruční-zkoušky-k-provedení), zatím bez zapsaných výsledků

## Jak aplikace funguje

1. Divák pustí film a během něj označuje scény tlačítkem nebo klávesou. Kameru může zapnout, ale nemusí.
2. Pokud ji zapne, modely přímo v prohlížeči odhadnou, zda se dívá na obrazovku, a rozpoznají palec, úsměv, úžas nebo smutek. Aplikace pracuje s výsledkem odhadu, snímky na server neposílá.
3. Film je rozdělený na úseky po 10 nebo 30 sekundách. Na server odcházejí součty za úsek: kolik času divák sledoval obrazovku, kolik ne a kolik bylo reakcí.
4. Jakmile má úsek alespoň pět přehrání, zobrazí se ve společném grafu. Průměrná pozornost vyžaduje navíc pět dostatečně dlouhých měření.
5. Po filmu divák vybere scény, připíše důvod a recenzi uloží jako koncept, nebo zveřejní.

Prohlížečová část je v JavaScriptu bez frameworku. Server používá rozhraní Cloudflare Workers a databázi D1 (SQLite). Přehled je v [architektuře](DESIGN.md#technologie). Technický název projektu v kódu a v adrese je `film-mate`.

## Jak si ověřit hlavní myšlenku

1. Na detailu filmu otevři graf publika. U reakce sleduj podíl přehrání a u křivky odhad pozornosti. Zkontroluj, zda jde o ukázková data.
2. Pusť film. Kameru můžeš odmítnout. Označ výraznou scénu palcem a jinou třeba úsměvem.
3. Ukonči sledování a porovnej své reakce s publikem. Při psaní recenze otevři tlačítkem ▶ náhled scény. Doplň, proč tě zaujala.
4. Vyber scény k publikování, zkontroluj případné spoilery a rozhodni, jestli text uložit jako koncept, nebo zveřejnit. K uložení recenze je potřeba účet.

## Mapa dokumentace

| Otázka | Kde hledat |
|---|---|
| Pro koho byl Ohlas navržen a kdy splnil účel? | [Zadání, požadavky a scénáře](docs/PROJECT.md) |
| Kde běží jednotlivé části a jak probíhá zápis? | [Architektura a sekvence](DESIGN.md) |
| Co se stane při pauze, přetočení, ztrátě tváře a návratu? | [Přehrávání a měření](docs/MERENI.md) |
| Co přesně znamená procento pod filmem? | [Výpočty, příklad a doporučení](docs/ANALYTIKA.md) |
| Co je strojové učení, co je pravidlo a co generuje OpenAI? | [Modely a vstupy](docs/AI.md) |
| Kdo má právo číst a měnit záznamy? | [API, databáze a životní cyklus](docs/DATA.md) |
| Která tvrzení lze doložit? | [Bezpečnost](SECURITY.md) · [Reprodukce a ruční zkoušky](docs/TESTING.md) |
| Jaké alternativy připadaly v úvahu? | [Rozhodnutí](docs/decisions/README.md) · [Další práce](ROADMAP.md) |
| Jak upravit projekt s pomocí AI? | [Pravidla změn](AGENTS.md) · [Konvence](docs/CONVENTIONS.md) |

## Reprodukce

Z kořene projektu v Node.js 24 s npm spusť následující příkazy. První stáhne závislosti podle zámku verzí. Druhý připraví server včetně HTML a třetí použije prázdnou SQLite v paměti. Testy nepotřebují vlastní účet, klíč OpenAI ani kameru.

```sh
npm ci
npm run build
node --test
```

Objemné modely, knihovny a grafické podklady jsou v GitHub verzi zastoupeny kontrolními součty a skriptem pro stažení. Pro místní prohlížení s oddělenou databází viz [postup spuštění](docs/TESTING.md#místní-spuštění). Samotné otevření HTML ze souboru nestačí. Kód serveru najdeš ve [worker](worker), rozhraní ve [web](web), SQL v [drizzle](drizzle).

## Co je součástí tohoto vydání

Repozitář obsahuje kód prohlížečové i serverové části, databázové migrace 0000 až 0006, testy a dokumentaci. Neobsahuje produkční data, přístupové údaje ani historii vývoje před exportem, proto má Git jen několik commitů.

Publikovaný prototyp obsahuje i modelová data. Ukázkové hodnocení, křivka i shrnutí filmu bez skutečných ohlasů jsou předem připravené v [demo.js](web/demo.js) a nevypovídají o skutečném publiku. Přesnost rozpoznávání výrazu zatím nebyla změřena.

Bezpečnostní změny této verze se vztahují ke kódu v repozitáři. Publikovaná ukázka používá dřívější verzi.
