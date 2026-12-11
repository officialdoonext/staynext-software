import { Metadata } from "next"
import AuthForm from "@/components/forms/AuthForm"
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Register Property | StayNext Hotel Management",
}

export default function RegisterPage() {
  return (
    <div className="bg-white border border-gray-200 rounded-md shadow-sm p-6 sm:p-8 max-w-md w-full mx-auto">
      <div className="text-center mb-6">
        <div className="flex justify-center mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/headerlogo.png"
            alt="StayNext"
            className="h-10 w-auto max-w-[200px] object-contain"
          />
        </div>
        <h1 className="text-xl font-medium text-gray-900">Register New Property</h1>
        <p className="text-gray-500 text-xs mt-1">
          Create a tenant organization for your hotel, lodge, or resort
        </p>
      </div>

      <Suspense fallback={<div className="h-48 flex items-center justify-center text-xs text-gray-400">Loading registration...</div>}>
        <AuthForm initialTab="signup" />
      </Suspense>

      <PwaInstallButton />
    </div>
  )
}
