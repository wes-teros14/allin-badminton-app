import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, Outlet } from 'react-router'
import { useAuth } from '@/contexts/AuthContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { supabase } from '@/lib/supabase'
import { Toaster } from '@/components/ui/sonner'
import { PlayerLayout } from '@/layouts/PlayerLayout'
import { DevLoginPanel } from '@/components/DevLoginPanel'

function AdminRoute() {
  const { user, role, isLoading } = useAuth()
  if (isLoading) return <RouteLoading />
  if (!user) {
    return (
      <div className="h-dvh flex items-center justify-center">
        <button
          onClick={() => supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: `${window.location.origin}/admin` },
          })}
          className="px-6 py-3 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          Sign in with Google
        </button>
      </div>
    )
  }
  if (role !== 'admin' && role !== 'moderator') return <Navigate to="/" replace />
  return <Outlet />
}

/** Shown while a screen's code loads. Muted, so it does not flash on a fast load. */
function RouteLoading() {
  return (
    <div role="status" className="flex min-h-[50dvh] items-center justify-center text-small text-muted-foreground">
      Loading…
    </div>
  )
}

const HomeView                 = lazy(() => import('@/views/HomeView'))
const ProfileView              = lazy(() => import('@/views/ProfileView'))
const StopEmailsView           = lazy(() => import('@/views/StopEmailsView'))
const YearInReviewView         = lazy(() => import('@/views/YearInReviewView'))
const WarmupsView              = lazy(() => import('@/views/WarmupsView'))
const LiveBoardView            = lazy(() => import('@/views/LiveBoardView'))
const PlayerView               = lazy(() => import('@/views/PlayerView'))
const TodayView                = lazy(() => import('@/views/TodayView'))
const AdminView                = lazy(() => import('@/views/AdminView'))
const SessionView              = lazy(() => import('@/views/SessionView'))
const PlayersView              = lazy(() => import('@/views/PlayersView'))
const InventoryView            = lazy(() => import('@/views/InventoryView'))
const FinanceView              = lazy(() => import('@/views/FinanceView'))
const DataView                 = lazy(() => import('@/views/DataView'))
const FinanceDetailView        = lazy(() => import('@/views/FinanceDetailView'))
const SettingsView             = lazy(() => import('@/views/SettingsView'))
const RegisterView             = lazy(() => import('@/views/RegisterView'))
const MySessionsView           = lazy(() => import('@/views/MySessionsView'))
const SessionPlayerDetailView  = lazy(() => import('@/views/SessionPlayerDetailView'))
const LeaderboardView          = lazy(() => import('@/views/LeaderboardView'))
const GalleryView              = lazy(() => import('@/views/GalleryView'))

function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
    <Toaster position="top-center" offset={64} style={{ fontSize: '1rem' }} />
    <DevLoginPanel />
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route element={<PlayerLayout />}>
          <Route path="/" element={<HomeView />} />
        </Route>
        <Route path="/live-board"            element={<LiveBoardView />} />
        <Route path="/live-board/:sessionId" element={<LiveBoardView />} />
        <Route path="/register"         element={<RegisterView />} />
        <Route path="/stop-emails"      element={<StopEmailsView />} />
        {/* Player-facing routes — wrapped in PlayerLayout for top nav bar */}
        <Route element={<PlayerLayout />}>
          <Route path="/profile"                                             element={<ProfileView />} />
          <Route path="/profile/season/:seasonId"                            element={<YearInReviewView />} />
          <Route path="/profile/warmups"                                     element={<WarmupsView key="warmup" routine="warmup" />} />
          <Route path="/profile/cooldown"                                    element={<WarmupsView key="cooldown" routine="cooldown" />} />
          <Route path="/sessions"                                            element={<MySessionsView />} />
          <Route path="/sessions/:sessionId"                                 element={<SessionPlayerDetailView />} />
          <Route path="/leaderboard"                                         element={<LeaderboardView />} />
          <Route path="/gallery"                                             element={<GalleryView />} />
          <Route path="/gallery/:sessionId"                                  element={<GalleryView />} />
          {/* Legacy routes — kept for internal links (AllMatchesView, etc.) */}
          <Route path="/today"                                               element={<TodayView />} />
          <Route path="/match-schedule"                                      element={<PlayerView />} />
          <Route path="/match-schedule/:nameSlug"                            element={<PlayerView />} />
          <Route path="/match-schedule/session/:sessionId"                   element={<PlayerView />} />
          <Route path="/match-schedule/session/:sessionId/:nameSlug"         element={<PlayerView />} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route element={<PlayerLayout />}>
            <Route path="/admin"              element={<AdminView />} />
            <Route path="/session/:sessionId" element={<SessionView />} />
            <Route path="/players"            element={<PlayersView />} />
            <Route path="/inventory"          element={<InventoryView />} />
            <Route path="/finance"            element={<FinanceView />} />
            <Route path="/finance/:sessionId" element={<FinanceDetailView />} />
            <Route path="/data"               element={<DataView />} />
            <Route path="/settings"           element={<SettingsView />} />
            {/* Was Payment Settings until 2026-10-04; kept so old bookmarks land on the Payments section. */}
            <Route path="/payment-settings"   element={<Navigate to="/settings?section=payments" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    </AuthProvider>
    </ThemeProvider>
  )
}

export default App
