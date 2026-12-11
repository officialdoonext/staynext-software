'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export interface RequestAuthContext {
  userId: string
  email?: string | null
  tenantId: string
  allowedPropertyIds: string[]
  activePropertyId: string | null
}

type AuthUserLike = {
  id: string
  email?: string | null
  user_metadata?: any
}

/**
 * Resolves the authenticated user, tenantId, and allowed property IDs in minimal round trips.
 * Strictly read-only on normal requests and never trusts client-supplied tenant IDs without DB verification.
 */
export async function resolveAuthContext(
  requestedPropertyId?: string,
  preloadedUser?: AuthUserLike | null
): Promise<RequestAuthContext | null> {
  try {
    let user = preloadedUser ?? null
    if (!user) {
      const supabase = await createClient()
      const {
        data: { user: fetchedUser },
      } = await supabase.auth.getUser()
      user = fetchedUser
    }
    if (!user) return null

    const admin = createAdminClient()
    const metaTenantId = user.user_metadata?.tenant_id as string | undefined

    // Run tenant_users lookup in parallel with speculative properties lookup when metadata has tenant_id
    const [tuRes, speculativePropsRes] = await Promise.all([
      admin
        .from('tenant_users')
        .select('tenant_id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle(),
      metaTenantId
        ? admin
            .from('properties')
            .select('id')
            .eq('tenant_id', metaTenantId)
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: null, error: null }),
    ])

    let tenantId: string | null = tuRes.data?.tenant_id ?? null

    // Fallback resolution only when tenant_users mapping is absent
    if (!tenantId && metaTenantId) {
      // Verify the tenant exists in DB rather than blindly trusting metadata
      const { data: verifiedTenant } = await admin
        .from('tenants')
        .select('id')
        .eq('id', metaTenantId)
        .maybeSingle()
      if (verifiedTenant?.id) {
        tenantId = verifiedTenant.id
      }
    }

    if (!tenantId && user.email) {
      const { data: tenant } = await admin
        .from('tenants')
        .select('id')
        .ilike('email', user.email.trim())
        .limit(1)
        .maybeSingle()
      if (tenant?.id) {
        tenantId = tenant.id
      }
    }

    if (!tenantId) {
      const { data: pu } = await admin
        .from('property_users')
        .select('properties(tenant_id)')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle()
      const propTenantId = (pu as any)?.properties?.tenant_id
      if (propTenantId) {
        tenantId = propTenantId
      }
    }

    if (!tenantId) return null

    let allowedPropertyIds: string[] = []
    if (metaTenantId && tenantId === metaTenantId && speculativePropsRes.data) {
      allowedPropertyIds = speculativePropsRes.data.map((p: any) => p.id)
    } else {
      const { data: props } = await admin
        .from('properties')
        .select('id')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: true })
      allowedPropertyIds = (props || []).map((p: any) => p.id)
    }

    const activePropertyId =
      requestedPropertyId && allowedPropertyIds.includes(requestedPropertyId)
        ? requestedPropertyId
        : allowedPropertyIds[0] || null

    return {
      userId: user.id,
      email: user.email,
      tenantId,
      allowedPropertyIds,
      activePropertyId,
    }
  } catch (err: any) {
    if (err?.digest === 'DYNAMIC_SERVER_USAGE') throw err
    console.error('resolveAuthContext error:', err)
    return null
  }
}

/**
 * Resolves the authenticated tenant ID for the current session (read-only).
 */
export async function getAuthenticatedTenantId(
  preloadedUser?: AuthUserLike | null
): Promise<string | null> {
  const ctx = await resolveAuthContext(undefined, preloadedUser)
  return ctx?.tenantId ?? null
}

/**
 * Returns all property IDs belonging strictly to the authenticated tenant.
 * Accepts optional pre-resolved tenantId to avoid redundant auth lookups.
 */
export async function getTenantPropertyIds(
  preloadedTenantId?: string | null
): Promise<string[]> {
  try {
    if (preloadedTenantId) {
      const admin = createAdminClient()
      const { data: props, error } = await admin
        .from('properties')
        .select('id')
        .eq('tenant_id', preloadedTenantId)
        .order('created_at', { ascending: true })

      if (error || !props) return []
      return props.map((p: any) => p.id)
    }

    const ctx = await resolveAuthContext()
    return ctx?.allowedPropertyIds ?? []
  } catch (err: any) {
    if (err?.digest === 'DYNAMIC_SERVER_USAGE') throw err
    console.error('getTenantPropertyIds error:', err)
    return []
  }
}

/**
 * Validates requested propertyId against the tenant's properties,
 * or returns the tenant's primary/first property.
 */
export async function getActiveTenantPropertyId(
  requestedPropertyId?: string,
  preloadedAllowedIds?: string[]
): Promise<string | null> {
  const allowedIds = preloadedAllowedIds ?? (await getTenantPropertyIds())
  if (allowedIds.length === 0) return null

  if (requestedPropertyId && allowedIds.includes(requestedPropertyId)) {
    return requestedPropertyId
  }

  return allowedIds[0] || null
}

/**
 * Verifies if a specific property belongs strictly to the authenticated tenant.
 */
export async function verifyPropertyOwnership(
  propertyId: string,
  preloadedAllowedIds?: string[]
): Promise<boolean> {
  if (!propertyId) return false
  const allowedIds = preloadedAllowedIds ?? (await getTenantPropertyIds())
  return allowedIds.includes(propertyId)
}
