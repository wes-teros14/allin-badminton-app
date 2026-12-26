import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pickSkin } from '@/lib/skin'

describe('pickSkin', () => {
  it('uses the address first, then the stored choice, then the default', () => {
    expect(pickSkin('classic', 'classic', 'pixel')).toBe('pixel')
    expect(pickSkin('classic', 'pixel', null)).toBe('pixel')
    expect(pickSkin('pixel', 'classic', null)).toBe('classic')
    expect(pickSkin('classic', null, null)).toBe('classic')
    expect(pickSkin('pixel', null, null)).toBe('pixel')
  })

  it('ignores a value that is not a skin', () => {
    expect(pickSkin('classic', 'foo', 'foo')).toBe('classic')
    expect(pickSkin('classic', 'pixel', 'foo')).toBe('pixel')
  })

  it('"off" in the address forgets the stored choice', () => {
    expect(pickSkin('classic', 'pixel', 'off')).toBe('classic')
  })
})

describe('the early script in index.html', () => {
  const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8')
  const code = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'))

  /** Runs the script with a false page. Returns the skin and the stored value after it. */
  function run(fallback: string, stored: string | null, search: string, broken = false) {
    const store = new Map(stored ? [['badminton-skin', stored]] : [])
    const root = { dataset: { darkTheme: 'off', skin: fallback }, classList: { add() {} }, style: {} }
    const localStorage = {
      getItem: (k: string) => { if (broken) throw new Error('blocked'); return store.get(k) ?? null },
      setItem: (k: string, v: string) => { if (broken) throw new Error('blocked'); store.set(k, v) },
      removeItem: (k: string) => { if (broken) throw new Error('blocked'); store.delete(k) },
    }
    new Function('document', 'localStorage', 'location', code)({ documentElement: root, querySelector: () => null }, localStorage, { search })
    return { skin: root.dataset.skin, stored: store.get('badminton-skin') ?? null }
  }

  it('follows the same rule as pickSkin', () => {
    for (const fallback of ['classic', 'pixel'] as const)
      for (const stored of [null, 'classic', 'pixel', 'foo'])
        for (const query of [null, 'classic', 'pixel', 'off', 'foo'])
          expect(run(fallback, stored, query ? `?skin=${query}` : '').skin).toBe(pickSkin(fallback, stored, query))
  })

  it('keeps a choice from the address, and "off" deletes it', () => {
    expect(run('classic', null, '?tab=pairs&skin=pixel').stored).toBe('pixel')
    expect(run('classic', 'pixel', '?skin=off').stored).toBeNull()
    expect(run('classic', 'pixel', '').stored).toBe('pixel')
  })

  it('still works when the browser blocks storage', () => {
    expect(run('classic', null, '?skin=pixel', true).skin).toBe('pixel')
    expect(run('classic', null, '', true).skin).toBe('classic')
  })
})
