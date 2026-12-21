import { useEffect, useRef, useState } from 'react'
import type { UsageAllocation } from '@/hooks/useSessionFinance'
import { formatPeso } from '@/utils/formatPeso'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface ManualAllocationEditorProps {
  formError: string | null
  rows: UsageAllocation[]
  rowErrors: Record<string, string[]>
  onRowChange: (batchId: string, shuttlesUsed: number) => void
  onRemoveRow: (batchId: string) => void
}

export function ManualAllocationEditor({
  formError,
  rows,
  rowErrors,
  onRowChange,
  onRemoveRow,
}: ManualAllocationEditorProps) {
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)
  const removeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (removeTimerRef.current) {
      clearTimeout(removeTimerRef.current)
    }
  }, [])

  const totalShuttles = rows.reduce(
    (sum, row) => sum + (Number.isFinite(row.shuttlesUsed) && row.shuttlesUsed > 0 ? row.shuttlesUsed : 0),
    0
  )

  function handleRemoveClick(batchId: string) {
    if (pendingRemove !== batchId) {
      if (removeTimerRef.current) {
        clearTimeout(removeTimerRef.current)
      }
      setPendingRemove(batchId)
      removeTimerRef.current = setTimeout(() => setPendingRemove(null), 3000)
      return
    }

    if (removeTimerRef.current) {
      clearTimeout(removeTimerRef.current)
    }
    setPendingRemove(null)
    onRemoveRow(batchId)
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-2">
        {formError && (
          <p className="text-sm text-destructive">{formError}</p>
        )}
        <p className="py-2 text-body text-muted-foreground">
          No manual batches selected yet.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {formError && (
        <p className="text-sm text-destructive">{formError}</p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tube ID</TableHead>
            <TableHead>Brand</TableHead>
            <TableHead className="text-right whitespace-normal">Left</TableHead>
            <TableHead className="text-right">Used</TableHead>
            {/* Low-value columns hide on a phone. */}
            <TableHead className="hidden text-right sm:table-cell">Cost/Tube</TableHead>
            <TableHead className="hidden sm:table-cell">Notes</TableHead>
            <TableHead className="text-right"><span className="sr-only">Action</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const inputValue = Number.isFinite(row.shuttlesUsed) ? row.shuttlesUsed : ''
            const errors = rowErrors[row.batchId] ?? []

            return (
            <TableRow key={row.batchId}>
              <TableCell className="text-sm text-muted-foreground">
                {row.tubeId !== null ? `T-${row.tubeId}` : 'T-?'}
              </TableCell>
              <TableCell className="text-sm font-medium whitespace-normal">{row.brand}</TableCell>
              <TableCell className="text-right text-sm">{row.shuttlesRemaining}</TableCell>
              <TableCell className="text-right">
                <div className="space-y-1">
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={inputValue}
                    aria-invalid={errors.length > 0}
                    className={`ml-auto h-11 w-16 text-right text-base ${errors.length > 0 ? 'border-destructive focus-visible:ring-destructive/40' : ''}`}
                    onChange={(event) => {
                      const nextValue = Number.parseFloat(event.target.value)
                      onRowChange(row.batchId, nextValue)
                    }}
                  />
                  {errors.map((error) => (
                    <p key={`${row.batchId}-${error}`} className="max-w-32 text-left text-cap whitespace-normal text-destructive">
                      {error}
                    </p>
                  ))}
                </div>
              </TableCell>
              <TableCell className="hidden text-right text-sm sm:table-cell">{formatPeso(row.costPerTube)}</TableCell>
              <TableCell className="hidden max-w-[220px] whitespace-normal text-sm text-muted-foreground sm:table-cell">
                {row.notes ?? '-'}
              </TableCell>
              <TableCell className="text-right">
                <button
                  type="button"
                  onClick={() => handleRemoveClick(row.batchId)}
                  className={`min-h-11 rounded-md px-2 text-small font-medium transition-colors ${
                    pendingRemove === row.batchId
                      ? 'bg-destructive-fill text-white'
                      : 'text-destructive hover:bg-destructive/10'
                  }`}
                >
                  {pendingRemove === row.batchId ? 'Sure?' : 'Remove'}
                </button>
              </TableCell>
            </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between border-t border-border pt-3 text-body">
        <span className="font-medium">Total logged shuttles</span>
        <span className="font-semibold tabular-nums">{totalShuttles}</span>
      </div>
    </div>
  )
}
