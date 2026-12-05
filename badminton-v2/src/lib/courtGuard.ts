/**
 * Migration 098 lets only one game be `playing` on a court (unique index
 * `matches_one_playing_per_court`). When two devices act at once, the loser's write fails with a
 * unique violation instead of hiding a game. This turns that error into words an admin can act on.
 */
export const COURT_INDEX = 'matches_one_playing_per_court'

type DbError = { code?: string; message?: string } | null | undefined

export function isCourtTaken(error: DbError): boolean {
  return !!error && error.code === '23505' && (error.message ?? '').includes(COURT_INDEX)
}

export function courtWriteMessage(error: DbError, courtNumber?: number | null): string {
  if (isCourtTaken(error)) {
    return `${courtNumber ? `Court ${courtNumber}` : 'That court'} already has a game playing. The screen was out of date. Refresh and try again.`
  }
  return error?.message ?? 'Something went wrong'
}
