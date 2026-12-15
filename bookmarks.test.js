import test from 'node:test'
import assert from 'node:assert/strict'
import { createBookmarks, LIMIT } from './bookmarks.js'

function fixture() {
  const records = new Map()
  const source = (id, turn) => id === 'missing' || turn === 400 ? undefined : { seq: turn * 3 + 1 }
  const table = {
    get: (id) => records.get(id),
    async put(id, items) { await Promise.resolve(); records.set(id, structuredClone(items)) },
    async delete(id) { records.delete(id) },
  }
  return { records, source, table, store: createBookmarks(table, source) }
}

test('bookmarks are session-local, idempotent, and survive reopening the store', async () => {
  const { records, source, table, store } = fixture()
  assert.deepEqual(await store.run('first', 'list'), { items: [] })
  await store.run('first', 'add', 5)
  await store.run('first', 'add', 5)
  assert.deepEqual(await createBookmarks(table, source).run('first', 'list'), { items: [{ turn: 5, seq: 16 }] })
  assert.deepEqual(await store.run('second', 'list'), { items: [] })
  await store.run('first', 'remove', 5)
  assert.equal(records.has('first'), false)
})

test('overlapping operations do not lose writes and list waits for pending changes', async () => {
  const { store } = fixture()
  const writes = [store.run('same', 'add', 1), store.run('same', 'add', 2), store.run('same', 'remove', 1)]
  assert.deepEqual(await store.run('same', 'list'), { items: [{ turn: 2, seq: 7 }] })
  await Promise.all(writes)
})

test('rejects invalid, missing, and over-limit targets', async () => {
  const { records, store } = fixture()
  assert.throws(() => store.run('here', 'add', -1))
  assert.throws(() => store.run('here', 'wrong', 5))
  assert.equal((await store.run('missing', 'add', 1)).error, 'missing-turn')
  assert.equal((await store.run('here', 'add', 400)).error, 'missing-turn')
  records.set('here', Array.from({ length: LIMIT }, (_, turn) => ({ turn, seq: turn * 3 + 1 })))
  assert.equal((await store.run('here', 'add', LIMIT)).error, 'limit')
  assert.equal(records.get('here').length, LIMIT)
})

test('failed writes do not publish and subsequent mutations can retry', async () => {
  const { table, source } = fixture()
  const put = table.put
  table.put = async () => { throw new Error('disk unavailable') }
  const store = createBookmarks(table, source)
  await assert.rejects(store.run('here', 'add', 1), /disk unavailable/)
  assert.deepEqual(await store.run('here', 'list'), { items: [] })
  table.put = put
  assert.deepEqual(await store.run('here', 'add', 1), { items: [{ turn: 1, seq: 4 }] })
})
