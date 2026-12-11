import type { Metadata, Viewport } from "next"
import "./globals.css"
import { Toaster } from "sonner"
import { GlobalNumberInputListener } from "@/components/common/GlobalNumberInputListener"
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister"

export const viewport: Viewport = {
  themeColor: "#1868DB",
  width: "device-width",
  initialScale: 1,
}

export const metadata: Metadata = {
  title: { default: "StayNext - Hotel Management", template: "%s | StayNext" },
  description: "Professional Hotel, Lodge & Resort Management SaaS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
    ],
    shortcut: "/favicon.png",
    apple: [
      { url: "/appicon.png", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "StayNext",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full">
      <body suppressHydrationWarning className="h-full bg-gray-50 font-sans antialiased">
        <ServiceWorkerRegister />
        <GlobalNumberInputListener />
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  )
}
