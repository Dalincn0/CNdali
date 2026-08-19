/**
 * DSH Smart Memory Plugin
 *
 * A practical memory plugin that provides:
 * - Persistent knowledge storage (Markdown-based)
 * - Semantic keyword search for recall
 * - Category-based organization
 * - Cross-session memory persistence
 *
 * @module dsh-smart-memory
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import * as fs from 'node:fs'
import * as path from 'node:path'

/** Plugin name */
export const name = 'smart-memory'

/** Dependencies */
export const inject = ['tools']

/** Memory entry structure */
interface MemoryEntry {
  id: string
  content: string
  category: string
  tags: string[]
  createdAt: string
  updatedAt: string
  importance: number // 1-5
}

/** Memory store */
interface MemoryStore {
  entries: MemoryEntry[]
  lastUpdated: string
}

/** Default data directory */
const DEFAULT_DATA_DIR = path.join(process.cwd(), 'data', 'memory')

/**
 * Smart Memory class - handles storage and retrieval.
 */
class SmartMemory {
  private store: MemoryStore = { entries: [], lastUpdated: '' }
  private dataDir: string
  private dataFile: string

  constructor(dataDir: string = DEFAULT_DATA_DIR) {
    this.dataDir = dataDir
    this.dataFile = path.join(dataDir, 'memories.json')
    this.load()
  }

  /** Load memories from disk */
  private load(): void {
    try {
      if (fs.existsSync(this.dataFile)) {
        const data = fs.readFileSync(this.dataFile, 'utf-8')
        this.store = JSON.parse(data)
      }
    } catch (error) {
      console.error('[SmartMemory] Failed to load:', error)
      this.store = { entries: [], lastUpdated: '' }
    }
  }

  /** Save memories to disk */
  private save(): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true })
      }
      this.store.lastUpdated = new Date().toISOString()
      fs.writeFileSync(this.dataFile, JSON.stringify(this.store, null, 2))
    } catch (error) {
      console.error('[SmartMemory] Failed to save:', error)
    }
  }

  /** Add a new memory */
  add(content: string, category: string = 'general', tags: string[] = [], importance: number = 3): MemoryEntry {
    const entry: MemoryEntry = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      content: content.trim(),
      category,
      tags,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      importance: Math.max(1, Math.min(5, importance)),
    }
    this.store.entries.push(entry)
    this.save()
    return entry
  }

  /** Update an existing memory */
  update(id: string, updates: Partial<Pick<MemoryEntry, 'content' | 'category' | 'tags' | 'importance'>>): MemoryEntry | null {
    const entry = this.store.entries.find(e => e.id === id)
    if (!entry) return null

    if (updates.content !== undefined) entry.content = updates.content.trim()
    if (updates.category !== undefined) entry.category = updates.category
    if (updates.tags !== undefined) entry.tags = updates.tags
    if (updates.importance !== undefined) entry.importance = Math.max(1, Math.min(5, updates.importance))
    entry.updatedAt = new Date().toISOString()

    this.save()
    return entry
  }

  /** Delete a memory */
  delete(id: string): boolean {
    const index = this.store.entries.findIndex(e => e.id === id)
    if (index === -1) return false
    this.store.entries.splice(index, 1)
    this.save()
    return true
  }

  /** Search memories by keyword (simple TF-IDF-like scoring) */
  search(query: string, limit: number = 5): MemoryEntry[] {
    const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 1)
    if (keywords.length === 0) return []

    // Score each entry
    const scored = this.store.entries.map(entry => {
      const text = `${entry.content} ${entry.category} ${entry.tags.join(' ')}`.toLowerCase()
      let score = 0

      for (const keyword of keywords) {
        // Exact match in content
        if (text.includes(keyword)) {
          score += 10
        }
        // Partial match
        if (entry.content.toLowerCase().includes(keyword)) {
          score += 5
        }
        // Tag match
        if (entry.tags.some(t => t.toLowerCase().includes(keyword))) {
          score += 3
        }
        // Category match
        if (entry.category.toLowerCase().includes(keyword)) {
          score += 2
        }
      }

      // Boost by importance
      score *= (entry.importance / 3)

      return { entry, score }
    })

    // Sort by score and return top results
    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.entry)
  }

  /** List memories by category */
  listByCategory(category: string): MemoryEntry[] {
    return this.store.entries.filter(e => e.category === category)
  }

  /** List all categories */
  listCategories(): string[] {
    const categories = new Set(this.store.entries.map(e => e.category))
    return Array.from(categories).sort()
  }

  /** Get statistics */
  stats(): {
    total: number
    byCategory: Record<string, number>
    byImportance: Record<number, number>
  } {
    const byCategory: Record<string, number> = {}
    const byImportance: Record<number, number> = {}

    for (const entry of this.store.entries) {
      byCategory[entry.category] = (byCategory[entry.category] || 0) + 1
      byImportance[entry.importance] = (byImportance[entry.importance] || 0) + 1
    }

    return {
      total: this.store.entries.length,
      byCategory,
      byImportance,
    }
  }
}

/**
 * Plugin entry point.
 *
 * @param ctx - Cordis context
 */
export function apply(ctx: Context): void {
  const memory = new SmartMemory()

  // Tool: Add memory
  ctx.tools.register(defineTool({
    name: 'memory_add',
    description: 'Store a new piece of knowledge in long-term memory. Use this to remember important information, facts, preferences, or decisions.',
    parameters: {
      content: {
        type: 'string',
        required: true,
        description: 'The knowledge or information to remember',
      },
      category: {
        type: 'string',
        required: false,
        description: 'Category for organization (default: "general"). Examples: "technical", "preference", "decision", "fact"',
      },
      tags: {
        type: 'array',
        required: false,
        description: 'Tags for easier searching',
        items: { type: 'string' },
      },
      importance: {
        type: 'integer',
        required: false,
        description: 'Importance level 1-5 (default: 3). 1=trivial, 5=critical',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string', required: true },
          message: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.message,
      }],
    },
    async execute(args) {
      const entry = memory.add(
        args.content,
        args.category || 'general',
        args.tags || [],
        args.importance || 3,
      )
      return {
        id: entry.id,
        message: `✅ Memory saved: "${entry.content.slice(0, 50)}..." (category: ${entry.category}, importance: ${entry.importance}/5)`,
      }
    },
  }))

  // Tool: Search memory
  ctx.tools.register(defineTool({
    name: 'memory_search',
    description: 'Search long-term memory for relevant knowledge. Use this to recall previously stored information.',
    parameters: {
      query: {
        type: 'string',
        required: true,
        description: 'Search query to find relevant memories',
      },
      limit: {
        type: 'integer',
        required: false,
        description: 'Maximum number of results (default: 5)',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          results: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', required: true },
                content: { type: 'string', required: true },
                category: { type: 'string', required: true },
                importance: { type: 'integer', required: true },
              },
            },
          },
          count: { type: 'integer', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.results.length > 0
          ? `Found ${value.count} memories:\n${value.results.map(r => `- [${r.category}] ${r.content.slice(0, 80)}... (importance: ${r.importance}/5)`).join('\n')}`
          : 'No matching memories found.',
      }],
    },
    async execute(args) {
      const results = memory.search(args.query, args.limit || 5)
      return {
        results: results.map(r => ({
          id: r.id,
          content: r.content,
          category: r.category,
          importance: r.importance,
        })),
        count: results.length,
      }
    },
  }))

  // Tool: List categories
  ctx.tools.register(defineTool({
    name: 'memory_categories',
    description: 'List all memory categories and their counts.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        properties: {
          categories: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', required: true },
                count: { type: 'integer', required: true },
              },
            },
          },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.categories.length > 0
          ? `Memory categories:\n${value.categories.map(c => `- ${c.name}: ${c.count} entries`).join('\n')}`
          : 'No categories yet. Start by adding some memories!',
      }],
    },
    async execute() {
      const stats = memory.stats()
      return {
        categories: Object.entries(stats.byCategory).map(([name, count]) => ({
          name,
          count,
        })),
      }
    },
  }))

  // Tool: Get stats
  ctx.tools.register(defineTool({
    name: 'memory_stats',
    description: 'Get statistics about the memory store.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        properties: {
          total: { type: 'integer', required: true },
          byImportance: {
            type: 'object',
            required: true,
          },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `Memory stats: ${value.total} total entries\nBy importance: ${JSON.stringify(value.byImportance)}`,
      }],
    },
    async execute() {
      return memory.stats()
    },
  }))

  console.log('[SmartMemory] Initialized with 4 tools: memory_add, memory_search, memory_categories, memory_stats')
}
