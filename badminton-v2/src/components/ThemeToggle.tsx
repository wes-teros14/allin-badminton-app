import { useTheme, type Theme } from '@/contexts/ThemeContext'
import { TwoPartSwitch } from '@/components/TwoPartSwitch'

const OPTIONS: ReadonlyArray<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]

/** The theme choice on My Profile: "Dark | Light". */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  return <TwoPartSwitch label="Theme" options={OPTIONS} value={theme} onChange={setTheme} />
}

export default ThemeToggle
