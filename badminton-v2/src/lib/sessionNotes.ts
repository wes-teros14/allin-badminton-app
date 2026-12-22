/**
 * Session notes are written as a pipe-separated list of rules
 * ("6 games | 21 pts/game | 1 new shuttle/game @ 1st 20 games"), so a screen
 * can show them as separate rules. Returns null when the note is not a list: a
 * note written as prose has nothing to split on and stays as plain text.
 */
export function splitSessionNotes(notes: string): string[] | null {
  const parts = notes.split('|').map((p) => p.trim()).filter(Boolean)
  return parts.length > 1 ? parts : null
}

/**
 * A rule's leading number, split off so the screen can set it in bold ("**21** pts/game"). A rule that
 * does not start with a number ("Bring your own racket") has no figure and is shown whole.
 */
export function splitRuleLead(rule: string): { figure: string | null; rest: string } {
  const m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(rule)
  return m ? { figure: m[1], rest: m[2] } : { figure: null, rest: rule }
}
