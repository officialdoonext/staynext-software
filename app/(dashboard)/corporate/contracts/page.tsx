import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getCorporateContracts, getCorporateAccounts } from '@/services/corporate.service'
import { ContractsClient } from './ContractsClient'

export const metadata = { title: 'Corporate Contracts | StayNext' }

export default async function ContractsPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [contracts, accounts] = propertyId
    ? await Promise.all([
        getCorporateContracts(propertyId, ctx?.allowedPropertyIds),
        getCorporateAccounts(propertyId, undefined, ctx?.allowedPropertyIds),
      ])
    : [[], []]

  return (
    <ContractsClient
      initialContracts={contracts}
      accounts={accounts}
      propertyId={propertyId}
    />
  )
}
