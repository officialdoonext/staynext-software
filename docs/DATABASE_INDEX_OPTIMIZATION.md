# StayNext Database Index & Execution Optimization

**Migration:** [015_performance_indexes_and_rpcs.sql](file:///c:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/supabase/migrations/015_performance_indexes_and_rpcs.sql)

---

## 1. Existing Index Inventory (Migrations 001–014)

Before adding new indexes, all existing migrations were inspected to avoid redundant duplicates:

- **Tenants / Auth:** `idx_tenant_users_tenant`, `idx_tenant_users_user`, `idx_properties_tenant`, `idx_property_users_prop_user`
- **Rooms:** `idx_buildings_property`, `idx_floors_property`, `idx_room_types_property`, `idx_rooms_property`, `idx_rooms_status`, `idx_rooms_type`
- **Guests:** `idx_guests_tenant`, `idx_guests_name`, `idx_guests_phone`, `idx_guests_email`
- **Rates:** `idx_rate_plans_property`, `idx_room_rates_lookup`, `idx_rate_promotions_lookup`, `idx_seasonal_rates_lookup`
- **Reservations:** `idx_reservations_prop`, `idx_reservations_guest`, `idx_reservations_status`, `idx_reservations_dates`, `idx_res_rooms_room`, `idx_res_rooms_res`, `idx_accompanying_res`
- **Billing:** `idx_folios_res`, `idx_folios_prop`, `idx_folio_items_folio`, `idx_payments_res`, `idx_payments_prop`, `idx_payments_folio`, `idx_payments_date`, `idx_invoices_prop`, `idx_invoices_guest`
- **Operations & Compliance:** `idx_hk_tasks_prop`, `idx_hk_tasks_room`, `idx_hk_tasks_status`, `idx_maintenance_prop`, `idx_maintenance_status`, `idx_employees_tenant`, `idx_expenses_prop`, `idx_expenses_date`, `idx_notifications_user`, `idx_audit_logs_tenant`, `idx_room_blocks_*`, `idx_room_qr_*`, `idx_guest_requests_*`, `idx_guest_orders_*`, `idx_hk_types_prop`, `idx_maint_types_prop`, `idx_notif_*`, `idx_prop_integrations`

---

## 2. Newly Added Composite, Partial, and Functional Indexes

Every new index targets an actual multi-column filter, sort order, or partial predicate observed in `src/services/*`:

| Module | Index Name | Definition | Query Pattern Served |
| :--- | :--- | :--- | :--- |
| Auth / Tenants | `idx_tenants_email_lower` | `(lower(email))` | Case-insensitive email lookup (`ilike`) on login/onboarding |
| Auth / Tenants | `idx_tenants_username_lower` | `(lower(username)) WHERE username IS NOT NULL` | Case-insensitive username login lookup |
| Properties | `idx_properties_tenant_created` | `(tenant_id, created_at)` | Ordered tenant property lookup without sort step |
| Rooms | `idx_rooms_prop_status` | `(property_id, status)` | Dashboard room status aggregations & filtered room lists |
| Rooms | `idx_rooms_prop_type_active` | `(property_id, room_type_id, room_number) WHERE is_active = true` | Room auto-allocation candidate search ordered by `room_number` |
| Room Types | `idx_room_types_prop_created` | `(property_id, created_at)` | Ordered room types list per property |
| Guests | `idx_guests_tenant_created` | `(tenant_id, created_at DESC)` | Paginated guest CRM directory |
| Guests | `idx_guests_tenant_vip` | `(tenant_id, is_vip) WHERE is_vip = true` | Fast VIP guest filter |
| Reservations | `idx_reservations_prop_created` | `(property_id, created_at DESC)` | Paginated reservations ledger & recent bookings |
| Reservations | `idx_reservations_prop_status_checkin` | `(property_id, status, check_in_date)` | Arrivals, upcoming, pending, cancelled & front-desk queries |
| Reservations | `idx_reservations_prop_checkout_active` | `(property_id, check_out_date) WHERE status = 'checked_in'` | Today's departures & in-house overdue checks |
| Reservations | `idx_reservations_prop_source` | `(property_id, booking_source)` | Channel / booking source breakdown |
| Reservation Rooms | `idx_res_rooms_active_dates` | `(room_id, check_in_date, check_out_date) WHERE is_active = true` | Conflict detection for room allocation |
| Reservation Rooms | `idx_res_rooms_res_active` | `(reservation_id) WHERE is_active = true` | Active room assignment lookup on folio/front-desk |
| Folios | `idx_folios_prop_status_updated` | `(property_id, status, updated_at DESC)` | Billing ledger list sorted by `updated_at DESC` |
| Folios | `idx_folios_prop_open_balance` | `(property_id, balance) WHERE balance > 0` | Pending balance sum on dashboard |
| Folio Items | `idx_folio_items_folio_valid` | `(folio_id, created_at) WHERE is_void = false` | Folio statement & sum of valid charges |
| Payments | `idx_payments_prop_status_created` | `(property_id, status, created_at DESC)` | Dashboard revenue, billing `todayCollected`, payment ledger |
| Payments | `idx_payments_folio_status` | `(folio_id, status)` | Folio payment recalculation |
| Invoices | `idx_invoices_prop_issued` | `(property_id, issued_at DESC)` | Tax invoice ledger |
| Expenses | `idx_expenses_prop_date_desc` | `(property_id, expense_date DESC)` | Expense ledger sorted by `expense_date DESC` |
| Expenses | `idx_expenses_prop_created_desc` | `(property_id, created_at DESC)` | Dashboard today & 14-day expenses |
| Housekeeping | `idx_hk_tasks_prop_status_created` | `(property_id, status, created_at DESC)` | Housekeeping board & dashboard task counts |
| Maintenance | `idx_maintenance_prop_status_created` | `(property_id, status, created_at DESC)` | Maintenance tickets board |
| Restaurant / QR | `idx_service_items_prop_avail_name` | `(property_id, name) WHERE is_available = true` | Guest QR food catalog & menu queries |
| Restaurant / QR | `idx_guest_orders_prop_status_created` | `(property_id, status, created_at DESC)` | Food requests queue & notifications |
| Restaurant / QR | `idx_guest_requests_prop_cat_created` | `(property_id, category_slug, created_at DESC)` | Housekeeping & maintenance QR requests |
| Restaurant POS | `idx_restaurant_orders_prop_status_created` | `(property_id, status, created_at DESC)` | Restaurant POS orders queue |
| Inventory | `idx_inventory_items_prop_name`, `idx_inventory_tx_item_created`, `idx_purchase_orders_prop_created` | Composite per-property/item indexes | Inventory list, stock transactions, PO list |
| Employees & Corp | `idx_employees_prop_name`, `idx_departments_prop`, `idx_corporate_accounts_prop_name`, `idx_travel_agents_prop_name` | Composite per-property indexes | Staff directory, departments, corporate accounts, travel agents |

---

## 3. Atomic PostgreSQL RPCs Created

1. `get_dashboard_summary(p_property_ids, p_today, p_month_start)` — Consolidates 22 sequential queries into 1 SQL call using `FILTER (WHERE ...)` single-pass scans.
2. `get_dashboard_charts(p_property_ids, p_days)` — Computes revenue/expense velocity, booking sources, booking trends, room type performance, and housekeeping overview inside PostgreSQL using `generate_series` and `GROUP BY`.
3. `get_executive_report_summary(p_property_id)` — Aggregates executive KPIs inside PostgreSQL.
4. `add_folio_item_atomic`, `void_folio_item_atomic`, `record_folio_payment_atomic` — Eliminate read-modify-write race conditions on `guest_folios` (`FOR UPDATE` row lock + SQL `SUM`).
5. `adjust_inventory_stock_atomic` — Row-locked `FOR UPDATE` stock mutation + transaction log inside a single transaction.
6. `allocate_first_available_room` — Replaces N+1 `reservation_rooms` loop with a single `NOT EXISTS` query backed by `idx_rooms_prop_type_active` and `idx_res_rooms_active_dates`.
7. `increment_qr_scan_count`, `increment_qr_print_count` — Atomic counter increments without read-before-write round trips.

---

## 4. `EXPLAIN ANALYZE` Verification Status

Because the workspace sandbox has no outbound network access to the hosted Supabase PostgreSQL instance (`qjdehcbcqlpqdarhelsw.supabase.co`) and no local Postgres/Supabase CLI runtime is installed in this environment, live `EXPLAIN ANALYZE` execution plans could not be captured here.

To execute and verify plans on the target Supabase database after applying `015_performance_indexes_and_rpcs.sql`:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM public.get_dashboard_summary(ARRAY['<PROPERTY_UUID>'::uuid], CURRENT_DATE, date_trunc('month', CURRENT_DATE)::date);

EXPLAIN (ANALYZE, BUFFERS)
SELECT public.allocate_first_available_room('<PROPERTY_UUID>'::uuid, '<ROOM_TYPE_UUID>'::uuid, CURRENT_DATE, CURRENT_DATE + 2);
```

Note: Migration `015_performance_indexes_and_rpcs.sql` uses only non-destructive `CREATE INDEX IF NOT EXISTS` and `CREATE OR REPLACE FUNCTION` statements.
