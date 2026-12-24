# Ohlas · Filmové recenze v čase

**Který film stojí za večer a proč?** Dva filmy mohou mít čtyři hvězdičky. U jednoho se diváci shodnou na skvělém závěru. U druhého závěr rozděluje publikum. Ohlas propojuje hodnocení s průběhem sledování a s komentáři u konkrétních scén. Čtenář si může ověřit, z čeho autor recenze vychází.

[Otevřít aplikaci](https://film-mate.classicpaper16.chatgpt.site/) · [Ukázka k obhajobě](docs/OBHAJOBA.md) · [Bezpečnost a soukromí](SECURITY.md) · [Protokol 41 testů](evidence/testy.txt)

**Téma** – recenze filmů · **Rozhraní** – čeština · **Referenční verze** – `3ca1acb996e7bbfd2ef2e29b45ca9d6023c5155d` · **Ověřeno** – 24. 12. 2026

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

Objemné modely, knihovny a grafické podklady jsou v GitHub verzi zastoupeny kontrolními součty a skriptem pro stažení. Pro místní prohlížení s oddělenou databází viz [postup spuštění](docs/TESTING.md). Samotné otevření HTML ze souboru nestačí. Kód serveru najdeš ve [worker](worker), rozhraní ve [web](web), SQL v [drizzle](drizzle).

## Co je součástí tohoto vydání

Samostatný studijní otisk obsahuje aplikační logiku včetně rozhraní modelů pro prohlížeč, testy a dokumentaci. Z původního sestavení je vynecháno kopírování identifikátoru hostingu. Chybí dva nepoužívané soubory MP4 a jednorázová provozní migrace obnovy účtu. Pro novou databázi slouží migrace 0000 až 0006. Historie Git začíná exportem. V tomto repozitáři nejsou produkční data, přístupové údaje ani původní historie nasazení.

Publikovaný prototyp obsahuje i modelová data. Ukázkové hodnocení, vygenerovaná křivka a předem připravené shrnutí nedokládají skutečné chování publika. Provozní bezpečnost a přesnost rozpoznávání mají samostatné podmínky ověření.
