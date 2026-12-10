# design/ — Backup del diseño (Claude Design)

**La fuente principal es el artifact de Claude Design "Conquista — Onboarding":** https://claude.ai/artifact/TMWBPjMoUBeXYD8RdNcVg2
Para leerlo desde Claude Code: herramientas de artifacts, `list_files` y `read_file` con el slug `d56a767e-29cc-4ce9-bbe6-1b1706e5fa8f` (las pantallas están en `project/*.dc.html`).

Esta carpeta es un **backup** exportado el 10/12. Usala solo si no podés leer el artifact. Si el artifact y esta carpeta no coinciden, vale el artifact.

- Son **referencia**, no código para copiar. Usan el formato de Claude Design (`<x-dc>`, `{{variables}}`, `support.js`): no se abren solos en el navegador.
- Sirven para leer estructura, tamaños, colores y textos de cada pantalla. La Guía visual de `features/F04-onboarding.md` resume lo mismo en texto.
- Las imágenes (`/_blob/...`: capturas del mapa y escudos) quedaron en el diseño online. Los escudos reales están en `assets/escudos/`.

| Archivo | Pantalla | Feature |
|---|---|---|
| `Main.dc.html` | 1 · Inicio | F04 |
| `Alias.dc.html` | 2 · Alias | F04 |
| `Mapas.dc.html` | 3 · Elegir mapa | F04, F14 |
| `Equipo.dc.html` | 4 · Elegir equipo | F04 |
| `Juego.dc.html` | 5 · Juego (anillo, ayuda, barra, feed) | F05, F07, F10 |
| `TV.dc.html` | 6 · Modo TV (1920 × 1080) | F11 |
| `Perfil.dc.html` | 7 · Perfil (Central y Newell's) | F18 |
| `Isla.dc.html` | 8 · Isla en peligro (víctima y atacante) | F19 |
| `*-en.dc.html` | Variantes en inglés | — |
| `*-360.dc.html` | Variantes de 360 px (Android chico) | — |
| `canvas.json` | Ubicación de las pantallas en el lienzo | — |
