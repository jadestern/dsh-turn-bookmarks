import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createBookmarks, foldBoundaries, INITIAL_BOUNDARIES, LIMIT } from './bookmarks.js'

export const inject = ['storageDomain', 'sessions', 'sessionProjections', 'typert']
const id = 'turnBookmarks'

// A linked bundle lives outside the CLI's node_modules. Resolve the running
// Web Host's packages rather than shipping a second Cordis/DSH installation.
const hostImport = (name) => {
  const anchor = process.env.DSH_INSTALL_DIR ? `${process.env.DSH_INSTALL_DIR}/package.json` : realpathSync(process.argv[1])
  return import(pathToFileURL(createRequire(anchor).resolve(name)).href)
}

export async function apply(ctx) {
  const [{ z }, { defineDomain, domainTable }, { TypertRemoteService, RemoteError }] = await Promise.all([
    hostImport('zod'), hostImport('@deepseek-ai/dsh-storage-domain'), hostImport('@deepseek-ai/dsh-typert-protocol'),
  ])
  const turnNumber = z.int().nonnegative()
  const bookmark = z.object({ turn: turnNumber, seq: turnNumber })
  const boundaries = await ctx.sessionProjections.register({
    key: 'localTurnBookmarkBoundaries', stateVersion: 1,
    stateSchema: z.object({ pending: bookmark.nullable(), completed: z.array(bookmark) }),
    init: () => INITIAL_BOUNDARIES, apply: foldBoundaries,
  })
  const domain = await ctx.storageDomain.open(defineDomain({
    name: 'turn_bookmarks', version: 1, layout: 'per-record',
    tables: { sessions: domainTable(z.array(bookmark).max(LIMIT)) },
  }))
  const store = createBookmarks(domain.table('sessions'), (sessionId, turn) => {
    const session = ctx.sessions.get(sessionId)
    if (!session) return undefined
    return boundaries.stateOf(session).completed.find((entry) => entry.turn === turn)
  })
  let closing = false
  ctx.effect(() => async () => { closing = true; await store.drain(); await domain.close() }, 'turn-bookmarks: durable store')

  const action = (sessionId, op, turn) => {
    if (closing) throw new Error('Bookmarks are shutting down.')
    return store.run(sessionId, op, turn)
  }
  class BookmarkRemote extends TypertRemoteService {
    constructor(scope) { super(scope, id) }
    change(sessionId, op, turn) {
      if (this.ctx.invocation?.peer.principal.kind !== 'owner') {
        throw new RemoteError('gateway/bad-request', 'Bookmarks are available only to the Host owner.', {})
      }
      return action(sessionId, op, turn)
    }
  }
  new BookmarkRemote(ctx)
  const parameter = (name, schema, optional = false) => ({
    name, wire: name, source: 'json', ...(optional ? { acceptsUndefined: true } : {}),
    codec: { mode: 'strict', typeSymbol: `turn-bookmarks:${name}`, create: () => schema },
  })
  ctx.typert.register({
    package: 'dsh-turn-bookmarks', face: 'host', schemas: [], model: { services: [], events: [], objects: [] },
    invocations: [{
      id: 'dsh-turn-bookmarks:change', service: id, namespace: id, method: 'change',
      invocation: { kind: 'direct' },
      parameters: [parameter('sessionId', z.string().min(1).max(200)), parameter('op', z.enum(['list', 'add', 'remove'])),
        parameter('turn', turnNumber.optional(), true)],
      result: { mode: 'src-json' },
    }],
  })

  const { defineTool, ToolArgsError } = await hostImport('@deepseek-ai/dsh-tools')
  ctx.inject(['tools'], (scope) => {
    scope.tools.register(defineTool({
      name: 'turn_bookmarks',
      description: 'List, add, or remove bookmarks in the current DSH conversation when the user asks. Returns saved turn numbers and start event sequences.',
      parameters: {
        action: { type: 'string', enum: ['list', 'add', 'remove'], required: true },
        turn: { type: 'integer', description: 'Non-negative turn number; required for add and remove.' },
      },
      output: {
        schema: { type: 'object', additionalProperties: false, properties: {
          error: { type: 'string', enum: ['missing-turn', 'limit'] },
          items: { type: 'array', required: true, items: { type: 'object', additionalProperties: false, properties: {
            turn: { type: 'integer', required: true }, seq: { type: 'integer', required: true },
          } } },
        } },
        render: (_args, result) => [{ type: 'text', text: JSON.stringify(result) }],
      },
      async execute(args, { agent }) {
        if (!agent) throw new ToolArgsError(['A Session is required.'])
        if (args.action !== 'list' && args.turn === undefined) throw new ToolArgsError(['Specify the turn number.'])
        return action(agent.session.id, args.action, args.turn)
      },
    }))
  })
}
