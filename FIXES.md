# Bitácora de fixes — Ouro

## Pendientes

### 3. Dictado de voz en la terminal (y editor)
- **Pedido de César:** dictar en vez de escribir, sobre todo para hablarle a Claude. Win+H de Windows descartado: la UI es fea y no va fino.
- **Paso 0 (sin código):** probar **Handy** (github.com/cjpais/Handy): open source, offline, Tauri + Rust como Ouro, Whisper/Parakeet locales, atajo push-to-talk que pega el texto en el campo activo. Si anda bien en Ouro, no hay nada que construir.
- **Modelo candidato (2026-12-11):** Cohere Transcribe 2 **Nano** (450M, Apache 2.0, salió el 7/12, entiende español). Pesa 912 MB en BF16; hay GGUF cuantizados. Ports: `handy-computer/transcribe.cpp` (del equipo de Handy) y `second-state/cohere_transcribe_rs` (Rust). Sin streaming nativo y sin datos de velocidad en CPU: hay que medirlo contra Parakeet/Whisper.
- **Si no convence:** integrarlo nativo en Ouro con la misma receta: micrófono en el front (`getUserMedia`) → PCM a Rust → `whisper-rs` con modelo `base`/`small` → texto a `termApi.send` sin Enter. Costo: el modelo pesa 150–500 MB y el binario crece; descargar el modelo la primera vez que se use, no incluirlo en el instalador.

### 7. Regla de la casa: limpio, veloz y ligero
- Sin build step en el front, mínimas dependencias, nada pesado dentro del instalador (modelos de voz se descargan aparte).
- Antes de meter algo grande, medir: tiempo de arranque, RAM y tamaño del `.exe`.
- **Ouro se adapta al usuario, no el usuario a Ouro.** Nada de topes ni tamaños fijos que obliguen a cambiar cómo uno trabaja (bajar el zoom, mover paneles) para que algo funcione. Paneles y bordes se arrastran libres; si hace falta un límite, que sea solo el mínimo para que no desaparezca algo. Ej.: el panel del costado sin tope (ver Hechos).

### 9. Ideas sacadas de Rune (rune.build, IDE de unstablebuild; no es el framework anomalyco/rune)
- **Estado de agentes por OSC 7501:** su web dice que Claude Code, OpenCode y Pi reportan estado/progreso con esa secuencia. Si es cierto, los puntitos de estado (v3 de la maqueta) salen sin adivinar. **Verificar antes de construir.**
- **Espacios de trabajo 1–9 en la barra de abajo** (Alt+1…9): cada uno = carpeta + sus terminales + archivos. Encaja con varios agentes.
- **Alias / layouts con nombre** en `~/.ouro.json` (p. ej. `revisar` = nueva terminal + `git fetch` + `claude`). Más adelante.
- **No copiar:** contenedores / Rune Network, 300 lenguajes, render nativo propio. Va contra "limpio y ligero".

### 16. Abierto tras 6/8/14/15 (2026-12-11)
- **OSC 7501:** Claude Code 2.1.346 pregunta `OSC 7501;?` y no manda estados aunque se le conteste según el spec (probado 3 veces con un PTY de Windows); lo más probable es que ConPTY no deje pasar la respuesta. Ouro ya parsea 7501 si algún día llega; hoy los estados salen del título. Si se quiere insistir: probar con ConPTY nuevo (`conpty.dll` de Windows Terminal) o pedirle a Anthropic un modo sin pregunta.
- **Artifacts como panel** dentro de la ventana principal (multi-webview de Tauri, feature `unstable`). Hoy: ventana propia.
- **Login de claude.ai con Google** en WebView2 puede fallar (Google bloquea webviews embebidas); con email + código funciona.
- **Links partidos en dos líneas** de la terminal no se detectan (los OSC 8 que imprime Claude Code sí).

## Hechos

- **2026-12-11 · Panel del costado sin tope de verdad:** el ancho se dividía por el zoom dos veces (`webview.setZoom` ya achica `innerWidth`); a 130 % el panel creía que la ventana era más chica. Fuera también los topes de 1600/600/900 px.
- **2026-12-11 · Teclas configurables** (punto 15.5): una tabla `KEYS` en `ui/app.js`; Ajustes → teclas graba la combinación, avisa choques (gana la del usuario) y guarda en `~/.ouro.json` → `keys`. Funciona con teclado US y latino (por posición y por lo que escribe: ñ, +, -). AltGr no dispara atajos. Prueba: `node scripts/test-keys.mjs` (36 casos).
- **2026-12-11 · Estado de agentes** (punto 6, puntitos): verificado que Claude Code pone `◐◑◒◓` en el título mientras trabaja y `✳` al terminar. Punto que late = trabajando; verde = terminó mientras no mirabas; gris = escribió; hueco = proceso terminado.
- **2026-12-11 · Mosaico** (punto 6, variante D): ▦ en la barra de abajo o Ctrl+Shift+G. Columnas según la forma del panel (cada terminal cerca de 2.4:1).
- **2026-12-11 · Despegar paneles** (punto 14, pasos 1–5): ⧉ en cada panel o la paleta. Rust guarda el último 1 MB de cada terminal (`pty_replay`); la ventana nueva lo reproduce y sigue en vivo, sin reiniciar la shell. Espacios, carpeta, entrada/salida y visualizador se sincronizan por eventos; las teclas que la ventana despegada no maneja se las pasa a la principal. Recuerda monitor, posición y tamaño (`geo_<panel>`); si el monitor ya no está, vuelve a la principal. Cerrar la ventana devuelve el panel. Cerrar la principal cierra todo.
  - Bug encontrado al probar: al engancharse, el xterm nuevo volvía a contestar la pregunta de cursor de ConPTY (`ESC[6n`) y la shell se comía la primera letra del comando siguiente. Ahora la contesta Rust y solo la ventana que muestra la terminal responde preguntas.
  - Medido: la ventana despegada carga en 78 ms (sin Monaco) y cuesta ~30 MB; abrirla, 128 ms.
- **2026-12-11 · Artifacts de claude.ai** (punto 8): clic en un link de la terminal (OSC 8 o texto) → `claude.ai` en una ventana de Ouro; el resto, al navegador. La página remota no puede llamar a Rust (verificado: "not allowed by ACL").
- **Cómo probar Ouro sin tocar el de uso diario:** lanzar `ouro.exe` con `USERPROFILE=<carpeta temporal>`, `WEBVIEW2_USER_DATA_FOLDER=<otra>` y `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`; cada ventana aparece en `http://127.0.0.1:9333/json/list` y se maneja por CDP (evaluar JS, capturas, errores).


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
