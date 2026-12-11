import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getEmployeeSchedules, getEmployees } from '@/services/employee.service'
import { SchedulesClient } from './SchedulesClient'

export const metadata = { title: 'Staff Schedules | StayNext' }

export default async function SchedulesPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [schedules, employees] = propertyId
    ? await Promise.all([
        getEmployeeSchedules(propertyId, undefined, undefined, ctx?.allowedPropertyIds),
        getEmployees(propertyId, undefined, ctx?.allowedPropertyIds),
      ])
    : [[], []]

  return (
    <SchedulesClient
      initialSchedules={schedules}
      employees={employees}
      propertyId={propertyId}
    />
  )
}
