import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getRooms, getRoomTypes } from '@/services/room.service'
import { getBuildings, getFloors, getProperties } from '@/services/property.service'
import RoomsListClient from '@/components/rooms/RoomsListClient'

export const metadata = { title: 'Rooms Management | StayNext' }

export default async function RoomsPage() {
  const ctx = await resolveAuthContext()
  const properties = await getProperties(undefined, undefined, undefined, ctx?.tenantId)
  const primaryProp = properties[0]

  const [{ rooms }, roomTypes, buildings, floors] = await Promise.all([
    getRooms(primaryProp?.id, undefined, ctx?.allowedPropertyIds),
    getRoomTypes(primaryProp?.id, ctx?.allowedPropertyIds),
    getBuildings(primaryProp?.id, ctx?.allowedPropertyIds),
    getFloors(primaryProp?.id, undefined, ctx?.allowedPropertyIds),
  ])

  return (
    <RoomsListClient
      initialRooms={rooms}
      roomTypes={roomTypes}
      buildings={buildings}
      floors={floors}
      properties={properties}
    />
  )
}
