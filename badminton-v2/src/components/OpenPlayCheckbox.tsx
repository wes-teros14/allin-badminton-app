import { CheckboxField } from '@/components/CheckboxField'

/** Marks a session that has no match schedule in the app (migration 110). Off for each new session. */
export function OpenPlayCheckbox(props: {
  id: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return <CheckboxField {...props} label="Open play (no match schedule)" />
}
