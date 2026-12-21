import { ReceiptText } from 'lucide-react'
import { PAYMENT_STATE_LABEL, type PaymentState } from '@/lib/paymentState'

/** Text colour per payment state. Red only for money still owed: it is one of the real red signals. */
export const PAYMENT_STATE_TEXT: Record<PaymentState, string> = {
  paid: 'text-success-ink',
  submitted: 'text-gold-ink',
  exempt: 'text-muted-foreground',
  unpaid: 'text-destructive',
}

/**
 * "Payment: Unpaid" with a muted receipt icon, on the Sessions list and the Home "Your next session" row.
 * The words come from PAYMENT_STATE_LABEL, so the list and the session page say the same thing (FR-020).
 */
export function PaymentStatusLine({ state, className = '' }: { state: PaymentState; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap font-medium ${PAYMENT_STATE_TEXT[state]} ${className}`}>
      <ReceiptText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>Payment: {PAYMENT_STATE_LABEL[state]}</span>
    </span>
  )
}
