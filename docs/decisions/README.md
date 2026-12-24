# Rozhodnutí o návrhu

[Obsah](../../README.md) · [Architektura](../../DESIGN.md)

Zpětný záznam rozhodnutí podle implementace. Všechna níže uvedená rozhodnutí jsou v dokumentované verzi přijatá.

## ADR 01 · Obraz zůstává u diváka

Odesílání kamerového videa by přidalo další přenos a správu záznamů. Vyhodnocení běží v prohlížeči. Přínosem je menší objem odeslaných dat, cenou závislost na výkonu zařízení. Při výpadku zůstávají ruční značky. Kontrola M7.

## ADR 02 · Dva druhy historie

Veřejný graf potřebuje počty a délky. Recenzent potřebuje přesnou sekundu a vlastní text. Společná tabulka by zbytečně propojovala účty s publikovanou statistikou. Oddělené zápisy umožní přispět bez účtu. Nevýhodou je nemožnost ověřit počet jedinečných diváků jen z nonce. Kontrola P4.

## ADR 03 · Identita filmu a střih

Samostatná stránka pro každého distributora by dělila recenze. Nekritické sloučení různých verzí posune scény. Sdílí se titul a recenze, časové úseky se seskupují podle varianty. Přesná osa tak obsahuje méně dat. Kontrola v testu opakovaných měření.

## ADR 04 · Neznámá hodnota má vlastní stav

Přiřazení nuly zakryté kameře by penalizovalo filmy sledované bez měření. Null vytváří mezeru. Výsledek proto popisuje jen dostupné úseky a nelze ho bez pokrytí vydávat za vlastnost celého publika. Kontrola v timeline.test.js.

## ADR 05 · Model navrhuje, autor publikuje

Automatické vydání textu by mohlo přisoudit divákovi názor, který nezastává. Návrh v editoru vyžaduje samostatné převzetí a zveřejnění. Autor získává kontrolu za cenu dalšího kroku. Schválení návrhu není podmínkou vlastní recenze.

## ADR 06 · Doporučení s dohledatelným důvodem

Generování seznamu titulů jazykovým modelem by vyžadovalo externí volání a předání historie. Výběr probíhá lokálně nad skutečným katalogem pomocí váženého skóre. Výhoda je opakovatelnost. Koeficienty jsou návrhové volby bez doložené optimalizace na uživatelích. Viz [výpočet](../ANALYTIKA.md).
