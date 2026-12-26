import { useState, useEffect, useRef, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { usePastSeasonCards, useSeasonBadges, useSeasonStats, type PastSeasonCard, type SeasonStatsLoad } from '@/hooks/useSeasonStats'
import { useSeasonStatus } from '@/hooks/useSeasonStatus'
import { useNotifications } from '@/contexts/NotificationContext'
import { supabase } from '@/lib/supabase'
import { userTopic } from '@/lib/liveChannel'
import { listenLive } from '@/hooks/useLiveChannel'
import { createCoalescedRunner, profileRefreshDelay } from '@/lib/realtimePolicy'
import { boardScope, localToday } from '@/lib/season'
import { seasonStartLine, seasonSummaryLine } from '@/lib/seasonCopy'
import { SeasonSections, SectionError, SectionHeader } from '@/components/profile/SeasonSections'
import { resizeImageFile } from '@/lib/imageResize'
import { toast } from 'sonner'
import { Avatar } from '@/components/Avatar'
import { ThemeToggle } from '@/components/ThemeToggle'
import { EmailSwitch } from '@/components/profile/EmailSwitch'
import { emailsAvailable } from '@/lib/emails'
import { useTheme } from '@/hooks/useTheme'
import { Camera, ChevronRight, Flame, Snowflake, Trophy } from '@/components/icons'
import { ROUTINES, exerciseCountText, fetchWarmupCount, type Routine } from '@/lib/warmups'
import { APP_BUILD_STAMP } from '@/lib/appBuild'
import { copyText } from '@/lib/copyText'

/**
 * The build this browser is running, so a bug report can name a commit. Tapping
 * copies it — a player pasting one line beats asking them to screenshot a page.
 */
function BuildStamp() {
  async function handleCopy() {
    if (await copyText(APP_BUILD_STAMP)) {
      toast.success('Version copied')
      return
    }

    // Some browsers refuse both copy paths. Showing the text is still useful —
    // it can be read out or long-pressed — so this is not worth an error toast.
    toast.info(APP_BUILD_STAMP)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy this app version"
      className="mx-auto mt-6 block select-all rounded-md px-2 py-1 touch:min-h-11 text-cap text-muted-foreground tabular-nums transition-colors hover:bg-muted"
    >
      {APP_BUILD_STAMP}
    </button>
  )
}

interface NicknameRow {
  nickname: string | null
  avatar_url: string | null
}

const MAX_AVATAR_DIM = 1024
const MAX_AVATAR_BYTES = 1 * 1024 * 1024 // enforced after client-side resize/compression below
const MAX_AVATAR_INPUT_BYTES = 20 * 1024 * 1024 // reject absurdly large originals before we even try to process them

/** A grouped list: one bordered container, hairlines between rows. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <SectionHeader title={title} />
      <div className="divide-y divide-border overflow-hidden rounded-box border border-border bg-card">{children}</div>
    </section>
  )
}

const ROW = 'flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left'
const LINK_ROW = `${ROW} transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`

/**
 * "Your 2026 season · 21 sessions · 88 games", opening that season's page. No board place: computing it
 * would mean a full past-season board read on every profile open; the place lives on the year page.
 */
function PastSeasonLink({ card }: { card: PastSeasonCard }) {
  return (
    <Link to={`/profile/season/${card.season.id}`} className={LINK_ROW}>
      <Trophy className="h-[18px] w-[18px] shrink-0 text-gold-ink" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-body font-medium text-foreground">Your {card.season.id} season</span>
        <span className="block text-small text-muted-foreground tabular-nums">{seasonSummaryLine(card.sessions, card.games)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

/** Opens /profile/warmups or /profile/cooldown. The count is left out while loading or if it fails, never shown as 0. */
function RoutineLink({ routine }: { routine: Routine }) {
  const meta = ROUTINES[routine]
  const Icon = routine === 'warmup' ? Flame : Snowflake
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    let live = true
    fetchWarmupCount(routine).then((n) => { if (live) setCount(n) }, () => {})
    return () => { live = false }
  }, [routine])
  return (
    <Link to={meta.path} className={LINK_ROW}>
      <Icon className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="flex-1 text-body font-medium text-foreground">{meta.title}</span>
      {count !== null && <span className="text-small text-muted-foreground tabular-nums">{exerciseCountText(count)}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

/** The "Past seasons" group: one row per past season played. Hidden when there is none. */
function PastSeasons({ load }: { load: ReturnType<typeof usePastSeasonCards> }) {
  if (load.error) {
    return (
      <section>
        <SectionHeader title="Past seasons" />
        <SectionError what="your past seasons" onRetry={load.refresh} />
      </section>
    )
  }
  if (load.cards === null) return <div className="h-12 rounded-box bg-muted animate-pulse" />
  if (load.cards.length === 0) return null
  return (
    <Group title="Past seasons">
      {load.cards.map((card) => <PastSeasonLink key={card.season.id} card={card} />)}
    </Group>
  )
}

export function ProfileView() {
  const { user, isLoading: authLoading } = useAuth()
  const { isDarkAvailable } = useTheme()
  // My Profile shows the current season only; past seasons open their own page.
  const [today] = useState(localToday)
  const scope = useMemo(() => boardScope(null, today), [today])
  const seasonStats = useSeasonStats(user?.id, scope)
  const badges = useSeasonBadges(user?.id, scope)
  const pastCards = usePastSeasonCards(user?.id, today)
  const { status: liveStatus, retry: retryStatus } = useSeasonStatus(scope)
  // A live re-read keeps the last settled status on screen, so a recorded result never flashes the Stats
  // back to a skeleton. (Derived state, set during render: React's pattern for it.)
  const [settledStatus, setSettledStatus] = useState(liveStatus)
  if (liveStatus.kind !== 'loading' && liveStatus !== settledStatus) setSettledStatus(liveStatus)
  const status = liveStatus.kind === 'loading' && settledStatus.kind === 'ready' ? settledStatus : liveStatus
  const { refresh: refreshStats } = seasonStats
  const { refresh: refreshBadges } = badges
  const { markAllRead } = useNotifications()
  const [nickname, setNickname] = useState('')
  const [editingNickname, setEditingNickname] = useState(false)
  const [savingNickname, setSavingNickname] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  // Mark notifications as read when visiting profile
  useEffect(() => { markAllRead() }, [markAllRead])

  useEffect(() => {
    if (!user) return
    supabase.from('profiles').select('nickname, avatar_url').eq('id', user.id).maybeSingle()
      .then(({ data }) => {
        // A failed or empty read still ends the wait: the heading then falls back to the account name.
        setProfileLoaded(true)
        if (!data) return
        const row = data as NicknameRow
        setNickname(row.nickname ?? '')
        setAvatarUrl(row.avatar_url)
      })
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    // A result of one of my games added/changed/removed, or a session of mine finishing, is the "something changed"
    // signal for the stats and the season status (the "starts with" line). `my_results` comes from migration 105;
    // `player_stats` is the old counter's message, kept until the counters are removed (migration 106).
    // Several messages can arrive together, so they are coalesced into one re-read.
    const reload = createCoalescedRunner(() => { refreshStats(); retryStatus() }, () => profileRefreshDelay())
    const stopListening = listenLive(userTopic(user.id), (message) => {
      if (message.table === 'my_results' || message.table === 'player_stats') reload.schedule()
    })
    return () => {
      reload.cancel()
      stopListening()
    }
  }, [user?.id, refreshStats, retryStatus])

  // Badges (and their early-season hold) can only change when a session completes, which the status's
  // played-session count shows. Re-reading them on every recorded game would be a full awards read each.
  const playedCount = liveStatus.kind === 'ready' ? liveStatus.played.length : null
  const lastPlayedCount = useRef<number | null>(null)
  useEffect(() => {
    if (playedCount === null) return
    if (lastPlayedCount.current !== null && lastPlayedCount.current !== playedCount) refreshBadges()
    lastPlayedCount.current = playedCount
  }, [playedCount, refreshBadges])

  async function handleSaveNickname() {
    if (!user) return
    setSavingNickname(true)
    const { error } = await supabase.from('profiles').update({ nickname: nickname.trim() || null } as never).eq('id', user.id)
    if (error) toast.error(error.message)
    else { toast.success('Nickname saved'); setEditingNickname(false) }
    setSavingNickname(false)
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !user) return

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file')
      return
    }
    if (file.size > MAX_AVATAR_INPUT_BYTES) {
      toast.error('Image is too large')
      return
    }

    setUploadingAvatar(true)
    try {
      const resized = await resizeImageFile(file, MAX_AVATAR_DIM, MAX_AVATAR_BYTES)

      const path = `${user.id}/avatar`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, resized, { upsert: true, cacheControl: '3600', contentType: 'image/jpeg' })
      if (uploadError) { toast.error(uploadError.message); return }

      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path)
      const bustedUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: bustedUrl } as never)
        .eq('id', user.id)
      if (updateError) { toast.error(updateError.message); return }

      setAvatarUrl(bustedUrl)
      toast.success('Profile picture updated')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to process image')
    } finally {
      setUploadingAvatar(false)
    }
  }

  if (authLoading) return <div className="p-6">Loading…</div>

  if (!user) {
    return (
      <div className="h-dvh flex flex-col items-center justify-center gap-3">
        <p className="text-muted-foreground">Please sign in to view your profile.</p>
      </div>
    )
  }

  const displayName = (user.user_metadata?.full_name as string | undefined) ?? user.email ?? 'Player'

  // The Stats wait for the season status too: with nothing played yet they sit under "Your 2027 season starts
  // with the Nov 22 session", and a failed status read is an error, not zeros without that line.
  const stats: SeasonStatsLoad =
    status.kind === 'error'
      ? { ...seasonStats, error: seasonStats.error ?? new Error('season status failed to load'), refresh: () => { retryStatus(); seasonStats.refresh() } }
      : status.kind === 'loading'
        ? { ...seasonStats, stats: null, cheers: null, isLoading: true }
        : seasonStats
  const lead =
    status.kind === 'ready' && scope.isCurrent && status.played.length === 0
      ? seasonStartLine(scope.season, status.nextDate, 'Your')
      : null

  // The nickname is the heading. Without one, the Google name (or the email) stands in; the email line then only
  // shows when it says something the heading does not.
  const heading = nickname.trim() || displayName
  const showEmail = !!user.email && heading !== user.email

  return (
    <div className="mx-auto max-w-lg space-y-7 px-5 pt-7 pb-8">
      {/* Header: avatar (tap to change), nickname, email */}
      <div className="px-hero flex items-center gap-4 pixel:gap-3">
        <button
          type="button"
          onClick={() => avatarInputRef.current?.click()}
          disabled={uploadingAvatar}
          aria-label="Change profile picture"
          title="Change profile picture"
          className="relative shrink-0 rounded-full transition-transform duration-150 ease-out-quint active:scale-[0.97] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transform-none"
        >
          <Avatar url={avatarUrl} playerId={user.id} name={displayName} size={64} pixelSize="profile" />
          <span className="absolute -right-0.5 -bottom-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-background bg-secondary text-foreground" aria-hidden="true">
            <Camera className="h-3 w-3" />
          </span>
        </button>
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
        {editingNickname ? (
          <div className="min-w-0 flex-1">
            <input
              autoFocus
              type="text"
              aria-label="Nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Add a nickname…"
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={handleSaveNickname}
                disabled={savingNickname}
                className="h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-transform duration-150 ease-out-quint hover:bg-primary/90 active:scale-[0.97] disabled:opacity-50 motion-reduce:transform-none"
              >
                {savingNickname ? 'Saving…' : 'Save'}
              </button>
              <button
                onClick={() => setEditingNickname(false)}
                className="h-11 rounded-md border border-border px-3 text-sm text-muted-foreground transition-transform duration-150 ease-out-quint hover:text-foreground active:scale-[0.97] motion-reduce:transform-none"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              {profileLoaded ? (
                // Pixel letters are wide: a name of more than 7 letters gets the smaller size, so it does not break in the middle.
                <h1 className={`break-words text-display font-[650] tracking-[-0.025em] ${heading.length > 7 ? 'pixel:text-title' : ''}`}>{heading}</h1>
              ) : (
                <div className="my-1 h-7 w-32 rounded-md bg-muted animate-pulse" />
              )}
              {showEmail && <p className="break-words text-small text-muted-foreground">{user.email}</p>}
              {uploadingAvatar && <p className="mt-0.5 text-cap text-muted-foreground">Uploading…</p>}
            </div>
            <button
              onClick={() => setEditingNickname(true)}
              aria-label="Edit nickname"
              title="Edit nickname"
              className="min-h-11 touch:min-w-11 shrink-0 rounded-md px-2 text-sm font-semibold text-primary-ink transition-transform duration-150 ease-out-quint hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
            >
              Edit
            </button>
          </>
        )}
      </div>

      <SeasonSections scope={scope} stats={stats} badges={badges} lead={lead} />

      {/* One row per past season played */}
      <PastSeasons load={pastCards} />

      <Group title="Exercises">
        <RoutineLink routine="warmup" />
        <RoutineLink routine="cooldown" />
      </Group>

      {emailsAvailable && (
        <Group title="Notifications">
          <div className={ROW}>
            <span className="flex-1 text-body font-medium text-foreground">Emails</span>
            <EmailSwitch userId={user.id} />
          </div>
        </Group>
      )}

      {isDarkAvailable && (
        <Group title="App">
          <div className={ROW}>
            <span className="flex-1 text-body font-medium text-foreground">Theme</span>
            <ThemeToggle />
          </div>
        </Group>
      )}

      <div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="-ml-2 min-h-11 rounded-md px-2 text-body font-semibold text-destructive transition-transform duration-150 ease-out-quint hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
        >
          Sign out
        </button>
        <BuildStamp />
      </div>
    </div>
  )
}

export default ProfileView
