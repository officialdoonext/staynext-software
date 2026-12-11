import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPayments } from '@/services/billing.service'
import { RevenueReportClient } from './RevenueReportClient'

export const metadata = { title: 'Gross Revenue Report | StayNext' }

export default async function RevenueReportPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const payments = propertyId ? await getPayments(propertyId, undefined, ctx?.allowedPropertyIds) : []

  return <RevenueReportClient payments={payments} propertyId={propertyId} />
}
