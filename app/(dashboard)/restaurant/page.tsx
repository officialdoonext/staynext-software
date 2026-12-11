import React from 'react'
import { createClient } from '@/lib/supabase/server'
import { resolveAuthContext } from '@/services/tenant.service'
import {
  getRestaurantOrders,
  getRestaurantTables,
  getMenuItems,
} from '@/services/restaurant.service'
import { RestaurantClient } from './RestaurantClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Restaurant & POS | StayNext' }

export default async function RestaurantPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  if (!propertyId) {
    return (
      <RestaurantClient
        initialOrders={[]}
        tables={[]}
        menuItems={[]}
        propertyId=""
        rooms={[]}
      />
    )
  }

  const supabase = await createClient()
  const [orders, tables, menuItems, roomsRes] = await Promise.all([
    getRestaurantOrders(propertyId, undefined, ctx?.allowedPropertyIds),
    getRestaurantTables(propertyId, ctx?.allowedPropertyIds),
    getMenuItems(propertyId, undefined, ctx?.allowedPropertyIds),
    supabase
      .from('rooms')
      .select('id, room_number')
      .eq('property_id', propertyId)
      .order('room_number', { ascending: true }),
  ])

  const rooms = (roomsRes.data || []).map((r: { id: string; room_number: string }) => ({
    id: r.id,
    roomNumber: r.room_number,
  }))

  return (
    <RestaurantClient
      initialOrders={orders}
      tables={tables}
      menuItems={menuItems}
      propertyId={propertyId}
      rooms={rooms}
    />
  )
}
