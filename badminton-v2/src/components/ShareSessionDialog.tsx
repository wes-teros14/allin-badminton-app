import { useCallback } from 'react'
import { ShareImageDialog } from '@/components/ShareImageDialog'
import type { Session } from '@/hooks/useSession'
import { buildShareContent, fetchFirstOnCourt, renderShareImage, shareFileName } from '@/lib/sessionShareImage'

/** Admin-only: a picture of the session (details + first on court) for the group chat. */
export function ShareSessionDialog({ session }: { session: Session }) {
  const build = useCallback(async () => {
    const games = await fetchFirstOnCourt(session.id, session.court_count)
    const blob = await renderShareImage(buildShareContent(session, games))
    return {
      blob,
      notice: games.length === 0 ? 'No queued games, so the image shows the session details only.' : null,
    }
  }, [session])

  return (
    <ShareImageDialog
      buttonLabel="Share"
      ariaLabel={`Share ${session.name}`}
      title="Share session"
      description="Session details and the games first on court, as one image for the group chat."
      fileName={shareFileName(session.name)}
      shareTitle={session.name}
      build={build}
    />
  )
}
