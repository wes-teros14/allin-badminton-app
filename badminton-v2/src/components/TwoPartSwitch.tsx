/**
 * A square two-part switch, "Dark | Light" or "On | Off": the rule for every two-option choice, same look as
 * SeasonSwitcher. Each part is a button with `aria-pressed`. The buttons look 28 px tall but keep a 44 px hit area.
 */
export function TwoPartSwitch<T extends string>({ label, options, value, onChange, disabled = false }: {
  /** The accessible name of the group. */
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  /** `null` while the value is loading: no part is pressed. */
  value: T | null
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-md border border-border">
      {options.map((option, i) => {
        const isOn = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isOn}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`relative whitespace-nowrap px-3 py-1.5 text-small font-semibold transition-colors first:rounded-l-[calc(var(--radius-md)-1px)] last:rounded-r-[calc(var(--radius-md)-1px)] after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              i > 0 ? 'border-l border-border' : ''
            } ${isOn ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
