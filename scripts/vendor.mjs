// Copia las librerías de node_modules a ui/vendor (todo local, sin CDN ni bundler).
import { cpSync } from 'node:fs'
const N = 'node_modules/', V = 'ui/vendor/'
for (const [from, to] of [
  ['react/umd/react.production.min.js', 'react.js'],
  ['react-dom/umd/react-dom.production.min.js', 'react-dom.js'],
  ['htm/dist/htm.umd.js', 'htm.js'],
  ['@xterm/xterm/lib/xterm.js', 'xterm.js'],
  ['@xterm/xterm/css/xterm.css', 'xterm.css'],
  ['@xterm/addon-fit/lib/addon-fit.js', 'addon-fit.js'],
  ['@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', 'jetbrains-mono.woff2'],
  ['monaco-editor/min/vs', 'monaco/vs'],
]) cpSync(N + from, V + to, { recursive: true })
console.log('vendor listo')
