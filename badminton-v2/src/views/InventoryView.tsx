import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useShuttleBatches } from '@/hooks/useShuttleBatches'
import { ListGroup, PRESS, SectionHead } from '@/components/ListGroup'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus } from '@/components/icons'
import { formatPeso } from '@/utils/formatPeso'

const addBatchSchema = z.object({
  brand: z.string().min(1, 'Brand is required.'),
  quantity: z.coerce
    .number({ error: 'Enter number of tubes.' })
    .int()
    .min(1, 'Must be at least 1 tube.'),
  shuttlesPerTube: z.coerce
    .number({ error: 'Enter shuttles per tube.' })
    .int('Enter a whole number.')
    .min(1, 'Must be at least 1 shuttle.')
    .max(12, 'Cannot exceed 12 shuttles.'),
  costPerTube: z.coerce
    .number({ error: 'Enter cost per tube.' })
    .positive('Cost must be greater than 0.'),
  notes: z.string().optional(),
})

type AddBatchFormInput = z.input<typeof addBatchSchema>
type AddBatchFormOutput = z.output<typeof addBatchSchema>

interface ArchiveButtonProps {
  batchId: string
  onArchive: (batchId: string) => Promise<void>
}

function ArchiveButton({ batchId, onArchive }: ArchiveButtonProps) {
  const [isArchiving, setIsArchiving] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => () => {
    mountedRef.current = false
  }, [])

  async function handleClick() {
    setIsArchiving(true)
    try {
      await onArchive(batchId)
    } finally {
      if (mountedRef.current) {
        setIsArchiving(false)
      }
    }
  }

  return (
    <Button
      variant="outline"
      className={`h-11 px-3.5 ${PRESS}`}
      disabled={isArchiving}
      onClick={() => void handleClick()}
    >
      {isArchiving ? 'Archiving...' : 'Archive'}
    </Button>
  )
}

export default function InventoryView() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { batches, isLoading, totalStockRemaining, addBatch, archiveBatch } = useShuttleBatches()

  const form = useForm<AddBatchFormInput, unknown, AddBatchFormOutput>({
    resolver: zodResolver(addBatchSchema),
    defaultValues: {
      brand: '',
      quantity: '' as unknown as number,
      shuttlesPerTube: 12,
      costPerTube: '' as unknown as number,
      notes: '',
    },
  })

  async function handleSubmit(data: AddBatchFormOutput) {
    setIsSubmitting(true)
    const result = await addBatch({
      brand: data.brand,
      quantity: data.quantity,
      shuttlesPerTube: data.shuttlesPerTube,
      costPerTube: data.costPerTube,
      notes: data.notes || null,
    })
    setIsSubmitting(false)
    if (result.error) {
      toast.error('Failed to add tubes. Try again.')
      return
    }
    toast.success(`${data.quantity} tube${data.quantity !== 1 ? 's' : ''} added.`)
    form.reset()
    setDialogOpen(false)
  }

  async function handleArchive(batchId: string) {
    const result = await archiveBatch(batchId)
    if (result.error) {
      toast.error(result.error)
      return
    }
    toast.success('Tube archived.')
  }

  return (
    <div className="max-w-lg mx-auto px-4 pt-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-display font-[650] tracking-[-0.025em]">Inventory</h1>
        <Button
          aria-label="Add shuttle tubes"
          className={`h-11 px-3.5 ${PRESS}`}
          onClick={() => setDialogOpen(true)}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add Tubes
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-small text-muted-foreground">Tubes in stock</p>
          {isLoading
            ? <div className="mt-1 h-8 w-16 rounded-md bg-muted animate-pulse" />
            : <p className="text-display font-[650] tracking-[-0.03em] tabular-nums">{batches.length}</p>}
        </div>
        <div>
          <p className="text-small text-muted-foreground">Shuttles left</p>
          {isLoading
            ? <div className="mt-1 h-8 w-16 rounded-md bg-muted animate-pulse" />
            : <p className="text-display font-[650] tracking-[-0.03em] tabular-nums">{totalStockRemaining}</p>}
        </div>
      </div>

      <SectionHead>Tubes</SectionHead>
      <ListGroup>
        {isLoading ? (
          <div className="p-3.5 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 bg-muted rounded-md animate-pulse" />
            ))}
          </div>
        ) : batches.length === 0 ? (
          <p className="px-3.5 py-4 text-body text-muted-foreground">
            <span className="block font-semibold text-foreground">No active tubes</span>
            Add shuttle tubes to start tracking inventory.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {batches.map((batch) => {
              const depleted = batch.shuttlesRemaining === 0
              return (
                <li key={batch.id} className="flex min-h-16 items-center gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className={`block break-words text-body font-semibold ${depleted ? 'text-muted-foreground' : ''}`}>
                      {batch.brand}
                    </span>
                    <span className="block break-words text-small tabular-nums text-muted-foreground">
                      T-{batch.tubeStart} · {formatPeso(batch.costPerTube)}
                      {batch.notes ? ` · ${batch.notes}` : ''}
                    </span>
                  </span>
                  {depleted ? (
                    <>
                      <span className="text-small font-semibold text-muted-foreground">Depleted</span>
                      <ArchiveButton batchId={batch.id} onArchive={handleArchive} />
                    </>
                  ) : (
                    <span className="shrink-0 text-right">
                      <span className="block text-lead font-semibold tabular-nums">{batch.shuttlesRemaining}</span>
                      <span className="block text-cap text-muted-foreground">left</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </ListGroup>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) form.reset()
          setDialogOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Tubes</DialogTitle>
            <DialogDescription>
              Record a tube purchase. Set the current shuttles per tube if you are adding a partial tube. IDs are assigned automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="brand">Brand</Label>
              <Input
                id="brand"
                className="h-11 text-base"
                placeholder="e.g. Yonex Mavis 350"
                aria-invalid={!!form.formState.errors.brand}
                {...form.register('brand')}
              />
              {form.formState.errors.brand && (
                <p className="text-small text-destructive mt-1">
                  {form.formState.errors.brand.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="quantity">Quantity (tubes)</Label>
              <Input
                id="quantity"
                className="h-11 text-base"
                type="number"
                placeholder="e.g. 5"
                min={1}
                aria-invalid={!!form.formState.errors.quantity}
                {...form.register('quantity')}
              />
              {form.formState.errors.quantity && (
                <p className="text-small text-destructive mt-1">
                  {form.formState.errors.quantity.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="costPerTube">Cost per Tube (&#8369;)</Label>
              <Input
                id="costPerTube"
                className="h-11 text-base"
                type="number"
                step="0.01"
                placeholder="e.g. 85.00"
                min={0.01}
                aria-invalid={!!form.formState.errors.costPerTube}
                {...form.register('costPerTube')}
              />
              {form.formState.errors.costPerTube && (
                <p className="text-small text-destructive mt-1">
                  {form.formState.errors.costPerTube.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="shuttlesPerTube"># of Shuttles / Tube</Label>
              <Input
                id="shuttlesPerTube"
                className="h-11 text-base"
                type="number"
                min={1}
                max={12}
                aria-invalid={!!form.formState.errors.shuttlesPerTube}
                {...form.register('shuttlesPerTube')}
              />
              {form.formState.errors.shuttlesPerTube && (
                <p className="text-small text-destructive mt-1">
                  {form.formState.errors.shuttlesPerTube.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                className="h-11 text-base"
                placeholder="Optional - e.g. bought at SM Megamall"
                {...form.register('notes')}
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                className={`h-11 w-full ${PRESS}`}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Adding...' : 'Add Tubes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
