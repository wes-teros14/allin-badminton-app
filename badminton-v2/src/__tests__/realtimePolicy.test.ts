import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  COALESCE_MS,
  JITTER_MS,
  POLL_CONNECTED_MS,
  POLL_FALLBACK_MS,
  PROFILE_COALESCE_MS,
  coalesceDelay,
  createCoalescedRunner,
  POLL_JITTER,
  pollDelayFor,
  pollIntervalFor,
  profileRefreshDelay,
  retryDelayAfterFailures,
} from '@/lib/realtimePolicy'

describe('pollIntervalFor', () => {
  it('polls slowly while Realtime is connected and fast otherwise', () => {
    expect(pollIntervalFor('connected')).toBe(POLL_CONNECTED_MS)
    expect(pollIntervalFor('reconnecting')).toBe(POLL_FALLBACK_MS)
    expect(pollIntervalFor('disconnected')).toBe(POLL_FALLBACK_MS)
    expect(POLL_CONNECTED_MS).toBeGreaterThan(POLL_FALLBACK_MS)
  })
})

describe('pollDelayFor', () => {
  const mid = () => 0.5 // no jitter

  it('polls every 30 s while connected, however many polls ran before', () => {
    expect(pollDelayFor('connected', 0, mid)).toBe(POLL_CONNECTED_MS)
    expect(pollDelayFor('connected', 7, mid)).toBe(POLL_CONNECTED_MS)
  })

  it('backs off 5/10/20/30 s while the channel is down, never past the connected interval', () => {
    expect([0, 1, 2, 3, 4, 20].map((n) => pollDelayFor('disconnected', n, mid)))
      .toEqual([5_000, 10_000, 20_000, 30_000, 30_000, 30_000])
    expect(pollDelayFor('reconnecting', 1, mid)).toBe(10_000)
  })

  it('spreads phones by ±20%', () => {
    expect(pollDelayFor('disconnected', 0, () => 0)).toBe(5_000 * (1 - POLL_JITTER))
    expect(pollDelayFor('disconnected', 0, () => 1)).toBe(5_000 * (1 + POLL_JITTER))
    expect(pollDelayFor('connected', 0, () => 0)).toBe(POLL_CONNECTED_MS * (1 - POLL_JITTER))
  })

  it('treats a bad count as the first poll', () => {
    expect(pollDelayFor('disconnected', -3, mid)).toBe(5_000)
    expect(pollDelayFor('disconnected', Number.NaN, mid)).toBe(5_000)
  })
})

describe('coalesceDelay', () => {
  it('stays within the coalesce window plus jitter', () => {
    expect(coalesceDelay(() => 0)).toBe(COALESCE_MS)
    expect(coalesceDelay(() => 0.999999)).toBeLessThan(COALESCE_MS + JITTER_MS)
  })
})

describe('createCoalescedRunner', () => {
  afterEach(() => { vi.useRealTimers() })

  it('runs once for a burst of events', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    const runner = createCoalescedRunner(run, () => 300)

    // A finished match: match row, two result rows, next match promoted.
    runner.schedule(); runner.schedule(); runner.schedule(); runner.schedule()
    vi.advanceTimersByTime(299)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('starts a new window after the previous one fired', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    const runner = createCoalescedRunner(run, () => 100)

    runner.schedule()
    vi.advanceTimersByTime(100)
    runner.schedule()
    vi.advanceTimersByTime(100)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('cancel drops a pending run', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    const runner = createCoalescedRunner(run, () => 100)

    runner.schedule()
    runner.cancel()
    vi.advanceTimersByTime(1000)
    expect(run).not.toHaveBeenCalled()
  })
})

describe('retryDelayAfterFailures', () => {
  it('retries a failed reload after 5 s, sooner than the 30 s safety poll', () => {
    expect(retryDelayAfterFailures(1)).toBe(5_000)
    expect(retryDelayAfterFailures(1)).toBeLessThan(POLL_CONNECTED_MS)
  })

  it('backs off while failures continue', () => {
    expect([1, 2, 3].map(retryDelayAfterFailures)).toEqual([5_000, 10_000, 20_000])
  })

  it('never waits longer than the safety poll', () => {
    expect(retryDelayAfterFailures(4)).toBe(POLL_CONNECTED_MS)
    expect(retryDelayAfterFailures(50)).toBe(POLL_CONNECTED_MS)
  })

  it('treats a bad count as the first failure', () => {
    expect(retryDelayAfterFailures(0)).toBe(5_000)
    expect(retryDelayAfterFailures(Number.NaN)).toBe(5_000)
  })
})

describe('profileRefreshDelay', () => {
  it('waits seconds, not the court board’s fraction of one, plus jitter', () => {
    expect(profileRefreshDelay(() => 0)).toBe(PROFILE_COALESCE_MS)
    expect(profileRefreshDelay(() => 0.999999)).toBeLessThan(PROFILE_COALESCE_MS + JITTER_MS)
    expect(PROFILE_COALESCE_MS).toBeGreaterThanOrEqual(3_000)
    expect(PROFILE_COALESCE_MS).toBeLessThanOrEqual(5_000)
  })
})
