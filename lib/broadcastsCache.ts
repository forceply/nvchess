import { getAllBroadcasts } from "./broadcasts";

let cachedBroadcasts: any[] | null = null;
let lastCachedAt = 0;
const CACHE_TTL_MS = 90 * 1000;

/**
 * In-memory cache for all broadcasts.
 * Avoids Next.js unstable_cache 2MB payload ceiling while keeping fast SSR access.
 */
export async function getCachedBroadcasts(): Promise<any[]> {
  const now = Date.now();
  if (cachedBroadcasts && now - lastCachedAt < CACHE_TTL_MS) {
    return cachedBroadcasts;
  }

  try {
    const data = await getAllBroadcasts(false);
    if (Array.isArray(data) && data.length > 0) {
      cachedBroadcasts = data;
      lastCachedAt = now;
    }
    return cachedBroadcasts || [];
  } catch (err) {
    if (cachedBroadcasts) return cachedBroadcasts;
    throw err;
  }
}

export function invalidateBroadcastsCache() {
  cachedBroadcasts = null;
  lastCachedAt = 0;
}
