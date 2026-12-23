---
name: init-pixeldesign
description: Prepare this Claude Code session for pixel-art work in this repo. Checks what the workflow needs (Node, Aseprite, a test build), loads the art rules, and tells the user when they can start asking for sprites. Use when the user runs /init-pixeldesign or asks to set up / check the pixel-art environment.
---

# /init-pixeldesign

Run these steps in order from the repo root, then answer in the user's language.

1. **Check.** Run `.\tools\doctor.ps1` (PowerShell). Each line is `OK`, `MISSING` (with the fix after `->`) or `OPTIONAL`.
2. **Do not install the skills or the MCP.** `pixel-art-sprites`, `game-assets` and the `aseprite` MCP were uninstalled on purpose (2026-12-23). Their `OPTIONAL` lines are expected: do not run `.\install.ps1` unless the user asks for them.
3. **Stop on missing programs.** If Node.js or Aseprite is `MISSING`, do not install them yourself. Tell the user exactly what to install (the doctor's fix text) and to run `/init-pixeldesign` again afterwards. Stop here.
4. **Load the art rules.** Read `CLAUDE.md`: it has the art rules and this repo's conventions.
5. **Report.** Keep it short:
   - A status table with ✅ / ❌ / ➖ per item (Node, Aseprite, test build).
   - When every required item is OK, say clearly that the session is ready: **"Listo: ya puedes pedirme sprites."**
   - Three example requests, e.g. "Haz un murciélago 16x16 con idle, move, attack y death en las 5 direcciones", "Dibuja 6 items de 12x12 para minerales", "Añade una animación hurt de 2 frames al slime".
