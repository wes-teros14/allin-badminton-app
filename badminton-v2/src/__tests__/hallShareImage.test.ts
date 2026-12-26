import { describe, expect, it } from 'vitest'
import { MAX_SHARE_HEIGHT, courtHeight, courtLines, planHall } from '@/lib/hallPlan'

const ones = (n: number) => Array.from({ length: n }, () => 1)
const sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0)

describe('planHall', () => {
  it('puts the first three places on the podium and the others in the list', () => {
    expect(planHall(ones(8))).toMatchObject({ hasPodium: true, listed: 5, cols: 1 })
    expect(planHall([1, 2, 1, 2, 3])).toMatchObject({ hasPodium: true, listed: 5 })
  })

  it('shows a plain list when a place has too many players for the podium, so nobody is left out', () => {
    expect(planHall([3, 1, 1, 4])).toMatchObject({ hasPodium: false, listed: 9 })
    expect(planHall([1, 1, 3])).toMatchObject({ hasPodium: false, listed: 5 })
  })

  it('shows a plain list when there are fewer than three places', () => {
    expect(planHall([4])).toMatchObject({ hasPodium: false, listed: 4 })
    expect(planHall([2, 2])).toMatchObject({ hasPodium: false, listed: 4 })
  })

  it('has a place for each player in the list', () => {
    for (const sizes of [ones(3), ones(14), ones(20), [2, 2, 2, 5, 3], [6, 6]]) {
      const plan = planHall(sizes)
      expect(plan.cols * plan.perColumn).toBeGreaterThanOrEqual(plan.listed)
      expect(plan.listed + (plan.hasPodium ? sum(sizes.slice(0, 3)) : 0)).toBe(sum(sizes))
    }
  })

  it('stays inside 4:5 for up to 20 players, so a chat shows it in one piece', () => {
    for (let n = 1; n <= 20; n++) {
      expect(planHall(ones(n)).height, `${n} players`).toBeLessThanOrEqual(MAX_SHARE_HEIGHT)
      expect(planHall([n]).height, `${n} players in one place`).toBeLessThanOrEqual(MAX_SHARE_HEIGHT)
    }
  })
})

describe('courtHeight', () => {
  it('makes the courts smaller for more games, but never too small for the photos', () => {
    expect(courtHeight(500, 1)).toBe(300)
    expect(courtHeight(500, 3)).toBeLessThan(300)
    expect(500 + 3 * (courtHeight(500, 3) + 24)).toBeLessThanOrEqual(MAX_SHARE_HEIGHT)
    expect(courtHeight(900, 6)).toBe(220)
  })
})

describe('courtLines', () => {
  it('has the proportions of a real doubles court, 13.40 m long and 6.10 m wide', () => {
    // 100 px for each metre.
    expect(courtLines(1340, 610)).toMatchObject({ short: 198, back: 76, side: 46 })
  })

  it('never lets the photos of two team mates touch, also on the lowest court', () => {
    for (const h of [220, 250, 300]) {
      const { player } = courtLines(984, h)
      expect(2 * player, `height ${h}`).toBeGreaterThan(104)
      expect(h / 2 - player - 52, `height ${h}`).toBeGreaterThanOrEqual(0)
    }
  })
})
