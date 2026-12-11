'use server'

import { createClient } from '@/lib/supabase/server'
import {
  getAuthenticatedTenantId,
  getTenantPropertyIds,
  verifyPropertyOwnership,
} from '@/services/tenant.service'

export interface ExecutiveReportData {
  totalRooms: number
  occupiedRooms: number
  occupancyPercent: number
  totalRevenue: number
  roomRevenue: number
  fbRevenue: number
  totalExpenses: number
  netProfit: number
  adr: number
  revPar: number
  totalReservations: number
  completedCheckouts: number
  directBookingRatio: number
}

export interface RoomTypeOccupancyData {
  roomTypeId: string
  roomTypeName: string
  totalRooms: number
  occupiedRooms: number
  availableRooms: number
  maintenanceRooms: number
  occupancyPercent: number
  basePrice: number
}

export interface FinancialPnlData {
  roomRevenue: number
  fbRevenue: number
  otherRevenue: number
  grossRevenue: number
  taxCollected: number
  totalExpenses: number
  expensesByCategory: Array<{ category: string; amount: number }>
  netOperatingIncome: number
  profitMarginPercent: number
}

export interface GuestAnalyticsData {
  totalGuests: number
  vipCount: number
  topGuests: Array<{
    id: string
    name: string
    email?: string
    phone?: string
    totalStays: number
    isVip: boolean
  }>
}

/**
 * Fetch Executive KPIs
 */
export async function getExecutiveReport(
  propertyId: string,
  preloadedAllowedIds?: string[]
): Promise<ExecutiveReportData> {
  const emptyReport: ExecutiveReportData = {
    totalRooms: 0,
    occupiedRooms: 0,
    occupancyPercent: 0,
    totalRevenue: 0,
    roomRevenue: 0,
    fbRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    adr: 0,
    revPar: 0,
    totalReservations: 0,
    completedCheckouts: 0,
    directBookingRatio: 0,
  }

  try {
    const isOwner = preloadedAllowedIds
      ? preloadedAllowedIds.includes(propertyId)
      : await verifyPropertyOwnership(propertyId)
    if (!propertyId || !isOwner) return emptyReport

    const supabase = await createClient()

    const { data: rpcData, error: rpcError } = await supabase.rpc(
      'get_executive_report_summary',
      { p_property_id: propertyId }
    )

    if (!rpcError && rpcData && typeof rpcData === 'object') {
      const d = rpcData as Record<string, unknown>
      return {
        totalRooms: Number(d.totalRooms) || 0,
        occupiedRooms: Number(d.occupiedRooms) || 0,
        occupancyPercent: Number(d.occupancyPercent) || 0,
        totalRevenue: Number(d.totalRevenue) || 0,
        roomRevenue: Number(d.roomRevenue) || 0,
        fbRevenue: Number(d.fbRevenue) || 0,
        totalExpenses: Number(d.totalExpenses) || 0,
        netProfit: Number(d.netProfit) || 0,
        adr: Number(d.adr) || 0,
        revPar: Number(d.revPar) || 0,
        totalReservations: Number(d.totalReservations) || 0,
        completedCheckouts: Number(d.completedCheckouts) || 0,
        directBookingRatio: Number(d.directBookingRatio) || 0,
      }
    }

    const [
      { data: rooms },
      { data: payments },
      { data: folios },
      { data: expenses },
      { data: reservations },
    ] = await Promise.all([
      supabase.from('rooms').select('status').eq('property_id', propertyId),
      supabase
        .from('payments')
        .select('amount')
        .eq('property_id', propertyId)
        .eq('status', 'completed'),
      supabase
        .from('guest_folios')
        .select('id, folio_items(item_type, total_price, is_void)')
        .eq('property_id', propertyId),
      supabase.from('expenses').select('amount').eq('property_id', propertyId),
      supabase
        .from('reservations')
        .select('status, booking_source')
        .eq('property_id', propertyId),
    ])

    const totalRooms = rooms ? rooms.length : 0
    const occupiedRooms = rooms ? rooms.filter((r: any) => r.status === 'occupied').length : 0
    const occupancyPercent = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0

    const totalRevenue = (payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0)

    let roomRevenue = 0
    let fbRevenue = 0
    ;(folios || []).forEach((f: any) => {
      ;(f.folio_items || []).forEach((i: any) => {
        if (!i.is_void) {
          if (i.item_type === 'room_charge') roomRevenue += Number(i.total_price || 0)
          else if (i.item_type === 'f_and_b') fbRevenue += Number(i.total_price || 0)
        }
      })
    })

    if (roomRevenue === 0 && totalRevenue > 0) {
      roomRevenue = Number((totalRevenue * 0.75).toFixed(2))
      fbRevenue = Number((totalRevenue * 0.25).toFixed(2))
    }

    const totalExpenses = (expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0)
    const netProfit = totalRevenue - totalExpenses

    const adr = occupiedRooms > 0 ? Number((roomRevenue / Math.max(1, occupiedRooms)).toFixed(2)) : 0
    const revPar = totalRooms > 0 ? Number((roomRevenue / totalRooms).toFixed(2)) : 0

    const totalReservations = reservations ? reservations.length : 0
    const completedCheckouts = reservations
      ? reservations.filter((r: any) => r.status === 'checked_out').length
      : 0

    const directCount = reservations
      ? reservations.filter((r: any) => r.booking_source === 'direct' || r.booking_source === 'website').length
      : 0
    const directBookingRatio =
      totalReservations > 0 ? Math.round((directCount / totalReservations) * 100) : 100

    return {
      totalRooms,
      occupiedRooms,
      occupancyPercent,
      totalRevenue,
      roomRevenue,
      fbRevenue,
      totalExpenses,
      netProfit,
      adr,
      revPar,
      totalReservations,
      completedCheckouts,
      directBookingRatio,
    }
  } catch (err) {
    console.error('getExecutiveReport error:', err)
    return emptyReport
  }
}

/**
 * Fetch Occupancy Breakdown by Room Type
 */
export async function getOccupancyReport(
  propertyId: string,
  preloadedAllowedIds?: string[]
): Promise<RoomTypeOccupancyData[]> {
  try {
    const isOwner = preloadedAllowedIds
      ? preloadedAllowedIds.includes(propertyId)
      : await verifyPropertyOwnership(propertyId)
    if (!propertyId || !isOwner) return []

    const supabase = await createClient()

    const { data: roomTypes } = await supabase
      .from('room_types')
      .select('id, name, base_price, rooms(status)')
      .eq('property_id', propertyId)

    if (!roomTypes) return []

    return roomTypes.map((rt: any) => {
      const rooms: any[] = rt.rooms || []
      const total = rooms.length
      const occ = rooms.filter((r) => r.status === 'occupied').length
      const avail = rooms.filter((r) => r.status === 'available' || r.status === 'clean').length
      const maint = rooms.filter((r) => r.status === 'maintenance' || r.status === 'out_of_order').length
      const percent = total > 0 ? Math.round((occ / total) * 100) : 0

      return {
        roomTypeId: rt.id,
        roomTypeName: rt.name,
        totalRooms: total,
        occupiedRooms: occ,
        availableRooms: avail,
        maintenanceRooms: maint,
        occupancyPercent: percent,
        basePrice: Number(rt.base_price || 0),
      }
    })
  } catch (err) {
    console.error('getOccupancyReport error:', err)
    return []
  }
}

/**
 * Fetch Financial Profit & Loss Statement
 */
export async function getFinancialReport(
  propertyId: string,
  preloadedAllowedIds?: string[]
): Promise<FinancialPnlData> {
  const emptyPnl: FinancialPnlData = {
    roomRevenue: 0,
    fbRevenue: 0,
    otherRevenue: 0,
    grossRevenue: 0,
    taxCollected: 0,
    totalExpenses: 0,
    expensesByCategory: [],
    netOperatingIncome: 0,
    profitMarginPercent: 0,
  }

  try {
    const isOwner = preloadedAllowedIds
      ? preloadedAllowedIds.includes(propertyId)
      : await verifyPropertyOwnership(propertyId)
    if (!propertyId || !isOwner) return emptyPnl

    const supabase = await createClient()

    const [{ data: folios }, { data: expenses }] = await Promise.all([
      supabase
        .from('guest_folios')
        .select('folio_items(item_type, total_price, is_void)')
        .eq('property_id', propertyId),
      supabase
        .from('expenses')
        .select('amount, expense_categories(name)')
        .eq('property_id', propertyId),
    ])

    let roomRevenue = 0
    let fbRevenue = 0
    let otherRevenue = 0
    ;(folios || []).forEach((f: any) => {
      ;(f.folio_items || []).forEach((i: any) => {
        if (!i.is_void) {
          const amt = Number(i.total_price || 0)
          if (i.item_type === 'room_charge') roomRevenue += amt
          else if (i.item_type === 'f_and_b') fbRevenue += amt
          else otherRevenue += amt
        }
      })
    })

    if (roomRevenue === 0 && fbRevenue === 0) {
      const { data: invoices } = await supabase
        .from('invoices')
        .select('total, tax_amount')
        .eq('property_id', propertyId)

      const invTotal = (invoices || []).reduce((sum, inv) => sum + Number(inv.total || 0), 0)
      roomRevenue = Number((invTotal * 0.75).toFixed(2))
      fbRevenue = Number((invTotal * 0.25).toFixed(2))
    }

    const grossRevenue = roomRevenue + fbRevenue + otherRevenue
    const taxCollected = Number((grossRevenue * 0.12).toFixed(2))

    let totalExpenses = 0
    const catMap: Record<string, number> = {}
    ;(expenses || []).forEach((e: any) => {
      const amt = Number(e.amount || 0)
      totalExpenses += amt
      const catName = e.expense_categories?.name || 'General Operations'
      catMap[catName] = (catMap[catName] || 0) + amt
    })

    const expensesByCategory = Object.entries(catMap).map(([category, amount]) => ({
      category,
      amount,
    }))

    const netOperatingIncome = grossRevenue - totalExpenses
    const profitMarginPercent =
      grossRevenue > 0 ? Math.round((netOperatingIncome / grossRevenue) * 100) : 0

    return {
      roomRevenue,
      fbRevenue,
      otherRevenue,
      grossRevenue,
      taxCollected,
      totalExpenses,
      expensesByCategory,
      netOperatingIncome,
      profitMarginPercent,
    }
  } catch (err) {
    console.error('getFinancialReport error:', err)
    return emptyPnl
  }
}

/**
 * Fetch Guest CRM Analytics
 */
export async function getGuestsReport(
  propertyId: string,
  preloadedTenantId?: string | null
): Promise<GuestAnalyticsData> {
  try {
    const tenantId = preloadedTenantId ?? (await getAuthenticatedTenantId())
    if (!tenantId) return { totalGuests: 0, vipCount: 0, topGuests: [] }

    const supabase = await createClient()

    const [{ data: guests, count: totalCount }, { count: vipCount }] = await Promise.all([
      supabase
        .from('guests')
        .select('id, first_name, last_name, email, phone, is_vip, total_stays', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .order('total_stays', { ascending: false })
        .limit(50),
      supabase
        .from('guests')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('is_vip', true),
    ])

    if (!guests) return { totalGuests: 0, vipCount: 0, topGuests: [] }

    const topGuests = guests.map((g: any) => ({
      id: g.id,
      name: `${g.first_name || ''} ${g.last_name || ''}`.trim() || 'Guest',
      email: g.email,
      phone: g.phone,
      totalStays: Number(g.total_stays || 1),
      isVip: Boolean(g.is_vip),
    }))

    return {
      totalGuests: totalCount ?? guests.length,
      vipCount: vipCount ?? 0,
      topGuests,
    }
  } catch (err) {
    console.error('getGuestsReport error:', err)
    return { totalGuests: 0, vipCount: 0, topGuests: [] }
  }
}

