import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getComplianceOverview, getForeignGuests, getPropertyLicenses } from '@/services/compliance.service'
import ComplianceOverviewClient from './ComplianceOverviewClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Statutory Compliance & Form III FRRO | StayNext',
  description: 'Indian Hospitality Regulatory Compliance, Foreign Guest FRRO Form III, and Property Licenses Console',
}

export default async function CompliancePage() {
  const ctx = await resolveAuthContext()
  const [overview, foreignGuests, licenses] = await Promise.all([
    getComplianceOverview(undefined, ctx ? { tenantId: ctx.tenantId, allowedPropertyIds: ctx.allowedPropertyIds } : undefined),
    getForeignGuests(undefined, ctx?.tenantId),
    getPropertyLicenses(undefined, ctx?.allowedPropertyIds),
  ])

  return (
    <ComplianceOverviewClient
      overview={overview}
      foreignGuests={foreignGuests}
      licenses={licenses}
    />
  )
}
