import { useEffect, useId, useState } from 'react'
import { Pencil } from '@/components/icons'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Session } from '@/hooks/useSession'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { OpenPlayCheckbox } from '@/components/OpenPlayCheckbox'
import { CheckboxField } from '@/components/CheckboxField'
import { VenueField, useVenueField } from '@/components/VenueField'
import { canChangeOpenPlay } from '@/lib/sessionSteps'
import { emailsAvailable, pingEmails } from '@/lib/emails'
import { localToday } from '@/lib/season'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'

/**
 * Edit a session's details after Setup (temporary_files/finance-scroll-and-session-notes-poc.html).
 * Same fields as SetupCard minus the scheduled registration open, which only
 * means anything before registration opens.
 *
 * - Court count locks once Live: games are already assigned to courts.
 * - Price warns once anyone has paid: revenue is paid count × price
 *   (get_session_finance), so it re-prices money already collected.
 * - Date warns on a finished session: it reorders history, and with it
 *   attendance streaks.
 * - Open play locks with the schedule: a session with games cannot be open play.
 *
 * Pass `open` and `onOpenChange` to open it from somewhere else (the ⋯ menu on admin pages); the dialog then
 * shows no Edit button of its own.
 */
export function EditSessionDialog({
  session,
  onSaved,
  open: controlledOpen,
  onOpenChange,
}: {
  session: Session
  onSaved: () => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const controlled = controlledOpen !== undefined
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = controlled ? controlledOpen : uncontrolledOpen
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [duration, setDuration] = useState('')
  const [price, setPrice] = useState('')
  const [courtCount, setCourtCount] = useState('')
  const [notes, setNotes] = useState('')
  const [openPlay, setOpenPlay] = useState(false)
  const [emailPlayers, setEmailPlayers] = useState(false)
  const [paidCount, setPaidCount] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const ids = useId()
  const venueField = useVenueField(session.venue, open)
  const venue = venueField.name

  const courtsLocked = session.status === 'in_progress' || session.status === 'complete'
  const openPlayLocked = !canChangeOpenPlay(session.status)
  const originalPrice = session.price != null ? String(session.price) : ''

  function setOpen(next: boolean) {
    if (controlled) onOpenChange?.(next)
    else setUncontrolledOpen(next)
  }

  // Reset the draft from the saved row each time the dialog opens (not on every refetch, which would wipe
  // what is being typed), so a cancelled edit never leaks into the next.
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName(session.name)
      setDate(session.date)
      setTime(session.time ?? '')
      setDuration(session.duration ?? '')
      setPrice(originalPrice)
      venueField.reset(session.venue)
      setCourtCount(String(session.court_count))
      setNotes(session.session_notes ?? '')
      setOpenPlay(session.open_play)
      setEmailPlayers(false)
      setPaidCount(null)
    }
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    // Paid status is not readable as a column since migration 101; staff_session_payments returns it (admin dialog).
    supabase
      .rpc('staff_session_payments', { p_session_id: session.id })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) { toast.error(`Could not check payments: ${error.message}`); return }
        setPaidCount((data ?? []).filter((r) => r.paid).length)
      })
    return () => { cancelled = true }
  }, [open, session.id])

  async function handleSave() {
    if (!name.trim() || !date) { toast.error('Session name and date are required'); return }
    const parsedCourtCount = Number(courtCount)
    if (!courtsLocked && (!Number.isInteger(parsedCourtCount) || parsedCourtCount < 1)) {
      toast.error('Court count must be a whole number of at least 1')
      return
    }

    setSaving(true)
    let savedVenue: string | null | undefined
    try {
      savedVenue = await venueField.save()
    } catch (e) {
      toast.error(`Could not keep the venue: ${e instanceof Error ? e.message : String(e)}`)
    }
    if (savedVenue === undefined) { setSaving(false); return }
    const { error } = await supabase
      .from('sessions')
      .update({
        name: name.trim(),
        date,
        venue: savedVenue,
        time: time || null,
        duration: duration || null,
        price: price !== '' ? Number(price) : null,
        session_notes: notes.trim() || null,
        ...(courtsLocked ? {} : { court_count: parsedCourtCount }),
        ...(openPlayLocked ? {} : { open_play: openPlay }),
      })
      .eq('id', session.id)
    if (error) { setSaving(false); toast.error(error.message); return }
    if (canEmail && emailPlayers) {
      const { data: count, error: emailError } = await supabase.rpc('queue_session_changed_email', {
        p_session_id: session.id,
        p_before: { date: session.date, time: session.time, venue: session.venue },
      })
      if (emailError) toast.error(`Session updated, but the emails were not sent: ${emailError.message}`)
      else {
        void pingEmails()
        toast.success(count === 0 ? 'Session updated. No players to email.' : 'Session updated. The players get an email.')
      }
    } else {
      toast.success('Session updated')
    }
    setSaving(false)
    setOpen(false)
    onSaved()
  }

  const priceChanged = price !== originalPrice
  const dateChanged = date !== session.date
  // The email is about where and when to play, so it is offered only for those changes and only before the session.
  const canEmail =
    emailsAvailable && session.status !== 'setup' && session.status !== 'complete' && date >= localToday() &&
    (dateChanged || time !== (session.time ?? '') || venue !== session.venue)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger render={<Button variant="outline" className="h-11 shrink-0 px-3.5 text-body" />}>
          <Pencil aria-hidden="true" />
          Edit
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-box sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lead font-[650]">Edit session</DialogTitle>
          <DialogDescription>Changes show to players straight away.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor={`${ids}-name`}>Session name</Label>
            <Input id={`${ids}-name`} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <div className="flex-1 min-w-0 space-y-1">
              <Label htmlFor={`${ids}-date`}>Date</Label>
              <Input id={`${ids}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <Label htmlFor={`${ids}-time`}>Time</Label>
              <Input id={`${ids}-time`} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          {dateChanged && session.status === 'complete' && (
            <p role="status" className="rounded-md bg-muted px-3 py-2 text-small text-gold-ink">
              This session is finished. Moving its date reorders it in history and can change attendance streaks.
            </p>
          )}
          <div className="flex gap-2">
            <div className="flex-1 min-w-0 space-y-1">
              <Label htmlFor={`${ids}-duration`}>Duration (hrs)</Label>
              <Input id={`${ids}-duration`} type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <Label htmlFor={`${ids}-price`}>Price (PHP)</Label>
              <Input id={`${ids}-price`} type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>
          {priceChanged && paidCount != null && paidCount > 0 && (
            <p role="status" className="rounded-md bg-muted px-3 py-2 text-small text-gold-ink">
              {paidCount} {paidCount === 1 ? 'player has' : 'players have'} already paid{originalPrice ? ` ₱${originalPrice}` : ''}.
              Finance will count each of them at ₱{price || '0'} instead.
            </p>
          )}
          <VenueField id={`${ids}-venue`} field={venueField} />
          <div className="space-y-1">
            <Label htmlFor={`${ids}-courts`}>Court count</Label>
            <Input
              id={`${ids}-courts`}
              type="number"
              min="1"
              step="1"
              value={courtCount}
              disabled={courtsLocked}
              aria-describedby={courtsLocked ? `${ids}-courts-why` : undefined}
              onChange={(e) => setCourtCount(e.target.value)}
            />
            {courtsLocked && (
              <p id={`${ids}-courts-why`} className="text-cap text-muted-foreground">Locked: games are already on courts.</p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${ids}-notes`}>Notes</Label>
            <textarea
              id={`${ids}-notes`}
              placeholder="e.g. 10 games | 21 pts/game"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
            />
            <p className="text-cap text-muted-foreground">Separate rules with | to show them as chips to players.</p>
          </div>
          {/* After the schedule is locked it cannot change, so a scheduled session does not show it. */}
          {(!openPlayLocked || session.open_play) && (
            <OpenPlayCheckbox id={`${ids}-open-play`} checked={openPlay} disabled={openPlayLocked} onChange={setOpenPlay} />
          )}
          {canEmail && (
            <CheckboxField id={`${ids}-email`} label="Email the players about this change" checked={emailPlayers} onChange={setEmailPlayers} />
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="h-11 px-4 text-body" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button className="h-11 px-4 text-body" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
