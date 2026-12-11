import React from 'react'
import { createClient } from '@/lib/supabase/server'
import { getFolios } from '@/services/billing.service'
import { resolveAuthContext } from '@/services/tenant.service'
import { BillingClient } from './BillingClient'

export const metadata = { title: 'Billing & Folios | StayNext' }

export default async function BillingPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  if (!propertyId) {
    return <BillingClient initialFolios={[]} propertyId="" todayCollected={0} />
  }

  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]

  const [folios, paymentsRes] = await Promise.all([
    getFolios(propertyId, undefined, ctx?.allowedPropertyIds),
    supabase
      .from('payments')
      .select('amount')
      .eq('property_id', propertyId)
      .gte('created_at', `${today}T00:00:00`)
      .eq('status', 'completed'),
  ])

  const todayCollected = (paymentsRes.data || []).reduce(
    (acc: number, p: { amount?: number }) => acc + Number(p.amount || 0),
    0
  )

  return (
    <BillingClient
      initialFolios={folios}
      propertyId={propertyId}
      todayCollected={todayCollected}
    />
  )
}
