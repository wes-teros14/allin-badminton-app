import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Reads the characters of a TrueType file (cmap table, format 4). */
function characters(font: Buffer): Set<string> {
  const tables = new Map<string, number>()
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const at = 12 + i * 16
    tables.set(font.toString('latin1', at, at + 4), font.readUInt32BE(at + 8))
  }
  const cmap = tables.get('cmap')!
  const sub = cmap + font.readUInt32BE(cmap + 8)
  const segments = font.readUInt16BE(sub + 6) / 2
  const out = new Set<string>()
  for (let i = 0; i < segments; i++) {
    const end = font.readUInt16BE(sub + 14 + i * 2)
    const start = font.readUInt16BE(sub + 16 + segments * 2 + i * 2)
    if (end !== 0xffff) for (let c = start; c <= end; c++) out.add(String.fromCharCode(c))
  }
  return out
}

describe('Tayo Pixel font', () => {
  const have = characters(readFileSync(resolve(__dirname, '../assets/fonts/tayo-pixel.ttf')))
  const missing = (text: string) => [...text].filter((c) => !have.has(c))

  it('has all keys of a keyboard', () => {
    const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
    expect(missing(ascii)).toEqual([])
  })

  it('has the signs that the app uses', () => {
    expect(missing('’‘“”–—…·×✕₱−→↓≥★')).toEqual([])
  })

  it('has the letters of Filipino and Spanish names', () => {
    expect(missing('ñÑáéíóúüÁÉÍÓÚÜ')).toEqual([])
  })
})
