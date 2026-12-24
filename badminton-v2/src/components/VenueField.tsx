import { useCallback, useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CheckboxField } from '@/components/CheckboxField'
import { VENUE_NAME_MAX, addVenue, findVenue, isOtherVenue, loadVenues, venueDraft, venueName, type Venue, type VenueDraft } from '@/lib/venues'

const OTHER = 'other', NONE = 'none'
/** Same look as the other selects: color-scheme pinned so the native popup follows the theme. */
const SELECT_CLASS =
  'h-11 w-full rounded-lg border border-input bg-background px-2.5 text-base [color-scheme:light] disabled:opacity-60 dark:[color-scheme:dark] dark:bg-input/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/**
 * State of the venue field in a session form. `active` false (a closed dialog) does not read the list.
 * `save` returns the name for `sessions.venue`, or `undefined` if the field has an error and the form must stop.
 */
export function useVenueField(saved: string | null, active = true) {
  const [draft, setDraft] = useState<VenueDraft>(() => venueDraft(saved))
  const [venues, setVenues] = useState<Venue[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    loadVenues()
      .then((v) => { if (!cancelled) { setVenues(v); setFailed(false) } })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [active])

  const reset = useCallback((name: string | null) => { setDraft(venueDraft(name)); setMissing(false) }, [])
  const list = venues ?? []

  /** Throws if the venue could not be added to the list. */
  async function save(): Promise<string | null | undefined> {
    const name = venueName(draft, list)
    if (draft.other && !name) { setMissing(true); return undefined }
    if (name && draft.keep && !failed && isOtherVenue(draft, list) && !findVenue(list, name)) await addVenue(name)
    return name
  }

  return { draft, change: (d: VenueDraft) => { setDraft(d); setMissing(false) }, reset, save, venues, failed, missing, name: venueName(draft, list) }
}

/** Select the venue from the list, or "Other venue…" and type it. */
export function VenueField({ id, field }: { id: string; field: ReturnType<typeof useVenueField> }) {
  const { draft, change, venues, failed, missing } = field
  const other = venues !== null && isOtherVenue(draft, venues)

  if (failed) {
    return (
      <div className="space-y-1">
        <Label htmlFor={id}>Venue</Label>
        <Input id={id} value={draft.name} maxLength={VENUE_NAME_MAX} aria-describedby={`${id}-failed`} onChange={(e) => change({ ...draft, name: e.target.value })} />
        <p id={`${id}-failed`} role="status" className="text-cap text-muted-foreground">The venue list did not load. Type the name.</p>
      </div>
    )
  }

  function select(value: string) {
    if (value === OTHER) change({ name: '', other: true, keep: false })
    else change(venueDraft(value === NONE ? null : venues?.find((v) => v.id === value)?.name))
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor={id}>Venue</Label>
        {venues === null ? (
          <select id={id} disabled className={SELECT_CLASS}><option>{draft.name || 'Loading…'}</option></select>
        ) : (
          <select id={id} className={SELECT_CLASS} value={other ? OTHER : findVenue(venues, draft.name)?.id ?? NONE} onChange={(e) => select(e.target.value)}>
            <option value={NONE}>No venue yet</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            <option value={OTHER}>Other venue…</option>
          </select>
        )}
      </div>
      {other && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-other`}>Name of the other venue</Label>
          <Input
            id={`${id}-other`}
            value={draft.name}
            maxLength={VENUE_NAME_MAX}
            aria-invalid={missing}
            aria-describedby={missing ? `${id}-error` : undefined}
            onChange={(e) => change({ ...draft, name: e.target.value, other: true })}
          />
          {missing && <p id={`${id}-error`} role="alert" className="text-small text-destructive">Type the name of the venue.</p>}
          <div className="pt-1">
            <CheckboxField id={`${id}-keep`} label="Keep this venue in the list" checked={draft.keep} onChange={(keep) => change({ ...draft, keep, other: true })} />
          </div>
        </div>
      )}
    </div>
  )
}
