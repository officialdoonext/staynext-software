import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getSeasonalRates } from '@/services/rate.service'
import { SeasonalClient } from './SeasonalClient'

export const metadata = { title: 'Seasonal Multipliers | StayNext' }

export default async function SeasonalPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const rates = propertyId ? await getSeasonalRates(propertyId, ctx?.allowedPropertyIds) : []

  return <SeasonalClient initialRates={rates} propertyId={propertyId} />
}
