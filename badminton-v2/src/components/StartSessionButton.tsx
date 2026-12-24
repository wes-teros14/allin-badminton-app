import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

/** A second tap this soon after the first is a double tap, not an answer. */
const DOUBLE_TAP_MS = 600
const CONFIRM_MS = 5000

/** Start Session with the same two-tap confirm as Finish Session. A fast double tap does not start the session. */
export function StartSessionButton({ onStart, className }: { onStart: () => Promise<void>; className?: string }) {
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)
  const firstTapRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  async function handleTap() {
    if (!confirming) {
      firstTapRef.current = performance.now()
      setConfirming(true)
      timerRef.current = setTimeout(() => setConfirming(false), CONFIRM_MS)
      return
    }
    if (performance.now() - firstTapRef.current < DOUBLE_TAP_MS) return
    if (timerRef.current) clearTimeout(timerRef.current)
    setConfirming(false)
    setStarting(true)
    try {
      await onStart()
    } finally {
      setStarting(false)
    }
  }

  return (
    <Button variant={confirming ? 'destructive' : 'default'} onClick={handleTap} disabled={starting} className={className}>
      {confirming ? 'Confirm Start? (tap again)' : 'Start Session'}
    </Button>
  )
}
