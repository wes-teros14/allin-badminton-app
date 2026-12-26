import { useState, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import { DateTile } from '@/components/DateTile'
import { HomeStrip } from '@/components/HomeStrip'
import { SessionMeta } from '@/components/SessionMeta'
import { PaymentStatusLine } from '@/components/PaymentStatusLine'
import { loadNextSession, type NextSessionResult } from '@/lib/nextSession'
// 64 px pixel art: show it only at 64 or 128 px.
import logoArt from '@/assets/nav/home.png'

const MAX_CHARS = 1000
const PH_LOCALE = 'en-PH'
const PH_TZ = 'Asia/Manila'

function formatUpdatedAt(iso: string): string {
  const d = new Date(iso)
  const date = d.toLocaleDateString(PH_LOCALE, { timeZone: PH_TZ, month: 'short', day: 'numeric', year: 'numeric' })
  const time = d.toLocaleTimeString(PH_LOCALE, { timeZone: PH_TZ, hour: 'numeric', minute: '2-digit', hour12: true })
  return `${date} · ${time}`
}

function BulletinBoard({ isAdmin }: { isAdmin: boolean }) {
  const [content, setContent] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('announcements')
      .select('content, updated_at')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        setContent((data as { content: string | null; updated_at: string } | null)?.content ?? null)
        setUpdatedAt((data as { content: string | null; updated_at: string } | null)?.updated_at ?? null)
        setIsLoading(false)
      })
  }, [])

  async function handleSave() {
    setSaving(true)
    const { error } = await supabase
      .from('announcements')
      .update({ content: draft.trim() || null, updated_at: new Date().toISOString() })
      .eq('id', 1)
    if (error) {
      toast.error(error.message)
    } else {
      setContent(draft.trim() || null)
      setUpdatedAt(new Date().toISOString())
      setEditing(false)
    }
    setSaving(false)
  }

  function handleEdit() {
    setDraft(content ?? '')
    setEditing(true)
  }

  function handleCancel() {
    setEditing(false)
    setDraft('')
  }

  if (isLoading) {
    return <div className="mx-5 h-24 rounded-box bg-muted animate-pulse" />
  }

  return (
    <section aria-labelledby="notice-board-heading" className="text-left">
      <div className="flex items-baseline justify-between px-5 pb-2 pt-5">
        <h2 id="notice-board-heading" className="text-small font-semibold text-muted-foreground">Notice board</h2>
        {isAdmin && !editing && (
          <button
            onClick={handleEdit}
            className="-my-3 min-h-11 text-small font-medium text-primary-ink transition-colors hover:text-foreground"
          >
            {content ? 'Edit notice' : 'Add notice'}
          </button>
        )}
      </div>

      <div className="px-cork border-y border-border px-5 py-4">
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, MAX_CHARS))}
              rows={15}
              placeholder="Write an announcement..."
              className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="text-right text-cap tabular-nums text-muted-foreground">{draft.length}/{MAX_CHARS}</p>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="min-h-11 flex-1 rounded-lg bg-primary text-body font-semibold text-primary-foreground transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button
                onClick={handleCancel}
                disabled={saving}
                className="min-h-11 flex-1 rounded-lg bg-muted text-body font-semibold transition-transform duration-150 ease-out-quint active:scale-[0.97] motion-reduce:transform-none disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : content ? (
          <div className="space-y-2">
            <p className="whitespace-pre-wrap text-body">{content}</p>
            {updatedAt && (
              <p className="text-cap text-muted-foreground">Updated {formatUpdatedAt(updatedAt)}</p>
            )}
          </div>
        ) : (
          <p className="text-body text-muted-foreground">No notices yet.</p>
        )}
      </div>
    </section>
  )
}

/** Player-facing word for the state of a session the player registered for. Same words as the Sessions list. */
const NEXT_STATUS: Record<string, { label: string; className: string }> = {
  in_progress: { label: 'Live', className: 'text-live' },
  schedule_locked: { label: 'Schedule Ready', className: 'text-gold-ink' },
  registration_open: { label: 'Registered', className: 'text-success-ink' },
  registration_closed: { label: 'Closed', className: 'text-muted-foreground' },
}

/** The next session, read once when Home mounts (lib/nextSession). Null while it loads. */
function useNextSession(playerId: string | undefined): NextSessionResult | null {
  const [result, setResult] = useState<NextSessionResult | null>(null)

  useEffect(() => {
    setResult(null)
    if (!playerId) return
    let cancelled = false
    loadNextSession(playerId)
      .then((r) => { if (!cancelled) setResult(r) })
      .catch((e: unknown) => { if (!cancelled) setResult({ kind: 'error', message: e instanceof Error ? e.message : String(e) }) })
    return () => { cancelled = true }
  }, [playerId])

  return result
}

/**
 * "Your next session". A failed read says so; it never falls
 * back to the empty text, because "no session" on an error tells the player the opposite of the truth.
 */
function NextSessionSection({ result }: { result: NextSessionResult | null }) {
  let body: ReactNode
  const ticket = result?.kind !== 'error' ? result?.session ?? null : null
  if (result === null) {
    body = (
      <div className="flex items-center gap-3.5 px-5 py-3.5" aria-hidden="true">
        <div className="h-[62px] w-[50px] rounded-lg bg-muted animate-pulse" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
        </div>
      </div>
    )
  } else if (result.kind === 'error') {
    body = (
      <p role="alert" className="px-5 py-4 text-body text-destructive">
        Could not load your next session. Reload the page to try again.
      </p>
    )
  } else if (result.session === null) {
    body = <p className="px-5 py-4 text-body text-muted-foreground">You are not registered for a session.</p>
  } else {
    const s = result.session
    const live = s.status === 'in_progress'
    const status = NEXT_STATUS[s.status]
    const owes = s.paymentState === 'unpaid' || s.paymentState === 'submitted'
    body = (
      <Link
        to={`/sessions/${s.id}`}
        className="px-ticket-row flex items-start gap-3.5 px-5 py-3.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <DateTile date={s.date} time={s.time} live={live} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-lead font-semibold leading-tight tracking-[-0.01em]">{s.name}</p>
            {status && <span className={`shrink-0 whitespace-nowrap text-small font-semibold ${status.className}`}>{status.label}</span>}
          </div>
          <SessionMeta
            className="mt-1"
            duration={s.duration}
            price={s.price}
            courtCount={s.court_count}
            venue={s.venue}
            hideCost={live}
          />
          {owes && <PaymentStatusLine state={s.paymentState} className="mt-1 text-small" />}
        </div>
      </Link>
    )
  }

  return (
    <section aria-labelledby="next-session-heading">
      <h2 id="next-session-heading" className="px-5 pb-2 pt-5 text-small font-semibold text-muted-foreground">Your next session</h2>
      <div className={`border-y border-border ${ticket ? `px-ticket px-bleed ${ticket.status === 'in_progress' ? 'px-ticket-live' : ''}` : 'px-list px-bleed'}`}>{body}</div>
    </section>
  )
}

export function HomeView() {
  const { user, role, isLoading } = useAuth()
  const nextSession = useNextSession(user?.id)

  function registerWithGoogle() {
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
  }

  if (isLoading) {
    return (
      <div className="h-dvh flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="space-y-3">
            <img src={logoArt} alt="Badminton Tayo" className="mx-auto h-32 w-32 [image-rendering:pixelated]" />
            <div className="space-y-2">
              <h1 className="text-display font-[650] tracking-[-0.025em] text-primary-ink">Badminton Tayo!</h1>
              <p className="text-body text-muted-foreground">Game Na Kahit Walang Warm Up</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-title font-semibold tracking-[-0.01em]">Register for upcoming games</h2>
            <p className="text-body text-muted-foreground">
              Join the group, see available sessions, and get your match schedule from one simple player app.
            </p>
          </div>

          <button
            onClick={registerWithGoogle}
            className="min-h-11 w-full rounded-lg bg-primary px-8 py-3 font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out-quint hover:bg-primary/90 active:scale-[0.97] motion-reduce:transform-none"
          >
            Sign In / Register
          </button>

          <p className="text-cap text-muted-foreground">
            Existing players can use the same Google account to continue.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-sm pb-16 sm:max-w-md md:max-w-lg">
      <div className="flex items-start gap-3 px-5 pb-1 pt-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-display font-[650] tracking-[-0.025em]">Welcome back!</h1>
          <p className="mt-1 text-body text-muted-foreground">
            Check <span className="font-medium text-foreground">Sessions</span> to register and see your schedule.
          </p>
        </div>
        <img src={logoArt} alt="Badminton Tayo" className="h-16 w-16 shrink-0 [image-rendering:pixelated]" />
      </div>
      {/* The box keeps its height while the session loads, so the page does not move. */}
      {nextSession?.kind !== 'error' && (
        <div className="min-h-24 px-5 pt-3.5 box-content">
          {nextSession && <HomeStrip next={nextSession.session} finishedToday={nextSession.finishedToday} />}
        </div>
      )}
      <NextSessionSection result={nextSession} />
      <BulletinBoard isAdmin={role === 'admin'} />
    </div>
  )
}

export default HomeView
