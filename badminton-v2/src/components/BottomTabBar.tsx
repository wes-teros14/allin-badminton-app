/**
 * The app's main navigation (owner, 2026-11-21: B1 + X1 + D3). Replaces the old purple top bar.
 *
 *   Sessions · Leaderboard · [rabbit → Home] · Gallery · Profile   (+ Admin for staff)
 *
 * The rabbit sits in line in the middle (30 px; it was raised before the 2026-12-21 redesign) and goes home.
 * Admin: tapping Admin opens a sheet of the five admin pages. A moderator has only the Admin page,
 * so their Admin tab goes straight there. Profile keeps the unread-notification dot.
 *
 * Height: --tabbar-h in index.css. PlayerLayout pads the page by it and the "Cheer later" bar sits
 * above it, so nothing is hidden behind the bar.
 */
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { CalendarDays, Check, Database, Images, Package, Settings, Shield, Trophy, UserRound, Users, Wallet } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/contexts/NotificationContext'
import { isUnder } from '@/lib/navMatch'
import { BottomSheet } from '@/components/BottomSheet'
import appLogo from '@/assets/logo-nav.png'

const ADMIN_PAGES = [
  { label: 'Admin home', href: '/admin', icon: Shield, match: ['/admin', '/session'] },
  { label: 'Players', href: '/players', icon: Users, match: ['/players'] },
  { label: 'Inventory', href: '/inventory', icon: Package, match: ['/inventory'] },
  { label: 'Finance', href: '/finance', icon: Wallet, match: ['/finance'] },
  { label: 'Data', href: '/data', icon: Database, match: ['/data'] },
  { label: 'Settings', href: '/settings', icon: Settings, match: ['/settings'] },
] as const

/**
 * The active tab gets ink colour plus a 2 px mark on the bar's top edge: a cue that is not colour alone
 * (owner, 2026-11-21: colour alone was too subtle). Admin keeps its gold.
 */
const tabClass = (active: boolean, accent = false) =>
  `relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-tight whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring before:absolute before:-top-px before:inset-x-[26%] before:h-0.5 before:rounded-full ${
    active
      ? `font-semibold ${accent ? 'text-gold-ink before:bg-gold' : 'text-foreground before:bg-primary-ink'}`
      : accent ? 'font-medium text-gold-ink' : 'font-medium text-muted-foreground hover:text-foreground'
  }`

function TabIcon({ Icon, active }: { Icon: typeof Trophy; active: boolean; accent?: boolean }) {
  return <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
}

export function BottomTabBar() {
  const { user, role } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { unreadCount } = useNotifications()
  const [menuOpen, setMenuOpen] = useState(false)

  if (!user) return null
  const staff = role === 'admin' || role === 'moderator'
  const adminActive = ADMIN_PAGES.some((p) => p.match.some((m) => isUnder(pathname, m)))

  const tab = (label: string, href: string, Icon: typeof Trophy, active: boolean, badge = false) => (
    <Link to={href} className={tabClass(active)} aria-current={active ? 'page' : undefined}>
      <TabIcon Icon={Icon} active={active} />
      {label}
      {badge && <span className="absolute top-1 left-1/2 ml-3 h-2 w-2 rounded-full bg-gold ring-2 ring-card" aria-label="unread notifications" />}
    </Link>
  )

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto flex h-16 max-w-lg items-stretch px-1">
          {tab('Sessions', '/sessions', CalendarDays, isUnder(pathname, '/sessions') || isUnder(pathname, '/match-schedule') || isUnder(pathname, '/today'))}
          {tab('Leaderboard', '/leaderboard', Trophy, isUnder(pathname, '/leaderboard'))}

          <Link
            to="/"
            aria-label="Home"
            aria-current={pathname === '/' ? 'page' : undefined}
            className={tabClass(pathname === '/')}
          >
            <span className="-my-1 block h-[30px] w-[30px] overflow-hidden rounded-full bg-primary">
              <img src={appLogo} alt="" className="h-full w-full object-cover" />
            </span>
            Home
          </Link>

          {tab('Gallery', '/gallery', Images, isUnder(pathname, '/gallery'))}
          {tab('Profile', '/profile', UserRound, isUnder(pathname, '/profile'), unreadCount > 0)}

          {staff &&
            (role === 'admin' ? (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                className={tabClass(adminActive, true)}
              >
                <TabIcon Icon={Shield} active={adminActive} accent />
                Admin
              </button>
            ) : (
              <Link to="/admin" className={tabClass(adminActive, true)} aria-current={adminActive ? 'page' : undefined}>
                <TabIcon Icon={Shield} active={adminActive} accent />
                Admin
              </Link>
            ))}
        </div>
      </nav>

      {role === 'admin' && (
        <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title="Admin pages" showTitle={false}>
          <ul className="divide-y divide-border">
            {ADMIN_PAGES.map(({ label, href, icon: Icon, match }) => {
              const active = match.some((m) => isUnder(pathname, m))
              return (
                <li key={href}>
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); navigate(href) }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-12 w-full items-center gap-3 px-1 text-left text-[15px] transition-colors hover:bg-muted ${
                      active ? 'font-semibold text-foreground' : 'font-medium'
                    }`}
                  >
                    <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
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
