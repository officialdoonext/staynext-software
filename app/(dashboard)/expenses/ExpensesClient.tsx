'use client'

import React, { useState } from 'react'
import {
  Receipt,
  Plus,
  DollarSign,
  Tag,
  TrendingDown,
  Calendar,
  Download,
  Search,
  Trash2,
  FolderTree,
  Filter,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { ExpenseRecord, ExpenseCategoryRecord, deleteExpense } from '@/services/expense.service'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { CustomDatePicker } from '@/components/ui/custom-date-picker'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface ExpensesClientProps {
  initialExpenses: ExpenseRecord[]
  categories?: ExpenseCategoryRecord[]
  propertyId: string
}

export function ExpensesClient({ initialExpenses, categories = [], propertyId }: ExpensesClientProps) {
  const router = useRouter()
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(initialExpenses)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const filtered = expenses.filter((exp) => {
    const matchesStatus = statusFilter === 'all' || exp.status === statusFilter
    const matchesCategory = categoryFilter === 'all' || exp.categoryId === categoryFilter
    const matchesMethod = methodFilter === 'all' || exp.paymentMethod === methodFilter
    const matchesStartDate = !startDate || exp.expenseDate >= startDate
    const matchesEndDate = !endDate || exp.expenseDate <= endDate
    const q = searchTerm.toLowerCase()
    const matchesSearch =
      !searchTerm ||
      exp.description.toLowerCase().includes(q) ||
      (exp.vendorName && exp.vendorName.toLowerCase().includes(q)) ||
      (exp.categoryName && exp.categoryName.toLowerCase().includes(q))
    return matchesStatus && matchesCategory && matchesMethod && matchesStartDate && matchesEndDate && matchesSearch
  })

  const hasActiveFilters =
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    methodFilter !== 'all' ||
    Boolean(startDate) ||
    Boolean(endDate) ||
    Boolean(searchTerm)

  const clearAllFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setCategoryFilter('all')
    setMethodFilter('all')
    setStartDate('')
    setEndDate('')
  }

  const totalSpent = expenses.reduce((acc, e) => acc + e.amount, 0)
  const approvedCount = expenses.filter((e) => e.status === 'approved').length

  const handleDeleteConfirm = async () => {
    if (!deleteId) return
    setIsDeleting(true)
    const res = await deleteExpense(deleteId)
    setIsDeleting(false)

    if (res.success) {
      toast.success('Expense record deleted successfully')
      setExpenses((prev) => prev.filter((e) => e.id !== deleteId))
      setDeleteId(null)
      router.refresh()
    } else {
      toast.error(res.error || 'Failed to delete expense')
    }
  }

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      toast.info('No expense records to export')
      return
    }
    const headers = ['Date', 'Description', 'Category', 'Vendor', 'Payment Method', 'Amount', 'Status']
    const rows = filtered.map((e) => [
      e.expenseDate,
      `"${e.description}"`,
      `"${e.categoryName}"`,
      `"${e.vendorName || '-'}"`,
      e.paymentMethod,
      e.amount,
      e.status,
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `expenses_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-6 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-gray-900 font-sans">
            Expenses &amp; Operating Outlays
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Track daily operating costs, supplier purchase orders, vendor invoices, and category budgets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/expenses/categories">
            <Button variant="outline" size="sm" className="text-xs h-9 cursor-pointer rounded-md font-medium">
              <FolderTree className="h-4 w-4 mr-1.5 text-[#1868DB]" />
              <span className="sm:hidden">Categories</span>
              <span className="hidden sm:inline">Categories &amp; Budgets</span>
            </Button>
          </Link>
          <Link href="/expenses/new">
            <Button
              size="sm"
              className="bg-[#1868DB] hover:bg-[#1355B5] text-white text-xs h-9 cursor-pointer rounded-md font-medium"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Record Expense</span>
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="text-xs h-9 cursor-pointer rounded-md font-medium"
          >
            <Download className="h-4 w-4 mr-1.5" />
            <span className="sm:hidden">Export</span>
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-md border border-gray-200 shadow-2xs">
          <div className="flex items-center gap-2 text-rose-600">
            <DollarSign className="h-5 w-5" />
            <span className="text-xs font-medium text-gray-600">Total Outlay Logged</span>
          </div>
          <p className="text-2xl font-medium text-gray-900 mt-2">{formatCurrency(totalSpent)}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">{expenses.length} operating disbursements</p>
        </div>

        <div className="bg-white p-4 rounded-md border border-gray-200 shadow-2xs">
          <div className="flex items-center gap-2 text-emerald-600">
            <Receipt className="h-5 w-5" />
            <span className="text-xs font-medium text-gray-600">Approved Expenses</span>
          </div>
          <p className="text-2xl font-medium text-emerald-600 mt-2">{approvedCount}</p>
          <p className="text-[11px] text-gray-500 mt-0.5">Audited &amp; verified disbursements</p>
        </div>

        <div className="bg-white p-4 rounded-md border border-gray-200 shadow-2xs">
          <div className="flex items-center gap-2 text-[#1868DB]">
            <TrendingDown className="h-5 w-5" />
            <span className="text-xs font-medium text-gray-600">Average Expense</span>
          </div>
          <p className="text-2xl font-medium text-[#1868DB] mt-2">
            {formatCurrency(expenses.length > 0 ? totalSpent / expenses.length : 0)}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">Per recorded transaction</p>
        </div>
      </div>

      {/* Filter and Search Bar with Custom Dropdowns and Date Pickers */}
      <div className="bg-white p-4 rounded-md border border-gray-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          {/* Keyword Search */}
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search expense, vendor, category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-[#1868DB]"
            />
          </div>

          {/* Category Filter */}
          <div>
            <SearchableSelect
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'all', label: 'All Categories' },
                ...categories.map((c) => ({
                  value: c.id,
                  label: c.code ? `${c.name} (${c.code})` : c.name,
                })),
              ]}
              placeholder="Filter Category..."
              searchPlaceholder="Search category..."
            />
          </div>

          {/* Payment Method Filter */}
          <div>
            <SearchableSelect
              value={methodFilter}
              onChange={setMethodFilter}
              options={[
                { value: 'all', label: 'All Methods' },
                { value: 'card', label: 'Credit Card' },
                { value: 'wire', label: 'Wire / UPI' },
                { value: 'cash', label: 'Petty Cash' },
                { value: 'vendor_credit', label: 'Vendor Credit' },
              ]}
              placeholder="Filter Method..."
              searchPlaceholder="Search method..."
            />
          </div>

          {/* Status Filter */}
          <div>
            <SearchableSelect
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'approved', label: 'Approved' },
                { value: 'pending', label: 'Pending Audit' },
                { value: 'rejected', label: 'Rejected' },
              ]}
              placeholder="Filter Status..."
            />
          </div>

          {/* Clear Button */}
          <div>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={clearAllFilters}
                className="w-full h-9 text-xs font-medium text-gray-600 hover:text-gray-900 border-dashed cursor-pointer rounded-md"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Clear Filters
              </Button>
            )}
          </div>
        </div>

        {/* Date Range Row */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 text-xs text-gray-600">
          <div className="flex items-center gap-1.5 font-medium text-gray-700 shrink-0">
            <Calendar className="h-3.5 w-3.5 text-[#1868DB]" />
            <span>Date Range:</span>
          </div>

          <div className="w-40">
            <CustomDatePicker
              value={startDate}
              onChange={setStartDate}
              placeholder="From date..."
            />
          </div>

          <span className="text-gray-400 font-medium">to</span>

          <div className="w-40">
            <CustomDatePicker
              value={endDate}
              onChange={setEndDate}
              placeholder="To date..."
            />
          </div>

          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('')
                setEndDate('')
              }}
              className="text-[11px] text-[#1868DB] hover:underline font-medium cursor-pointer ml-1"
            >
              Reset dates
            </button>
          )}

          <div className="ml-auto text-[11px] text-gray-400">
            Showing {filtered.length} of {expenses.length} records
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-md border border-gray-200 p-12 text-center max-w-lg mx-auto my-8 shadow-2xs">
          <div className="w-12 h-12 bg-[#EFF6FF] text-[#1868DB] rounded-md flex items-center justify-center mx-auto mb-4">
            <Receipt className="h-6 w-6" />
          </div>
          <h3 className="text-base font-medium text-gray-900 font-sans">No Expenses Recorded</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            Log hotel utility bills, linen purchases, kitchen provisions, and supplier invoices to track outlays.
          </p>
          <div className="mt-6">
            <Link href="/expenses/new">
              <Button size="sm" className="bg-[#1868DB] hover:bg-[#1355B5] text-white font-medium cursor-pointer rounded-md">
                <Plus className="h-4 w-4 mr-1.5" />
                Record First Expense
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-md shadow-2xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50/75">
                <TableHead className="text-xs font-medium">Date</TableHead>
                <TableHead className="text-xs font-medium">Description</TableHead>
                <TableHead className="text-xs font-medium">Category</TableHead>
                <TableHead className="text-xs font-medium">Vendor / Payee</TableHead>
                <TableHead className="text-xs font-medium">Method</TableHead>
                <TableHead className="text-xs font-medium">Amount</TableHead>
                <TableHead className="text-xs font-medium">Status</TableHead>
                <TableHead className="text-xs font-medium text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((exp) => (
                <TableRow key={exp.id} className="hover:bg-gray-50/50">
                  <TableCell className="text-xs text-gray-500 whitespace-nowrap">
                    {formatDate(exp.expenseDate)}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-gray-900 max-w-xs truncate">
                    {exp.description}
                  </TableCell>
                  <TableCell className="text-xs text-gray-600">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-gray-100 text-gray-800 text-[11px]">
                      {exp.categoryName}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-gray-600">{exp.vendorName || '-'}</TableCell>
                  <TableCell className="text-xs capitalize text-gray-500">
                    {exp.paymentMethod?.replace('_', ' ') || 'Cash'}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-rose-600 font-mono">
                    {formatCurrency(exp.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={exp.status === 'approved' ? 'success' : exp.status === 'pending' ? 'warning' : 'outline'}
                      className="text-[10px] capitalize rounded-sm"
                    >
                      {exp.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteId(exp.id)}
                      className="h-7 w-7 p-0 text-gray-400 hover:text-rose-600 cursor-pointer rounded-md"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent className="max-w-sm rounded-md">
          <DialogHeader>
            <DialogTitle className="text-base font-medium font-sans">Delete Expense Record</DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Are you sure you want to delete this expense record? This operation permanently updates the financial ledger.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteId(null)}
              className="text-xs cursor-pointer rounded-md"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={isDeleting}
              onClick={handleDeleteConfirm}
              className="text-xs bg-rose-600 hover:bg-rose-700 text-white cursor-pointer rounded-md font-medium"
            >
              {isDeleting ? 'Deleting...' : 'Delete Expense'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

