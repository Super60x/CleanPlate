export const ENTITLEMENT_ID = 'Clean Plate Premium';
export const DEFAULT_REVENUECAT_PROJECT_ID = 'projeb656298';
export const ENTITLEMENT_CACHE_TTL_SECONDS = 60;
const ENTITLEMENT_ID_MAP_TTL_SECONDS = 3600;

export interface Env {
  GEMINI_API_KEY: string;
  REVENUECAT_SECRET_KEY: string;
  APP_CLIENT_TOKEN: string;
  REVENUECAT_PROJECT_ID?: string;
  CLEANPLATE_KV: KVNamespace;
}

function freeScanKey(deviceId: string): string {
  return `free_scans:${deviceId}`;
}

function entitlementCacheKey(rcAppUserId: string): string {
  return `rc_entitlement:${rcAppUserId}`;
}

function isFutureTimestamp(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const ms = value < 1_000_000_000_000 ? value * 1000 : value;
    return ms > Date.now();
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) && parsed > Date.now();
  }
  return false;
}

function matchesEntitlementName(item: Record<string, unknown>, targetId?: string): boolean {
  const candidates = [item.lookup_key, item.entitlement_id, item.identifier, item.name];
  return candidates.some(
    (value) =>
      typeof value === 'string' &&
      (value === ENTITLEMENT_ID || (targetId !== undefined && value === targetId)),
  );
}

async function resolveOpaqueEntitlementId(
  projectId: string,
  env: Env,
  fetchFn: typeof fetch,
): Promise<string | undefined> {
  const cacheKey = `rc_entitlement_id:${projectId}:${ENTITLEMENT_ID}`;
  const cachedId = await env.CLEANPLATE_KV.get(cacheKey);
  if (cachedId) {
    return cachedId;
  }

  try {
    const response = await fetchFn(
      `https://api.revenuecat.com/v2/projects/${encodeURIComponent(projectId)}/entitlements`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
      },
    );
    if (!response.ok) return undefined;

    const data = (await response.json()) as {
      items?: Array<{ id?: string; lookup_key?: string; display_name?: string }>;
    };
    const match = data.items?.find(
      (entry) => entry.lookup_key === ENTITLEMENT_ID || entry.display_name === ENTITLEMENT_ID,
    );
    if (match?.id) {
      await env.CLEANPLATE_KV.put(cacheKey, match.id, {
        expirationTtl: ENTITLEMENT_ID_MAP_TTL_SECONDS,
      });
      return match.id;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

/**
 * Checks whether the RevenueCat user currently holds an active
 * "Clean Plate Premium" entitlement via RevenueCat REST API v2
 * (also accepting v1 payload shapes), with a 60-second KV cache for active entitlements.
 */
export async function checkEntitlement(
  rcAppUserId: string,
  env: Env,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const trimmedUserId = rcAppUserId.trim();
  if (!trimmedUserId || !env.REVENUECAT_SECRET_KEY) {
    return false;
  }

  const cached = await env.CLEANPLATE_KV.get(entitlementCacheKey(trimmedUserId));
  if (cached === '1') {
    return true;
  }

  const projectId = env.REVENUECAT_PROJECT_ID?.trim() || DEFAULT_REVENUECAT_PROJECT_ID;
  const url = `https://api.revenuecat.com/v2/projects/${encodeURIComponent(projectId)}/customers/${encodeURIComponent(trimmedUserId)}`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
    });
  } catch {
    return false;
  }

  if (!response.ok) {
    return false;
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    return false;
  }

  let isActive = false;

  // RevenueCat v2 shape: { active_entitlements: { items: [...] } }
  const activeEntitlements = payload.active_entitlements as
    | { items?: Array<Record<string, unknown>> }
    | undefined;
  const items = Array.isArray(activeEntitlements?.items) ? activeEntitlements.items : [];

  if (items.length > 0) {
    const directMatch = items.some(
      (item) => matchesEntitlementName(item) && isFutureTimestamp(item.expires_at),
    );
    if (directMatch) {
      isActive = true;
    } else {
      const hasOpaqueId = items.some(
        (item) => typeof item.entitlement_id === 'string' && !item.lookup_key,
      );
      if (hasOpaqueId) {
        const resolvedId = await resolveOpaqueEntitlementId(projectId, env, fetchFn);
        if (resolvedId) {
          isActive = items.some(
            (item) =>
              matchesEntitlementName(item, resolvedId) && isFutureTimestamp(item.expires_at),
          );
        }
      }
    }
  }

  // RevenueCat v1 fallback shape: { subscriber: { entitlements: { "Clean Plate Premium": { expires_date } } } }
  if (!isActive && typeof payload.subscriber === 'object' && payload.subscriber !== null) {
    const subscriber = payload.subscriber as {
      entitlements?: Record<string, { expires_date?: string | null }>;
    };
    const v1Entitlement = subscriber.entitlements?.[ENTITLEMENT_ID];
    if (v1Entitlement && isFutureTimestamp(v1Entitlement.expires_date)) {
      isActive = true;
    }
  }

  if (isActive) {
    await env.CLEANPLATE_KV.put(entitlementCacheKey(trimmedUserId), '1', {
      expirationTtl: ENTITLEMENT_CACHE_TTL_SECONDS,
    });
  }

  return isActive;
}

/**
 * Returns true if the device still has its 1 complimentary free scan available.
 */
export async function hasFreeScanRemaining(
  deviceId: string,
  kv: KVNamespace,
): Promise<boolean> {
  const raw = await kv.get(freeScanKey(deviceId));
  if (raw === null) return true;
  const used = Number.parseInt(raw, 10);
  if (!Number.isFinite(used)) return true;
  return used < 1;
}

/**
 * Records consumption of the device's free scan in KV (`free_scans:{deviceId}`).
 */
export async function consumeFreeScan(deviceId: string, kv: KVNamespace): Promise<void> {
  const raw = await kv.get(freeScanKey(deviceId));
  const current = raw ? Number.parseInt(raw, 10) : 0;
  const next = Number.isFinite(current) ? current + 1 : 1;
  await kv.put(freeScanKey(deviceId), String(next));
}
