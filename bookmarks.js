export const LIMIT = 200
export const EMPTY = Object.freeze([])
export const INITIAL_BOUNDARIES = Object.freeze({ pending: null, completed: EMPTY })

/** Bookmark targets are derived from committed start/end pairs, not assistant text. */
export function foldBoundaries(state, event) {
  if (event.type === 'turn/start') {
    if (event.data.turn <= (state.completed.at(-1)?.turn ?? -1)) return state
    return { pending: { turn: event.data.turn, seq: event.seq }, completed: state.completed }
  }
  if (event.type !== 'turn/end' || !state.pending || state.pending.turn !== event.data.turn) return state
  return { pending: null, completed: [...state.completed, state.pending] }
}

/** One operation path for the web RPC and the agent tool. */
export function createBookmarks(table, findTurn) {
  const tails = new Map()

  function run(sessionId, action, turn) {
    if (action === 'list') return Promise.resolve(tails.get(sessionId)).then(() => ({ items: table.get(sessionId) ?? EMPTY }))
    if (!['add', 'remove'].includes(action) || !Number.isSafeInteger(turn) || turn < 0) {
      throw new TypeError('Use list, add, or remove; mutations require a non-negative turn number.')
    }
    const work = Promise.resolve(tails.get(sessionId)).then(async () => {
      const items = table.get(sessionId) ?? EMPTY
      const saved = items.find((entry) => entry.turn === turn)
      if (action === 'remove') {
        if (!saved) return { items }
        const next = items.filter((entry) => entry.turn !== turn)
        if (next.length === 0) await table.delete(sessionId)
        else await table.put(sessionId, next)
        return { items: next }
      }
      if (saved) return { items }
      const target = findTurn(sessionId, turn)
      if (!target) return { error: 'missing-turn', items }
      if (items.length >= LIMIT) return { error: 'limit', items }
      const next = [{ turn, seq: target.seq }, ...items]
      await table.put(sessionId, next)
      return { items: next }
    })
    const tail = work.then(() => {}, () => {})
    tails.set(sessionId, tail)
    void tail.then(() => { if (tails.get(sessionId) === tail) tails.delete(sessionId) })
    return work
  }
  return { run, drain: () => Promise.all(tails.values()) }
}
