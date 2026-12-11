'use client'

import React, { useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  Menu,
  Search,
  Calendar,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
} from 'lucide-react'
import PropertySelector from './PropertySelector'
import NotificationPanel from './NotificationPanel'
import UserMenu from './UserMenu'
import SearchModal from './SearchModal'
import Link from 'next/link'
import { cn } from '@/lib/utils'

interface HeaderProps {
  user: any
  sidebarOpen?: boolean
  onMenuClick: () => void
  onMobileMenuClick: () => void
}

export default function Header({
  user,
  sidebarOpen = true,
  onMenuClick,
  onMobileMenuClick,
}: HeaderProps) {
  const pathname = usePathname()
  const [searchOpen, setSearchOpen] = useState(false)
  const [isReloading, setIsReloading] = useState(false)

  const handleReloadPage = async () => {
    if (isReloading) return
    setIsReloading(true)
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg) {
          await Promise.race([
            reg.update(),
            new Promise((resolve) => setTimeout(resolve, 400)),
          ]).catch(() => {})
        }
      }
    } catch {
      // Ignore service worker lookup errors
    }
    window.location.reload()
  }

  // Generate breadcrumb path segments
  const pathSegments = pathname.split('/').filter(Boolean)
  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date())

  return (
    <>
      <header className="h-16 shrink-0 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-4 z-20">
        {/* Left Section: Sidebar Toggle, Brand Fallback & Breadcrumbs */}
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={onMobileMenuClick}
            className="md:hidden p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors focus:outline-none cursor-pointer"
            aria-label="Open mobile menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Desktop collapse / expand toggle */}
          <button
            type="button"
            onClick={onMenuClick}
            className={cn(
              "hidden md:flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium rounded-md transition-colors focus:outline-none cursor-pointer border",
              sidebarOpen
                ? "text-gray-500 hover:text-gray-900 hover:bg-gray-100 border-transparent"
                : "text-[#1868DB] bg-[#EFF6FF] border-[#BFDBFE] hover:bg-[#DBEAFE]"
            )}
            title={sidebarOpen ? "Collapse Sidebar to Icons" : "Expand Full Sidebar"}
            aria-label={sidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 text-[#1868DB]" />
            )}
          </button>

          {/* Mobile Header Brand Logo */}
          <Link href="/dashboard" className="md:hidden shrink-0 flex items-center cursor-pointer mr-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/headerlogo.png"
              alt="StayNext"
              className="h-7 w-auto max-w-[130px] object-contain"
            />
          </Link>

          {/* Desktop Brand Logo when Sidebar is Collapsed */}
          {!sidebarOpen && (
            <Link href="/dashboard" className="hidden md:flex shrink-0 items-center cursor-pointer mr-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/headerlogo.png"
                alt="StayNext"
                className="h-7 w-auto max-w-[130px] object-contain"
              />
            </Link>
          )}

          {/* Breadcrumbs */}
          <nav className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 font-medium truncate ml-1">
            <Link href="/dashboard" className="hover:text-gray-900 cursor-pointer">
              StayNext
            </Link>
            {pathSegments.map((segment, index) => {
              const href = '/' + pathSegments.slice(0, index + 1).join('/')
              const isLast = index === pathSegments.length - 1
              const title = segment
                .replace(/-/g, ' ')
                .replace(/\b\w/g, (c) => c.toUpperCase())

              return (
                <React.Fragment key={href}>
                  <ChevronRight className="h-3 w-3 text-gray-400 shrink-0" />
                  {isLast ? (
                    <span className="text-gray-900 font-medium truncate">
                      {title}
                    </span>
                  ) : (
                    <Link href={href} className="hover:text-gray-900 truncate cursor-pointer">
                      {title}
                    </Link>
                  )}
                </React.Fragment>
              )
            })}
          </nav>
        </div>

        {/* Right Section: Property, Date, Search, Notifications, User */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Global Search Button */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-md hover:bg-gray-100 hover:text-gray-700 transition-colors focus:outline-none cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 text-gray-400" />
            <span className="hidden lg:inline-block">Search everything...</span>
            <kbd className="hidden lg:inline-block text-[10px] font-mono px-1.5 py-0.5 bg-white border border-gray-200 rounded-md text-gray-400">
              ⌘ K
            </kbd>
          </button>

          {/* Property Selector */}
          {/* <div className="hidden sm:block">
            <PropertySelector />
          </div> */}

          {/* Date Indicator */}
          {/* <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-md">
            <Calendar className="h-3.5 w-3.5 text-[#1868DB] shrink-0" />
            <span suppressHydrationWarning className="font-medium">{todayFormatted}</span>
          </div> */}

          {/* Notification Bell */}
          <NotificationPanel />

          {/* Reload Page Button */}
          <button
            type="button"
            onClick={handleReloadPage}
            disabled={isReloading}
            title="Reload page"
            aria-label="Reload page"
            className="p-2 text-gray-500 hover:text-[#1868DB] hover:bg-[#EFF6FF] border border-transparent hover:border-[#BFDBFE] rounded-md transition-colors focus:outline-none cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn('h-4 w-4', isReloading && 'animate-spin text-[#1868DB]')} />
          </button>

          <div className="h-6 w-px bg-gray-200 hidden sm:block" />

          {/* User Profile Menu */}
          <UserMenu user={user} />
        </div>
      </header>

      {/* Global Search Dialog */}
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}
