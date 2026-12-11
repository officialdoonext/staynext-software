import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const TENANT_ACCESS_COLUMNS = 'id, status, is_active, subscription_expires_at'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  const { pathname } = request.nextUrl
  const authPaths = ['/login', '/register', '/forgot-password', '/reset-password']
  const isAuthPath = authPaths.some((p) => pathname.startsWith(p))
  const isPublicGuestPath = pathname.startsWith('/guest')
  const isOnboardingPath = pathname.startsWith('/onboarding')

  // Public guest self-service portal does not require staff auth
  if (isPublicGuestPath) {
    return supabaseResponse
  }

  // If Supabase credentials are not configured yet
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    if (pathname === '/') {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    })

    const {
      data: { user },
    } = await supabase.auth.getUser()

    // 1. Unauthenticated requests
    if (!user) {
      if (!isAuthPath) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        return NextResponse.redirect(url)
      }
      return supabaseResponse
    }

    // 2. Authenticated user: Check tenant status & expiry in minimal round trips
    const meta = user.user_metadata || {}
    let tenantRecord: any = null

    try {
      if (meta.tenant_id) {
        const { data: t } = await supabase
          .from('tenants')
          .select(TENANT_ACCESS_COLUMNS)
          .eq('id', meta.tenant_id)
          .maybeSingle()
        if (t) tenantRecord = t
      } else {
        // Single lookup via tenant_users join first, falling back to email/username in one filter
        const { data: mapping } = await supabase
          .from('tenant_users')
          .select(`tenants(${TENANT_ACCESS_COLUMNS})`)
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle()

        const joinedTenant = Array.isArray((mapping as any)?.tenants)
          ? (mapping as any).tenants[0]
          : (mapping as any)?.tenants

        if (joinedTenant) {
          tenantRecord = joinedTenant
        } else {
          const filters: string[] = []
          if (user.email) filters.push(`email.ilike.${user.email.trim()}`)
          if (meta.username) filters.push(`username.ilike.${String(meta.username).trim()}`)
          if (filters.length > 0) {
            const { data: t } = await supabase
              .from('tenants')
              .select(TENANT_ACCESS_COLUMNS)
              .or(filters.join(','))
              .limit(1)
              .maybeSingle()
            if (t) tenantRecord = t
          }
        }
      }
    } catch {
      // Fall back to user metadata if query fails
    }

    const statusStr = String(tenantRecord?.status || meta.status || '').toLowerCase().trim()
    const rawIsActive = tenantRecord?.is_active !== undefined ? tenantRecord.is_active : meta.is_active
    const isStatusActive =
      statusStr === 'active' ||
      statusStr === 'approved' ||
      statusStr === 'trial' ||
      statusStr === 'enabled' ||
      statusStr === 'valid' ||
      statusStr === 'paid'

    const isFlagActive =
      rawIsActive === true ||
      rawIsActive === 'true' ||
      rawIsActive === 1 ||
      rawIsActive === '1'

    const isExplicitlyInactive =
      rawIsActive === false ||
      rawIsActive === 'false' ||
      rawIsActive === 0 ||
      rawIsActive === '0' ||
      statusStr === 'inactive' ||
      statusStr === 'suspended' ||
      statusStr === 'blocked' ||
      statusStr === 'cancelled' ||
      statusStr === 'expired'

    const isActive = isFlagActive || isStatusActive || (!isExplicitlyInactive && Boolean(statusStr))

    const rawExpiry =
      tenantRecord?.subscription_expires_at ||
      meta.subscription_expires_at ||
      meta.expiry_date

    let isExpired = true
    if (rawExpiry) {
      const strExpiry = String(rawExpiry).trim()
      const exp = /^\d{4}-\d{2}-\d{2}$/.test(strExpiry)
        ? new Date(`${strExpiry}T23:59:59.999Z`)
        : new Date(strExpiry)
      if (!isNaN(exp.getTime())) {
        isExpired = exp.getTime() < Date.now()
      }
    }

    const isAllowed = isActive && !isExpired

    // 3. User is inactive or subscription expired -> BLOCK SOFTWARE ACCESS!
    if (!isAllowed) {
      if (!isOnboardingPath) {
        const url = request.nextUrl.clone()
        url.pathname = '/onboarding'
        return NextResponse.redirect(url)
      }
      return supabaseResponse
    }

    // 4. User is active and valid
    if (isAuthPath || isOnboardingPath || pathname === '/') {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  } catch {
    return supabaseResponse
  }

  return supabaseResponse
}
