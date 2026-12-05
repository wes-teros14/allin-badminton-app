/**
 * Bundles the `awards` Function. Used by neon.ts (custom `bundler`) and by build-cli.ts for a manual
 * `neon functions deploy awards --no-bundle`.
 *
 * Neon's default bundler cannot build this Function: it reuses the app's badge code from `src/lib`, which
 * imports `@/lib/supabase`, a module that reads Vite's `import.meta.env` and the player's sign-in when it
 * loads. This build resolves `@/` like the app does and swaps that one module for `dataClient.ts`.
 */
import { build, type Plugin } from 'esbuild'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')

const serverDataClient: Plugin = {
  name: 'awards-server-data-client',
  setup(b) {
    b.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: resolve(here, 'dataClient.ts') }))
  },
}

/** The bundled `index.mjs`. */
export async function buildAwards(): Promise<Uint8Array> {
  const out = await build({
    entryPoints: [resolve(here, 'index.ts')],
    absWorkingDir: root,
    tsconfig: resolve(root, 'tsconfig.app.json'),
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    write: false,
    outfile: 'index.mjs',
    plugins: [serverDataClient],
    // pg loads its optional native driver lazily; it is never installed.
    external: ['pg-native'],
    // CommonJS dependencies (pg) call require(); ESM output has none in scope.
    banner: { js: "import{createRequire}from'module';const require=createRequire(import.meta.url);" },
    logLevel: 'warning',
  })
  return out.outputFiles[0].contents
}
