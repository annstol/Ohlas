# Ukázka pro obhajobu

[Obsah](../README.md) · [Důkazy](../SECURITY.md)

## Pět minut nad jedním filmem

| Čas | Co ukázat | Co doložit |
|---|---|---|
| 0:00–0:40 | Detail Spring, dvě rozdílné recenze | Průměrná známka neříká, která scéna rozhodla. Upozorni, že křivka, recenze i shrnutí jsou zde předem připravená ukázka |
| 0:40–1:30 | Krátké přehrání bez kamery, palec a úsměv | Ovládání funguje i při odmítnutí kamery. Palec hodnotí, úsměv zachycuje reakci |
| 1:30–2:30 | Ukončení, editor a opakování scény | Autor může vysvětlit okamžik. Před uložením zkontroluje výběr scén |
| 2:30–3:20 | Uložit koncept a otevřít detail jako host v jiném profilu | Koncept se veřejně neobjeví. Rozdíl mezi soukromým průběhem a publikací |
| 3:20–4:20 | [Číselný příklad](ANALYTIKA.md) a P4 | Pět reakcí může existovat bez zveřejněného skóre pozornosti |
| 4:20–5:00 | Otevřít [výsledky](../evidence/testy.txt) a [omezení](../SECURITY.md) | Rozlišit ověřené chování kódu od budoucího měření přesnosti |

## Otázky, které mění interpretaci

**Proč nestačí obyčejná recenze?** Obyčejná recenze shrne dojem, ale čtenář z ní nemusí poznat, kde vznikl. Ohlas k důvodu připojí konkrétní scénu, kterou si lze znovu pustit. To pomůže například tehdy, když se dva lidé shodnou na délce filmu, ale nesouhlasí s tempem poslední třetiny. Přínos lze zkoumat časem potřebným k dohledání scény.

**Když se otočím pro pití, znamená to špatný film?** Ne. Krátký pohled stranou je tolerován. Dlouhé odvrácení změní měřený podíl. Důvod systém nezná a známku nepřepíše.

**Proč dvě metody obrazu?** Teachable Machine poskytuje naučené kategorie. Geometrie dovoluje vysvětlit konkrétní korekci při otočení hlavy. Přínos obou by se měl změřit na stejných označených pozorováních.

**Co když odmítnu AI?** Recenzi lze napsat vlastními slovy bez kamery a bez vyžádání návrhu. Veřejné shrnutí filmu se může připravit automaticky i pro návštěvníka. Zveřejněné texty bez označení spoileru mohou být podkladem.

**Je aplikace bezpečná?** Obraz z kamery zpracuje prohlížeč a kód aplikace ho na server neposílá. Koncept vrací server jen autorovi, heslo je uložené přes Argon2id a cizí recenzi nelze smazat. Viz [kontroly a testy](../SECURITY.md).

**Je aplikace anonymní?** Společné měření nemá sloupec uživatele. Historie přihlášeného je však spojená s účtem a veřejný text s přezdívkou. Proto je přesnější popsat každý datový tok zvlášť.

**Co prokazuje 43 testů?** Konkrétní vstupy a očekávané výsledky v dané verzi. Pro ukázku lze spustit `node --test tests/privacy.test.js` po sestavení. Počet testů není procentem přesnosti ani potvrzením celkové bezpečnosti.
