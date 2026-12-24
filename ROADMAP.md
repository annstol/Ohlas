# Stav projektu a navazující práce

[Obsah](README.md)

## Současný stav

- [x] Katalog, přehrávání, ruční reakce a dobrovolné měření kamerou
- [x] Koncept a publikace recenze s vybranými scénami
- [x] Společný a osobní graf, doporučení a shrnutí
- [x] Automatické testy, 43 z 43

Kroky níže nejsou součástí současné verze.

## 1. Před širším používáním

- [ ] Zapsat výsledek zkoušky M7. Hotovo, když: záznam síťových požadavků při zapnuté kameře je v `evidence`.
- [ ] Zpřehlednit souhlas a dobu uchování. Hotovo, když: divák před odesláním pozná příjemce, může odstranit lokální i serverovou historii a ověřit výsledek.
- [ ] Odlišit simulaci u každé známky, doporučení i shrnutí. Hotovo, když: předem napsaný text není označený jako výstup AI a při vypnutí ukázek se nemíchají umělá a reálná data.

## 2. Ověření přínosu a přesnosti

- [ ] Vyhodnotit rozpoznávání na dobrovolnících. Hotovo, když: je zveřejněna metodika a počty chyb podle světla a úhlu, včetně varianty pouze s Teachable Machine.
- [ ] Ověřit užitečnost náhledu scény. Hotovo, když: je dokončen srovnávací pokus ze [zadání](docs/PROJECT.md).
- [ ] Zohlednit délku posledního úseku. Hotovo, když: pozornost v závěru lze získat i u sedmi filmů vyjmenovaných ve [výpočtech](docs/ANALYTIKA.md) a testy zachovají minimální velikost skupiny.

## 3. Údržba

- [ ] Odstranit nepoužívané funkce dřívějšího prototypu a jejich testy. Hotovo, když: každý test ověřuje kód, který aplikace volá.
- [ ] Oddělit načítání recenzí a seznamu filmů. Hotovo, když: na stejném vzorku je doložen menší objem úvodní odpovědi a zachované oprávnění.
