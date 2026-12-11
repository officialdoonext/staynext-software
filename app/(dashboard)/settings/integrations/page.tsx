import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPropertySettings } from '@/services/settings.service'
import { getWhatsAppConfig, getImageKitConfig } from '@/services/integration-settings.service'
import { IntegrationsClient } from './IntegrationsClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Third-Party Integrations | StayNext' }

export default async function IntegrationsSettingsPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [property, whatsAppConfig, imageKitConfig] = await Promise.all([
    propertyId ? getPropertySettings(propertyId, ctx?.allowedPropertyIds) : Promise.resolve(null),
    propertyId ? getWhatsAppConfig(propertyId) : Promise.resolve({
      accessToken: '',
      phoneNumberId: '',
      businessAccountId: '',
      isEnabled: false,
    }),
    propertyId ? getImageKitConfig(propertyId) : Promise.resolve({
      publicKey: '',
      privateKey: '',
      urlEndpoint: '',
      isEnabled: false,
    }),
  ])

  const effectivePropertyId = property?.id || propertyId

  return (
    <IntegrationsClient
      propertyId={effectivePropertyId}
      initialWhatsAppConfig={whatsAppConfig}
      initialImageKitConfig={imageKitConfig}
    />
  )
}
