import { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

export type StatCardTone =
  | 'primary'
  | 'sky'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'violet'
  | 'slate'
  | 'neutral'

export interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  iconColor?: string
  iconBg?: string
  tone?: StatCardTone
  change?: number
  changeLabel?: string
  href?: string
  className?: string
  subtitle?: string
}

const TONE_STYLES: Record<
  StatCardTone,
  {
    card: string
    hoverCard: string
    iconBox: string
    icon: string
    title: string
    value: string
    subtitle: string
    ring: string
  }
> = {
  primary: {
    card: 'bg-gradient-to-br from-[#EFF6FF] via-[#F5F9FF] to-[#DBEAFE]/70 border-[#BFDBFE]',
    hoverCard: 'hover:border-[#60A5FA] hover:shadow-sm',
    iconBox: 'bg-white/90 border-[#BFDBFE] shadow-2xs',
    icon: 'text-[#1868DB]',
    title: 'text-[#0E4392]/85 group-hover:text-[#0E4392]',
    value: 'text-[#08224A]',
    subtitle: 'text-[#1355B5]/75',
    ring: 'focus:ring-[#1868DB]/25',
  },
  sky: {
    card: 'bg-gradient-to-br from-sky-50 via-sky-50/75 to-sky-100/70 border-sky-200/90',
    hoverCard: 'hover:border-sky-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-sky-200/80 shadow-2xs',
    icon: 'text-sky-600',
    title: 'text-sky-900/80 group-hover:text-sky-950',
    value: 'text-slate-900',
    subtitle: 'text-sky-700/75',
    ring: 'focus:ring-sky-500/25',
  },
  emerald: {
    card: 'bg-gradient-to-br from-emerald-50 via-emerald-50/75 to-emerald-100/65 border-emerald-200/90',
    hoverCard: 'hover:border-emerald-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-emerald-200/80 shadow-2xs',
    icon: 'text-emerald-600',
    title: 'text-emerald-900/80 group-hover:text-emerald-950',
    value: 'text-slate-900',
    subtitle: 'text-emerald-700/75',
    ring: 'focus:ring-emerald-500/25',
  },
  teal: {
    card: 'bg-gradient-to-br from-teal-50 via-teal-50/75 to-teal-100/65 border-teal-200/90',
    hoverCard: 'hover:border-teal-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-teal-200/80 shadow-2xs',
    icon: 'text-teal-600',
    title: 'text-teal-900/80 group-hover:text-teal-950',
    value: 'text-slate-900',
    subtitle: 'text-teal-700/75',
    ring: 'focus:ring-teal-500/25',
  },
  cyan: {
    card: 'bg-gradient-to-br from-cyan-50 via-cyan-50/75 to-cyan-100/65 border-cyan-200/90',
    hoverCard: 'hover:border-cyan-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-cyan-200/80 shadow-2xs',
    icon: 'text-cyan-600',
    title: 'text-cyan-900/80 group-hover:text-cyan-950',
    value: 'text-slate-900',
    subtitle: 'text-cyan-700/75',
    ring: 'focus:ring-cyan-500/25',
  },
  amber: {
    card: 'bg-gradient-to-br from-amber-50 via-amber-50/75 to-amber-100/65 border-amber-200/90',
    hoverCard: 'hover:border-amber-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-amber-200/80 shadow-2xs',
    icon: 'text-amber-600',
    title: 'text-amber-900/80 group-hover:text-amber-950',
    value: 'text-slate-900',
    subtitle: 'text-amber-800/75',
    ring: 'focus:ring-amber-500/25',
  },
  orange: {
    card: 'bg-gradient-to-br from-orange-50 via-orange-50/75 to-orange-100/65 border-orange-200/90',
    hoverCard: 'hover:border-orange-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-orange-200/80 shadow-2xs',
    icon: 'text-orange-600',
    title: 'text-orange-900/80 group-hover:text-orange-950',
    value: 'text-slate-900',
    subtitle: 'text-orange-800/75',
    ring: 'focus:ring-orange-500/25',
  },
  rose: {
    card: 'bg-gradient-to-br from-rose-50 via-rose-50/75 to-rose-100/65 border-rose-200/90',
    hoverCard: 'hover:border-rose-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-rose-200/80 shadow-2xs',
    icon: 'text-rose-600',
    title: 'text-rose-900/80 group-hover:text-rose-950',
    value: 'text-slate-900',
    subtitle: 'text-rose-700/75',
    ring: 'focus:ring-rose-500/25',
  },
  violet: {
    card: 'bg-gradient-to-br from-violet-50 via-violet-50/75 to-violet-100/65 border-violet-200/90',
    hoverCard: 'hover:border-violet-300 hover:shadow-sm',
    iconBox: 'bg-white/90 border-violet-200/80 shadow-2xs',
    icon: 'text-violet-600',
    title: 'text-violet-900/80 group-hover:text-violet-950',
    value: 'text-slate-900',
    subtitle: 'text-violet-700/75',
    ring: 'focus:ring-violet-500/25',
  },
  slate: {
    card: 'bg-gradient-to-br from-slate-50 via-slate-50/85 to-slate-100/85 border-slate-200',
    hoverCard: 'hover:border-slate-300 hover:shadow-sm',
    iconBox: 'bg-white/95 border-slate-200 shadow-2xs',
    icon: 'text-slate-700',
    title: 'text-slate-600 group-hover:text-slate-900',
    value: 'text-slate-900',
    subtitle: 'text-slate-500',
    ring: 'focus:ring-slate-400/25',
  },
  neutral: {
    card: 'bg-white border-gray-200',
    hoverCard: 'hover:border-[#BFDBFE] hover:shadow-xs',
    iconBox: 'bg-[#EFF6FF] border-black/5',
    icon: 'text-[#1868DB]',
    title: 'text-gray-500 group-hover:text-gray-700',
    value: 'text-gray-900',
    subtitle: 'text-gray-400',
    ring: 'focus:ring-[#1868DB]/20',
  },
}

function resolveTone(tone?: StatCardTone, iconBg?: string, iconColor?: string): StatCardTone {
  if (tone) return tone
  const hint = `${iconBg || ''} ${iconColor || ''}`.toLowerCase()
  if (hint.includes('emerald')) return 'emerald'
  if (hint.includes('teal')) return 'teal'
  if (hint.includes('cyan')) return 'cyan'
  if (hint.includes('amber')) return 'amber'
  if (hint.includes('orange')) return 'orange'
  if (hint.includes('rose') || hint.includes('red')) return 'rose'
  if (hint.includes('violet') || hint.includes('purple')) return 'violet'
  if (hint.includes('blue') || hint.includes('sky')) return 'sky'
  if (hint.includes('gray') || hint.includes('slate')) return 'slate'
  if (hint.includes('1868db') || hint.includes('eff6ff') || hint.includes('indigo')) return 'primary'
  return 'neutral'
}

export default function StatCard({
  title,
  value,
  icon: Icon,
  iconColor,
  iconBg,
  tone,
  change,
  changeLabel,
  href,
  className,
  subtitle,
}: StatCardProps) {
  const resolvedTone = resolveTone(tone, iconBg, iconColor)
  const theme = TONE_STYLES[resolvedTone]

  const content = (
    <div
      className={cn(
        'border rounded-md p-3.5 sm:p-4 shadow-2xs transition-all flex flex-col justify-between group min-h-[96px]',
        theme.card,
        href && `${theme.hoverCard} cursor-pointer`,
        !href && 'hover:brightness-[0.99]',
        className
      )}
    >
      {/* Top Row: Title + Icon Badge aligned cleanly */}
      <div className="flex items-start justify-between gap-2 w-full">
        <span
          className={cn(
            'text-xs font-medium leading-tight line-clamp-2 select-none transition-colors',
            theme.title
          )}
          title={title}
        >
          {title}
        </span>
        <div
          className={cn(
            'w-7 h-7 sm:w-8 sm:h-8 rounded-md flex items-center justify-center shrink-0 border transition-transform group-hover:scale-105',
            tone ? theme.iconBox : iconBg || theme.iconBox
          )}
        >
          <Icon className={cn('h-3.5 w-3.5 sm:h-4 sm:w-4', tone ? theme.icon : iconColor || theme.icon)} />
        </div>
      </div>

      {/* Main Value Row: Full Width, never colliding with the icon badge */}
      <div className="mt-2.5 w-full">
        <div
          className={cn(
            'text-xl sm:text-2xl font-medium tracking-tight font-mono tabular-nums leading-none',
            theme.value
          )}
        >
          {value}
        </div>

        {/* Change or trend indicator */}
        {change !== undefined && (
          <div className="flex items-center gap-1 mt-2 text-[11px] font-medium">
            <span className={cn(change >= 0 ? 'text-emerald-600' : 'text-rose-600')}>
              {change >= 0 ? '↑' : '↓'} {Math.abs(change)}%
            </span>
            <span className="text-gray-500 font-normal truncate">
              {changeLabel || 'vs prev'}
            </span>
          </div>
        )}
        {subtitle && (
          <p className={cn('text-[11px] mt-1 truncate font-normal', theme.subtitle)}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  )

  if (href) {
    return (
      <Link href={href} className={cn('block focus:outline-none focus:ring-2 rounded-md cursor-pointer', theme.ring)}>
        {content}
      </Link>
    )
  }
  return content
}
