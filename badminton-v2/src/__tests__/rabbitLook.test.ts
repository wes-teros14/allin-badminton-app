import { describe, expect, it } from 'vitest'
import { BANDS, FURS, rabbitCell, rabbitLook } from '@/lib/rabbitLook'

/** Fixed ids, so the test gives the same result each time. */
const IDS = Array.from({ length: 200 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)

describe('rabbitLook', () => {
  it('gives a player the same rabbit each time', () => {
    for (const id of IDS.slice(0, 20)) expect(rabbitLook(id, 'M')).toEqual(rabbitLook(id, 'M'))
  })

  // If this test fails, a change gave the players new rabbits. Do not do that: they know their rabbit.
  it('keeps the rabbits that players already have', () => {
    expect([
      rabbitLook('11111111-1111-4111-8111-111111111111', 'M'),
      rabbitLook('22222222-2222-4222-8222-222222222222', 'F'),
      rabbitLook('33333333-3333-4333-8333-333333333333', null),
    ]).toMatchInlineSnapshot(`
      [
        {
          "band": 0,
          "fur": 1,
          "group": "M",
        },
        {
          "band": 1,
          "fur": 2,
          "group": "F",
        },
        {
          "band": 0,
          "fur": 2,
          "group": "N",
        },
      ]
    `)
  })

  it('uses all looks of each group', () => {
    for (const gender of ['M', 'F'] as const) {
      const looks = new Set(IDS.map((id) => JSON.stringify(rabbitLook(id, gender))))
      expect(looks.size).toBe(FURS.length * BANDS[gender].length)
    }
  })

  it('never uses a headband for both men and women', () => {
    const men = BANDS.M.map((b) => b.join())
    expect(BANDS.F.filter((b) => men.includes(b.join()))).toEqual([])
  })

  it('gives a grey headband while the gender is not known, and keeps the fur when the admin sets it', () => {
    for (const id of IDS.slice(0, 30)) {
      const unknown = rabbitLook(id, null)
      expect([unknown.group, unknown.band]).toEqual(['N', 0])
      expect(rabbitLook(id, 'F').fur).toBe(unknown.fur)
      expect(rabbitLook(id, 'M').fur).toBe(unknown.fur)
    }
  })

  it('has one place in the picture sheet for each look', () => {
    const cells = new Set<string>()
    for (const group of ['M', 'F', 'N'] as const)
      for (let fur = 0; fur < FURS.length; fur++)
        for (let band = 0; band < BANDS[group].length; band++) {
          const { x, y } = rabbitCell({ group, fur, band })
          expect(x).toBeLessThan(FURS.length)
          expect(y).toBeLessThan(11)
          cells.add(`${x},${y}`)
        }
    expect(cells.size).toBe(66)
  })
})
