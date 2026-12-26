import { useParams, Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { ChevronLeft } from '@/components/icons'
import {
  useSessionFinance,
  type AllocationMode,
  type BatchForAllocation,
  type ManualBatchOption,
  type UsageAllocation,
  validateManualUsageRows,
} from '@/hooks/useSessionFinance'
import { formatPeso } from '@/utils/formatPeso'
import { ManualAllocationEditor } from '@/components/ManualAllocationEditor'
import { ManualBatchPickerDialog } from '@/components/ManualBatchPickerDialog'
import { Button } from '@/components/ui/button'
import { PRESS, SectionHead } from '@/components/ListGroup'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { RosterPanel } from '@/components/RosterPanel'

const usageSchema = z.object({
  totalShuttles: z
    .number({ error: 'Enter total shuttles used.' })
    .int({ message: 'Enter a whole number.' })
    .min(0, 'Must be 0 or more.'),
})
type UsageFormOutput = z.output<typeof usageSchema>

const courtCostSchema = z.object({
  courtCost: z
    .number({ error: 'Enter a valid amount.' })
    .min(0, 'Cost must be 0 or more.'),
})
type CourtCostFormOutput = z.output<typeof courtCostSchema>

/** Matches the CHECK on session_finance_notes.personal_share_note (086). */
const PERSONAL_SHARE_NOTE_MAX = 500

const personalShareSchema = z.object({
  personalShare: z
    .number({ error: 'Enter a valid amount.' })
    .min(0, 'Share must be 0 or more.'),
  personalShareNote: z
    .string()
    .max(PERSONAL_SHARE_NOTE_MAX, `Keep it under ${PERSONAL_SHARE_NOTE_MAX} characters.`),
})
type PersonalShareFormOutput = z.output<typeof personalShareSchema>

export default function FinanceDetailView() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const finance = useSessionFinance(sessionId ?? '')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [manualRows, setManualRows] = useState<UsageAllocation[]>([])
  const previousModeRef = useRef<AllocationMode | null>(null)
  const [clearArmed, setClearArmed] = useState(false)
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current)
    }
  }, [])

  const usageForm = useForm<UsageFormOutput>({
    resolver: zodResolver(usageSchema),
  })
  const courtForm = useForm<CourtCostFormOutput>({
    resolver: zodResolver(courtCostSchema),
  })
  const personalShareForm = useForm<PersonalShareFormOutput>({
    resolver: zodResolver(personalShareSchema),
  })

  const hasUsage = finance.usageAllocations.length > 0
  const hasCourtCost = finance.courtCost !== null
  const pnlComplete = hasUsage || hasCourtCost
  const manualValidationBatches = [
    ...finance.availableManualBatches.map<BatchForAllocation>((batch) => ({
      id: batch.batchId,
      brand: batch.brand,
      shuttlesRemaining: batch.shuttlesRemaining,
      costPerTube: batch.costPerTube,
      tubeStart: batch.tubeId,
      notes: batch.notes,
    })),
    ...manualRows.map<BatchForAllocation>((row) => ({
      id: row.batchId,
      brand: row.brand,
      shuttlesRemaining: row.shuttlesRemaining,
      costPerTube: row.costPerTube,
      tubeStart: row.tubeId ?? 0,
      notes: row.notes,
    })),
  ].filter((batch, index, allBatches) => allBatches.findIndex((candidate) => candidate.id === batch.id) === index)
  const manualValidation = validateManualUsageRows(
    manualRows.map((row) => ({
      batchId: row.batchId,
      shuttlesUsed: row.shuttlesUsed,
    })),
    manualValidationBatches
  )

  const formattedDate = finance.sessionDate
    ? new Date(finance.sessionDate + 'T00:00:00').toLocaleDateString('en-PH', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : ''

  useEffect(() => {
    personalShareForm.setValue('personalShare', finance.effectivePersonalShare)
  }, [finance.effectivePersonalShare, personalShareForm])

  useEffect(() => {
    personalShareForm.setValue('personalShareNote', finance.personalShareNote ?? '')
  }, [finance.personalShareNote, personalShareForm])

  useEffect(() => {
    const previousMode = previousModeRef.current

    if (finance.allocationMode !== 'manual') {
      setManualRows([])
    } else if (previousMode === null) {
      setManualRows(finance.usageAllocations)
    } else if (previousMode !== finance.allocationMode) {
      setManualRows([])
    } else {
      setManualRows(finance.usageAllocations)
    }

    previousModeRef.current = finance.allocationMode
  }, [finance.allocationMode, finance.usageAllocations])

  const onSaveUsage = async (values: UsageFormOutput) => {
    if (values.totalShuttles > finance.totalStockAvailable) {
      usageForm.setError('totalShuttles', {
        message: `Not enough stock for ${values.totalShuttles} shuttles. Only ${finance.totalStockAvailable} available.`,
      })
      return
    }
    const { error } = await finance.logUsage(values.totalShuttles)
    if (error) {
      toast.error('Failed to save usage. Try again.')
    } else {
      toast.success(hasUsage ? 'Shuttle usage updated.' : 'Shuttle usage saved.')
      usageForm.reset()
    }
  }

  const onSaveCourtCost = async (values: CourtCostFormOutput) => {
    const { error } = await finance.saveCourtCost(values.courtCost)
    if (error) {
      toast.error('Failed to save court cost. Try again.')
    } else {
      toast.success('Court cost saved.')
      courtForm.reset()
    }
  }

  const onSavePersonalShare = async (values: PersonalShareFormOutput) => {
    const { error } = await finance.savePersonalShare(values.personalShare, values.personalShareNote)
    if (error) {
      toast.error('Failed to save your share. Try again.')
    } else {
      toast.success('Your share saved.')
      personalShareForm.reset({ personalShare: values.personalShare, personalShareNote: values.personalShareNote.trim() })
    }
  }

  const onResetPersonalShare = async () => {
    const { error } = await finance.savePersonalShare(null)
    if (error) {
      toast.error('Failed to clear your share. Try again.')
    } else {
      toast.success('Your share cleared.')
      personalShareForm.reset({ personalShare: 0, personalShareNote: '' })
    }
  }

  const handleClearUsageClick = async () => {
    if (!clearArmed) {
      if (clearTimerRef.current) {
        clearTimeout(clearTimerRef.current)
      }
      setClearArmed(true)
      clearTimerRef.current = setTimeout(() => setClearArmed(false), 3000)
      return
    }

    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current)
    }
    setClearArmed(false)

    const { error } = await finance.clearUsage()
    if (error) {
      toast.error('Failed to clear usage. Try again.')
      return
    }
    toast.success('Shuttle usage cleared.')
    usageForm.reset()
  }

  const handleModeChange = async (mode: AllocationMode) => {
    if (mode === finance.allocationMode) return

    const { error } = await finance.saveAllocationMode(mode)
    if (error) {
      toast.error('Failed to update allocation mode. Try again.')
      return
    }

    toast.success(mode === 'auto'
      ? 'Automatic allocation mode saved.'
      : 'Manual allocation mode saved.')
  }

  const handleUsageSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void usageForm.handleSubmit(onSaveUsage)(event)
  }

  const handleAddManualBatch = (batch: ManualBatchOption) => {
    setManualRows((currentRows) => {
      if (currentRows.some((row) => row.batchId === batch.batchId)) {
        return currentRows
      }

      return [
        ...currentRows,
        {
          batchId: batch.batchId,
          tubeId: batch.tubeId,
          brand: batch.brand,
          shuttlesUsed: 1,
          shuttlesRemaining: batch.shuttlesRemaining,
          costPerTube: batch.costPerTube,
          notes: batch.notes,
        },
      ]
    })
    setPickerOpen(false)
  }

  const handleManualRowChange = (batchId: string, shuttlesUsed: number) => {
    setManualRows((currentRows) => currentRows.map((row) => (
      row.batchId === batchId
        ? { ...row, shuttlesUsed }
        : row
    )))
  }

  const handleManualRowRemove = (batchId: string) => {
    setManualRows((currentRows) => currentRows.filter((row) => row.batchId !== batchId))
  }

  const handleManualSave = async () => {
    if (!manualValidation.isValid) {
      toast.error(manualValidation.formError ?? 'Fix the highlighted manual allocation rows before saving.')
      return
    }

    const { error } = await finance.saveUsageAllocation({
      allocationMode: 'manual',
      rows: manualRows.map((row) => ({
        batchId: row.batchId,
        shuttlesUsed: row.shuttlesUsed,
      })),
    })

    if (error) {
      toast.error(error)
      return
    }

    toast.success('Manual batch allocation saved.')
  }

  const handleCourtCostSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void courtForm.handleSubmit(onSaveCourtCost)(event)
  }

  const handlePersonalShareSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void personalShareForm.handleSubmit(onSavePersonalShare)(event)
  }

  const allocationTable = hasUsage ? (
    <div className="space-y-1 border-t border-border pt-3">
      <p className="text-small font-semibold text-muted-foreground">Batch allocation</p>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-0">Tube ID</TableHead>
            <TableHead>Brand</TableHead>
            <TableHead className="text-right">Shuttles</TableHead>
            <TableHead className="pr-0 text-right">Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {finance.usageAllocations.map((allocation) => (
            <TableRow key={allocation.batchId}>
              <TableCell className="pl-0 text-sm text-muted-foreground">
                {allocation.tubeId !== null ? `T-${allocation.tubeId}` : 'T-?'}
              </TableCell>
              <TableCell className="text-sm font-medium whitespace-normal">{allocation.brand}</TableCell>
              <TableCell className="text-sm text-right">{allocation.shuttlesUsed}</TableCell>
              <TableCell className="pr-0 text-sm text-right">
                {formatPeso(allocation.shuttlesUsed * (allocation.costPerTube / 12))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  ) : null

  const fieldClass = 'h-11 text-base'
  const btn = `h-11 px-4 ${PRESS}`
  const modeOptions = [['auto', 'Auto'], ['manual', 'Manual']] as const

  return (
    <div className="mx-auto max-w-lg lg:max-w-2xl px-4 pt-4 pb-8">
      <Link
        to="/finance"
        className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-body font-medium text-primary-ink hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Back to Finance
      </Link>

      <div className="mt-1">
        <h1 className="text-display font-[650] tracking-[-0.025em]">Session Finance</h1>
        {formattedDate && (
          <p className="text-body text-muted-foreground tabular-nums">{formattedDate}</p>
        )}
      </div>

      <section>
        <SectionHead
          action={
            // Auto / Manual stay buttons (finance-allocation spec clicks them by role).
            <div role="group" aria-label="Shuttle count mode" className="inline-flex overflow-hidden rounded-md border border-input">
              {modeOptions.map(([mode, label], i) => {
                const on = finance.allocationMode === mode
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={on}
                    disabled={finance.isLoading || finance.isSavingAllocationMode}
                    onClick={() => void handleModeChange(mode)}
                    className={`min-h-11 min-w-16 px-3.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 ${
                      i > 0 ? 'border-l border-input' : ''
                    } ${on ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          }
          className="items-center"
        >
          Shuttle usage
        </SectionHead>
        <div className="space-y-4 rounded-box border border-border bg-card p-3.5">
          {finance.isLoading ? (
            <>
              <div className="h-11 bg-muted rounded-md animate-pulse" />
              <div className="h-11 bg-muted rounded-md animate-pulse" />
            </>
          ) : (
            <>
              {hasUsage && (
                <p className="text-body font-semibold tabular-nums">
                  {finance.totalShuttlesLogged} shuttles logged
                </p>
              )}
              {finance.allocationMode === 'auto' ? (
                <>
                  <form onSubmit={handleUsageSubmit} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="totalShuttles">Total Shuttles Used</Label>
                      <Input
                        id="totalShuttles"
                        type="number"
                        inputMode="numeric"
                        placeholder="e.g. 20"
                        className={fieldClass}
                        aria-invalid={!!usageForm.formState.errors.totalShuttles}
                        {...usageForm.register('totalShuttles', { valueAsNumber: true })}
                      />
                      {usageForm.formState.errors.totalShuttles && (
                        <p className="text-small text-destructive">
                          {usageForm.formState.errors.totalShuttles.message}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" className={`flex-1 ${btn}`} disabled={finance.isSavingUsage}>
                        {finance.isSavingUsage ? 'Saving...' : hasUsage ? 'Update Usage' : 'Save Usage'}
                      </Button>
                      <Button
                        type="button"
                        className={btn}
                        variant={clearArmed ? 'destructive' : 'outline'}
                        disabled={finance.isClearingUsage || finance.isSavingUsage || !hasUsage}
                        onClick={() => void handleClearUsageClick()}
                      >
                        {finance.isClearingUsage ? 'Clearing...' : clearArmed ? 'Sure?' : 'Clear Usage'}
                      </Button>
                    </div>
                  </form>
                  {allocationTable}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <p className="text-body font-semibold">Manual batch allocation</p>
                      <p className="text-small text-muted-foreground">
                        Add batches from inventory, enter per-batch counts, and save the current manual allocation.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <Button
                        type="button"
                        variant="outline"
                        className={btn}
                        onClick={() => setPickerOpen(true)}
                      >
                        Add batch
                      </Button>
                      <Button
                        type="button"
                        className={btn}
                        disabled={finance.isSavingUsage || !manualValidation.isValid}
                        onClick={() => void handleManualSave()}
                      >
                        {finance.isSavingUsage ? 'Saving...' : 'Save Allocation'}
                      </Button>
                      <Button
                        type="button"
                        className={`col-span-2 ${btn}`}
                        variant={clearArmed ? 'destructive' : 'outline'}
                        disabled={finance.isClearingUsage || finance.isSavingUsage || !hasUsage}
                        onClick={() => void handleClearUsageClick()}
                      >
                        {finance.isClearingUsage ? 'Clearing...' : clearArmed ? 'Sure?' : 'Clear Usage'}
                      </Button>
                    </div>
                  </div>

                  <ManualAllocationEditor
                    formError={manualValidation.formError}
                    rows={manualRows}
                    rowErrors={manualValidation.rowErrors}
                    onRowChange={handleManualRowChange}
                    onRemoveRow={handleManualRowRemove}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section>
        <SectionHead>Court cost</SectionHead>
        <div className="rounded-box border border-border bg-card p-3.5">
          {finance.isLoading ? (
            <div className="h-11 bg-muted rounded-md animate-pulse" />
          ) : (
            <form onSubmit={handleCourtCostSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="courtCost">Total Court Cost (PHP)</Label>
                <Input
                  id="courtCost"
                  type="number"
                  inputMode="decimal"
                  placeholder="e.g. 400"
                  className={fieldClass}
                  defaultValue={finance.courtCost ?? undefined}
                  aria-invalid={!!courtForm.formState.errors.courtCost}
                  {...courtForm.register('courtCost', { valueAsNumber: true })}
                />
                {courtForm.formState.errors.courtCost && (
                  <p className="text-small text-destructive">
                    {courtForm.formState.errors.courtCost.message}
                  </p>
                )}
              </div>
              <Button type="submit" className={`w-full ${btn}`} disabled={finance.isSavingCourtCost}>
                {finance.isSavingCourtCost ? 'Saving...' : 'Save Cost'}
              </Button>
            </form>
          )}
        </div>
      </section>

      <section>
        <SectionHead>Your share</SectionHead>
        <div className="space-y-3 rounded-box border border-border bg-card p-3.5">
          {finance.isLoading ? (
            <div className="h-11 bg-muted rounded-md animate-pulse" />
          ) : (
            <>
              <p className="text-small text-muted-foreground">
                Optional manual deduction if you also paid part of the session costs.
              </p>
              <form onSubmit={handlePersonalShareSubmit} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="personalShare">Your Share (PHP)</Label>
                  <Input
                    id="personalShare"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="e.g. 120"
                    className={fieldClass}
                    aria-invalid={!!personalShareForm.formState.errors.personalShare}
                    {...personalShareForm.register('personalShare', { valueAsNumber: true })}
                  />
                  {personalShareForm.formState.errors.personalShare && (
                    <p className="text-small text-destructive">
                      {personalShareForm.formState.errors.personalShare.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="personalShareNote">What it was for</Label>
                  <textarea
                    id="personalShareNote"
                    rows={3}
                    maxLength={PERSONAL_SHARE_NOTE_MAX}
                    placeholder="e.g. Court booking 300 + 1 tube of shuttles"
                    aria-invalid={!!personalShareForm.formState.errors.personalShareNote}
                    className="w-full min-w-0 resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-base leading-snug transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40"
                    {...personalShareForm.register('personalShareNote')}
                  />
                  {personalShareForm.formState.errors.personalShareNote && (
                    <p className="text-small text-destructive">
                      {personalShareForm.formState.errors.personalShareNote.message}
                    </p>
                  )}
                  {finance.personalShareNoteError && (
                    <p role="alert" className="text-small text-destructive">
                      Couldn’t load your saved note. Saving now would replace it.
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="submit" className={`flex-1 ${btn}`} disabled={finance.isSavingPersonalShare}>
                    {finance.isSavingPersonalShare ? 'Saving...' : 'Save Share'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={btn}
                    disabled={finance.isSavingPersonalShare || (finance.personalShareOverride === null && !finance.personalShareNote)}
                    onClick={() => void onResetPersonalShare()}
                  >
                    Clear Share
                  </Button>
                </div>
              </form>
              {finance.personalShareOverride !== null && (
                <p className="text-small text-muted-foreground">
                  Manual share active and deducted from net profit.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <section>
        <SectionHead>Net cash summary</SectionHead>
        <div className="rounded-box border border-border bg-card px-3.5">
          {finance.isLoading ? (
            <div className="space-y-2 py-3.5">
              <div className="h-6 bg-muted rounded-md animate-pulse" />
              <div className="h-6 bg-muted rounded-md animate-pulse" />
              <div className="h-6 bg-muted rounded-md animate-pulse" />
            </div>
          ) : !pnlComplete ? (
            <p className="py-3.5 text-body text-muted-foreground">
              Log shuttle usage and court cost to see P&amp;L.
            </p>
          ) : (
            <dl className="divide-y divide-border text-body tabular-nums">
              <div className="flex min-h-11 items-center justify-between">
                <dt className="text-muted-foreground">Revenue</dt>
                <dd>{formatPeso(finance.revenue)}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between">
                <dt className="text-muted-foreground">Shuttle Cost</dt>
                <dd>{formatPeso(finance.shuttleCost)}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between">
                <dt className="text-muted-foreground">Court Cost</dt>
                <dd>{formatPeso(finance.courtCost ?? 0)}</dd>
              </div>
              <div className="py-2.5">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Your Share</dt>
                  <dd>{formatPeso(finance.effectivePersonalShare)}</dd>
                </div>
                {finance.personalShareNote && (
                  <p className="mt-0.5 whitespace-pre-line break-words text-small text-muted-foreground">
                    {finance.personalShareNote}
                  </p>
                )}
              </div>
              <div className="flex min-h-14 items-center justify-between">
                <dt className="font-semibold">
                  {finance.profit >= 0 ? 'Net Cash In' : 'Net Cash Out'}
                </dt>
                <dd
                  className={`text-title font-[650] ${
                    finance.profit >= 0 ? 'text-foreground' : 'text-destructive'
                  }`}
                >
                  {formatPeso(finance.profit)}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      <div className="pt-6">
        <RosterPanel sessionId={sessionId ?? ''} paymentOnly />
      </div>

      <ManualBatchPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        batches={finance.availableManualBatches}
        selectedBatchIds={manualRows.map((row) => row.batchId)}
        onAddBatch={handleAddManualBatch}
      />
    </div>
  )
}
