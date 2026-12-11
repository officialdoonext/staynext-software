import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import {
  getInventoryItems,
  getInventoryCategories,
  getSuppliers,
} from '@/services/inventory.service'
import { InventoryClient } from './InventoryClient'

export const metadata = { title: 'Inventory Management | StayNext' }

export default async function InventoryPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [items, categories, suppliers] = propertyId
    ? await Promise.all([
        getInventoryItems(propertyId, undefined, ctx?.allowedPropertyIds),
        getInventoryCategories(propertyId, ctx?.allowedPropertyIds),
        getSuppliers(propertyId, ctx?.allowedPropertyIds),
      ])
    : [[], [], []]

  return (
    <InventoryClient
      initialItems={items}
      categories={categories}
      suppliers={suppliers}
      propertyId={propertyId}
    />
  )
}
