# Konvence a práce s AI

[Obsah](../README.md) · [Pokyny pro úpravy](../AGENTS.md)

Uživatelské texty jsou česky, názvy funkcí a datové klíče převážně anglicky. Čas filmu a délka jsou v sekundách. Hodnoty seen a away jsou v milisekundách. Časy změn v databázi vycházejí z Date.now(). Hodnota null znamená nedostupné měření. Nula je výsledek.

Nový druh reakce vyžaduje kontrolu mapování kláves, ikon, českého názvu, omezení klienta, přenosu, databázového schématu, agregace, grafu, kontextu shrnutí a starších záznamů. Změna vzhledu značek nesmí měnit uložené četnosti.

Při vývoji pomáhal generativní asistent s návrhem, implementací, testy a dokumentací. Příkladem iterace je rozlišení četnosti efektů při přehrávání a hustoty značek v grafu. Zpětná vazba vedla k odstranění překryvných animací a samostatnému testu hustoty časové osy. Jiným příkladem je vynechání odhadu konce na osobním grafu. Rozhodnutí má smysl ověřit na nedokončeném filmu.

Návrh asistenta je pracovní podklad. Před přijetím zkontrolovat změnu, očekávaný výsledek a dopad na soukromí. Vývojovou asistenci rozlišovat od tří funkcí OpenAI přímo v aplikaci. Historii vývoje před exportem nelze odvodit z počtu commitů tohoto repozitáře.
