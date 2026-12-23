'use client'

import { Select as Base } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'
import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Opt = { value: string; label: string; disabled: boolean }
const text = (n: ReactNode): string => Children.toArray(n).map((x) => (isValidElement<{ children?: ReactNode }>(x) ? text(x.props.children) : String(x))).join('')
const read = (n: ReactNode): Opt[] => Children.toArray(n).flatMap((x) => {
  if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(x)) return []
  if (x.type === Fragment) return read(x.props.children)
  const label = text(x.props.children)
  return [{ value: String(x.props.value ?? label), label, disabled: !!x.props.disabled }]
})
type Props = {
  value: string | number | undefined; onChange: (e: { target: { value: string } }) => void; children: ReactNode
  id?: string; className?: string; disabled?: boolean; 'aria-label'?: string; 'aria-invalid'?: boolean
}

/** Takes <option> children like the browser's own list, but opens a rounded list right under the field. */
export function Select({ value, onChange, children, className, disabled, ...p }: Props) {
  const all = read(children), current = String(value ?? '')
  const chosen = all.find((o) => o.value === current)
  // A blank option that cannot be picked is only the hint shown before a choice.
  const list = all.filter((o) => o.value || !o.disabled)
  return (
    <Base.Root items={all} value={current} disabled={disabled} onValueChange={(v) => { if (v !== null && v !== current) onChange({ target: { value: v } }) }}>
      <Base.Trigger
        {...p}
        className={cn('flex h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-card px-3 text-left text-base text-foreground transition focus-visible:border-ring focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive data-[popup-open]:border-ring md:text-sm', className)}
      >
        <span className={cn('truncate', (!chosen || (chosen.disabled && !chosen.value)) && 'text-muted-foreground')}>{chosen?.label ?? 'Choose'}</span>
        <Base.Icon className="shrink-0 text-muted-foreground transition data-[popup-open]:rotate-180"><ChevronDown className="size-4" /></Base.Icon>
      </Base.Trigger>
      <Base.Portal className="relative z-[70]">
        <Base.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={12} alignItemWithTrigger={false} className="outline-none">
          <Base.Popup className="max-h-[min(20rem,var(--available-height))] min-w-[var(--anchor-width)] max-w-[calc(100vw-1.5rem)] origin-[var(--transform-origin)] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl outline-none transition-[opacity,transform] duration-150 data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Base.List>
              {list.map((o) => (
                <Base.Item key={o.value} value={o.value} disabled={o.disabled} className="flex min-h-11 cursor-pointer select-none items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-muted data-[selected]:font-medium data-[selected]:text-primary data-[disabled]:opacity-45 md:min-h-9">
                  <Base.ItemText>{o.label}</Base.ItemText>
                  <Base.ItemIndicator><Check className="size-4" /></Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  )
}
