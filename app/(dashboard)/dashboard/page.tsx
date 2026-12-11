import React, { Suspense } from 'react'
import {
  Calendar,
  DoorOpen,
  DoorClosed,
  Clock,
  AlertCircle,
  XCircle,
  BedDouble,
  CheckSquare,
  Users,
  Hotel,
  AlertTriangle,
  Wrench,
  DollarSign,
  TrendingUp,
  CreditCard,
  Receipt,
  Building,
  Globe,
  ShieldCheck,
  FileCheck,
  Moon,
  Landmark,
  Wallet,
  QrCode,
  FileText,
  CheckCircle2,
  UserCheck,
} from 'lucide-react'
import StatCard from '@/components/dashboard/StatCard'
import ArrivalsTable from '@/components/dashboard/ArrivalsTable'
import DeparturesTable from '@/components/dashboard/DeparturesTable'
import RecentReservationsTable from '@/components/dashboard/RecentReservationsTable'
import HousekeepingWidget from '@/components/dashboard/HousekeepingWidget'
import AlertsWidget from '@/components/dashboard/AlertsWidget'
import QuickActions from '@/components/dashboard/QuickActions'
import {
  LazyRevenueChart,
  LazyOccupancyChart,
  LazyBookingSourcesChart,
  LazyBookingTrendsChart,
} from '@/components/charts/LazyDashboardCharts'
import { getDashboardBundle } from '@/services/dashboard.service'
import { resolveAuthContext } from '@/services/tenant.service'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'

export const metadata = {
  title: 'Dashboard | StayNext Hotel Management',
}

interface DashboardPageProps {
  searchParams?: Promise<{ propertyId?: string }>
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const resolvedParams = searchParams ? await searchParams : {}
  const authContext = await resolveAuthContext(resolvedParams?.propertyId)
  const propertyId = authContext?.activePropertyId || resolvedParams?.propertyId

  const {
    stats,
    arrivals,
    departures,
    recentReservations,
    revenueData,
    roomTypePerf,
    housekeeping,
    bookingSources,
    bookingTrends,
  } = await getDashboardBundle(propertyId, authContext?.allowedPropertyIds)

  const today = new Date()

  // Room status data formatted for the donut chart
  const occupancyChartData = [
    { name: 'Occupied', value: stats.occupiedRooms, color: '#1868DB' },
    { name: 'Available', value: stats.availableRooms, color: '#10b981' },
    { name: 'Reserved', value: stats.reservedRooms, color: '#2E7CF0' },
    { name: 'Dirty / Cleaning', value: stats.dirtyRooms + stats.cleaningRooms, color: '#f59e0b' },
    { name: 'Maintenance', value: stats.maintenanceRooms + stats.outOfOrderRooms, color: '#ef4444' },
  ]

  return (
    <div className="space-y-6 w-full pb-12">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Hotel Operations Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time occupancy, revenue streams, and front-desk logistics &bull; {formatDate(today)}
          </p>
        </div>
        <QuickActions />
      </div>

      {/* Compliance & Night Audit Action Banners */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Form III Alert */}
        <div className={`p-3 rounded-md border flex items-center justify-between text-xs ${
          stats.formIIIPending > 0
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
        }`}>
          <div className="flex items-center gap-2.5">
            <Globe className={`h-4 w-4 shrink-0 ${stats.formIIIPending > 0 ? 'text-amber-600' : 'text-emerald-600'}`} />
            <div>
              <span className="font-semibold">FRRO Form III (Foreign Guests):</span>{' '}
              {stats.formIIIPending > 0 ? (
                <span><strong>{stats.formIIIPending}</strong> foreign arrival(s) pending reporting within 24h</span>
              ) : (
                <span>All foreign guest arrivals reported</span>
              )}
            </div>
          </div>
          <Link
            href="/front-desk"
            className="text-[11px] font-medium underline shrink-0 hover:opacity-80"
          >
            Review &rarr;
          </Link>
        </div>

        {/* KYC ID Verification Queue */}
        <div className={`p-3 rounded-md border flex items-center justify-between text-xs ${
          stats.idVerificationPending > 0
            ? 'bg-blue-50 border-blue-200 text-blue-900'
            : 'bg-gray-50 border-gray-200 text-gray-700'
        }`}>
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <span className="font-semibold">ID Proof / KYC Queue:</span>{' '}
              <span><strong>{stats.idVerificationPending}</strong> guest(s) awaiting verification</span>
            </div>
          </div>
          <Link
            href="/guests"
            className="text-[11px] font-medium underline shrink-0 text-blue-800 hover:opacity-80"
          >
            Verify &rarr;
          </Link>
        </div>

        {/* Night Audit Status */}
        <div className={`p-3 rounded-md border flex items-center justify-between text-xs ${
          stats.nightAuditCompleted
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0E4392]'
        }`}>
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 shrink-0 text-[#1868DB]" />
            <div>
              <span className="font-semibold">Night Audit:</span>{' '}
              <span>{stats.nightAuditCompleted ? 'Today’s closing completed' : 'Daily night closing pending'}</span>
            </div>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
            stats.nightAuditCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-[#DBEAFE] text-[#1868DB]'
          }`}>
            {stats.nightAuditCompleted ? 'Balanced' : 'Pending'}
          </span>
        </div>
      </div>

      {/* India Front Desk & Statutory Operations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-gray-500">
            India Front Desk &amp; Statutory Logistics
          </h2>
          <span className="text-[11px] text-gray-400">Rule 17 Immigration &bull; KYC &bull; Turnaround</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard
            title="Walk-in Guests"
            value={stats.walkInGuests}
            icon={DoorOpen}
            tone="primary"
            href="/front-desk"
            subtitle="Today's direct arrivals"
          />
          <StatCard
            title="Foreign Arrivals"
            value={stats.foreignGuestArrivals}
            icon={Globe}
            tone="sky"
            href="/front-desk"
            subtitle="Require Form III"
          />
          <StatCard
            title="Form III Pending"
            value={stats.formIIIPending}
            icon={AlertTriangle}
            tone={stats.formIIIPending > 0 ? "amber" : "slate"}
            href="/front-desk"
            subtitle="Due within 24h"
          />
          <StatCard
            title="Form III Submitted"
            value={stats.formIIISubmitted}
            icon={FileCheck}
            tone="emerald"
            href="/front-desk"
            subtitle="Reported to portal"
          />
          <StatCard
            title="Pending Cleaning"
            value={stats.pendingRoomCleaning}
            icon={Clock}
            tone="orange"
            href="/housekeeping"
            subtitle="Dirty & cleaning rooms"
          />
          <StatCard
            title="Room Maintenance"
            value={stats.roomMaintenance}
            icon={Wrench}
            tone="rose"
            href="/maintenance"
            subtitle="Out of order / repairs"
          />
        </div>
      </section>

      {/* Payment Modes & GST Collections (Daily Indian Reconciliation) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-gray-500">
            Payment Modes &amp; GST Reconciliation
          </h2>
          <Link href="/billing" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Detailed Ledger &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard
            title="Cash Collection"
            value={formatCurrency(stats.cashCollection)}
            icon={Wallet}
            tone="emerald"
            href="/billing/payments?method=cash"
            subtitle="Front-desk drawer"
          />
          <StatCard
            title="UPI Collection"
            value={formatCurrency(stats.upiCollection)}
            icon={QrCode}
            tone="primary"
            href="/billing/payments?method=upi"
            subtitle="PhonePe, GPay, Paytm"
          />
          <StatCard
            title="Card Collection"
            value={formatCurrency(stats.cardCollection)}
            icon={CreditCard}
            tone="sky"
            href="/billing/payments?method=card"
            subtitle="POS swipe machines"
          />
          <StatCard
            title="Credit / Pay Later"
            value={formatCurrency(stats.payLaterBalance)}
            icon={Landmark}
            tone="rose"
            href="/billing?filter=pending"
            subtitle="Outstanding receivables"
          />
          <StatCard
            title="GST Revenue"
            value={formatCurrency(stats.gstRevenue)}
            icon={FileText}
            tone="teal"
            href="/billing/invoices"
            subtitle={`CGST: ${formatCurrency(stats.cgstCollected)} | SGST: ${formatCurrency(stats.sgstCollected)}`}
          />
        </div>
      </section>

      {/* 2. Booking Statistics Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-gray-500">
            Reservation Metrics
          </h2>
          <Link href="/reservations" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            View All Reservations &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          <StatCard
            title="Total Reservations"
            value={stats.totalReservations}
            icon={Calendar}
            tone="primary"
            href="/reservations"
          />
          <StatCard
            title="Today's Check-ins"
            value={stats.todayCheckIns}
            icon={DoorOpen}
            tone="emerald"
            href="/front-desk"
          />
          <StatCard
            title="Today's Check-outs"
            value={stats.todayCheckOuts}
            icon={DoorClosed}
            tone="cyan"
            href="/front-desk"
          />
          <StatCard
            title="Upcoming Bookings"
            value={stats.upcomingReservations}
            icon={Clock}
            tone="amber"
            href="/reservations?filter=upcoming"
          />
          <StatCard
            title="Pending Approval"
            value={stats.pendingReservations}
            icon={AlertCircle}
            tone="orange"
            href="/reservations?status=pending"
          />
          <StatCard
            title="Cancelled"
            value={stats.cancelledReservations}
            icon={XCircle}
            tone="rose"
            href="/reservations?status=cancelled"
          />
        </div>
      </section>

      {/* 3. Room Inventory & Availability Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-gray-500">
            Room Inventory Status
          </h2>
          <Link href="/rooms" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Room Management &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 sm:gap-3">
          <StatCard
            title="Total Rooms"
            value={stats.totalRooms}
            icon={BedDouble}
            tone="slate"
            href="/rooms"
          />
          <StatCard
            title="Available"
            value={stats.availableRooms}
            icon={CheckSquare}
            tone="emerald"
            href="/rooms?status=available"
          />
          <StatCard
            title="Occupied"
            value={stats.occupiedRooms}
            icon={Users}
            tone="primary"
            href="/rooms?status=occupied"
          />
          <StatCard
            title="Reserved"
            value={stats.reservedRooms}
            icon={Hotel}
            tone="violet"
            href="/rooms?status=reserved"
          />
          <StatCard
            title="Dirty"
            value={stats.dirtyRooms}
            icon={AlertTriangle}
            tone="amber"
            href="/housekeeping?status=pending"
          />
          <StatCard
            title="Cleaning"
            value={stats.cleaningRooms}
            icon={Clock}
            tone="cyan"
            href="/housekeeping?status=in_progress"
          />
          <StatCard
            title="Maintenance"
            value={stats.maintenanceRooms}
            icon={Wrench}
            tone="orange"
            href="/maintenance"
          />
          <StatCard
            title="Out of Order"
            value={stats.outOfOrderRooms}
            icon={XCircle}
            tone="rose"
            href="/rooms?status=out_of_order"
          />
        </div>
      </section>

      {/* 4. Financial Statistics Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wider text-gray-500">
            Financial Ledger &amp; Revenue
          </h2>
          <Link href="/billing" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Billing &amp; Payments &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          <StatCard
            title="Today's Revenue"
            value={formatCurrency(stats.todayRevenue)}
            icon={DollarSign}
            tone="emerald"
            href="/billing/payments"
          />
          <StatCard
            title="Monthly Revenue"
            value={formatCurrency(stats.monthlyRevenue)}
            icon={TrendingUp}
            tone="primary"
            href="/reports/revenue"
          />
          <StatCard
            title="Payments Received"
            value={formatCurrency(stats.totalPaymentsReceived)}
            icon={CreditCard}
            tone="teal"
            href="/billing/payments"
          />
          <StatCard
            title="Pending Payments"
            value={formatCurrency(stats.pendingPayments)}
            icon={Clock}
            tone="amber"
            href="/billing?filter=pending"
          />
          <StatCard
            title="Outstanding Balances"
            value={formatCurrency(stats.outstandingBalance)}
            icon={AlertCircle}
            tone="rose"
            href="/billing?filter=unpaid"
          />
          <StatCard
            title="Today's Expenses"
            value={formatCurrency(stats.todayExpenses)}
            icon={Receipt}
            tone="slate"
            href="/expenses"
          />
        </div>
      </section>

      {/* 5. Charts & Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Overview (Line chart) */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Revenue &amp; Expense Velocity</h3>
              <p className="text-xs text-gray-500 mt-0.5">Daily cash flow trends for past 30 days</p>
            </div>
            <Link href="/reports/revenue" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
              Detailed Report
            </Link>
          </div>
          <LazyRevenueChart data={revenueData} />
        </div>

        {/* Occupancy Overview (Donut chart) */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-900">Occupancy Distribution</h3>
              <span className="text-xs px-2 py-0.5 font-medium bg-[#EFF6FF] text-[#1868DB] rounded-md border border-[#BFDBFE]">
                {stats.totalRooms > 0
                  ? `${Math.round((stats.occupiedRooms / stats.totalRooms) * 100)}% Occupied`
                  : '0% Occupancy'}
              </span>
            </div>
            <LazyOccupancyChart data={occupancyChartData} />
          </div>
          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Total Capacity: <strong>{stats.totalRooms} rooms</strong></span>
            <span>Sellable: <strong>{stats.availableRooms + stats.occupiedRooms}</strong></span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Booking Sources (Donut/Pie chart) */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-900">Channel &amp; Booking Sources</h3>
            <span className="text-xs text-gray-400 font-normal">Distribution</span>
          </div>
          <LazyBookingSourcesChart data={bookingSources} />
        </div>

        {/* Booking Trends (Bar chart) */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-900">14-Day Reservation Volume</h3>
            <span className="text-xs text-gray-400 font-normal">Bookings / day</span>
          </div>
          <LazyBookingTrendsChart data={bookingTrends} />
        </div>

        {/* Room Type Performance */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-900">Room Type Performance</h3>
            <Link href="/rooms" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
              Manage
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {roomTypePerf && roomTypePerf.length > 0 ? (
              roomTypePerf.map((rt, idx) => (
                <div key={rt.id || `${rt.roomType}-${idx}`} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-900">{rt.roomType}</p>
                    <p className="text-[11px] text-gray-500">
                      {rt.occupiedRooms}/{rt.totalRooms} Occupied ({rt.occupancyRate}%)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-gray-900">{formatCurrency(rt.revenue)}</p>
                    <div className="w-16 bg-gray-100 rounded-md h-1.5 mt-1 overflow-hidden">
                      <div
                        className="bg-[#1868DB] h-1.5 rounded-md"
                        style={{ width: `${Math.min(100, rt.occupancyRate)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-gray-400">
                <Building className="h-6 w-6 text-gray-300 mx-auto mb-1" />
                No room type revenue metrics recorded yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 6. Today's Arrivals Section */}
      <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-medium text-gray-900">
              Today&apos;s Arrivals ({arrivals.length})
            </h3>
          </div>
          <Link href="/front-desk" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Front Desk View All &rarr;
          </Link>
        </div>
        <ArrivalsTable arrivals={arrivals} />
      </div>

      {/* 7. Today's Departures Section */}
      <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-2">
            <DoorClosed className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-medium text-gray-900">
              Today&apos;s Departures ({departures.length})
            </h3>
          </div>
          <Link href="/front-desk" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Front Desk View All &rarr;
          </Link>
        </div>
        <DeparturesTable departures={departures} />
      </div>

      {/* 8. Recent Reservations Section */}
      <div className="bg-white border border-gray-200 rounded-md shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-200 bg-white">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#1868DB]" />
            <h3 className="text-sm font-medium text-gray-900">
              Recent Reservations
            </h3>
          </div>
          <Link href="/reservations" className="text-xs font-medium text-[#1868DB] hover:text-[#1355B5]">
            Reservations Ledger &rarr;
          </Link>
        </div>
        <RecentReservationsTable reservations={recentReservations} />
      </div>

      {/* 9. Bottom Row: Housekeeping Overview + Operational Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Housekeeping Overview */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-900">Housekeeping &amp; Room Turnover</h3>
            <Link href="/housekeeping" className="text-xs text-[#1868DB] hover:text-[#1355B5] font-medium">
              Task Board &rarr;
            </Link>
          </div>
          <HousekeepingWidget data={housekeeping} />
        </div>

        {/* Pending Tasks & Operational Alerts */}
        <div className="bg-white border border-gray-200 rounded-md p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-gray-900">Operational Alerts &amp; Critical Actions</h3>
            <span className="text-xs px-2 py-0.5 bg-gray-100 rounded-md text-gray-600 font-medium">
              Live Feed
            </span>
          </div>
          <AlertsWidget stats={stats} />
        </div>
      </div>
    </div>
  )
}

