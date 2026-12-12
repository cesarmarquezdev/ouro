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

| Atajo | Acción |
|---|---|
| Ctrl+P | Saltar entre pestañas abiertas (y a la terminal) para escribir directo |
| Ctrl+Shift+P · F1 | Paleta de comandos |
| Ctrl+, | Ajustes: estilo, fuente, tamaños, dónde va cada panel |
| Ctrl+Shift+B | Ocultar / mostrar la barra superior |
| Ctrl+K | Modo zen (solo el editor) |
| Ctrl+Enter | Visualizar (.py) / preview (.html) |
| Ctrl+Shift+Enter | Correr el archivo en la terminal (python / node) |
| ← → · F10 / Shift+F10 | Paso siguiente / anterior |
| Ctrl+O · Ctrl+Shift+O | Abrir archivo · abrir carpeta (o arrástralos a la ventana) |
| Ctrl+S · Ctrl+W · Ctrl+Tab | Guardar · cerrar pestaña · siguiente pestaña |
| Ctrl+B · Ctrl+J · Ctrl+\ | Explorador · panel de abajo · panel del costado |
| Ctrl+` | Ir a la terminal |
| Ctrl+Shift+V | Preview del HTML (se recarga al guardar) |
| Shift+Alt+F · F8 | Formatear (ruff) · siguiente aviso del lint |
| Ctrl + / - / 0 | Zoom |

Los datos para `input()` van en **entrada / salida** del panel inferior. Terminal, entrada/salida y visualizador se mueven abajo o al costado (botón ⇥/⤓ del panel, ajustes o paleta). 14 estilos en ajustes; para otro, agrega `mk('Nombre', {paleta})` a `SKINS` en `ui/app.js`. Preferencias, pestañas y layout se guardan en `~/.ouro.json`.

## Archivos

- `src-tauri/src/main.rs`: backend (tracer, ruff, jedi, archivos, terminal PTY). El tracer es `../pyvisor/tracer.py`, compilado dentro del .exe.
- `src-tauri/jedi_srv.py`: autocompletado (proceso jedi que queda vivo).
- `ui/app.js` + `ui/style.css`: interfaz. `logo.svg`: logo (`npx tauri icon logo.svg` regenera los íconos).
