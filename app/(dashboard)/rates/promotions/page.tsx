import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getRatePromotions } from '@/services/rate.service'
import { PromotionsClient } from './PromotionsClient'

export const metadata = { title: 'Promotions & Coupons | StayNext' }

export default async function PromotionsPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const promotions = propertyId ? await getRatePromotions(propertyId, ctx?.allowedPropertyIds) : []

  return <PromotionsClient initialPromotions={promotions} propertyId={propertyId} />
}
