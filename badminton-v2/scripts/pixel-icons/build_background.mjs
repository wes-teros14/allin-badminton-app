// Writes src/assets/background-pixel-mix.svg, the tile behind every page (.app-pattern in src/index.css).
// Run: node scripts/pixel-icons/build_background.mjs
// The tile is a CSS mask, so only its shape counts. The colour and the strength are tokens in index.css.
import { writeFileSync } from 'node:fs'

const SHUTTLE = ['##.##.#.##.##', '##.##.#.##.##', '.##.#.#.#.##.', '.##.#.#.#.##.', '.##.#.#.#.##.', '..###.#.###..', '..#########..', '...#.#.#.#...', '...##.#.##...', '....#####....', '....#####....', '...#######...', '...#######...', '....#####....']
const RACKET = ['...#####...', '..#.#.#.#..', '.#.#.#.#.#.', '.##.#.#.##.', '.#.#.#.#.#.', '.##.#.#.##.', '.#.#.#.#.#.', '..#.#.#.#..', '...#####...', '....###....', '.....#.....', '.....#.....', '.....#.....', '....###....', '....###....', '....###....']
const BUNNY = ['..##.....##..', '.#..#...#..#.', '.#..#...#..#.', '.#..#...#..#.', '.#...###...#.', '#...........#', '#..#.....#..#', '#..#.....#..#', '#.....#.....#', '#....###....#', '.#.........#.', '..#########..']

const TILE = 144 // px
const SCALE = 2 // screen px for each art pixel
const SPRITES = [[SHUTTLE, 10, 8], [RACKET, 86, 16], [BUNNY, 40, 86], [SHUTTLE, 110, 94]]

// One rectangle for each horizontal run of filled pixels.
const d = SPRITES.flatMap(([grid, x, y]) =>
  grid.flatMap((row, j) =>
    [...row.matchAll(/#+/g)].map((run) => {
      const w = run[0].length * SCALE
      return `M${x + run.index * SCALE} ${y + j * SCALE}h${w}v${SCALE}h-${w}z`
    }),
  ),
).join('')

const out = new URL('../../src/assets/background-pixel-mix.svg', import.meta.url)
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" shape-rendering="crispEdges"><path d="${d}"/></svg>\n`)
