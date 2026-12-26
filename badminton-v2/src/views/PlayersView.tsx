import { useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Search } from '@/components/icons'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { usePlayers, type Player } from '@/hooks/usePlayers'
import { useAuth } from '@/hooks/useAuth'
import { useAnnouncerClips, type AnnouncerClip } from '@/hooks/useAnnouncerClips'
import { ClipRecorder } from '@/components/ClipRecorder'
import { Avatar } from '@/components/Avatar'
import { BottomSheet } from '@/components/BottomSheet'
import { ListGroup, SectionHead } from '@/components/ListGroup'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

type StatusFilter = 'all' | 'active' | 'inactive' | 'unrecorded'

/** Same pin as the Settings selects: the native popup follows the theme. */
const SELECT_CLASS =
  'h-11 w-full appearance-none rounded-lg border border-input bg-card pl-3 pr-9 text-base text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [color-scheme:light] dark:[color-scheme:dark]'

function matchesSearch(value: string | null | undefined, query: string) {
  return (value ?? '').toLowerCase().includes(query)
}

function displayName(player: Pick<Player, 'nickname' | 'nameSlug'>) {
  return player.nickname ?? player.nameSlug
}

/** A native select with a chevron drawn over it. */
function SelectBox({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select {...props} className={SELECT_CLASS}>{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  )
}

/**
 * A square two-part switch, e.g. "Status [Active | Inactive]". Each part is a button with
 * `aria-pressed`. With `clearable`, pressing the selected part again clears the value (Gender).
 */
function TwoPartSwitch<T extends string | boolean>({
  label,
  value,
  options,
  onChange,
  clearable = false,
  title,
}: {
  label: string
  value: T | null
  options: ReadonlyArray<readonly [T, string]>
  onChange: (value: T | null) => void
  clearable?: boolean
  title?: string
}) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-3.5 py-1.5" title={title}>
      <span className="min-w-0 text-body font-medium">
        {label}
        {/* A finger cannot hover, so the tooltip text shows under the label. */}
        {title && <span className="hidden text-cap font-normal text-muted-foreground touch:block">{title}</span>}
      </span>
      <div role="group" aria-label={label} className="inline-flex shrink-0 overflow-hidden rounded-md border border-input">
        {options.map(([option, text], i) => {
          const on = value === option
          return (
            <button
              key={String(option)}
              type="button"
              aria-pressed={on}
              onClick={() => { if (!on) onChange(option); else if (clearable) onChange(null) }}
              // Template string, not cn(): tailwind-merge reads text-small as a colour and would drop it.
              className={`min-h-11 min-w-12 px-3.5 text-small font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                i > 0 ? 'border-l border-input' : ''
              } ${on ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              {text}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const GENDER_OPTIONS = [['M', 'Male'], ['F', 'Female']] as const
const STATUS_OPTIONS = [[true, 'Active'], [false, 'Inactive']] as const
const GUEST_OPTIONS = [[true, 'Yes'], [false, 'No']] as const

/**
 * One player's fields in a bottom sheet. The nickname saves on Enter, on blur, and when the
 * sheet closes: closing by Escape, backdrop or swipe unmounts the input without a blur
 * event, so `onOpenChange(false)` flushes the draft (review H4).
 */
function PlayerSheet({
  player,
  open,
  onOpenChange,
  onSaveNickname,
  onUpdatePlayer,
  onToggleActive,
  onToggleGuest,
  nameCall,
  showPrivate,
}: {
  player: Player
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaveNickname: (id: string, nickname: string | null) => Promise<void>
  onUpdatePlayer: (id: string, updates: { gender?: 'M' | 'F' | null; level?: number | null }) => Promise<void>
  onToggleActive: (id: string, isActive: boolean) => Promise<void>
  onToggleGuest: (id: string, isGuest: boolean) => Promise<void>
  /** The announcer's recording controls; admin only, so absent for moderators. */
  nameCall?: React.ReactNode
  /** Email and level are admin only (migration 101); moderators don't receive them. */
  showPrivate: boolean
}) {
  const [draft, setDraft] = useState(player.nickname ?? '')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  /** The last value sent, so Enter, blur and close never save the same text twice. */
  const savedRef = useRef<string | null>(player.nickname)
  const nextValue = draft.trim() || null
  const dirty = nextValue !== savedRef.current

  async function commitNickname() {
    if (nextValue === savedRef.current) return
    savedRef.current = nextValue
    setStatus('saving')
    await onSaveNickname(player.id, nextValue)
    setStatus('saved')
  }

  function handleOpenChange(next: boolean) {
    if (!next) void commitNickname()
    onOpenChange(next)
  }

  const nicknameId = `nickname-${player.id}`

  return (
    <BottomSheet
      open={open}
      onOpenChange={handleOpenChange}
      title={displayName(player)}
      description={
        <>
          {player.nameSlug}
          {showPrivate && <> · {player.email ?? 'No email'}</>}
        </>
      }
    >
      <div className="space-y-4 pb-1">
        <div className="space-y-1.5">
          <Label htmlFor={nicknameId}>Nickname</Label>
          <Input
            id={nicknameId}
            type="text"
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setStatus('idle') }}
            onBlur={() => void commitNickname()}
            onKeyDown={(e) => {
              // Do not save while an IME is still composing a word.
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void commitNickname() }
            }}
            placeholder="Add nickname"
            enterKeyHint="done"
            className="h-11 text-base"
          />
          <p className="min-h-4 text-cap text-muted-foreground" aria-live="polite">
            {status === 'saving' ? 'Saving…' : status === 'saved' && !dirty ? 'Saved' : dirty ? 'Press Enter or close to save' : '\u00A0'}
          </p>
        </div>

        <ListGroup>
          <TwoPartSwitch
            label="Gender"
            value={player.gender}
            options={GENDER_OPTIONS}
            clearable
            onChange={(gender) => onUpdatePlayer(player.id, { gender })}
          />
          {showPrivate && (
            <div className="flex min-h-14 items-center justify-between gap-3 px-3.5 py-1.5">
              <label htmlFor={`level-${player.id}`} className="text-body font-medium">
                Level
                <span className="block text-cap font-normal text-muted-foreground">1 = Beginner, 10 = Advanced</span>
              </label>
              <SelectBox
                id={`level-${player.id}`}
                className="w-32"
                value={player.level ?? ''}
                onChange={(e) => onUpdatePlayer(player.id, { level: e.target.value ? +e.target.value : null })}
              >
                <option value="" className="bg-background text-foreground">Not set</option>
                {LEVELS.map((level) => (
                  <option key={level} value={level} className="bg-background text-foreground">{level}</option>
                ))}
              </SelectBox>
            </div>
          )}
          <TwoPartSwitch
            label="Status"
            value={player.isActive}
            options={STATUS_OPTIONS}
            onChange={(v) => { if (v !== null) void onToggleActive(player.id, v) }}
          />
          {/* A guest still plays and shows in session views, but never on an all-time board or award. */}
          <TwoPartSwitch
            label="Guest"
            value={player.isGuest}
            options={GUEST_OPTIONS}
            title="Guests are left off all-time leaderboards and awards"
            onChange={(v) => { if (v !== null) void onToggleGuest(player.id, v) }}
          />
        </ListGroup>

        {nameCall && (
          <div>
            <SectionHead as="h3" className="pt-0">Name call</SectionHead>
            {nameCall}
          </div>
        )}
      </div>
    </BottomSheet>
  )
}

function PlayerRow({ player, clipState, onOpen }: {
  player: Player
  /** Admin only: whether the announcer has this player's name. */
  clipState?: 'recorded' | 'missing'
  onOpen: () => void
}) {
  const status = !player.isActive
    ? { text: 'Inactive', className: 'font-semibold text-muted-foreground' }
    : player.isGuest
      ? { text: 'Guest', className: 'font-semibold text-gold-ink' }
      : { text: 'Active', className: 'font-medium text-muted-foreground' }
  const second = player.email ?? (player.nickname ? player.nameSlug : null)

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-16 w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Avatar url={undefined} playerId={player.id} name={displayName(player)} size={36} className={player.isActive ? '' : 'opacity-60'} />
        <span className="min-w-0 flex-1">
          <span className={`block break-words text-body font-semibold ${player.isActive ? '' : 'text-muted-foreground'}`}>
            {displayName(player)}
          </span>
          {second && <span className="block break-words text-small text-muted-foreground">{second}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-small ${status.className}`}>{status.text}</span>
          {clipState && (
            <span className="block text-cap text-muted-foreground">
              {clipState === 'recorded' ? 'Name call recorded' : 'No name call'}
            </span>
          )}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  )
}

export function PlayersView() {
  const { players, isLoading, updatePlayer, setActive, setGuest } = usePlayers()
  const { role } = useAuth()
  const isAdmin = role === 'admin'
  const { clips, save: saveClip, remove: removeClip, loadError: clipsError } = useAnnouncerClips()
  const unrecordedCount = players.filter((player) => player.isActive && !clips.has(player.id)).length
  const showClips = isAdmin && !clipsError

  const nameCall = (player: Player, clip: AnnouncerClip | undefined) =>
    showClips ? (
      <ClipRecorder
        label={displayName(player)}
        clip={clip}
        onSave={(wav) => saveClip(player.id, wav)}
        onDelete={() => removeClip(player.id)}
      />
    ) : undefined
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  /** The sheet keeps its player while it slides closed; `sheetOpen` drives the animation. */
  const [sheetId, setSheetId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  /** Bumped on every open, so the sheet's nickname draft starts from the saved value. */
  const [openCount, setOpenCount] = useState(0)

  async function saveNickname(id: string, nickname: string | null) {
    await updatePlayer(id, { nickname })
  }

  function openPlayer(id: string) {
    setSheetId(id)
    setOpenCount((n) => n + 1)
    setSheetOpen(true)
  }

  const activeCount = players.filter((player) => player.isActive).length
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const sheetPlayer = sheetId ? players.find((p) => p.id === sheetId) : undefined

  const visiblePlayers = [...players]
    .filter((player) => {
      if (statusFilter === 'active') return player.isActive
      if (statusFilter === 'inactive') return !player.isActive
      if (statusFilter === 'unrecorded') return player.isActive && !clips.has(player.id)
      return true
    })
    .filter((player) => {
      if (!normalizedQuery) return true
      return (
        matchesSearch(player.nameSlug, normalizedQuery) ||
        matchesSearch(player.nickname, normalizedQuery) ||
        matchesSearch(player.email, normalizedQuery)
      )
    })
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
      const aNick = Boolean(a.nickname)
      const bNick = Boolean(b.nickname)
      if (aNick !== bNick) return aNick ? -1 : 1
      return (a.nickname ?? a.nameSlug).localeCompare(b.nickname ?? b.nameSlug)
    })

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-8">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-display font-[650] tracking-[-0.025em]">Players</h1>
        {!isLoading && <span className="text-small tabular-nums text-muted-foreground">{activeCount} active</span>}
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search by name, nickname, or email"
            className="h-11 bg-card pl-9 text-base"
          />
        </div>
        <SelectBox
          aria-label="Filter players"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="w-[8.5rem]"
        >
          <option value="all" className="bg-background text-foreground">All</option>
          <option value="active" className="bg-background text-foreground">Active</option>
          <option value="inactive" className="bg-background text-foreground">Inactive</option>
          {showClips && (
            <option value="unrecorded" className="bg-background text-foreground">No name recording ({unrecordedCount})</option>
          )}
        </SelectBox>
      </div>

      {isAdmin && clipsError && (
        <p role="alert" className="mt-3 text-small text-destructive">
          Couldn’t load name recordings: {clipsError}
        </p>
      )}

      <div className="mt-4">
        {isLoading ? (
          <ListGroup>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-3.5 py-3">
                <div className="size-9 animate-pulse rounded-full bg-muted" />
                <div className="h-4 flex-1 animate-pulse rounded-md bg-muted" />
              </div>
            ))}
          </ListGroup>
        ) : players.length === 0 ? (
          <ListGroup>
            <p className="px-3.5 py-4 text-body text-muted-foreground">
              <span className="block font-semibold text-foreground">No players yet.</span>
              Players show here when they sign in for the first time.
            </p>
          </ListGroup>
        ) : visiblePlayers.length === 0 ? (
          <ListGroup>
            <p className="px-3.5 py-4 text-body text-muted-foreground">
              <span className="block font-semibold text-foreground">No matching players.</span>
              Try a different search or filter.
            </p>
          </ListGroup>
        ) : (
          <ListGroup>
            <ul className="divide-y divide-border">
              {visiblePlayers.map((player) => (
                <PlayerRow
                  key={player.id}
                  player={player}
                  clipState={showClips ? (clips.has(player.id) ? 'recorded' : 'missing') : undefined}
                  onOpen={() => openPlayer(player.id)}
                />
              ))}
            </ul>
          </ListGroup>
        )}
      </div>

      {sheetPlayer && (
        <PlayerSheet
          key={`${sheetPlayer.id}-${openCount}`}
          player={sheetPlayer}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          onSaveNickname={saveNickname}
          onUpdatePlayer={updatePlayer}
          onToggleActive={setActive}
          onToggleGuest={setGuest}
          nameCall={nameCall(sheetPlayer, clips.get(sheetPlayer.id))}
          showPrivate={isAdmin}
        />
      )}
    </div>
  )
}

export default PlayersView
