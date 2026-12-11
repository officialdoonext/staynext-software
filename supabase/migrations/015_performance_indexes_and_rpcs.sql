-- ====================================================================
-- STAYNEXT HOTEL MANAGEMENT SAAS
-- MIGRATION: 015_performance_indexes_and_rpcs.sql
-- Description:
--   1. Adds targeted composite, partial, and functional indexes matching
--      actual PMS query predicates and sort orders (no duplicate indexes).
--   2. Adds atomic PostgreSQL RPC functions for Dashboard aggregation,
--      Reports aggregation, Folio/Payment/Inventory transactions,
--      QR counters, and single-query room availability lookup.
-- ====================================================================

-- ====================================================================
-- 1. COMPOSITE, PARTIAL & FUNCTIONAL INDEXES
-- ====================================================================

-- Tenants (case-insensitive login / fallback lookups)
CREATE INDEX IF NOT EXISTS idx_tenants_email_lower ON public.tenants (lower(email));
CREATE INDEX IF NOT EXISTS idx_tenants_username_lower ON public.tenants (lower(username)) WHERE username IS NOT NULL;

-- Properties
CREATE INDEX IF NOT EXISTS idx_properties_tenant_created ON public.properties (tenant_id, created_at);

-- Rooms & Room Types
CREATE INDEX IF NOT EXISTS idx_rooms_prop_status ON public.rooms (property_id, status);
CREATE INDEX IF NOT EXISTS idx_rooms_prop_type_active ON public.rooms (property_id, room_type_id, room_number) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_room_types_prop_created ON public.room_types (property_id, created_at);

-- Guests
CREATE INDEX IF NOT EXISTS idx_guests_tenant_created ON public.guests (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guests_tenant_vip ON public.guests (tenant_id, is_vip) WHERE is_vip = true;

-- Reservations (covering dashboard stats, arrivals, departures, calendar, and list pagination)
CREATE INDEX IF NOT EXISTS idx_reservations_prop_created ON public.reservations (property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reservations_prop_status_checkin ON public.reservations (property_id, status, check_in_date);
CREATE INDEX IF NOT EXISTS idx_reservations_prop_checkout_active ON public.reservations (property_id, check_out_date) WHERE status = 'checked_in';
CREATE INDEX IF NOT EXISTS idx_reservations_prop_source ON public.reservations (property_id, booking_source);

-- Reservation Rooms (conflict detection & active room lookup)
CREATE INDEX IF NOT EXISTS idx_res_rooms_active_dates ON public.reservation_rooms (room_id, check_in_date, check_out_date) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_res_rooms_res_active ON public.reservation_rooms (reservation_id) WHERE is_active = true;

-- Folios, Folio Items, Payments & Invoices
CREATE INDEX IF NOT EXISTS idx_folios_prop_status_updated ON public.guest_folios (property_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_folios_prop_open_balance ON public.guest_folios (property_id, balance) WHERE balance > 0;
CREATE INDEX IF NOT EXISTS idx_folio_items_folio_valid ON public.folio_items (folio_id, created_at) WHERE is_void = false;
CREATE INDEX IF NOT EXISTS idx_payments_prop_status_created ON public.payments (property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_folio_status ON public.payments (folio_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_prop_issued ON public.invoices (property_id, issued_at DESC);

-- Expenses
CREATE INDEX IF NOT EXISTS idx_expenses_prop_date_desc ON public.expenses (property_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_prop_created_desc ON public.expenses (property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expense_categories_prop ON public.expense_categories (property_id, name);

-- Housekeeping & Maintenance
CREATE INDEX IF NOT EXISTS idx_hk_tasks_prop_status_created ON public.housekeeping_tasks (property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hk_types_prop_active_name ON public.housekeeping_types (property_id, name) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_maintenance_prop_status_created ON public.maintenance_requests (property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_maint_types_prop_active_name ON public.maintenance_types (property_id, name) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_room_blocks_prop_created ON public.room_blocks (property_id, created_at DESC);

-- Guest Self-Service & Restaurant POS
CREATE INDEX IF NOT EXISTS idx_service_items_prop_avail_name ON public.guest_service_items (property_id, name) WHERE is_available = true;
CREATE INDEX IF NOT EXISTS idx_guest_orders_prop_status_created ON public.guest_orders (property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guest_requests_prop_cat_created ON public.guest_service_requests (property_id, category_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_restaurant_orders_prop_status_created ON public.restaurant_orders (property_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_restaurant_order_items_order ON public.restaurant_order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_restaurant_tables_prop ON public.restaurant_tables (property_id, table_number);

-- Inventory, Employees & Corporate
CREATE INDEX IF NOT EXISTS idx_inventory_categories_prop ON public.inventory_categories (property_id, name);
CREATE INDEX IF NOT EXISTS idx_suppliers_prop ON public.suppliers (property_id, name);
CREATE INDEX IF NOT EXISTS idx_inventory_items_prop_name ON public.inventory_items (property_id, name);
CREATE INDEX IF NOT EXISTS idx_inventory_tx_item_created ON public.inventory_transactions (item_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_prop_created ON public.purchase_orders (property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_departments_prop ON public.departments (property_id, name);
CREATE INDEX IF NOT EXISTS idx_employees_prop_name ON public.employees (property_id, first_name);
CREATE INDEX IF NOT EXISTS idx_corporate_accounts_prop_name ON public.corporate_accounts (property_id, company_name);
CREATE INDEX IF NOT EXISTS idx_travel_agents_prop_name ON public.travel_agents (property_id, name);

-- ====================================================================
-- 2. DASHBOARD SINGLE-ROUND-TRIP AGGREGATION RPCs
-- ====================================================================

CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
  p_property_ids UUID[],
  p_today DATE DEFAULT CURRENT_DATE,
  p_month_start DATE DEFAULT date_trunc('month', CURRENT_DATE)::DATE
)
RETURNS JSONB AS $$
DECLARE
  v_res_stats RECORD;
  v_room_stats RECORD;
  v_pay_stats RECORD;
  v_pending_balance NUMERIC(12, 2) := 0;
  v_today_expenses NUMERIC(12, 2) := 0;
  v_foreign_arrivals INT := 0;
  v_form_iii_pending INT := 0;
  v_form_iii_submitted INT := 0;
  v_night_audit_completed BOOLEAN := false;
BEGIN
  IF p_property_ids IS NULL OR array_length(p_property_ids, 1) IS NULL THEN
    RETURN '{}'::JSONB;
  END IF;

  -- 1. Single pass over reservations
  SELECT
    COUNT(*)::INT AS total_reservations,
    COUNT(*) FILTER (WHERE check_in_date = p_today AND status IN ('confirmed', 'checked_in'))::INT AS today_check_ins,
    COUNT(*) FILTER (WHERE check_out_date = p_today AND status = 'checked_in')::INT AS today_check_outs,
    COUNT(*) FILTER (WHERE check_in_date > p_today AND status = 'confirmed')::INT AS upcoming_reservations,
    COUNT(*) FILTER (WHERE status = 'pending')::INT AS pending_reservations,
    COUNT(*) FILTER (WHERE status = 'cancelled')::INT AS cancelled_reservations,
    COUNT(*) FILTER (WHERE check_in_date = p_today AND booking_type = 'Walk-in')::INT AS walk_in_guests,
    COUNT(*) FILTER (WHERE id_verification_status = 'Pending')::INT AS id_verification_pending,
    COALESCE(SUM(cgst_amount) FILTER (WHERE check_in_date = p_today), 0) AS cgst_collected,
    COALESCE(SUM(sgst_amount) FILTER (WHERE check_in_date = p_today), 0) AS sgst_collected,
    COALESCE(SUM(igst_amount) FILTER (WHERE check_in_date = p_today), 0) AS igst_collected
  INTO v_res_stats
  FROM public.reservations
  WHERE property_id = ANY(p_property_ids);

  -- 2. Single pass over rooms
  SELECT
    COUNT(*)::INT AS total_rooms,
    COUNT(*) FILTER (WHERE status = 'available')::INT AS available_rooms,
    COUNT(*) FILTER (WHERE status = 'occupied')::INT AS occupied_rooms,
    COUNT(*) FILTER (WHERE status = 'reserved')::INT AS reserved_rooms,
    COUNT(*) FILTER (WHERE status = 'dirty')::INT AS dirty_rooms,
    COUNT(*) FILTER (WHERE status = 'cleaning')::INT AS cleaning_rooms,
    COUNT(*) FILTER (WHERE status = 'maintenance')::INT AS maintenance_rooms,
    COUNT(*) FILTER (WHERE status = 'out_of_order')::INT AS out_of_order_rooms
  INTO v_room_stats
  FROM public.rooms
  WHERE property_id = ANY(p_property_ids);

  -- 3. Single pass over payments (month + today + method breakdown)
  SELECT
    COALESCE(SUM(amount) FILTER (WHERE created_at >= p_today::TIMESTAMPTZ), 0) AS today_revenue,
    COALESCE(SUM(amount), 0) AS monthly_revenue,
    COALESCE(SUM(amount) FILTER (WHERE created_at >= p_today::TIMESTAMPTZ AND lower(COALESCE(payment_method, '')) LIKE '%cash%'), 0) AS cash_collection,
    COALESCE(SUM(amount) FILTER (WHERE created_at >= p_today::TIMESTAMPTZ AND lower(COALESCE(payment_method, '')) LIKE '%upi%'), 0) AS upi_collection,
    COALESCE(SUM(amount) FILTER (WHERE created_at >= p_today::TIMESTAMPTZ AND lower(COALESCE(payment_method, '')) NOT LIKE '%cash%' AND lower(COALESCE(payment_method, '')) NOT LIKE '%upi%'), 0) AS card_collection
  INTO v_pay_stats
  FROM public.payments
  WHERE property_id = ANY(p_property_ids)
    AND status = 'completed'
    AND created_at >= p_month_start::TIMESTAMPTZ;

  -- 4. Outstanding folio balance
  SELECT COALESCE(SUM(balance), 0)
  INTO v_pending_balance
  FROM public.guest_folios
  WHERE property_id = ANY(p_property_ids)
    AND balance > 0;

  -- 5. Today expenses
  SELECT COALESCE(SUM(amount), 0)
  INTO v_today_expenses
  FROM public.expenses
  WHERE property_id = ANY(p_property_ids)
    AND created_at >= p_today::TIMESTAMPTZ;

  -- 6. Foreign guest arrivals today
  SELECT COUNT(*)::INT
  INTO v_foreign_arrivals
  FROM public.foreign_guest_details fgd
  JOIN public.reservations r ON r.id = fgd.reservation_id
  WHERE r.property_id = ANY(p_property_ids)
    AND fgd.arrival_date_in_india = p_today;

  -- 7. Form III counts
  SELECT
    COUNT(*) FILTER (WHERE report_status = 'Pending')::INT,
    COUNT(*) FILTER (WHERE report_status = 'Submitted')::INT
  INTO v_form_iii_pending, v_form_iii_submitted
  FROM public.form_iii_reports
  WHERE property_id = ANY(p_property_ids);

  -- 8. Night audit completed today
  SELECT EXISTS(
    SELECT 1
    FROM public.night_audit_records
    WHERE property_id = ANY(p_property_ids)
      AND audit_date = p_today
      AND status = 'Completed'
  ) INTO v_night_audit_completed;

  RETURN jsonb_build_object(
    'totalReservations', COALESCE(v_res_stats.total_reservations, 0),
    'todayCheckIns', COALESCE(v_res_stats.today_check_ins, 0),
    'todayCheckOuts', COALESCE(v_res_stats.today_check_outs, 0),
    'upcomingReservations', COALESCE(v_res_stats.upcoming_reservations, 0),
    'pendingReservations', COALESCE(v_res_stats.pending_reservations, 0),
    'cancelledReservations', COALESCE(v_res_stats.cancelled_reservations, 0),
    'totalRooms', COALESCE(v_room_stats.total_rooms, 0),
    'availableRooms', COALESCE(v_room_stats.available_rooms, 0),
    'occupiedRooms', COALESCE(v_room_stats.occupied_rooms, 0),
    'reservedRooms', COALESCE(v_room_stats.reserved_rooms, 0),
    'dirtyRooms', COALESCE(v_room_stats.dirty_rooms, 0),
    'cleaningRooms', COALESCE(v_room_stats.cleaning_rooms, 0),
    'maintenanceRooms', COALESCE(v_room_stats.maintenance_rooms, 0),
    'outOfOrderRooms', COALESCE(v_room_stats.out_of_order_rooms, 0),
    'todayRevenue', COALESCE(v_pay_stats.today_revenue, 0),
    'monthlyRevenue', COALESCE(v_pay_stats.monthly_revenue, 0),
    'totalPaymentsReceived', COALESCE(v_pay_stats.monthly_revenue, 0),
    'pendingPayments', v_pending_balance,
    'outstandingBalance', v_pending_balance,
    'todayExpenses', v_today_expenses,
    'walkInGuests', COALESCE(v_res_stats.walk_in_guests, 0),
    'foreignGuestArrivals', v_foreign_arrivals,
    'formIIIPending', COALESCE(v_form_iii_pending, 0),
    'formIIISubmitted', COALESCE(v_form_iii_submitted, 0),
    'idVerificationPending', COALESCE(v_res_stats.id_verification_pending, 0),
    'gstRevenue', COALESCE(v_res_stats.cgst_collected, 0) + COALESCE(v_res_stats.sgst_collected, 0) + COALESCE(v_res_stats.igst_collected, 0),
    'cgstCollected', COALESCE(v_res_stats.cgst_collected, 0),
    'sgstCollected', COALESCE(v_res_stats.sgst_collected, 0),
    'igstCollected', COALESCE(v_res_stats.igst_collected, 0),
    'cashCollection', COALESCE(v_pay_stats.cash_collection, 0),
    'upiCollection', COALESCE(v_pay_stats.upi_collection, 0),
    'cardCollection', COALESCE(v_pay_stats.card_collection, 0),
    'payLaterBalance', v_pending_balance,
    'pendingRoomCleaning', COALESCE(v_room_stats.dirty_rooms, 0) + COALESCE(v_room_stats.cleaning_rooms, 0),
    'roomMaintenance', COALESCE(v_room_stats.maintenance_rooms, 0) + COALESCE(v_room_stats.out_of_order_rooms, 0),
    'nightAuditCompleted', v_night_audit_completed
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_dashboard_charts(
  p_property_ids UUID[],
  p_days INT DEFAULT 14
)
RETURNS JSONB AS $$
DECLARE
  v_start_date DATE := (CURRENT_DATE - GREATEST(1, p_days));
  v_revenue_series JSONB;
  v_booking_sources JSONB;
  v_booking_trends JSONB;
  v_room_type_perf JSONB;
  v_housekeeping JSONB;
BEGIN
  IF p_property_ids IS NULL OR array_length(p_property_ids, 1) IS NULL THEN
    RETURN jsonb_build_object(
      'revenueData', '[]'::JSONB,
      'bookingSources', '[]'::JSONB,
      'bookingTrends', '[]'::JSONB,
      'roomTypePerformance', '[]'::JSONB,
      'housekeeping', jsonb_build_object(
        'requiresCleaning', 0,
        'inProgress', 0,
        'completed', 0,
        'awaitingInspection', 0,
        'assignedStaffCount', 0
      )
    );
  END IF;

  -- 1. Daily revenue & expenses series
  WITH days AS (
    SELECT generate_series(CURRENT_DATE - (p_days - 1), CURRENT_DATE, '1 day'::INTERVAL)::DATE AS d
  ),
  daily_pay AS (
    SELECT created_at::DATE AS d, SUM(amount) AS rev
    FROM public.payments
    WHERE property_id = ANY(p_property_ids)
      AND status = 'completed'
      AND created_at >= v_start_date::TIMESTAMPTZ
    GROUP BY 1
  ),
  daily_exp AS (
    SELECT created_at::DATE AS d, SUM(amount) AS exp
    FROM public.expenses
    WHERE property_id = ANY(p_property_ids)
      AND created_at >= v_start_date::TIMESTAMPTZ
    GROUP BY 1
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'date', to_char(days.d, 'YYYY-MM-DD'),
      'revenue', COALESCE(daily_pay.rev, 0),
      'expenses', COALESCE(daily_exp.exp, 0)
    ) ORDER BY days.d
  ), '[]'::JSONB)
  INTO v_revenue_series
  FROM days
  LEFT JOIN daily_pay ON daily_pay.d = days.d
  LEFT JOIN daily_exp ON daily_exp.d = days.d;

  -- 2. Booking sources distribution
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('name', initcap(replace(src, '_', ' ')), 'value', cnt)
  ), '[]'::JSONB)
  INTO v_booking_sources
  FROM (
    SELECT COALESCE(booking_source::TEXT, 'direct') AS src, COUNT(*)::INT AS cnt
    FROM public.reservations
    WHERE property_id = ANY(p_property_ids)
    GROUP BY 1
  ) s;

  -- 3. Daily booking trends
  WITH days AS (
    SELECT generate_series(CURRENT_DATE - (p_days - 1), CURRENT_DATE, '1 day'::INTERVAL)::DATE AS d
  ),
  daily_res AS (
    SELECT created_at::DATE AS d, COUNT(*)::INT AS cnt
    FROM public.reservations
    WHERE property_id = ANY(p_property_ids)
      AND created_at >= v_start_date::TIMESTAMPTZ
    GROUP BY 1
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'date', to_char(days.d, 'YYYY-MM-DD'),
      'count', COALESCE(daily_res.cnt, 0)
    ) ORDER BY days.d
  ), '[]'::JSONB)
  INTO v_booking_trends
  FROM days
  LEFT JOIN daily_res ON daily_res.d = days.d;

  -- 4. Room type performance (aggregated in SQL)
  WITH room_agg AS (
    SELECT
      room_type_id,
      COUNT(*)::INT AS total_rooms,
      COUNT(*) FILTER (WHERE status = 'occupied')::INT AS occupied_rooms
    FROM public.rooms
    WHERE property_id = ANY(p_property_ids)
    GROUP BY room_type_id
  ),
  res_agg AS (
    SELECT
      room_type_id,
      COALESCE(SUM(total_amount), 0) AS revenue
    FROM public.reservations
    WHERE property_id = ANY(p_property_ids)
      AND status <> 'cancelled'
    GROUP BY room_type_id
  ),
  merged AS (
    SELECT
      MIN(rt.id::TEXT) AS id,
      COALESCE(NULLIF(trim(rt.name), ''), 'Standard') AS room_type,
      COALESCE(SUM(ra.total_rooms), 0)::INT AS total_rooms,
      COALESCE(SUM(ra.occupied_rooms), 0)::INT AS occupied_rooms,
      COALESCE(SUM(rsa.revenue), 0) AS revenue
    FROM public.room_types rt
    LEFT JOIN room_agg ra ON ra.room_type_id = rt.id
    LEFT JOIN res_agg rsa ON rsa.room_type_id = rt.id
    WHERE rt.property_id = ANY(p_property_ids)
    GROUP BY COALESCE(NULLIF(trim(rt.name), ''), 'Standard')
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'roomType', room_type,
      'totalRooms', total_rooms,
      'occupiedRooms', occupied_rooms,
      'occupancyRate', CASE WHEN total_rooms > 0 THEN ROUND((occupied_rooms::NUMERIC / total_rooms) * 100)::INT ELSE 0 END,
      'revenue', revenue
    )
  ), '[]'::JSONB)
  INTO v_room_type_perf
  FROM merged;

  -- 5. Housekeeping overview
  SELECT jsonb_build_object(
    'requiresCleaning', COUNT(*) FILTER (WHERE status = 'pending')::INT,
    'inProgress', COUNT(*) FILTER (WHERE status = 'in_progress')::INT,
    'completed', COUNT(*) FILTER (WHERE status = 'completed')::INT,
    'awaitingInspection', COUNT(*) FILTER (WHERE status = 'awaiting_inspection')::INT,
    'assignedStaffCount', 0
  )
  INTO v_housekeeping
  FROM public.housekeeping_tasks
  WHERE property_id = ANY(p_property_ids);

  RETURN jsonb_build_object(
    'revenueData', v_revenue_series,
    'bookingSources', v_booking_sources,
    'bookingTrends', v_booking_trends,
    'roomTypePerformance', v_room_type_perf,
    'housekeeping', v_housekeeping
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public;

-- ====================================================================
-- 3. ATOMIC TRANSACTIONAL RPCs (BILLING, INVENTORY, ROOMS, QR)
-- ====================================================================

CREATE OR REPLACE FUNCTION public.add_folio_item_atomic(
  p_folio_id UUID,
  p_description VARCHAR,
  p_item_type VARCHAR,
  p_quantity NUMERIC,
  p_unit_price NUMERIC,
  p_item_date DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB AS $$
DECLARE
  v_total_price NUMERIC(10, 2);
  v_new_total NUMERIC(12, 2);
BEGIN
  v_total_price := ROUND((p_quantity * p_unit_price)::NUMERIC, 2);

  INSERT INTO public.folio_items (
    folio_id, description, item_type, quantity, unit_price, total_price, item_date, is_void
  ) VALUES (
    p_folio_id, p_description, p_item_type, p_quantity, p_unit_price, v_total_price, COALESCE(p_item_date, CURRENT_DATE), false
  );

  SELECT COALESCE(SUM(total_price), 0)
  INTO v_new_total
  FROM public.folio_items
  WHERE folio_id = p_folio_id AND is_void = false;

  UPDATE public.guest_folios
  SET total_charges = v_new_total,
      updated_at = now()
  WHERE id = p_folio_id;

  RETURN jsonb_build_object('success', true, 'total_charges', v_new_total);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.void_folio_item_atomic(
  p_item_id UUID,
  p_folio_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_new_total NUMERIC(12, 2);
BEGIN
  UPDATE public.folio_items
  SET is_void = true
  WHERE id = p_item_id AND folio_id = p_folio_id;

  SELECT COALESCE(SUM(total_price), 0)
  INTO v_new_total
  FROM public.folio_items
  WHERE folio_id = p_folio_id AND is_void = false;

  UPDATE public.guest_folios
  SET total_charges = v_new_total,
      updated_at = now()
  WHERE id = p_folio_id;

  RETURN jsonb_build_object('success', true, 'total_charges', v_new_total);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.record_folio_payment_atomic(
  p_property_id UUID,
  p_folio_id UUID,
  p_reservation_id UUID,
  p_guest_id UUID,
  p_amount NUMERIC,
  p_payment_method VARCHAR,
  p_payment_reference VARCHAR,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_payment_id UUID;
  v_sum_payments NUMERIC(12, 2);
  v_total_charges NUMERIC(12, 2);
  v_balance NUMERIC(12, 2);
BEGIN
  IF p_folio_id IS NOT NULL THEN
    SELECT total_charges INTO v_total_charges
    FROM public.guest_folios
    WHERE id = p_folio_id
    FOR UPDATE;
  END IF;

  INSERT INTO public.payments (
    property_id, folio_id, reservation_id, guest_id, amount, payment_method, payment_reference, status, notes
  ) VALUES (
    p_property_id, p_folio_id, p_reservation_id, p_guest_id, p_amount, p_payment_method, p_payment_reference, 'completed', p_notes
  )
  RETURNING id INTO v_payment_id;

  IF p_folio_id IS NOT NULL THEN
    SELECT COALESCE(SUM(amount), 0)
    INTO v_sum_payments
    FROM public.payments
    WHERE folio_id = p_folio_id AND status = 'completed';

    v_balance := COALESCE(v_total_charges, 0) - v_sum_payments;

    UPDATE public.guest_folios
    SET total_payments = v_sum_payments,
        status = CASE WHEN v_balance <= 0 THEN 'settled' ELSE 'open' END,
        updated_at = now()
    WHERE id = p_folio_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'payment_id', v_payment_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.adjust_inventory_stock_atomic(
  p_item_id UUID,
  p_transaction_type VARCHAR,
  p_quantity NUMERIC,
  p_reference_number VARCHAR,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_cur_stock NUMERIC(10, 2);
  v_unit_price NUMERIC(10, 2);
  v_new_stock NUMERIC(10, 2);
  v_property_id UUID;
BEGIN
  SELECT current_stock, COALESCE(unit_price, 0), property_id
  INTO v_cur_stock, v_unit_price, v_property_id
  FROM public.inventory_items
  WHERE id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Item not found');
  END IF;

  IF p_transaction_type = 'in' THEN
    v_new_stock := v_cur_stock + p_quantity;
  ELSIF p_transaction_type = 'out' THEN
    v_new_stock := GREATEST(0, v_cur_stock - p_quantity);
  ELSE
    v_new_stock := p_quantity;
  END IF;

  UPDATE public.inventory_items
  SET current_stock = v_new_stock,
      updated_at = now()
  WHERE id = p_item_id;

  INSERT INTO public.inventory_transactions (
    item_id, property_id, transaction_type, quantity, unit_price, total_cost, reference_number, notes
  ) VALUES (
    p_item_id, v_property_id, p_transaction_type, p_quantity, v_unit_price, ROUND((p_quantity * v_unit_price)::NUMERIC, 2), p_reference_number, p_notes
  );

  RETURN jsonb_build_object('success', true, 'new_stock', v_new_stock);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.allocate_first_available_room(
  p_property_id UUID,
  p_room_type_id UUID,
  p_check_in DATE,
  p_check_out DATE
)
RETURNS UUID AS $$
DECLARE
  v_room_id UUID;
BEGIN
  SELECT r.id INTO v_room_id
  FROM public.rooms r
  WHERE r.property_id = p_property_id
    AND r.room_type_id = p_room_type_id
    AND r.is_active = true
    AND NOT EXISTS (
      SELECT 1
      FROM public.reservation_rooms rr
      WHERE rr.room_id = r.id
        AND rr.is_active = true
        AND rr.check_in_date < p_check_out
        AND rr.check_out_date > p_check_in
    )
  ORDER BY r.room_number ASC
  LIMIT 1;

  RETURN v_room_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.increment_qr_scan_count(p_qr_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE public.room_qr_codes
  SET scan_count = COALESCE(scan_count, 0) + 1,
      last_scanned_at = now()
  WHERE id = p_qr_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.increment_qr_print_count(p_room_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE public.room_qr_codes
  SET print_count = COALESCE(print_count, 0) + 1
  WHERE room_id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_executive_report_summary(p_property_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_total_rooms INT := 0;
  v_occupied_rooms INT := 0;
  v_total_revenue NUMERIC(12, 2) := 0;
  v_room_revenue NUMERIC(12, 2) := 0;
  v_fb_revenue NUMERIC(12, 2) := 0;
  v_total_expenses NUMERIC(12, 2) := 0;
  v_total_reservations INT := 0;
  v_completed_checkouts INT := 0;
  v_direct_count INT := 0;
BEGIN
  SELECT
    COUNT(*)::INT,
    COUNT(*) FILTER (WHERE status = 'occupied')::INT
  INTO v_total_rooms, v_occupied_rooms
  FROM public.rooms
  WHERE property_id = p_property_id;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_total_revenue
  FROM public.payments
  WHERE property_id = p_property_id AND status = 'completed';

  SELECT
    COALESCE(SUM(fi.total_price) FILTER (WHERE fi.item_type = 'room_charge'), 0),
    COALESCE(SUM(fi.total_price) FILTER (WHERE fi.item_type = 'f_and_b'), 0)
  INTO v_room_revenue, v_fb_revenue
  FROM public.folio_items fi
  JOIN public.guest_folios gf ON gf.id = fi.folio_id
  WHERE gf.property_id = p_property_id AND fi.is_void = false;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_total_expenses
  FROM public.expenses
  WHERE property_id = p_property_id;

  SELECT
    COUNT(*)::INT,
    COUNT(*) FILTER (WHERE status = 'checked_out')::INT,
    COUNT(*) FILTER (WHERE booking_source IN ('direct', 'website'))::INT
  INTO v_total_reservations, v_completed_checkouts, v_direct_count
  FROM public.reservations
  WHERE property_id = p_property_id;

  RETURN jsonb_build_object(
    'totalRooms', v_total_rooms,
    'occupiedRooms', v_occupied_rooms,
    'totalRevenue', v_total_revenue,
    'roomRevenue', v_room_revenue,
    'fbRevenue', v_fb_revenue,
    'totalExpenses', v_total_expenses,
    'totalReservations', v_total_reservations,
    'completedCheckouts', v_completed_checkouts,
    'directCount', v_direct_count
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public;
