'use strict'
// Ouro — editor + visualizador de Python + terminal. React (htm, sin build) + Monaco + xterm.
const { useState, useEffect, useLayoutEffect, useRef, memo } = React
const html = htm.bind(React.createElement)
const T = window.__TAURI__
const invoke = T.core.invoke
const dialog = T.dialog
const appWin = T.window.getCurrentWindow()
const webview = T.webview.getCurrentWebview()
const XTerm = window.Terminal // xterm; ojo: un `function Terminal` global lo pisaría

// ---------- skins: editor + toda la ventana + terminal ----------
// Para agregar una skin, suma un objeto aquí: aparece sola en el selector.
const JB = '"JetBrains Mono", "Cascadia Code", Consolas, monospace'
const SKINS = {
  onedark: {
    nombre: 'One Dark', font: JB,
    editor: { fontSize: 14, lineHeight: 22, fontLigatures: false, bracketPairColorization: { enabled: false } },
    monaco: {
      base: 'vs-dark', inherit: true,
      rules: [
        { token: '', foreground: 'abb2bf' },
        { token: 'keyword', foreground: 'c678dd' }, { token: 'function', foreground: '61afef' },
        { token: 'identifier', foreground: 'e06c75' }, { token: 'string', foreground: '98c379' },
        { token: 'number', foreground: 'd19a66' }, { token: 'constant', foreground: 'd19a66' },
        { token: 'type', foreground: 'e5c07b' }, { token: 'tag', foreground: 'e06c75' },
        { token: 'attribute.name', foreground: 'd19a66' }, { token: 'attribute.value', foreground: '98c379' },
        { token: 'operator', foreground: '56b6c2' }, { token: 'delimiter', foreground: 'abb2bf' },
        { token: 'comment', foreground: '7d8799' },
      ],
      colors: {
        'editor.background': '#282c34', 'editorGutter.background': '#282c34', 'editor.foreground': '#abb2bf',
        'editor.lineHighlightBackground': '#2c313a', 'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': '#4b5263', 'editorLineNumber.activeForeground': '#abb2bf',
        'editorCursor.foreground': '#528bff', 'editor.selectionBackground': '#3e4451',
        'editor.inactiveSelectionBackground': '#3e445199', 'editor.selectionHighlightBackground': '#aafe661a',
        'editorBracketMatch.background': '#bad0f847', 'editorBracketMatch.border': '#00000000',
        'editorIndentGuide.background1': '#3b4048', 'editorIndentGuide.activeBackground1': '#4b5263',
        'editorWidget.background': '#21252b', 'editorSuggestWidget.background': '#21252b',
        'editorSuggestWidget.border': '#181a1f', 'editorSuggestWidget.selectedBackground': '#2c313a',
        'editorHoverWidget.background': '#21252b', 'scrollbarSlider.background': '#4e566660',
      },
    },
    vars: {
      '--bg': '#282c34', '--ed-panel': '#21252b', '--ed-border': '#181a1f',
      '--cur-bg': 'rgb(97 175 239 / .13)', '--cur-edge': '#61afef', '--prev-bg': 'rgb(152 195 121 / .06)',
      '--glyph-cur': '#61afef', '--glyph-prev': 'rgb(152 195 121 / .8)',
      '--term-bg': '#21252b', '--term-text': '#abb2bf', '--term-muted': '#7d8799', '--term-dim': '#5c6370', '--term-accent': '#61afef',
    },
    term: {
      background: '#21252b', foreground: '#abb2bf', cursor: '#528bff', selectionBackground: '#3e4451',
      black: '#3f4451', red: '#e06c75', green: '#98c379', yellow: '#e5c07b', blue: '#61afef', magenta: '#c678dd', cyan: '#56b6c2', white: '#d7dae0',
      brightBlack: '#4f5666', brightRed: '#ff7b86', brightGreen: '#b1e18b', brightYellow: '#efb074', brightBlue: '#67cdff', brightMagenta: '#e48bff', brightCyan: '#63d4e0', brightWhite: '#ffffff',
    },
  },
  logica: {
    nombre: 'Lógica Lab', font: JB,
    monaco: {
      base: 'vs-dark', inherit: true,
      rules: [
        { token: 'keyword', foreground: 'ff9b5c', fontStyle: 'bold' }, { token: 'string', foreground: '7ddc9f' },
        { token: 'number', foreground: '7cc7ec' }, { token: 'comment', foreground: '8c909a', fontStyle: 'italic' },
        { token: 'identifier', foreground: 'ebe8e2' }, { token: 'delimiter', foreground: 'b8b4ac' },
        { token: 'tag', foreground: 'b9a3ff' }, { token: 'type', foreground: 'f2c36b' },
        { token: 'function', foreground: 'b9a3ff' }, { token: 'constant', foreground: '7cc7ec' },
      ],
      colors: {
        'editor.background': '#121418', 'editorGutter.background': '#121418', 'editor.foreground': '#ebe8e2',
        'editor.lineHighlightBackground': '#ffffff06', 'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': '#4b4f58', 'editorLineNumber.activeForeground': '#8c909a',
        'editorCursor.foreground': '#ff8a3d', 'editor.selectionBackground': '#ff8a3d33',
        'editor.inactiveSelectionBackground': '#ff8a3d1a', 'editorBracketMatch.border': '#ff8a3d80',
        'editorBracketMatch.background': '#ff8a3d14', 'editorIndentGuide.background1': '#2a2e36',
        'editorIndentGuide.activeBackground1': '#3a3f49', 'editorWidget.background': '#16181d',
        'editorSuggestWidget.background': '#16181d', 'editorSuggestWidget.border': '#2a2e36',
        'editorSuggestWidget.selectedBackground': '#3a2414', 'scrollbarSlider.background': '#ffffff12',
      },
    },
    vars: {
      '--bg': '#121418', '--ed-panel': '#16181d', '--ed-border': '#23262d',
      '--cur-bg': 'rgb(255 138 61 / .14)', '--cur-edge': '#ff8a3d', '--prev-bg': 'rgb(91 182 217 / .07)',
      '--glyph-cur': '#ff8a3d', '--glyph-prev': 'rgb(91 182 217 / .75)',
      '--term-bg': '#16181d', '--term-text': '#ebe8e2', '--term-muted': '#8c909a', '--term-dim': '#4b4f58', '--term-accent': '#ff8a3d',
    },
    term: { background: '#16181d', foreground: '#ebe8e2', cursor: '#ff8a3d', selectionBackground: '#ff8a3d44', yellow: '#f2c36b', green: '#7ddc9f', blue: '#7cc7ec', magenta: '#b9a3ff', red: '#ff6b6b', cyan: '#5bb6d9' },
  },
  pyvisor: {
    nombre: 'PyVisor clásico', font: '"Cascadia Code", "Cascadia Mono", Consolas, monospace',
    monaco: {
      base: 'vs-dark', inherit: true,
      rules: [
        { token: 'keyword', foreground: 'e879f9' }, { token: 'string', foreground: '6ee7b7' },
        { token: 'number', foreground: 'fdba74' }, { token: 'comment', foreground: '71717a', fontStyle: 'italic' },
        { token: 'function', foreground: '7dd3fc' }, { token: 'constant', foreground: 'e879f9' },
      ],
      colors: { 'editor.background': '#16161a', 'editorGutter.background': '#16161a', 'editor.lineHighlightBackground': '#ffffff08', 'editorLineNumber.foreground': '#52525b', 'editorWidget.background': '#18181b' },
    },
    vars: {
      '--bg': '#16161a', '--ed-panel': '#111114', '--ed-border': '#27272a',
      '--cur-bg': 'rgb(56 189 248 / .12)', '--cur-edge': 'transparent', '--prev-bg': 'rgb(52 211 153 / .05)',
      '--glyph-cur': '#38bdf8', '--glyph-prev': 'rgb(52 211 153 / .7)',
      '--term-bg': '#111114', '--term-text': '#e4e4e7', '--term-muted': '#71717a', '--term-dim': '#52525b', '--term-accent': '#38bdf8',
    },
    term: { background: '#111114', foreground: '#e4e4e7', cursor: '#38bdf8', selectionBackground: '#38bdf844' },
  },
  // el resto sale de una paleta compacta (mk, abajo)
  tokyo: mk('Tokyo Night', { bg: '#1a1b26', panel: '#16161e', border: '#101014', fg: '#a9b1d6', muted: '#737aa2', dim: '#565f89', line: '#1e2030', sel: '#283457', accent: '#7aa2f7',
    kw: '#bb9af7', fn: '#7aa2f7', var: '#c0caf5', str: '#9ece6a', num: '#ff9e64', type: '#2ac3de', op: '#89ddff', com: '#565f89', red: '#f7768e', yellow: '#e0af68', blue: '#7aa2f7', magenta: '#bb9af7', cyan: '#7dcfff' }),
  dracula: mk('Dracula', { bg: '#282a36', panel: '#21222c', border: '#191a21', fg: '#f8f8f2', muted: '#9ea8c7', dim: '#6272a4', line: '#2e3040', sel: '#44475a', accent: '#bd93f9',
    kw: '#ff79c6', fn: '#50fa7b', var: '#f8f8f2', str: '#f1fa8c', num: '#bd93f9', type: '#8be9fd', op: '#ff79c6', com: '#6272a4', red: '#ff5555', yellow: '#f1fa8c', blue: '#bd93f9', magenta: '#ff79c6', cyan: '#8be9fd', green: '#50fa7b' }),
  catppuccin: mk('Catppuccin Mocha', { bg: '#1e1e2e', panel: '#181825', border: '#11111b', fg: '#cdd6f4', muted: '#a6adc8', dim: '#6c7086', line: '#232334', sel: '#45475a', accent: '#cba6f7',
    kw: '#cba6f7', fn: '#89b4fa', var: '#cdd6f4', str: '#a6e3a1', num: '#fab387', type: '#f9e2af', op: '#89dceb', com: '#6c7086', red: '#f38ba8', yellow: '#f9e2af', blue: '#89b4fa', magenta: '#f5c2e7', cyan: '#94e2d5' }),
  gruvbox: mk('Gruvbox', { bg: '#282828', panel: '#1d2021', border: '#141617', fg: '#ebdbb2', muted: '#a89984', dim: '#665c54', line: '#32302f', sel: '#504945', accent: '#fabd2f',
    kw: '#fb4934', fn: '#8ec07c', var: '#83a598', str: '#b8bb26', num: '#d3869b', type: '#fabd2f', op: '#fe8019', com: '#928374', red: '#fb4934', yellow: '#fabd2f', blue: '#83a598', magenta: '#d3869b', cyan: '#8ec07c' }),
  nord: mk('Nord', { bg: '#2e3440', panel: '#272c36', border: '#222730', fg: '#d8dee9', muted: '#a3abba', dim: '#616e88', line: '#3b4252', sel: '#434c5e', accent: '#88c0d0',
    kw: '#81a1c1', fn: '#88c0d0', var: '#d8dee9', str: '#a3be8c', num: '#b48ead', type: '#8fbcbb', op: '#81a1c1', com: '#616e88', red: '#bf616a', yellow: '#ebcb8b', blue: '#81a1c1', magenta: '#b48ead', cyan: '#88c0d0' }),
  rosepine: mk('Rosé Pine', { bg: '#191724', panel: '#1f1d2e', border: '#13111e', fg: '#e0def4', muted: '#908caa', dim: '#6e6a86', line: '#21202e', sel: '#403d52', accent: '#ebbcba',
    kw: '#31748f', fn: '#ebbcba', var: '#e0def4', str: '#f6c177', num: '#c4a7e7', type: '#9ccfd8', op: '#908caa', com: '#6e6a86', red: '#eb6f92', yellow: '#f6c177', blue: '#31748f', magenta: '#c4a7e7', cyan: '#9ccfd8', green: '#9ccfd8' }),
  monokai: mk('Monokai', { bg: '#272822', panel: '#1e1f1c', border: '#171814', fg: '#f8f8f2', muted: '#a59f85', dim: '#75715e', line: '#3e3d32', sel: '#49483e', accent: '#a6e22e',
    kw: '#f92672', fn: '#a6e22e', var: '#f8f8f2', str: '#e6db74', num: '#ae81ff', type: '#66d9ef', op: '#f92672', com: '#75715e', red: '#f92672', yellow: '#e6db74', blue: '#66d9ef', magenta: '#ae81ff', cyan: '#66d9ef', green: '#a6e22e' }),
  phosphor: mk('Fósforo (CRT)', { bg: '#060b07', panel: '#040804', border: '#103018', fg: '#33ff66', muted: '#22b84a', dim: '#157a32', line: '#0b170d', sel: '#1a4d26', accent: '#33ff66',
    kw: '#7dffa0', fn: '#b5ffc8', var: '#33ff66', str: '#d4ffdc', num: '#99ff99', type: '#66ffcc', op: '#33ff66', com: '#1d8a3c', red: '#ff5f5f', yellow: '#ccff66', blue: '#66ffcc', magenta: '#99ffcc', cyan: '#66ffcc', green: '#33ff66' }),
  mono: mk('Mono', { bg: '#111111', panel: '#0b0b0b', border: '#222222', fg: '#d4d4d4', muted: '#8a8a8a', dim: '#555555', line: '#181818', sel: '#333333', accent: '#f5f5f5',
    kw: '#ffffff', fn: '#e6e6e6', var: '#bdbdbd', str: '#9a9a9a', num: '#cfcfcf', type: '#ffffff', op: '#888888', com: '#5a5a5a', red: '#ff6b6b', yellow: '#e0e0e0', blue: '#cfcfcf', magenta: '#bdbdbd', cyan: '#bdbdbd' }),
  github: mk('GitHub claro', { bg: '#ffffff', panel: '#f6f8fa', border: '#d0d7de', fg: '#24292f', muted: '#57606a', dim: '#8c959f', line: '#f6f8fa', sel: '#0969da26', accent: '#0969da',
    kw: '#cf222e', fn: '#8250df', var: '#24292f', str: '#0a3069', num: '#0550ae', type: '#953800', op: '#cf222e', com: '#6e7781', red: '#cf222e', yellow: '#9a6700', blue: '#0969da', magenta: '#8250df', cyan: '#1b7c83', green: '#116329' }, true),
  solarized: mk('Solarized claro', { bg: '#fdf6e3', panel: '#eee8d5', border: '#ddd6c1', fg: '#586e75', muted: '#657b83', dim: '#93a1a1', line: '#f5efdc', sel: '#e4ddc8', accent: '#268bd2',
    kw: '#859900', fn: '#268bd2', var: '#586e75', str: '#2aa198', num: '#d33682', type: '#b58900', op: '#859900', com: '#93a1a1', red: '#dc322f', yellow: '#b58900', blue: '#268bd2', magenta: '#d33682', cyan: '#2aa198', green: '#859900' }, true),
}

// Skin desde una paleta: tema de Monaco, variables de la ventana y colores de xterm.
function mk(nombre, c, light = false) {
  const h = x => x.slice(1)
  return {
    nombre, font: JB, light,
    monaco: {
      base: light ? 'vs' : 'vs-dark', inherit: true,
      rules: [
        { token: '', foreground: h(c.fg) }, { token: 'keyword', foreground: h(c.kw) }, { token: 'function', foreground: h(c.fn) },
        { token: 'identifier', foreground: h(c.var) }, { token: 'string', foreground: h(c.str) }, { token: 'number', foreground: h(c.num) },
        { token: 'constant', foreground: h(c.num) }, { token: 'type', foreground: h(c.type) }, { token: 'tag', foreground: h(c.kw) },
        { token: 'attribute.name', foreground: h(c.num) }, { token: 'attribute.value', foreground: h(c.str) },
        { token: 'operator', foreground: h(c.op) }, { token: 'delimiter', foreground: h(c.muted) }, { token: 'comment', foreground: h(c.com), fontStyle: 'italic' },
      ],
      colors: {
        'editor.background': c.bg, 'editorGutter.background': c.bg, 'editor.foreground': c.fg,
        'editor.lineHighlightBackground': c.line, 'editor.lineHighlightBorder': '#00000000',
        'editorLineNumber.foreground': c.dim, 'editorLineNumber.activeForeground': c.muted,
        'editorCursor.foreground': c.accent, 'editor.selectionBackground': c.sel,
        'editorWidget.background': c.panel, 'editorSuggestWidget.background': c.panel, 'editorSuggestWidget.border': c.border,
        'editorSuggestWidget.selectedBackground': c.sel, 'editorHoverWidget.background': c.panel, 'editorHoverWidget.border': c.border,
        'editorIndentGuide.background1': c.line, 'editorIndentGuide.activeBackground1': c.dim,
      },
    },
    vars: {
      '--bg': c.bg, '--ed-panel': c.panel, '--ed-border': c.border,
      '--cur-bg': `color-mix(in srgb, ${c.accent} 15%, transparent)`, '--cur-edge': c.accent, '--prev-bg': `color-mix(in srgb, ${c.str} 8%, transparent)`,
      '--glyph-cur': c.accent, '--glyph-prev': c.str,
      '--term-bg': c.panel, '--term-text': c.fg, '--term-muted': c.muted, '--term-dim': c.dim, '--term-accent': c.accent,
      '--c-str': c.str, '--c-num': c.num, '--c-fn': c.fn, '--c-kw': c.kw,
    },
    term: {
      background: c.panel, foreground: c.fg, cursor: c.accent, selectionBackground: c.sel,
      black: light ? c.fg : c.dim, red: c.red, green: c.green ?? c.str, yellow: c.yellow, blue: c.blue, magenta: c.magenta, cyan: c.cyan, white: light ? c.dim : c.fg,
      brightBlack: c.muted, brightRed: c.red, brightGreen: c.green ?? c.str, brightYellow: c.yellow, brightBlue: c.blue, brightMagenta: c.magenta, brightCyan: c.cyan, brightWhite: light ? c.muted : '#ffffff',
    },
  }
}

// Ajustes del usuario (ventana ⚙): encima de lo que define la skin.
let skinActual = 'onedark'
let ajustes = { font: '', size: 0, termSize: 13, lig: 'auto', wrap: false, minimap: false }
const FUENTES = [['', 'la de la skin'], [JB, 'JetBrains Mono'], ['"Cascadia Code", Consolas, monospace', 'Cascadia Code'],
  ['"Cascadia Mono", Consolas, monospace', 'Cascadia Mono'], ['Consolas, monospace', 'Consolas'], ['"Fira Code", Consolas, monospace', 'Fira Code'],
  ['"Courier New", monospace', 'Courier New'], ['"Segoe UI Variable", "Segoe UI", sans-serif', 'Segoe UI (no mono)']]
const fuente = () => ajustes.font || SKINS[skinActual].font

function opcionesEditor() {
  const o = { fontFamily: fuente(), fontSize: 13, lineHeight: 24, fontLigatures: true, bracketPairColorization: { enabled: true }, ...SKINS[skinActual].editor }
  if (ajustes.size) { o.fontSize = ajustes.size; o.lineHeight = Math.round(ajustes.size * 1.65) }
  if (ajustes.lig !== 'auto') o.fontLigatures = ajustes.lig === 'on'
  return { ...o, wordWrap: ajustes.wrap ? 'on' : 'off', minimap: { enabled: ajustes.minimap } }
}

function aplicar() {
  const s = SKINS[skinActual], raiz = document.documentElement.style
  for (const k of [...raiz]) if (k.startsWith('--')) raiz.removeProperty(k) // que no queden colores de la skin anterior
  Object.entries(s.vars).forEach(([k, v]) => raiz.setProperty(k, v))
  raiz.setProperty('--term-font', fuente())
  raiz.colorScheme = s.light ? 'light' : 'dark'
  for (const { term: t } of termApi.list()) { t.options.theme = s.term; t.options.fontFamily = fuente(); t.options.fontSize = ajustes.termSize }
  termApi.fit()
  monacoReady.then(m => {
    m.editor.setTheme('skin-' + skinActual)
    m.editor.getEditors().forEach(e => e.updateOptions(opcionesEditor()))
    document.fonts.load('13px ' + fuente()).then(() => m.editor.remeasureFonts())
  })
}
function aplicarSkin(id) { skinActual = id in SKINS ? id : 'onedark'; aplicar() }

// ---------- Monaco ----------
let monaco
const monacoReady = new Promise(ok => {
  require.config({ paths: { vs: new URL('vendor/monaco/vs', location.href).href } }) // absoluta: los workers no resuelven rutas relativas
  require(['vs/editor/editor.main'], () => ok(setupMonaco(window.monaco)))
})

// La gramática Python de Monaco no distingue funciones ni llamadas: la ampliamos para colorear como CodeMirror.
const RESERVADAS = ['and', 'as', 'assert', 'async', 'await', 'break', 'case', 'class', 'continue', 'def', 'del', 'elif', 'else',
  'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'match', 'nonlocal', 'not', 'or',
  'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']

async function ampliarGramatica(monaco) {
  const info = monaco.languages.getLanguages().find(l => l.id === 'python')
  const tmp = monaco.editor.createModel('', 'python')
  const { language } = await info.loader()
  await new Promise(r => setTimeout(r))
  tmp.dispose()
  const root = language.tokenizer.root.filter(r => !(Array.isArray(r) && String(r[0]) === String(/[a-zA-Z_]\w*/)))
  monaco.languages.setMonarchTokensProvider('python', {
    ...language,
    reservadas: RESERVADAS,
    tokenizer: {
      ...language.tokenizer,
      root: [
        ...root,
        [/(def)(\s+)([a-zA-Z_]\w*)/, ['keyword', 'white', 'function']],
        [/(class)(\s+)([a-zA-Z_]\w*)/, ['keyword', 'white', 'type']],
        [/(True|False|None)\b/, 'constant'],
        [/self\b/, 'type'],
        [/[a-zA-Z_]\w*(?=\s*\()/, { cases: { '@reservadas': 'keyword', '@default': 'function' } }],
        [/[a-zA-Z_]\w*/, { cases: { '@reservadas': 'keyword', '@default': 'identifier' } }],
        [/[=+\-*/%<>!&|^~]+/, 'operator'],
      ],
    },
  })
}

async function setupMonaco(m) {
  monaco = m
  for (const [id, s] of Object.entries(SKINS)) m.editor.defineTheme('skin-' + id, s.monaco)
  try { await ampliarGramatica(m) } catch (e) { console.warn('gramática Python sin ampliar:', e) }
  const K = m.languages.CompletionItemKind
  const kinds = { function: K.Function, class: K.Class, module: K.Module, keyword: K.Keyword, instance: K.Variable, statement: K.Variable, param: K.Variable, property: K.Property }
  m.languages.registerCompletionItemProvider('python', {
    triggerCharacters: ['.'],
    async provideCompletionItems(model, pos) {
      const w = model.getWordUntilPosition(pos)
      const range = { startLineNumber: pos.lineNumber, endLineNumber: pos.lineNumber, startColumn: w.startColumn, endColumn: w.endColumn }
      let items = []
      try { items = await invoke('complete', { code: model.getValue(), line: pos.lineNumber, col: pos.column - 1 }) } catch {}
      return { suggestions: items.map(([label, type]) => ({ label, kind: kinds[type] ?? K.Text, detail: type, insertText: label, range })) }
    },
  })
  m.languages.registerDocumentFormattingEditProvider('python', {
    async provideDocumentFormattingEdits(model) {
      const text = await invoke('format', { code: model.getValue() }).catch(() => null)
      return text == null ? [] : [{ range: model.getFullModelRange(), text }] // con error de sintaxis no formatea
    },
  })
  return m
}

async function lint(model) {
  if (model.isDisposed()) return
  if (model.getLanguageId() !== 'python') return monaco.editor.setModelMarkers(model, 'ruff', [])
  const v = model.getVersionId()
  let diags = []
  try { diags = await invoke('lint', { code: model.getValue() }) } catch {}
  if (model.isDisposed() || model.getVersionId() !== v) return // llegó tarde: el código ya cambió
  monaco.editor.setModelMarkers(model, 'ruff', diags.map(d => ({
    startLineNumber: d.location.row, startColumn: d.location.column,
    endLineNumber: d.end_location.row, endColumn: d.end_location.column,
    message: d.message, code: d.code ?? undefined, source: 'ruff',
    severity: !d.code || d.code === 'F821' || d.code.startsWith('E9') ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
    tags: ['F401', 'F841'].includes(d.code) ? [monaco.MarkerTag.Unnecessary] : [],
  })))
}

// ---------- archivos ----------
const docs = new Map() // id de pestaña -> { model, view }
let seq = 0
const baseName = p => p.split(/[\\/]/).pop()
const join = (a, b) => a + (a.includes('\\') ? '\\' : '/') + b
const IMG = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i
const ICON = { py: ['py', '#e5c07b'], html: ['<>', '#e06c75'], htm: ['<>', '#e06c75'], js: ['js', '#e5c07b'], mjs: ['js', '#e5c07b'], ts: ['ts', '#61afef'],
  css: ['#', '#61afef'], json: ['{}', '#d19a66'], md: ['M↓', '#56b6c2'], rs: ['rs', '#d19a66'], toml: ['⚙', '#7d8799'], txt: ['≡', '#7d8799'],
  bat: ['>', '#98c379'], ps1: ['>', '#98c379'], sh: ['>', '#98c379'], pdf: ['▤', '#e06c75'], jsonl: ['{}', '#d19a66'] }
const RUNNERS = { python: 'python', javascript: 'node' } // Ctrl+Shift+Enter: correr en la terminal
// asset:// con barras normales: así los recursos relativos del HTML (css, js, imágenes) también cargan
const assetUrl = p => T.core.convertFileSrc('').replace(/\/?$/, '/') + p.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/')

function langFor(path) {
  const name = baseName(path).toLowerCase(), ext = name.includes('.') ? '.' + name.split('.').pop() : ''
  return monaco.languages.getLanguages().find(l => l.extensions?.includes(ext) || l.filenames?.some(f => f.toLowerCase() === name))?.id ?? 'plaintext'
}

const EXAMPLES = {
  'Recursión: factorial': `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

resultado = factorial(4)
print(resultado)
`,
  'Aliasing de listas': `a = [1, 2, 3]
b = a          # mismo objeto
c = a[:]       # copia
b.append(4)
print(a, b, c)
matriz = [[0] * 2 for _ in range(2)]
matriz[0][1] = 9
`,
  'Lista enlazada': `class Nodo:
    def __init__(self, valor, siguiente=None):
        self.valor = valor
        self.siguiente = siguiente

cabeza = None
for x in [3, 2, 1]:
    cabeza = Nodo(x, cabeza)

actual = cabeza
while actual:
    print(actual.valor)
    actual = actual.siguiente
`,
  'Contar palabras': `texto = "el gato y el perro y el pez"
conteo = {}
for palabra in texto.split():
    conteo[palabra] = conteo.get(palabra, 0) + 1

top = max(conteo, key=conteo.get)
print(top, conteo[top])
`,
}

// Lo que necesitan los componentes sueltos (árbol, teclado) de la App; se rellena en cada render.
const actions = {}

// ---------- terminales: varias a la vez, una visible ----------
// cada una es su propio xterm + su propio PTY en Rust (id = gen que devuelve pty_start)
const terms = []
let curT = null, seqT = 0
const termApi = {
  started: false, cwd: null, onChange() {},
  list: () => terms, cur: () => curT,
  fit() { curT?.fitNow() },
  focus() { curT?.term.focus() },
  // ponytail: no teclea `cd` en la shell viva (podía caerle a Claude, python, vim…); la próxima terminal arranca ahí
  cd(p) { termApi.cwd = p; if (curT) { curT.root = p; termApi.onChange() } },
  async send(d) { const t = curT ?? newTerm(); await t.ready; if (!t.gen) await (t.ready = t.start()); invoke('pty_write', { id: t.gen, data: d }) },
  add() { newTerm(); setTimeout(() => termApi.focus(), 50) },
  pick(n) {
    curT = terms.find(t => t.n === n) ?? curT
    if (curT) curT.unread = false
    for (const t of terms) t.el.style.display = t === curT ? '' : 'none'
    termApi.fit(); termApi.onChange()
  },
  cycle(d) { const j = terms.indexOf(curT); if (terms.length > 1) (termApi.go ?? termApi.pick)(terms[(j + d + terms.length) % terms.length].n) },
  close(n) {
    const t = terms.find(t => t.n === n)
    if (!t) return
    if (t.gen) invoke('pty_kill', { id: t.gen })
    t.term.dispose(); t.el.remove(); terms.splice(terms.indexOf(t), 1)
    if (!terms.length) newTerm() // siempre queda una
    else if (t === curT) termApi.pick(terms.at(-1).n)
    termApi.onChange()
  },
}
const edApi = { focus() {}, format() {} }

// las terminales viven en un div propio que se cambia de panel (abajo / costado) sin reiniciar las shells
const termHost = document.createElement('div')
termHost.className = 'term'
const byGen = id => terms.find(t => t.gen === id)
const early = {} // salida que llega antes de que pty_start devuelva el id (el prompt inicial)
const inTerm = e => !!e.target?.closest?.('.term')

function newTerm() {
  const el = document.createElement('div')
  el.className = 'tsess'
  termHost.appendChild(el)
  const term = new XTerm({
    fontFamily: fuente(), fontSize: ajustes.termSize, lineHeight: 1.25, cursorBlink: true, cursorStyle: 'bar',
    theme: SKINS[skinActual].term, scrollback: 5000, allowTransparency: true,
  })
  const fit = new window.FitAddon.FitAddon()
  term.loadAddon(fit)
  term.open(el)
  const t = { n: ++seqT, gen: 0, term, el, root: termApi.cwd, tab: null, unread: false, fitNow: () => { if (el.offsetWidth) try { fit.fit() } catch {} } }
  t.start = async () => {
    try { t.gen = await invoke('pty_start', { cwd: termApi.cwd, cols: term.cols, rows: term.rows }); if (early[t.gen]) { term.write(early[t.gen]); delete early[t.gen] } }
    catch (e) { term.write(`\r\n\x1b[31m${e}\x1b[0m\r\n`) }
  }
  term.onData(d => t.gen ? invoke('pty_write', { id: t.gen, data: d }).catch(() => {}) : d === '\r' && t.start())
  term.onResize(({ cols, rows }) => t.gen && invoke('pty_resize', { id: t.gen, cols, rows }))
  term.attachCustomKeyEventHandler(e => {
    // Shift+Enter = salto de línea: se manda ESC+CR (Alt+Enter), que los agentes leen como nueva línea
    if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.altKey) { if (e.type === 'keydown' && t.gen) invoke('pty_write', { id: t.gen, data: '\x1b\r' }); return false }
    if (e.type !== 'keydown' || !e.ctrlKey) return true
    if (e.key === 'c' && term.hasSelection()) { navigator.clipboard.writeText(term.getSelection()); term.clearSelection(); return false }
    return e.key !== 'v' // Ctrl+V: que el navegador dispare el pegado normal
  })
  terms.push(t)
  termApi.pick(t.n)
  t.ready = t.start()
  return t
}

function initTerm() {
  T.event.listen('pty', e => {
    const [id, s] = e.payload, t = byGen(id)
    if (!t) { early[id] = (early[id] ?? '') + s; return }
    t.term.write(s)
    if (t !== curT && !t.unread) { t.unread = true; termApi.onChange() } // punto en su espacio: escribió mientras no mirabas
  })
  T.event.listen('pty-exit', e => { const t = byGen(e.payload); if (t) { t.gen = 0; t.term.write('\r\n\x1b[2m[proceso terminado · Enter para reiniciar]\x1b[0m\r\n') } })
  new ResizeObserver(() => termApi.fit()).observe(termHost)
  // imagen en el portapapeles y sin texto: se manda Alt+V para que el agente (Claude Code) la lea él mismo
  termHost.addEventListener('paste', e => {
    const d = e.clipboardData
    if (curT?.gen && d && !d.getData('text') && [...d.items].some(x => x.type.startsWith('image/'))) { e.preventDefault(); e.stopPropagation(); invoke('pty_write', { id: curT.gen, data: '\x1bv' }) }
  }, true)
  document.fonts.load('13px ' + fuente()).finally(() => terms.length || newTerm())
}

function Shell() {
  const el = useRef()
  useEffect(() => {
    el.current.appendChild(termHost)
    if (!termApi.started) { termApi.started = true; initTerm() } else termApi.fit()
  }, [])
  return html`<div className="term-slot" ref=${el} />`
}

// ---------- explorador ----------
const Tree = memo(function Tree({ path, depth, activePath }) {
  const [items, setItems] = useState(null)
  useEffect(() => { invoke('list_dir', { path }).then(setItems, () => setItems([])) }, [path])
  return items?.map(([name, dir]) => html`<${Node} key=${name} path=${join(path, name)} name=${name} dir=${dir} depth=${depth} activePath=${activePath} />`) ?? null
})

const Node = memo(function Node({ path, name, dir, depth, activePath }) {
  const [open, setOpen] = useState(false)
  const [ic, col] = IMG.test(name) ? ['▣', '#c678dd'] : ICON[name.split('.').pop().toLowerCase()] ?? ['·', 'var(--term-dim)']
  return html`
    <div className=${'row' + (activePath === path ? ' on' : '')} style=${{ paddingLeft: 6 + depth * 12 }} title=${path}
      tabIndex=${-1} data-dir=${dir ? (open ? 'open' : 'closed') : undefined}
      onClick=${() => dir ? setOpen(!open) : actions.openPath(path)}>
      <span className="tw">${dir ? (open ? '▾' : '▸') : ''}</span>
      ${!dir && html`<span className="ic" style=${{ color: col }}>${ic}</span>`}
      <span className="nm" style=${dir ? { color: 'var(--term-text)', fontWeight: 600 } : null}>${name}</span>
    </div>
    ${dir && open && html`<${Tree} path=${path} depth=${depth + 1} activePath=${activePath} />`}`
})

// explorador con teclado (punto 15.1): ↑↓ moverse, → abrir carpeta, ← cerrarla, Enter abrir, Esc volver al editor
function treeKeys(e) {
  const rows = [...e.currentTarget.querySelectorAll('.row')], r = e.target.closest?.('.row'), j = rows.indexOf(r)
  if (j < 0) return
  const k = e.key, st = r.dataset.dir
  if (k === 'ArrowDown' || k === 'ArrowUp') rows[Math.max(0, Math.min(rows.length - 1, j + (k === 'ArrowDown' ? 1 : -1)))].focus()
  else if (k === 'ArrowRight') st === 'closed' ? r.click() : st === 'open' && rows[j + 1]?.focus()
  else if (k === 'ArrowLeft') st === 'open' ? r.click() : rows.slice(0, j).reverse().find(x => parseFloat(x.style.paddingLeft) < parseFloat(r.style.paddingLeft))?.focus()
  else if (k === 'Enter') { r.click(); if (!st) setTimeout(() => edApi.focus(), 50) }
  else if (k === 'Escape') edApi.focus()
  else return
  e.preventDefault()
}
const focusTree = () => { const t = document.querySelector('.tree'); (t?.querySelector('.row.on') ?? t?.querySelector('.row'))?.focus() }

// Ctrl+Alt+flechas: el foco salta al panel de ese lado, por posición en pantalla (punto 15.2)
const focusPane = p => p.querySelector('.editor') ? edApi.focus() : p.querySelector('.term') ? termApi.focus()
  : p.querySelector('.tree') ? focusTree() : p.querySelector('textarea, iframe, [tabindex]')?.focus()
function focusDir(k) {
  const panes = [...document.querySelectorAll('.body .pane')].filter(p => p.offsetWidth)
  const from = document.activeElement?.closest?.('.pane') ?? panes.find(p => p.querySelector('.editor'))
  if (!from) return
  const a = from.getBoundingClientRect(), [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]
  let best, bd = Infinity
  for (const p of panes) {
    if (p === from || p.contains(from) || from.contains(p)) continue
    const b = p.getBoundingClientRect(), x = (b.left + b.right - a.left - a.right) / 2, y = (b.top + b.bottom - a.top - a.bottom) / 2
    const along = x * dx + y * dy, d = along + 2 * Math.abs(dx ? y : x) // lo más derecho en esa dirección
    if (along > 0 && d < bd) { bd = d; best = p }
  }
  if (best) focusPane(best)
}

// ---------- editor ----------
function Editor({ active, line, prevLine, err }) {
  const el = useRef(), ed = useRef(), deco = useRef(), last = useRef()
  useEffect(() => {
    const e = ed.current = monaco.editor.create(el.current, {
      model: null, theme: 'skin-' + skinActual, automaticLayout: true, ...opcionesEditor(),
      glyphMargin: true, scrollBeyondLastLine: false, wordBasedSuggestions: 'off',
      padding: { top: 10 }, tabSize: 4, smoothScrolling: true, fixedOverflowWidgets: true, renderLineHighlight: 'all',
    })
    deco.current = e.createDecorationsCollection()
    e.onDidChangeCursorPosition(ev => actions.setCursor?.(ev.position))
    edApi.focus = () => e.focus()
    edApi.format = () => e.getAction('editor.action.formatDocument')?.run()
    edApi.sel = () => e.getSelection()
    return () => e.dispose()
  }, [])
  useEffect(() => {
    const e = ed.current
    if (docs.has(last.current)) docs.get(last.current).view = e.saveViewState()
    const d = docs.get(active)
    e.setModel(d?.model ?? null)
    if (d?.view) e.restoreViewState(d.view)
    if (d) e.focus()
    last.current = active
  }, [active])
  useEffect(() => {
    const at = (n, cls, glyph) => ({ range: new monaco.Range(n, 1, n, 1), options: { isWholeLine: true, className: cls, glyphMarginClassName: glyph } })
    deco.current.set([prevLine && at(prevLine, 'ln-prev', 'gl-prev'), line && at(line, err ? 'ln-err' : 'ln-cur', 'gl-cur')].filter(Boolean))
    if (line) ed.current.revealLineInCenterIfOutsideViewport(line)
  }, [active, line, prevLine, err])
  return html`<div className="editor" ref=${el} />`
}

// ---------- visualizador ----------
function Val({ v }) {
  if ('r' in v) return html`<span data-to=${v.r} className="ref" />`
  if ('n' in v) return html`<span className="v-name">${v.n}</span>`
  return html`<span className=${/^['"]/.test(v.p) ? 'v-str' : 'v-num'}>${v.p}</span>`
}

function Obj({ id, o }) {
  const vacio = html`<div className="vacio">vacío</div>`
  let body
  if (o.k === 'seq') body = o.items.length
    ? html`<div className="cells">${o.items.map((v, j) => html`<div key=${j} className="cell"><${Val} v=${v} />${!o.t.includes('set') && html`<small>${j}</small>`}</div>`)}</div>`
    : vacio
  else if (o.k === 'dict') body = o.items.length
    ? html`<table><tbody>${o.items.map(([k, v], j) => html`<tr key=${j}><td><${Val} v=${k} /></td><td><${Val} v=${v} /></td></tr>`)}</tbody></table>`
    : vacio
  else body = html`<div className=${o.k === 'fn' ? 'v-fn' : ''}>${o.repr}</div>`
  return html`<div data-obj=${id} className="obj"><div className="t">${o.t}</div>${body}</div>`
}

// Acomoda el heap en filas: cada objeto raíz abre fila, sus hijos van a la derecha (flechas izq→der).
function layout(s) {
  const heap = Object.fromEntries(s.heap), seen = new Set(), rows = []
  const kids = o => o.k === 'seq' ? o.items : o.k === 'dict' ? o.items.flat() : []
  const visit = (v, row) => {
    if (!('r' in v) || seen.has(v.r)) return
    seen.add(v.r); row.push(v.r); kids(heap[v.r]).forEach(x => visit(x, row))
  }
  for (const f of s.frames) for (const [, v] of f.vars) { const row = []; visit(v, row); if (row.length) rows.push(row) }
  return { heap, rows }
}

function Viz({ s, prev }) {
  const box = useRef(), [paths, setPaths] = useState([])
  useLayoutEffect(() => {
    const draw = () => {
      const c = box.current.getBoundingClientRect()
      setPaths([...box.current.querySelectorAll('[data-to]')].map(el => {
        const t = box.current.querySelector(`[data-obj="${el.dataset.to}"]`)
        if (!t) return null
        const a = el.getBoundingClientRect(), b = t.getBoundingClientRect()
        const x1 = a.left + a.width / 2 - c.left, y1 = a.top + a.height / 2 - c.top
        const x2 = b.left - c.left - 2, y2 = b.top + 16 - c.top
        const dx = Math.max(40, Math.abs(x2 - x1) / 2)
        return `M${x1} ${y1} C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}`
      }).filter(Boolean))
    }
    draw()
    const ro = new ResizeObserver(draw); ro.observe(box.current)
    return () => ro.disconnect()
  }, [s])

  const { heap, rows } = layout(s)
  return html`
    <div ref=${box} className="viz">
      <section>
        <h3>Frames</h3>
        ${s.frames.map((f, j) => {
          const pf = prev?.frames.find(x => x.id === f.id), on = j === s.frames.length - 1
          return html`
            <div key=${f.id} className=${'frame' + (on ? ' on' : '')}>
              <div className="fn">${f.name}</div>
              ${f.vars.length ? html`<table><tbody>${f.vars.map(([k, v]) => {
                const chg = pf && JSON.stringify(pf.vars.find(x => x[0] === k)?.[1]) !== JSON.stringify(v)
                return html`<tr key=${k}><td className=${k.startsWith('↩') ? 'ret' : ''}>${k}</td><td className=${chg ? 'chg' : ''}><${Val} v=${v} /></td></tr>`
              })}</tbody></table>` : html`<div className="vacio">sin variables</div>`}
            </div>`
        })}
      </section>
      <section>
        <h3>Objetos</h3>
        ${rows.map((row, j) => html`<div key=${j} className="objrow">${row.map(id => html`<${Obj} key=${id} id=${id} o=${heap[id]} />`)}</div>`)}
      </section>
      <svg className="arrows">
        <defs><marker id="head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style=${{ fill: 'var(--glyph-cur)' }} /></marker></defs>
        ${paths.map((d, j) => html`<path key=${j} d=${d} fill="none" style=${{ stroke: 'var(--glyph-cur)' }} strokeWidth="1.6" strokeOpacity=".85" markerEnd="url(#head)" />`)}
      </svg>
    </div>`
}

// ---------- piezas de la ventana ----------
function Handle({ dir, onDrag }) {
  const down = e => {
    e.preventDefault()
    const t = e.currentTarget, pos = m => dir === 'v' ? m.clientX : m.clientY
    let last = pos(e)
    t.setPointerCapture(e.pointerId) // con captura, el iframe del preview no se roba el arrastre
    t.onpointermove = m => { onDrag(pos(m) - last); last = pos(m) }
    t.onpointerup = () => { t.onpointermove = null }
  }
  return html`<div className=${'handle ' + dir} onPointerDown=${down} />`
}

const Hello = ({ children }) => html`<div className="hello"><div><img src="logo.svg" /><div>${children}</div></div></div>`

// ---------- paleta: Ctrl+P pestañas, Ctrl+Shift+P comandos (o escribe ">") ----------
function Palette({ init, tabs, cmds, onClose }) {
  const [q, setQ] = useState(init), [sel, setSel] = useState(0), inp = useRef(), list = useRef()
  useEffect(() => { inp.current.focus() }, [])
  useEffect(() => { setSel(0) }, [q])
  useEffect(() => { list.current?.children[sel]?.scrollIntoView({ block: 'nearest' }) }, [sel])
  const isCmd = q.startsWith('>'), needle = (isCmd ? q.slice(1) : q).trim().toLowerCase()
  const match = s => { let j = 0; s = s.toLowerCase(); for (const ch of needle) { j = s.indexOf(ch, j); if (j < 0) return false; j++ } return true }
  const items = (isCmd ? cmds : tabs).filter(x => match(x.label + ' ' + (x.hint ?? '')))
  const pick = x => { onClose(); if (x) setTimeout(x.run) }
  const key = e => {
    const n = items.length || 1
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); setSel(s => (s + 1) % n) }
    else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) { e.preventDefault(); setSel(s => (s - 1 + n) % n) }
    else if (e.key === 'Enter') { e.preventDefault(); pick(items[sel]) }
  }
  return html`
    <div className="overlay" onMouseDown=${e => e.target === e.currentTarget && onClose()}>
      <div className="modal palette">
        <input ref=${inp} value=${q} onChange=${e => setQ(e.target.value)} onKeyDown=${key} spellCheck=${false}
          placeholder=${isCmd ? 'comando…' : 'ir a pestaña… (escribe > para comandos)'} />
        <div className="items" ref=${list}>
          ${items.map((x, j) => html`
            <div key=${x.label + j} className=${'item' + (j === sel ? ' on' : '')} onMouseMove=${() => setSel(j)} onClick=${() => pick(x)}>
              <span className="lb">${x.label}</span><span className="hint">${x.hint ?? ''}</span>
            </div>`)}
          ${!items.length && html`<div className="item"><span className="hint">nada</span></div>`}
        </div>
      </div>
    </div>`
}

// ---------- ajustes ----------
const PANEL = { term: 'terminal', io: 'entrada / salida', viz: 'visualizador' }
const Seg = ({ value, options, onChange }) => html`
  <div className="seg">${options.map(([v, l]) => html`<button key=${String(v)} className=${value === v ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}</div>`

function Ajustes({ skin, aj, dock, show, onSkin, onAj, onDock, onShow, onClose }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const color = (s, t) => '#' + (s.monaco.rules.find(r => r.token === t)?.foreground ?? s.monaco.rules.find(r => r.token === '')?.foreground ?? 'abb2bf')
  const sizes = [[0, 'skin'], ...[11, 12, 13, 14, 15, 16, 18, 20, 22].map(n => [n, String(n)])]
  return html`
    <div className="overlay" onMouseDown=${e => e.target === e.currentTarget && onClose()}>
      <div className="modal ajustes">
        <div className="head"><span className="grow">ajustes</span><button className="tb" onClick=${onClose} title="Cerrar (Esc)">×</button></div>
        <div className="aj-body">
          <h4>estilo</h4>
          <div className="skins">
            ${Object.entries(SKINS).map(([id, s]) => html`
              <button key=${id} className=${'skin' + (id === skin ? ' on' : '')} onClick=${() => onSkin(id)}
                style=${{ background: s.vars['--bg'], color: s.vars['--term-text'], borderColor: id === skin ? s.vars['--term-accent'] : s.vars['--ed-border'] }}>
                <code><span style=${{ color: color(s, 'keyword') }}>def</span> <span style=${{ color: color(s, 'function') }}>ouro</span>(<span style=${{ color: color(s, 'string') }}>"py"</span>)</code>
                <span className="nm"><i style=${{ background: s.vars['--term-accent'] }} />${s.nombre}</span>
              </button>`)}
          </div>
          <h4>editor y terminal</h4>
          <div className="aj-grid">
            <label>fuente</label>
            <select className="sel" value=${aj.font} onChange=${e => onAj({ font: e.target.value })}>${FUENTES.map(([v, l]) => html`<option key=${l} value=${v}>${l}</option>`)}</select>
            <label>tamaño del editor</label><${Seg} value=${aj.size} options=${sizes} onChange=${v => onAj({ size: v })} />
            <label>tamaño de la terminal</label><${Seg} value=${aj.termSize} options=${[11, 12, 13, 14, 15, 16, 18].map(n => [n, String(n)])} onChange=${v => onAj({ termSize: v })} />
            <label>ligaduras</label><${Seg} value=${aj.lig} options=${[['auto', 'skin'], ['on', 'sí'], ['off', 'no']]} onChange=${v => onAj({ lig: v })} />
            <label>ajuste de línea</label><${Seg} value=${aj.wrap} options=${[[false, 'no'], [true, 'sí']]} onChange=${v => onAj({ wrap: v })} />
            <label>minimapa</label><${Seg} value=${aj.minimap} options=${[[false, 'no'], [true, 'sí']]} onChange=${v => onAj({ minimap: v })} />
          </div>
          <h4>layout</h4>
          <div className="aj-grid">
            ${['term', 'io', 'viz'].map(p => html`
              <label key=${p + 'l'}>${PANEL[p]}</label>
              <${Seg} key=${p} value=${dock[p]} options=${[['bottom', 'abajo'], ['right', 'costado']]} onChange=${v => onDock(p, v)} />`)}
            <label>barra superior</label><${Seg} value=${show.title} options=${[[true, 'visible'], [false, 'oculta']]} onChange=${v => onShow('title', v)} />
            <label>explorador</label><${Seg} value=${show.exp} options=${[[true, 'visible'], [false, 'oculto']]} onChange=${v => onShow('exp', v)} />
          </div>
          <p className="hint">Ctrl+P pestañas · Ctrl+Shift+P comandos · Ctrl+Shift+B barra superior · Ctrl+B explorador · Ctrl+J / Ctrl+\\ paneles · Ctrl+K zen<br />
            Ctrl+' terminal ↔ editor · Ctrl+Shift+' pestañas del panel · Ctrl+Shift+E explorador (flechas, Enter, Esc) · Ctrl+Alt+flechas saltar de panel</p>
        </div>
      </div>
    </div>`
}

// ---------- app ----------
function App() {
  const [ready, setReady] = useState(false)
  const [tabs, setTabs] = useState([])            // [{ id, path, name, saved }]; saved = versión guardada del modelo
  const [active, setActive] = useState(null)
  const [, setTick] = useState(0)
  const [root, setRoot] = useState(null)
  const [treeKey, setTreeKey] = useState(0)
  const [stdin, setStdin] = useState('')
  const [trace, setTrace] = useState(null)        // { tab, ver, stdin, data }
  const [i, setI] = useState(0)
  const [busy, setBusy] = useState(false)
  const [skin, setSkin] = useState(skinActual)
  const [aj, setAjState] = useState(ajustes)
  const [show, setShow] = useState({ title: true, exp: true, right: true, bottom: true })
  const [sz, setSz] = useState({ exp: 230, right: 560, bottom: 220 })
  const [dock, setDock] = useState({ term: 'bottom', io: 'bottom', viz: 'right' }) // dónde vive cada panel
  const [tabSel, setTabSel] = useState({ bottom: 'term', right: 'viz' })            // pestaña visible de cada dock
  const [view, setView] = useState({ kind: 'viz' }) // panel visualizador: viz | html | img
  const [note, setNote] = useState('')
  const [zoom, setZoom] = useState(1)
  const [maxed, setMaxed] = useState(false)
  const [big, setBig] = useState(null) // panel agrandado: 'right' | 'bottom' | null
  const [, setTV] = useState(0) // re-render al abrir / cerrar / cambiar de terminal
  useEffect(() => { termApi.onChange = () => setTV(v => v + 1) }, [])
  const [cursor, setCursor] = useState(null)
  const [pal, setPal] = useState(null)            // null | texto inicial de la paleta
  const [ajOpen, setAjOpen] = useState(false)

  const S = useRef(); S.current = { tabs, active, root, stdin, busy, i, dock, tabSel }
  const flash = m => { setNote(m); clearTimeout(flash.t); flash.t = setTimeout(() => setNote(''), 4000) }
  const dirty = t => docs.get(t.id)?.model.getAlternativeVersionId() !== t.saved
  const cur = () => S.current.tabs.find(t => t.id === S.current.active)

  useEffect(() => {
    aplicar()
    Promise.all([invoke('get_prefs'), monacoReady]).then(async ([p]) => {
      if (p.ajustes) { ajustes = { ...ajustes, ...p.ajustes }; setAjState(ajustes) }
      skinActual = p.skin in SKINS ? p.skin : skinActual
      setSkin(skinActual); aplicar()
      if (p.zoom) zoomTo(p.zoom)
      if (p.root) { setRoot(p.root); termApi.cd(p.root) }
      if (p.sz) setSz(p.sz)
      if (p.show) setShow(s => ({ ...s, ...p.show }))
      if (p.dock) setDock(p.dock)
      setReady(true)
      monaco.editor.onDidChangeMarkers(() => setTick(x => x + 1))
      for (const f of p.files ?? []) await openPath(f, true)
      if (!S.current.tabs.length) newTab(Object.values(EXAMPLES)[0], null, 'scratch.py')
    })
    appWin.isMaximized().then(setMaxed)
    const uns = [
      appWin.onResized(() => { appWin.isMaximized().then(setMaxed); setTick(x => x + 1) }),
      appWin.onCloseRequested(async e => {
        if (S.current.tabs.some(dirty) && !(await dialog.ask('Hay cambios sin guardar. ¿Salir igual?', { title: 'Ouro', kind: 'warning' }))) e.preventDefault()
      }),
      webview.onDragDropEvent(async e => { // arrastra carpetas o archivos a la ventana
        if (e.payload.type !== 'drop') return
        for (const p of e.payload.paths) (await invoke('is_dir', { path: p })) ? openFolder(p) : openPath(p)
      }),
    ]
    return () => uns.forEach(u => u.then(f => f()))
  }, [])

  // recuerda pestañas abiertas y el layout
  useEffect(() => { if (ready) invoke('set_prefs', { prefs: { files: tabs.filter(t => t.path).map(t => t.path) } }) }, [tabs.map(t => t.path).join('|')])
  useEffect(() => { if (ready) { clearTimeout(App.t); App.t = setTimeout(() => invoke('set_prefs', { prefs: { sz, show, dock, ajustes: aj } }), 400) } }, [sz, show, dock, aj])

  const newTab = (text, path = null, name) => {
    const id = ++seq
    const model = monaco.editor.createModel(text, path ? langFor(path) : 'python')
    let t
    model.onDidChangeContent(() => { setTick(x => x + 1); clearTimeout(t); t = setTimeout(() => lint(model), 300) })
    lint(model)
    docs.set(id, { model, view: null })
    const tab = { id, path, name: name ?? baseName(path), saved: model.getAlternativeVersionId() }
    S.current.tabs = [...S.current.tabs, tab]
    setTabs(ts => [...ts, tab]); setActive(id)
    return id
  }

  // muestra un panel (abre su dock y elige su pestaña)
  const reveal = p => { const d = S.current.dock[p]; setShow(s => ({ ...s, [d]: true })); setTabSel(t => ({ ...t, [d]: p })) }
  const move = (p, to) => {
    to ??= S.current.dock[p] === 'bottom' ? 'right' : 'bottom'
    setDock(d => ({ ...d, [p]: to })); setShow(s => ({ ...s, [to]: true })); setTabSel(t => ({ ...t, [to]: p }))
    S.current.dock = { ...S.current.dock, [p]: to }
  }

  const openPath = async (path, quiet) => {
    if (IMG.test(path) && !/\.svg$/i.test(path)) { setView({ kind: 'img', path, k: Date.now() }); reveal('viz'); return }
    setBig(null) // con un panel agrandado, el archivo no se vería (punto 15.6)
    const tab = S.current.tabs.find(t => t.path === path)
    if (tab) return setActive(tab.id)
    try { newTab(await invoke('read_file', { path }), path) }
    catch (e) { if (!quiet) flash(`${baseName(path)}: ${e}`) }
  }

  const openFile = async () => {
    const r = await dialog.open({ multiple: true, defaultPath: S.current.root ?? undefined })
    for (const p of [r ?? []].flat()) await openPath(p)
  }

  const openFolder = async p => {
    p ??= await dialog.open({ directory: true })
    if (!p) return
    p = p.length > 3 ? p.replace(/[\\/]+$/, '') : p
    setRoot(p); setTreeKey(k => k + 1); setShow(s => ({ ...s, exp: true }))
    invoke('set_prefs', { prefs: { root: p } })
    termApi.cd(p)
  }

  const closeTab = async id => {
    const tab = S.current.tabs.find(t => t.id === id)
    if (!tab) return
    if (dirty(tab) && !(await dialog.ask(`${tab.name} tiene cambios sin guardar. ¿Cerrar igual?`, { title: 'Ouro', kind: 'warning' }))) return
    const ts = S.current.tabs, idx = ts.indexOf(tab), rest = ts.filter(t => t !== tab)
    if (S.current.active === id) setActive(rest[Math.min(idx, rest.length - 1)]?.id ?? null)
    setTabs(rest)
    setTimeout(() => { docs.get(id)?.model.dispose(); docs.delete(id) }) // después de que el editor suelte el modelo
  }

  const save = async (id = S.current.active) => {
    const tab = S.current.tabs.find(t => t.id === id)
    if (!tab) return
    const { model } = docs.get(id)
    let path = tab.path
    if (!path) {
      path = await dialog.save({ defaultPath: S.current.root ? join(S.current.root, tab.name) : tab.name })
      if (!path) return
    }
    try { await invoke('write_file', { path, content: model.getValue() }) }
    catch (e) { return flash('No se pudo guardar: ' + e) }
    if (!tab.path) { monaco.editor.setModelLanguage(model, langFor(path)); setTreeKey(k => k + 1) }
    const saved = model.getAlternativeVersionId()
    setTabs(ts => ts.map(t => t.id === id ? { ...t, path, name: baseName(path), saved } : t))
    setView(r => r.kind === 'html' && r.path === path ? { ...r, k: Date.now() } : r) // recarga el preview
    flash('guardado · ' + baseName(path))
    return path
  }

  const run = async () => {
    const tab = cur()
    if (!tab) return
    const { model } = docs.get(tab.id), lang = model.getLanguageId()
    if (lang === 'html') return preview()
    if (lang !== 'python' || S.current.busy) return
    setBusy(true); setView({ kind: 'viz' }); reveal('viz')
    const ver = model.getVersionId(), input = S.current.stdin
    let data
    try { data = await invoke('trace', { code: model.getValue(), stdin: input }) }
    catch (e) { data = { steps: [], error: String(e), out: '' } }
    setTrace({ tab: tab.id, ver, stdin: input, data }); setI(0); setBusy(false)
    if (data.out && S.current.dock.io !== S.current.dock.viz) reveal('io')
  }

  const preview = async () => {
    const tab = cur()
    if (!tab || !/\.(html?|svg)$/i.test(tab.path ?? tab.name)) return
    const path = !tab.path || dirty(tab) ? await save(tab.id) : tab.path
    if (path) { setView({ kind: 'html', path, k: Date.now() }); reveal('viz') }
  }

  const runTerm = async () => {
    const tab = cur()
    const r = tab && RUNNERS[docs.get(tab.id).model.getLanguageId()]
    if (!r) return
    const path = !tab.path || dirty(tab) ? await save(tab.id) : tab.path
    if (!path) return
    reveal('term'); termApi.send(`${r} "${path}"\r`); setTimeout(() => termApi.focus(), 50)
  }

  const zoomTo = z => { z = Math.min(3, Math.max(0.5, Math.round(z * 10) / 10)); setZoom(z); webview.setZoom(z); invoke('set_prefs', { prefs: { zoom: z } }) }
  const cambiarSkin = id => { setSkin(id); aplicarSkin(id); invoke('set_prefs', { prefs: { skin: id } }) }
  const setAj = p => { ajustes = { ...ajustes, ...p }; setAjState(ajustes); aplicar() }
  const toggle = k => setShow(s => ({ ...s, [k]: !s[k] }))
  const zen = () => setShow(s => s.zen ? { ...s.zen, zen: null } : { title: false, exp: false, bottom: false, right: false, zen: { ...s, zen: null } })
  const resize = (k, d, min, max) => setSz(s => ({ ...s, [k]: Math.min(max, Math.max(min, Math.min(s[k], { exp: wExp, right: wRight, bottom: hBottom }[k]) + d)) }))
  const pickExample = e => { const k = e.target.value; e.target.value = ''; if (k) newTab(EXAMPLES[k], null, k.split(':')[0].toLowerCase().replace(/\s+/g, '_') + '.py') }
  const focusTerm = () => { reveal('term'); setTimeout(() => termApi.focus(), 50) }
  // espacios (variante B): cada terminal es un espacio con su carpeta y su último archivo
  const pickWs = n => {
    const from = termApi.cur(), to = termApi.list().find(t => t.n === n)
    if (!to) return
    if (from && from !== to) from.tab = S.current.active
    termApi.pick(n)
    if (to.root && to.root !== S.current.root) { setRoot(to.root); setTreeKey(k => k + 1) }
    if (to.tab && S.current.tabs.some(t => t.id === to.tab)) setActive(to.tab)
    focusTerm()
  }
  termApi.go = pickWs
  const newWs = async () => {
    let p = await dialog.open({ directory: true })
    if (!p) return
    p = p.length > 3 ? p.replace(/[\\/]+$/, '') : p
    const from = termApi.cur()
    if (from) from.tab = S.current.active
    setRoot(p); setTreeKey(k => k + 1); termApi.cwd = p
    reveal('term'); termApi.add()
  }
  // Ctrl+` (o Ctrl+ñ): terminal ↔ editor (si la terminal estaba agrandada, vuelve el layout normal)
  const swapFocus = () => document.activeElement?.closest?.('.term') ? (setBig(null), setTimeout(() => edApi.focus(), 50)) : focusTerm()
  // Ctrl+Shift+': siguiente pestaña del panel donde está el foco (o el de la terminal), y le da el foco
  const nextPanelTab = () => {
    const d = document.activeElement?.closest?.('.dock')?.dataset.d ?? S.current.dock.term
    const ps = Object.keys(PANEL).filter(p => S.current.dock[p] === d), sel = S.current.tabSel[d]
    const next = ps[(Math.max(0, ps.indexOf(sel)) + 1) % ps.length]
    setShow(s => ({ ...s, [d]: true })); setTabSel(t => ({ ...t, [d]: next }))
    setTimeout(() => { const p = document.querySelector(`.dock[data-d="${d}"]`); p && focusPane(p) }, 50)
  }
  // manda `ruta:línea` (o `ruta:a-b` con selección) a la terminal activa, sin Enter (punto 9)
  const sendRef = () => {
    const tab = cur(), r = edApi.sel?.()
    if (!tab?.path || !r) return flash('guarda el archivo primero')
    const base = (termApi.cur()?.root ?? S.current.root ?? '').replace(/[\\/]+$/, '')
    let p = tab.path
    if (base && p.toLowerCase().startsWith(base.toLowerCase()) && /[\\/]/.test(p[base.length])) p = p.slice(base.length + 1)
    const a = r.startLineNumber, b = r.endLineNumber - (r.endColumn === 1 && r.endLineNumber > a ? 1 : 0)
    reveal('term'); termApi.send(`${p}:${a === b ? a : `${a}-${b}`} `); setTimeout(() => termApi.focus(), 50)
  }

  // ---------- estado derivado ----------
  const tab = tabs.find(t => t.id === active), model = tab && docs.get(tab.id)?.model
  const lang = model?.getLanguageId()
  const valid = trace && model && trace.tab === active && model.getVersionId() === trace.ver && trace.stdin === stdin
  const td = valid ? trace.data : null
  const steps = td?.steps ?? [], last = steps.length - 1
  const s = steps[i], prev = steps[i - 1]
  const go = n => setI(Math.max(0, Math.min(last, n)))
  const err = td && (s?.err || ((i === last || !steps.length) && td.error))
  const out = td ? (s && i < last ? td.out.slice(0, s.out) : td.out) : ''
  const marks = model ? monaco.editor.getModelMarkers({ resource: model.uri }) : []
  const nErr = marks.filter(m => m.severity === 8).length, nWarn = marks.length - nErr
  const canPreview = /\.(html?|svg)$/i.test(tab?.path ?? tab?.name ?? '')

  const paletteTabs = [
    ...tabs.map(t => ({ label: t.name + (dirty(t) ? ' ●' : ''), hint: t.path ?? 'sin guardar', run: () => { setBig(null); setActive(t.id); setTimeout(() => edApi.focus(), 30) } })),
    { label: '› explorador', hint: 'Ctrl+Shift+E', run: () => { setShow(s => ({ ...s, exp: true })); setTimeout(focusTree, 50) } },
    { label: '› terminal', hint: 'escribir en la shell', run: focusTerm },
    { label: '› entrada / salida', hint: 'datos para input()', run: () => { reveal('io'); setTimeout(() => document.querySelector('.io textarea')?.focus(), 50) } },
  ]
  const cmds = [
    ['Ajustes · estilo, fuente, layout', 'Ctrl+,', () => setAjOpen(true)],
    ['Alternar barra superior', 'Ctrl+Shift+B', () => toggle('title')],
    ['Alternar explorador', 'Ctrl+B', () => toggle('exp')],
    ['Alternar panel de abajo', 'Ctrl+J', () => toggle('bottom')],
    ['Alternar panel del costado', 'Ctrl+\\', () => toggle('right')],
    ['Modo zen (solo el editor)', 'Ctrl+K', zen],
    ...Object.keys(PANEL).map(p => [`Mover ${PANEL[p]} ${dock[p] === 'bottom' ? 'al costado' : 'abajo'}`, '', () => move(p)]),
    ['Terminal ↔ editor', "Ctrl+'", swapFocus],
    ['Siguiente pestaña del panel', "Ctrl+Shift+'", nextPanelTab],
    ['Explorador con teclado', 'Ctrl+Shift+E', () => { setShow(s => ({ ...s, exp: true })); setTimeout(focusTree, 50) }],
    ['Mandar ruta:línea a la terminal', '', sendRef],
    ['Git log (terminal nueva)', '', () => { reveal('term'); termApi.add(); termApi.send('git log --graph --oneline --all --decorate\r') }],
    ['Nuevo espacio (elegir carpeta)', '', newWs],
    ['Nueva terminal en esta carpeta', 'Ctrl+Shift+T', () => { reveal('term'); termApi.add() }],
    ['Agrandar / restaurar el panel de la terminal', 'Ctrl+Shift+M', () => setBig(b => b ? null : dock.term)],
    ['Visualizar / preview', 'Ctrl+Enter', run],
    ['Correr en la terminal', 'Ctrl+Shift+Enter', runTerm],
    ['Abrir archivo', 'Ctrl+O', openFile],
    ['Abrir carpeta', 'Ctrl+Shift+O', () => openFolder()],
    ['Guardar', 'Ctrl+S', () => save()],
    ['Cerrar pestaña', 'Ctrl+W', () => closeTab(active)],
    ['Formatear documento', 'Shift+Alt+F', () => edApi.format()],
    ...Object.entries(SKINS).map(([id, k]) => [`Estilo: ${k.nombre}`, id === skin ? 'actual' : '', () => cambiarSkin(id)]),
    ['Zoom 100 %', 'Ctrl+0', () => zoomTo(1)],
  ].map(([label, hint, run]) => ({ label, hint, run }))

  Object.assign(actions, {
    openPath, openFile, openFolder, save: () => save(), run, runTerm, preview, closeTab, active, setCursor,
    toggle, go, i, zen, focusTerm, move, zoomBy: k => zoomTo(k === '0' ? 1 : zoom + (k === '-' ? -0.1 : 0.1)),
    palette: init => setPal(p => p === null ? init : (p.startsWith('>') === init.startsWith('>') ? null : init)),
    settings: () => setAjOpen(o => !o),
    bigToggle: () => setBig(b => b ? null : dock.term), swapFocus, pickWs, nextPanelTab,
    explorer: () => { setShow(s => ({ ...s, exp: true })); setTimeout(focusTree, 50) },
    cycle: d => { const ts = S.current.tabs, j = ts.findIndex(t => t.id === S.current.active); if (ts.length) setActive(ts[(j + d + ts.length) % ts.length].id) },
  })

  // ---------- teclado (captura: antes que Monaco y xterm) ----------
  useEffect(() => {
    const k = e => {
      const c = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), A = actions
      let f
      if (c && key === 'enter') f = e.shiftKey ? A.runTerm : A.run
      else if (c && key === 'p') f = () => A.palette(e.shiftKey ? '>' : '')
      else if (e.key === 'F1') f = () => A.palette('>')
      else if (c && key === ',') f = A.settings
      else if (c && !e.shiftKey && key === 's') f = A.save
      else if (c && key === 'o') f = e.shiftKey ? () => A.openFolder() : A.openFile
      else if (c && key === 'w') f = () => A.closeTab(A.active)
      else if (c && key === 'tab') f = inTerm(e) ? () => termApi.cycle(e.shiftKey ? -1 : 1) : () => A.cycle(e.shiftKey ? -1 : 1)
      else if (c && e.shiftKey && key === 't') f = () => { reveal('term'); termApi.add() }
      else if (e.altKey && !c && !e.shiftKey && /^Digit[1-9]$/.test(e.code)) f = () => { const t = termApi.list()[+e.code.slice(5) - 1]; if (t) A.pickWs(t.n) }
      else if (c && key === 'b') f = () => A.toggle(e.shiftKey ? 'title' : 'exp')
      else if (c && !e.shiftKey && key === 'j') f = () => A.toggle('bottom')
      else if (c && !e.shiftKey && key === 'k') f = A.zen
      else if (c && e.shiftKey && key === 'm') f = A.bigToggle
      else if (c && (key === '\\' || e.code === 'Backslash')) f = () => A.toggle('right')
      else if (c && (e.code === 'Backquote' || key === 'ñ')) f = A.swapFocus
      else if (c && !e.altKey && e.code === 'Quote') f = e.shiftKey ? A.nextPanelTab : A.swapFocus // teclado 60% inglés: sin ` suelta
      else if (c && e.shiftKey && key === 'e') f = A.explorer
      else if (c && e.altKey && /^Arrow/.test(e.key)) f = () => focusDir(e.key)
      else if (c && e.shiftKey && key === 'v') f = A.preview
      else if (c && !e.altKey && ['+', '=', '-', '0'].includes(e.key)) f = () => A.zoomBy(e.key)
      else if (e.key === 'F10') f = () => A.go(A.i + (e.shiftKey ? -1 : 1))
      else if (!c && !e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest?.('.editor, .term, .tree, textarea, input, select, .overlay'))
        f = () => A.go(A.i + (e.key === 'ArrowRight' ? 1 : -1))
      if (!f) return
      e.preventDefault(); e.stopPropagation(); f()
    }
    addEventListener('keydown', k, true)
    return () => removeEventListener('keydown', k, true)
  }, [])

  // ---------- paneles movibles: cada uno vive abajo o al costado ----------
  const panelsIn = d => Object.keys(PANEL).filter(p => dock[p] === d)
  const label = p => p === 'viz' && view.kind !== 'viz' ? `${view.kind === 'img' ? 'imagen' : 'preview'} · ${baseName(view.path)}` : p === 'io' && out ? 'entrada / salida •' : PANEL[p]

  const panelBody = (p, d) => {
    if (p === 'term') return html`<${Shell} key="term" />`
    if (p === 'io') return html`
      <div className=${'io' + (d === 'right' ? ' col' : '')}>
        <div><label><i className=${stdin ? 'on' : ''} />entrada · input()</label>
          <textarea value=${stdin} onChange=${e => setStdin(e.target.value)} spellCheck=${false} placeholder="datos para input(), uno por línea" /></div>
        <div><label><i className=${out ? 'on' : ''} />salida</label>
          <pre>${out || html`<span className="dim">${td ? '(sin salida)' : 'Ctrl+Enter para visualizar'}</span>`}</pre></div>
      </div>`
    return html`
      <div className="right-body" tabIndex=${-1}>
        ${view.kind === 'html' ? html`<iframe key=${view.k} className="preview" src=${assetUrl(view.path) + '?t=' + view.k} sandbox="allow-scripts allow-forms allow-modals allow-popups" />`
          : view.kind === 'img' ? html`<div className="imgv"><img src=${assetUrl(view.path)} /></div>`
          : s ? html`<${Viz} s=${s} prev=${prev} />`
          : html`<${Hello}>${lang === 'python' ? html`<kbd>Ctrl+Enter</kbd> para ver tu código paso a paso<br /><span style=${{ color: 'var(--term-dim)' }}>← → o F10 para moverte entre pasos</span>`
              : canPreview ? html`<kbd>Ctrl+Enter</kbd> para ver este HTML aquí` : 'abre un .py para visualizarlo'}</${Hello}>`}
      </div>`
  }

  const renderDock = d => {
    const ps = panelsIn(d), sel = ps.includes(tabSel[d]) ? tabSel[d] : ps[0]
    return html`
      <div className="pane dock" data-d=${d}>
        <div className="head">
          ${ps.map(p => html`<span key=${p} className=${'ht' + (p === sel ? ' on' : '')} title=${label(p)}
            onClick=${() => { setTabSel(t => ({ ...t, [d]: p })); if (p === 'term') setTimeout(() => termApi.focus(), 50) }}>${label(p)}${p === 'viz' && view.kind !== 'viz' && html`<span className="hx"
              title="Cerrar y volver al visualizador" onClick=${e => { e.stopPropagation(); setView({ kind: 'viz' }) }}>×</span>`}</span>`)}
          <span className="grow" />
          ${sel === 'viz' && view.kind === 'html' && html`<button className="tb" onClick=${() => setView(r => ({ ...r, k: Date.now() }))} title="Recargar">⟳</button>`}
          <button className="tb" onClick=${() => setBig(B ? null : d)} title=${(B ? 'Restaurar' : 'Agrandar') + ' (Ctrl+Shift+M)'}>${B ? '⤡' : '⤢'}</button>
          <button className="tb" onClick=${() => move(sel)} title=${`Mover ${PANEL[sel]} ${d === 'bottom' ? 'al costado' : 'abajo'}`}>${d === 'bottom' ? '⇥' : '⤓'}</button>
          <button className="tb" onClick=${() => toggle(d)} title=${d === 'bottom' ? 'Ocultar (Ctrl+J)' : 'Ocultar (Ctrl+\\)'}>×</button>
        </div>
        ${panelBody(sel, d)}
      </div>`
  }

  const showRight = show.right && panelsIn('right').length > 0, showBottom = show.bottom && panelsIn('bottom').length > 0
  // el editor nunca queda aplastado: los paneles ceden si la ventana es chica
  const W = innerWidth / zoom, H = innerHeight / zoom
  // ponytail: el editor solo se reserva 200px; el panel del costado crece lo que quieras (puntos 12 y 13)
  const wExp = Math.min(sz.exp, W * 0.25), wRight = Math.max(200, Math.min(sz.right, W - (show.exp ? wExp : 0) - 200))
  const hBottom = Math.max(80, Math.min(sz.bottom, H - 200))
  // agrandar: el editor se oculta con display:none (no se desmonta) y el panel ocupa todo
  const B = big === 'right' ? (showRight && 'right') : big === 'bottom' ? (showBottom && 'bottom') : null
  // el explorador convive con el panel agrandado (punto 11): Ctrl+B lo muestra sin salir de agrandar
  const showExp = show.exp
  const cols = [showExp && `${wExp}px 1px`, B === 'right' ? '1px minmax(0,1fr)' : 'minmax(0,1fr)', !B && showRight && `1px ${wRight}px`].filter(Boolean).join(' ')
  const rows = B === 'bottom' ? '1px minmax(0,1fr)' : ['minmax(0,1fr)', showBottom && `1px ${hBottom}px`].filter(Boolean).join(' ')
  const winBtns = html`
    <button className="win" onClick=${() => appWin.minimize()} title="Minimizar">─</button>
    <button className="win" onClick=${() => appWin.toggleMaximize()} title="Maximizar">${maxed ? '❐' : '□'}</button>
    <button className="win x" onClick=${() => appWin.close()} title="Cerrar">✕</button>`

  return html`
    <div className="app" style=${{ gridTemplateRows: `${show.title ? '34px ' : ''}minmax(0,1fr) 24px` }}>
      ${show.title && html`
        <header className="title" data-tauri-drag-region>
          <div className="brand"><img src="logo.svg" />ouro</div>
          <span className="sep" />
          <button className="tb" onClick=${() => openFolder()} title="Abrir carpeta (Ctrl+Shift+O)">carpeta</button>
          <button className="tb" onClick=${openFile} title="Abrir archivo (Ctrl+O)">abrir</button>
          <select className="tb" onChange=${pickExample} value="" title="Ejemplos del visualizador">
            <option value="">ejemplos ▾</option>
            ${Object.keys(EXAMPLES).map(k => html`<option key=${k} value=${k}>${k}</option>`)}
          </select>
          <button className="tb" onClick=${() => setPal('')} title="Pestañas (Ctrl+P) · comandos (Ctrl+Shift+P)">⌕ ir a…</button>
          <div className="crumbs" data-tauri-drag-region>
            ${root && html`<span>${baseName(root)}</span><span> / </span>`}<b>${tab?.name ?? ''}</b>${tab && dirty(tab) && html`<span className="dot"> ●</span>`}
          </div>
          <button className="tb run" onClick=${run} disabled=${!ready || busy || !(lang === 'python' || canPreview)} title=${canPreview ? 'Ver el HTML (Ctrl+Enter)' : 'Visualizar paso a paso (Ctrl+Enter)'}>
            ${busy ? '… trazando' : canPreview ? '▶ preview' : '▶ visualizar'} <kbd>⌃↵</kbd>
          </button>
          <button className="tb" onClick=${runTerm} disabled=${!RUNNERS[lang]} title="Ejecutar en la terminal (Ctrl+Shift+Enter)">⏵ correr</button>
          <span className="sep" />
          <button className=${'tb' + (show.exp ? ' on' : '')} onClick=${() => toggle('exp')} title="Explorador (Ctrl+B)">◧</button>
          <button className=${'tb' + (show.bottom ? ' on' : '')} onClick=${() => toggle('bottom')} title="Panel de abajo (Ctrl+J)">⬓</button>
          <button className=${'tb' + (show.right ? ' on' : '')} onClick=${() => toggle('right')} title="Panel del costado (Ctrl+\\)">◨</button>
          <button className="tb" onClick=${() => setAjOpen(true)} title="Ajustes (Ctrl+,)">⚙</button>
          <span className="sep" />
          ${winBtns}
        </header>`}

      <div className="body" style=${{ gridTemplateColumns: cols }}>
        ${showExp && html`
          <aside className="pane side">
            <div className="head"><span className="grow">${root ? baseName(root) : 'explorador'}</span>
              <button className="tb" onClick=${() => openFolder()} title="Abrir carpeta">⊕</button>
              ${root && html`<button className="tb" onClick=${() => setTreeKey(k => k + 1)} title="Refrescar">⟳</button>`}
              <button className="tb" onClick=${() => toggle('exp')} title="Ocultar (Ctrl+B)">×</button>
            </div>
            <div className="tree" onKeyDown=${treeKeys}>
              ${root ? html`<${Tree} key=${treeKey} path=${root} depth=${0} activePath=${tab?.path} />`
                : html`<div className="empty">sin carpeta abierta<br />
                    <button className="tb" onClick=${() => openFolder()}>› abrir carpeta</button><br />
                    <span style=${{ color: 'var(--term-dim)' }}>o arrástrala a la ventana</span></div>`}
            </div>
          </aside>
          <${Handle} dir="v" onDrag=${d => resize('exp', d, 140, 600)} />`}

        <div className="center" style=${{ gridTemplateRows: rows, display: B === 'right' ? 'none' : undefined }}>
          <div className="pane" style=${{ display: B === 'bottom' ? 'none' : undefined }}>
            <div className="tabs">
              ${tabs.map(t => html`
                <div key=${t.id} className=${'tab' + (t.id === active ? ' on' : '')} onClick=${() => setActive(t.id)} onAuxClick=${e => e.button === 1 && closeTab(t.id)} title=${t.path ?? 'sin guardar'}>
                  ${t.name}
                  <button className=${'x' + (dirty(t) ? ' dirty' : '')} onClick=${e => { e.stopPropagation(); closeTab(t.id) }}>${dirty(t) ? '●' : '×'}</button>
                </div>`)}
            </div>
            <div style=${{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
              ${ready && html`<${Editor} active=${active} line=${s?.line} prevLine=${prev?.line} err=${!!err} />`}
              ${ready && !tab && html`<div style=${{ position: 'absolute', inset: 0, background: 'var(--bg)' }}><${Hello}>
                <kbd>Ctrl+O</kbd> abrir archivo · <kbd>Ctrl+Shift+O</kbd> abrir carpeta<br /><kbd>Ctrl+Shift+P</kbd> comandos · <kbd>Ctrl+,</kbd> ajustes</${Hello}></div>`}
            </div>
            ${steps.length > 0 && html`
              <div className="stepper">
                <button className="tb" onClick=${() => go(0)} disabled=${!i} title="Inicio">⏮</button>
                <button className="tb" onClick=${() => go(i - 1)} disabled=${!i} title="Atrás (← / Shift+F10)">◀</button>
                <input type="range" min=${0} max=${last} value=${i} onChange=${e => go(+e.target.value)} aria-label="Paso" />
                <button className="tb" onClick=${() => go(i + 1)} disabled=${i === last} title="Adelante (→ / F10)">▶</button>
                <button className="tb" onClick=${() => go(last)} disabled=${i === last} title="Final">⏭</button>
                <span className="n">paso <b>${i + 1}</b>/${steps.length}</span>
                ${s.event === 'return' && html`<span style=${{ color: 'var(--c-kw, #c678dd)' }}>↩ ${s.frames.at(-1).name}</span>`}
                <span style=${{ color: 'var(--glyph-prev)' }} title="recién ejecutada">➜</span><span style=${{ color: 'var(--glyph-cur)' }} title="siguiente">➜</span>
              </div>`}
            ${err && html`<div className="err">${err}</div>`}
          </div>
          ${showBottom && html`<${Handle} dir="h" onDrag=${d => resize('bottom', -d, 80, 900)} />`}
          ${showBottom && ready && renderDock('bottom')}
        </div>

        ${showRight && B !== 'bottom' && html`
          <${Handle} dir="v" onDrag=${d => resize('right', -d, 260, 1600)} />
          ${ready && renderDock('right')}`}
      </div>

      <footer className="status" data-tauri-drag-region=${show.title ? undefined : true}>
        <span className="acc">●</span>
        ${!show.title && html`<button className="tb" onClick=${() => toggle('title')} title="Mostrar barra superior (Ctrl+Shift+B)">ouro</button>`}
        <span className="ws">
          ${termApi.list().map((t, i) => html`
            <span key=${'w' + t.n} className=${'wsl' + (t === termApi.cur() ? ' on' : '')}>
              <button className="wsb" onClick=${() => pickWs(t.n)} title=${`Alt+${i + 1} · ${t.root ?? 'sin carpeta'}`}>
                <b>${i + 1}</b>${t.unread && html`<i className="unr" title="escribió mientras no mirabas" />`}${t.root ? baseName(t.root) : 'terminal'}
              </button>
              <button className="x" onClick=${() => termApi.close(t.n)} title="Cerrar espacio (mata su terminal)">×</button>
            </span>`)}
          <button className="tb" onClick=${newWs} title="Nuevo espacio: elegir carpeta">+</button>
        </span>
        <span className="grow">${note || tab?.path || (tab ? 'sin guardar' : 'listo')}</span>
        ${steps.length > 0 && html`<span className="acc">paso ${i + 1}/${steps.length}</span>`}
        ${lang === 'python' && html`<span style=${{ color: nErr ? '#e06c75' : nWarn ? '#e5c07b' : 'var(--term-dim)' }} title="Lint (ruff) · F8 siguiente">✕ ${nErr}  ⚠ ${nWarn}</span>`}
        ${cursor && tab && html`<span>Ln ${cursor.lineNumber}, Col ${cursor.column}</span>`}
        ${lang && html`<span>${lang}</span>`}
        <button className="tb" onClick=${() => setPal('>')} title="Comandos (Ctrl+Shift+P)">⌘ comandos</button>
        <button className="tb" onClick=${() => setAjOpen(true)} title="Ajustes (Ctrl+,)">◐ ${SKINS[skin].nombre}</button>
        <button className="tb" onClick=${() => zoomTo(1)} title="Zoom (Ctrl + / - / 0)">${Math.round(zoom * 100)}%</button>
        ${!show.title && winBtns}
      </footer>

      ${pal !== null && html`<${Palette} key=${pal} init=${pal} tabs=${paletteTabs} cmds=${cmds} onClose=${() => setPal(null)} />`}
      ${ajOpen && html`<${Ajustes} skin=${skin} aj=${aj} dock=${dock} show=${show} onSkin=${cambiarSkin} onAj=${setAj}
        onDock=${move} onShow=${(k, v) => setShow(s => ({ ...s, [k]: v }))} onClose=${() => setAjOpen(false)} />`}
    </div>`
}

// Monaco rechaza promesas con 'Canceled' al cambiar de modelo: es ruido, no error
addEventListener('unhandledrejection', e => { if (e.reason?.name === 'Canceled') e.preventDefault() })

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`)
