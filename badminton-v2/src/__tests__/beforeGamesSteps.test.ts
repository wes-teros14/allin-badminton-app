import { describe, expect, it } from 'vitest'
import { beforeGamesSteps, currentStepIndex } from '@/components/BeforeGamesChecklist'

const base = { registered: true, paymentState: 'unpaid' as const, registrationClosed: false, startsLabel: 'Sun, Nov 29 · 6:00 PM' }

describe('beforeGamesSteps', () => {
  it('has five steps in a fixed order', () => {
    expect(beforeGamesSteps(base).map((s) => s.key)).toEqual(['register', 'payment', 'close', 'games', 'start'])
  })

  it('puts an unpaid registered player on step 2, marked as owed', () => {
    const steps = beforeGamesSteps(base)
    expect(currentStepIndex(steps)).toBe(1)
    expect(steps[1]).toMatchObject({ detail: 'Unpaid', tone: 'owed', done: false })
  })

  it('keeps the tested wording for a submitted receipt', () => {
    const steps = beforeGamesSteps({ ...base, paymentState: 'submitted' })
    expect(steps[1].detail).toBe('Receipt submitted — awaiting confirmation')
    expect(steps[1].done).toBe(false)
  })

  it('counts paid and exempt as done', () => {
    expect(beforeGamesSteps({ ...base, paymentState: 'paid' })[1].done).toBe(true)
    const exempt = beforeGamesSteps({ ...base, paymentState: 'exempt' })[1]
    expect(exempt).toMatchObject({ title: 'No payment needed', done: true })
  })

  it('moves to "Games created" once registered, paid and closed', () => {
    const steps = beforeGamesSteps({ ...base, paymentState: 'paid', registrationClosed: true })
    expect(currentStepIndex(steps)).toBe(3)
    expect(steps[3].title).toBe('Games created')
  })

  it('asks an unregistered player to register first, and waits on payment', () => {
    const steps = beforeGamesSteps({ ...base, registered: false })
    expect(currentStepIndex(steps)).toBe(0)
    expect(steps[0].title).toBe('Register for this session')
    expect(steps[1]).toMatchObject({ detail: 'After you register', tone: 'muted' })
  })

  it('says so when the session has no date', () => {
    expect(beforeGamesSteps({ ...base, startsLabel: null })[4].detail).toBe('Date not set')
  })
})

describe('beforeGamesSteps for open play', () => {
  it('has no "Games created" step', () => {
    const steps = beforeGamesSteps({ ...base, paymentState: 'paid', registrationClosed: true, openPlay: true })
    expect(steps.map((s) => s.key)).toEqual(['register', 'payment', 'close', 'start'])
    expect(steps[currentStepIndex(steps)].title).toBe('Session starts')
  })
})
