import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'

export function Section({ title, children, right, defaultOpen = true }: { title: string; children: ReactNode; right?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-ui-border px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <button className="flex items-center gap-1.5 text-[13px] font-semibold text-ui-text" onClick={() => setOpen(!open)}>
          <span className={`inline-block text-[9px] transition-transform ${open ? '' : '-rotate-90'}`}>▼</span>
          {title}
        </button>
        {right}
      </div>
      {open && <div className="space-y-2.5">{children}</div>}
    </section>
  )
}

export function Caption({ children }: { children: ReactNode }) {
  return <div className="text-2xs text-ui-subtle">{children}</div>
}

export function Row({ label, children, disabled }: { label: ReactNode; children: ReactNode; disabled?: boolean }) {
  return (
    <div className={`flex min-h-7 items-center justify-between gap-3 ${disabled ? 'opacity-45' : ''}`}>
      <span className="text-[13px] text-ui-muted">{label}</span>
      <div className="flex items-center gap-1.5">{children}</div>
    </div>
  )
}

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[18px] w-[32px] rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-ui-segment border border-ui-border'} ${disabled ? 'opacity-50' : ''}`}
    >
      <span
        className={`absolute top-1/2 h-[14px] w-[14px] -translate-y-1/2 rounded-full bg-white shadow transition-all ${checked ? 'left-[16px]' : 'left-[2px]'}`}
      />
    </button>
  )
}

export function Select<T extends string | number>({
  value, options, onChange, className = '', title,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string; title?: string }) {
  return (
    <select
      title={title}
      className={`ui-select h-7 rounded-md border border-ui-border bg-ui-field pl-2.5 text-[13px] text-ui-text outline-none focus:border-accent ${className}`}
      value={String(value)}
      onChange={(e) => {
        const raw = e.target.value
        const opt = options.find((o) => String(o.value) === raw)
        if (opt) onChange(opt.value)
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Segmented<T extends string>({
  value, options, onChange, full = true, size = 'md',
}: {
  value: T | undefined
  options: { value: T; label: ReactNode; title?: string }[]
  onChange: (v: T) => void
  full?: boolean
  size?: 'sm' | 'md'
}) {
  return (
    <div className={`flex rounded-lg bg-ui-segment p-0.5 ${full ? 'w-full' : ''}`}>
      {options.map((o) => (
        <button
          key={o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`flex flex-1 items-center justify-center rounded-md px-2 ${size === 'sm' ? 'h-6' : 'h-7'} text-[12.5px] transition-colors ${
            value === o.value ? 'bg-ui-active font-semibold text-ui-text shadow-sm' : 'text-ui-muted hover:text-ui-text'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function usePopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  return { open, setOpen, ref }
}

const SWATCHES = [
  '#FFFFFF', '#F4F4F5', '#D4D4D8', '#71717A', '#3F3F46', '#18181B',
  '#F04E4E', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#10B981',
  '#14B8A6', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899',
  '#FDE2E2', '#FFEDD5', '#FEF3C7', '#DCFCE7', '#DBEAFE', '#EDE9FE',
  '#3A2E28', '#5E3532', '#121316', '#0F172A', '#FAF8F5', '#B5543C',
]

export function ColorButton({
  value, onChange, onReset, allowNone, title, wide,
}: {
  value: string | undefined
  onChange: (c: string, live?: boolean) => void
  onReset?: () => void
  allowNone?: boolean
  title?: string
  wide?: boolean
}) {
  const { open, setOpen, ref } = usePopover()
  const none = value === 'transparent' || value === 'none'
  return (
    <div className="relative" ref={ref}>
      <button
        title={title}
        onClick={() => setOpen(!open)}
        className={`flex h-7 items-center justify-center rounded-md border border-ui-border bg-ui-field p-[3px] ${wide ? 'w-[72px]' : 'w-[44px]'}`}
      >
        <span
          className="h-full w-full rounded-[4px] border border-black/10"
          style={{
            background: none || !value
              ? 'repeating-linear-gradient(45deg, transparent 0 4px, rgba(127,127,127,.35) 4px 5px)'
              : value,
          }}
        />
      </button>
      {open && (
        <div className="pop-in absolute right-0 top-9 z-50 w-[208px] rounded-xl border border-ui-border bg-ui-elevated p-2.5 shadow-ui">
          <div className="grid grid-cols-6 gap-1.5">
            {SWATCHES.map((c) => (
              <button
                key={c}
                title={c}
                onClick={() => {
                  onChange(c)
                  setOpen(false)
                }}
                className={`h-6 w-6 rounded-md border ${value?.toLowerCase() === c.toLowerCase() ? 'border-accent ring-2 ring-accent/40' : 'border-black/10'}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            <label className="flex h-7 flex-1 items-center gap-2 rounded-md border border-ui-border bg-ui-field px-2 text-xs text-ui-muted">
              <input
                type="color"
                className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                value={value && value.startsWith('#') && value.length >= 7 ? value.slice(0, 7) : '#888888'}
                onChange={(e) => onChange(e.target.value, true)}
              />
              Custom
            </label>
            {allowNone && (
              <button
                className="h-7 rounded-md border border-ui-border px-2 text-xs text-ui-muted hover:bg-ui-hover"
                onClick={() => {
                  onChange('transparent')
                  setOpen(false)
                }}
              >
                None
              </button>
            )}
            {onReset && (
              <button
                title="Reset to theme"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-ui-border text-ui-muted hover:bg-ui-hover"
                onClick={() => {
                  onReset()
                  setOpen(false)
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function MenuButton({
  label, items, icon, title,
}: {
  label?: ReactNode
  icon?: ReactNode
  title?: string
  items: { label: string; hint?: string; onClick: () => void }[]
}) {
  const { open, setOpen, ref } = usePopover()
  return (
    <div className="relative" ref={ref}>
      <button
        title={title}
        onClick={() => setOpen(!open)}
        className={`flex h-8 items-center gap-0.5 rounded-md px-1.5 text-ui-muted hover:bg-ui-hover hover:text-ui-text ${open ? 'bg-ui-hover text-ui-text' : ''}`}
      >
        {icon}
        {label}
        <ChevronDown size={11} />
      </button>
      {open && (
        <div className="pop-in absolute left-1/2 top-10 z-50 min-w-[180px] -translate-x-1/2 rounded-xl border border-ui-border bg-ui-elevated p-1 shadow-ui">
          {items.map((it) => (
            <button
              key={it.label}
              onClick={() => {
                setOpen(false)
                it.onClick()
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] text-ui-text hover:bg-ui-hover"
            >
              {it.label}
              {it.hint && <span className="text-2xs text-ui-subtle">{it.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const mod = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'
