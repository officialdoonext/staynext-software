'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  CalendarDays,
  Plus,
  ClipboardList,
  Menu,
  X,
  Search,
  ChevronRight,
  ConciergeBell,
  CalendarCheck,
  Users,
  Building2,
  BedDouble,
  Sparkles,
  Wrench,
  Tag,
  CreditCard,
  Receipt,
  UtensilsCrossed,
  Boxes,
  UserCog,
  Briefcase,
  Globe,
  BarChart3,
  Settings,
  ShieldCheck,
  Loader2,
  Clock,
  type LucideIcon,
} from 'lucide-react'
import { navigationSections } from '@/constants/navigation'
import {
  getRecentRequestNotifications,
  type RequestNotification,
} from '@/services/request-notifications.service'
import { cn } from '@/lib/utils'

interface MobileBottomNavProps {
  moreOpen: boolean
  onMoreOpenChange: (open: boolean) => void
}

const iconMap: Record<string, LucideIcon> = {
  LayoutDashboard,
  ConciergeBell,
  CalendarCheck,
  Users,
  Building2,
  BedDouble,
  Sparkles,
  Wrench,
  Tag,
  CreditCard,
  Receipt,
  UtensilsCrossed,
  Boxes,
  Package: Boxes,
  UserCog,
  Briefcase,
  Globe,
  BarChart3,
  Settings,
  ShieldCheck,
}

interface SectionTheme {
  card: string
  headerIcon: string
  title: string
  badge: string
  subCard: string
  moduleIconWrap: string
  chipHover: string
}

const SECTION_THEMES: Record<string, SectionTheme> = {
  Overview: {
    card: 'bg-[#EFF6FF] border-[#BFDBFE]',
    headerIcon: 'bg-[#1868DB] text-white',
    title: 'text-[#0E4392]',
    badge: 'bg-white/90 text-[#1868DB] border-[#BFDBFE]',
    subCard: 'bg-white/95 border-[#DBEAFE]',
    moduleIconWrap: 'bg-[#DBEAFE] text-[#1868DB]',
    chipHover: 'hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1868DB]',
  },
  'Front Office': {
    card: 'bg-indigo-50/95 border-indigo-200/90',
    headerIcon: 'bg-indigo-600 text-white',
    title: 'text-indigo-950',
    badge: 'bg-white/90 text-indigo-700 border-indigo-200',
    subCard: 'bg-white/95 border-indigo-100',
    moduleIconWrap: 'bg-indigo-100 text-indigo-700',
    chipHover: 'hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700',
  },
  Property: {
    card: 'bg-sky-50/95 border-sky-200/90',
    headerIcon: 'bg-sky-600 text-white',
    title: 'text-sky-950',
    badge: 'bg-white/90 text-sky-700 border-sky-200',
    subCard: 'bg-white/95 border-sky-100',
    moduleIconWrap: 'bg-sky-100 text-sky-700',
    chipHover: 'hover:bg-sky-50 hover:border-sky-300 hover:text-sky-700',
  },
  Operations: {
    card: 'bg-emerald-50/95 border-emerald-200/90',
    headerIcon: 'bg-emerald-600 text-white',
    title: 'text-emerald-950',
    badge: 'bg-white/90 text-emerald-700 border-emerald-200',
    subCard: 'bg-white/95 border-emerald-100',
    moduleIconWrap: 'bg-emerald-100 text-emerald-700',
    chipHover: 'hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700',
  },
  Revenue: {
    card: 'bg-amber-50/95 border-amber-200/90',
    headerIcon: 'bg-amber-600 text-white',
    title: 'text-amber-950',
    badge: 'bg-white/90 text-amber-800 border-amber-200',
    subCard: 'bg-white/95 border-amber-100',
    moduleIconWrap: 'bg-amber-100 text-amber-700',
    chipHover: 'hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800',
  },
  'Food & Beverage': {
    card: 'bg-orange-50/95 border-orange-200/90',
    headerIcon: 'bg-orange-600 text-white',
    title: 'text-orange-950',
    badge: 'bg-white/90 text-orange-700 border-orange-200',
    subCard: 'bg-white/95 border-orange-100',
    moduleIconWrap: 'bg-orange-100 text-orange-700',
    chipHover: 'hover:bg-orange-50 hover:border-orange-300 hover:text-orange-700',
  },
  People: {
    card: 'bg-violet-50/95 border-violet-200/90',
    headerIcon: 'bg-violet-600 text-white',
    title: 'text-violet-950',
    badge: 'bg-white/90 text-violet-700 border-violet-200',
    subCard: 'bg-white/95 border-violet-100',
    moduleIconWrap: 'bg-violet-100 text-violet-700',
    chipHover: 'hover:bg-violet-50 hover:border-violet-300 hover:text-violet-700',
  },
  Sales: {
    card: 'bg-rose-50/95 border-rose-200/90',
    headerIcon: 'bg-rose-600 text-white',
    title: 'text-rose-950',
    badge: 'bg-white/90 text-rose-700 border-rose-200',
    subCard: 'bg-white/95 border-rose-100',
    moduleIconWrap: 'bg-rose-100 text-rose-700',
    chipHover: 'hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700',
  },
  Analytics: {
    card: 'bg-teal-50/95 border-teal-200/90',
    headerIcon: 'bg-teal-600 text-white',
    title: 'text-teal-950',
    badge: 'bg-white/90 text-teal-700 border-teal-200',
    subCard: 'bg-white/95 border-teal-100',
    moduleIconWrap: 'bg-teal-100 text-teal-700',
    chipHover: 'hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700',
  },
  System: {
    card: 'bg-slate-100/95 border-slate-200',
    headerIcon: 'bg-slate-700 text-white',
    title: 'text-slate-900',
    badge: 'bg-white/90 text-slate-700 border-slate-200',
    subCard: 'bg-white/95 border-slate-200/80',
    moduleIconWrap: 'bg-slate-200/75 text-slate-700',
    chipHover: 'hover:bg-slate-100 hover:border-slate-300 hover:text-slate-900',
  },
}

const DEFAULT_THEME: SectionTheme = SECTION_THEMES.Overview

const REQUEST_CATEGORIES = [
  {
    title: 'Food & Room Service',
    subtitle: 'In-room dining & kitchen orders',
    href: '/restaurant/food-requests',
    icon: UtensilsCrossed,
    cardClass: 'bg-orange-50 border-orange-200 text-orange-950',
    iconClass: 'bg-orange-600 text-white',
  },
  {
    title: 'Housekeeping Requests',
    subtitle: 'Room cleaning, linen & amenities',
    href: '/housekeeping',
    icon: Sparkles,
    cardClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    iconClass: 'bg-emerald-600 text-white',
  },
  {
    title: 'Maintenance Requests',
    subtitle: 'Repairs, AC, plumbing & electrical',
    href: '/maintenance',
    icon: Wrench,
    cardClass: 'bg-rose-50 border-rose-200 text-rose-950',
    iconClass: 'bg-rose-600 text-white',
  },
] as const

export default function MobileBottomNav({ moreOpen, onMoreOpenChange }: MobileBottomNavProps) {
  const pathname = usePathname()
  const [requestsSheetOpen, setRequestsSheetOpen] = useState(false)
  const [recentRequests, setRecentRequests] = useState<RequestNotification[]>([])
  const [loadingRequests, setLoadingRequests] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const isDashboardActive = pathname === '/dashboard'
  const isCalendarActive = pathname.startsWith('/reservations/calendar')
  const isNewReservationActive = pathname === '/reservations/new'
  const isRequestsRouteActive =
    pathname.startsWith('/restaurant/food-requests') ||
    pathname.startsWith('/housekeeping') ||
    pathname.startsWith('/maintenance')

  const filteredSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return navigationSections
      .map((section) => {
        const visibleItems = section.items.filter((item) => !item.hidden)
        if (!query) {
          return { ...section, items: visibleItems }
        }

        const matchedItems = visibleItems
          .map((item) => {
            const sectionMatches = section.title.toLowerCase().includes(query)
            const itemMatches = item.title.toLowerCase().includes(query)
            const matchedChildren = (item.children || []).filter((child) =>
              child.title.toLowerCase().includes(query)
            )
            if (sectionMatches || itemMatches) {
              return item
            }
            if (matchedChildren.length > 0) {
              return { ...item, children: matchedChildren }
            }
            return null
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)

        return { ...section, items: matchedItems }
      })
      .filter((section) => section.items.length > 0)
  }, [searchQuery])

  const handleOpenRequests = async () => {
    onMoreOpenChange(false)
    const nextOpen = !requestsSheetOpen
    setRequestsSheetOpen(nextOpen)
    if (!nextOpen) return

    setLoadingRequests(true)
    try {
      const data = await getRecentRequestNotifications()
      setRecentRequests(Array.isArray(data) ? data.slice(0, 6) : [])
    } catch {
      setRecentRequests([])
    } finally {
      setLoadingRequests(false)
    }
  }

  const handleOpenMore = () => {
    setRequestsSheetOpen(false)
    onMoreOpenChange(true)
  }

  const closeAllOverlays = () => {
    setRequestsSheetOpen(false)
    onMoreOpenChange(false)
  }

  return (
    <>
      {/* Bottom Navigation Bar (Mobile Only) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-[0_-4px_20px_-4px_rgba(15,23,42,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-end h-16 px-1">
          {/* Left 1: Dashboard */}
          <Link
            href="/dashboard"
            onClick={closeAllOverlays}
            className={cn(
              'flex flex-col items-center justify-center h-full gap-1 text-[10px] font-medium transition-colors cursor-pointer',
              isDashboardActive && !requestsSheetOpen && !moreOpen
                ? 'text-[#1868DB]'
                : 'text-gray-500 hover:text-gray-900'
            )}
          >
            <LayoutDashboard
              className={cn(
                'h-5 w-5 transition-transform',
                isDashboardActive && !requestsSheetOpen && !moreOpen && 'scale-105'
              )}
            />
            <span className="leading-none truncate max-w-full px-0.5">Dashboard</span>
          </Link>

          {/* Left 2: Calendar View */}
          <Link
            href="/reservations/calendar"
            onClick={closeAllOverlays}
            className={cn(
              'flex flex-col items-center justify-center h-full gap-1 text-[10px] font-medium transition-colors cursor-pointer',
              isCalendarActive && !requestsSheetOpen && !moreOpen
                ? 'text-[#1868DB]'
                : 'text-gray-500 hover:text-gray-900'
            )}
          >
            <CalendarDays
              className={cn(
                'h-5 w-5 transition-transform',
                isCalendarActive && !requestsSheetOpen && !moreOpen && 'scale-105'
              )}
            />
            <span className="leading-none truncate max-w-full px-0.5">Calendar</span>
          </Link>

          {/* Center Floating Plus Button: New Reservation */}
          <Link
            href="/reservations/new"
            onClick={closeAllOverlays}
            aria-label="New Reservation"
            className="flex flex-col items-center justify-end h-full pb-1.5 group cursor-pointer"
          >
            <span
              className={cn(
                'flex items-center justify-center w-12 h-12 -mt-6 rounded-full text-white shadow-lg ring-4 ring-white transition-all active:scale-95',
                isNewReservationActive
                  ? 'bg-[#0E4392] shadow-[#1868DB]/45'
                  : 'bg-[#1868DB] group-hover:bg-[#1355B5] shadow-[#1868DB]/35'
              )}
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </span>
            <span
              className={cn(
                'text-[10px] font-semibold mt-1 leading-none',
                isNewReservationActive ? 'text-[#1868DB]' : 'text-gray-700'
              )}
            >
              Book
            </span>
          </Link>

          {/* Right 1: Requests */}
          <button
            type="button"
            onClick={() => void handleOpenRequests()}
            aria-expanded={requestsSheetOpen}
            className={cn(
              'flex flex-col items-center justify-center h-full gap-1 text-[10px] font-medium transition-colors cursor-pointer focus:outline-none',
              requestsSheetOpen || (isRequestsRouteActive && !moreOpen)
                ? 'text-[#1868DB]'
                : 'text-gray-500 hover:text-gray-900'
            )}
          >
            <ClipboardList
              className={cn(
                'h-5 w-5 transition-transform',
                (requestsSheetOpen || (isRequestsRouteActive && !moreOpen)) && 'scale-105'
              )}
            />
            <span className="leading-none truncate max-w-full px-0.5">Requests</span>
          </button>

          {/* Right 2: More (Full-screen app menu modal) */}
          <button
            type="button"
            onClick={handleOpenMore}
            aria-expanded={moreOpen}
            className={cn(
              'flex flex-col items-center justify-center h-full gap-1 text-[10px] font-medium transition-colors cursor-pointer focus:outline-none',
              moreOpen ? 'text-[#1868DB]' : 'text-gray-500 hover:text-gray-900'
            )}
          >
            <Menu className={cn('h-5 w-5 transition-transform', moreOpen && 'scale-105')} />
            <span className="leading-none truncate max-w-full px-0.5">More</span>
          </button>
        </div>
      </nav>

      {/* Requests Quick Hub Sheet (above Mobile Bottom Bar) */}
      {requestsSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setRequestsSheetOpen(false)}
          />
          <div className="relative z-10 bg-white rounded-t-3xl border-t border-gray-200 shadow-2xl max-h-[82vh] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
            {/* Sheet Handle & Header */}
            <div className="flex flex-col items-center pt-2.5 pb-3 px-4 border-b border-gray-100">
              <div className="w-10 h-1 rounded-full bg-gray-300 mb-3" />
              <div className="w-full flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-gray-900 leading-tight">
                    Guest &amp; Staff Requests
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Jump directly to live hotel request queues
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRequestsSheetOpen(false)}
                  aria-label="Close requests sheet"
                  className="p-2 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-4 space-y-4">
              {/* Three Request Category Cards */}
              <div className="grid grid-cols-1 gap-2.5">
                {REQUEST_CATEGORIES.map((cat) => {
                  const Icon = cat.icon
                  return (
                    <Link
                      key={cat.href}
                      href={cat.href}
                      onClick={() => setRequestsSheetOpen(false)}
                      className={cn(
                        'flex items-center justify-between p-3.5 rounded-2xl border shadow-2xs active:scale-[0.99] transition-transform cursor-pointer',
                        cat.cardClass
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'h-10 w-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs',
                            cat.iconClass
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold leading-tight truncate">
                            {cat.title}
                          </div>
                          <div className="text-xs opacity-75 mt-0.5 truncate">{cat.subtitle}</div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />
                    </Link>
                  )
                })}
              </div>

              {/* Recent Live Requests Feed */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Latest Live Requests
                  </span>
                  {loadingRequests && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#1868DB]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Syncing
                    </span>
                  )}
                </div>

                {!loadingRequests && recentRequests.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-center text-xs text-gray-500">
                    No active incoming requests right now.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentRequests.map((req) => {
                      const targetHref =
                        req.targetUrl ||
                        (req.category === 'food'
                          ? '/restaurant/food-requests'
                          : req.category === 'housekeeping'
                            ? '/housekeeping'
                            : '/maintenance')

                      return (
                        <Link
                          key={req.id}
                          href={targetHref}
                          onClick={() => setRequestsSheetOpen(false)}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-gray-900 truncate">
                                {req.title}
                              </span>
                              {req.roomNumber && (
                                <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-medium text-gray-600 shrink-0">
                                  Room {req.roomNumber}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 truncate mt-0.5">
                              {req.description}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[10px] text-gray-400 shrink-0">
                            <Clock className="h-3 w-3" />
                            {req.status}
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen "More" Hamburger Menu Modal (Mobile App UI with Colored Section Cards) */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="StayNext Full Navigation Menu"
          className="fixed inset-0 z-50 md:hidden bg-slate-50 flex flex-col animate-in fade-in-0 duration-150 pb-[env(safe-area-inset-bottom)]"
        >
          {/* Sticky App Menu Header */}
          <div className="shrink-0 bg-white border-b border-gray-200 px-4 pt-3.5 pb-3 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/appicon.png"
                  alt="StayNext"
                  className="w-9 h-9 rounded-xl border border-[#BFDBFE] bg-white object-cover shadow-2xs shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-gray-900 leading-tight truncate">
                    All Modules
                  </h2>
                  <p className="text-[11px] text-gray-500 leading-tight truncate">
                    StayNext Hotel Workspace
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onMoreOpenChange(false)}
                aria-label="Close menu"
                className="h-9 w-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Module Quick Filter */}
            <div className="relative">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find module, page, or report..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-100 border border-slate-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-[#1868DB] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Full-Width Section Cards List */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3.5">
            {filteredSections.length === 0 ? (
              <div className="rounded-2xl bg-white border border-gray-200 p-8 text-center">
                <p className="text-sm font-medium text-gray-700">No matching modules found</p>
                <p className="text-xs text-gray-500 mt-1">
                  Try searching for Reservations, Rooms, Guests, or Reports.
                </p>
              </div>
            ) : (
              filteredSections.map((section) => {
                const theme = SECTION_THEMES[section.title] || DEFAULT_THEME
                const firstItem = section.items[0]
                const SectionIcon = iconMap[firstItem?.icon || 'LayoutDashboard'] || LayoutDashboard

                return (
                  <section
                    key={section.title}
                    className={cn(
                      'w-full rounded-2xl border p-3.5 shadow-xs space-y-3',
                      theme.card
                    )}
                  >
                    {/* Section Card Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={cn(
                            'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs',
                            theme.headerIcon
                          )}
                        >
                          <SectionIcon className="h-4 w-4" />
                        </span>
                        <h3 className={cn('text-sm font-bold tracking-tight truncate', theme.title)}>
                          {section.title}
                        </h3>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0',
                          theme.badge
                        )}
                      >
                        {section.items.length} {section.items.length === 1 ? 'module' : 'modules'}
                      </span>
                    </div>

                    {/* Section Modules */}
                    <div className="space-y-2.5">
                      {section.items.map((item) => {
                        const ItemIcon = iconMap[item.icon || 'LayoutDashboard'] || LayoutDashboard
                        const hasChildren = Boolean(item.children && item.children.length > 0)
                        const isItemActive =
                          item.href === '/dashboard'
                            ? pathname === '/dashboard'
                            : pathname === item.href ||
                              (item.href ? pathname.startsWith(`${item.href}/`) : false)

                        return (
                          <div
                            key={item.title}
                            className={cn(
                              'w-full rounded-xl border p-2.5 shadow-2xs',
                              theme.subCard
                            )}
                          >
                            {/* Primary Module Link */}
                            <Link
                              href={item.href || item.children?.[0]?.href || '#'}
                              onClick={() => onMoreOpenChange(false)}
                              className="flex items-center justify-between gap-2.5 py-0.5 cursor-pointer group"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={cn(
                                    'h-8 w-8 rounded-lg flex items-center justify-center shrink-0',
                                    isItemActive
                                      ? 'bg-[#1868DB] text-white'
                                      : theme.moduleIconWrap
                                  )}
                                >
                                  <ItemIcon className="h-4 w-4" />
                                </span>
                                <span
                                  className={cn(
                                    'text-sm font-semibold truncate',
                                    isItemActive ? 'text-[#1868DB]' : 'text-gray-900'
                                  )}
                                >
                                  {item.title}
                                </span>
                              </div>
                              <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-gray-700 shrink-0" />
                            </Link>

                            {/* Sub-links Grid */}
                            {hasChildren && (
                              <div className="mt-2.5 pt-2 border-t border-gray-100 grid grid-cols-2 gap-1.5">
                                {item.children!.map((sub) => {
                                  const isSubActive = pathname === sub.href
                                  return (
                                    <Link
                                      key={sub.href || sub.title}
                                      href={sub.href || '#'}
                                      onClick={() => onMoreOpenChange(false)}
                                      className={cn(
                                        'flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer',
                                        isSubActive
                                          ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1868DB] font-semibold'
                                          : cn(
                                              'bg-gray-50/80 border-gray-200/80 text-gray-700',
                                              theme.chipHover
                                            )
                                      )}
                                    >
                                      <span className="truncate">{sub.title}</span>
                                      {isSubActive && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-[#1868DB] shrink-0" />
                                      )}
                                    </Link>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </section>
                )
              })
            )}
          </div>
        </div>
      )}
    </>
  )
}
