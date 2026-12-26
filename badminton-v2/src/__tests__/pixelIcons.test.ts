import { describe, expect, it } from 'vitest'
import { PIXEL_ICONS } from '@/lib/pixelIcons'
import { pixelIconSize } from '@/components/icons'

describe('pixel icons', () => {
  it('are all 10 x 10 cells and not empty', () => {
    for (const [name, rows] of Object.entries(PIXEL_ICONS)) {
      expect(rows.length, name).toBe(10)
      for (const row of rows) expect(row, name).toMatch(/^[.#]{10}$/)
      expect(rows.join('').includes('#'), name).toBe(true)
    }
  })

  it('get a size with even cells, close to the size of the class', () => {
    expect(pixelIconSize('h-3 w-3')).toBe(10)
    expect(pixelIconSize('size-3 shrink-0')).toBe(10)
    expect(pixelIconSize('h-3.5 w-3.5')).toBe(15)
    expect(pixelIconSize('ml-auto h-4 w-4 text-primary-ink')).toBe(20)
    expect(pixelIconSize('h-[18px] w-[18px]')).toBe(20)
    expect(pixelIconSize('size-5')).toBe(20)
    expect(pixelIconSize('mx-auto mb-1.5 h-7 w-7')).toBe(30)
    expect(pixelIconSize()).toBe(20)
  })
})
