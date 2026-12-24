import { Label } from '@/components/ui/label'

/** One checkbox with its label. With a finger, the whole line is the 44 px target. */
export function CheckboxField({
  id, label, checked, disabled = false, onChange,
}: {
  id: string
  label: string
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
        {label}
      </Label>
    </div>
  )
}
