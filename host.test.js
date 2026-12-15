import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import * as bundle from './index.js'

const install = process.env.DSH_INSTALL_DIR

test('real DSH Gateway, tool definition, and JSON storage share one bookmark store', { skip: !install }, async () => {
  const require = createRequire(join(install, 'package.json'))
  const load = name => import(pathToFileURL(require.resolve(name)).href)
  const [{ Context }, { default: Registry }, { TypertGatewayService }, storage, json, domain] = await Promise.all([
    load('@deepseek-ai/cordis'), load('@deepseek-ai/dsh-typert-registry'), load('@deepseek-ai/dsh-api-gateway'),
    load('@deepseek-ai/dsh-storage'), load('@deepseek-ai/dsh-storage-json'), load('@deepseek-ai/dsh-storage-domain'),
  ])
  const root = await mkdtemp(join(await realpath(tmpdir()), 'dsh-turn-bookmarks-test-'))
  let ctx
  async function start() {
    ctx = new Context()
    const session = { id: 'test-conversation' }
    let tool
    ctx.provide('sessions', { get: id => id === session.id ? session : undefined })
    ctx.provide('sessionProjections', { async register(unit) {
      const event = (type, turn, seq) => ({ type, data: { turn }, seq })
      const state = [event('turn/start', 2, 7), event('turn/end', 2, 9), event('turn/start', 3, 10)].reduce(unit.apply, unit.init())
      return { stateOf: () => unit.stateSchema.parse(state) }
    } })
    ctx.provide('remoteAccess', { decide: () => ({ kind: 'allow' }) })
    ctx.provide('tools', { register: definition => { tool = definition } })
    await ctx.plugin(Registry).await()
    await ctx.plugin(TypertGatewayService, {}).await()
    await ctx.plugin(storage.default ?? storage).await()
    await ctx.plugin(json, { root }).await()
    await ctx.plugin(domain.default ?? domain, { backend: 'json' }).await()
    assert.ok(ctx.storageDomain, 'storageDomain service started')
    const running = ctx.plugin(bundle)
    await running.await()
    assert.ok(ctx.turnBookmarks, `bundle did not mount: ${running.state}`)
    const call = (op, turn, owner = true) => ctx.typertGateway.invoke({
      namespace: 'turnBookmarks', method: 'change', args: { sessionId: session.id, op, ...(turn === undefined ? {} : { turn }) },
      peer: { id: 'test', ctx, principal: owner ? { kind: 'owner' } : { kind: 'guest' },
        signal: new AbortController().signal, interactions: 'none' },
    })
    return { call, runTool: (args) => tool.execute(args, { agent: { session } }) }
  }
  try {
    const first = await start()
    assert.deepEqual(await first.call('list'), { items: [] })
    const saved = { items: [{ turn: 2, seq: 7 }] }
    assert.deepEqual(await first.runTool({ action: 'add', turn: 2 }), saved)
    assert.deepEqual(await first.call('list'), saved)
    assert.deepEqual(await first.call('add', 3), { ...saved, error: 'missing-turn' })
    await assert.rejects(first.call('remove', 2, false))
    await assert.rejects(first.call('add', -1))
    assert.deepEqual(await first.call('list'), saved)
    await ctx.fiber.dispose()
    const second = await start()
    assert.deepEqual(await second.call('list'), saved)
    assert.deepEqual(await second.call('remove', 2), { items: [] })
    assert.deepEqual(await second.runTool({ action: 'list' }), { items: [] })
  } finally {
    try { await ctx?.fiber.dispose() } finally {
      assert.equal(await realpath(root), root)
      await rm(root, { recursive: true, force: true })
    }
  }
})
