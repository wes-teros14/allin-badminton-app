import { Label } from '@/components/ui/label'

/** Marks a session that has no match schedule in the app (migration 110). Off for each new session. */
export function OpenPlayCheckbox({
  id, checked, disabled = false, onChange,
}: {
  id: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        id={id}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 touch:size-6 rounded border-input accent-primary disabled:opacity-50"
      />
      <Label htmlFor={id} className="cursor-pointer touch:-ml-8 touch:min-h-11 touch:flex-1 touch:pl-8">
        Open play (no match schedule)
      </Label>
    </div>
  )
}
