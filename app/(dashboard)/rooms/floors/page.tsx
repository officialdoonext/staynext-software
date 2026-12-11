import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getProperties, getFloors, getBuildings } from '@/services/property.service'
import RoomFloorsClient from '@/components/rooms/RoomFloorsClient'
import Link from 'next/link'
import { Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Floors Management | StayNext' }

export default async function RoomsFloorsPage() {
  const ctx = await resolveAuthContext()
  const properties = await getProperties(undefined, undefined, undefined, ctx?.tenantId)
  const primaryProp = properties[0]

  if (!primaryProp) {
    return (
      <div className="bg-white rounded-md border border-gray-200 p-12 text-center max-w-lg mx-auto my-8 font-sans">
        <Building2 className="h-8 w-8 text-[#1868DB] mx-auto mb-3" />
        <h3 className="text-sm font-medium text-gray-900">No Hotel Properties Found</h3>
        <p className="text-xs text-gray-500 mt-1">Please register a property branch first.</p>
        <div className="mt-4">
          <Link href="/properties/new">
            <Button size="sm" className="bg-[#1868DB] text-white text-xs rounded-md cursor-pointer font-medium">
              Register Property
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  const [floors, buildings] = await Promise.all([
    getFloors(primaryProp.id, undefined, ctx?.allowedPropertyIds),
    getBuildings(primaryProp.id, ctx?.allowedPropertyIds),
  ])

  return (
    <RoomFloorsClient
      property={primaryProp}
      properties={properties}
      buildings={buildings}
      initialFloors={floors}
    />
  )
}

