/**
 * Today in Manila as `YYYY-MM-DD`. The app's `localToday()` reads the device's clock, which is Manila for
 * every player; a Function runs in UTC, where the daily 03:00 Manila trigger is still the previous day.
 */
export function manilaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
