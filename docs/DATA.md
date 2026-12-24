# Datový model a rozhraní

[Obsah](../README.md) · [Server](../worker/index.js) · [Migrace](../drizzle)

```mermaid
erDiagram
 ACCOUNT ||--o{ ACCOUNT_SESSION : ma
 ACCOUNT ||--o{ SHELF : vlastni
 ACCOUNT ||--o{ FILM_REVIEW : pise
 FILM ||--o{ SHELF : patri
 FILM ||--o{ FILM_REVIEW : hodnoti
 FILM ||--o{ FILM_STATS : seskupuje
 FILM ||--o| FILM_INSIGHT : shrnuje
```

FILM je logická entita. Aplikace spojuje katalog v JavaScriptu a tabulku extra_films. Vazby přes film ověřuje kód. Diagram neimplikuje SQL cizí klíč do souboru katalogu.

| Tabulka | Identita a invariant |
|---|---|
| account | UUID, unikátní email a volitelný unikátní username, zobrazované jméno, sůl, otisk hesla, vznik. Účet bez e-mailu má interní zástupnou hodnotu |
| account_session | Primární klíč token_hash, vazba na účet a expires_at. Při odstranění účtu je v SQL definována kaskáda |
| auth_attempt | Klíč bucket, počet a konec okna. Společný mechanismus pro účty a čerpání AI |
| film_review | ID a unikátní trojice autor, film, published. Lze mít jeden koncept a jednu zveřejněnou verzi současně |
| shelf | Vlastník a film. saved a progress se aktualizují odděleně, aby uložení záložky nezměnilo čas |
| film_stats | Film, varianta, slot a nonce. Pouze vyšší revision přepíše starší absolutní hodnoty. up se ukládá jako positive, down jako negative a brow jako brows |
| film_insight | Jeden text na film, revize a čas aktualizace |
| extra_films | Identita odvozená z normalizovaného názvu a roku. Kontrola názvu a roku nerozliší všechna stejnojmenná díla |

Migrace zachovávají také historické study_state, party, party_event, track a track_marks. Nejsou součástí aktuální cesty recenze. V exportu pro čistou databázi není jednorázová obnova konkrétního účtu.

## HTTP kontrakty

Cesty začínají `/api/`. Kromě data se používá POST s JSON a stejným Origin. Úspěch zápisu je typicky 200 s ok=true, registrace vrací 201. Server u chyby obvykle vrací JSON s polem error. Uvedené limity jsou serverové.

| Cesta | Přístup | Vstup a výsledek |
|---|---|---|
| GET data | všichni | extra, reviews, library, stats, insights a user. Host má user=null. Recenze obsahuje příznak mine, scenes a progress knihovny se dekódují z JSON |
| register, login | veřejné | identifier a password, případně displayName. Jméno 3–35 písmen ASCII nebo číslic, starší cesta podporuje email. Tělo do 4096 bajtů |
| logout | relace | odstraní aktuální relaci a vyprázdní cookie |
| measure | relace | film a rows, 1–56 řádků. Celé nezáporné časy v ms, součet nejvýše velikost intervalu, každé počítadlo do 200, rev do 10 milionů |
| save | relace | film a saved. Změní příznak záložky |
| progress | relace | film, time, marks, graph, done. Server přidá datum. Pole graph má nejvýše 3601 hodnot null nebo celých procent 0–100 |
| review | relace | film, rating, body, nickname, scenes, spoiler, published. Text se ořízne na 5000 znaků, přezdívka na 35. Publikace vyžaduje oba texty a 1–5 hvězd. Koncept připouští 0 |
| delete | relace | film a id recenze. Vlastníka určí relace |
| timeline | i host | film do 80 znaků, tělo do 512 bajtů. Server sestaví kontext, vrátí dostupný text nebo zkusí generování |
| ai | relace | film, kind a context. Editor používá review, otázky question. Kontext sestavuje prohlížeč, server kontroluje druh a velikost. Přijme i druh timeline, výsledek se ale neuloží jako veřejné shrnutí |
| film | relace | zachovaná serverová cesta bez tlačítka v katalogu. Název do 85 znaků, rok 1880–2100, délka 10–36000 s, odpověď id |

Společný čteč ostatních JSON těl má mez 128 000 bajtů. Při neplatném vstupu může přijít 400, při chybě přihlášení 401, neplatném původu 403, nepodporované metodě 405, kolizi účtu 409, příliš velkém kontextu AI 413, vyčerpání limitu 429, chybě poskytovatele 502, chybějícím klíči 503 nebo neočekávané chybě serveru 500.

## Příklad recenze

```json
{
  "film": "7",
  "nickname": "Divák",
  "rating": 4,
  "body": "Napětí podle mě fungovalo hlavně díky tichu.",
  "published": true,
  "spoiler": false,
  "scenes": [{"time": 72, "kind": "up", "note": "Ztišení hudby před změnou záběru."}]
}
```

Jde o ilustraci formátu. Scény a značky mají nejvýše 150 položek. Čas je celé číslo od nuly do délky filmu, note je řetězec do 500 znaků. Kind připouští up, down, smile, brow, fear, cry a note. Publikace provede v jednom batch zápis veřejného řádku a odstranění konceptu autora pro stejný film. Opakovaná úprava nahrazuje obsah. Historie verzí recenze se nepřidává.

## Příklad měření

```json
{"film":"7","rows":[{"variant":"exact","slot":2,"nonce":"eeb17e13-0e61-4560-883c-6344e33621ad","rev":8,"seen":20000,"away":5000,"up":1,"down":0,"smile":1,"brow":0,"fear":0,"cry":0}]}
```

Příklad odpovídá řádku C v [ručním výpočtu](ANALYTIKA.md). Novější revize 9 se stejným klíčem nahradí hodnoty, později doručená revize 8 se už neuplatní. Na server se zde neposílá uživatelské jméno, čas individuálního gesta ani obraz.

Server používá místo klientského nonce vlastní klíč s předponou v2 odvozený z účtu, filmu, varianty a slotu. Staré řádky bez předpony se do nového grafu nezapočítají. Při shodě klíče se přijme pouze vyšší revize. Host čte dostupný souhrn bez nového volání modelu.
