/**
 * Gallery tab (plan: tasks/todo.md "Photo Gallery"; owner's picks 2026-11-20/21).
 *   /gallery             every album: six photos each, "+N" opens the rest (layout A)
 *   /gallery/:sessionId  one album, all photos
 * Up to five photos per player per session (migration 097), added and editable while the session is in progress and after
 * Finish Session, until the admin closes it; admin can do anything. Viewing needs one completed
 * session. The database enforces all of it (migrations 092, 093) — this screen only shows the
 * matching buttons.
 */
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { ChevronLeft, Image as ImageIcon, ImagePlus, Lock } from '@/components/icons'
import { useAuth } from '@/hooks/useAuth'
import { useGallery, type GalleryAlbum } from '@/hooks/useGallery'
import { PhotoViewer } from '@/components/gallery/PhotoViewer'
import { PhotoSheet, type PhotoSheetMode } from '@/components/gallery/PhotoSheet'
import { BottomSheet } from '@/components/BottomSheet'
import { deletePhoto, PHOTOS_PER_PLAYER, type GalleryPhoto } from '@/lib/galleryApi'
import { formatSessionDate } from '@/lib/sessionStamp'
import { DateTile } from '@/components/DateTile'

const PREVIEW = 6

function albumTitle(a: GalleryAlbum) {
  return a.name?.trim() || formatSessionDate(a.date) || 'Session'
}

/** Status as coloured text, no dot (redesign rule). */
function LiveText() {
  return <span className="font-semibold text-live">Live</span>
}

function photoCount(n: number) {
  return n === 0 ? 'No photos' : `${n} photo${n === 1 ? '' : 's'}`
}

/** Text button beside the album name (owner, 2026-12-23): a full tile took one photo place in each album. */
function AddPhotoButton({ album, onClick }: { album: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Add photo to ${album}`}
      className="-mr-1.5 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-small font-semibold text-primary-ink transition-[background-color,transform] duration-150 ease-out-quint hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transform-none"
    >
      <ImagePlus className="size-[18px]" aria-hidden="true" />
      Add photo
    </button>
  )
}

function Tile({ p, userId, locked, more, href, onOpen }: { p: GalleryPhoto; userId: string; locked: boolean; more?: number; href?: string; onOpen?: () => void }) {
  const mine = p.playerId === userId
  const cls = 'px-photo relative block aspect-square w-full overflow-hidden rounded-md bg-muted'
  const inner = (
    <>
      {p.thumbUrl ? (
        <img src={p.thumbUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center px-1 text-cap text-muted-foreground">Upload didn't finish</span>
      )}
      {/* Your own photo: a thin dashed gold edge (owner, 2026-12-23; was a "You" label). The `dark` class picks the bright gold in
          both themes, because the edge sits on a photo and not on the page. The button name says "Photo by you". */}
      {mine && <span aria-hidden="true" className="dark pointer-events-none absolute inset-0 rounded-[inherit] border-[1.5px] border-dashed border-gold" />}
      {mine && locked && (
        <span className="absolute top-1.5 right-1.5 grid h-5.5 w-5.5 place-items-center rounded-full bg-black/60 text-white" aria-label="Locked">
          <Lock className="h-3 w-3" />
        </span>
      )}
      {more !== undefined && (
        <span className="absolute inset-0 grid place-items-center bg-black/60 text-lead font-semibold text-white tabular-nums">+{more}</span>
      )}
    </>
  )
  return href ? (
    <Link to={href} aria-label={`See all photos (${more} more)`} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={onOpen} aria-label={`Photo by ${mine ? 'you' : p.nickname}`} className={cls}>{inner}</button>
  )
}

export function GalleryView() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { user } = useAuth()
  const g = useGallery()
  const [viewer, setViewer] = useState<{ sessionId: string; index: number } | null>(null)
  const [sheet, setSheet] = useState<PhotoSheetMode | null>(null)
  const [toDelete, setToDelete] = useState<GalleryPhoto | null>(null)
  const [deleting, setDeleting] = useState(false)

  const userId = user?.id ?? ''
  const ownOnly = !g.canView

  const album = sessionId ? g.albums.find((a) => a.id === sessionId) ?? null : null
  // List: albums with something to show or somewhere to add; a first-timer sees only theirs.
  const listed = g.albums.filter((a) => a.photos.length > 0 || (a.canUpload && a.open))

  const viewerAlbum = viewer ? g.albums.find((a) => a.id === viewer.sessionId) : null

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deletePhoto(toDelete.id)
      toast.success('Photo deleted')
      setToDelete(null)
      setViewer(null)
      await g.reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete the photo')
    } finally {
      setDeleting(false)
    }
  }

  function addButton(a: GalleryAlbum) {
    if (!a.canUpload) return null
    return <AddPhotoButton album={albumTitle(a)} onClick={() => setSheet({ kind: 'add', sessionId: a.id, sessionName: albumTitle(a) })} />
  }

  /** "2 photos · 4 of 5 left". Only a player who can add has a limit to show; the admin has none. */
  function countLine(a: GalleryAlbum) {
    const left = a.canUpload && !g.isAdmin ? ` · ${PHOTOS_PER_PLAYER - a.mineCount} of ${PHOTOS_PER_PLAYER} left` : ''
    return photoCount(a.photos.length) + left
  }

  function grid(a: GalleryAlbum, limit: number | null) {
    const cells: ReactNode[] = []
    const room = limit ?? a.photos.length
    a.photos.slice(0, room).forEach((p, i) => {
      const last = limit !== null && i === room - 1 && a.photos.length > room
      cells.push(
        last ? (
          <Tile key={p.id} p={p} userId={userId} locked={!g.canChange(p)} more={a.photos.length - room + 1} href={`/gallery/${a.id}`} />
        ) : (
          <Tile key={p.id} p={p} userId={userId} locked={!g.canChange(p)} onOpen={() => setViewer({ sessionId: a.id, index: i })} />
        ),
      )
    })
    // In the list, the album header already says "No photos".
    if (cells.length === 0) return limit !== null ? null : <p className="border-y border-border py-3 text-sm text-muted-foreground">No photos yet.</p>
    return <div className="grid grid-cols-3 gap-[3px] pixel:gap-2">{cells}</div>
  }

  function head(a: GalleryAlbum) {
    return (
      <div className="mb-3 flex items-center gap-3">
        <DateTile date={a.date} live={a.live} size="sm" />
        <div className="min-w-0 flex-1">
          <Link to={`/gallery/${a.id}`} className="block break-words text-body font-semibold hover:underline touch:flex touch:min-h-11 touch:items-center">{albumTitle(a)}</Link>
          <p className="text-small text-muted-foreground tabular-nums">
            {a.live ? <><LiveText /> · </> : null}{countLine(a)}
          </p>
        </div>
        {addButton(a)}
      </div>
    )
  }

  let body: ReactNode
  if (!g.enabled) {
    body = <p className="text-sm text-muted-foreground">The Gallery isn't switched on for this site yet.</p>
  } else if (g.loading) {
    body = (
      <div className="space-y-6">
        {[0, 1].map((i) => <div key={i} className="h-56 animate-pulse rounded-lg bg-muted" />)}
      </div>
    )
  } else if (g.error) {
    body = (
      <div role="alert" className="rounded-box border border-destructive/40 bg-destructive/10 p-4 text-sm">
        <p className="font-semibold text-destructive">Couldn't load the Gallery</p>
        <p className="mt-1 text-muted-foreground">{g.error}</p>
        <button type="button" onClick={() => void g.reload()} className="mt-3 min-h-10 touch:min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">Try again</button>
      </div>
    )
  } else if (sessionId) {
    body = album ? (
      <>
        <p className="mb-3 text-sm text-muted-foreground">
          {album.open
            ? album.mineCount >= PHOTOS_PER_PLAYER && !g.isAdmin
              ? `You've added all ${PHOTOS_PER_PLAYER} photos — open one to change or delete it.`
              : album.live
                ? 'Session in progress'
                : g.isAdmin ? 'Session finished — players can add photos until you close it.' : 'Session finished — add your photo before the admin closes it.'
            : g.isAdmin ? 'Session closed — locked for players; you can still change anything.' : 'Session closed — photos are locked.'}
        </p>
        <div className="mb-2 flex justify-between text-small text-muted-foreground tabular-nums">
          <span>{countLine(album)}</span>
          {album.live ? <LiveText /> : album.open ? <span>Open until closed</span> : <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" />Locked</span>}
        </div>
        {grid(album, null)}
      </>
    ) : (
      <p className="text-sm text-muted-foreground">This album doesn't exist or has no photos you can see.</p>
    )
  } else {
    body = (
      <>
        {ownOnly && (
          <div className="mb-6 rounded-box border border-border bg-card px-4 py-5 text-center text-sm text-muted-foreground">
            <ImageIcon className="mx-auto mb-1.5 h-7 w-7 text-primary-ink" aria-hidden="true" />
            <p className="mb-1 text-body font-semibold text-foreground">Albums open after your first completed session</p>
            Add your photo during the session — once the admin closes it, every album is yours to browse.
          </div>
        )}
        {listed.length === 0 ? (
          !ownOnly && <p className="text-sm text-muted-foreground">No photos yet. Players can add up to {PHOTOS_PER_PLAYER} photos each, from the start of a session until it's closed.</p>
        ) : (
          listed.map((a) => (
            <section key={a.id} className="mb-7">
              {head(a)}
              {grid(a, PREVIEW)}
            </section>
          ))
        )}
      </>
    )
  }

  return (
    <div className="mx-auto max-w-sm px-5 pt-3 pb-8 sm:max-w-md md:max-w-lg">
      {sessionId ? (
        <>
          <Link to="/gallery" className="-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-md px-1 text-sm font-semibold text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />Gallery
          </Link>
          <div className="mt-1 flex items-center gap-3">
            {album && <DateTile date={album.date} live={album.live} size="sm" />}
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-title font-[650] tracking-[-0.02em]">{album ? albumTitle(album) : 'Album'}</h1>
            </div>
            {album && addButton(album)}
          </div>
          <div className="mt-4">{body}</div>
        </>
      ) : (
        <>
          <h1 className="mt-4 mb-6 text-display font-[650] tracking-[-0.025em]">Gallery</h1>
          {body}
        </>
      )}

      <PhotoViewer
        photos={viewerAlbum?.photos ?? []}
        index={viewer?.index ?? null}
        sessionLabel={viewerAlbum ? albumTitle(viewerAlbum) : ''}
        userId={userId}
        canChange={g.canChange}
        ownOnly={ownOnly}
        onIndex={(i) => setViewer((v) => (v ? { ...v, index: i } : v))}
        onClose={() => setViewer(null)}
        onReplace={(p) => { setViewer(null); setSheet({ kind: 'replace', photo: p }) }}
        onCaption={(p) => { setViewer(null); setSheet({ kind: 'caption', photo: p }) }}
        onDelete={(p) => { setViewer(null); setToDelete(p) }}
      />

      <PhotoSheet
        mode={sheet}
        userId={userId}
        displayName={g.myName}
        isAdmin={g.isAdmin}
        onClose={() => setSheet(null)}
        onSaved={() => void g.reload()}
      />

      <BottomSheet
        open={toDelete !== null}
        onOpenChange={(o) => { if (!o && !deleting) setToDelete(null) }}
        title={toDelete && toDelete.playerId === userId ? 'Delete your photo?' : `Delete ${toDelete?.nickname ?? ''}'s photo?`}
        description={toDelete && toDelete.playerId === userId ? 'You can add a new one until the session is closed.' : "It's removed for everyone. This can't be undone."}
      >
        <div className="flex gap-2">
          <button type="button" onClick={() => setToDelete(null)} disabled={deleting} className="min-h-11 flex-1 rounded-lg border border-border text-sm font-semibold text-muted-foreground">Keep it</button>
          <button type="button" onClick={() => void confirmDelete()} disabled={deleting} className="min-h-11 flex-1 rounded-lg bg-destructive-fill text-sm font-semibold text-white disabled:opacity-50">
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}

export default GalleryView
