# Měření od snímku po uložení

[Obsah](../README.md) · [Výpočty grafu](ANALYTIKA.md) · [Rozpoznávání](AI.md)

## 1. Identita a čas

`film` je identifikátor titulu. `src` říká, odkud divák přehrává. `variant` vypovídá o srovnatelnosti časových os. Titul může být společný, i když nelze bezpečně sloučit všechna měření.

| Zvolený zdroj | Odkud pochází čas | Varianta |
|---|---|---|
| YouTube z katalogu nebo vložený odkaz | API vloženého přehrávače | exact |
| Lokální video nebo přímá adresa HTTPS | currentTime elementu video | exact |
| Netflix, Prime Video, jiný přehrávač | Ručně spuštěný a korigovaný časovač | estimate |
| Zaškrtnutý jiný střih | Podle zdroje | other má přednost |
| Nezařazený záznam | Server přijímá i tento stav | unmapped |

Na společném přesném grafu se zobrazují řádky `exact`. Všechny varianty se seskupují odděleně. Označení exact popisuje získání času. Aplikace sama neověří obsah souboru. Jiný střih může posunout pozdější scény, i když začátek souhlasí.

Pokud distributor přidal 12 sekund před film, nastaví divák posun +12. Pozice zdroje 02:12 odpovídá času filmu 02:00. Při návratu ke značce se posun přičítá. Posun se zadává v rozmezí −3600 až +3600 s. Volba pokračovat používá uložený čas, přechod na konkrétní scénu dává zhruba čtyři sekundy kontextu. Náhled v editoru používá pět sekund na obě strany.

## 2. Kdy vzniká vzorek

[Přehrávač](../web/player.js) vyhodnocuje polohu po přibližně 200 ms. Video musí běžet a pozice musí růst. U HTML videa se kontroluje pauza, přetáčení a připravenost. YouTube hlásí přehrávání stavem 1. V externím režimu se přičte skutečný uplynulý čas.

Vzorek pozornosti vyžaduje zapnutou kameru, prodlevu smyčky pod 1300 ms a kladný přírůstek pozice menší než 2,8 s uvnitř filmu. Jeho délkou je přírůstek filmového času. Přetočení o minutu tedy nevytvoří minutu sledování. Pauza, velký skok nebo dlouhá mezera přeruší souvislou řadu. Technické přerušení se nemá vydávat za ztrátu zájmu.

## 3. Pět sekund a čtyři různé stavy

| Signál | Okamžitá akce | Když se divák vrátí před prahem |
|---|---|---|
| present | Přičíst do seen | Zůstává započten |
| offscreen | Podržet vzorek | Přičíst do seen jako tolerované krátké odvrácení |
| absent | Podržet vzorek | Vynechat krátkou nepřítomnost z obou součtů |
| unknown | Ukončit předchozí řadu | Bez nového příspěvku |

[Exposure.sample a settle](../web/measure.js) sdílejí čas pro offscreen a absent. Při dosažení 5000 ms se **zpětně** převedou i první sekundy celé souvislé řady do away. Pokračování se připisuje do away až do přerušení. Přechod z offscreen na absent sám čas nevynuluje. Vzorky si uchovají původní pozice i přes hranici úseku.

**Příklad s desetisekundovým úsekem.** Čtyři sekundy present, tři offscreen a tři present dají 100 %. Při nahrazení prostředních tří sekund stavem absent je výsledek také 100 %, tentokrát ze sedmi sekund. Pět sekund present, dvě offscreen a tři absent dají 50 %. Zcela neznámý úsek vrátí null. Z procenta samotného nelze vyčíst délku měření.

## 4. Reakce mají vlastní pravidla

1. Bez zvoleného zdroje ruční volba vyzve k jeho výběru. Během pauzy čte ruční volba dostupnou aktuální pozici. Kamera smí vytvořit značku jen při přehrávání.
2. Klávesy 1 až 6 označují postupně souhlas, nesouhlas, úsměv, úžas, strach a smutek nebo dojetí. Plus a minus jsou další zkratky pro palce. Opakování držené klávesy se ignoruje.
3. Automatická reakce odečte dobu potřebnou k potvrzení. Pozice se zaokrouhlí dolů a omezí na 0 až délka filmu minus jedna sekunda. Stejný druh ve stejné sekundě se znovu nezapíše, dokud je značka v seznamu.
4. V osobním seznamu je nejvýše 150 značek. Při přeplnění se přednostně odstraní první úsměv či úžas, jinak nejstarší položka. Souhrnné počítadlo se tím zpětně nesnižuje. V jednom úseku má každý druh strop 200.
5. Palce vyjadřují hodnocení. Výraz tváře nemůže rozhodnout, zda divák film doporučuje. Strach lze zaznamenat ručně. Automatické rozpoznávání strachu tento kód neobsahuje.

## 5. Uložení a výpadky

Délka úseku je 10 s pro film do 300 s včetně, jinak 30 s. Index určuje celá část času děleného délkou úseku. Vzorek je přiřazen podle počátečního času. Součet milisekund nesmí v klientu překročit délku daného úseku včetně zkráceného posledního. Opakování části filmu tedy nemusí zvětšit měřený čas.

Nový úsek dostane náhodné UUID. Změna zvýší revizi a přidá úsek do množiny změn. Přibližně každých deset sekund a při ukončení se odesílá celý stav změněných úseků po nejvýše 50 položkách. Opakované doručení téhož UUID a revize je bezpečné z hlediska dvojího započtení. Nové otevření filmu nebo změna zdroje vždy vytvoří nové UUID. Stejný divák proto může být ve společném grafu započten vícekrát a hranice pěti záznamů znamená pět přehrání, nikoli pět lidí.

Neodeslaná dávka se při chybě zkusí uložit do localStorage pod klíčem začínajícím `pending:`. Opakování probíhá při dalším otevření přehrávače stejným účtem. Po úspěchu se dávka odstraní. Nedostupné úložiště, zavření před zápisem či neúspěšné opakování znamenají, že úplnost dat nelze zaručit. Soukromý průběh se ukládá jinou cestou. Při pokračování se nové hodnoty grafu doplní staršími tam, kde nová hodnota chybí.
