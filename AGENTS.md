# Práce s projektem Ohlas

Ohlas je webová aplikace pro recenze filmů propojené s konkrétními scénami. Před prací přečti [plán](ROADMAP.md).

## Příkazy

- `npm ci`: instalace závislostí
- `npm run build`: sestavení do `dist`, smaže i místní databázi
- `node --test`: všechny testy, vyžadují předchozí sestavení

## Kde hledat

| Úkol | Dokument |
|---|---|
| Umístění kódu, rozhraní modulů | [DESIGN.md](DESIGN.md) |
| API a databáze | [docs/DATA.md](docs/DATA.md) |
| Testy a místní spuštění | [docs/TESTING.md](docs/TESTING.md) |
| Důvody rozhodnutí | [docs/decisions](docs/decisions/README.md) |

## Pravidla

Před změnou najdi příslušný scénář v [zadání](docs/PROJECT.md). Zapiš vstup, očekávaný výsledek a hranici, kterou změna nesmí ovlivnit. Při změně algoritmu přidej ručně přepočitatelný příklad a test. Ověř sestavení a spusť celou sadu podle [postupu](docs/TESTING.md).

Nespojuj neveřejný průběh s veřejným měřením. Neposílej do nástrojů přístupové údaje, skutečné koncepty, kamerové snímky ani kopie účtů. Používej umělá data a lokální databázi. Změny migrací, publikaci a přístup k externím službám eviduj odděleně od změny textu. Před odevzdáním porovnej dokumentaci se skutečným rozdílem a uveď neprovedené zkoušky.
