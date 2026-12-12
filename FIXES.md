# Bitácora de fixes — Ouro

## Pendientes

### 3. Dictado de voz en la terminal (y editor)
- **Pedido de César:** dictar en vez de escribir, sobre todo para hablarle a Claude. Win+H de Windows descartado: la UI es fea y no va fino.
- **Paso 0 (sin código):** probar **Handy** (github.com/cjpais/Handy): open source, offline, Tauri + Rust como Ouro, Whisper/Parakeet locales, atajo push-to-talk que pega el texto en el campo activo. Si anda bien en Ouro, no hay nada que construir.
- **Si no convence:** integrarlo nativo en Ouro con la misma receta: micrófono en el front (`getUserMedia`) → PCM a Rust → `whisper-rs` con modelo `base`/`small` → texto a `termApi.send` sin Enter. Costo: el modelo pesa 150–500 MB y el binario crece; descargar el modelo la primera vez que se use, no incluirlo en el instalador.

### 6. Varias terminales y paneles libres (Ouro se adapta al usuario)
- **Pedido de César:** varias terminales a la vez (varios agentes en simultáneo), poner una terminal donde quiera (p. ej. donde está el explorador), un panel de git log. Mantener el look actual de Ouro: mejoras encima, no rediseño.
- **Hoy:** Rust tiene **un solo** PTY (`src-tauri/src/main.rs:179-230`, eventos `pty`/`pty-exit` globales).
- **Plan:**
  1. Rust: `HashMap<id, sesión>`; `pty_start` devuelve id; `pty_write`/`pty_resize` reciben id; eventos `pty:<id>`.
  2. Front: la terminal pasa a ser un componente por id, con pestañas de terminal (+ para abrir otra).
  3. Paneles donde cada uno es UNA cosa (terminal, archivo o carpeta), estilo Warp.
  4. Git log = terminal con un comando prefijado (`git log --graph --oneline --all`), sin componente nuevo.
- **Maqueta:** https://claude.ai/artifact/DnWxPf9mNorDUnZvseR48J (v1 = 4 lugares fijos; v2 = paneles estilo Warp).
- **Avance:** pasos 1 y 2 hechos. César eligió la **variante B** (espacios 1–9 en la barra de abajo, página "5 variantes" de la maqueta). Falta: puntitos de estado reales (punto 9, OSC 7501), mosaico (variante D) como extra.

### 7. Regla de la casa: limpio, veloz y ligero
- Sin build step en el front, mínimas dependencias, nada pesado dentro del instalador (modelos de voz se descargan aparte).
- Antes de meter algo grande, medir: tiempo de arranque, RAM y tamaño del `.exe`.
- **Ouro se adapta al usuario, no el usuario a Ouro.** Nada de topes ni tamaños fijos que obliguen a cambiar cómo uno trabaja (bajar el zoom, mover paneles) para que algo funcione. Paneles y bordes se arrastran libres; si hace falta un límite, que sea solo el mínimo para que no desaparezca algo. Ej.: el panel del costado sin tope (ver Hechos).

### 8. Ver artifacts de claude.ai dentro de Ouro
- **Idea:** links `claude.ai/artifact/...` (en la terminal o la paleta) se abren en una **ventana propia de Ouro** (`WebviewWindow` de Tauri), no en Brave. Login de claude.ai una vez; la sesión queda en el perfil de WebView2.
- **No sirve:** meter claude.ai en un `<iframe>` del panel; casi seguro lo bloquea (frame-ancestors / X-Frame-Options).
- **Después:** como panel dentro de la ventana principal (multi-webview de Tauri, hoy detrás de la feature `unstable`).

### 9. Ideas sacadas de Rune (rune.build, IDE de unstablebuild; no es el framework anomalyco/rune)
- **Estado de agentes por OSC 7501:** su web dice que Claude Code, OpenCode y Pi reportan estado/progreso con esa secuencia. Si es cierto, los puntitos de estado (v3 de la maqueta) salen sin adivinar. **Verificar antes de construir.**
- **Espacios de trabajo 1–9 en la barra de abajo** (Alt+1…9): cada uno = carpeta + sus terminales + archivos. Encaja con varios agentes.
- **Alias / layouts con nombre** en `~/.ouro.json` (p. ej. `revisar` = nueva terminal + `git fetch` + `claude`). Más adelante.
- **No copiar:** contenedores / Rune Network, 300 lenguajes, render nativo propio. Va contra "limpio y ligero".

### 14. Despegar paneles a otra ventana (dos pantallas)
- **Pedido de César:** trabaja con dos pantallas. Quiere el código en una y la terminal en otra, **con un solo Ouro**, no abriendo dos apps. Que los atajos (Ctrl+`, Ctrl+Tab, Alt+1…9) sigan saltando entre ambas como si fuera una sola ventana. Es el corazón de la modularidad.
- **Se puede:** Tauri abre varias ventanas (`WebviewWindow`) de la misma app. Las terminales ya viven en Rust (`HashMap<id, …>`, evento `pty` = `[id, texto]`, punto 6), así que una ventana nueva se engancha al mismo PTY sin reiniciarlo: el agente sigue corriendo.
- **Plan:**
  1. Botón "⧉ despegar" en la cabecera de cada panel (y comando en la paleta): abre una ventana con solo ese panel; el lugar en la principal se libera.
  2. Estado compartido por eventos de Tauri (espacio activo, archivo abierto, guardar). Una sola fuente de verdad en Rust o en la ventana principal.
  3. Atajos entre ventanas: Ctrl+` / Alt+1…9 hacen `setFocus()` a la ventana donde esté ese panel.
  4. Recordar en `~/.ouro.json` qué panel estaba despegado, en qué monitor y con qué tamaño; al abrir Ouro vuelve igual. Si ese monitor no está, vuelve a la ventana principal.
  5. Cerrar la ventana despegada = el panel vuelve a la principal (no mata la terminal).

### 15. Moverse por todo Ouro sin mouse
- **Pedido de César:** no soltar el teclado para agarrar el mouse.
- **Hoy hay:** Ctrl+` (terminal ↔ editor), Ctrl+P (saltar a pestañas, terminal, entrada/salida), Alt+1…9 (espacios), Ctrl+Tab.
- **Falta:**
  5. **Atajos configurables** en `~/.ouro.json` (y en Ajustes): cada uno elige sus teclas. Ouro se adapta al teclado del usuario, no al revés.

## Hechos (pendiente recompilar y probar en la app)

- **2026-12-06 · Cerrar el preview** (antes punto 10): × en la etiqueta "preview · archivo" (o "imagen · …") vuelve al visualizador.
- **2026-12-06 · Explorador con la terminal agrandada** (antes punto 11): agrandar ya no esconde el explorador; Ctrl+B lo muestra sin salir de agrandar.
- **2026-12-06 · Panel del costado sin tope** (antes puntos 12 y 13): el editor solo se reserva 200px; las pestañas del panel quedan en una línea y se cortan con `…`.
- **2026-12-06 · Teclado** (punto 15): **Ctrl+Shift+E** explorador con flechas (→ abre carpeta, ← cierra o sube, Enter abre, Esc al editor); **Ctrl+Alt+flechas** salta al panel de ese lado; **Ctrl+'** terminal ↔ editor; **Ctrl+Shift+'** siguiente pestaña del panel; elegir archivo en Ctrl+P o en el explorador sale de agrandar.
- **2026-12-06 · Git log** (punto 6) y **mandar `ruta:línea`** (punto 9): comandos en la paleta. Git log abre una terminal nueva con `git log --graph --oneline --all --decorate`; la referencia va a la terminal activa sin Enter (con selección: `ruta:a-b`).
- **2026-12-06 · Agrandar panel** (paso 1 del punto 6): botón ⤢ en la cabecera de cada panel, **Ctrl+Shift+M** (el de la terminal) y comando en la paleta. El editor se oculta con `display:none`, así Monaco y la terminal no se reinician.
- **2026-12-06 · Abrir carpeta ya no teclea `cd`** (antes punto 1): `termApi.cd` solo guarda la carpeta; la próxima terminal arranca ahí. La shell viva no se toca.
- **2026-12-06 · Ctrl+` (o Ctrl+ñ) = terminal ↔ editor** (antes punto 2): si el foco está en la terminal, vuelve al editor (y sale de agrandar); si no, va a la terminal. E/S sigue por la paleta (Ctrl+P).
- **2026-12-06 · Shift+Enter = salto de línea** (antes punto 4): manda `\x1b\r` al PTY.
- **2026-12-06 · Pegar imágenes** (antes punto 5): si se pega (Ctrl+V) una imagen sin texto, se manda Alt+V (`\x1bv`) y Claude Code la lee del portapapeles. Ojo: hay reportes de que Alt+V de Claude Code en Windows a veces falla; si pasa, plan B = guardar la imagen en un temporal y pegar la ruta.
- **2026-12-06 · Varias terminales** (pasos 1–2 del punto 6): Rust guarda los PTY en un `HashMap<id, …>` (`pty_write`/`pty_resize`/`pty_kill` reciben id; evento `pty` = `[id, texto]`). En el panel: pestañas 1 2 3 y botón **+**; **Ctrl+Shift+T** abre otra; **Ctrl+Tab** con el foco en la terminal cambia de terminal (en el editor sigue cambiando de archivo); × o clic medio cierra (mata ese proceso). Siempre queda al menos una.
- **2026-12-06 · Variante B: espacios 1–9** (reemplaza las pestañas del panel): cada terminal es un espacio que recuerda su carpeta y su último archivo. Barra de abajo: `1 ouro  2 pyvisor  +`; clic o **Alt+1…9** cambia de espacio (terminal + explorador + archivo). **+** = nuevo espacio eligiendo carpeta; **Ctrl+Shift+T** = otra terminal en la misma carpeta; **Ctrl+Tab** en la terminal recorre los espacios. Punto de color = esa terminal escribió mientras no mirabas. × al pasar el mouse cierra el espacio (mata su terminal).
