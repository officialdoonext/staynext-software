import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getProperties } from '@/services/property.service'
import { getMenuItems, getMenuCategories } from '@/services/restaurant.service'
import { MenuClient } from './MenuClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Menu Items | StayNext' }

export default async function MenuPage() {
  const ctx = await resolveAuthContext()
  const properties = await getProperties(undefined, undefined, undefined, ctx?.tenantId)
  const primaryProp = properties[0]
  const propertyId = ctx?.activePropertyId || primaryProp?.id || ''

  const [items, categories] = propertyId
    ? await Promise.all([
        getMenuItems(propertyId, undefined, ctx?.allowedPropertyIds),
        getMenuCategories(propertyId, ctx?.allowedPropertyIds),
      ])
    : [[], []]

  return (
    <MenuClient
      initialItems={items}
      categories={categories}
      propertyId={propertyId}
      properties={properties}
    />
  )
}
