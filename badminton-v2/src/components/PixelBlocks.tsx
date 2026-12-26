/**
 * Progress as blocks, for the pixel skin: games played, or spots taken. More than 20 parts would give blocks that are too thin to
 * see on a small phone, so then it is one bar. The number is always in the text beside it; screen readers get `label`.
 */
export function PixelBlocks({ done, total, label, className = '' }: { done: number; total: number; label: string; className?: string }) {
  if (total <= 0) return null
  const filled = Math.min(done, total)
  return (
    <div role="img" aria-label={label} className={`px-blocks ${total > 12 ? 'px-many' : ''} ${className}`}>
      {total <= 20
        ? Array.from({ length: total }, (_, i) => <i key={i} className={i < filled ? 'px-on' : undefined} />)
        : <i className="px-bar-track"><b style={{ width: `${(filled / total) * 100}%` }} /></i>}
    </div>
  )
}
