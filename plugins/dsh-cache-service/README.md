# DSH Cache Service Plugin

A service plugin for DeepSeek Harness that provides shared caching capability.

## Features

- In-memory cache with TTL support
- Key-value storage
- Automatic expiration cleanup
- Cache statistics (hits/misses/hit rate)
- Type-safe get/set operations

## Installation

```bash
dsh plugin add /path/to/dsh-cache-service
```

## Usage

Other plugins can depend on this service:

```typescript
import type { Context } from '@deepseek-ai/cordis'

export const name = 'my-plugin'
export const inject = ['cache'] // Depend on cache service

export function apply(ctx: Context): void {
  // Use the cache
  ctx.cache.set('user:123', { name: 'Alice' }, 3600) // TTL: 1 hour
  const user = ctx.cache.get('user:123')
}
```

## API

```typescript
interface CacheService {
  get<T>(key: string): T | undefined
  set<T>(key: string, value: T, ttlSeconds?: number): void
  has(key: string): boolean
  delete(key: string): boolean
  clear(): void
  stats(): { size: number; hits: number; misses: number; hitRate: number }
}
```

## License

MIT
