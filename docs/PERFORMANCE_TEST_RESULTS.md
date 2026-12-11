# StayNext Performance & Validation Test Results

**Validation Date:** 2026-12-11  
**Policy Compliance:** Strict **ZERO CACHING** (no Redis, in-memory, API, or Next.js Data Cache added).  
**Environment Note:** All local static checks, TypeScript compilation, ESLint, and Next.js 16 production build executed inside the local workspace after final edits. Because the execution sandbox has no outbound network access and no `psql`/`supabase`/`vercel` CLI credentials, live database `EXPLAIN ANALYZE` execution and live staging/production HTTP p50/p95 timings are explicitly marked as **Blocked / Not Executed in Sandbox**.

---

## 1. Automated Code Quality & Build Results (Observed After Final Edit)

| Check | Command | Outcome | Observed Metrics |
| :--- | :--- | :--- | :--- |
| Next.js Route Typegen | `npx next typegen` | **PASSED** (exit 0) | Resolved stale validator error (previously broken by deleted `app/api/webhooks/zimmerstack/route.js`). |
| TypeScript Check | `npx tsc --noEmit` | **PASSED** (exit 0) | **0 TypeScript errors** across all app routes, server actions, services, and components. |
| ESLint Check | `npm run lint` | **PASSED** (exit 0) | **0 errors** (down from 37 baseline errors including conditional React hook `GuestPortalClient.tsx:317` & `set-state-in-effect` errors); 390 unused-symbol warnings in legacy files. |
| Production Build | `npm run build` | **PASSED** (exit 0) | `Next.js 16.4.6 (Turbopack)`, `next.config.ts` 112ms (`optimizePackageImports` active), compiled in **13.9s**, TypeScript check in **15.5s**, 8/8 static pages in **979ms**, **75+ app routes** generated cleanly. |

---

## 2. Production Static Chunk Measurements (Observed in `.next/static/chunks`)

Measured immediately after `npm run build`:
- **Total emitted chunk files:** `102`
- **Total static chunk directory footprint (`.next/static/chunks`):** `3328.4 KB`
- **Largest individual chunks:** `323.8 KB` (`3dysrr_njdvnc.js`), `254.4 KB` (`2ql69-wkx30oz.js`), `223.9 KB` (`39_j1bdzreq0m.js`), `129.3 KB` (`36sdbjbij22_j.js`), `110.0 KB` (`0cz1d0mv5g_q7.js`), `94.7 KB` CSS (`04g-ec3w392os.css`), `58.5 KB` (`1dwuu4l52-uu1.js`), `56.2 KB` (`2-7xxqgsuma75.js`).
- **Dynamic Split Applied:** Dashboard Recharts components (`RevenueChart`, `OccupancyChart`, `BookingSourcesChart`, `BookingTrendsChart`) are isolated behind `src/components/charts/LazyDashboardCharts.tsx` (`ssr: false` client boundary), keeping chart rendering JS off initial SSR/page hydration.

---

## 3. Structural Query & Round-Trip Improvements (Code-Verified Before vs. After)

> Note: These counts reflect deterministic SQL/Supabase client calls inspected directly in source code; wall-clock DB latency (ms) depends on applying migration `015` and Vercel-to-Supabase network RTT.

| Workflow / Endpoint | Before (Observed in Code) | After (Observed in Code) | Primary Mechanism |
| :--- | :--- | :--- | :--- |
| Middleware Auth + Tenant Check | `auth.getUser()` + 3 failing `tenants` queries (`expiry_date` missing column) + per-asset runs | `auth.getUser()` + **1** valid `tenants`/`tenant_users` query; fonts/assets excluded in `src/proxy.ts` | Fixed schema column bug, single-query resolution, tighter negative matcher. |
| Dashboard Layout + Profile | Duplicate `auth.getUser()` + up to **3 DB writes** on every layout render | Passed pre-fetched `user`; **0 DB writes** in `getServerTenantProfile()`; sync writes moved to login/signup | Read-only profile lookup + preloaded user parameter. |
| Dashboard Initial Load (`/dashboard`) | `9` repeated auth/property lookups + ~`25+` mostly sequential queries + synchronous Recharts SSR | **1** `resolveAuthContext()` + `1` `Promise.all` batch calling **2** PostgreSQL RPCs (`get_dashboard_summary` + `get_dashboard_charts`) + 3 row queries (parallel fallback if RPC missing) + lazy Recharts | SQL aggregation RPCs + concurrent execution + zero repeated auth. |
| Reservation Creation + Auto-Allocate | Double auth resolution + **1 + N** sequential queries looping through candidate rooms | **1** `resolveAuthContext()` + **1** `allocate_first_available_room` RPC (or 2-query conflict set-diff fallback) + concurrent `reservation_rooms`/`rooms` write | Transactional RPC + `Promise.all`. |
| Room Bulk Upload (`M` rooms, `B` bldgs, `F` floors, `T` types) | `4` sequential reads + `B + F + T` sequential inserts + 1 batch room insert | `4` concurrent reads (`Promise.all`) + at most `3` batched inserts (`buildings`, `floors`, `room_types`) + `1` batch room insert | Parallel preloading + batch `.insert()`. |
| Bulk Room QR Generation (`N` rooms) | `N` sequential `verifyPropertyOwnership()` + `2N` sequential QR renders + `N` sequential upserts | **1** ownership check + concurrent `Promise.all` QR renders + **1** batch `.upsert()` | Eliminated per-room auth/DB loop. |
| Front Desk Matrix + Operations | Double auth/property calls + sequential `room_types` -> `rooms` -> `reservations` + full `*` row fetch including `guest_signature` | **1** `resolveAuthContext()` + parallel queries (`Promise.all`) + explicit column lists excluding `guest_signature` | Concurrency + trimmed wire payloads. |
| Notifications Background Poll | `3` sequential admin queries every **10s** regardless of tab visibility | `3` concurrent admin queries (`Promise.all`) every **60s** only when `!document.hidden` + Realtime channel | 6x lower idle polling volume + instant tab-focus refresh. |
| Client CRUD Post-Mutation (`Billing`, `Menu`, `Food Requests`, `Inventory`, `Restaurant POS`) | Server mutation + local state fetch + full-page `router.refresh()` RSC re-render | Server mutation + targeted state update (redundant `router.refresh()` removed) | Eliminated unnecessary full-page server re-renders. |

---

## 4. Functional & Runtime Verification Status

### Verified Statically / Build-Time
- All routes across Auth, Onboarding, Dashboard, Reservations, Front Desk, Rooms, QR Portal, Billing/Payments/Invoices, Housekeeping, Maintenance, Inventory, Restaurant POS, Expenses, Employees, Corporate, Rates, Reports, Compliance, Properties, and Settings compile and render cleanly through Next.js 16 typegen, TypeScript, ESLint, and production build.
- Security fixes verified in code: SQL property scoping in `getMenuItems()`, `getGuestServiceCatalog()`, `getHousekeepingTasks()`, `getMaintenanceRequests()`; `verifyPropertyOwnership()` added to `report.service.ts` (`getExecutiveReport`, `getOccupancyReport`, `getFinancialReport`), `bulkGenerateRoomQRCodes`, `room.service.ts` updates/deletes, `frontdesk.service.ts`, and `src/lib/actions.ts`.

### Blocked in Sandbox (Recommended Live Post-Deploy Verification Checklist)
Because the local workspace sandbox blocks external network connections and lacks authenticated live DB credentials/test browser session:
1. **Apply Migration `015`:** Run [`supabase/migrations/015_performance_indexes_and_rpcs.sql`](file:///C:/Users/Arumulla%20SivaKrishna/Desktop/Doonext/Stay%20Next/staynext-software/supabase/migrations/015_performance_indexes_and_rpcs.sql) on staging/production Supabase.
2. **Run `EXPLAIN ANALYZE`:** Verify `Index Scan` / `Bitmap Index Scan` usage on `reservations`, `rooms`, `payments`, `guest_folios`, `housekeeping_tasks`, and `get_dashboard_summary` / `get_dashboard_charts`.
3. **Measure Live Latency & E2E Flows:** Test login, property switching, reservation creation + room allocation, check-in, checkout (`process_guest_checkout`), folio charge/payment/void, QR guest scan + food order acceptance, housekeeping completion -> room readiness, and capture p50/p95 API & TTFB metrics in production/staging logs.
4. **Co-locate Vercel & Supabase Regions:** Confirm matching regions (`bom1`/`sin1`/etc.) and add `vercel.json`.
