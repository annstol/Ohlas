# Ověření a spuštění

[Obsah](../README.md) · [Výpis testů](../evidence/testy.txt) · [Bezpečnost](../SECURITY.md)

## Opakování výsledku

Testováno 24. 12. 2026 pomocí Node.js 24.24.0. Z kořene repozitáře spusť v uvedeném pořadí:

```sh
npm ci
npm run build
node --test --test-reporter=spec
```

Očekává se 41 úspěšných testů a nula selhání. Verze nasazeného projektu měla 36 testů. Pět navíc ověřuje vlastnosti popsané v dokumentaci. Časy běhu se mohou lišit. Při změně serveru sestav balík znovu, jinak lze omylem otestovat starý soubor dist/server/index.js.

| Soubor | Co ověřuje |
|---|---|
| [film](../tests/film.test.js) | Požadavky do sestaveného Workeru, koncept a publikaci, oddělení účtů, souhrny, ukládání a opakování dat |
| [privacy](../tests/privacy.test.js) | P1 až P5, výchozí stav hosta, původ, cookie, prahy agregace a rozsah shrnutí |
| [sadness](../tests/sadness.test.js) | Potvrzení a přerušení výrazu na umělých hodnotách koeficientů |
| [attention](../tests/attention.test.js) | Směr hlavy, klasifikaci a další pomocné funkce. Část starších testů se týká dřívějšího studijního prototypu. Nedokládají přítomnost studijního asistenta v Ohlasu |
| [insights](../tests/insights.test.js) | Prázdné úseky, části filmu a interpretaci poslední desetiny |
| [recommend](../tests/recommend.test.js) | Řazení, vyřazení zhlédnutých filmů a vysvětlení doporučení |
| [timeline](../tests/timeline.test.js) | Souřadnice, hustotu značek, oddělení osobní a veřejné řady a kolize vrcholů |

Databáze je SQLite v paměti. Testovací adaptér provádí příkazy postupně, nedokládá chování distribuované databáze při souběhu. Test souhrnu poskytovatele nahrazuje připravenou odpovědí. Testy rozhraní pracují i s vytvořeným HTML, nejsou měřením přístupnosti na telefonu.

## Volitelné místní spuštění

V repozitáři jsou zdrojové moduly a podklady potřebné pro testy. Pro úplný vzhled a kameru lze před sestavením doplnit statické prostředky podle kontrolního seznamu. Skript stáhne soubory z publikované verze Ohlasu a ověří jejich SHA-256. Pokud se na serveru změnily, odmítne je. Při nedostupnosti hostingu lze použít úplný archiv projektu. Testy ani instalace závislostí skript nespouštějí.

```sh
node scripts/assets.mjs
npm run build
npx wrangler@4 d1 migrations apply film-mate --local --config dist/server/wrangler.json
npx wrangler@4 dev --local --config dist/server/wrangler.json
```

Vygenerovaná konfigurace vyžaduje migrace v ../drizzle relativně ke konfiguraci. Otevři místní adresu, kterou vypíše Wrangler. Použij novou lokální databázi, nikdy produkční identifikátor. OPENAI_API_KEY je pro lokální funkce AI volitelný serverový secret. Bez něj se skutečné generování neprovede. Lokální spuštění Wrangleru nebylo ověřeno. Pro běžnou demonstraci použij [publikovaný web](https://film-mate.classicpaper16.chatgpt.site/).

## Ruční zkoušky k provedení

Následující tabulka je plán. U každé zkoušky zapiš datum, verzi prohlížeče, zařízení, očekávání, pozorování a výsledek. Používej vlastní testovací údaje a snímky bez identifikátorů.

| ID | Postup | Očekávání |
|---|---|---|
| M1 | Otevři čistý katalog, vyhledej film mimo první šestici, vymaž hledání a zvol žánr | Výběr se nezúží navždy na původních šest titulů |
| M2 | Odmítni kameru, přehraj deset sekund, ručně označ scénu | Značka vznikne. Bez obrazu se nevytvoří naměřená pozornost |
| M3 | Na pauze dvakrát stiskni 1, potom 3 | V téže sekundě je jeden palec a jeden úsměv |
| M4 | Ukonči film před koncem, v knihovně jej označ za zhlédnutý | Nabídka pokračování zmizí, značky zůstanou |
| M5 | U dvou reakcí přepni náhledy v editoru a vrať se k první poznámce | Zůstane rozepsaná recenze. Po zavření náhledu se zastaví zvuk |
| M6 | Porovnej historii s režimem bez dat, ověř vysvětlení u tipu | Dokončený titul se znovu nenabídne jako novinka |
| M7 | Ve vlastním prohlížeči sleduj při zapnutí a vypnutí kamery typy požadavků Ohlasu a rozsah dat measure a progress | V měření jsou časy a počty. V progress jsou navíc vlastní značky. Po vypnutí se uvolní kamera. Nesdílej cookies ani celý síťový záznam |
| M8 | Při stejném osvětlení zopakuj neutrální výraz, úsměv, odvrácení na 3 a 7 s a ztrátu obrazu | Zapiš také falešné značky. Pouze delší souvislé odvrácení se má přičíst k away |

Přesnost modelů vyžaduje samostatný experiment s dobrovolníky. Předem určit začátky a konce pokynů a toleranci shody, např. jednu sekundu. Oddělit chybějící obraz od chybně klasifikovaného. Pro každý druh výrazu uvést počty správných, nadbytečných a vynechaných značek, přesnost TP/(TP+FP) a úplnost TP/(TP+FN). Při nulovém jmenovateli výsledek označit jako nedostupný. Ani dokonalá shoda s pokynem předvést výraz by nedokázala rozpoznání vnitřní emoce.
