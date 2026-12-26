// Run from badminton-v2: node temporary_files/pixel-share/build.mjs
import { readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { build } from 'esbuild'
const b64 = (f) => readFileSync(f, 'base64'), A = 'src/assets/', png = (f) => 'data:image/png;base64,' + b64(A + f)
const art = { home: png('nav/home.png'), rabbits: png('rabbit-faces.png'), 'gray-ready': png('home-strip/gray-ready.png'), 'orange-ready': png('home-strip/orange-ready.png') }
for (const [i, n] of ['gold', 'silver', 'bronze'].entries()) art['place-' + (i + 1)] = png(`ranks/rank-${i + 1}-${n}.png`)
for (const n of ['time', 'place', 'price']) art['meta-' + n] = png(`pixel-icons/meta-${n}.png`)
for (const s of ['back', 'front']) for (const p of ['up', 'tilt', 'cheer', 'flop']) art[`crowd-${s}-${p}`] = png(`home-strip/crowd-${s}-${p}.png`)
art.pattern = 'data:image/svg+xml;base64,' + b64(A + 'background-pixel-mix.svg')
// The pictures of today come from the real code. Only the database client is replaced with an empty one.
const now = await build({
  stdin: { contents: "export * from '@/lib/sessionShareImage'; export * from '@/lib/leaderboardShareImage'; export * from '@/lib/rabbitLook'", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, minify: true, format: 'iife', globalName: 'Kit', write: false,
  plugins: [{ name: 'at', setup(b) {
    b.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: 'none', namespace: 'none' }))
    b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const supabase = {}' }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { kind: a.kind, resolveDir: resolve('src') }))
  } }],
})
const parts = { FONT: b64(A + 'fonts/tayo-pixel.ttf'), GEIST: b64('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'), ART: JSON.stringify(art), NOW: now.outputFiles[0].text.replaceAll('</script', '<\\/script') }
const html = readFileSync('temporary_files/pixel-share/page.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k])
writeFileSync('temporary_files/pixel-share-poc.html', html)
console.log(Math.round(html.length / 1024) + ' KB')
