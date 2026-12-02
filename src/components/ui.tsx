import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react'
import { cn, initials } from '../lib/utils'
import { colorHex } from '../lib/constants'

/* ---------- Buttons ---------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-ink-950 hover:bg-accent-soft shadow-glow',
  secondary: 'bg-ink-600 text-ink-50 hover:bg-ink-500',
  ghost: 'text-ink-200 hover:bg-ink-700 hover:text-ink-50',
  outline: 'border border-ink-500 text-ink-100 hover:border-ink-300 hover:bg-ink-700/60',
  danger: 'bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25',
}
const SIZES: Record<Size, string> = {
  sm: '!px-3 !py-1.5 !text-xs !rounded-lg',
  md: '',
  lg: '!px-6 !py-3.5 !text-base',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'secondary', size = 'md', loading, icon, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn('btn', VARIANTS[variant], SIZES[size], className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  )
}

/** Two-step destructive button: first click arms it, second confirms. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Click again to confirm',
  ...rest
}: Omit<ButtonProps, 'onClick'> & { onConfirm: () => void; confirmLabel?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3500)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <Button
      {...rest}
      variant="danger"
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else setArmed(true)
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}

/* ---------- Form controls ---------- */

export function Field({ label, hint, children, className }: { label?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-300">{hint}</span>}
    </label>
  )
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn('input', className)} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...rest} className={cn('input resize-y', className)} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn('input appearance-none pr-8', className)}>
      {children}
    </select>
  )
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-3 rounded-xl border border-ink-600 bg-ink-850 p-3 text-left transition hover:border-ink-400 disabled:opacity-50"
    >
      <span className={cn('mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition', checked ? 'bg-accent' : 'bg-ink-500')}>
        <span className={cn('h-4 w-4 rounded-full bg-ink-950 transition-transform', checked && 'translate-x-4')} />
      </span>
      <span>
        <span className="block text-sm font-medium text-ink-50">{label}</span>
        {hint && <span className="block text-xs text-ink-300">{hint}</span>}
      </span>
    </button>
  )
}

export function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex rounded-xl border border-ink-600 bg-ink-850 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-sm font-medium transition',
            value === o.value ? 'bg-ink-600 text-ink-50' : 'text-ink-300 hover:text-ink-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Display ---------- */

export function Panel({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cn('panel p-5', className)}>
      {children}
    </div>
  )
}

export function SectionTitle({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-700 text-accent">{icon}</div>}
        <div>
          <h2 className="font-display text-lg font-semibold text-ink-50">{title}</h2>
          {subtitle && <p className="text-sm text-ink-300">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

const BADGE_TONES = {
  neutral: 'bg-ink-600/70 text-ink-100',
  accent: 'bg-accent/15 text-accent border border-accent/30',
  success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
  warn: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
  danger: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  info: 'bg-sky-500/15 text-sky-300 border border-sky-500/30',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: keyof typeof BADGE_TONES; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', BADGE_TONES[tone], className)}>
      {children}
    </span>
  )
}

export function TeamPill({ name, color, size = 'md' }: { name: string; color: string; size?: 'sm' | 'md' }) {
  const hex = colorHex(color)
  return (
    <span
      className={cn('inline-flex items-center gap-2 rounded-full font-semibold', size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm')}
      style={{ background: `${hex}1f`, color: hex, border: `1px solid ${hex}55` }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: hex }} />
      {name}
    </span>
  )
}

export function Avatar({ name, color, size = 36 }: { name: string; color?: string; size?: number }) {
  const hex = color ? colorHex(color) : '#8a91a8'
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold"
      style={{ width: size, height: size, background: `${hex}22`, color: hex, border: `1px solid ${hex}55`, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  )
}

export function Stat({ label, value, icon, hint }: { label: string; value: ReactNode; icon?: ReactNode; hint?: string }) {
  return (
    <div className="panel flex items-center gap-4 p-4">
      {icon && <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-700 text-accent">{icon}</div>}
      <div>
        <div className="font-display text-2xl font-semibold text-ink-50 tabular">{value}</div>
        <div className="text-xs font-medium uppercase tracking-wider text-ink-300">{label}</div>
        {hint && <div className="text-xs text-ink-400">{hint}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-600 px-6 py-10 text-center">
      {icon && <div className="mb-3 text-ink-400">{icon}</div>}
      <div className="font-display font-semibold text-ink-100">{title}</div>
      {text && <p className="mt-1 max-w-md text-sm text-ink-300">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-ink-300', className)} />
}

export function FullPageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-ink-300">
      <Spinner className="h-7 w-7" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'danger' | 'success'; title?: string; children?: ReactNode }) {
  const tones = {
    info: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
    warn: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
    danger: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  }
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle
  return (
    <div className={cn('flex gap-3 rounded-xl border p-3.5 text-sm', tones[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={cn(title && 'mt-0.5 opacity-90')}>{children}</div>}
      </div>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: ReactNode; badge?: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex gap-1 overflow-x-auto rounded-xl border border-ink-600/70 bg-ink-850/80 p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            'flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition',
            value === t.value ? 'bg-ink-600 text-ink-50 shadow' : 'text-ink-300 hover:text-ink-100',
          )}
        >
          {t.label}
          {t.badge}
        </button>
      ))}
    </div>
  )
}

/* ---------- Modal ---------- */

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn('panel max-h-[92vh] w-full animate-pop-in overflow-y-auto rounded-b-none p-5 sm:rounded-2xl sm:p-6', wide ? 'max-w-3xl' : 'max-w-lg')}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-ink-50">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-ink-300 hover:bg-ink-700 hover:text-ink-50">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ---------- Toasts ---------- */

interface Toast {
  id: number
  tone: 'success' | 'error' | 'info'
  text: string
}
const ToastContext = createContext<{ push: (text: string, tone?: Toast['tone']) => void }>({ push: () => undefined })

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const counter = useRef(0)
  const push = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = ++counter.current
    setToasts((t) => [...t.slice(-3), { id, tone, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 2600)
  }, [])
  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex max-w-md animate-fade-up items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-2xl backdrop-blur',
              t.tone === 'success' && 'border-accent/30 bg-ink-800/95 text-accent',
              t.tone === 'error' && 'border-rose-500/40 bg-ink-800/95 text-rose-300',
              t.tone === 'info' && 'border-ink-500 bg-ink-800/95 text-ink-100',
            )}
          >
            {t.tone === 'success' ? <CheckCircle2 className="h-4 w-4" /> : t.tone === 'error' ? <AlertTriangle className="h-4 w-4" /> : <Info className="h-4 w-4" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

/** Run an async action with consistent success / error toasts. */
export function useAction() {
  const { push } = useToast()
  return useCallback(
    async (fn: () => Promise<unknown>, success?: string) => {
      try {
        await fn()
        if (success) push(success, 'success')
        return true
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Something went wrong'
        push(msg, 'error')
        return false
      }
    },
    [push],
  )
}
