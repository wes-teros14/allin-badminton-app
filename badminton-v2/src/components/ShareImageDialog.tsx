import { useEffect, useState } from 'react'
import { Copy, Download, Share2 } from '@/components/icons'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { canCopyImage, canShareImage, copyImage, downloadImage } from '@/lib/sessionShareImage'

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; blob: Blob; url: string; notice: string | null }

interface ShareImageDialogProps {
  /** The trigger button's text, e.g. "Share". */
  buttonLabel: string
  /** Screen-reader name of the trigger, e.g. "Share Badminton Nov 8". */
  ariaLabel: string
  title: string
  description: string
  fileName: string
  /** Title handed to the phone's share menu. */
  shareTitle: string
  /**
   * Makes the picture. Pass a stable function (useCallback): a new one throws the picture away and
   * makes it again, which is what lets a live leaderboard refresh the picture while the dialog is open.
   * `notice` is an optional line shown above the picture.
   */
  build: () => Promise<{ blob: Blob; notice?: string | null }>
}

/**
 * Staff-only share dialog: makes one PNG and hands it to the phone's share menu, the clipboard, or a
 * download. Shared by the first-on-court picture and the session leaderboard picture.
 *
 * The picture is made when the dialog opens, not when Share is pressed. Safari only allows the share
 * menu straight after a tap, and fetching plus drawing can outlast that window — so the tap on Share
 * must find the image already made.
 */
export function ShareImageDialog({
  buttonLabel, ariaLabel, title, description, fileName, shareTitle, build,
}: ShareImageDialogProps) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    let url: string | null = null
    setState({ kind: 'loading' })

    ;(async () => {
      try {
        const { blob, notice } = await build()
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setState({ kind: 'ready', blob, url, notice: notice ?? null })
      } catch (e) {
        if (!cancelled) setState({ kind: 'error', message: e instanceof Error ? e.message : 'Could not make the image' })
      }
    })()

    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, attempt, build])

  const file = state.kind === 'ready' ? new File([state.blob], fileName, { type: 'image/png' }) : null
  const shareSupported = file ? canShareImage(file) : false
  const copySupported = canCopyImage()

  async function handleShare() {
    if (!file) return
    try {
      await navigator.share({ files: [file], title: shareTitle })
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return
      toast.error('Could not open the share menu. Try Copy or Download.')
    }
  }

  async function handleCopy() {
    if (state.kind !== 'ready') return
    try {
      await copyImage(state.blob)
      toast.success('Image copied — paste it in the chat')
    } catch {
      toast.error('Could not copy the image. Try Download.')
    }
  }

  function handleDownload() {
    if (state.kind !== 'ready') return
    downloadImage(state.blob, fileName)
  }

  return (
    // The admin session card navigates on click, and React bubbles events from
    // the dialog's portal up through this tree — stop them here.
    <div onClick={(e) => e.stopPropagation()} className="contents">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button variant="outline" size="sm" aria-label={ariaLabel} />}>
          <Share2 aria-hidden="true" />
          {buttonLabel}
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          {state.kind === 'loading' && (
            <div className="aspect-[4/5] w-full animate-pulse rounded-lg bg-muted" aria-label="Making the image" />
          )}

          {state.kind === 'error' && (
            <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
              <p className="font-medium text-destructive">Could not make the image.</p>
              <p className="text-muted-foreground">{state.message}</p>
              <Button variant="outline" size="sm" onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
            </div>
          )}

          {state.kind === 'ready' && (
            <>
              {state.notice && (
                <p className="rounded-md bg-gold/10 px-3 py-2 text-cap text-gold-ink">{state.notice}</p>
              )}
              <img
                src={state.url}
                alt={shareTitle}
                className="w-full rounded-lg border border-border"
              />
            </>
          )}

          <DialogFooter className="flex-row flex-wrap gap-2 sm:justify-start">
            {shareSupported && (
              <Button onClick={handleShare} disabled={state.kind !== 'ready'}>
                <Share2 aria-hidden="true" />
                Share…
              </Button>
            )}
            {copySupported && (
              <Button variant={shareSupported ? 'outline' : 'default'} onClick={handleCopy} disabled={state.kind !== 'ready'}>
                <Copy aria-hidden="true" />
                Copy image
              </Button>
            )}
            <Button variant="outline" onClick={handleDownload} disabled={state.kind !== 'ready'}>
              <Download aria-hidden="true" />
              Download
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
