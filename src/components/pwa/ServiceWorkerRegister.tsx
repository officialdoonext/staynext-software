'use client'

import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    __staynextDeferredPrompt?: Event | null
  }
}

const DEPLOY_RELOAD_GUARD_KEY = 'staynext_last_deploy_reload'
const DEPLOY_RELOAD_COOLDOWN_MS = 15_000
const VERSION_CHECK_INTERVAL_MS = 180_000

export function ServiceWorkerRegister() {
  const initialVersionRef = useRef<string | null>(null)
  const reloadingRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const capturePrompt = (e: Event) => {
      e.preventDefault()
      window.__staynextDeferredPrompt = e
      window.dispatchEvent(new CustomEvent('staynext:installpromptready'))
    }

    const clearPrompt = () => {
      window.__staynextDeferredPrompt = null
    }

    window.addEventListener('beforeinstallprompt', capturePrompt)
    window.addEventListener('appinstalled', clearPrompt)

    const swSupported = 'serviceWorker' in navigator
    let swRegistration: ServiceWorkerRegistration | null = null
    const hadControllerAtMount = swSupported && Boolean(navigator.serviceWorker.controller)

    const triggerUpdateReload = () => {
      if (reloadingRef.current) return

      try {
        const lastReload = Number(window.sessionStorage.getItem(DEPLOY_RELOAD_GUARD_KEY) || '0')
        if (lastReload && Date.now() - lastReload < DEPLOY_RELOAD_COOLDOWN_MS) {
          return
        }
        window.sessionStorage.setItem(DEPLOY_RELOAD_GUARD_KEY, String(Date.now()))
      } catch {
        // Proceed even if sessionStorage is restricted
      }

      reloadingRef.current = true
      window.location.reload()
    }

    const checkDeploymentUpdate = async () => {
      try {
        if (swRegistration) {
          swRegistration.update().catch(() => {})
        }

        const res = await fetch('/api/version', {
          method: 'GET',
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        })
        if (!res.ok) return

        const data = (await res.json()) as { version?: string }
        const liveVersion = data?.version
        if (!liveVersion) return

        if (initialVersionRef.current === null) {
          initialVersionRef.current = liveVersion
          return
        }

        if (liveVersion !== initialVersionRef.current) {
          triggerUpdateReload()
        }
      } catch {
        // Ignore transient offline or network errors
      }
    }

    const handleControllerChange = () => {
      if (hadControllerAtMount) {
        triggerUpdateReload()
      }
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkDeploymentUpdate()
      }
    }

    const handleFocus = () => {
      void checkDeploymentUpdate()
    }

    const handleOnline = () => {
      void checkDeploymentUpdate()
    }

    // Automatically recover if a background deployment invalidated old client chunks or server actions
    const handleChunkOrActionError = (event: ErrorEvent | PromiseRejectionEvent) => {
      const msg =
        event instanceof ErrorEvent
          ? event.message
          : String((event.reason && (event.reason.message || event.reason)) || '')

      if (
        msg.includes('ChunkLoadError') ||
        msg.includes('Loading chunk') ||
        msg.includes('Failed to find Server Action')
      ) {
        void checkDeploymentUpdate()
      }
    }

    let onLoadRegister: (() => void) | undefined

    if (swSupported) {
      const registerSw = async () => {
        try {
          const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
            updateViaCache: 'none',
          })
          swRegistration = registration
          void registration.update().catch(() => {})
        } catch (err) {
          console.warn('Service worker registration skipped:', err)
        }
      }

      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

      if (document.readyState === 'complete') {
        void registerSw()
      } else {
        onLoadRegister = () => {
          void registerSw()
        }
        window.addEventListener('load', onLoadRegister, { once: true })
      }
    }

    // Establish initial deployment version baseline, then check on foreground/focus/interval
    void checkDeploymentUpdate()
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkDeploymentUpdate()
      }
    }, VERSION_CHECK_INTERVAL_MS)

    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleFocus)
    window.addEventListener('online', handleOnline)
    window.addEventListener('error', handleChunkOrActionError)
    window.addEventListener('unhandledrejection', handleChunkOrActionError)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('beforeinstallprompt', capturePrompt)
      window.removeEventListener('appinstalled', clearPrompt)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('error', handleChunkOrActionError)
      window.removeEventListener('unhandledrejection', handleChunkOrActionError)
      if (onLoadRegister) {
        window.removeEventListener('load', onLoadRegister)
      }
      if (swSupported) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
      }
    }
  }, [])

  return null
}
