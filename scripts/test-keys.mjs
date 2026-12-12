// Prueba la tabla de teclas de ui/app.js (sin navegador): node scripts/test-keys.mjs
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const src = readFileSync(new URL('../ui/app.js', import.meta.url), 'utf8')
const a = src.indexOf('// ---------- teclas (punto 15)'), b = src.indexOf('// teclas que, llegando desde una ventana despegada')
const api = new Function(src.slice(a, b) + '; return { matchKey, comboFromEvent, normCombo, setOver: o => { keyOver = o; keyMap = null } }')()
const ev = (code, key, m = '') => ({ code, key, ctrlKey: m.includes('c'), altKey: m.includes('a'), shiftKey: m.includes('s'), metaKey: false })
const cases = [
  [ev('KeyP', 'p', 'c'), 'tabs'], [ev('KeyP', 'P', 'cs'), 'cmds'], [ev('F1', 'F1'), 'cmds'],
  [ev('Enter', 'Enter', 'c'), 'run'], [ev('Enter', 'Enter', 'cs'), 'runTerm'],
  [ev('Backquote', '`', 'c'), 'swap'], [ev('Semicolon', 'ñ', 'c'), 'swap'],          // US ` · latino ñ
  [ev('Backquote', 'Dead', 'c'), 'swap'], [ev('Quote', "'", 'c'), 'swap'], [ev('Quote', '"', 'cs'), 'panelTab'],
  [ev('BracketRight', '+', 'c'), 'zoomIn'], [ev('Equal', '=', 'c'), 'zoomIn'], [ev('Equal', '+', 'cs'), 'zoomIn'],
  [ev('Slash', '-', 'c'), 'zoomOut'], [ev('Minus', '-', 'c'), 'zoomOut'], [ev('Digit0', '0', 'c'), 'zoom0'],
  [ev('Digit3', '3', 'a'), 'ws3'], [ev('ArrowLeft', 'ArrowLeft', 'ca'), 'left'], [ev('F10', 'F10', 's'), 'stepP'],
  [ev('Tab', 'Tab', 'c'), 'next'], [ev('Tab', 'Tab', 'cs'), 'prev'], [ev('Backslash', '\\', 'c'), 'right'],
  [ev('KeyG', 'G', 'cs'), 'mosaic'], [ev('KeyD', 'D', 'cs'), 'detach'],
  [ev('KeyP', 'p'), undefined], [ev('KeyS', 's', 'ca'), undefined], [ev('Digit2', '@', 'ca'), undefined], // AltGr no dispara
]
for (const [e, want] of cases) assert.equal(api.matchKey(e), want, JSON.stringify(e))
assert.equal(api.comboFromEvent(ev('KeyT', 'T', 'cs')), 'Ctrl+Shift+T')
assert.equal(api.comboFromEvent(ev('ShiftLeft', 'Shift', 's')), null)
assert.equal(api.normCombo('Shift+Ctrl++'), api.normCombo('Ctrl+Shift++'))
api.setOver({ newTerm: 'Ctrl+Alt+N', tabs: '' })                 // cambios del usuario
assert.equal(api.matchKey(ev('KeyN', 'n', 'ca')), 'newTerm')
assert.equal(api.matchKey(ev('KeyT', 'T', 'cs')), undefined)
assert.equal(api.matchKey(ev('KeyP', 'p', 'c')), undefined)
api.setOver({ zen: 'Ctrl+S' })                                     // choque: gana la del usuario
assert.equal(api.matchKey(ev('KeyS', 's', 'c')), 'zen')
console.log(`teclas ok · ${cases.length + 9} casos`)
