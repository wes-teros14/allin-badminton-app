/**
 * The app's main navigation (owner, 2026-11-21: B1 + X1 + D3). Replaces the old purple top bar.
 *
 *   Sessions · Leaderboard · [rabbit → Home] · Gallery · Profile   (+ Admin for staff)
 *
 * The rabbit (owner pixel art) sits raised in the middle at 64 px and goes home.
 * Admin: tapping Admin opens a sheet of the five admin pages. A moderator has only the Admin page,
 * so their Admin tab goes straight there. Profile keeps the unread-notification dot.
 *
 * Height: --tabbar-h in index.css. PlayerLayout pads the page by it and the "Cheer later" bar sits
 * above it, so nothing is hidden behind the bar.
 */
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Check } from '@/components/icons'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/contexts/NotificationContext'
import { isUnder } from '@/lib/navMatch'
import { usePixel } from '@/lib/skin'
import { BottomSheet } from '@/components/BottomSheet'
import sessionsArt from '@/assets/nav/sessions.png'
import leaderboardArt from '@/assets/nav/leaderboard.png'
import homeArt from '@/assets/nav/home.png'
import galleryArt from '@/assets/nav/gallery.png'
import profileArt from '@/assets/nav/profile.png'
import adminArt from '@/assets/nav/admin.png'
import pixelPlayers from '@/assets/pixel-icons/players.png'
import pixelInventory from '@/assets/pixel-icons/inventory.png'
import pixelFinance from '@/assets/pixel-icons/finance.png'
import pixelData from '@/assets/pixel-icons/data.png'
import pixelSettings from '@/assets/pixel-icons/settings.png'

/**
 * Admin pages in the sheet, each with a 32 px pixel icon. Admin home uses the Admin tab art; the other pages
 * use the icons drawn with pixelcreator (scripts/pixel-icons/).
 */
const ADMIN_PAGES = [
  { label: 'Admin home', href: '/admin', icon: adminArt, match: ['/admin', '/session'] },
  { label: 'Players', href: '/players', icon: pixelPlayers, match: ['/players'] },
  { label: 'Inventory', href: '/inventory', icon: pixelInventory, match: ['/inventory'] },
  { label: 'Finance', href: '/finance', icon: pixelFinance, match: ['/finance'] },
  { label: 'Data', href: '/data', icon: pixelData, match: ['/data'] },
  { label: 'Settings', href: '/settings', icon: pixelSettings, match: ['/settings'] },
] as const

/**
 * The active tab gets ink colour plus a filled pill behind its icon: a cue that is not colour alone
 * (owner, 2026-11-21: colour alone was too subtle; 2026-12-21: pill back, with the old colours). Admin keeps its gold.
 * Below 390 px each tab is as wide as its label, so six staff tabs do not touch.
 */
const tabClass = (active: boolean, accent = false) =>
  `relative flex min-w-0 flex-1 max-[389px]:flex-auto flex-col items-center justify-center gap-0.5 text-[11px] pixel:text-[0.625rem] leading-tight whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active
      ? `px-tab-on font-semibold ${accent ? 'text-gold-ink' : 'text-primary-ink'}`
      : accent ? 'font-medium text-gold-ink' : 'font-medium text-muted-foreground hover:text-foreground'
  }`

/**
 * Owner pixel art (2026-12-21), 32 px. Pixel art renders only at whole multiples with `pixelated`,
 * so tab icons are 32 px and the raised Home button is 64 px.
 */
function TabIcon({ art, active, accent = false }: { art: string; active: boolean; accent?: boolean }) {
  return (
    <span
      className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ${
        active ? `pixel:bg-transparent ${accent ? 'bg-gold/20' : 'bg-primary-subtle'}` : ''
      }`}
    >
      <img src={art} alt="" aria-hidden="true" draggable={false} className="h-8 w-8 [image-rendering:pixelated]" />
    </span>
  )
}

export function BottomTabBar() {
  const { user, role } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { unreadCount } = useNotifications()
  const [menuOpen, setMenuOpen] = useState(false)
  const isPixel = usePixel()

  if (!user) return null
  const staff = role === 'admin' || role === 'moderator'
  const adminActive = ADMIN_PAGES.some((p) => p.match.some((m) => isUnder(pathname, m)))

  const tab = (label: ReactNode, href: string, art: string, active: boolean, badge = false) => (
    <Link to={href} className={tabClass(active)} aria-current={active ? 'page' : undefined}>
      <TabIcon art={art} active={active} />
      {label}
      {badge && <span className="absolute top-1 left-1/2 ml-3 h-2 w-2 rounded-full bg-gold ring-2 ring-card" aria-label="unread notifications" />}
    </Link>
  )

  return (
    <>
      <nav
        aria-label="Main"
        className="px-shelf fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[var(--safe-bottom)]"
      >
        <div className="mx-auto flex h-16 max-w-lg items-stretch px-1">
          {tab('Sessions', '/sessions', sessionsArt, isUnder(pathname, '/sessions') || isUnder(pathname, '/match-schedule') || isUnder(pathname, '/today'))}
          {/* "Leaderboard" does not fit in pixel letters with six tabs (owner, 2026-12-26). Screen readers and tests still get the full name. */}
          {tab(isPixel ? <span><span className="sr-only">Leaderboard: </span>Ranks</span> : 'Leaderboard', '/leaderboard', leaderboardArt, isUnder(pathname, '/leaderboard'))}

          <Link
            to="/"
            aria-label="Home"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={`${tabClass(pathname === '/')} px-tab-home justify-end pb-1.5`}
          >
            {/* The racket and the ear go past the circle, so the ring is on the wrapper and the art is not cut.
                The fill closes the gaps between the pixel edge and the smooth ring. */}
            <span
              className={`-mt-9 block h-16 w-16 shrink-0 rounded-full transition-shadow ${
                pathname === '/' ? 'bg-primary-ink ring-[3px] ring-primary-ink pixel:bg-transparent pixel:ring-0' : ''
              }`}
            >
              <img
                src={homeArt}
                alt=""
                draggable={false}
                className="block h-16 w-16 drop-shadow-[0_4px_6px_rgba(15,10,24,0.35)] [image-rendering:pixelated]"
              />
            </span>
            Home
          </Link>

          {tab('Gallery', '/gallery', galleryArt, isUnder(pathname, '/gallery'))}
          {tab('Profile', '/profile', profileArt, isUnder(pathname, '/profile'), unreadCount > 0)}

          {staff &&
            (role === 'admin' ? (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                className={tabClass(adminActive, true)}
              >
                <TabIcon art={adminArt} active={adminActive} accent />
                Admin
              </button>
            ) : (
              <Link to="/admin" className={tabClass(adminActive, true)} aria-current={adminActive ? 'page' : undefined}>
                <TabIcon art={adminArt} active={adminActive} accent />
                Admin
              </Link>
            ))}
        </div>
      </nav>

      {role === 'admin' && (
        <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title="Admin pages" showTitle={false}>
          <ul className="divide-y divide-border">
            {ADMIN_PAGES.map(({ label, href, icon, match }) => {
              const active = match.some((m) => isUnder(pathname, m))
              return (
                <li key={href}>
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); navigate(href) }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-12 w-full items-center gap-3 px-1 text-left text-[15px] pixel:text-lead transition-colors hover:bg-muted ${
                      active ? 'font-semibold text-foreground' : 'font-medium'
                    }`}
                  >
                    <img src={icon} alt="" aria-hidden="true" width={32} height={32} draggable={false} className="shrink-0 select-none [image-rendering:pixelated]" />
                    {label}
                    {active && <Check className="ml-auto h-4 w-4 text-primary-ink" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </BottomSheet>
      )}
    </>
  )
}

export default BottomTabBar
