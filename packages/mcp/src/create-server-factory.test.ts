import { parseConfig, withoutGatewayStore } from '@djsk/discord-mcp-cli-core'
import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport } from '@modelcontextprotocol/server'
import { describe, expect, it, vi } from 'vitest'
import { createServerFactory } from './create-server-factory'
import { SettingsSchema } from './settings'

describe('createServerFactory', () => {
  it('uses the single allowed profile as the server profile', async () => {
    // The config default is a bot, but only the webhook profile may be used,
    // so the exposed tools are the webhook ones and nothing warns.
    const config = parseConfig(
      '{ "defaultProfile": "main", "profiles": { "main": { "type": "bot", "token": { "env": "T" } }, "alerts": { "type": "webhook", "url": { "env": "HOOK" } } } }',
    )
    const warn = vi.fn()
    const createServer = createServerFactory({
      settings: SettingsSchema.parse({ DISCORD_MCP_ALLOWED_PROFILES: 'alerts' }),
      config,
      env: { T: 'x', HOOK: 'https://discord.com/api/webhooks/123456789012345678/tok' },
      audit: undefined,
      warn,
      toolContext: () => withoutGatewayStore('unused'),
      transport: 'stdio',
    })
    const server = createServer()
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    await server.connect(serverTransport)
    const client = new Client({ name: 'test', version: '0.0.0' })
    await client.connect(clientTransport)
    const { tools } = await client.listTools()
    await client.close()
    const names = tools.map((tool) => tool.name)
    expect(names).toContain('discord_execute_webhook')
    expect(names).not.toContain('discord_get_current_user')
    expect(warn).not.toHaveBeenCalled()
  })
})
