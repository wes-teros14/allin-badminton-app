import { describe, expect, it } from 'vitest'
import { cn } from '../lib/utils'

describe('cn with the app type scale', () => {
  it('keeps a scale size beside a colour', () => {
    expect(cn('text-primary-foreground text-body')).toBe('text-primary-foreground text-body')
    expect(cn('text-small font-semibold text-muted-foreground')).toBe('text-small font-semibold text-muted-foreground')
  })
  it('still lets a later size win over an earlier one', () => {
    expect(cn('text-sm', 'text-small')).toBe('text-small')
    expect(cn('text-title', 'text-lg')).toBe('text-lg')
  })
})
