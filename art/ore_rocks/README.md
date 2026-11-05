# Ore rocks

Hand-drawn source: `ore_rocks_sheet.aseprite` (64x256, 2 columns x 8 rows of 32x32).
Kept outside `sprites/` because `tools/build.ps1` deletes `sprites/*/<name>.aseprite` on every build.

Run `python art/ore_rocks/extract.py` (needs Pillow) after editing the sheet; it recreates the three folders.

| Folder      | Layers               | Use in biomes            |
|-------------|----------------------|--------------------------|
| `standard/` | Layer                | default / any other      |
| `meadow/`   | Layer + meadow       | Meadow, Jungle, Forest   |
| `desert/`   | Layer + desert       | Desert                   |

Files: `ore_<ore>_<small|large>.png`, 32x32, ore base at the bottom of the cell.
Ores (top to bottom): coal, copper, amethyst, gold, iron, nickel, crystal, silver.

Desert overlay is not drawn yet for amethyst, iron, nickel, silver: those have no file in `desert/`
(use `standard/` until they are drawn).
