import { Button } from '@/components/ui/button'

/**
 * Replaces the whole app for a signed-in player whose account is inactive (owner, 2026-12-24). Before, the app
 * signed them out with no message. "Check again" lets them in at once after the admin reactivates the account.
 */
export function InactiveAccount({
  email, isChecking, onCheck, onSignOut,
}: {
  email: string | undefined
  isChecking: boolean
  onCheck: () => void
  onSignOut: () => void
}) {
  return (
    <main className="app-pattern mx-auto max-w-sm px-5 pt-10">
      <h1 className="text-title font-[650] tracking-[-0.02em]">Your account is inactive</h1>
      <div className="mt-3 space-y-4 text-body">
        <p>To use the app again, contact the admin and ask them to reactivate your account.</p>
        {email && <p className="break-words text-small text-muted-foreground">Signed in as {email}</p>}
        <div className="flex flex-wrap gap-2">
          <Button className="h-11 px-5 text-body" disabled={isChecking} onClick={onCheck}>
            {isChecking ? 'Checking…' : 'Check again'}
          </Button>
          <Button variant="outline" className="h-11 px-5 text-body" onClick={onSignOut}>Sign out</Button>
        </div>
      </div>
    </main>
  )
}
