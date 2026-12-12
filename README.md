# Ouro

Editor de escritorio minimalista (Tauri + Rust) con el visualizador de **PyVisor** adentro, explorador de carpetas, terminal real y preview de HTML.

## Uso

```
npm install          # baja React, Monaco, xterm y los copia a ui/vendor
npm run dev          # abre la app en modo desarrollo
npm run build        # src-tauri/target/release/ouro.exe + instalador en target/release/bundle/nsis
```

Necesita Python con `jedi` y `ruff` (`pip install jedi ruff`). Usa el `python` del PATH; para otro, define `OURO_PYTHON`.

## Atajos

Todos se cambian en **Ajustes → teclas** (clic en la tecla y presiona la nueva; Esc cancela, Supr la quita). Se guardan en `~/.ouro.json` → `keys`; si una choca con otra, avisa y gana la tuya. Los de fábrica:

| Atajo | Acción |
|---|---|
| Ctrl+P · Ctrl+Shift+P / F1 | Saltar a pestaña · paleta de comandos |
| Ctrl+, | Ajustes: estilo, fuente, tamaños, layout, teclas |
| Ctrl+Enter · Ctrl+Shift+Enter | Visualizar (.py) / preview (.html) · correr en la terminal |
| ← → · F10 / Shift+F10 | Paso siguiente / anterior |
| Ctrl+O · Ctrl+Shift+O | Abrir archivo · abrir carpeta (o arrástralos a la ventana) |
| Ctrl+S · Ctrl+W · Ctrl+Tab | Guardar · cerrar pestaña · siguiente pestaña (en la terminal: siguiente espacio) |
| Ctrl+` · Ctrl+Ñ · Ctrl+' | Terminal ↔ editor (también entre ventanas) |
| Alt+1…9 · Ctrl+Shift+T | Espacio 1…9 · nueva terminal en esta carpeta |
| Ctrl+Shift+G | Mosaico: todas las terminales a la vez |
| Ctrl+Shift+D | Despegar la terminal a otra ventana / volverla |
| Ctrl+Shift+M | Agrandar / restaurar el panel de la terminal |
| Ctrl+B · Ctrl+J · Ctrl+\ | Explorador · panel de abajo · panel del costado |
| Ctrl+Shift+E · Ctrl+Alt+flechas | Explorador con teclado · saltar al panel de ese lado |
| Ctrl+Shift+B · Ctrl+K | Barra superior · modo zen |
| Ctrl+Shift+V · Shift+Alt+F | Preview del HTML · formatear (ruff) |
| Ctrl + / - / 0 | Zoom |

## Terminales y ventanas

- **Espacios** (barra de abajo): cada terminal recuerda su carpeta y su último archivo. El punto de cada espacio dice qué pasa: late = el agente trabaja, verde = terminó mientras no mirabas, gris = escribió algo, hueco = proceso terminado. Sale del título que pone Claude Code (spinner ◐◑◒◓ / ✳).
- **Mosaico** (▦ o Ctrl+Shift+G): todas las terminales a la vez; las columnas se eligen según la forma del panel.
- **Despegar** (⧉ en la cabecera de cada panel, o la paleta): terminal, entrada/salida o visualizador en su propia ventana, por ejemplo en otra pantalla. Es la misma terminal (el agente sigue corriendo); los atajos siguen funcionando entre ventanas. Ouro recuerda qué estaba despegado y dónde; si ese monitor ya no está, el panel vuelve a la principal. Cerrar la ventana (o ⇤ volver) devuelve el panel.
- **Links**: clic en un link de la terminal. Los de `claude.ai` (artifacts) se abren en una ventana de Ouro (inicias sesión una vez); el resto, en tu navegador. También: paleta → "Abrir link de claude.ai (del portapapeles)".

Los datos para `input()` van en **entrada / salida**. Terminal, entrada/salida y visualizador se mueven abajo o al costado (botón ⇥/⤓ del panel, ajustes o paleta). 14 estilos en ajustes; para otro, agrega `mk('Nombre', {paleta})` a `SKINS` en `ui/app.js`. Preferencias, pestañas y layout se guardan en `~/.ouro.json`.

## Archivos

- `src-tauri/src/main.rs`: backend (tracer, ruff, jedi, archivos, terminales PTY con su historial, ventanas). El tracer es `../pyvisor/tracer.py`, compilado dentro del .exe.
- `src-tauri/jedi_srv.py`: autocompletado (proceso jedi que queda vivo).
- `ui/app.js` + `ui/style.css`: interfaz (la misma página hace de ventana despegada: `window.OURO_PANEL`).
- `scripts/test-keys.mjs`: prueba de la tabla de teclas (`node scripts/test-keys.mjs`). `logo.svg`: logo (`npx tauri icon logo.svg` regenera los íconos).
