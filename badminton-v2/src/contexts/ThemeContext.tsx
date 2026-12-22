import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

export type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  /** False while dark is off for everybody. Hide the theme choice then. */
  isDarkAvailable: boolean
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

/**
 * Light is the default (owner, 2026-12-22). Only a stored `dark` gives the dark theme.
 *
 * The key has a version. The old key, `badminton-theme`, held `dark` on every device, because the app stored
 * the theme on each load and not only on a choice. The new key moves everybody to light one time. Now only a
 * choice is stored, so a later change of the default reaches the players who did not choose.
 *
 * The same rule runs as an inline script in `index.html` before first paint, so
 * the page never flashes the other theme on load. Change one, change the other.
 */
const STORAGE_KEY = 'badminton-theme-v2'

/** The page background per theme, for the phone's status bar. Must match index.html. */
const THEME_COLOR: Record<Theme, string> = { dark: '#0F0A18', light: '#FAF7FB' }

/**
 * The one switch for the dark theme is `data-dark-theme` on `<html>` in `index.html`. While it is "off", everybody
 * gets light. A stored `dark` choice is not deleted, so it works again when dark comes back.
 */
function isDarkOn(): boolean {
  return document.documentElement.dataset.darkTheme !== 'off'
}

function readStoredTheme(): Theme {
  if (!isDarkOn()) return 'light'
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    // Private mode, or storage disabled entirely.
    return 'light'
  }
}

const ThemeContext = createContext<ThemeState | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, applyTheme] = useState<Theme>(readStoredTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    // Lets the browser paint scrollbars and native controls to match.
    document.documentElement.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  }, [theme])

  const setTheme = (next: Theme) => {
    applyTheme(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Nothing to do — the choice just won't survive a reload.
    }
  }

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  return (
    <ThemeContext.Provider value={{ theme, isDarkAvailable: isDarkOn(), setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeState {
  const context = useContext(ThemeContext)
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
