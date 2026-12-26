// Run from badminton-v2: node temporary_files/crowd-hands/build.mjs
// Four ways to raise the hands. The sprites come from build_crowd.mjs, the animation from the real strip code.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'fs'
import { execFileSync } from 'child_process'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { build } from 'esbuild'
import { chromium } from '@playwright/test'
const HERE = 'temporary_files/crowd-hands/', A = 'src/assets/', uri = (f) => 'data:image/png;base64,' + readFileSync(f, 'base64')
const BOTH = 'for (const x of [(n) => n, (n) => W - 1 - n])', ONE = 'for (const x of [(n) => n])'
const HANDS = {
  1: [BOTH, '[[x(14), 32], [x(6), 25], [x(5), 13]], 2', '[[x(5), 12], [x(5), 10]], 3'],
  2: [BOTH, '[[x(13), 30], [x(5), 22], [x(8), 7]], 2', '[[x(8), 6], [x(9), 4]], 3'],
  3: [BOTH, '[[x(13), 30], [x(7), 26]], 2.5', '[[x(5), 23], [x(4), 21]], 3'],
  4: [ONE, '[[x(14), 32], [x(6), 25], [x(5), 13]], 2', '[[x(5), 12], [x(5), 10]], 3'],
}
const source = readFileSync('scripts/pixel-icons/home-strip/build_crowd.mjs', 'utf8'), tmp = mkdtempSync(join(tmpdir(), 'hands-')), sprites = {}
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('match: ' + a); return s.replace(a, () => b) }
for (const [k, h] of Object.entries(HANDS)) {
  const dir = join(tmp, k).replaceAll('\\', '/'); mkdirSync(dir)
  let s = source; HANDS[1].forEach((a, i) => { s = swap(s, a, i ? h[i].replace(/, (2|3)$/, ', $1.3') : h[i]) }); s = swap(s, 'src/assets/home-strip/${name}.png', dir + '/${name}.png')
  writeFileSync(join(dir, 'make.mjs'), s); execFileSync(process.execPath, [join(dir, 'make.mjs')])
  sprites[k] = Object.fromEntries(['front', 'back'].map((r) => [`crowd-${r}-cheer`, uri(join(dir, `crowd-${r}-cheer.png`))]))
}
const kit = (await build({ stdin: { contents: "export { createStrip } from '@/lib/homeStrip/strip'; export { H } from '@/lib/homeStrip/pen'", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, minify: true, format: 'iife', globalName: 'Kit', write: false,
  plugins: [{ name: 'at', setup(b) { b.onResolve({ filter: /^@\// }, (a) => b.resolve('./' + a.path.slice(2), { kind: a.kind, resolveDir: resolve('src') })) } }] })).outputFiles[0].text
const art = { bird: uri(A + 'pixel-icons/award-early-bird.png'), tube: uri(A + 'pixel-icons/inventory.png') }
for (const f of readdirSync(A + 'home-strip')) art[f.replace('.png', '')] = uri(A + 'home-strip/' + f)
for (const [i, n] of ['gold', 'silver', 'bronze'].entries()) art['place-' + (i + 1)] = uri(A + `ranks/rank-${i + 1}-${n}.png`)
const names = { 1: '1: Arms up, beside the head', 2: '2: Arms high, beside the ears', 3: '3: Short arms, hands at the cheeks', 4: '4: One hand up' }
writeFileSync('temporary_files/crowd-hands-poc.html', `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Raised hands of the crowd</title><style>
@font-face{font-family:Tayo;src:url(data:font/ttf;base64,${readFileSync(A + 'fonts/tayo-pixel.ttf', 'base64')})}
*{box-sizing:border-box}body{margin:0;background:#FAF7FB;color:#1B1220;font:16px/1.4 Tayo,sans-serif;-webkit-font-smoothing:none}main{max-width:640px;margin:auto;padding:16px 12px 32px}
h1{font-size:24px;font-weight:400;margin:0 0 12px;color:#6F3E87}h2{font-size:16px;font-weight:400;margin:20px 0 6px}
.hall{background:#4E2A61;height:180px;display:flex;justify-content:center;align-items:flex-end}.hall img{height:180px;width:230px;image-rendering:pixelated}canvas{display:block;margin:4px auto 0;image-rendering:pixelated}</style></head><body><main><h1>Raised hands of the crowd</h1>
${Object.entries(names).map(([k, t]) => `<section><h2>${t}</h2><div class="hall"><img alt="${t}" src="${sprites[k]['crowd-front-cheer']}"></div><canvas data-k="${k}" role="img" aria-label="${t}, in the animation"></canvas></section>`).join('')}
</main><script>${kit.replaceAll('</script', '<\\/script')}</script><script>
const ART=${JSON.stringify(art)},HANDS=${JSON.stringify(sprites)}
const load=async(o)=>Object.fromEntries(await Promise.all(Object.entries(o).map(async([n,u])=>{const i=new Image();i.src=u;await i.decode();return[n,i]})))
;(async()=>{const base=await load(ART),strips=[],u=Math.floor(document.querySelector('.hall').clientWidth/2)
for(const c of document.querySelectorAll('canvas')){c.width=u*2;c.height=Kit.H*2;const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;const s=Kit.createStrip(g,{...base,...await load(HANDS[c.dataset.k])},u,'podium',null);for(let i=0;i<40;i++)s.step(1/30);strips.push(s)}
window.ready=true;let last=performance.now(),w=0;const t=(n)=>{requestAnimationFrame(t);w+=Math.min(.1,(n-last)/1000);last=n;if(w<1/30)return;for(const s of strips)s.step(Math.min(w,1/15));w=0};requestAnimationFrame(t)})()
</script></body></html>`)
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto('file:///' + resolve('temporary_files/crowd-hands-poc.html').replaceAll('\\', '/')); await p.waitForFunction('window.ready'); await p.waitForTimeout(300); console.log('width', await p.evaluate('document.scrollingElement.scrollWidth')); await p.screenshot({ path: HERE + 'compare.png', fullPage: true }); await b.close()
