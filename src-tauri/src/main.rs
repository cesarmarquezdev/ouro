// Ouro: backend. Python (tracer, ruff, jedi), archivos, terminales reales (PTY) y ventanas.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde_json::{json, Value};
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;
use std::collections::HashMap;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindowBuilder};
use tokio::io::AsyncWriteExt;

// El tracer es el mismo de PyVisor: se compila dentro del .exe, así la app no depende de rutas.
const TRACER: &str = include_str!("../../../pyvisor/tracer.py");
const JEDI: &str = include_str!("../jedi_srv.py");
#[cfg(windows)]
const NO_WINDOW: u32 = 0x0800_0000;

fn python() -> &'static str {
    static P: OnceLock<String> = OnceLock::new();
    P.get_or_init(|| {
        // OURO_PYTHON manda; si no, el python del PATH (resuelto vía shell: pyenv usa shims .bat)
        std::env::var("OURO_PYTHON").ok().or_else(|| {
            let probe = "-c \"import sys;print(sys.executable)\"";
            #[cfg(windows)]
            let mut c = {
                use std::os::windows::process::CommandExt;
                let mut c = std::process::Command::new("cmd");
                c.raw_arg(format!("/c python {probe}")).creation_flags(NO_WINDOW); // raw: cmd no entiende el escapado de Rust
                c
            };
            #[cfg(not(windows))]
            let mut c = { let mut c = std::process::Command::new("sh"); c.args(["-c", &format!("python3 {probe}")]); c };
            let s = String::from_utf8_lossy(&c.output().ok()?.stdout).trim().to_string();
            (!s.is_empty()).then_some(s)
        }).unwrap_or_else(|| "python".into())
    })
}

fn script(name: &str, body: &str) -> String {
    let d = std::env::temp_dir().join("ouro");
    let _ = fs::create_dir_all(&d);
    let p = d.join(name);
    let _ = fs::write(&p, body);
    p.to_string_lossy().into_owned()
}
static TRACER_PATH: OnceLock<String> = OnceLock::new();

async fn run(args: &[&str], stdin: &str, secs: u64) -> Result<std::process::Output, String> {
    let mut c = tokio::process::Command::new(python());
    c.args(args).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).kill_on_drop(true);
    #[cfg(windows)]
    c.creation_flags(NO_WINDOW);
    let mut ch = c.spawn().map_err(|e| format!("No pude ejecutar Python ({}): {e}", python()))?;
    let mut si = ch.stdin.take().unwrap();
    let data = stdin.as_bytes().to_vec();
    tokio::spawn(async move { let _ = si.write_all(&data).await; }); // en paralelo: stdin grande no traba
    match tokio::time::timeout(Duration::from_secs(secs), ch.wait_with_output()).await {
        Ok(r) => r.map_err(|e| e.to_string()),
        Err(_) => Err(format!("Tiempo agotado ({secs} s), ¿loop infinito?")), // kill_on_drop lo mata
    }
}

#[tauri::command]
async fn trace(code: String, stdin: String) -> Value {
    let nanos = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let f = std::env::temp_dir().join(format!("ouro_{nanos}.py"));
    if let Err(e) = fs::write(&f, &code) {
        return json!({"steps": [], "error": e.to_string(), "out": ""});
    }
    let r = run(&["-X", "utf8", TRACER_PATH.get().unwrap(), &f.to_string_lossy()], &stdin, 10).await;
    let _ = fs::remove_file(&f);
    match r {
        Err(e) => json!({"steps": [], "error": e, "out": ""}),
        Ok(o) => serde_json::from_slice(&o.stdout).unwrap_or_else(|_| {
            let e = String::from_utf8_lossy(&o.stderr);
            let e = if e.trim().is_empty() { "Sin salida del tracer" } else { e.trim() };
            json!({"steps": [], "error": &e[e.len().saturating_sub(2000)..], "out": ""})
        }),
    }
}

#[tauri::command]
async fn lint(code: String) -> Value {
    let args = ["-m", "ruff", "check", "--isolated", "--output-format=json", "--stdin-filename=main.py",
                "--extend-select", "PL,B,SIM", "--ignore", "PLR2004", "-"];
    run(&args, &code, 10).await.ok().and_then(|o| serde_json::from_slice(&o.stdout).ok()).unwrap_or(json!([]))
}

#[tauri::command]
async fn format(code: String) -> Option<String> {
    let o = run(&["-m", "ruff", "format", "--isolated", "--stdin-filename=main.py", "-"], &code, 10).await.ok()?;
    o.status.success().then(|| String::from_utf8_lossy(&o.stdout).into_owned())
}

// ---------- autocompletado: un proceso jedi vivo ----------
type JediProc = (std::process::ChildStdin, BufReader<std::process::ChildStdout>);
struct Jedi(Mutex<Option<JediProc>>);

fn spawn_jedi() -> Option<JediProc> {
    let mut c = std::process::Command::new(python());
    c.args(["-X", "utf8", &script("jedi_srv.py", JEDI)]).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut c, NO_WINDOW);
    let mut ch = c.spawn().ok()?;
    Some((ch.stdin.take()?, BufReader::new(ch.stdout.take()?))) // muere solo cuando se cierra su stdin
}

#[tauri::command]
async fn complete(st: State<'_, Jedi>, code: String, line: u32, col: u32) -> Result<Value, ()> {
    let mut g = st.0.lock().unwrap();
    let req = json!({"code": code, "line": line, "col": col}).to_string() + "\n";
    for _ in 0..2 { // si el proceso murió, se relanza una vez
        if g.is_none() { *g = spawn_jedi(); }
        if let Some((i, o)) = g.as_mut() {
            let mut s = String::new();
            if i.write_all(req.as_bytes()).is_ok() && i.flush().is_ok() && o.read_line(&mut s).unwrap_or(0) > 0 {
                return Ok(serde_json::from_str(&s).unwrap_or(json!([])));
            }
        }
        *g = None;
    }
    Ok(json!([]))
}

// ---------- archivos ----------
#[tauri::command]
fn list_dir(path: String) -> Result<Vec<(String, bool)>, String> {
    let mut v: Vec<(String, bool)> = fs::read_dir(&path).map_err(|e| e.to_string())?
        .filter_map(|e| e.ok())
        .map(|e| (e.file_name().to_string_lossy().into_owned(), e.file_type().map(|t| t.is_dir()).unwrap_or(false)))
        .filter(|(n, _)| n != ".git")
        .collect();
    v.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.to_lowercase().cmp(&b.0.to_lowercase())));
    Ok(v)
}

#[tauri::command]
fn is_dir(path: String) -> bool { PathBuf::from(path).is_dir() }

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    let b = fs::read(&path).map_err(|e| e.to_string())?;
    if b.len() > 20 << 20 { return Err("archivo demasiado grande (>20 MB)".into()); }
    if b.iter().take(8000).any(|&c| c == 0) { return Err("archivo binario".into()); }
    let b = b.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(&b); // sin BOM
    Ok(String::from_utf8_lossy(b).into_owned())
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> { fs::write(path, content).map_err(|e| e.to_string()) }

// ---------- preferencias (~/.ouro.json) ----------
fn prefs_path() -> PathBuf {
    PathBuf::from(std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")).unwrap_or_default()).join(".ouro.json")
}
#[tauri::command]
fn get_prefs() -> Value {
    fs::read(prefs_path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(json!({}))
}
#[tauri::command]
fn set_prefs(prefs: Value) -> Result<(), String> {
    let mut all = get_prefs();
    if let (Some(a), Some(p)) = (all.as_object_mut(), prefs.as_object()) {
        a.extend(p.clone());
    }
    fs::write(prefs_path(), all.to_string()).map_err(|e| e.to_string())
}

// ---------- terminales (varias a la vez, una por id) ----------
// Cada terminal guarda su última salida: una ventana que se engancha después (panel despegado) la reproduce
// y sigue en vivo sin reiniciar la shell. `end` = bytes emitidos en total; el front descarta lo que ya tiene.
// ponytail: 1 MB por terminal; si hace falta más historia al despegar, subir LOG_MAX
const LOG_MAX: usize = 1 << 20;
#[derive(Default)]
struct Log { text: String, end: u64 }
type Writer = Arc<Mutex<Box<dyn Write + Send>>>;
struct Sess { master: Box<dyn MasterPty + Send>, writer: Writer, child: Box<dyn Child + Send + Sync>, log: Arc<Mutex<Log>>, cwd: String, size: (u16, u16) }
struct Pty(Mutex<HashMap<u32, Sess>>);
static GEN: AtomicU32 = AtomicU32::new(0);

#[tauri::command]
fn pty_start(app: AppHandle, st: State<Pty>, cwd: Option<String>, cols: u16, rows: u16, prev: Option<u32>, from: Option<String>) -> Result<u32, String> {
    let pair = native_pty_system().openpty(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 }).map_err(|e| e.to_string())?;
    let shells: &[&str] = if cfg!(windows) { &["pwsh.exe", "powershell.exe", "cmd.exe"] } else { &["/bin/bash", "/bin/sh"] };
    let dir = cwd.filter(|d| PathBuf::from(d).is_dir())
        .unwrap_or_else(|| std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME")).unwrap_or_else(|_| ".".into()));
    let child = shells.iter().find_map(|sh| {
        let mut cmd = CommandBuilder::new(sh);
        if sh.starts_with("pwsh") || sh.starts_with("powershell") { cmd.arg("-NoLogo"); }
        cmd.cwd(&dir);
        cmd.env("TERM", "xterm-256color");
        pair.slave.spawn_command(cmd).ok()
    }).ok_or("no encontré una shell")?;
    drop(pair.slave);
    let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
    let writer: Writer = Arc::new(Mutex::new(pair.master.take_writer().map_err(|e| e.to_string())?));
    let gen = GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let log = Arc::new(Mutex::new(Log::default()));
    let (lg, h, w) = (log.clone(), app.clone(), writer.clone());
    std::thread::spawn(move || {
        let (mut buf, mut rest) = ([0u8; 16384], Vec::new());
        // ConPTY pregunta la posición del cursor al arrancar (ESC[6n) y espera. La contesta Rust y la saca del
        // flujo: si la contestara un xterm, cada ventana que se engancha (y reproduce) la volvería a contestar,
        // y esa respuesta de más le llega a la shell como teclas (se comía la primera letra de un comando).
        let mut dsr = true;
        while let Ok(n @ 1..) = reader.read(&mut buf) {
            rest.extend_from_slice(&buf[..n]);
            if dsr {
                if let Some(i) = rest.windows(4).position(|x| x == b"\x1b[6n") {
                    rest.drain(i..i + 4);
                    let _ = w.lock().unwrap().write_all(b"\x1b[1;1R");
                    dsr = false;
                } else if rest.len() > 4096 { dsr = false; }
            }
            // no cortar un carácter UTF-8 a la mitad: lo incompleto espera al siguiente read
            let cut = match std::str::from_utf8(&rest) {
                Err(e) if e.error_len().is_none() => e.valid_up_to(),
                _ => rest.len(),
            };
            let s = String::from_utf8_lossy(&rest[..cut]).into_owned();
            rest.drain(..cut);
            if s.is_empty() { continue; }
            // guardar y emitir bajo el mismo candado: pty_replay ve un corte limpio entre eventos
            let mut l = lg.lock().unwrap();
            l.end += s.len() as u64;
            l.text.push_str(&s);
            if l.text.len() > LOG_MAX {
                let mut c = l.text.len() - LOG_MAX * 3 / 4;
                while !l.text.is_char_boundary(c) { c += 1; }
                l.text.drain(..c);
            }
            let _ = h.emit("pty", (gen, l.end, s));
        }
        h.state::<Pty>().0.lock().unwrap().remove(&gen);
        let _ = h.emit("pty-exit", gen);
    });
    st.0.lock().unwrap().insert(gen, Sess { master: pair.master, writer, child, log, cwd: dir.clone(), size: (cols, rows) });
    let _ = app.emit("pty-new", json!({ "id": gen, "cwd": dir, "prev": prev, "from": from }));
    Ok(gen)
}

#[tauri::command]
fn pty_write(st: State<Pty>, id: u32, data: String) -> Result<(), String> {
    match st.0.lock().unwrap().get_mut(&id) {
        Some(s) => s.writer.lock().unwrap().write_all(data.as_bytes()).map_err(|e| e.to_string()),
        None => Err("terminal cerrada".into()),
    }
}

// la otra ventana (la que no la muestra) copia el tamaño: así su copia se pinta igual (ConPTY usa posiciones absolutas)
#[tauri::command]
fn pty_resize(app: AppHandle, st: State<Pty>, id: u32, cols: u16, rows: u16) {
    if let Some(s) = st.0.lock().unwrap().get_mut(&id) {
        if s.size == (cols, rows) { return; }
        s.size = (cols, rows);
        let _ = s.master.resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 });
        let _ = app.emit("pty-size", (id, cols, rows));
    }
}

#[tauri::command]
fn pty_kill(app: AppHandle, st: State<Pty>, id: u32) {
    if let Some(mut s) = st.0.lock().unwrap().remove(&id) { let _ = s.child.kill(); }
    let _ = app.emit("pty-closed", id); // todas las ventanas sueltan esa terminal
}

/// Lo que la terminal lleva escrito (hasta LOG_MAX), hasta qué byte llega, su tamaño y su carpeta.
#[tauri::command]
fn pty_replay(st: State<Pty>, id: u32) -> Value {
    let Some((log, (cols, rows), cwd)) = st.0.lock().unwrap().get(&id).map(|s| (s.log.clone(), s.size, s.cwd.clone())) else { return json!(null) };
    let l = log.lock().unwrap();
    json!({ "text": l.text, "end": l.end, "cols": cols, "rows": rows, "cwd": cwd })
}

/// Terminales vivas (id, carpeta), en orden de creación.
#[tauri::command]
fn pty_list(st: State<Pty>) -> Vec<(u32, String)> {
    let mut v: Vec<_> = st.0.lock().unwrap().iter().map(|(k, s)| (*k, s.cwd.clone())).collect();
    v.sort();
    v
}

// ---------- ventanas ----------
// Panel despegado (terminal, entrada/salida o visualizador) en su propia ventana: la misma app, mismo PTY.
// async: en Windows crear ventanas desde un comando síncrono traba el hilo principal.
#[tauri::command]
async fn open_panel(app: AppHandle, panel: String, geo: Option<(i32, i32, u32, u32)>) -> Result<(), String> {
    if !["term", "io", "viz"].contains(&panel.as_str()) { return Err("panel desconocido".into()); }
    let label = format!("p-{panel}");
    if let Some(w) = app.get_webview_window(&label) { let _ = w.set_focus(); return Ok(()); }
    let w = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
        .initialization_script(&format!("window.OURO_PANEL = {panel:?};"))
        .title(format!("Ouro · {panel}"))
        .decorations(false).inner_size(960.0, 620.0).min_inner_size(320.0, 180.0)
        .visible(false) // la ventana se muestra sola cuando su página ya pintó: sin destello blanco
        .build().map_err(|e| e.to_string())?;
    if let Some((x, y, wd, ht)) = geo {
        let _ = w.set_position(PhysicalPosition::new(x, y));
        let _ = w.set_size(PhysicalSize::new(wd, ht));
    }
    Ok(())
}

// Links de claude.ai (artifacts) en una ventana propia; la sesión queda en el perfil de WebView2.
// Sin capacidades: la página remota no puede llamar a Rust.
#[tauri::command]
async fn open_web(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("https://claude.ai/") { return Err("solo links de claude.ai".into()); }
    let u = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    if let Some(w) = app.get_webview_window("web") {
        w.navigate(u).map_err(|e| e.to_string())?;
        let _ = w.unminimize();
        let _ = w.set_focus();
        return Ok(());
    }
    WebviewWindowBuilder::new(&app, "web", WebviewUrl::External(u))
        .title("claude.ai · Ouro").inner_size(1200.0, 860.0)
        .build().map_err(|e| e.to_string())?;
    Ok(())
}

// Cualquier otro link: el navegador del sistema. Solo http(s), sin pasar por una shell.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) { return Err("solo links http(s)".into()); }
    #[cfg(windows)]
    let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
    #[cfg(not(windows))]
    let r = std::process::Command::new("xdg-open").arg(&url).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

fn main() {
    TRACER_PATH.set(script("tracer.py", TRACER)).unwrap();
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Jedi(Mutex::new(None)))
        .manage(Pty(Mutex::new(HashMap::new())))
        .setup(|app| {
            // jedi se calienta en segundo plano: el primer autocompletado ya sale rápido
            let h = app.handle().clone();
            std::thread::spawn(move || {
                let st = tauri::Manager::state::<Jedi>(&h);
                let mut g = st.0.lock().unwrap();
                if g.is_none() { *g = spawn_jedi(); }
            });
            Ok(())
        })
        // cerrar la ventana principal cierra Ouro entero (paneles despegados y claude.ai incluidos)
        .on_window_event(|w, e| if w.label() == "main" && matches!(e, tauri::WindowEvent::Destroyed) { w.app_handle().exit(0) })
        .invoke_handler(tauri::generate_handler![
            trace, lint, format, complete, list_dir, is_dir, read_file, write_file,
            get_prefs, set_prefs, pty_start, pty_write, pty_resize, pty_kill, pty_replay, pty_list,
            open_panel, open_web, open_url
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar Ouro");
}
