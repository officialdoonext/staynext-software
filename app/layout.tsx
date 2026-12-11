import type { Metadata } from "next"
import "./globals.css"
import { Toaster } from "sonner"
import { GlobalNumberInputListener } from "@/components/common/GlobalNumberInputListener"

export const metadata: Metadata = {
  title: { default: "StayNext - Hotel Management", template: "%s | StayNext" },
  description: "Professional Hotel, Lodge & Resort Management SaaS",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full">
      <body suppressHydrationWarning className="h-full bg-gray-50 font-sans antialiased">
        <GlobalNumberInputListener />
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  )
}
