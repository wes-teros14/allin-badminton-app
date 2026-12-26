// Run from badminton-v2: node temporary_files/pixel-site/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'fs'
import { buildSync } from 'esbuild'
import { buildFont } from './font.mjs'
const b64 = f => readFileSync(f, 'base64'), png = f => 'data:image/png;base64,' + b64(f), A = 'src/assets/', art = {}
for (const [dir, name] of [['nav', n => n], ['pixel-icons', n => n], ['home-strip', n => n], ['ranks', n => n.replace(/^rank-(\d).*/, 'place-$1')]])
  for (const f of readdirSync(A + dir)) if (f.endsWith('.png')) art[name(f.slice(0, -4))] = png(`${A}${dir}/${f}`)
art.bird = art['award-early-bird']; art.tube = art.inventory
const strip = buildSync({ entryPoints: ['src/lib/homeStrip/strip.ts'], bundle: true, minify: true, format: 'iife', globalName: 'StripKit', write: false }).outputFiles[0].text
const parts = { FONT: buildFont().toString('base64'), GEIST: b64('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'), BG: 'data:image/svg+xml;base64,' + Buffer.from(readFileSync(A + 'background-pixel-mix.svg', 'utf8').replace('<svg ', '<svg fill="#EEE5F4" ')).toString('base64'), STRIP: strip, ART: JSON.stringify(art) }
const html = readFileSync('temporary_files/pixel-site/page.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k])
writeFileSync('temporary_files/pixel-site-poc.html', html); console.log((html.length / 1024).toFixed(0) + ' KB')
