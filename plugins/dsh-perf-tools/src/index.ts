/**
 * DSH Performance Tools Plugin
 *
 * Provides tools for monitoring and optimizing Agent performance:
 * - Token usage tracking
 * - Tool call timing
 * - Reasoning effort optimization
 * - Context window management
 *
 * @module dsh-perf-tools
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

/** Plugin name */
export const name = 'perf-tools'

/** Dependencies */
export const inject = ['tools']

/** Performance metrics store */
interface PerfMetrics {
  toolCalls: Array<{
    name: string
    duration: number
    timestamp: string
    success: boolean
  }>
  tokenUsage: {
    prompt: number
    completion: number
    total: number
  }
  sessionStart: string
}

const metrics: PerfMetrics = {
  toolCalls: [],
  tokenUsage: { prompt: 0, completion: 0, total: 0 },
  sessionStart: new Date().toISOString(),
}

/**
 * Plugin entry point.
 *
 * @param ctx - Cordis context
 */
export function apply(ctx: Context): void {

/** Monitor tool calls for timing */
ctx.on('tool:call', (event: any) => {
  const start = Date.now()
  const originalExecute = event.execute

  // Wrap execute to measure timing
  if (typeof originalExecute === 'function') {
    event.execute = async (...args: any[]) => {
      const result = await originalExecute(...args)
      const duration = Date.now() - start

      metrics.toolCalls.push({
        name: event.name || 'unknown',
        duration,
        timestamp: new Date().toISOString(),
        success: true,
      })

      return result
    }
  }
})

/** Tool: Get performance stats */
ctx.tools.register(defineTool({
  name: 'perf_stats',
  description: 'Get performance statistics for the current session.',
  parameters: {},
  output: {
    schema: {
      type: 'object',
      properties: {
        sessionDuration: { type: 'string', required: true },
        totalToolCalls: { type: 'integer', required: true },
        avgToolDuration: { type: 'number', required: true },
        slowestTool: { type: 'string', required: true },
        fastestTool: { type: 'string', required: true },
      },
    },
    render: (_args, value) => [{
      type: 'text',
      text: [
        `📊 Performance Stats:`,
        `Session duration: ${value.sessionDuration}`,
        `Total tool calls: ${value.totalToolCalls}`,
        `Avg tool duration: ${value.avgToolDuration.toFixed(0)}ms`,
        `Slowest: ${value.slowestTool}`,
        `Fastest: ${value.fastestTool}`,
      ].join('\n'),
    }],
  },
  async execute() {
    const calls = metrics.toolCalls
    const total = calls.length
    const avgDuration = total > 0
      ? calls.reduce((sum, c) => sum + c.duration, 0) / total
      : 0

    // Find slowest and fastest
    let slowest = { name: 'none', duration: 0 }
    let fastest = { name: 'none', duration: Infinity }

    for (const call of calls) {
      if (call.duration > slowest.duration) {
        slowest = { name: call.name, duration: call.duration }
      }
      if (call.duration < fastest.duration) {
        fastest = { name: call.name, duration: call.duration }
      }
    }

    // Session duration
    const sessionMs = Date.now() - new Date(metrics.sessionStart).getTime()
    const sessionMin = Math.floor(sessionMs / 60000)
    const sessionSec = Math.floor((sessionMs % 60000) / 1000)

    return {
      sessionDuration: `${sessionMin}m ${sessionSec}s`,
      totalToolCalls: total,
      avgToolDuration: avgDuration,
      slowestTool: total > 0 ? `${slowest.name} (${slowest.duration}ms)` : 'none',
      fastestTool: total > 0 ? `${fastest.name} (${fastest.duration}ms)` : 'none',
    }
  },
}))

/** Tool: Analyze tool usage patterns */
ctx.tools.register(defineTool({
  name: 'perf_tool_analysis',
  description: 'Analyze tool usage patterns to identify optimization opportunities.',
  parameters: {},
  output: {
    schema: {
      type: 'object',
      properties: {
        toolStats: {
          type: 'array',
          required: true,
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', required: true },
              calls: { type: 'integer', required: true },
              avgDuration: { type: 'number', required: true },
              totalDuration: { type: 'number', required: true },
            },
          },
        },
        recommendations: {
          type: 'array',
          required: true,
          items: { type: 'string' },
        },
      },
    },
    render: (_args, value) => [{
      type: 'text',
      text: [
        `🔍 Tool Analysis:`,
        '',
        ...value.toolStats.map(t =>
          `- ${t.name}: ${t.calls} calls, avg ${t.avgDuration.toFixed(0)}ms, total ${t.totalDuration}ms`
        ),
        '',
        '💡 Recommendations:',
        ...value.recommendations.map(r => `- ${r}`),
      ].join('\n'),
    }],
  },
  async execute() {
    // Group by tool name
    const byTool = new Map<string, { calls: number; totalDuration: number }>()
    for (const call of metrics.toolCalls) {
      const existing = byTool.get(call.name) || { calls: 0, totalDuration: 0 }
      existing.calls++
      existing.totalDuration += call.duration
      byTool.set(call.name, existing)
    }

    // Convert to array and sort by total duration
    const toolStats = Array.from(byTool.entries())
      .map(([name, stats]) => ({
        name,
        calls: stats.calls,
        avgDuration: stats.totalDuration / stats.calls,
        totalDuration: stats.totalDuration,
      }))
      .sort((a, b) => b.totalDuration - a.totalDuration)

    // Generate recommendations
    const recommendations: string[] = []

    if (toolStats.length === 0) {
      recommendations.push('No tool calls recorded yet. Use some tools to see analysis.')
    } else {
      // Check for slow tools
      const slowTools = toolStats.filter(t => t.avgDuration > 5000)
      if (slowTools.length > 0) {
        recommendations.push(
          `Consider caching results for slow tools: ${slowTools.map(t => t.name).join(', ')}`
        )
      }

      // Check for frequently called tools
      const frequentTools = toolStats.filter(t => t.calls > 10)
      if (frequentTools.length > 0) {
        recommendations.push(
          `Frequently called tools (${frequentTools.map(t => `${t.name}(${t.calls})`).join(', ')}): Consider batching or pre-fetching.`
        )
      }

      // General advice
      if (toolStats.length > 5) {
        recommendations.push('Many different tools used. Consider disabling unused tools to reduce token usage.')
      }
    }

    return { toolStats, recommendations }
  },
}))

/** Tool: Estimate token usage */
ctx.tools.register(defineTool({
  name: 'perf_token_estimate',
  description: 'Estimate token usage for the current context.',
  parameters: {},
  output: {
    schema: {
      type: 'object',
      properties: {
        estimatedTokens: { type: 'integer', required: true },
        contextWindowUsed: { type: 'string', required: true },
        recommendation: { type: 'string', required: true },
      },
    },
    render: (_args, value) => [{
      type: 'text',
      text: [
        `📝 Token Estimate:`,
        `Estimated tokens: ~${value.estimatedTokens}`,
        `Context window used: ${value.contextWindowUsed}`,
        `Recommendation: ${value.recommendation}`,
      ].join('\n'),
    }],
  },
  async execute() {
    // Rough estimation: 1 token ≈ 4 characters for English, ≈ 2 characters for Chinese
    // This is a simplified estimate
    const sessionMs = Date.now() - new Date(metrics.sessionStart).getTime()
    const sessionMin = sessionMs / 60000

    // Estimate based on session duration and tool calls
    const baseTokens = Math.floor(sessionMin * 100) // ~100 tokens per minute of active use
    const toolTokens = metrics.toolCalls.length * 50 // ~50 tokens per tool call result
    const estimatedTokens = baseTokens + toolTokens

    // Context window usage (assuming 128K window for V4)
    const contextWindow = 128_000
    const usagePercent = (estimatedTokens / contextWindow * 100).toFixed(1)

    let recommendation: string
    if (estimatedTokens > contextWindow * 0.8) {
      recommendation = '⚠️ Context window nearly full. Consider starting a new session or compacting context.'
    } else if (estimatedTokens > contextWindow * 0.5) {
      recommendation = '📊 Context window half full. Monitor usage and consider cleanup.'
    } else {
      recommendation = '✅ Context window usage is healthy.'
    }

    return {
      estimatedTokens,
      contextWindowUsed: `${usagePercent}%`,
      recommendation,
    }
  },
}))

console.log('[PerfTools] Initialized with 3 tools: perf_stats, perf_tool_analysis, perf_token_estimate')
}
