import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getProperties } from '@/services/property.service'
import { getFoodRequests } from '@/services/restaurant.service'
import { FoodRequestsClient } from './FoodRequestsClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Food Requests & In-Room Dining | StayNext' }

export default async function FoodRequestsPage() {
  const ctx = await resolveAuthContext()
  const [properties, initialRequests] = await Promise.all([
    getProperties(undefined, undefined, undefined, ctx?.tenantId),
    ctx?.activePropertyId
      ? getFoodRequests(ctx.activePropertyId, undefined, ctx.allowedPropertyIds)
      : Promise.resolve([]),
  ])
  const propertyId = ctx?.activePropertyId || properties[0]?.id || ''

  return (
    <FoodRequestsClient
      initialRequests={initialRequests}
      propertyId={propertyId}
      properties={properties}
    />
  )
}
