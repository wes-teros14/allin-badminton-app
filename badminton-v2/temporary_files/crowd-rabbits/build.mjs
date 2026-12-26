// Run from badminton-v2: node temporary_files/crowd-rabbits/build.mjs OUT_DIR
// The strip and the image come from the real code. Only the crowd lines read `CROWD`.
import { readFileSync, readdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { build } from 'esbuild'
import { chromium } from '@playwright/test'
const HERE = 'temporary_files/crowd-rabbits/', A = 'src/assets/', b64 = (f) => readFileSync(f, 'base64'), png = (f) => 'data:image/png;base64,' + b64(A + f), out = process.argv[2]
const swap = (s, pairs) => pairs.reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error('match: ' + a); return t.replace(a, () => b) }, s)
const bundle = async (contents, globalName) => (await build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, minify: true, format: 'iife', globalName, write: false, loader: { '.png': 'dataurl' },
  plugins: [{ name: 'at', setup(b) {
    b.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: 'none', namespace: 'none' }))
    b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const supabase = { from: () => ({ select: async () => ({ data: [], error: null }) }) }' }))
    b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { kind: a.kind, resolveDir: resolve('src') }))
    b.onLoad({ filter: /homeStrip[\\/]strip\.ts$/ }, (a) => ({ loader: 'ts', contents: swap(readFileSync(a.path, 'utf8'), [
      ['half(x - 7.5), half(base - up), 15, 18)', 'half(x - CROWD.w / 4), half(base - up), CROWD.w / 2, CROWD.h / 2)'],
      ["row('back', 12.5, 1, 20.5, 1.5, 2)", "row('back', CROWD.gapB, 1, CROWD.topB, 1.5, 2)"], ["row('front', 14.5, 7, 21.5, 3, 0)", "row('front', CROWD.gapF, 7, CROWD.topF, 3, 0)"]]) }))
    b.onLoad({ filter: /hallShareImage\.ts$/ }, (a) => ({ loader: 'ts', contents: swap(readFileSync(a.path, 'utf8'), [
      ['x += 81) picture(', 'x += CROWD.stepB) picture('], ['x, floor - 150, 3)', 'x, floor - CROWD.imgB, 3)'], ['x += 87) picture(', 'x += CROWD.stepF) picture('], ['x, floor - 108, 3)', 'x, floor - CROWD.imgF, 3)'],
      ['const img = art[name], w', "const img = (CROWD.sprites[name.replace(/^(front|back)([A-Z])/, (_, r, p) => `crowd-${r}-${p.toLowerCase()}`)] ?? art[name]) as HTMLImageElement, w"]]) }))
  } }] })).outputFiles[0].text.replaceAll('</script', '<\\/script')
const strip = await bundle("export { createStrip } from '@/lib/homeStrip/strip'; export { H } from '@/lib/homeStrip/pen'", 'StripKit')
const hall = await bundle("export * from '@/lib/hallShareImage'; export * from '@/lib/sessionShareImage'", 'HallKit')
const art = { faces: png('rabbit-faces.png'), bird: png('pixel-icons/award-early-bird.png'), tube: png('pixel-icons/inventory.png') }
for (const f of readdirSync(A + 'home-strip')) art[f.replace('.png', '')] = png('home-strip/' + f)
for (const [i, n] of ['gold', 'silver', 'bronze'].entries()) art['place-' + (i + 1)] = png(`ranks/rank-${i + 1}-${n}.png`)
const font = `@font-face{font-family:"Tayo Pixel";src:url(data:font/ttf;base64,${b64(A + 'fonts/tayo-pixel.ttf')})}`, code = readFileSync(HERE + 'art.js', 'utf8')
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message))
await p.setContent(`<style>${font}</style><script>${code};const ART=${JSON.stringify(art)}</script><script>${hall}</script>`)
const pics = await p.evaluate(async () => {
  const { options } = await crowds(ART), o = {}, P = (name) => ({ playerId: 'poc-' + name, name, avatarUrl: null }), url = (bl) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(bl) })
  for (const [k, c] of Object.entries(options)) { globalThis.CROWD = c; o[k] = await url(await HallKit.renderHallSession(HallKit.buildShareContent({ name: 'Last Palo of 2026!', date: '2026-12-27', time: '14:00', duration: '2', price: 230, venue: 'Gameville Central Park', session_notes: '5 games | 21 pts/game | 1 set/game | FREE SHUTTLE' }, [{ gameNumber: 1, team1: [P('Sim'), P('Caitlin')], team2: [P('Len'), P('AJ')] }]))) }
  return o })
const parts = { FONT: font, CODE: code, ART: JSON.stringify(art), STRIP: strip, PICS: JSON.stringify(pics) }
writeFileSync('temporary_files/crowd-rabbits-poc.html', readFileSync(HERE + 'page.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k]))
const q = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); q.on('pageerror', (e) => console.log('PAGE ERR', e.message))
await q.goto('file:///' + resolve('temporary_files/crowd-rabbits-poc.html').replaceAll('\\', '/')); await q.waitForFunction('window.ready')
const shots = {}
for (const k of ['now', 'A', 'B', 'C', 'D']) { await q.click(`[data-k=${k}]`); await q.waitForTimeout(500); const calm = await q.evaluate('document.getElementById("strip").toDataURL()'); await q.evaluate('strip.tap();for(let i=0;i<14;i++)strip.step(1/30)'); shots[k] = [calm, await q.evaluate('document.getElementById("strip").toDataURL()')]; if (k === 'B') await q.screenshot({ path: out + '/page.png' }) }
console.log('width', await q.evaluate('document.scrollingElement.scrollWidth'))
const names = { now: 'Now', A: 'A: Our head shape', B: 'B: Our head shape + headband', C: 'C: Player rabbit with a face', D: 'D: Playing rabbit, no racket' }
await q.setViewportSize({ width: 780, height: 800 })
await q.setContent('<style>body{margin:0;padding:12px;background:#fff;font:24px sans-serif}div{margin:0 0 16px}img,i{display:block;margin-top:4px;width:732px;image-rendering:pixelated}i{height:187px;background-size:732px auto}</style>' + Object.entries(names).map(([k, t]) => `<div>${t}<img src="${shots[k][1]}"><i style="background-image:url(${pics[k]})"></i></div>`).join(''))
await q.waitForTimeout(400); await q.screenshot({ path: HERE + 'compare.png', fullPage: true }); await b.close()
