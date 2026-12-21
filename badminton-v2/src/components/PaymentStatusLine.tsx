import paymentIcon from '@/assets/pixel-icons/meta-payment.png'
import { PAYMENT_STATE_LABEL, type PaymentState } from '@/lib/paymentState'

/** Text colour per payment state. Red only for money still owed: it is one of the real red signals. */
export const PAYMENT_STATE_TEXT: Record<PaymentState, string> = {
  paid: 'text-success-ink',
  submitted: 'text-gold-ink',
  exempt: 'text-muted-foreground',
  unpaid: 'text-destructive',
}

/**
 * "Payment: Unpaid" with the pixel credit card icon (16 px; grid in scripts/pixel-icons/payment/card.txt), on the Sessions list and the Home "Your next session" row.
 * The words come from PAYMENT_STATE_LABEL, so the list and the session page say the same thing (FR-020).
 */
export function PaymentStatusLine({ state, className = '' }: { state: PaymentState; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap font-medium ${PAYMENT_STATE_TEXT[state]} ${className}`}>
      <img src={paymentIcon} alt="" width={16} height={16} className="h-4 w-4 shrink-0 [image-rendering:pixelated]" />
      <span>Payment: {PAYMENT_STATE_LABEL[state]}</span>
    </span>
  )
}
