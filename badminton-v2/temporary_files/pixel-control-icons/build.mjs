// Run from badminton-v2: node temporary_files/pixel-control-icons/build.mjs
import { readFileSync, writeFileSync } from 'fs'
import { createRequire } from 'module'
import { ICONS, USE } from './icons.mjs'
const require = createRequire(process.cwd() + '/package.json'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server'), lucide = require('lucide-react')
const font = readFileSync('src/assets/fonts/tayo-pixel.ttf', 'base64')
for (const [n, r] of Object.entries(ICONS)) if (r.length !== 10 || r.some((l) => l.length !== 10)) throw new Error(n + ' is not 10 x 10')
const pixel = (rows, z) => `<svg width="${10 * z}" height="${10 * z}" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${rows.map((l, y) => [...l].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')}"/></svg>`
const now = (n, s) => renderToStaticMarkup(React.createElement(lucide[n], { size: s, 'aria-hidden': true }))
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Control icons in pixel art</title><style>
@font-face{font-family:Tayo;src:url(data:font/ttf;base64,${font})}*{box-sizing:border-box}body{margin:0;background:#FAF7FB;color:#1B1220;font:12px/1.6 Tayo,monospace}main{max-width:480px;margin:auto;padding:16px 12px 110px}h1{font:400 24px/1.2 Tayo;margin:0 0 8px}p{margin:0 0 14px;color:#6B5F73}
table{width:100%;border-collapse:collapse;background:#fff;border:2px solid #29131A}th{font-weight:400;color:#6B5F73;text-align:center;padding:8px 4px;border-bottom:2px solid #29131A}th:first-child,td:first-child{text-align:left;padding-left:12px}td{padding:0 4px;text-align:center;border-bottom:2px dotted #D8B4F0;height:56px}td svg{display:block;margin:auto}
button{font:inherit;min-width:64px;min-height:44px;border:2px solid #29131A;background:#fff;color:#1B1220;box-shadow:inset 0 -4px 0 #D8B4F0;cursor:pointer}button[aria-pressed=true]{background:#B3252B;color:#fff;box-shadow:inset 0 -4px 0 #572B39}button:focus-visible{outline:2px solid #6F3E87;outline-offset:2px}tr.no td:nth-child(3){opacity:.25}
#sum{position:fixed;inset:auto 0 0;background:#1B1220;color:#fff;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));user-select:text}</style></head><body><main>
<h1>Control icons</h1><p>Tap Redo on each icon that you do not like. Then send me the line at the bottom.</p>
<table><thead><tr><th>Where</th><th>Now</th><th>Pixel</th><th><span aria-label="Your choice"></span></th></tr></thead><tbody>
${Object.keys(ICONS).map((n) => `<tr data-n="${USE[n]}"><td>${USE[n]}</td><td>${now(n, 20)}</td><td>${pixel(ICONS[n], 2)}</td><td><button aria-pressed="false" aria-label="Redo ${USE[n]}">Redo</button></td></tr>`).join('\n')}
</tbody></table></main><div id="sum" role="status">All icons are OK</div><script>
document.querySelector('tbody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);b.closest('tr').classList.toggle('no',on);const l=[...document.querySelectorAll('tr.no')].map(r=>r.dataset.n);document.getElementById('sum').textContent=l.length?'Redo: '+l.join(', '):'All icons are OK'})
</script></body></html>`
writeFileSync('temporary_files/pixel-control-icons.html', html)
console.log(Object.keys(ICONS).length + ' icons, ' + Math.round(html.length / 1024) + ' KB')
