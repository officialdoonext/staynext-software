import React from 'react'
import { getInvoices } from '@/services/billing.service'
import { resolveAuthContext } from '@/services/tenant.service'
import { InvoicesClient } from './InvoicesClient'

export const metadata = { title: 'Tax Invoices & Receipts | StayNext' }

export default async function InvoicesPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''
  const invoices = propertyId ? await getInvoices(propertyId, undefined, ctx?.allowedPropertyIds) : []

  return <InvoicesClient initialInvoices={invoices} propertyId={propertyId} />
}
