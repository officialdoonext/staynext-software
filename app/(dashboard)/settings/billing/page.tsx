import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPropertySettings, getTaxRates } from '@/services/settings.service'
import { TaxesAndBillingClient } from './TaxesAndBillingClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Statutory Taxes & SaaS Subscription | StayNext' }

export default async function SettingsBillingPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''
  const [property, taxRates] = propertyId
    ? await Promise.all([
        getPropertySettings(propertyId, ctx?.allowedPropertyIds),
        getTaxRates(propertyId),
      ])
    : [null, []]

  return <TaxesAndBillingClient property={property} taxRates={taxRates} />
}
