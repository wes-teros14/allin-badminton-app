/**
 * The stepped circle of the round photo border, as SVG path data. `PixelAvatar` shows it on a page and `hallShareImage` draws it on a
 * canvas, so a photo has the same border in both.
 */
export type Shade = 'ink' | 'light' | 'middle' | 'dark'
/** `ink` is a dark line, `purple` is lit from the top left, `dark` is one flat line. */
export type Ring = 'ink' | 'purple' | 'dark'

export interface PixelCircle {
  /** The shape of the photo inside the rings, with each cell `scale` units wide. */
  inside: (scale: number) => string
  /** One path for each color, in cells. */
  parts: Array<{ shade: Shade; d: string }>
}

export function pixelCircle(cells: number, rings: readonly Ring[]): PixelCircle {
  /** Cells that touch in a row become one part, so 60 photos on a page stay light. */
  const outline = (set: ReadonlySet<number>, scale: number) => {
    let d = ''
    for (let y = 0; y < cells; y++)
      for (let x = 0; x < cells; x++) {
        if (!set.has(y * cells + x)) continue
        const from = x
        while (x + 1 < cells && set.has(y * cells + x + 1)) x++
        d += `M${from * scale} ${y * scale}h${(x + 1 - from) * scale}v${scale}H${from * scale}z`
      }
    return d
  }

  const middle = (cells - 1) / 2
  let inside = new Set<number>()
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) if ((x - middle) ** 2 + (y - middle) ** 2 <= (middle + 0.4) ** 2) inside.add(y * cells + x)

  const byShade = new Map<Shade, Set<number>>()
  for (const ring of rings) {
    const next = new Set<number>()
    for (const k of inside) {
      const x = k % cells, y = (k - x) / cells
      const isInner = x > 0 && x < cells - 1 && y > 0 && y < cells - 1 && [k - 1, k + 1, k - cells, k + cells].every((n) => inside.has(n))
      if (isInner) { next.add(k); continue }
      // The light comes from the top left.
      const shade: Shade = ring !== 'purple' ? ring : x + y < cells * 0.72 ? 'light' : x + y < cells * 1.3 ? 'middle' : 'dark'
      if (!byShade.has(shade)) byShade.set(shade, new Set())
      byShade.get(shade)!.add(k)
    }
    inside = next
  }
  return { inside: (scale) => outline(inside, scale), parts: [...byShade].map(([shade, set]) => ({ shade, d: outline(set, 1) })) }
}
