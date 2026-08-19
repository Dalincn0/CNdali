/**
 * DSH Event Logger Plugin
 *
 * A hook plugin that monitors and logs Agent events.
 * Demonstrates the hook plugin pattern: intercepting events without being called by the model.
 *
 * @module dsh-event-logger
 */

import type { Context } from '@deepseek-ai/cordis'

/** Plugin name */
export const name = 'event-logger'

/** No service dependencies - this is a pure hook plugin */
export const inject: string[] = []

/** Log entry structure */
interface LogEntry {
  timestamp: string
  event: string
  data: unknown
}

/** In-memory log buffer (last 100 entries) */
const logBuffer: LogEntry[] = []
const MAX_LOG_SIZE = 100

/**
 * Add a log entry to the buffer.
 */
function log(event: string, data: unknown): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    event,
    data,
  }
  logBuffer.push(entry)
  if (logBuffer.length > MAX_LOG_SIZE) {
    logBuffer.shift()
  }
  // Also log to console for debugging
  console.log(`[DSH-Logger] ${entry.timestamp} | ${event}`, JSON.stringify(data).slice(0, 200))
}

/**
 * Plugin entry point.
 * Registers event listeners on the Cordis context.
 *
 * @param ctx - Cordis context for registering event listeners
 */
export function apply(ctx: Context): void {
  // Log tool calls
  ctx.on('tool:call', (event: any) => {
    log('tool:call', {
      tool: event.name,
      args: event.args,
      agent: event.agent?.id,
    })
  })

  // Log tool results
  ctx.on('tool:result', (event: any) => {
    log('tool:result', {
      tool: event.name,
      success: !event.error,
      error: event.error?.message,
      duration: event.duration,
    })
  })

  // Log session messages
  ctx.on('session:message', (event: any) => {
    log('session:message', {
      role: event.role,
      content: typeof event.content === 'string'
        ? event.content.slice(0, 100)
        : '[complex content]',
    })
  })

  // Log agent turns
  ctx.on('agent:turn', (event: any) => {
    log('agent:turn', {
      turn: event.turn,
      agent: event.agent?.id,
    })
  })

  // Log errors
  ctx.on('error', (event: any) => {
    log('error', {
      message: event.message,
      stack: event.stack?.slice(0, 200),
    })
  })

  log('event-logger:initialized', { maxLogSize: MAX_LOG_SIZE })
}

/**
 * Get the current log buffer (for external access).
 */
export function getLogs(): LogEntry[] {
  return [...logBuffer]
}

/**
 * Clear the log buffer.
 */
export function clearLogs(): void {
  logBuffer.length = 0
}
