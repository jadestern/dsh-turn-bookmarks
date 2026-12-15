import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

/** Minimal browser globals the bundle touches at load time. */
let loads = 0
async function loadBundle() {
  let registration
  globalThis.window = {
    __ModuleLoader__: { load: (value) => { registration = value } },
    addEventListener() {}, removeEventListener() {},
  }
  globalThis.document = {
    head: { append() {} },
    createElement: () => ({ textContent: '', remove() {} }),
    documentElement: { clientWidth: 1200 },
    addEventListener() {}, removeEventListener() {},
  }
  // A fresh query keeps each import a new module evaluation.
  await import(`./client.js?load=${++loads}`)
  assert.equal(registration.id, '@local/dsh-turn-bookmarks')
  const hooks = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    Fragment: 'Fragment',
  }
  for (const name of ['useState', 'useRef', 'useLayoutEffect', 'useEffect', 'useCallback', 'useId', 'useSyncExternalStore']) {
    hooks[name] = () => undefined
  }
  return { registration, react: hooks }
}

test('client bundle registers the footer, action-row, and list slots', async () => {
  const { registration, react } = await loadBundle()
  const plugin = registration.factory((name) => {
    assert.equal(name, 'react')
    return react
  })
  const registered = []
  const ctx = {
    effect: (fn) => { fn(); return () => {} },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { registered.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => ({ ok: true, value: { items: [] } }) } },
  }
  plugin.apply(ctx)
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'sessions', 'connection'])
  assert.deepEqual(registered.map(entry => [entry.options.name, entry.options.order]), [
    ['conversation.chat.turnTail', 25],
    ['conversation.chat.assistant-actions', 20],
    ['conversation.composer.dock', 25],
    ['shell.overlay', 40],
  ])
  for (const entry of registered) {
    assert.equal(entry.options.id, 'local-turn-bookmarks')
    assert.equal(entry.options.locale, 'local-turn-bookmarks')
    assert.equal(typeof entry.component, 'function')
  }
})

test('the session surface publishes bookmark state and message bindings', async () => {
  const { registration, react } = await loadBundle()
  const plugin = registration.factory(() => react)
  let reply = { items: [{ turn: 2, seq: 7 }] }
  const entries = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { entries.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => ({ ok: true, value: { items: reply.items } }) } },
  }
  plugin.apply(ctx)
  const tail = entries.find(entry => entry.options.name === 'conversation.chat.turnTail')
  const injected = tail.options.inject('session-1')
  const surface = injected.surface
  assert.ok(surface, 'session surface is exposed to slot entries')

  let notifications = 0
  const stop = surface.subscribe(() => { notifications++ })
  assert.deepEqual(await surface.change('list'), null)
  assert.deepEqual(surface.snapshot().items, reply.items)
  assert.equal(notifications > 0, true)

  const messageNotices = []
  const stopMessage = surface.subscribeMessage('message-9', () => messageNotices.push('changed'))
  assert.equal(surface.messageTurn('message-9'), undefined)
  const unbind = surface.bindMessage('message-9', 2)
  assert.equal(surface.messageTurn('message-9'), 2)
  assert.deepEqual(messageNotices, ['changed'])
  unbind()
  assert.equal(surface.messageTurn('message-9'), undefined)
  assert.deepEqual(messageNotices, ['changed', 'changed'])
  stopMessage()

  reply = { items: [] }
  assert.deepEqual(await surface.change('remove', 2), null)
  assert.deepEqual(surface.snapshot().items, [])
  stop()
})

test('a landed jump top-aligns the Turn and requests a whole-turn highlight', async () => {
  const { registration, react } = await loadBundle()
  const plugin = registration.factory(() => react)
  const entries = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { entries.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => ({ ok: true, value: { items: [] } }) } },
  }
  plugin.apply(ctx)
  const surface = entries.find(entry => entry.options.name === 'conversation.chat.turnTail').options.inject('session-1').surface

  const makeNode = (box) => {
    const classes = new Set()
    const node = {
      isConnected: true,
      offsetWidth: 0,
      classList: {
        add: (name) => { classes.add(name) },
        remove: (name) => { classes.delete(name) },
        contains: (name) => classes.has(name),
      },
      getClientRects: () => [{}],
      getBoundingClientRect: () => box,
      focus(options) { node.focused = options },
      scrollIntoView(options) { node.scrolled = options },
      closest: () => null,
    }
    return node
  }
  const scroller = { scrollTop: 0, getBoundingClientRect: () => ({ top: 0, height: 600 }) }
  const rows = [
    makeNode({ top: 200, bottom: 240, height: 40, left: 10, x: 10 }),
    makeNode({ top: 300, bottom: 340, height: 40, left: 10, x: 10 }),
  ]
  const root = {
    querySelectorAll: (selector) => selector === '[data-chat-turn="2"]' ? rows : [],
    querySelector: (selector) => selector === '[data-conversation-scroll]' ? scroller : null,
  }
  const footer = makeNode({ top: 0, bottom: 0, height: 0, left: 0, x: 0 })
  const button = makeNode({ top: 0, bottom: 0, height: 0, left: 10, x: 10 })
  button.closest = (selector) => selector === '[data-conversation-session]' ? root : selector === '[data-turn-tail]' ? footer : null
  surface.anchor(2, button)

  const requests = []
  const stop = plugin.flashBus.subscribe(() => requests.push(plugin.flashBus.snapshot()))
  assert.equal(await surface.jump({ turn: 2, seq: 7 }, { x: 10 }, new AbortController().signal), true)
  stop()
  assert.equal(scroller.scrollTop, 184, 'the Turn start sits 16px below the viewport top')
  assert.deepEqual(button.focused, { preventScroll: true })
  assert.equal(button.scrolled, undefined, 'the answer footer no longer centers the view')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].turn, 2)
  assert.equal(requests[0].root, root, 'the highlight is scoped to the jumped Conversation occurrence')
  assert.equal(footer.classList.contains('dsh-tbm-flash'), false, 'the whole-turn highlight replaces the small ring')
  assert.equal(plugin.flashBus.snapshot().token, requests[0].token)
  plugin.flashBus.clear(requests[0].token)
  assert.equal(plugin.flashBus.snapshot(), null)
  plugin.flashBus.clear(requests[0].token)
  assert.equal(plugin.flashBus.snapshot(), null, 'clearing a stale token is a no-op')
})

test('a Turn taller than the viewport keeps focus in the composer', async () => {
  const { registration, react } = await loadBundle()
  const plugin = registration.factory(() => react)
  const entries = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { entries.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => ({ ok: true, value: { items: [] } }) } },
  }
  plugin.apply(ctx)
  const surface = entries.find(entry => entry.options.name === 'conversation.chat.turnTail').options.inject('session-1').surface
  const makeNode = (box) => ({
    isConnected: true,
    offsetWidth: 0,
    classList: { add() {}, remove() {}, contains: () => false },
    getClientRects: () => [{}],
    getBoundingClientRect: () => box,
    focus(options) { this.focused = options },
    scrollIntoView() {},
    closest: () => null,
  })
  const scroller = { scrollTop: 500, getBoundingClientRect: () => ({ top: 0, height: 600 }) }
  const rows = [
    makeNode({ top: 100, bottom: 600, height: 500, left: 10, x: 10 }),
    makeNode({ top: 600, bottom: 900, height: 300, left: 10, x: 10 }),
  ]
  const root = {
    querySelectorAll: () => rows,
    querySelector: () => scroller,
  }
  const button = makeNode({ top: 0, bottom: 0, height: 0, left: 10, x: 10 })
  button.closest = (selector) => selector === '[data-conversation-session]' ? root : null
  surface.anchor(2, button)

  assert.equal(await surface.jump({ turn: 2, seq: 7 }, { x: 10 }, new AbortController().signal), 'scrolled')
  assert.equal(scroller.scrollTop, 584, 'the Turn still starts at the top of the viewport')
  assert.equal(button.focused, undefined, 'an off-screen footer does not take focus')
  assert.equal(plugin.flashBus.snapshot().turn, 2)
  plugin.flashBus.clear(plugin.flashBus.snapshot().token)
})

test('a jump with no rendered Turn rows falls back to the footer ring', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { registration, react } = await loadBundle()
  const plugin = registration.factory(() => react)
  const entries = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { entries.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => ({ ok: true, value: { items: [] } }) } },
  }
  plugin.apply(ctx)
  const surface = entries.find(entry => entry.options.name === 'conversation.chat.turnTail').options.inject('session-1').surface

  const makeNode = () => {
    const classes = new Set()
    return {
      isConnected: true,
      offsetWidth: 0,
      classList: { add: (n) => { classes.add(n) }, remove: (n) => { classes.delete(n) }, contains: (n) => classes.has(n) },
      getClientRects: () => [{}],
      getBoundingClientRect: () => ({ x: 10, left: 10 }),
      focus() {},
      scrollIntoView() {},
      closest: () => null,
    }
  }
  const root = { querySelectorAll: () => [] }
  const footer = makeNode()
  const button = makeNode()
  button.closest = (selector) => selector === '[data-conversation-session]' ? root : selector === '[data-turn-tail]' ? footer : null
  surface.anchor(2, button)

  const requests = []
  const stop = plugin.flashBus.subscribe(() => requests.push(plugin.flashBus.snapshot()))
  assert.equal(await surface.jump({ turn: 2, seq: 7 }, { x: 10 }, new AbortController().signal), true)
  stop()
  assert.equal(requests.length, 0, 'no overlay without rendered rows')
  assert.equal(footer.classList.contains('dsh-tbm-flash'), true)
  t.mock.timers.tick(1600)
  assert.equal(footer.classList.contains('dsh-tbm-flash'), false)
})

test('a failed RPC surfaces a retryable error instead of throwing', async () => {
  const { registration, react } = await loadBundle()
  const plugin = registration.factory(() => react)
  const entries = []
  const ctx = {
    effect: (fn) => { fn() },
    locale: { register: () => () => {} },
    slots: { inject: (_name, install) => install(), register: (options, component) => { entries.push({ options, component }) } },
    sessions: { binding: () => ({ session: SESSION }) },
    connection: { rpc: { call: async () => { throw new Error('offline') } } },
  }
  plugin.apply(ctx)
  const tail = entries.find(entry => entry.options.name === 'conversation.chat.turnTail')
  const surface = tail.options.inject('session-1').surface
  assert.equal(await surface.change('list'), 'read')
  assert.equal(surface.snapshot().error, 'read')
  assert.equal(await surface.change('add', 2), 'failed')
  assert.equal(surface.snapshot().busy, false)
})

const outline = { getSnapshot: () => [{ turn: 2, seq: 7, prompt: 'first', response: '' }], subscribe: () => () => {} }
const SESSION = {
  sessionId: 'session-1',
  projections: { faceOf: () => outline },
  loadThrough: async () => {},
}

test('the bundle remains a single self-contained classic script', async () => {
  const source = await readFile(new URL('./client.js', import.meta.url), 'utf8')
  assert.equal(source.includes('import '), false, 'browser bundle must not use ESM imports')
  assert.equal(source.includes('__ModuleLoader__.load'), true)
})
