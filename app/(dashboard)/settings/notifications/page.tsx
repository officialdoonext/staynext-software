import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getPropertySettings } from '@/services/settings.service'
import { getNotificationRecipients } from '@/services/notification-settings.service'
import { NotificationsClient } from './NotificationsClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Staff Notification Channels | StayNext' }

export default async function NotificationsSettingsPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''
  const [property, recipients] = await Promise.all([
    propertyId ? getPropertySettings(propertyId, ctx?.allowedPropertyIds) : Promise.resolve(null),
    propertyId ? getNotificationRecipients(propertyId) : Promise.resolve([]),
  ])

  return <NotificationsClient propertyId={property?.id || propertyId} initialRecipients={recipients} />
}
