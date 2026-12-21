/**
 * Settings group for the court announcer's fixed words: "Court", "Game", the numbers
 * 1–9, "and", "versus". Players' names are recorded on the Players page; these
 * join them into "Court … 2 … AJ … and … Jaz … versus … Sim … and … Kurt".
 * Each saves on its own, like the other cards below the Save button.
 */

import { GroupNote, ListGroup, SectionHead } from '@/components/ListGroup'
import { ClipRecorder } from '@/components/ClipRecorder'
import { useAnnouncerClips } from '@/hooks/useAnnouncerClips'
import { ANNOUNCER_COURT_NUMBERS, PHRASE_KEYS } from '@/lib/announcer'

const PHRASES: Array<{ key: string; label: string }> = [
  { key: PHRASE_KEYS.court, label: 'Court' },
  { key: PHRASE_KEYS.game, label: 'Game' },
  ...ANNOUNCER_COURT_NUMBERS.map((n) => ({ key: PHRASE_KEYS.number(n), label: String(n) })),
  { key: PHRASE_KEYS.and, label: 'and' },
  { key: PHRASE_KEYS.versus, label: 'versus' },
]

export function AnnouncerPhrasesCard() {
  const { clips, isLoading, loadError, save, remove } = useAnnouncerClips()
  const recorded = PHRASES.filter((p) => clips.has(p.key)).length

  return (
    <section>
      <SectionHead
        as="h3"
        className="pt-0"
        action={!isLoading && !loadError
          ? <span className="text-small tabular-nums text-muted-foreground">{recorded} of {PHRASES.length} recorded</span>
          : undefined}
      >
        Announcer words
      </SectionHead>
      {isLoading ? (
        <ListGroup><div className="p-3.5"><div className="h-6 rounded-md bg-muted animate-pulse" /></div></ListGroup>
      ) : loadError ? (
        <ListGroup>
          <div role="alert" className="space-y-1 p-3.5 text-sm">
            <p className="font-medium text-destructive">Couldn’t load the recordings</p>
            <p className="break-words text-cap text-muted-foreground">{loadError}</p>
          </div>
        </ListGroup>
      ) : (
        <ListGroup>
          <ul className="divide-y divide-border">
            {PHRASES.map((phrase) => (
              <li key={phrase.key} className="flex flex-col gap-1.5 px-3.5 py-2.5">
                <span className="text-body font-medium text-foreground">“{phrase.label}”</span>
                <ClipRecorder
                  label={phrase.label}
                  clip={clips.get(phrase.key)}
                  onSave={(wav) => save(phrase.key, wav)}
                  onDelete={() => remove(phrase.key)}
                />
              </li>
            ))}
          </ul>
        </ListGroup>
      )}
      <GroupNote>
        The live board calls each new game, e.g. “Court 2 … AJ and Jaz … versus … Sim and Kurt”. Record
        these once; record names on the Players page. If a word has no recording, the tablet’s computer
        voice reads it.
      </GroupNote>
    </section>
  )
}

export default AnnouncerPhrasesCard
