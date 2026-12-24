# Co dělá umělá inteligence

[Obsah](../README.md) · [Měření](MERENI.md) · [Zpracování dat](../SECURITY.md)

## Tři různé úlohy

| Nástroj | Co dostane | Co poskytne | Kde běží |
|---|---|---|---|
| Teachable Machine, TensorFlow.js | Čtvercový obraz z kamery | Skóre tří tříd | Prohlížeč |
| MediaPipe Face Landmarker a Gesture Recognizer | Obraz při aktivní kameře | Geometrii, koeficienty mimiky, gesto | Web Worker v prohlížeči |
| OpenAI Responses API | Textové a číselné podklady vybrané pro konkrétní účel | Český návrh, odpověď nebo shrnutí | Externí služba volaná serverem |

Prahy, časové řady a doporučení jsou pravidla napsaná v JavaScriptu. Ohlas netrénuje nový model nad obličeji diváků. Model Teachable Machine je dodaný export. [Metadata](../web/study-model/metadata.json) dokládají vstup a třídy. Export sám nedokládá počet trénovacích snímků, rozdělení dat ani přesnost na jiných lidech.

## Jak spolupracují modely v kameře

1. [camera.js](../web/camera.js) žádá video s ideálním rozlišením 640 × 480 bez zvuku. Středový výřez zrcadlí do 224 × 224. Z řídkého vzorku zeleného kanálu počítá průměr a rozptyl. Průměr musí být nad 15 a rozptyl nad 35. Tmavá či zakrytá kamera může způsobit stav unknown.
2. Teachable Machine rozlišuje `Looking at the screen`, `Not looking at the screen` a `Person not in the frame`. Není učena rozpoznávat konkrétní osoby ani určovat, zda mají před sebou telefon.
3. [face-worker.js](../web/face-worker.js) dostane bitmapu širokou 480 bodů s původním poměrem stran. Zpracovává nejvýše jeden obličej a jednu ruku. Hlavní smyčka neposílá další bitmapu, dokud předchozí čeká na výsledek. Worker ji po zpracování zavírá.
4. Při kalibraci se nasbírá devět přijatelných snímků. Absolutní vodorovný úhel je pod 18°, svislý pod 28° a příznak mrknutí pod 0,6. Odchylka obou úhlů od mediánu musí být menší než 6°. Nestabilní sada se sbírá znovu. Pro úsměv, obočí, pohled dolů, koutky a stažení obočí se použijí průměry.
5. [classify](../web/attention.js#L17-L30) porovná největší relativní odchylku vodorovného a svislého úhlu od kalibrace. Základní meze jsou 23° a 21°. Při dosažení meze, případně nad 80 % meze se skóre pohledu stranou nad 0,42, má geometrie přednost. Jinak se uplatní klasifikace s prahem 0,7. Při nižší jistotě rozhoduje poměr skóre a poloha hlavy.
6. Klient navíc kontroluje zavření očí, vzdálenost víček v poměru k šířce oka a pohled dolů. Mez mrknutí je 0,62, relativní otevření pod 52 % obvyklé hodnoty, pohled dolů nad maximum z 0,64 a základu + 0,36. Jedno mrknutí ještě nepředstavuje pět sekund odvrácení.
7. Chybějící tvář sama nestačí k určení odchodu. Je potřeba dříve zaznamenaná tvář, čerstvý výsledek a skóre prázdného záběru nad 0,62. Výpadek delší než 1,4 s může vést k unknown. Při nedostupnosti MediaPipe zůstává jednoduchý odhad Teachable Machine. Bez Teachable Machine lze použít polohu hlavy a mrknutí, odchod ze záběru se však nerozpozná a stav je unknown. Nedostupný model ruky nevypíná model obličeje.

## Od příznaku ke značce

| Druh | Podmínka | Potvrzení |
|---|---|---|
| Palec | Thumb_Up nebo Thumb_Down se skóre nad 0,67 | 600 ms |
| Úsměv | Hlava v mezích, průměr obou koutků alespoň max(0,32, základ + 0,16) | 200 ms |
| Úžas | Stav present, hlava v mezích, změna poklesu koutků pod 0,09, zdvih obočí nad max(0,55, základ + 0,34) | 240 ms |
| Smutek nebo dojetí | Současný pokles obou koutků a změna obočí při pohledu na obrazovku | alespoň 800 ms a 4 pozorování |
| Strach | Ruční zadání | bez predikce |

U běžných gest a úsměvu třída Hold nepřidává další značku za nepřetržité držení. Neutrální signál delší než 260 ms od poslední detekce držení zruší. Při mezeře nad 850 ms se sbírá nová řada.

U smutku se bere menší z hodnot poklesu levého a pravého koutku. Musí dosáhnout 0,15 a stoupnout proti základu nejméně o 0,11. Současně musí zdvih vnitřní části obočí vzrůst o 0,12 nebo stažení o 0,13. Úsměv nad 0,26, otevření čelisti nad 0,35 či mrknutí nad 0,6 řadu ruší. Mezera nad 450 ms přeruší měření. Mezi dvěma značkami platí odstup šesti sekund a je nutné uvolnění výrazu.

Člověk může podobně reagovat na oslnění, únavu nebo soustředění. Ohlas nedokáže z obličeje určit subjektivní pocit. Kategorie cry proto slučuje smutek a dojetí. Ze samotné značky nelze odvodit, zda divák doporučuje film. Na výsledku má vliv úhel kamery, světlo, brýle a individuální mimika.

## Tři cesty textu do OpenAI

### Shrnutí publika

[Server](../worker/index.js) načte zveřejněné recenze a přesné agregace. [audienceContext](../web/insights.js) spočítá počet a průměr všech veřejných známek včetně těch s příznakem spoileru. Pro text vybere nejvýše šest posledních recenzí bez příznaku. Delší tělo nad 390 znaků zkrátí na prvních 245 a posledních 140 znaků. Připojí nejvýše dvě poslední neprázdné poznámky na recenzi po 100 znacích s polohou v procentech délky filmu.

Časová řada se rozdělí do nejvýše deseti skupin. Pokrytí je podíl obsazených úseků skupiny. Pozornost je vážena počtem měřených příspěvků, reakce počtem přehrání. Prázdné skupiny se přeskočí. Závěr se tak nemusí ztratit v průměru celé druhé poloviny.

Model má popsat celkové přijetí a rozdíly v průběhu bez prozrazení děje a vyjmenovávání autorů. Pokud publikum reagovalo výrazně, ale chybí hodnotící palce a odpovídající komentář, nelze z toho usoudit, že se závěr líbil. Toto je pravidlo interpretace, jeho dodržení generativním modelem není zaručeno.

### Otázka čtenáře

Přihlášený čtenář položí otázku. Rozhraní vybere nejvýše osm textů bez označení spoileru, po 320 znacích, připojí čísla zdrojů a název filmu. Při prázdném výběru se volání neprovede. Odkazy v hranatých závorkách se přiřadí jen k existujícím položkám výběru. Čtenář tak může porovnat odpověď s původním textem. V ukázkovém režimu mohou být zdroji modelové recenze.

### Návrh vlastní recenze

Po stisknutí tlačítka se použije název, nejvýše 1 600 znaků rozepsaného textu a až šest vybraných neprázdných poznámek po 200 znacích. Tyto podklady mohou být stále neveřejné. Autor může návrh odmítnout nebo vložit do editoru, upravit a až poté zveřejnit. Bez podkladů rozhraní vyžádá vlastní dojem.

## Dostupnost, cena a mezipaměť

- [Generátor](../worker/ai.js) volá `gpt-5.4-mini` přes `/v1/responses`. Žádá JSON, `store: false`, nejvýše 600 výstupních tokenů a čeká nejvýše 22 s. Odpověď musí obsahovat neprázdný text, který se zkrátí na 1 200 znaků.
- Vstupní kontext po serializaci má strop 12 000 bajtů pro shrnutí a 4 800 pro ostatní režimy. Čeština může v UTF-8 vyžadovat více bajtů než znaků.
- Měsíční čítač je společný pro všechny uživatele a připustí 110 pokusů podle měsíce UTC, včetně neúspěšných. Na jeden účet připadá nejvýše 20 pokusů měsíčně. Host může číst hotové shrnutí a získat rychlý výpočet. Pro obnovení shrnutí platí ještě jeden pokus za 30 s a šest za hodinu na film. Počet pokusů není finanční zárukou.
- Revize spojuje otisk verze pravidel, ID a časů recenzí a přítomnosti dat s otiskem kontextu. Při úplné shodě lze uložený text vrátit i po hodině. Shoduje-li se pouze první část, je použitelný méně než hodinu od uložení. Editace nebo odstranění recenze mění první část. Zneplatnění neznamená fyzické vymazání starého řádku.
- Při čekání rozhraní může zobrazit rychlý výpočet. Současné požadavky na stejný film sdílejí v jedné stránce rozpracované volání. Shrnutí filmu bez skutečných ohlasů je předem napsaný text z demo.js, při jeho zobrazení se model nevolá. Testy nahrazují odpověď poskytovatele a nehodnotí literární kvalitu živého výstupu.
