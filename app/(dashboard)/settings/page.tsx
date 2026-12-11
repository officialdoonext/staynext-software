import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPropertySettings } from '@/services/settings.service'
import { getProperties } from '@/services/property.service'
import { GeneralSettingsClient } from './GeneralSettingsClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'System & Property Settings | StayNext' }

export default async function SettingsPage() {
  const ctx = await resolveAuthContext()
  const properties = await getProperties(undefined, undefined, undefined, ctx?.tenantId)
  const primaryId = properties[0]?.id
  const property = await getPropertySettings(primaryId, ctx?.allowedPropertyIds)

  return <GeneralSettingsClient initialProperty={property} properties={properties} />
}
