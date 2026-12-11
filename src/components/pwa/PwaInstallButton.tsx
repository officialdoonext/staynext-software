'use client'

import React, { useEffect, useState } from 'react'
import { Download, Share, PlusSquare, Info } from 'lucide-react'
import { toast } from 'sonner'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt(): Promise<void>
}

const INSTALLED_STORAGE_KEY = 'staynext_pwa_installed'

function detectRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    nav.standalone === true ||
    document.referrer.startsWith('android-app://')
  )
}

export function PwaInstallButton() {
  const [isReady, setIsReady] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstructions, setShowInstructions] = useState(false)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    const standalone = detectRunningStandalone()
    let storedInstalled = false
    try {
      storedInstalled = window.localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true'
    } catch {}

    const nav = window.navigator as Navigator & { MSStream?: unknown }
    const iosDevice = /iPad|iPhone|iPod/.test(nav.userAgent) && !nav.MSStream

    const earlyPrompt = (window as Window & { __staynextDeferredPrompt?: BeforeInstallPromptEvent | null })
      .__staynextDeferredPrompt

    queueMicrotask(() => {
      setIsIOS(iosDevice)
      if (earlyPrompt) {
        setDeferredPrompt(earlyPrompt)
        setIsInstalled(false)
      } else {
        setIsInstalled(standalone || storedInstalled)
      }
      setIsReady(true)
    })

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      // If the browser fires beforeinstallprompt, the app is not currently installed
      try {
        window.localStorage.removeItem(INSTALLED_STORAGE_KEY)
      } catch {}
      setIsInstalled(false)
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const handleEarlyPromptReady = () => {
      const promptEvt = (window as Window & { __staynextDeferredPrompt?: BeforeInstallPromptEvent | null })
        .__staynextDeferredPrompt
      if (promptEvt) {
        try {
          window.localStorage.removeItem(INSTALLED_STORAGE_KEY)
        } catch {}
        setIsInstalled(false)
        setDeferredPrompt(promptEvt)
      }
    }

    const handleAppInstalled = () => {
      try {
        window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true')
      } catch {}
      ;(window as Window & { __staynextDeferredPrompt?: Event | null }).__staynextDeferredPrompt = null
      setDeferredPrompt(null)
      setIsInstalled(true)
      setShowInstructions(false)
      toast.success('StayNext App installed successfully!')
    }

    const mediaQuery = window.matchMedia('(display-mode: standalone)')
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsInstalled(true)
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('staynext:installpromptready', handleEarlyPromptReady)
    window.addEventListener('appinstalled', handleAppInstalled)
    mediaQuery.addEventListener('change', handleDisplayModeChange)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('staynext:installpromptready', handleEarlyPromptReady)
      window.removeEventListener('appinstalled', handleAppInstalled)
      mediaQuery.removeEventListener('change', handleDisplayModeChange)
    }
  }, [])

  // Hide completely while hydrating or once installed / opened in standalone app
  if (!isReady || isInstalled) {
    return null
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      setInstalling(true)
      try {
        await deferredPrompt.prompt()
        const choice = await deferredPrompt.userChoice
        if (choice.outcome === 'accepted') {
          try {
            window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true')
          } catch {}
          setIsInstalled(true)
        }
        setDeferredPrompt(null)
      } catch {
        setShowInstructions((prev) => !prev)
      } finally {
        setInstalling(false)
      }
      return
    }

    setShowInstructions((prev) => !prev)
  }

  return (
    <div className="mt-5 pt-4 border-t border-gray-200">
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={installing}
        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0E4392] transition-colors cursor-pointer group"
      >
        <div className="flex items-center gap-2.5 text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/appicon.png"
            alt="StayNext App Icon"
            className="w-7 h-7 rounded-md object-cover border border-[#BFDBFE] bg-white shrink-0"
          />
          <div>
            <div className="text-xs font-medium text-[#0E4392] leading-tight">
              {installing ? 'Preparing Installer...' : 'Install StayNext App'}
            </div>
            <div className="text-[10px] text-[#1868DB] leading-tight mt-0.5">
              Quick launch on desktop &amp; mobile devices
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1868DB] group-hover:bg-[#1355B5] text-white text-[11px] font-medium shrink-0 transition-colors">
          <Download className="h-3 w-3" />
          Install
        </span>
      </button>

      {showInstructions && (
        <div className="mt-2.5 p-3 rounded-md bg-gray-50 border border-gray-200 text-[11px] text-gray-600 space-y-1.5">
          {isIOS ? (
            <div className="flex items-start gap-2">
              <Share className="h-3.5 w-3.5 text-[#1868DB] shrink-0 mt-0.5" />
              <span>
                In Safari, tap the <strong>Share</strong> icon and select{' '}
                <span className="inline-flex items-center gap-0.5 font-medium text-gray-800">
                  <PlusSquare className="h-3 w-3 text-[#1868DB]" /> Add to Home Screen
                </span>
                .
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <Info className="h-3.5 w-3.5 text-[#1868DB] shrink-0 mt-0.5" />
              <span>
                Click the <strong>Install</strong> icon in your browser&apos;s address bar, or open the browser menu and select{' '}
                <strong>Install StayNext</strong>.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
