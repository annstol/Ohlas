# Jak číst graf a doporučení

[Obsah](../README.md) · [Měření](MERENI.md) · [Dotaz audience](../worker/index.js)

## Jeden film, tři významy čísla

| Údaj | Výpočet | Co z něj nelze vyvodit |
|---|---|---|
| Hvězdičky | Průměr známek publikovaných recenzí filmu | Kolik času diváci sledovali obrazovku |
| Pozornost | `seen / (seen + away)`, tedy čas sledování obrazovky dělený celým měřeným časem | Souhlas, pochopení či příčinu pohledu stranou |
| Reakce publika | Podíl záznamů v úseku, které obsahují konkrétní reakci | Počet jedinečných lidí (nové přehrání téhož diváka je další záznam) nebo oblibu filmu jako celku |

Osobní graf používá v jednotlivých úsecích zaokrouhlené `100 × seen / (seen + away)`, při nulovém jmenovateli null. U osobních ikon jsou počty značek. Tři úsměvy ve třech různých sekundách mohou na osobním grafu znamenat 3 a ve společném výpočtu jediný příspěvek s úsměvem.

## Ručně přepočitatelný příklad

Film Spring trvá 464 sekund. Je rozdělen do 16 úseků po nejvýše 30 sekundách. Pozice 01:12 leží v úseku s indexem 2, tedy [60, 90). Pro názornost mají následující fiktivní příspěvky stejnou variantu exact a různé nonce. Časy jsou zde v sekundách.

| Řádek | seen | away | Palce nahoru | Úsměvy | Vstup do průměru pozornosti |
|---|---:|---:|---:|---:|---:|
| A | 30 | 0 | 2 | 0 | 100 % |
| B | 15 | 15 | 0 | 1 | 50 % |
| C | 20 | 5 | 1 | 1 | 80 % |
| D | 9 | 6 | 0 | 0 | 60 % |
| E | 15 | 0 | 0 | 0 | 100 % |
| F | 0 | 0 | 1 | 0 | mimo průměr |

- **Palec nahoru** má A, C a F. Tři ze šesti dávají 50 %. Druhý palec v A nezvyšuje čitatel.
- **Úsměv** má B a C. Dva ze šesti dávají po zaokrouhlení 33,3 %. Jedna osoba může reagovat více způsoby. Součet kategorií proto nemusí dát 100 %.
- **Pozornost** je (100 + 50 + 80 + 60 + 100) / 5 = 78 %. Každý kvalifikovaný řádek má stejnou váhu. F přispěl k reakcím a nemá vliv na průměr pozornosti.
- Odebráním E zůstane pět řádků a jen čtyři měřené. Zveřejnit lze reakce, ale score se vrátí jako null. Odebráním ještě jednoho řádku ze skupiny se skupina do odpovědi vůbec nedostane.

Veřejná skupina musí mít alespoň pět řádků pro stejný film, variantu a úsek. Měřený řádek vyžaduje minimálně 5 000 ms u krátkých a 15 000 ms u delších filmů. Samostatnou podmínkou je alespoň pět takových měřených řádků. Poslední zkrácený úsek má stejný práh. U Spring zbývá 14 s, takže z běžného klienta zde nevznikne platný veřejný průměr pozornosti. Reakce přesto mohou být viditelné. Stejné omezení má v katalogu sedm z osmnácti filmů: Spring, Charge, Singularity, Tears of Steel, Cosmos Laundromat, Agent 327 a Glass Half. Náprava je v [plánu](../ROADMAP.md).

## Vykreslení a orientace

[Časová osa](../web/timeline.js) spojí hodnoty funkcí D3 curveMonotoneX. Poloměr vyhlazení je menší z hodnot 12 a celé části počtu úseků děleného 90. Střed má váhu poloměr + 1, se vzdáleností o jedna klesá váha o jedna. Pokud střed nemá hodnotu, zůstává mezera. Průměr pozornosti v detailu používá původní dostupná skóre úseků, každý úsek jednou.

Funkce moments vybere v každém úseku nejsilnější druh reakce a kandidáty seřadí sestupně. Další kandidát musí být vzdálen více než 10,5 % délky série od již vybraných. Limit je osm běžných kandidátů. Rozvržení dále řeší kolize s významnými scénami a šířku zobrazení. Ikony jsou výběr. Detail po kliknutí vychází z příslušného časového intervalu a vyhledá poznámky scén v něm.

### Co znamená předpokládané vyvrcholení

1. V každém úseku sečti šest počtů reakcí. Intenzita je stonásobek součtu dělený počtem přehrání v úseku. Může překročit 100, protože se sčítají různé druhy.
2. Kandidát musí mít reakci a s oběma sousedy dohromady alespoň tři výskyty. Síla je vlastní intenzita plus polovina intenzity levého a pravého souseda. Chybějící soused přispívá nulou.
3. Nejvyšší síla v celé řadě určuje vyvrcholení. Pro konec se hledání opakuje od úseku obsahujícího 85 % trvání filmu. Uvažují se jen sousedé uvnitř daného okna. Při shodě vyhraje první kandidát.
4. Pokud obě hledání vyberou stejnou scénu, zobrazí se jedna značka konce. Při nedostatečné odezvě může značka chybět. Osobní graf oba odhady vynechává.
5. Tón závěru lze určit při alespoň třech palcích v závěrečném okně. Převaha alespoň 65 % jedním směrem znamená spíše kladné či záporné přijetí, jinak smíšené. Samotný pláč se jako nesouhlas nepočítá.

Jde o odhad místa výrazné odezvy. U komedie může vyhrát izolovaný gag, u krátkého filmu může poslední okno zahrnovat titulky. Algoritmus nezná scénář.

## Pro tebe

[recommend.js](../web/recommend.js) počítá pořadí přímo v prohlížeči. [picks v app.js](../web/app.js#L52-L79) řeší chybějící historii a doplňuje výsledky. Pro každý známý film s hodnocením, značkou nebo měřitelným grafem vznikne pomocná váha.

```text
J = 0,5 + 0,25 × tanh((počet up − počet down) / 2)
        + (hvězdičky − 3) / 4
        + (průměr vlastní pozornosti − 75) / 60
```

Chybějící hvězdičky nebo pozornost znamenají vynechání příslušného členu. Výsledek se omezí na interval −0,5 až 1,6. Při jedné kladné reakci, čtyřech hvězdičkách a 90% pozornosti je J přibližně 1,116. Žánr získá J − 0,55, tedy přibližně 0,566. Vysoká pozornost sama nemůže zaručit dobrý tip.

Čtyři složky vkusu odpovídají úsměvu, úžasu, strachu a dojetí. Každá se zvětší o `J × (3 × vlastní počet za minutu + průměrné procento publika / 40)`. Počet se vztahuje k celé délce filmu, minimálně k minutě. Krátce rozkoukaný dlouhý film tak může mít menší váhu. Funkce feel počítá průměr reakcí přes řadu úseků, chybějící reakce v položce přispívá nulou. Výsledný vektor vkusu se vydělí svou délkou, pokud je nenulový.

| Složka kandidáta | Výpočet | Koeficient |
|---|---|---:|
| Podobnost | Nezáporná část skalárního součinu normovaných vektorů vkusu a reakcí publika filmu | 0,6 |
| Žánr | tanh součtu příspěvků žánru | 0,3 |
| Pozornost publika | (průměr − 75) / 40, při absenci dat 0 | 0,1 |

Příklad pro podobnost 0,8, žánrovou složku 0,5 a pozornost 85 % dává skóre 0,655. Skóre slouží k řazení, nevyjadřuje pravděpodobnost. Kandidát musí překročit 0,15 a mít vysvětlitelný důvod. Výrazná reakce má alespoň 1,15násobek běžné hodnoty napříč filmy. Důvod může vycházet také z průměru pozornosti žánru alespoň 80 % nebo kladné žánrové preference.

Rozhraní vyloučí tituly z použité historie. Nedostatek výsledků doplní nejprve filmy stejného žánru, potom filmy s délkou v toleranci 40 %. Pokud je seznam stále prázdný, nabídne jiný žánr s nejvyšší pozorností diváků. Bez historie může režim ukázek použít modelový profil Wing It!. Takový výstup není osobní zjištění o novém uživateli.
