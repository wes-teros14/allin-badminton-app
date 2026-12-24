import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import type { ReactNode } from 'react'
import { useRegistration } from '@/hooks/useRegistration'
import { AddToCalendar } from '@/components/AddToCalendar'

/** One message on the invite-link page: a title and what to do. Flat, no card: it is the only thing on the page. */
function RegisterPanel({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="app-pattern mx-auto max-w-sm px-5 pt-10">
      <h1 className="text-title font-[650] tracking-[-0.02em]">{title}</h1>
      {children && <div className="mt-3 space-y-3 text-body">{children}</div>}
    </div>
  )
}

function isInAppBrowser() {
  const ua = navigator.userAgent
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Twitter|Line\/|MicroMessenger|Snapchat/i.test(ua)
}

export function RegisterView() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? localStorage.getItem('registration_token')
  const { user, isLoading, isValidToken, sessionId, isAlreadyRegistered, isFull, maxPlayers, mustWait, waitlistPlace, waitlistError, isJoining, joinWaitlist, signIn, register } =
    useRegistration(token)
  const hasAutoRegistered = useRef(false)

  useEffect(() => {
    // A full session or a waitlist is never joined by itself: joining a waitlist is a choice, not a registration.
    if (user && isValidToken && !isAlreadyRegistered && !isFull && !mustWait && !waitlistError && waitlistPlace === null && !isLoading && !hasAutoRegistered.current) {
      hasAutoRegistered.current = true
      register()
    }
  }, [user, isValidToken, isAlreadyRegistered, isFull, mustWait, waitlistError, waitlistPlace, isLoading, register])

  if (isInAppBrowser()) {
    const currentUrl = window.location.href
    return (
      <RegisterPanel title="Open in Browser">
        <p className="text-muted-foreground">
          Google sign-in doesn't work inside Messenger or other apps.
        </p>
        <p className="text-muted-foreground">
          Please open this link in <strong>Chrome</strong> or <strong>Safari</strong> to register.
        </p>
        <button
          onClick={() => navigator.clipboard?.writeText(currentUrl).catch(() => {})}
          className="min-h-11 w-full rounded-lg bg-primary text-body font-semibold text-primary-foreground transition-[background-color,transform] duration-150 ease-out-quint hover:bg-primary/90 active:scale-[0.97] motion-reduce:transform-none"
        >
          Copy Link
        </button>
        <p className="text-small text-center text-muted-foreground">Then paste it in Chrome or Safari</p>
      </RegisterPanel>
    )
  }

  console.log('[Register] token from URL:', searchParams.get('token'))
  console.log('[Register] token from localStorage:', localStorage.getItem('registration_token'))
  console.log('[Register] token used:', token)

  if (!token) {
    return (
      <RegisterPanel title="Registration Closed">
        <p className="text-muted-foreground">Registration is closed. Contact the admin.</p>
      </RegisterPanel>
    )
  }

  if (isLoading) return <p className="mx-auto max-w-sm px-5 pt-10 text-body text-muted-foreground">Loading…</p>

  if (!user) {
    return (
      <RegisterPanel title="Sign in to Register">
        <p className="text-muted-foreground">Sign in with Google to register for this session.</p>
        <Button onClick={signIn} className="min-h-11 w-full">Sign in with Google</Button>
      </RegisterPanel>
    )
  }

  if (!isValidToken) {
    return (
      <RegisterPanel title="Registration Closed">
        <p className="text-muted-foreground">Registration is closed. Contact the admin.</p>
      </RegisterPanel>
    )
  }

  if (waitlistError) {
    return (
      <RegisterPanel title="Could not check the waitlist">
        <p role="alert" className="text-destructive">{waitlistError}</p>
        <p className="text-muted-foreground">Reload the page to try again.</p>
      </RegisterPanel>
    )
  }

  if (waitlistPlace !== null && !isAlreadyRegistered) {
    return (
      <RegisterPanel title="You're on the waitlist">
        <p className="text-muted-foreground">
          You are <b className="font-semibold text-gold-ink">#{waitlistPlace}</b>. Open the app to see your place.
        </p>
        <Button variant="outline" onClick={() => navigate('/sessions')} className="min-h-11 w-full">Open Sessions</Button>
      </RegisterPanel>
    )
  }

  if (mustWait) {
    return (
      <RegisterPanel title="Session full">
        <p className="text-muted-foreground">
          {isFull
            ? `All ${maxPlayers} spots are taken. `
            : 'Other players are on the waitlist. '}
          Join the waitlist. If a spot opens, the admin picks who moves in.
        </p>
        <Button onClick={joinWaitlist} disabled={isJoining} className="min-h-11 w-full">
          {isJoining ? 'Joining…' : 'Join waitlist'}
        </Button>
      </RegisterPanel>
    )
  }

  if (isAlreadyRegistered) {
    return (
      <RegisterPanel title="You're registered!">
        <p className="text-muted-foreground">Thank you for registering and see you at the court! :)</p>
        {sessionId && <AddToCalendar sessionId={sessionId} />}
      </RegisterPanel>
    )
  }

  return (
    <RegisterPanel title="Registering…">
      <p className="text-muted-foreground">Please wait while we complete your registration.</p>
    </RegisterPanel>
  )
}

export default RegisterView
