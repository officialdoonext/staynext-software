import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPropertySettings, getPropertyUsers } from '@/services/settings.service'
import { UsersClient } from './UsersClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Users & Permissions | StayNext' }

export default async function SettingsUsersPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''
  const [property, users] = propertyId
    ? await Promise.all([
        getPropertySettings(propertyId, ctx?.allowedPropertyIds),
        getPropertyUsers(propertyId),
      ])
    : [null, []]

  return <UsersClient propertyId={property?.id || propertyId} users={users} />
}
