interface Props {
  status: 'connected' | 'reconnecting' | 'disconnected'
  onRefresh: () => void
}

/**
 * Connection state in the top-right corner of the session and schedule pages.
 * Not used by the live board (kiosk). Status is coloured text, with no dot.
 */
export function LiveIndicator({ status, onRefresh }: Props) {
  if (status === 'connected') return null

  if (status === 'reconnecting') {
    return (
      <div role="status" className="absolute top-3 right-4 z-40 text-small font-semibold text-gold-ink">
        Reconnecting…
      </div>
    )
  }

  // disconnected
  return (
    <div className="absolute top-1.5 right-4 z-40 flex items-center gap-3">
      <span role="status" className="text-small font-medium text-muted-foreground">Offline</span>
      <button
        type="button"
        onClick={onRefresh}
        className="min-h-11 rounded-lg border border-border bg-card px-3.5 text-small font-semibold text-foreground transition-[transform,background-color] duration-150 ease-out-quint hover:bg-muted active:scale-[0.97] motion-reduce:transform-none"
      >
        Refresh
      </button>
    </div>
  )
}
