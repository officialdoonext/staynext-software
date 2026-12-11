import React from 'react'
import { resolveAuthContext } from '@/services/tenant.service'
import { getExpenses, getExpenseCategories } from '@/services/expense.service'
import { ExpensesClient } from './ExpensesClient'

export const metadata = { title: 'Expense Management | StayNext' }

export default async function ExpensesPage() {
  const ctx = await resolveAuthContext()
  const propertyId = ctx?.activePropertyId || ''

  const [expenses, categories] = await Promise.all([
    propertyId ? getExpenses(propertyId, undefined, ctx?.allowedPropertyIds) : Promise.resolve([]),
    propertyId ? getExpenseCategories(propertyId, ctx?.allowedPropertyIds) : Promise.resolve([]),
  ])

  return (
    <ExpensesClient
      initialExpenses={expenses}
      categories={categories}
      propertyId={propertyId}
    />
  )
}
