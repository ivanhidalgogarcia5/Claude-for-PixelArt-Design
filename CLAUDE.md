# Claude for PixelArt Design

Pixel art sprites are written as text grids and built into Aseprite files and game-ready exports.
Art rules: readable silhouette first,
small locked palette with hue-shifted ramps, dark non-black outline, one consistent light source (top-left),
few strong frames, integer scaling only.

The `pixel-art-sprites` and `game-assets` skills and the `aseprite` MCP were uninstalled on 2026-12-23. Do not use them,
and do not run `install.ps1` (it reinstalls them) unless the user asks. The Aseprite program itself is still used by the build.

## Layout

```
sprites/<name>/
  src/palette.txt        K=rrggbb (or rrggbbaa) per line, shared by every animation of the sprite
  src/<anim>_<dir>.txt   "---- <ms>" before each frame, then one row per line, "." = transparent;
                         optional "== <layer>" + rows after a frame = extra layer above "main" (e.g. a weapon)
  generate.js            optional: writes src/*.txt from poses (see sprites/slime)
  <name>.aseprite        built, one tag per src file
  export/                built: <name>_sheet.png+json (one row per tag), frames/*.png, *_x8.gif;
                         with extra layers also <name>_sheet_<layer>.png per layer (same layout)
tools/build.ps1          .\tools\build.ps1 [-Sprite <name>] [-GifScale <n>]  rebuilds .aseprite + export from src (use -GifScale 2 on huge sprites)
tools/pixgen.js          helpers for generate.js: char canvas, lines, ellipses, auto-outline, writes src/*.txt
```

## Rules

- The `.txt` files (or `generate.js`) are the source. Never hand-edit `<name>.aseprite` or `export/`: every build deletes and recreates them.
- Every frame of every animation of a sprite has the same canvas size; the build fails otherwise. Keep the ground line on the same row (feet/base on row 14 of 16) except for deliberate jumps.
- Directions: draw only S, SE, E, NE, N. W, SW and NW are horizontal flips of E, SE and NE, done by the user or the engine. Do not generate them.
- World objects that must not turn with a_game's orbit camera (`sprites/stations`, `sprites/furnace`) are modelled in
  `sprites/stations_kit.js` and rendered in 8 camera views: frame k+1 of each tag = camera yaw 45° + 45°·k, real turns
  (never flips); the game picks k = round((yaw − 45) / 45) mod 8. Flat 2D drawings on them are `decal`s, not stamps.
- Standard animations and frame counts: idle 4, move 4, attack 4 (anticipation, action, impact, recovery), death 5 (ends on a held frame, play once).
- When several directions share poses, write a `generate.js` like `sprites/slime/generate.js` (poses without eyes + per-direction eyes) instead of hand-copying 60 grids; check its output by diffing against existing files before replacing them.
- After building, look at the result: render a scaled sheet with
  `aseprite -b sprites/<name>/<name>.aseprite --scale 6 --sheet-type rows --split-tags --sheet <tmp>.png` and read the PNG.
- `aseprite.exe` is a GUI app: from PowerShell call it with `Start-Process ... -Wait` (plain `&` does not wait).

## Live drawing

Not available: the `aseprite` MCP is uninstalled. Draw in `src/*.txt` (or `generate.js`) and build.
