/**
 * Writes the `awards` bundle to dist/functions/awards/index.mjs, for a manual single-function deploy:
 *
 *   npx vite-node functions/awards/build-cli.ts
 *   neon functions deploy awards --src dist/functions/awards --no-bundle --branch <b> --env KEY=VALUE …
 *
 * `neon deploy` builds through neon.ts instead and does not need this.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { buildAwards } from './build'

const dir = 'dist/functions/awards'
await mkdir(dir, { recursive: true })
const bytes = await buildAwards()
await writeFile(`${dir}/index.mjs`, bytes)
console.log(`wrote ${dir}/index.mjs (${bytes.length} bytes)`)
