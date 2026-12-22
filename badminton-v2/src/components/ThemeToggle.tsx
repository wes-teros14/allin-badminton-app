import { useTheme, type Theme } from '@/contexts/ThemeContext'

const OPTIONS: ReadonlyArray<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]

/**
 * The theme choice on My Profile: "Dark | Light", a square two-part switch (the rule for every two-option choice,
 * same look as SeasonSwitcher). Each part is a button with `aria-pressed`. The buttons look 28 px tall but keep a
 * 44 px hit area.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <div role="group" aria-label="Theme" className="inline-flex shrink-0 rounded-md border border-border">
      {OPTIONS.map(({ value, label }, i) => {
        const isOn = theme === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isOn}
            onClick={() => setTheme(value)}
            className={`relative whitespace-nowrap px-3 py-1.5 text-small font-semibold transition-colors first:rounded-l-[calc(var(--radius-md)-1px)] last:rounded-r-[calc(var(--radius-md)-1px)] after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              i > 0 ? 'border-l border-border' : ''
            } ${isOn ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default ThemeToggle
