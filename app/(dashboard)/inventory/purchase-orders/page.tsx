import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPurchaseOrders, getSuppliers } from '@/services/inventory.service'
import { PurchaseOrdersClient } from './PurchaseOrdersClient'

export const metadata = { title: 'Purchase Orders | StayNext' }

export default async function PurchaseOrdersPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [orders, suppliers] = propertyId
    ? await Promise.all([
        getPurchaseOrders(propertyId, undefined, ctx?.allowedPropertyIds),
        getSuppliers(propertyId, ctx?.allowedPropertyIds),
      ])
    : [[], []]

  return (
    <PurchaseOrdersClient
      initialOrders={orders}
      suppliers={suppliers}
      propertyId={propertyId}
    />
  )
}
