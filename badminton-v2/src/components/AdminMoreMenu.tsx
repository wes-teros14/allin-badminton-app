import { Menu } from '@base-ui/react/menu'
import { Ellipsis } from '@/components/icons'

export interface AdminMenuItem {
  label: string
  onSelect: () => void
  /** Red text: the item deletes or undoes something. */
  destructive?: boolean
  disabled?: boolean
  /**
   * Keep the menu open after this tap. A two-tap item uses it on its first tap, so the label can change to
   * "Confirm …?" in place and the second tap does the action.
   */
  keepOpen?: boolean
}

/**
 * The ⋯ button on admin rows and headers (redesign 2026-12-21). It holds the actions that are not the one
 * main action of the row, so "Delete" and "Edit" are not one tap away on every row. The trigger is a 44 px
 * target (`size={40}` is 40 px with a mouse); `label` is its accessible name ("More actions for Dev Session 4").
 */
export function AdminMoreMenu({
  label,
  items,
  onOpenChange,
  size = 44,
}: {
  label: string
  items: AdminMenuItem[]
  onOpenChange?: (open: boolean) => void
  size?: 40 | 44
}) {
  const box = size === 44 ? 'size-11' : 'size-10 touch:size-11'
  return (
    <Menu.Root onOpenChange={(open) => onOpenChange?.(open)}>
      <Menu.Trigger
        aria-label={label}
        className={`${box} grid shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-[transform,background-color,color] duration-150 ease-out-quint hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] data-popup-open:bg-muted data-popup-open:text-foreground motion-reduce:transform-none`}
      >
        <Ellipsis className="size-5" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={12} className="z-50 outline-none">
          <Menu.Popup className="min-w-48 origin-[var(--transform-origin)] overflow-hidden rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-lg shadow-black/20 outline-none transition-[opacity,transform] duration-150 ease-out-quint data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none">
            {items.map((item, i) => (
              <Menu.Item
                key={i}
                disabled={item.disabled}
                closeOnClick={!item.keepOpen}
                onClick={item.onSelect}
                className={`flex min-h-11 cursor-default select-none items-center px-4 text-body font-medium outline-none data-disabled:opacity-40 data-highlighted:bg-muted ${
                  item.destructive ? 'text-destructive' : ''
                }`}
              >
                {item.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
