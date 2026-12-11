# StayNext Performance Optimization Report

**Architecture Policy:** Strict **NO CACHING** (zero Redis, zero in-memory caching, zero Next.js Data Cache / `unstable_cache` / `use cache`, zero static result caching). Every page load and API/action mutation queries live Supabase PostgreSQL data with tenant and property isolation enforced server-side.

---

## 1. Executive Summary of Implemented Changes

StayNext suffered from structural request amplification across four layers:
1. **Per-request auth & middleware fan-out:** Deprecated `middleware.ts` ran `auth.getUser()` + up to 3 sequential `tenants` queries referencing a nonexistent `expiry_date` column (causing PostgreSQL query failure on every request), followed by redundant `auth.getUser()` + tenant write-syncs inside `getServerTenantProfile()` on every Server Component render.
2. **Sequential query & N+1 explosions:** `getDashboardStats()` ran ~25 sequential HTTP round trips to Supabase; Server pages invoked 3–9 service helpers in parallel where each independently repeated `getUser()` and `tenant_users` lookups; room allocation, room bulk import, and bulk QR generation used per-row sequential loops.
3. **Heavy payloads & security scoping gaps:** Broad `SELECT *` queries transferred `guest_signature` base64 blobs and SVG QR images on list screens, while `getMenuItems()`, `getGuestServiceCatalog()`, `getHousekeepingTasks()`, `getMaintenanceRequests()`, and `report.service.ts` had missing SQL property filters or unverified property ownership.
4. **Client bundle & re-render overhead:** Synchronous Recharts imports (~150KB+ JS) blocked initial dashboard hydration; `NotificationPanel` polled 3 Admin tables every 10s even in background tabs; multiple CRUD clients ran redundant full-page `router.refresh()` calls after already updating local state.

All 8 phases have been implemented with backward-compatible service interfaces and safe TS fallbacks for newly introduced PostgreSQL RPCs.

---

## 2. Phase-by-Phase Solutions & Modified Files

### Phase 2 — Authentication & Tenant Layer
- **Next.js 16 `proxy.ts` Migration:** Replaced deprecated `src/middleware.ts` with `src/proxy.ts`, expanding negative matcher exclusions to static fonts/stylesheets/maps (`woff|woff2|ttf|otf|ico|css|map`).
- **Fixed Broken Middleware Tenant Lookup:** Updated `src/lib/supabase/middleware.ts` to select valid schema column `subscription_expires_at` (removing invalid `expiry_date` that caused all tenant lookups to fail) and consolidated tenant resolution to 1 query (`app_metadata.tenant_id` -> `tenant_users` join -> `.or()` email/username lookup).
- **Read-Only Server Profile Retrieval:** Updated `src/services/auth.server.ts` so `getServerTenantProfile(existingUser?)` performs zero database writes and uses explicit `TENANT_PROFILE_COLUMNS`; moved tenant sync writes exclusively to `signUpTenantAction` and `signInTenantAction` (`src/services/auth.service.ts`) using `Promise.allSettled`.
- **Single-Pass Auth Context (`resolveAuthContext`):** Added `resolveAuthContext(requestedPropertyId?, preloadedUser?)` in `src/services/tenant.service.ts` executing 1 `auth.getUser()` and parallel `tenant_users` + `properties` lookups, verifying cookie-supplied `propertyId` strictly against DB-owned `allowedPropertyIds`.
- **Additional Auth Round-Trip Elimination:** Passed pre-fetched `user` from `app/(dashboard)/layout.tsx` and `app/onboarding/page.tsx`; replaced client `useEffect` root redirect in `app/page.tsx` with immediate Server Component `redirect('/dashboard')`; removed redundant client `supabase.auth.getUser()` in `src/components/layout/header/PropertySelector.tsx`; gated `8.8.8.8`/`1.1.1.1` custom DNS override in `src/lib/dns-init.ts` to local development only.

### Phase 3 & Phase 5 — Database Schema, Indexes, RPCs & Dashboard Consolidation
- **Migration Created:** [`supabase/migrations/015_performance_indexes_and_rpcs.sql`](file:///C:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/supabase/migrations/015_performance_indexes_and_rpcs.sql) (detailed in [`docs/DATABASE_INDEX_OPTIMIZATION.md`](file:///C:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/docs/DATABASE_INDEX_OPTIMIZATION.md)):
  - **34 Composite, Partial, & Functional Indexes** covering `reservations`, `reservation_rooms`, `rooms`, `room_types`, `guests`, `guest_folios`, `folio_items`, `payments`, `invoices`, `expenses`, `housekeeping_tasks`, `maintenance_requests`, `guest_orders`, `guest_service_requests`, `guest_service_items`, `restaurant_orders`, `inventory_items`, `purchase_orders`, `employees`, `employee_schedules`, `foreign_guest_details`, `form_iii_reports`, and `room_qr_codes`.
  - **PostgreSQL Analytical RPCs:** `get_dashboard_summary(p_property_ids, p_today, p_month_start)`, `get_dashboard_charts(p_property_ids, p_days)`, `get_executive_report_summary(p_property_id)`.
  - **Atomic Transactional RPCs:** `allocate_first_available_room`, `add_folio_item_atomic`, `void_folio_item_atomic`, `record_folio_payment_atomic`, `adjust_inventory_stock_atomic`, `increment_qr_scan_count`, `increment_qr_print_count`.
- **Dashboard Service & Page Rewrite:** Added `getDashboardBundle()` in `src/services/dashboard.service.ts` running `get_dashboard_summary` + `get_dashboard_charts` RPCs + `getTodayArrivals`/`getTodayDepartures`/`getRecentReservations` in 1 `Promise.all` batch (with fully parallelized fallback queries if migration `015` has not yet been applied in an environment). Wired single `resolveAuthContext()` pass in `app/(dashboard)/dashboard/page.tsx`.

### Phase 4 & Phase 7 — All Backend Services, Actions & Module Loaders
- **Security & Scoping Fixes:**
  - `src/services/guest.service.ts` (`getGuestServiceCatalog`) & `src/services/restaurant.service.ts` (`getMenuItems`): enforced SQL `.eq('property_id', propertyId)` and removed fallback that returned items from other properties/tenants.
  - `src/services/housekeeping.service.ts` (`getHousekeepingTasks`) & `src/services/maintenance.service.ts` (`getMaintenanceRequests`): enforced `.in('property_id', targetPropertyIds)` on `guest_service_requests`.
  - `src/services/report.service.ts`: enforced `verifyPropertyOwnership` across `getExecutiveReport`, `getOccupancyReport`, and `getFinancialReport`, and fixed `getGuestsReport` total/VIP count queries.
  - Added property ownership scoping to `src/services/room.service.ts`, `src/services/frontdesk.service.ts`, `src/services/qr.service.ts`, `src/services/billing.service.ts`, `src/services/reservation.service.ts`, and `src/lib/actions.ts`.
- **Eliminated N+1 Loops, Empty Admin Fallbacks, & Sequential Queries:**
  - Removed empty-result `createAdminClient()` re-queries (`data.length === 0` is valid empty state; admin fallback now runs only on error) in `property.service.ts`, `room.service.ts`, `housekeeping.service.ts`, and `maintenance.service.ts`.
  - `room.service.ts` (`bulkUploadRooms`): parallelized initial lookups and replaced sequential row-by-row inserts of missing buildings, floors, and room types with 3 batched `.insert()` calls.
  - `qr.service.ts` (`bulkGenerateRoomQRCodes`): verified ownership once, generated SVG/PNG QRs in parallel, and upserted in 1 batch.
  - `reservation.service.ts` & `src/lib/actions.ts`: eliminated `guest_signature` from list/front-desk projections and replaced N+1 candidate room availability loops with `allocate_first_available_room` RPC (+ 2-query conflict set-diff fallback).
  - `guest.service.ts`: parallelized all 4 `validateGuestRoom` lookups + all 3 `getGuestServiceCatalog` queries, and removed `auth.admin.listUsers()` scan from `submitGuestServiceRequest`.
  - Added `preloadedAllowedIds` / `preloadedTenantId` / explicit column projections & parallelized queries across `billing.service.ts`, `inventory.service.ts`, `expense.service.ts`, `employee.service.ts`, `corporate.service.ts`, `rate.service.ts`, `compliance.service.ts`, `crm.service.ts`, `settings.service.ts`, `integration-settings.service.ts`, `notification-settings.service.ts`, and `request-notifications.service.ts`.
  - Updated Server Component `page.tsx` loaders across Dashboard, Reservations, Front Desk, Rooms (all 7 routes), Billing (Folios/Invoices/Payments), Inventory, Restaurant (POS/Menu/Food Requests), Expenses, Employees Schedules, Corporate Contracts, Rates, Reports, Compliance, Properties, and all 5 Settings routes to resolve auth context once and run independent service calls concurrently.

### Phase 6 — Frontend, React & Bundle Optimization
- **`next.config.ts`:** Added `experimental.optimizePackageImports` for 18 `@radix-ui/*` packages, `cmdk`, and `recharts`.
- **Lazy Chart Code Splitting:** Created `src/components/charts/LazyDashboardCharts.tsx` (`'use client'`, `next/dynamic(..., { ssr: false })` with pulse skeletons) and integrated it in `app/(dashboard)/dashboard/page.tsx`.
- **Notification Polling & Rendering:** Made `src/components/layout/header/NotificationPanel.tsx` fallback polling visibility-aware (`60s` when visible, paused when `document.hidden`, immediate sync on tab focus), persisted `readIds` hydration cleanly without cascading render warnings, and memoized unread category counts.
- **React 19 Hook & State Hygiene:** Fixed conditional `React.useMemo` call in `src/components/guest/GuestPortalClient.tsx`; replaced synchronous `useEffect` route/date state mirrors with derived state in `src/components/layout/sidebar/Sidebar.tsx` and `src/components/ui/custom-date-picker.tsx`; removed redundant `useEffect` prop mirrors and redundant `router.refresh()` calls in `FoodRequestsClient.tsx`, `MenuClient.tsx`, `BillingClient.tsx`, `InventoryClient.tsx`, and `RestaurantClient.tsx` where local state already reflects server responses.

---

## 3. Infrastructure & Vercel / Supabase Deployment Recommendations

1. **Apply Database Migration `015` (Safe, Additive & Idempotent):**
   - Review and run [`supabase/migrations/015_performance_indexes_and_rpcs.sql`](file:///C:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/supabase/migrations/015_performance_indexes_and_rpcs.sql) via Supabase SQL Editor or `supabase db push` against project `qjdehcbcqlpqdarhelsw`.
   - Keep `process_guest_checkout` (`001`) and all RPCs granted to `authenticated`/`service_role` as required by your Postgres role policies.
2. **Co-locate Vercel Serverless Functions with Supabase DB Region:**
   - **Action Required (Blocked in Offline Sandbox):** Verify your actual Supabase PostgreSQL region in **Supabase Dashboard -> Project Settings -> General (`qjdehcbcqlpqdarhelsw`)** and your Vercel Function Region in **Vercel Project Settings -> Functions**.
   - Once verified, add `vercel.json` matching your DB region (for example, `bom1` if DB is `ap-south-1`, `sin1` if DB is `ap-southeast-1`) so every SSR/Server Action hop executes in the same region (~5–15ms RTT instead of ~150–300ms cross-region RTT):
     ```json
     {
       "regions": ["<verified-region-code-matching-supabase-db>"]
     }
     ```
3. **Database Connection Pooling:**
   - The app uses Supabase PostgREST HTTPS (`@supabase/ssr` / `@supabase/supabase-js`) rather than direct TCP `pg` sockets, avoiding Vercel serverless connection exhaustion. If direct `DATABASE_URL` (`pg`/Prisma) is introduced later, always point serverless runtime traffic at the Supavisor Transaction Pooler (`port 6543`).

---

## 4. Remaining / Pre-Existing Non-Blocking Items
- **390 ESLint warnings** remain in untouched client files (predominantly unused Lucide icon imports and helper variables); **0 ESLint errors** remain anywhere in the repository.
- Live runtime telemetry (`EXPLAIN ANALYZE`, authenticated HTTP p50/p95 latencies) must be collected in your staging/production environment after deploying the build and applying migration `015`; see [`docs/PERFORMANCE_TEST_RESULTS.md`](file:///C:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/docs/PERFORMANCE_TEST_RESULTS.md).
