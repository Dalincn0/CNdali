/**
 * DSH Greet Tool Plugin
 *
 * A simple example plugin that adds a greeting tool to DeepSeek Harness.
 * Demonstrates the basic plugin structure: name, inject, apply.
 *
 * @module dsh-greet-tool
 */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

/** Plugin name - must be unique */
export const name = 'greet-tool'

/** Dependencies - this plugin needs the tools service */
export const inject = ['tools']

/**
 * Plugin entry point.
 * Called by Cordis when the plugin is loaded.
 *
 * @param ctx - Cordis context for registering services and tools
 */
export function apply(ctx: Context): void {
  // Register the greet tool
  ctx.tools.register(defineTool({
    name: 'greet',
    description: 'Greet someone by name with a personalized message.',
    parameters: {
      name: {
        type: 'string',
        required: true,
        description: 'The name of the person to greet',
      },
      language: {
        type: 'string',
        required: false,
        description: 'Language for the greeting (default: English). Options: en, zh, ja, ko, es, fr',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          greeting: { type: 'string', required: true },
          timestamp: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.greeting,
      }],
    },
    async execute(args) {
      const name = args.name.trim()
      const language = (args.language || 'en').toLowerCase()

      // Language-specific greetings
      const greetings: Record<string, string> = {
        en: `Hello, ${name}! Welcome to DeepSeek Harness.`,
        zh: `你好，${name}！欢迎使用 DeepSeek Harness。`,
        ja: `こんにちは、${name}！DeepSeek Harness へようこそ。`,
        ko: `안녕하세요, ${name}! DeepSeek Harness에 오신 것을 환영합니다.`,
        es: `¡Hola, ${name}! Bienvenido a DeepSeek Harness.`,
        fr: `Bonjour, ${name} ! Bienvenue dans DeepSeek Harness.`,
      }

      const greeting = greetings[language] || greetings.en
      const timestamp = new Date().toISOString()

      return {
        greeting,
        timestamp,
      }
    },
  }))

  // Register a second tool: time-based greeting
  ctx.tools.register(defineTool({
    name: 'greet_time',
    description: 'Greet someone based on the current time of day.',
    parameters: {
      name: {
        type: 'string',
        required: true,
        description: 'The name of the person to greet',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          greeting: { type: 'string', required: true },
          timeOfDay: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.greeting,
      }],
    },
    async execute(args) {
      const name = args.name.trim()
      const hour = new Date().getHours()

      let timeOfDay: string
      let greeting: string

      if (hour >= 5 && hour < 12) {
        timeOfDay = 'morning'
        greeting = `Good morning, ${name}! Hope you're ready for a productive day.`
      } else if (hour >= 12 && hour < 17) {
        timeOfDay = 'afternoon'
        greeting = `Good afternoon, ${name}! How can I help you today?`
      } else if (hour >= 17 && hour < 21) {
        timeOfDay = 'evening'
        greeting = `Good evening, ${name}! What would you like to work on?`
      } else {
        timeOfDay = 'night'
        greeting = `Working late, ${name}? Let me know if you need any help.`
      }

      return {
        greeting,
        timeOfDay,
      }
    },
  }))
}
