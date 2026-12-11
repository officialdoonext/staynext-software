import { createClient } from '@/lib/supabase/server'
import { getTenantPropertyIds, resolveAuthContext } from '@/services/tenant.service'

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return !!(
    url &&
    key &&
    !url.includes('placeholder') &&
    !url.includes('example') &&
    url.startsWith('https://')
  )
}

export interface DashboardStats {
  totalReservations: number
  todayCheckIns: number
  todayCheckOuts: number
  upcomingReservations: number
  pendingReservations: number
  cancelledReservations: number
  totalRooms: number
  availableRooms: number
  occupiedRooms: number
  reservedRooms: number
  dirtyRooms: number
  cleaningRooms: number
  maintenanceRooms: number
  outOfOrderRooms: number
  todayRevenue: number
  monthlyRevenue: number
  totalPaymentsReceived: number
  pendingPayments: number
  outstandingBalance: number
  todayExpenses: number

  // India Specific & Operations Compliance Metrics:
  walkInGuests: number
  foreignGuestArrivals: number
  formIIIPending: number
  formIIISubmitted: number
  idVerificationPending: number
  gstRevenue: number
  cgstCollected: number
  sgstCollected: number
  igstCollected: number
  cashCollection: number
  upiCollection: number
  cardCollection: number
  payLaterBalance: number
  pendingRoomCleaning: number
  roomMaintenance: number
  nightAuditCompleted: boolean
}

export const emptyDashboardStats: DashboardStats = {
  totalReservations: 0,
  todayCheckIns: 0,
  todayCheckOuts: 0,
  upcomingReservations: 0,
  pendingReservations: 0,
  cancelledReservations: 0,
  totalRooms: 0,
  availableRooms: 0,
  occupiedRooms: 0,
  reservedRooms: 0,
  dirtyRooms: 0,
  cleaningRooms: 0,
  maintenanceRooms: 0,
  outOfOrderRooms: 0,
  todayRevenue: 0,
  monthlyRevenue: 0,
  totalPaymentsReceived: 0,
  pendingPayments: 0,
  outstandingBalance: 0,
  todayExpenses: 0,

  walkInGuests: 0,
  foreignGuestArrivals: 0,
  formIIIPending: 0,
  formIIISubmitted: 0,
  idVerificationPending: 0,
  gstRevenue: 0,
  cgstCollected: 0,
  sgstCollected: 0,
  igstCollected: 0,
  cashCollection: 0,
  upiCollection: 0,
  cardCollection: 0,
  payLaterBalance: 0,
  pendingRoomCleaning: 0,
  roomMaintenance: 0,
  nightAuditCompleted: false,
}

export interface ReservationRow {
  id: string
  reservation_number: string
  guest_first_name: string
  guest_last_name: string
  guest_phone?: string
  room_number?: string
  room_type?: string
  check_in_date: string
  check_out_date: string
  check_in_time?: string
  check_out_time?: string
  adults: number
  children: number
  status: string
  payment_status: string
  total_amount: number
  outstanding_balance?: number
  booking_source?: string
}

export interface RevenueDataPoint {
  date: string
  revenue: number
  expenses: number
}

export interface RoomTypePerformance {
  id: string
  roomType: string
  totalRooms: number
  occupiedRooms: number
  occupancyRate: number
  revenue: number
}

export interface HousekeepingOverview {
  requiresCleaning: number
  inProgress: number
  completed: number
  awaitingInspection: number
  assignedStaffCount: number
}

export interface BookingSourceData {
  name: string
  value: number
}

export interface BookingTrendData {
  date: string
  count: number
}

export interface DashboardBundle {
  stats: DashboardStats
  arrivals: ReservationRow[]
  departures: ReservationRow[]
  recentReservations: ReservationRow[]
  revenueData: RevenueDataPoint[]
  roomTypePerf: RoomTypePerformance[]
  housekeeping: HousekeepingOverview
  bookingSources: BookingSourceData[]
  bookingTrends: BookingTrendData[]
}

const emptyHousekeeping: HousekeepingOverview = {
  requiresCleaning: 0,
  inProgress: 0,
  completed: 0,
  awaitingInspection: 0,
  assignedStaffCount: 0,
}

function buildEmptyDateBuckets(days: number): { date: string; count: number }[] {
  const result: { date: string; count: number }[] = []
  for (let i = 0; i < days; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (days - 1 - i))
    result.push({ date: d.toISOString().split('T')[0], count: 0 })
  }
  return result
}

function buildEmptyRevenueBuckets(days: number): RevenueDataPoint[] {
  return buildEmptyDateBuckets(days).map((b) => ({
    date: b.date,
    revenue: 0,
    expenses: 0,
  }))
}

async function resolveTargetPropertyIds(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<string[] | null> {
  if (!isSupabaseConfigured()) return null
  const allowed = preloadedAllowedIds ?? (await getTenantPropertyIds())
  if (allowed.length === 0) return []
  if (propertyId && !allowed.includes(propertyId)) return []
  return propertyId ? [propertyId] : allowed
}

function normalizeStatsPayload(raw: unknown): DashboardStats {
  if (!raw || typeof raw !== 'object') return emptyDashboardStats
  const r = raw as Record<string, unknown>
  return {
    totalReservations: Number(r.totalReservations) || 0,
    todayCheckIns: Number(r.todayCheckIns) || 0,
    todayCheckOuts: Number(r.todayCheckOuts) || 0,
    upcomingReservations: Number(r.upcomingReservations) || 0,
    pendingReservations: Number(r.pendingReservations) || 0,
    cancelledReservations: Number(r.cancelledReservations) || 0,
    totalRooms: Number(r.totalRooms) || 0,
    availableRooms: Number(r.availableRooms) || 0,
    occupiedRooms: Number(r.occupiedRooms) || 0,
    reservedRooms: Number(r.reservedRooms) || 0,
    dirtyRooms: Number(r.dirtyRooms) || 0,
    cleaningRooms: Number(r.cleaningRooms) || 0,
    maintenanceRooms: Number(r.maintenanceRooms) || 0,
    outOfOrderRooms: Number(r.outOfOrderRooms) || 0,
    todayRevenue: Number(r.todayRevenue) || 0,
    monthlyRevenue: Number(r.monthlyRevenue) || 0,
    totalPaymentsReceived: Number(r.totalPaymentsReceived) || 0,
    pendingPayments: Number(r.pendingPayments) || 0,
    outstandingBalance: Number(r.outstandingBalance) || 0,
    todayExpenses: Number(r.todayExpenses) || 0,
    walkInGuests: Number(r.walkInGuests) || 0,
    foreignGuestArrivals: Number(r.foreignGuestArrivals) || 0,
    formIIIPending: Number(r.formIIIPending) || 0,
    formIIISubmitted: Number(r.formIIISubmitted) || 0,
    idVerificationPending: Number(r.idVerificationPending) || 0,
    gstRevenue: Number(r.gstRevenue) || 0,
    cgstCollected: Number(r.cgstCollected) || 0,
    sgstCollected: Number(r.sgstCollected) || 0,
    igstCollected: Number(r.igstCollected) || 0,
    cashCollection: Number(r.cashCollection) || 0,
    upiCollection: Number(r.upiCollection) || 0,
    cardCollection: Number(r.cardCollection) || 0,
    payLaterBalance: Number(r.payLaterBalance) || 0,
    pendingRoomCleaning: Number(r.pendingRoomCleaning) || 0,
    roomMaintenance: Number(r.roomMaintenance) || 0,
    nightAuditCompleted: Boolean(r.nightAuditCompleted),
  }
}

async function fetchDashboardStatsFallback(
  supabase: Awaited<ReturnType<typeof createClient>>,
  targetPropertyIds: string[]
): Promise<DashboardStats> {
  const today = new Date().toISOString().split('T')[0]
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0]

  const [
    totalResQ,
    checkInsQ,
    checkOutsQ,
    upcomingQ,
    pendingResQ,
    cancelledQ,
    totalRoomsQ,
    availRoomsQ,
    occRoomsQ,
    reservedRoomsQ,
    dirtyRoomsQ,
    cleaningRoomsQ,
    maintRoomsQ,
    oooRoomsQ,
    todayPayQ,
    monthPayQ,
    pendingPayQ,
    todayExpQ,
    walkInsQ,
    foreignQ,
    formIIIPendingQ,
    formIIISubQ,
    idVerifyQ,
    taxQ,
    nightAuditQ,
  ] = await Promise.all([
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('check_in_date', today)
      .in('status', ['confirmed', 'checked_in'])
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('check_out_date', today)
      .in('status', ['checked_in', 'checked_out'])
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .gt('check_in_date', today)
      .eq('status', 'confirmed')
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'cancelled')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'available')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'occupied')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'reserved')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'dirty')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'cleaning')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'maintenance')
      .in('property_id', targetPropertyIds),
    supabase
      .from('rooms')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'out_of_order')
      .in('property_id', targetPropertyIds),
    supabase
      .from('payments')
      .select('amount, payment_method')
      .gte('created_at', `${today}T00:00:00`)
      .eq('status', 'completed')
      .in('property_id', targetPropertyIds),
    supabase
      .from('payments')
      .select('amount')
      .gte('created_at', `${startOfMonth}T00:00:00`)
      .eq('status', 'completed')
      .in('property_id', targetPropertyIds),
    supabase
      .from('guest_folios')
      .select('balance')
      .gt('balance', 0)
      .in('property_id', targetPropertyIds),
    supabase
      .from('expenses')
      .select('amount')
      .gte('created_at', `${today}T00:00:00`)
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('check_in_date', today)
      .eq('booking_type', 'Walk-in')
      .in('property_id', targetPropertyIds),
    supabase
      .from('foreign_guest_details')
      .select('id, reservations!inner(property_id)', { count: 'exact', head: true })
      .eq('arrival_date_in_india', today)
      .in('reservations.property_id', targetPropertyIds),
    supabase
      .from('form_iii_reports')
      .select('id', { count: 'exact', head: true })
      .eq('report_status', 'Pending')
      .in('property_id', targetPropertyIds),
    supabase
      .from('form_iii_reports')
      .select('id', { count: 'exact', head: true })
      .eq('report_status', 'Submitted')
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('id_verification_status', 'Pending')
      .in('property_id', targetPropertyIds),
    supabase
      .from('reservations')
      .select('cgst_amount, sgst_amount, igst_amount')
      .eq('check_in_date', today)
      .in('property_id', targetPropertyIds),
    supabase
      .from('night_audit_records')
      .select('id')
      .eq('audit_date', today)
      .eq('status', 'Completed')
      .in('property_id', targetPropertyIds)
      .limit(1),
  ])

  let todayRevenue = 0
  let cashCollection = 0
  let upiCollection = 0
  let cardCollection = 0
  for (const p of (todayPayQ.data || []) as { amount: number; payment_method?: string }[]) {
    const amt = Number(p.amount) || 0
    todayRevenue += amt
    const method = (p.payment_method || '').toLowerCase()
    if (method.includes('cash')) cashCollection += amt
    else if (method.includes('upi')) upiCollection += amt
    else cardCollection += amt
  }

  const monthlyRevenue = (monthPayQ.data || []).reduce(
    (sum: number, p: { amount: number }) => sum + (Number(p.amount) || 0),
    0
  )
  const pendingPayments = (pendingPayQ.data || []).reduce(
    (sum: number, f: { balance?: number }) => sum + (Number(f.balance) || 0),
    0
  )
  const todayExpenses = (todayExpQ.data || []).reduce(
    (sum: number, e: { amount: number }) => sum + (Number(e.amount) || 0),
    0
  )

  let cgstCollected = 0
  let sgstCollected = 0
  let igstCollected = 0
  for (const t of (taxQ.data || []) as {
    cgst_amount?: number
    sgst_amount?: number
    igst_amount?: number
  }[]) {
    cgstCollected += Number(t.cgst_amount) || 0
    sgstCollected += Number(t.sgst_amount) || 0
    igstCollected += Number(t.igst_amount) || 0
  }

  const dirtyRooms = dirtyRoomsQ.count || 0
  const cleaningRooms = cleaningRoomsQ.count || 0
  const maintenanceRooms = maintRoomsQ.count || 0
  const outOfOrderRooms = oooRoomsQ.count || 0

  return {
    totalReservations: totalResQ.count || 0,
    todayCheckIns: checkInsQ.count || 0,
    todayCheckOuts: checkOutsQ.count || 0,
    upcomingReservations: upcomingQ.count || 0,
    pendingReservations: pendingResQ.count || 0,
    cancelledReservations: cancelledQ.count || 0,
    totalRooms: totalRoomsQ.count || 0,
    availableRooms: availRoomsQ.count || 0,
    occupiedRooms: occRoomsQ.count || 0,
    reservedRooms: reservedRoomsQ.count || 0,
    dirtyRooms,
    cleaningRooms,
    maintenanceRooms,
    outOfOrderRooms,
    todayRevenue,
    monthlyRevenue,
    totalPaymentsReceived: monthlyRevenue,
    pendingPayments,
    outstandingBalance: pendingPayments,
    todayExpenses,
    walkInGuests: walkInsQ.count || 0,
    foreignGuestArrivals: foreignQ.count || 0,
    formIIIPending: formIIIPendingQ.count || 0,
    formIIISubmitted: formIIISubQ.count || 0,
    idVerificationPending: idVerifyQ.count || 0,
    gstRevenue: cgstCollected + sgstCollected + igstCollected,
    cgstCollected,
    sgstCollected,
    igstCollected,
    cashCollection,
    upiCollection,
    cardCollection,
    payLaterBalance: pendingPayments,
    pendingRoomCleaning: dirtyRooms + cleaningRooms,
    roomMaintenance: maintenanceRooms + outOfOrderRooms,
    nightAuditCompleted: !!(nightAuditQ.data && nightAuditQ.data.length > 0),
  }
}

export async function getDashboardStats(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<DashboardStats> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) {
    return emptyDashboardStats
  }

  try {
    const supabase = await createClient()
    const today = new Date().toISOString().split('T')[0]
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split('T')[0]

    const { data, error } = await supabase.rpc('get_dashboard_summary', {
      p_property_ids: targetPropertyIds,
      p_today: today,
      p_month_start: monthStart,
    })

    if (!error && data) {
      return normalizeStatsPayload(data)
    }

    return await fetchDashboardStatsFallback(supabase, targetPropertyIds)
  } catch {
    return emptyDashboardStats
  }
}

export async function getTodayArrivals(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<ReservationRow[]> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return []

  try {
    const supabase = await createClient()
    const today = new Date().toISOString().split('T')[0]

    const { data, error } = await supabase
      .from('reservations')
      .select(`
        id,
        reservation_number,
        check_in_date,
        check_out_date,
        status,
        payment_status,
        total_amount,
        guests (
          first_name,
          last_name,
          phone
        ),
        room_types (
          name
        )
      `)
      .eq('check_in_date', today)
      .in('status', ['confirmed', 'pending'])
      .in('property_id', targetPropertyIds)

    if (error || !data) return []

    return data.map((r: Record<string, unknown>) => {
      const guest = r.guests as { first_name?: string; last_name?: string; phone?: string } | null
      const roomType = r.room_types as { name?: string } | null
      return {
        id: String(r.id),
        reservation_number: String(r.reservation_number || ''),
        guest_first_name: guest?.first_name || 'Guest',
        guest_last_name: guest?.last_name || '',
        guest_phone: guest?.phone,
        room_type: roomType?.name || 'Standard Room',
        check_in_date: String(r.check_in_date),
        check_out_date: String(r.check_out_date),
        check_in_time: '14:00',
        adults: 1,
        children: 0,
        status: String(r.status),
        payment_status: String(r.payment_status),
        total_amount: Number(r.total_amount) || 0,
      }
    })
  } catch {
    return []
  }
}

export async function getTodayDepartures(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<ReservationRow[]> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return []

  try {
    const supabase = await createClient()
    const today = new Date().toISOString().split('T')[0]

    const { data, error } = await supabase
      .from('reservations')
      .select(`
        id,
        reservation_number,
        check_in_date,
        check_out_date,
        status,
        payment_status,
        total_amount,
        guests (
          first_name,
          last_name
        ),
        room_types (
          name
        )
      `)
      .eq('check_out_date', today)
      .eq('status', 'checked_in')
      .in('property_id', targetPropertyIds)

    if (error || !data) return []

    return data.map((r: Record<string, unknown>) => {
      const guest = r.guests as { first_name?: string; last_name?: string } | null
      const roomType = r.room_types as { name?: string } | null
      return {
        id: String(r.id),
        reservation_number: String(r.reservation_number || ''),
        guest_first_name: guest?.first_name || 'Guest',
        guest_last_name: guest?.last_name || '',
        room_type: roomType?.name || 'Standard',
        check_in_date: String(r.check_in_date),
        check_out_date: String(r.check_out_date),
        check_out_time: '11:00 AM',
        adults: 1,
        children: 0,
        status: String(r.status),
        payment_status: String(r.payment_status),
        total_amount: Number(r.total_amount) || 0,
        outstanding_balance: 0,
      }
    })
  } catch {
    return []
  }
}

export async function getRecentReservations(
  propertyId?: string,
  limit = 10,
  preloadedAllowedIds?: string[]
): Promise<ReservationRow[]> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return []

  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('reservations')
      .select(`
        id,
        reservation_number,
        check_in_date,
        check_out_date,
        status,
        payment_status,
        total_amount,
        booking_source,
        guests (
          first_name,
          last_name
        ),
        room_types (
          name
        )
      `)
      .in('property_id', targetPropertyIds)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error || !data) return []

    return data.map((r: Record<string, unknown>) => {
      const guest = r.guests as { first_name?: string; last_name?: string } | null
      const roomType = r.room_types as { name?: string } | null
      return {
        id: String(r.id),
        reservation_number: String(r.reservation_number || ''),
        guest_first_name: guest?.first_name || 'Guest',
        guest_last_name: guest?.last_name || '',
        room_type: roomType?.name || 'Standard Room',
        check_in_date: String(r.check_in_date),
        check_out_date: String(r.check_out_date),
        adults: 1,
        children: 0,
        status: String(r.status),
        payment_status: String(r.payment_status),
        total_amount: Number(r.total_amount) || 0,
        booking_source: String(r.booking_source || 'direct'),
      }
    })
  } catch {
    return []
  }
}

export async function getRevenueChartData(
  propertyId?: string,
  days = 14,
  preloadedAllowedIds?: string[]
): Promise<RevenueDataPoint[]> {
  const buckets: Record<string, RevenueDataPoint> = {}
  for (const b of buildEmptyRevenueBuckets(days)) {
    buckets[b.date] = b
  }

  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) {
    return Object.values(buckets)
  }

  try {
    const supabase = await createClient()
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)
    const startStr = startDate.toISOString().split('T')[0]

    const [{ data: payments }, { data: expenses }] = await Promise.all([
      supabase
        .from('payments')
        .select('amount, created_at')
        .gte('created_at', `${startStr}T00:00:00`)
        .eq('status', 'completed')
        .in('property_id', targetPropertyIds),
      supabase
        .from('expenses')
        .select('amount, created_at')
        .gte('created_at', `${startStr}T00:00:00`)
        .in('property_id', targetPropertyIds),
    ])

    for (const p of (payments || []) as { created_at: string; amount: number }[]) {
      const key = p.created_at.split('T')[0]
      if (buckets[key]) buckets[key].revenue += Number(p.amount) || 0
    }
    for (const e of (expenses || []) as { created_at: string; amount: number }[]) {
      const key = e.created_at.split('T')[0]
      if (buckets[key]) buckets[key].expenses += Number(e.amount) || 0
    }

    return Object.values(buckets)
  } catch {
    return Object.values(buckets)
  }
}

export async function getRoomTypePerformance(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<RoomTypePerformance[]> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return []

  try {
    const supabase = await createClient()

    const [{ data: roomTypes }, { data: rooms }, { data: reservations }] = await Promise.all([
      supabase
        .from('room_types')
        .select('id, name, base_rate, property_id')
        .in('property_id', targetPropertyIds),
      supabase
        .from('rooms')
        .select('id, room_type_id, status, property_id')
        .in('property_id', targetPropertyIds),
      supabase
        .from('reservations')
        .select('id, room_type_id, total_amount, status')
        .in('property_id', targetPropertyIds)
        .neq('status', 'cancelled'),
    ])

    if (!roomTypes || roomTypes.length === 0) return []

    const map = new Map<
      string,
      {
        id: string
        roomType: string
        totalRooms: number
        occupiedRooms: number
        revenue: number
      }
    >()

    const idToGroupKey = new Map<string, string>()

    for (const rt of roomTypes as { id: string; name?: string }[]) {
      const cleanName = (rt.name || 'Standard').trim() || 'Standard'
      const groupKey = cleanName.toLowerCase()
      idToGroupKey.set(rt.id, groupKey)

      if (!map.has(groupKey)) {
        map.set(groupKey, {
          id: rt.id,
          roomType: cleanName,
          totalRooms: 0,
          occupiedRooms: 0,
          revenue: 0,
        })
      }
    }

    for (const r of (rooms || []) as { room_type_id: string; status: string }[]) {
      const groupKey = idToGroupKey.get(r.room_type_id)
      if (!groupKey) continue
      const entry = map.get(groupKey)
      if (!entry) continue
      entry.totalRooms += 1
      if (r.status === 'occupied') {
        entry.occupiedRooms += 1
      }
    }

    for (const res of (reservations || []) as { room_type_id: string; total_amount: number }[]) {
      const groupKey = idToGroupKey.get(res.room_type_id)
      if (!groupKey) continue
      const entry = map.get(groupKey)
      if (!entry) continue
      entry.revenue += Number(res.total_amount) || 0
    }

    return Array.from(map.values()).map((item) => ({
      ...item,
      occupancyRate:
        item.totalRooms > 0 ? Math.round((item.occupiedRooms / item.totalRooms) * 100) : 0,
    }))
  } catch {
    return []
  }
}

export async function getHousekeepingOverview(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<HousekeepingOverview> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return emptyHousekeeping

  try {
    const supabase = await createClient()

    const [pendingQ, inProgQ, completedQ, awaitingQ] = await Promise.all([
      supabase
        .from('housekeeping_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .in('property_id', targetPropertyIds),
      supabase
        .from('housekeeping_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'in_progress')
        .in('property_id', targetPropertyIds),
      supabase
        .from('housekeeping_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed')
        .in('property_id', targetPropertyIds),
      supabase
        .from('housekeeping_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'awaiting_inspection')
        .in('property_id', targetPropertyIds),
    ])

    return {
      requiresCleaning: pendingQ.count || 0,
      inProgress: inProgQ.count || 0,
      completed: completedQ.count || 0,
      awaitingInspection: awaitingQ.count || 0,
      assignedStaffCount: 0,
    }
  } catch {
    return emptyHousekeeping
  }
}

export async function getBookingSourcesData(
  propertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<BookingSourceData[]> {
  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) return []

  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('reservations')
      .select('booking_source')
      .in('property_id', targetPropertyIds)

    if (!data || data.length === 0) return []

    const counts: Record<string, number> = {}
    for (const r of data as { booking_source?: string }[]) {
      const src = r.booking_source || 'direct'
      counts[src] = (counts[src] || 0) + 1
    }

    return Object.entries(counts).map(([name, value]) => ({
      name: name.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      value,
    }))
  } catch {
    return []
  }
}

export async function getBookingTrendsData(
  propertyId?: string,
  days = 14,
  preloadedAllowedIds?: string[]
): Promise<BookingTrendData[]> {
  const buckets: Record<string, number> = {}
  for (const b of buildEmptyDateBuckets(days)) {
    buckets[b.date] = 0
  }

  const targetPropertyIds = await resolveTargetPropertyIds(propertyId, preloadedAllowedIds)
  if (!targetPropertyIds || targetPropertyIds.length === 0) {
    return Object.entries(buckets).map(([date, count]) => ({ date, count }))
  }

  try {
    const supabase = await createClient()
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)
    const startStr = startDate.toISOString().split('T')[0]

    const { data } = await supabase
      .from('reservations')
      .select('created_at')
      .gte('created_at', `${startStr}T00:00:00`)
      .in('property_id', targetPropertyIds)

    for (const r of (data || []) as { created_at: string }[]) {
      const key = r.created_at.split('T')[0]
      if (buckets[key] !== undefined) buckets[key]++
    }

    return Object.entries(buckets).map(([date, count]) => ({ date, count }))
  } catch {
    return Object.entries(buckets).map(([date, count]) => ({ date, count }))
  }
}

/**
 * Fetches the entire dashboard in 1 auth resolution + 1 parallel RPC/table batch.
 * Never caches results; every call reads live database state.
 */
export async function getDashboardBundle(
  requestedPropertyId?: string,
  preloadedAllowedIds?: string[],
  days = 14
): Promise<DashboardBundle> {
  if (!isSupabaseConfigured()) {
    return {
      stats: emptyDashboardStats,
      arrivals: [],
      departures: [],
      recentReservations: [],
      revenueData: buildEmptyRevenueBuckets(days),
      roomTypePerf: [],
      housekeeping: emptyHousekeeping,
      bookingSources: [],
      bookingTrends: buildEmptyDateBuckets(days),
    }
  }

  let allowedIds = preloadedAllowedIds
  let effectivePropertyId = requestedPropertyId

  if (!allowedIds) {
    const ctx = await resolveAuthContext(requestedPropertyId)
    if (!ctx) {
      return {
        stats: emptyDashboardStats,
        arrivals: [],
        departures: [],
        recentReservations: [],
        revenueData: buildEmptyRevenueBuckets(days),
        roomTypePerf: [],
        housekeeping: emptyHousekeeping,
        bookingSources: [],
        bookingTrends: buildEmptyDateBuckets(days),
      }
    }
    allowedIds = ctx.allowedPropertyIds
    effectivePropertyId = ctx.activePropertyId || requestedPropertyId
  }

  if (allowedIds.length === 0) {
    return {
      stats: emptyDashboardStats,
      arrivals: [],
      departures: [],
      recentReservations: [],
      revenueData: buildEmptyRevenueBuckets(days),
      roomTypePerf: [],
      housekeeping: emptyHousekeeping,
      bookingSources: [],
      bookingTrends: buildEmptyDateBuckets(days),
    }
  }

  if (effectivePropertyId && !allowedIds.includes(effectivePropertyId)) {
    effectivePropertyId = undefined
  }

  const targetPropertyIds = effectivePropertyId ? [effectivePropertyId] : allowedIds

  const supabase = await createClient()
  const today = new Date().toISOString().split('T')[0]
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0]

  const [summaryRpc, chartsRpc, arrivals, departures, recentReservations] = await Promise.all([
    supabase.rpc('get_dashboard_summary', {
      p_property_ids: targetPropertyIds,
      p_today: today,
      p_month_start: monthStart,
    }),
    supabase.rpc('get_dashboard_charts', {
      p_property_ids: targetPropertyIds,
      p_days: days,
    }),
    getTodayArrivals(effectivePropertyId, allowedIds),
    getTodayDepartures(effectivePropertyId, allowedIds),
    getRecentReservations(effectivePropertyId, 8, allowedIds),
  ])

  const statsPromise =
    !summaryRpc.error && summaryRpc.data
      ? Promise.resolve(normalizeStatsPayload(summaryRpc.data))
      : fetchDashboardStatsFallback(supabase, targetPropertyIds)

  let revenueData: RevenueDataPoint[]
  let bookingSources: BookingSourceData[]
  let bookingTrends: BookingTrendData[]
  let roomTypePerf: RoomTypePerformance[]
  let housekeeping: HousekeepingOverview

  if (!chartsRpc.error && chartsRpc.data && typeof chartsRpc.data === 'object') {
    const c = chartsRpc.data as {
      revenueData?: RevenueDataPoint[]
      bookingSources?: BookingSourceData[]
      bookingTrends?: BookingTrendData[]
      roomTypePerformance?: RoomTypePerformance[]
      housekeeping?: HousekeepingOverview
    }
    const stats = await statsPromise
    revenueData = Array.isArray(c.revenueData)
      ? c.revenueData.map((d) => ({
          date: String(d.date),
          revenue: Number(d.revenue) || 0,
          expenses: Number(d.expenses) || 0,
        }))
      : buildEmptyRevenueBuckets(days)
    bookingSources = Array.isArray(c.bookingSources)
      ? c.bookingSources.map((s) => ({
          name: String(s.name),
          value: Number(s.value) || 0,
        }))
      : []
    bookingTrends = Array.isArray(c.bookingTrends)
      ? c.bookingTrends.map((t) => ({
          date: String(t.date),
          count: Number(t.count) || 0,
        }))
      : buildEmptyDateBuckets(days)
    roomTypePerf = Array.isArray(c.roomTypePerformance)
      ? c.roomTypePerformance.map((rt) => ({
          id: String(rt.id),
          roomType: String(rt.roomType),
          totalRooms: Number(rt.totalRooms) || 0,
          occupiedRooms: Number(rt.occupiedRooms) || 0,
          occupancyRate: Number(rt.occupancyRate) || 0,
          revenue: Number(rt.revenue) || 0,
        }))
      : []
    housekeeping = c.housekeeping
      ? {
          requiresCleaning: Number(c.housekeeping.requiresCleaning) || 0,
          inProgress: Number(c.housekeeping.inProgress) || 0,
          completed: Number(c.housekeeping.completed) || 0,
          awaitingInspection: Number(c.housekeeping.awaitingInspection) || 0,
          assignedStaffCount: Number(c.housekeeping.assignedStaffCount) || 0,
        }
      : emptyHousekeeping

    return {
      stats,
      arrivals,
      departures,
      recentReservations,
      revenueData,
      roomTypePerf,
      housekeeping,
      bookingSources,
      bookingTrends,
    }
  }

  const [stats, rev, perf, hk, sources, trends] = await Promise.all([
    statsPromise,
    getRevenueChartData(effectivePropertyId, days, allowedIds),
    getRoomTypePerformance(effectivePropertyId, allowedIds),
    getHousekeepingOverview(effectivePropertyId, allowedIds),
    getBookingSourcesData(effectivePropertyId, allowedIds),
    getBookingTrendsData(effectivePropertyId, days, allowedIds),
  ])

  return {
    stats,
    arrivals,
    departures,
    recentReservations,
    revenueData: rev,
    roomTypePerf: perf,
    housekeeping: hk,
    bookingSources: sources,
    bookingTrends: trends,
  }
}
