# Od výběru filmu k recenzi

[Obsah](../README.md) · [Architektura](../DESIGN.md)

## Problém a přínos

Hvězdičky shrnují názor po skončení filmu. Text vysvětluje důvod, ale po dvou hodinách se autorovi může plést pořadí scén. Ohlas uchová čas reakce a nabídne návrat k úryvku. Autor sám rozhoduje, co reakce znamenala. Čtenář získá důvod hodnocení, který může vztáhnout ke konkrétní části filmu.

Příklad je smyšlený. Ve 02:15 divák označí scénu palcem dolů. V editoru si od 02:10 připomene kontext. Do recenze napíše, že hudba překryla dialog. Bez poznámky by nebylo možné rozlišit výhradu ke zvuku od výhrady ke scénáři. Ani zapnutá kamera tento rozdíl neurčí.

## Role a rozsah

| Role | Co má k dispozici | Hranice |
|---|---|---|
| Návštěvník | Katalog, veřejné recenze, přehrávání, ruční reakce, volitelná kamera, lokální průběh | Bez přihlášení nelze uložit koncept ani publikovat. Lokální průběh se po přihlášení do účtu nepřenese |
| Přihlášený divák | Vlastní knihovna, průběh, editor, návrh textu, otázky k recenzím | Nezíská přístup ke konceptům ostatních |
| Autor | Veřejná přezdívka, hvězdičky, text, výběr scén, označení spoileru | Vlastnictví určuje účet, nikoli přezdívka |
| Poskytovatel videa | Dodá přehrání podle vlastních pravidel | Externí přehrávač nemusí zpřístupnit přesnou pozici |

Ohlas neprovozuje distribuci filmů, nekontroluje licenci diváka, nesynchronizuje automaticky různé střihy a neposkytuje klinické měření emocí. Film lze hodnotit bez sledování v aplikaci. Účet proto nepotvrzuje zhlédnutí.

## Scénáře a přijímací podmínky

| ID | Výchozí stav a akce | Pozorovatelný výsledek | Ověření |
|---|---|---|---|
| F01 | Návštěvník otevře katalog bez dotazu | V základním řazení je nejvýše šest hodnocených titulů. Žánr nebo hledání pracuje s širším seznamem | M1 |
| F02 | Divák zamítne kameru a spustí video | Lze reagovat klávesami a tlačítky. Chybějící pozornost se nezamění za 0 % | M2, P4 |
| F03 | Pozastaví video a dvakrát vybere stejnou reakci v téže sekundě | V seznamu zůstává jedna značka tohoto druhu, odlišná značka je povolena | M3 |
| F04 | Ukončí rozkoukaný film a označí ho za zhlédnutý | Zmizí nabídka pokračování, zůstanou uložené reakce a graf | film.test.js, M4 |
| F05 | V editoru doplní komentář a přepne náhled | Poznámka i rozepsaný text zůstávají. Náhled nezakládá další měření | M5 |
| F06 | Uloží koncept a později jej publikuje | Koncept vidí jen vlastník. Po publikaci existuje jedna veřejná verze a koncept zmizí | film.test.js |
| F07 | Otevře společný a vlastní graf | Pouze společný graf může označit odhad vyvrcholení a konce | timeline.test.js |
| F08 | Přijdou opakovaně stejné souhrny | Další doručení stejné revize nezmění počet příspěvků | film.test.js |
| F09 | Čtenář otevře detail filmu s veřejným grafem | Zobrazí se shrnutí. Platná uložená kopie se použije bez nového volání modelu. Po změně recenze se kopie zneplatní | film.test.js, P5 |
| F10 | Uživatel dokončí film | Doporučení vyloučí dokončený titul. Zdůvodnění popíše použitý signál | recommend.test.js, M6 |

Označení P a názvy souborů odkazují na automatické testy, označení M na [ruční zkoušky](TESTING.md#ruční-zkoušky-k-provedení). Ruční zkoušky zatím nemají zapsaný výsledek.

## Průchod editorem

Vstup vede z detailu filmu, z vlastní recenze nebo z výsledků sledování. Nepřihlášený uživatel nejdřív uvidí přihlášení. `pending` drží film a značky v paměti do úspěšného přihlášení. Zrušení dialogu požadavek ruší. Obnovení stránky není mechanismus ukládání rozepsaného textu.

Editor dá přednost konceptu před veřejnou verzí. Vybrané scény z ní ponechá zaškrtnuté. Další značky z přehrávání porovná podle druhu a sekundy, připojí je bez výběru a omezí seznam na 150. Ručně vložená scéna má druh `note`. Zápis komentáře scénu zaškrtne. Před publikací lze volbu zrušit. Nezaškrtnuté scény se neuloží ani do konceptu, ani do veřejné recenze. Nově napsaný komentář k nim se po zavření editoru ztratí.

Čas se zadává v sekundách nebo s dvojtečkami. Editor skládá složky postupným násobením šedesáti. Výsledek musí být celé číslo v rozsahu filmu. Náhled podporovaného zdroje začíná nejdříve na nule a končí přibližně pět sekund po značce. Přepnutí odstraní starý přehrávač. U externí služby se ukáže čas pro ruční přechod nebo volba souboru.

## Jak posoudit užitečnost

Navržený uživatelský test má dvě srovnatelné krátké ukázky. Po jedné sepíše účastník recenzi zpaměti, po druhé s časovými značkami. U poloviny účastníků se pořadí obrátí. Sleduje se čas k dohledání scény, odchylka uvedeného času od referenčního okamžiku a podíl poznámek s konkrétním důvodem. Hodnotitel má předem definovat, zda zmínka identifikuje scénu i důvod. Výsledky zatím nejsou změřené. Samotný počet funkcí ani počet testů nedokládá užitečnost.
