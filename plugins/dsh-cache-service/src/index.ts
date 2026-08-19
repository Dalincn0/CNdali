/**
 * DSH Cache Service Plugin
 *
 * A service plugin that provides shared caching capability.
 * Other plugins can depend on this service via inject: ['cache'].
 *
 * @module dsh-cache-service
 */

import type { Context } from '@deepseek-ai/cordis'

/** Plugin name */
export const name = 'cache-service'

/** No dependencies - this is a root service */
export const inject: string[] = []

/** Cache entry structure */
interface CacheEntry<T = unknown> {
  value: T
  expiresAt: number
  hits: number
}

/** Cache service interface */
export interface CacheService {
  /** Get a value from cache */
  get<T = unknown>(key: string): T | undefined

  /** Set a value in cache with optional TTL (in seconds) */
  set<T = unknown>(key: string, value: T, ttlSeconds?: number): void

  /** Check if a key exists and is not expired */
  has(key: string): boolean

  /** Delete a key from cache */
  delete(key: string): boolean

  /** Clear all cache entries */
  clear(): void

  /** Get cache statistics */
  stats(): {
    size: number
    hits: number
    misses: number
    hitRate: number
  }
}

/**
 * Create a cache service instance.
 */
function createCacheService(): CacheService {
  const store = new Map<string, CacheEntry>()
  let totalHits = 0
  let totalMisses = 0

  // Clean expired entries periodically
  const cleanup = () => {
    const now = Date.now()
    for (const [key, entry] of store) {
      if (entry.expiresAt <= now) {
        store.delete(key)
      }
    }
  }

  // Run cleanup every 60 seconds
  setInterval(cleanup, 60_000)

  return {
    get<T = unknown>(key: string): T | undefined {
      cleanup()
      const entry = store.get(key)
      if (!entry) {
        totalMisses++
        return undefined
      }
      if (entry.expiresAt <= Date.now()) {
        store.delete(key)
        totalMisses++
        return undefined
      }
      entry.hits++
      totalHits++
      return entry.value as T
    },

    set<T = unknown>(key: string, value: T, ttlSeconds?: number): void {
      const expiresAt = ttlSeconds
        ? Date.now() + ttlSeconds * 1000
        : Date.now() + 3600_000 // Default 1 hour
      store.set(key, {
        value,
        expiresAt,
        hits: 0,
      })
    },

    has(key: string): boolean {
      cleanup()
      const entry = store.get(key)
      if (!entry) return false
      if (entry.expiresAt <= Date.now()) {
        store.delete(key)
        return false
      }
      return true
    },

    delete(key: string): boolean {
      return store.delete(key)
    },

    clear(): void {
      store.clear()
      totalHits = 0
      totalMisses = 0
    },

    stats() {
      cleanup()
      const total = totalHits + totalMisses
      return {
        size: store.size,
        hits: totalHits,
        misses: totalMisses,
        hitRate: total > 0 ? totalHits / total : 0,
      }
    },
  }
}

/**
 * Plugin entry point.
 * Provides the cache service to the Cordis context.
 *
 * @param ctx - Cordis context for providing services
 */
export function apply(ctx: Context): void {
  const cache = createCacheService()

  // Provide the cache service
  ctx.provide('cache', cache)

  console.log('[CacheService] Initialized with in-memory store')
}
