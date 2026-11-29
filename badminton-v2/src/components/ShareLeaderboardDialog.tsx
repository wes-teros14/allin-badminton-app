import { useCallback } from 'react'
import { ShareImageDialog } from '@/components/ShareImageDialog'
import {
  buildLeaderboardShareContent, renderLeaderboardShareImage, type LeaderboardShareEntry,
} from '@/lib/leaderboardShareImage'
import { shareFileName } from '@/lib/sessionShareImage'

/**
 * Staff-only: a session's Leaderboard tab as one picture for the group chat, replacing the
 * screenshot-and-crop. `entries` is what the tab already shows, so the picture and the screen cannot
 * disagree, and a live update while the dialog is open remakes the picture.
 */
export function ShareLeaderboardDialog({
  session,
  entries,
}: {
  session: { name: string; date: string }
  entries: readonly LeaderboardShareEntry[]
}) {
  const build = useCallback(async () => {
    const blob = await renderLeaderboardShareImage(buildLeaderboardShareContent(session, entries))
    return { blob }
  }, [session, entries])

  return (
    <ShareImageDialog
      buttonLabel="Share"
      ariaLabel={`Share the ${session.name} leaderboard`}
      title="Share leaderboard"
      description="This session's leaderboard as one image for the group chat."
      fileName={shareFileName(`${session.name} leaderboard`)}
      shareTitle={`${session.name} leaderboard`}
      build={build}
    />
  )
}
