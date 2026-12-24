# Bezpečnost a soukromí Ohlasu

[Obsah](README.md) · [Testovací protokol](evidence/testy.txt) · [Opakovatelné kontroly](docs/TESTING.md)

## Stručná odpověď

| Obava | Jak to je | Kde to ověřit |
|---|---|---|
| Kamera mě nahrává | Snímky zpracuje prohlížeč. Kód aplikace je neukládá ani neposílá na server, odesílá součty za úsek. Kamera je dobrovolná a aplikace funguje i bez ní | [camera.js](web/camera.js), [face-worker.js](web/face-worker.js), volání API procházejí funkcí `api` v [common.js](web/common.js) |
| Někdo přečte můj koncept | Server vrací nezveřejněné recenze jen jejich autorovi, kterého určí z relace | [state](worker/index.js), [film.test.js](tests/film.test.js#L30-L59) |
| Někdo změní nebo smaže moji recenzi | Zápis i mazání jsou vázané na účet z relace, ne na údaj od klienta | [film.test.js](tests/film.test.js#L30-L59) |
| Unikne databáze s hesly | Heslo se ukládá jako výstup Argon2id s náhodnou solí, relace jako SHA-256 tokenu | [passwordHash](worker/index.js), test P3 |
| Skript stránky přečte přihlašovací cookie | Cookie má HttpOnly, Secure a SameSite=Lax, skript její hodnotu nepřečte | test P3 |

Aplikace je školní prototyp. Tabulka popisuje kontroly v kódu, nikoli nezávislý audit.

## Důkazy a jejich hranice

| Tvrzení | Mechanismus a kontrola | Co zůstává otevřené |
|---|---|---|
| Host nedostane soukromý stav účtu | [state](worker/index.js) vybírá knihovnu podle identity z relace. [P1](tests/privacy.test.js) ověřuje hosta, [integrační test](tests/film.test.js#L30-L59) také dva účty a koncept | Testovací SQLite nesimuluje konfiguraci hostingu |
| Autor může smazat jen vlastní recenzi | Podmínka SQL zahrnuje autora z relace, film i ID. Test kontroluje stav po žádosti druhého účtu a po smazání vlastníkem | Přezdívka sama nepotvrzuje identitu. Odpověď ok neříká, kolik řádků se změnilo |
| Změny mají kontrolu původu | [Vstup API](worker/index.js) porovná u metod mimo GET Origin s originem adresy. P2 ověřuje 403 a následně 401 bez relace u recenze | Kontrola původu nenahrazuje ověření uživatele |
| Heslo se ukládá jako odvozená hodnota | [passwordHash](worker/index.js), náhodná sůl 16 bajtů, Argon2id, výstup 32 bajtů. P3 ověřuje strukturu záznamu a odpovědi | P3 neměří odolnost hesla a nedokládá nastavení záloh |
| Klient nedostane databázový otisk relace | [Vydání relace](worker/index.js) a P3. Token vzniká z 32 náhodných bajtů, databáze obsahuje SHA-256 tokenu | Odhlášení zneplatní aktuální relaci, nikoli všechna zařízení |
| Kamera není podmínkou reakce | [P4](tests/privacy.test.js) ověřuje pět příspěvků, čtyři měřené, pět souhlasů a nezveřejněné skóre (`null`) | Počet příspěvků nedokládá počet osob |
| Shrnutí omezuje předávané údaje | [P5](tests/privacy.test.js) kontroluje vyloučení přezdívky a textu spoileru z kontextu shrnutí | Samotný volný text může obsahovat osobní údaje. Příznak spoileru volí autor |

## Přihlášení a relace

Při registraci má heslo 15 až 128 znaků. Starší účty se mohou přihlásit původním heslem. Přihlašovací jméno se ořízne a převede na malá písmena. Server podporuje také dřívější e-mailové účty. Registrace bez ověření e-mailu nemůže potvrdit vlastnictví adresy. Po úspěchu server odstraní předchozí relaci přiloženou ke stejnému požadavku. Při čtení kontroluje otisk i čas expirace. Cookie `__Host-filmmate` je nastavena na 14 dní, Path=/, bez Domain, s HttpOnly, Secure a SameSite=Lax. Při neexistujícím účtu server přesto spočítá Argon2id se zástupnou solí, aby doba odpovědi neprozradila, zda jméno existuje. Při odhlášení se řádek odstraní a délka platnosti cookie se nastaví na nulu.

[OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) uvádí jako jednu minimální konfiguraci Argon2id 19 MiB, dvě iterace, paralelismus jedna. Kód používá m=19456 KiB, t=2, p=1. Parametry se tedy shodují. [NIST SP 800-63B-4, oddíl 3.1.1.2](https://pages.nist.gov/800-63-4/sp800-63b.html) uvádí pro samotné heslo minimálně 15 znaků. Nová registrace uplatňuje tuto minimální délku.

Čítače pro registraci a přihlášení používají 15minutová okna, nejvýše 45 pokusů podle IP a 10 podle kombinace identifikátoru a IP. Při úspěchu se čítač identifikátoru smaže. Používají se otisky se samostatnými předponami. Jde o omezení počtu požadavků, nikoli anonymizaci. Ve školní síti může více účastníků sdílet stejnou adresu.

[OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) vysvětluje hranice HttpOnly. Omezuje přístup skriptů k hodnotě cookie. Prohlížeč ji může dál automaticky přiložit. Proto jsou důležité i další kontroly. SQL hodnoty se předávají přes bind, název sloupce knihovny vybírá server ze dvou možností. [esc](web/common.js) převádí zvláštní znaky textu před vložením do HTML. Tyto příklady nedokládají nezávislé ověření všech cest vykreslení.

## Co odchází ze zařízení

| Situace | Příjemce a obsah | Uchování |
|---|---|---|
| Zapnutí kamery | getUserMedia žádá obraz bez audia. Bitmapu dostane místní Worker, který ji uzavírá. [camera.js](web/camera.js), [face-worker.js](web/face-worker.js) | V uvedené cestě není zápis videa do databáze. Při ukončení se zastaví stopy a Worker |
| Měření | [send](web/player.js#L17-L29) odesílá film, variantu, index úseku, náhodný identifikátor, revizi, časy a počty. Server ověří relaci | film_stats ukládá odvozený klíč. Neodeslaná dávka může zůstat v localStorage |
| Knihovna | U přihlášeného film, průběh, graf a značky spojené s účtem | shelf na serveru. U hosta guestShelf v prohlížeči |
| Publikace | Přezdívka, vybrané poznámky, hvězdičky a text se stanou veřejnými | Příznak spoileru mění prezentaci, není řízením přístupu |
| Návrh AI | Vyžádaný návrh předá i rozepsaný soukromý text přes server do OpenAI | [Rozsah podle režimu](docs/AI.md). store=false neprokazuje nulovou dobu provozního uchování |
| Vložené video | Prohlížeč komunikuje s poskytovatelem, např. YouTube | Samostatná služba s vlastními pravidly |

Do veřejné statistiky vstupuje za každý účet jeden příspěvek na film, variantu a úsek. Klíč se odvozuje na serveru. Jde o pseudonymizované údaje. Veřejný graf vyžaduje pět účtů. Host má jen místní průběh.

API klíč čte pouze server z prostředí. Generátor odděluje pokyny od podkladů, vyžaduje JSON a omezuje délku. U veřejného shrnutí sestavuje podklady server. U otázky a návrhu recenze je posílá prohlížeč přihlášeného uživatele a server kontroluje jen druh úlohy a velikost. Text recenze je nedůvěryhodný vstup. Model nemá v tomto volání oprávnění provádět databázové operace či zveřejnit recenzi. Návrh schvaluje autor. Tato opatření nezaručují faktickou správnost ani úplné vyloučení manipulace obsahem.


## Kontroly na serveru

P6 ověřuje hlavičku Content-Security-Policy, která vymezuje povolené zdroje skriptů včetně API YouTube a zakazuje vložení Ohlasu do rámce. Permissions-Policy povoluje kameru vlastnímu původu a vypíná mikrofon. P7 ověřuje přístup k měření a seskupení příspěvků. Server přijme nejvýše 30 požadavků měření za minutu na účet. Pro generování platí 20 pokusů měsíčně na účet a 110 společně.
