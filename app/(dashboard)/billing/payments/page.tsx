import React from 'react'
import { getPayments } from '@/services/billing.service'
import { resolveAuthContext } from '@/services/tenant.service'
import { PaymentsClient } from './PaymentsClient'

export const metadata = { title: 'Payment Transactions | StayNext' }

export default async function PaymentsPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''
  const payments = propertyId ? await getPayments(propertyId, undefined, ctx?.allowedPropertyIds) : []

  return <PaymentsClient initialPayments={payments} propertyId={propertyId} />
}
