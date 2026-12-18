import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRegistration } from '@/hooks/useRegistration'

function isInAppBrowser() {
  const ua = navigator.userAgent
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Twitter|Line\/|MicroMessenger|Snapchat/i.test(ua)
}

export function RegisterView() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? localStorage.getItem('registration_token')
  const { user, isLoading, isValidToken, isAlreadyRegistered, isFull, maxPlayers, mustWait, waitlistPlace, waitlistError, isJoining, joinWaitlist, signIn, register } =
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
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Open in Browser</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Google sign-in doesn't work inside Messenger or other apps.
            </p>
            <p className="text-sm text-muted-foreground">
              Please open this link in <strong>Chrome</strong> or <strong>Safari</strong> to register.
            </p>
            <button
              onClick={() => navigator.clipboard?.writeText(currentUrl).catch(() => {})}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              Copy Link
            </button>
            <p className="text-xs text-center text-muted-foreground">Then paste it in Chrome or Safari</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  console.log('[Register] token from URL:', searchParams.get('token'))
  console.log('[Register] token from localStorage:', localStorage.getItem('registration_token'))
  console.log('[Register] token used:', token)

  if (!token) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Registration Closed</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Registration is closed. Contact the admin.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isLoading) return <div className="p-6">Loading...</div>

  if (!user) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Sign in to Register</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Sign in with Google to register for this session.</p>
            <Button onClick={signIn} className="w-full">Sign in with Google</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!isValidToken) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Registration Closed</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Registration is closed. Contact the admin.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (waitlistError) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Could not check the waitlist</CardTitle></CardHeader>
          <CardContent>
            <p role="alert" className="text-sm text-destructive">{waitlistError}</p>
            <p className="mt-2 text-sm text-muted-foreground">Reload the page to try again.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (waitlistPlace !== null && !isAlreadyRegistered) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>You&apos;re on the waitlist</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              You are <b className="font-semibold text-gold-ink">#{waitlistPlace}</b>. Open the app to see your place.
            </p>
            <Button variant="outline" onClick={() => navigate('/sessions')} className="w-full">Open Sessions</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (mustWait) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>Session full</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {isFull
                ? `All ${maxPlayers} spots are taken. `
                : 'Other players are on the waitlist. '}
              Join the waitlist. If a spot opens, the admin picks who moves in.
            </p>
            <Button onClick={joinWaitlist} disabled={isJoining} className="w-full">
              {isJoining ? 'Joining…' : 'Join waitlist'}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isAlreadyRegistered) {
    return (
      <div className="p-6 max-w-sm mx-auto">
        <Card>
          <CardHeader><CardTitle>You're registered!</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Thank you for registering and see you at the court! :)</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-sm mx-auto">
      <Card>
        <CardHeader><CardTitle>Registering...</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Please wait while we complete your registration.</p>
        </CardContent>
      </Card>
    </div>
  )
}

export default RegisterView
