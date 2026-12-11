import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getProperties, getTenantPropertyStats } from '@/services/property.service'
import PropertiesListClient from '@/components/properties/PropertiesListClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Property Management | StayNext' }

export default async function PropertiesPage() {
  const ctx = await resolveAuthContext()
  const [properties, propertyStats] = await Promise.all([
    getProperties(undefined, undefined, undefined, ctx?.tenantId),
    getTenantPropertyStats(ctx?.tenantId),
  ])

  return (
    <PropertiesListClient
      initialProperties={properties}
      propertyStats={propertyStats}
    />
  )
}
