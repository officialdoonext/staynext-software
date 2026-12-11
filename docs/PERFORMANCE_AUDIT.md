# StayNext Complete Performance Audit

**Audit Date:** 2026-12-11  
**Stack:** Next.js 16 (`16.4.6`), React 19 (`19.3.0`), TypeScript, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Tailwind CSS v4, Recharts, Vercel Hosting  
**Constraint:** **Zero application result caching** (no Redis, in-memory cache, Next.js Data Cache, browser/API response caching, or TTL result caches). Every operation retrieves live database state.

---

## Executive Summary

A full-codebase architectural inspection across `src/middleware.ts`, `src/lib/supabase/*`, `src/services/*`, `app/(dashboard)/**`, `app/guest/**`, `src/components/**`, and `supabase/migrations/*.sql` identified **20 major performance and scalability bottlenecks** causing compounded latency on every page load, navigation, and mutation:

1. **Authentication & Tenant Lookup Amplification (10–15x redundant round trips per request):** Every dashboard page triggers `middleware.ts` (`getUser()` + up to 3 `tenants` queries) -> `DashboardLayout` (`getUser()` + `getServerTenantProfile()` calling `getUser()` again + up to 5 `lookupTenantRecord()` queries + **2 blocking write operations**: `tenant_users.upsert()` and `auth.admin.updateUserById()`) -> Page calls `getProperties()` / `getActiveTenantPropertyId()` -> Service functions each call `getTenantPropertyIds()` -> `getAuthenticatedTenantId()` (`getUser()` + `tenant_users` + `properties`). On `/dashboard`, this causes **12+ `auth.getUser()` network calls** and **25+ tenant/property lookups** per page render.
2. **Dashboard Sequential Query Waterfall (22+ sequential awaits):** `getDashboardStats()` runs 22 sequential `await` queries instead of parallel execution or PostgreSQL RPC aggregation, plus 8 additional service calls in `DashboardPage` (each re-authenticating) and redundant queries to `payments`, `reservations`, `rooms`, and `housekeeping_tasks`.
3. **Full-Table / Unbounded Row Downloads & JS Aggregation:** Functions such as `getRoomTypePerformance()`, `getBookingSourcesData()`, `getDashboardStats()`, `getRevenueChartData()`, `getMenuItems()`, `getGuestServiceCatalog()`, `getExecutiveReport()`, and `getFinancialReport()` fetch full row sets (sometimes across all properties/tenants without SQL `property_id` filters) and aggregate in JavaScript instead of SQL.
4. **N+1 Queries & Missing Atomicity:** Reservation creation (`createReservationAction`, `createReservation`) loops sequentially over `candidateRooms` checking `reservation_rooms` one-by-one; `bulkGenerateRoomQRCodes` loops sequentially; `recordPayment`, `addFolioItem`, `voidFolioItem`, `adjustStock`, and `checkOutReservation` perform multi-step read-then-write sequences instead of atomic PostgreSQL RPCs.
5. **Unnecessary Double-Query Admin Fallbacks:** `getRooms()`, `getProperties()`, `getHousekeepingTypes()`, and `getMaintenanceTypes()` re-run the exact same query via `createAdminClient()` whenever `data.length === 0` — doubling database latency for legitimately empty properties.
6. **Excessive `SELECT *` Queries:** 57+ `.select('*')` calls across 17 service files transfer unused JSONB/text columns (e.g., `qr_code_svg`, `qr_code_data_url`, `settings`, `items`, `guest_signature`).
7. **Continuous Background Polling & Client Auth Calls:** `NotificationPanel` polls `getRecentRequestNotifications()` every 10 seconds despite already having a Supabase Realtime subscription, and `PropertySelector` (if enabled) calls `supabase.auth.getUser()` on mount.
8. **Redundant `router.refresh()` & Heavy Client Bundles:** 40+ `router.refresh()` calls fire full RSC tree re-fetches even after local state has already been updated from server action results. Recharts (`RevenueChart`, `OccupancyChart`, `BookingSourcesChart`, `BookingTrendsChart`) and heavy modals are eagerly bundled.
9. **Next.js 16 Middleware Convention & Infrastructure Alignment:** Project uses deprecated `src/middleware.ts` instead of Next.js 16 `src/proxy.ts` (or optimized proxy), lacks `vercel.json` region pinning near the Supabase region, and `src/lib/dns-init.ts` patches `dns.lookup` unconditionally (including environments where native DNS should be used).

---

## Detailed Findings

### 1. Repeated `getUser()` Calls & Unnecessary Writes in Auth / Tenant Layer
- **Affected Files:** `src/middleware.ts`, `src/lib/supabase/middleware.ts`, `app/(dashboard)/layout.tsx`, `app/onboarding/page.tsx`, `src/services/auth.server.ts`, `src/services/tenant.service.ts`
- **Root Cause:**
  - `updateSession()` calls `supabase.auth.getUser()`, then queries `tenants` up to 3 times sequentially.
  - `DashboardLayout` calls `supabase.auth.getUser()` again, then calls `getServerTenantProfile()` which calls `supabase.auth.getUser()` a third time, executes up to 5 sequential `select('*')` queries in `lookupTenantRecord()`, and **performs two writes (`tenant_users.upsert` and `admin.auth.admin.updateUserById`) on every single page load**.
  - `getAuthenticatedTenantId()` in `src/services/tenant.service.ts` calls `supabase.auth.getUser()` and queries `tenant_users` on every call; `getTenantPropertyIds()`, `getActiveTenantPropertyId()`, and `verifyPropertyOwnership()` each re-invoke `getAuthenticatedTenantId()` instead of sharing a per-request auth context.
- **Severity:** **CRITICAL**
- **Recommended Solution:**
  - Make `getServerTenantProfile()` strictly read-only; move `tenant_users` / `user_metadata` self-healing sync exclusively to `signInTenantAction()` and `signUpTenantAction()`.
  - Consolidate `getAuthContext()` / `resolveTenantContext()` per request (using request-scoped deduplication via `React.cache`? No—avoid `cache` import if prohibited, or pass resolved `AuthContext` explicitly across server loaders/actions AND share a single `Promise` per request via `headers()`/request-scoped helper or explicit `context` parameter + single `getClaims()`/`getUser()` verification). Specifically: in `DashboardLayout`, authenticate once and fetch tenant profile via explicit columns; in `proxy.ts` (migrated from `middleware.ts`), perform fast session check and single-query tenant status validation.
  - Have `getTenantPropertyIds()`, `getActiveTenantPropertyId()`, and `verifyPropertyOwnership()` accept optional pre-resolved `tenantId` or resolve `user` + `tenant_users` + `properties` in a single minimal query chain.
- **Expected Performance Benefit:** Eliminates 10–14 redundant `auth.getUser()` HTTP calls and 2 blocking writes per dashboard navigation (~400–1200 ms saved per request).
- **Testing Requirements:** Verify login, logout, onboarding redirect for inactive/expired tenants, active tenant dashboard access, and strict tenant isolation across multiple tenants.

### 2. Sequential Database Requests in Dashboard (`getDashboardStats` & `DashboardPage`)
- **Affected Files:** `src/services/dashboard.service.ts`, `app/(dashboard)/dashboard/page.tsx`
- **Root Cause:** `getDashboardStats()` executes 22 sequential `await` calls across `reservations`, `rooms`, `payments`, `guest_folios`, `expenses`, `foreign_guest_details`, `form_iii_reports`, and `night_audit_records`. `payments` is queried twice for `todayRevenue` and payment method breakdown. `DashboardPage` also invokes 9 separate functions, each calling `getTenantPropertyIds()`.
- **Severity:** **CRITICAL**
- **Recommended Solution:**
  - Create a PostgreSQL RPC function `get_dashboard_summary(p_property_ids uuid[], p_today date, p_month_start date)` that computes all reservation counts, room counts, payment totals & method splits, GST totals, today's expenses, Form III counts, and night audit status in a single DB round trip using SQL `COUNT(*) FILTER (WHERE ...)` and `SUM(...)`.
  - Provide a parallelized `Promise.all()` fallback in TypeScript if the RPC is not yet applied, and pass `allowedPropertyIds` / `targetPropertyIds` into all dashboard queries after resolving once.
  - Combine chart/table data fetching with `get_dashboard_charts(p_property_ids uuid[], p_days int)` RPC or concurrent SQL aggregations.
- **Expected Performance Benefit:** Reduces dashboard DB round trips from ~55+ sequential/redundant queries down to 2–4 concurrent round trips (~70–85% faster dashboard TTFB).
- **Testing Requirements:** Verify mathematical parity of all 35 `DashboardStats` fields, arrivals, departures, recent reservations, revenue chart, occupancy chart, booking sources, booking trends, room type performance, and housekeeping overview.

### 3. Duplicate & Sequential Queries Across App Pages & Services
- **Affected Files:** `app/(dashboard)/restaurant/page.tsx`, `app/(dashboard)/restaurant/menu/page.tsx`, `app/(dashboard)/inventory/page.tsx`, `app/(dashboard)/billing/page.tsx`, `app/(dashboard)/corporate/contracts/page.tsx`, `app/(dashboard)/employees/schedules/page.tsx`, `app/(dashboard)/settings/page.tsx`, `src/services/housekeeping.service.ts`, `src/services/maintenance.service.ts`, `src/services/expense.service.ts`, `src/services/employee.service.ts`, `src/services/report.service.ts`, `src/services/guest.service.ts`
- **Root Cause:** Pages await `getProperties()` (which also joins `rooms`) just to pick `properties[0].id`, then sequentially await independent queries (`orders`, `tables`, `menuItems`, `rooms`; `items`, `categories`, `suppliers`; `folios`, `payments`; `contracts`, `accounts`; `schedules`, `employees`). Services like `getHousekeepingTasks` and `getMaintenanceRequests` sequentially fetch tasks, then rooms, then `guest_service_requests`, then rooms again.
- **Severity:** **HIGH**
- **Recommended Solution:**
  - Replace `getProperties()` on pages that only need `propertyId` or property selector list with lightweight `getPropertyList()` (no `rooms` join) and resolve `activePropertyId` once.
  - Wrap all independent queries in `Promise.all()`.
  - Parallelize `housekeeping_tasks` + `guest_service_requests` and batch room lookups.
- **Expected Performance Benefit:** Cuts page server render latency by 40–65% across Inventory, Restaurant, Billing, Corporate, Employees, Housekeeping, Maintenance, and Reports.
- **Testing Requirements:** Load each page and verify identical rendered data and property switching.

### 4. Unfiltered / Full-Table Downloads & Cross-Tenant Risk in Guest/Restaurant Queries
- **Affected Files:** `src/services/restaurant.service.ts` (`getMenuItems`), `src/services/guest.service.ts` (`getGuestServiceCatalog`), `src/services/housekeeping.service.ts` (`getHousekeepingTasks`), `src/services/maintenance.service.ts` (`getMaintenanceRequests`), `src/services/dashboard.service.ts` (`getRoomTypePerformance`, `getBookingSourcesData`), `src/services/report.service.ts` (`getExecutiveReport`, `getFinancialReport`)
- **Root Cause:**
  - `getMenuItems()` and `getGuestServiceCatalog()` query `guest_service_items` without `.eq('property_id', propertyId)` in SQL, downloading all rows across all properties/tenants and filtering in JS (and `getGuestServiceCatalog` falls back to returning all tenants' items if a property has 0 items).
  - `getHousekeepingTasks()` and `getMaintenanceRequests()` use `createAdminClient()` to query `guest_service_requests` without `.in('property_id', targetPropertyIds)` when `propertyId` is omitted.
  - `getRoomTypePerformance()` downloads every non-cancelled reservation in history to sum revenue in JS.
- **Severity:** **CRITICAL** (Performance + Tenant Isolation)
- **Recommended Solution:**
  - Always filter by `property_id` / `in('property_id', targetPropertyIds)` directly in PostgreSQL queries, never in JS after fetching all rows.
  - Remove cross-tenant fallback in `getGuestServiceCatalog()`.
  - Aggregate room type performance and reports in PostgreSQL (RPC or SQL views/aggregations) with explicit property ownership checks.
- **Expected Performance Benefit:** Eliminates full-table scans and prevents cross-tenant data leakage as database grows.
- **Testing Requirements:** Multi-tenant isolation test verifying Property A never sees Property B's menu items, tasks, or maintenance requests.

### 5. `SELECT *` Queries Across 17 Service Files
- **Affected Files:** `auth.server.ts`, `billing.service.ts`, `compliance.service.ts`, `corporate.service.ts`, `dashboard.service.ts`, `employee.service.ts`, `expense.service.ts`, `guest.service.ts`, `housekeeping.service.ts`, `inventory.service.ts`, `maintenance.service.ts`, `notification-settings.service.ts`, `property.service.ts`, `rate.service.ts`, `restaurant.service.ts`, `room.service.ts`, `settings.service.ts`, `qr.service.ts`, `crm.service.ts`
- **Root Cause:** Over 57 `.select('*')` calls (including `room_qr_codes(*)` which pulls large `qr_code_svg` and base64 PNG `qr_code_data_url` payloads even on `/rooms` and `/front-desk`, and `reservations(*)` pulling `guest_signature` base64 strings on list views).
- **Severity:** **HIGH**
- **Recommended Solution:** Replace every `.select('*')` with explicit column lists tailored to each query's actual DTO fields. Keep `qr_code_svg` and `qr_code_data_url` out of `/rooms` and `/front-desk` queries (only fetch on `/rooms/qr-codes`). Keep `guest_signature` out of reservation list/calendar queries.
- **Expected Performance Benefit:** 50–80% smaller Supabase PostgREST JSON payloads and lower memory/serialization overhead.
- **Testing Requirements:** Verify all UI components render every expected field with no `undefined` regressions.

### 6. N+1 Query Loops & Non-Atomic Multi-Table Writes
- **Affected Files:** `src/lib/actions.ts` (`createReservationAction`), `src/services/reservation.service.ts` (`createReservation`, `checkInReservation`, `checkOutReservation`, `cancelReservation`, `changeRoomReservation`, `recordFrontDeskPayment`), `src/services/billing.service.ts` (`addFolioItem`, `voidFolioItem`, `recordPayment`, `generateInvoiceForFolio`), `src/services/inventory.service.ts` (`adjustStock`), `src/services/qr.service.ts` (`bulkGenerateRoomQRCodes`), `src/services/room.service.ts` (`bulkUploadRooms`)
- **Root Cause:**
  - Room auto-allocation loops `for (const candidate of candidateRooms)` firing 1 query per room to `reservation_rooms`.
  - `recordPayment`, `addFolioItem`, `voidFolioItem` insert/update items then download all rows to recompute sums in JS and write back `guest_folios`.
  - `adjustStock` reads stock in JS then writes `current_stock` non-atomically (race condition under concurrent requests).
  - `checkOutReservation` performs 4 sequential queries instead of calling the atomic `process_guest_checkout` RPC reliably.
  - `bulkGenerateRoomQRCodes` executes `generateRoomQRCode()` sequentially in a `for` loop.
- **Severity:** **HIGH**
- **Recommended Solution:**
  - Replace N+1 room availability loop with a single query fetching all conflicting `room_id`s in `reservation_rooms` for the date range (`lt('check_in_date', checkOutDate).gt('check_out_date', checkInDate)`) and picking the first available candidate.
  - Add atomic PostgreSQL RPC functions in a new migration:
    - `recalculate_folio_totals` / atomic `add_folio_item_atomic`, `void_folio_item_atomic`, `record_folio_payment_atomic`
    - `adjust_inventory_stock_atomic`
    - `increment_qr_scan_count` / `increment_qr_print_count`
    - `create_reservation_atomic` or transactional room allocation with conflict guard (`btree_gist` exclusion constraint handling)
  - Batch QR code generation with `Promise.all` (concurrency-limited) + single bulk `.upsert()`.
- **Expected Performance Benefit:** Eliminates N+1 round trips, eliminates race conditions (double room allocation, lost stock updates, stale folio totals), and speeds up bulk operations by 5–10x.
- **Testing Requirements:** Test concurrent payment recording, stock adjustments, room allocation conflict handling, and checkout turnover.

### 7. Missing Composite & Partial Database Indexes
- **Affected Files:** `supabase/migrations/001` through `014`
- **Root Cause:** Existing migrations have single-column indexes (e.g., `idx_reservations_prop`, `idx_rooms_property`, `idx_payments_prop`) but lack composite/partial indexes matching actual multi-column filter + sort patterns:
  - `reservations(property_id, status, check_in_date)` and `reservations(property_id, created_at DESC)`
  - `reservations(property_id, check_out_date)` where `status = 'checked_in'`
  - `reservation_rooms(room_id, check_in_date, check_out_date) WHERE is_active = true`
  - `rooms(property_id, status)` and `rooms(property_id, room_type_id, is_active)`
  - `payments(property_id, status, created_at DESC)` and `payments(folio_id, status)`
  - `guest_folios(property_id, status, updated_at DESC)` and partial index `WHERE balance > 0`
  - `folio_items(folio_id, is_void)`
  - `expenses(property_id, expense_date DESC)` and `expenses(property_id, created_at DESC)`
  - `housekeeping_tasks(property_id, status, created_at DESC)`
  - `maintenance_requests(property_id, status, created_at DESC)`
  - `guest_orders(property_id, status, created_at DESC)`
  - `guest_service_requests(property_id, category_slug, created_at DESC)`
  - `restaurant_orders(property_id, status, created_at DESC)`
  - `guest_service_items(property_id, is_available)`
  - `inventory_items(property_id, name)` and `inventory_transactions(item_id, created_at DESC)`
  - `tenants(lower(email))` and `tenants(lower(username))` for case-insensitive `ilike` login lookups!
- **Severity:** **HIGH**
- **Recommended Solution:** Create migration `015_performance_indexes_and_rpcs.sql` with targeted composite, partial, and functional indexes (without duplicating existing single-column indexes where superseded or conflicting).
- **Expected Performance Benefit:** Converts sequential scans + external sorts into index-only / index scans as table sizes scale to 100k+ rows.
- **Testing Requirements:** Inspect query plans (`EXPLAIN ANALYZE` patterns) and validate migration SQL syntax and idempotency.

### 8. Unnecessary Admin Fallback Queries on Empty Results
- **Affected Files:** `src/services/room.service.ts` (`getRooms`), `src/services/property.service.ts` (`getProperties`), `src/services/housekeeping.service.ts` (`getHousekeepingTypes`), `src/services/maintenance.service.ts` (`getMaintenanceTypes`), `src/services/settings.service.ts` (`getPropertySettings`)
- **Root Cause:** Code checks `if (error || !data || data.length === 0)` and re-runs the query with `createAdminClient()`. For any new or empty property, every single read executes twice!
- **Severity:** **MEDIUM-HIGH**
- **Recommended Solution:** Only retry with `admin` if `error` occurred (and only when RLS/permission fallback is strictly needed after verifying tenant ownership in TypeScript). Do not re-query when `!error && data.length === 0`.
- **Expected Performance Benefit:** Halves database queries on empty datasets.
- **Testing Requirements:** Verify empty states on Rooms, Properties, Housekeeping Types, and Maintenance Types render immediately with 1 query.

### 9. Continuous Polling & Heavy Layout Overhead (`NotificationPanel`, `Header`, `Sidebar`)
- **Affected Files:** `src/components/layout/header/NotificationPanel.tsx`, `src/services/request-notifications.service.ts`, `src/components/layout/header/Header.tsx`, `src/components/layout/sidebar/Sidebar.tsx`
- **Root Cause:**
  - `NotificationPanel` polls `getRecentRequestNotifications()` every 10 seconds (`setInterval`) across all tabs, even when the tab is hidden or Realtime is connected. Each poll triggers `getTenantPropertyIds()` (`getUser()` + `tenant_users` + `properties`) + 3 sequential queries (`housekeeping_tasks`, `maintenance_requests`, `guest_orders`).
  - `getRecentRequestNotifications()` runs its 3 queries sequentially instead of `Promise.all()`.
  - `Sidebar` runs `useEffect` on every `pathname` change calling `setHoveredFlyout(null)` unnecessarily when `hoveredFlyout` is already `null`.
- **Severity:** **HIGH**
- **Recommended Solution:**
  - Parallelize `getRecentRequestNotifications()` with `Promise.all()` and optimize its tenant check.
  - In `NotificationPanel`, rely primarily on Supabase Realtime `postgres_changes` events, pause polling when `document.hidden` is true, and increase fallback polling interval to 60s (or only when Realtime channel is not `SUBSCRIBED`) to eliminate constant 10s server-action storms.
- **Expected Performance Benefit:** Cuts background server invocations and DB queries by ~85% during idle/active sessions.
- **Testing Requirements:** Verify Realtime alerts and fallback refresh still trigger notification badges and chime alerts.

### 10. Excessive `router.refresh()` & Redundant Client State Synchronization
- **Affected Files:** 34 client files including `BillingClient.tsx`, `PaymentsClient.tsx`, `FoodRequestsClient.tsx`, `MenuClient.tsx`, `TablesClient.tsx`, `RestaurantClient.tsx`, `InventoryClient.tsx`, `ExpensesClient.tsx`, `EmployeesClient.tsx`, `CorporateClient.tsx`, `RatesClient.tsx`, `AuthForm.tsx`, `ReservationForm.tsx`, `RoomForm.tsx`, `GuestForm.tsx`, `PropertyForm.tsx`
- **Root Cause:** After mutations that already return updated data or update local React state immediately, client components also call `router.refresh()`, triggering a complete Server Component re-render and full DB reload of the current route. Additionally, several client components use `useEffect(() => setState(initialProp), [initialProp])` causing double-render cycles on mount/update.
- **Severity:** **HIGH**
- **Recommended Solution:**
  - Remove `router.refresh()` where local state is already updated accurately from the server action response (e.g., `MenuClient`, `FoodRequestsClient`, `BillingClient`, `ReservationsListClient`, etc.).
  - Keep `router.push(...)` on navigation forms without trailing `router.refresh()` when target route is dynamic (`force-dynamic`) or already revalidated via `revalidatePath()`.
  - Remove redundant `useEffect` prop-to-state mirrors where `key` or direct state initialization suffices, and use `useMemo` for expensive client-side filtering/totals on large lists.
- **Expected Performance Benefit:** Eliminates full-page RSC re-fetch waterfalls after every inline CRUD button click (toggles, status changes, deletes, payments, charges).
- **Testing Requirements:** Verify every CRUD action updates the UI immediately and persists across manual browser reload.

### 11. Client-Side Bundle Size (Recharts & Heavy Modals)
- **Affected Files:** `app/(dashboard)/dashboard/page.tsx`, `src/components/charts/*.tsx`, `next.config.ts`
- **Root Cause:** Four Recharts chart components (`RevenueChart`, `OccupancyChart`, `BookingSourcesChart`, `BookingTrendsChart`) and heavy form/modal components are imported statically in initial bundles. `next.config.ts` does not explicitly configure `experimental.optimizePackageImports` for `@radix-ui/*` packages used across 16 UI primitives.
- **Severity:** **MEDIUM**
- **Recommended Solution:**
  - Lazy-load Recharts chart components via `next/dynamic` (with lightweight skeleton placeholders of identical height to prevent CLS) or wrapper client components using `dynamic(..., { ssr: false })` where appropriate.
  - Add `experimental.optimizePackageImports` in `next.config.ts` for `@radix-ui/*` packages alongside default `lucide-react` / `recharts` / `date-fns`.
- **Expected Performance Benefit:** Smaller initial JS payload and faster hydration on Dashboard and Reports pages.
- **Testing Requirements:** Production build bundle comparison (`next build`) and visual check of all 4 dashboard charts and report charts.

### 12. Missing Server-Side Pagination on Several List Modules
- **Affected Files:** `src/services/billing.service.ts` (`getFolios`, `getPayments`, `getInvoices`), `src/services/expense.service.ts` (`getExpenses`), `src/services/inventory.service.ts` (`getInventoryItems`, `getPurchaseOrders`), `src/services/restaurant.service.ts` (`getRestaurantOrders`, `getFoodRequests`), `src/services/housekeeping.service.ts` (`getHousekeepingTasks`), `src/services/maintenance.service.ts` (`getMaintenanceRequests`), `src/services/corporate.service.ts` (`getCorporateAccounts`)
- **Root Cause:** List queries fetch unbounded rows (`limit` omitted) and filter search strings in JS after downloading all records.
- **Severity:** **MEDIUM-HIGH**
- **Recommended Solution:** Add sensible default bounds / server-side search filters (`ilike` / `.or()`) and pagination options (`limit`/`offset`) while preserving backward-compatible return signatures for existing callers.
- **Expected Performance Benefit:** Prevents memory spikes and slow response times once properties accumulate thousands of folios, payments, orders, or expenses.
- **Testing Requirements:** Verify list pages, search inputs, and filters work identically with server-side filtering.

### 13. Next.js 16 Convention & Infrastructure Configuration
- **Affected Files:** `src/middleware.ts`, `src/lib/dns-init.ts`, `next.config.ts`, `app/page.tsx`, missing `vercel.json`
- **Root Cause:**
  - Next.js 16 deprecated `middleware.ts` in favor of `proxy.ts` (per `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`).
  - `app/page.tsx` is a `'use client'` page that renders a spinner and calls `router.replace('/dashboard')` in `useEffect` instead of immediate server redirect (even though `next.config.ts` also defines a redirect).
  - `src/lib/dns-init.ts` intercepts `dns.lookup` for all `*.supabase.co` requests and queries `8.8.8.8`/`1.1.1.1` even in Vercel production where platform DNS is already local and fast.
  - No `vercel.json` exists to pin Serverless Function execution region close to the Supabase database region (`qjdehcbcqlpqdarhelsw.supabase.co`). Note: Live Supabase DB region cannot be queried from the sandboxed terminal without network access; we must verify/document region inspection steps without guessing.
- **Severity:** **MEDIUM**
- **Recommended Solution:**
  - Migrate `src/middleware.ts` to `src/proxy.ts` (`export async function proxy(request: NextRequest)`) following Next.js 16 docs.
  - Convert `app/page.tsx` to a clean Server Component `redirect('/dashboard')`.
  - Guard `dns-init.ts` so custom `8.8.8.8`/`1.1.1.1` lookup overrides only activate in local non-Vercel environments (`!process.env.VERCEL`).
  - Document Vercel/Supabase region verification and `vercel.json` configuration without fabricating unverified region measurements.
- **Expected Performance Benefit:** Eliminates client hydration hop on `/`, avoids unnecessary external DNS UDP queries on Vercel, and aligns with Next.js 16 runtime.
- **Testing Requirements:** `next build`, `tsc --noEmit`, `eslint`, and route redirect verification.

---

## Baseline Build / Typecheck / Lint Findings

- Running `npx tsc --noEmit` initially flagged a stale `.next/types/validator.ts` reference to removed `app/api/webhooks/zimmerstack/route.js` (generated from an earlier build). Cleaning `.next` and regenerating types via `npx next typegen` / `next build` will be validated in Phase 8.
