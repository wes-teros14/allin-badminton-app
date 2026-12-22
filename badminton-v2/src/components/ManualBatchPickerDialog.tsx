import { useEffect, useState } from 'react'
import type { ManualBatchOption } from '@/hooks/useSessionFinance'
import { formatPeso } from '@/utils/formatPeso'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { PRESS } from '@/components/ListGroup'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface ManualBatchPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  batches: ManualBatchOption[]
  selectedBatchIds?: string[]
  onAddBatch: (batch: ManualBatchOption) => void
}

export function ManualBatchPickerDialog({
  open,
  onOpenChange,
  batches,
  selectedBatchIds = [],
  onAddBatch,
}: ManualBatchPickerDialogProps) {
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  const normalizedSearch = search.trim().toLowerCase()
  const filteredBatches = normalizedSearch
    ? batches.filter((batch) => batch.brand.toLowerCase().includes(normalizedSearch))
    : batches

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[85dvh] flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>Pick Manual Batches</DialogTitle>
          <DialogDescription>
            Search available inventory by brand. Leave search empty to browse the cheapest batches first.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <Input
            className="h-11 shrink-0 text-base"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search brand"
            aria-label="Search batches by brand"
          />

          <div className="min-h-0 flex-1 overflow-y-auto">
            {filteredBatches.length === 0 ? (
              <p className="py-3 text-body text-muted-foreground">
                {batches.length === 0
                  ? 'No available batches to add right now.'
                  : 'No batches match that brand search.'}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tube ID</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead className="text-right">Left</TableHead>
                    <TableHead className="text-right">Cost/Tube</TableHead>
                    <TableHead className="hidden sm:table-cell">Notes</TableHead>
                    <TableHead className="text-right sticky right-0 bg-popover">
                      <span className="sr-only">Action</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBatches.map((batch) => {
                    const isSelected = selectedBatchIds.includes(batch.batchId)

                    return (
                      <TableRow key={batch.batchId}>
                        <TableCell className="text-sm text-muted-foreground">T-{batch.tubeId}</TableCell>
                        <TableCell className="text-sm font-medium whitespace-normal">{batch.brand}</TableCell>
                        <TableCell className="text-right text-sm">{batch.shuttlesRemaining}</TableCell>
                        <TableCell className="text-right text-sm">{formatPeso(batch.costPerTube)}</TableCell>
                        <TableCell className="hidden sm:table-cell max-w-[220px] whitespace-normal text-sm text-muted-foreground">
                          {batch.notes ?? '-'}
                        </TableCell>
                        <TableCell className="text-right sticky right-0 bg-popover">
                          <Button
                            type="button"
                            className={`h-11 px-3.5 ${PRESS}`}
                            variant={isSelected ? 'outline' : 'default'}
                            disabled={isSelected}
                            onClick={() => onAddBatch(batch)}
                          >
                            {isSelected ? 'Added' : 'Add'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
