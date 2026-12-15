window.__ModuleLoader__.load({
  id: '@local/dsh-turn-bookmarks',
  factory(require) {
    const { createElement: h, Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } = require('react')
    const ns = 'local-turn-bookmarks'
    const en = {
      list: 'Bookmarks', saved: 'Bookmarks ({count})', toggle: 'Bookmark this turn', add: 'Add bookmark', remove: 'Remove bookmark',
      turn: 'Turn {turn}', empty: 'No bookmarks yet. Use the bookmark button below an answer.',
      wait: 'Loading…', failed: 'Could not update bookmarks. Try again.', read: 'Could not load bookmarks.',
      retry: 'Retry', jump: 'Could not jump to this turn. Try again in the Chat tab after history finishes loading.',
      limit: 'Bookmark limit reached (200 per conversation). Remove a bookmark first.', missing: 'This turn is no longer available.',
    }
    const ko = {
      list: '북마크', saved: '북마크 ({count})', toggle: '이 턴 북마크', add: '북마크 추가', remove: '북마크 해제',
      turn: '{turn}번째 턴', empty: '아직 북마크가 없습니다. 답변 아래의 북마크 버튼을 눌러 추가하세요.',
      wait: '불러오는 중…', failed: '북마크를 변경하지 못했습니다. 다시 시도하세요.', read: '북마크를 불러오지 못했습니다.',
      retry: '다시 시도', jump: '해당 턴으로 이동하지 못했습니다. 채팅 탭에서 기록이 열린 뒤 다시 시도하세요.',
      limit: '대화당 최대 200개까지 저장할 수 있습니다. 먼저 기존 북마크를 해제하세요.', missing: '더 이상 이 턴을 찾을 수 없습니다.',
    }
    const empty = Object.freeze([])
    /** Breathing room above a jumped-to Turn's first row. */
    const TURN_TOP_MARGIN = 16
    const blank = { items: null, busy: false, error: null }
    const nothing = () => () => {}
    const emptyState = () => blank
    const emptyOutline = () => empty
    const styles = `
      .dsh-tbm{color:var(--dsw-alias-label-secondary);font:inherit;position:relative;min-width:0}
      .dsh-tbm button,.dsh-tbm summary{font:inherit;color:inherit;background:transparent;border:0;border-radius:6px;cursor:pointer;min-height:28px;padding:3px 7px}
      .dsh-tbm button:hover:not(:disabled),.dsh-tbm summary:hover,.dsh-tbm details[open]>summary{background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary)}
      .dsh-tbm button:focus-visible,.dsh-tbm summary:focus-visible{outline:2px solid var(--dsw-alias-label-primary-bluish);outline-offset:1px}
      .dsh-tbm button:disabled,.dsh-tbm button[aria-disabled=true]{cursor:default;opacity:.52}
      .dsh-tbm button[aria-pressed=true]{color:var(--dsw-alias-label-primary-bluish)}
      .dsh-tbm svg{vertical-align:middle;flex:none}
      .dsh-tbm summary{display:flex;align-items:center;gap:4px;list-style:none;font-size:12px;white-space:nowrap}
      .dsh-tbm summary::-webkit-details-marker{display:none}
      .dsh-tbm-tail{width:max-content;max-width:100%;display:flex;align-items:center;gap:4px}
      .dsh-tbm-panel{position:absolute;left:0;bottom:calc(100% + 6px);z-index:2;box-sizing:border-box;width:min(19rem,calc(100vw - 24px));max-height:min(18rem,45vh);overflow:auto;overscroll-behavior:contain;padding:8px;border:1px solid var(--dsw-alias-border-l3);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px}
      @media(pointer:coarse){.dsh-tbm button,.dsh-tbm summary{min-height:40px}.dsh-tbm-tail button,.dsh-tbm-panel li button:last-child{min-width:40px}}
      .dsh-tbm-action{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;flex:none;width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
      .dsh-tbm-action svg{width:calc(15px + var(--dsh-content-font-delta,0px));height:calc(15px + var(--dsh-content-font-delta,0px));flex:none}
      @media(hover:hover){.dsh-tbm-action:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}
      .dsh-tbm-action:focus-visible{outline:2px solid var(--dsw-alias-label-primary-bluish);outline-offset:1px}
      .dsh-tbm-action[aria-pressed=true]{color:var(--dsw-alias-label-primary-bluish)}
      .dsh-tbm-action[aria-disabled=true]{cursor:default;opacity:.52}
      .dsh-tbm-panel ul{margin:0;padding:0;list-style:none}
      .dsh-tbm-panel li{display:flex;align-items:center;gap:4px}
      .dsh-tbm-panel p{margin:5px;overflow-wrap:anywhere}
      .dsh-tbm-panel li button:first-child{flex:1;min-width:0;text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dsh-tbm-error{font-size:12px;color:var(--dsw-alias-label-primary)}
      .dsh-tbm-highlight{position:fixed;z-index:4;pointer-events:none;border-radius:14px;background:color-mix(in srgb,var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary)) 7%,transparent);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary)) 42%,transparent);animation:dsh-tbm-highlight 1.6s ease-out both}
      @keyframes dsh-tbm-highlight{0%{opacity:0}10%{opacity:1}70%{opacity:1}100%{opacity:0}}
      @media(prefers-reduced-motion:reduce){.dsh-tbm-highlight{animation:none;opacity:1}}
      .dsh-tbm-flash{outline:var(--dsw-focus-ring-width,2px) solid transparent;outline-offset:3px;border-radius:var(--dsw-radius-sm);animation:dsh-tbm-flash 1.5s ease-out}
      @keyframes dsh-tbm-flash{
        0%,100%{outline-color:transparent;background-color:transparent}
        12%,62%{outline-color:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));background-color:var(--dsw-alias-interactive-bg-hover)}
      }
      @media(prefers-reduced-motion:reduce){
        .dsh-tbm-flash{animation:none;outline-color:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));background-color:var(--dsw-alias-interactive-bg-hover)}
      }
    `
    // Frame-level channel: a jump lands in the Chat panel, whose whole Turn is
    // painted by an overlay registered on `shell.overlay` (a root-scope slot).
    const flashBus = (() => {
      let current = null
      let token = 0
      const listeners = new Set()
      const emit = () => { for (const notify of listeners) notify() }
      return {
        subscribe(notify) { listeners.add(notify); return () => { listeners.delete(notify) } },
        snapshot: () => current,
        request(value) { current = { ...value, token: ++token }; emit() },
        clear(id) { if (current?.token !== id) return; current = null; emit() },
      }
    })()
    const noHighlight = () => null
    function Icon({ saved }) {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true, fill: saved ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' },
        h('path', { d: 'M6 4.5h12v15l-6-4-6 4z' }))
    }
    function createSurface(ctx, session) {
      let state = blank
      const listeners = new Set()
      const outline = session.projections.faceOf('turnOutline')
      const anchors = new Map()
      // Read-side only: the anchor's own Conversation occurrence locates the
      // Turn's rows for the whole-Turn highlight; no host row is restyled.
      const flashes = new WeakMap()
      const flashAnchor = (anchor) => {
        const node = anchor.closest?.('[data-turn-tail]') ?? anchor
        clearTimeout(flashes.get(node))
        node.classList.remove('dsh-tbm-flash')
        void node.offsetWidth
        node.classList.add('dsh-tbm-flash')
        flashes.set(node, setTimeout(() => node.classList.remove('dsh-tbm-flash'), 1600))
      }
      // The action slot supplies a message id, whereas bookmarks address a turn.
      // Pair them via the sibling turnTail slot, without inspecting chat DOM or history.
      const messages = new Map()
      const messageListeners = new Map()
      const notifyMessage = (id) => { for (const notify of messageListeners.get(id) ?? empty) notify() }
      const publish = (patch) => {
        state = { ...state, ...patch }
        for (const notify of listeners) notify()
      }
      async function change(op, turn) {
        if (state.busy) return null
        publish({ busy: true, error: null })
        try {
          const result = await ctx.connection.rpc.call('/api', 'turnBookmarks/change', {
            args: { sessionId: session.sessionId, op, ...(turn === undefined ? {} : { turn }) },
          })
          if (!result.ok || !Array.isArray(result.value?.items)) throw new Error('Bookmark request failed')
          publish({ items: result.value.items, error: result.value.error ?? null })
          return result.value.error ?? null
        } catch {
          const error = op === 'list' ? 'read' : 'failed'
          publish({ error })
          return error
        } finally { publish({ busy: false }) }
      }
      return {
        subscribe: (notify) => { listeners.add(notify); return () => listeners.delete(notify) },
        snapshot: () => state,
        subscribeOutline: (cb) => outline.subscribe(cb),
        outline: () => outline.getSnapshot() ?? empty,
        change,
        messageTurn: (id) => messages.get(id)?.turn,
        subscribeMessage(id, notify) {
          const listeners = messageListeners.get(id) ?? new Set()
          listeners.add(notify)
          messageListeners.set(id, listeners)
          return () => { listeners.delete(notify); if (!listeners.size) messageListeners.delete(id) }
        },
        bindMessage(id, turn) {
          const existing = messages.get(id)
          const entry = existing ?? { turn, count: 0 }
          entry.count++
          messages.set(id, entry)
          if (!existing) notifyMessage(id)
          return () => {
            if (--entry.count !== 0) return
            messages.delete(id)
            notifyMessage(id)
          }
        },
        anchor(turn, element) {
          const nodes = anchors.get(turn) ?? new Set()
          nodes.add(element)
          anchors.set(turn, nodes)
          return () => { nodes.delete(element); if (!nodes.size) anchors.delete(turn) }
        },
        async jump(entry, from, signal) {
          const find = () => [...(anchors.get(entry.turn) ?? [])].filter((el) => el.isConnected && el.getClientRects().length)
            .sort((a, b) => Math.abs(a.getBoundingClientRect().x - from.x) - Math.abs(b.getBoundingClientRect().x - from.x))[0]
          let target = find()
          if (!target) {
            await session.loadThrough(entry.seq)
            // Loading history and committing its React rows are separate steps.
            await new Promise((resolve) => setTimeout(resolve, 50))
            for (let frame = 0; !signal.aborted && !(target = find()) && frame < 30; frame++) {
              await new Promise((resolve) => setTimeout(resolve, 32))
            }
          }
          if (signal.aborted) return false
          if (!target) return false
          const scope = target.closest?.('[data-conversation-session]')
          const rows = typeof scope?.querySelectorAll === 'function'
            ? [...scope.querySelectorAll(`[data-chat-turn="${entry.turn}"]`)]
            : []
          const scroller = typeof scope?.querySelector === 'function' ? scope.querySelector('[data-conversation-scroll]') : null
          // Land on the Turn's beginning, not on its answer footer: a long
          // reply otherwise hides the question that the bookmark stands for.
          const boxes = rows.map(row => row.getBoundingClientRect()).filter(box => box.height > 0)
          let fits = false
          if (boxes.length > 0 && scroller) {
            const band = scroller.getBoundingClientRect()
            const top = Math.min(...boxes.map(box => box.top))
            const bottom = Math.max(...boxes.map(box => box.bottom))
            const margin = TURN_TOP_MARGIN
            scroller.scrollTop += top - band.top - margin
            fits = bottom - top <= band.height - margin * 2
          }
          if (scroller && boxes.length > 0) {
            // The highlight follows the Turn's rows, so it starts where they do.
            if (fits) target.focus({ preventScroll: true })
            flashBus.request({ turn: entry.turn, root: scope })
            return fits ? true : 'scrolled'
          }
          target.focus({ preventScroll: true })
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
          flashAnchor(target)
          return true
        },
      }
    }
    function useSurface(surface) {
      return useSyncExternalStore(surface?.subscribe ?? nothing, surface?.snapshot ?? emptyState, emptyState)
    }
    function TurnBookmark({ surface, number, t, inline = false }) {
      const state = useSurface(surface)
      const ref = useRef(null)
      const [error, setError] = useState(null)
      useLayoutEffect(() => {
        if (ref.current) return surface.anchor(number, ref.current)
      }, [surface, number])
      const saved = state.items?.some((item) => item.turn === number) ?? false
      const label = t(saved ? 'remove' : 'add')
      const button = h('button', {
        type: 'button', ref, className: inline ? 'dsh-tbm-action' : undefined,
        'aria-pressed': saved, 'aria-label': t('toggle'), title: label,
        'aria-disabled': state.busy || (state.items === null && state.error === null),
        onClick: async () => {
          if (state.busy) return
          if (state.items === null) return void setError(await surface.change('list'))
          setError(await surface.change(saved ? 'remove' : 'add', number))
        },
      }, h(Icon, { saved }))
      const status = error ? h('span', { className: 'dsh-tbm-error', role: 'status' }, errorText(t, error)) : null
      return inline ? h(Fragment, null, button, status) : h('div', { className: 'dsh-tbm dsh-tbm-tail' }, button, status)
    }
    function TurnBinding({ surface, turn, t }) {
      const eligible = surface && turn.status === 'closed' && turn.start !== undefined
      const number = turn.turn
      const messageId = turn.data.get('turn-tail')?.closing?.finalNode.messageId
      useLayoutEffect(() => {
        if (eligible && messageId !== undefined) return surface.bindMessage(messageId, number)
      }, [eligible, surface, number, messageId])
      // Interrupted turns can close without a finalized message. Chat gives
      // those no assistant-actions slot, so keep their bookmark reachable here.
      return eligible && messageId === undefined ? h(TurnBookmark, { surface, number, t }) : null
    }
    const noTurn = () => undefined
    function AssistantBookmark({ surface, messageId, t }) {
      const subscribe = useCallback((notify) => surface?.subscribeMessage(messageId, notify) ?? nothing(), [surface, messageId])
      const snapshot = useCallback(() => surface?.messageTurn(messageId), [surface, messageId])
      const number = useSyncExternalStore(subscribe, snapshot, noTurn)
      return number === undefined ? null : h(TurnBookmark, { surface, number, t, inline: true })
    }
    const errorText = (t, error) => t(error === 'missing-turn' ? 'missing' : ['limit', 'read', 'jump'].includes(error) ? error : 'failed')
    function TurnHighlight() {
      const request = useSyncExternalStore(flashBus.subscribe, flashBus.snapshot, noHighlight)
      const [rect, setRect] = useState(null)
      useEffect(() => {
        if (!request) { setRect(null); return }
        const { turn, root, token } = request
        const scope = typeof root?.querySelectorAll === 'function' ? root : document
        const scroller = typeof scope.querySelector === 'function' ? scope.querySelector('[data-conversation-scroll]') : null
        let frame = null
        const measure = () => {
          const band = scroller?.getBoundingClientRect()
          let top = Infinity
          let bottom = -Infinity
          let left = Infinity
          let right = -Infinity
          for (const row of scope.querySelectorAll(`[data-chat-turn="${turn}"]`)) {
            if (typeof row.getClientRects === 'function' && row.getClientRects().length === 0) continue
            const box = row.getBoundingClientRect()
            if (box.height <= 0) continue
            top = Math.min(top, box.top)
            bottom = Math.max(bottom, box.bottom)
            left = Math.min(left, box.left)
            right = Math.max(right, box.right)
          }
          if (!Number.isFinite(top)) return null
          // A Turn taller than the scrollport is clamped to the visible band so
          // the highlight never covers the composer underneath it.
          if (band) {
            top = Math.max(top, band.top)
            bottom = Math.min(bottom, band.bottom)
            left = Math.max(left, band.left)
            right = Math.min(right, band.right)
          }
          if (bottom - top < 1 || right - left < 1) return null
          return { top, left, width: right - left, height: bottom - top }
        }
        const sync = () => {
          const next = measure()
          if (next === null) return setRect(null)
          setRect(previous => previous !== null
            && Math.abs(previous.top - next.top) < 0.5 && Math.abs(previous.left - next.left) < 0.5
            && Math.abs(previous.width - next.width) < 0.5 && Math.abs(previous.height - next.height) < 0.5
            ? previous : next)
        }
        sync()
        // Track scrolling without burning a frame loop for the whole highlight.
        const onScroll = () => {
          if (frame !== null) return
          frame = requestAnimationFrame(() => { frame = null; sync() })
        }
        document.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', sync)
        const done = setTimeout(() => { setRect(null); flashBus.clear(token) }, 1600)
        return () => {
          clearTimeout(done)
          if (frame !== null) cancelAnimationFrame(frame)
          document.removeEventListener('scroll', onScroll, true)
          window.removeEventListener('resize', sync)
          setRect(null)
        }
      }, [request])
      if (!request || !rect) return null
      return h('div', {
        className: 'dsh-tbm-highlight', 'aria-hidden': true,
        // Inline, because the host's `.overlayLayer > *` rule turns pointer
        // events back on for every direct overlay child.
        style: {
          top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px`,
          pointerEvents: 'none',
        },
      })
    }
    function BookmarkList({ surface, t }) {
      const state = useSurface(surface)
      const outline = useSyncExternalStore(surface?.subscribeOutline ?? nothing, surface?.outline ?? emptyOutline, emptyOutline)
      const [jumping, setJumping] = useState(null)
      const [problem, setProblem] = useState(null)
      const details = useRef(null)
      const summary = useRef(null)
      const panel = useRef(null)
      const inflight = useRef(null)
      const clampPanel = () => {
        if (!details.current?.open || !panel.current) return
        const x = details.current.getBoundingClientRect().left
        const available = document.documentElement.clientWidth
        const end = Math.max(12, available - 12 - panel.current.offsetWidth)
        panel.current.style.transform = `translateX(${Math.min(Math.max(12, x), end) - x}px)`
      }
      const panelId = useId()
      useEffect(() => {
        if (surface) void surface.change('list')
        return () => inflight.current?.abort()
      }, [surface])
      useEffect(() => {
        const close = (event) => {
          const node = details.current
          if (node?.open && !node.contains(event.target)) node.open = false
        }
        document.addEventListener('pointerdown', close)
        window.addEventListener('resize', clampPanel)
        return () => {
          document.removeEventListener('pointerdown', close)
          window.removeEventListener('resize', clampPanel)
        }
      }, [])
      if (!surface) return null
      const titles = new Map(outline.map((entry) => [entry.turn, entry.prompt]))
      const items = state.items ?? empty
      const count = items.length
      const label = count ? t('saved', { count }) : t('list')
      async function jump(item) {
        if (inflight.current || !summary.current) return
        const request = new AbortController()
        inflight.current = request
        const from = summary.current.getBoundingClientRect()
        setJumping(item.turn)
        setProblem(null)
        try {
          const outcome = await surface.jump(item, from, request.signal)
          if (!outcome) throw new Error('No anchor')
          if (details.current) details.current.open = false
          // Focus stays visible: when the Turn is taller than the viewport the
          // footer scrolls out of view, so the composer control keeps focus.
          if (outcome === 'scrolled') summary.current?.focus({ preventScroll: true })
        } catch { if (!request.signal.aborted) setProblem('jump') }
        finally { inflight.current = null; if (!request.signal.aborted) setJumping(null) }
      }
      return h('div', { className: 'dsh-tbm' },
        h('details', { ref: details, onToggle: () => {
          if (details.current?.open) { clampPanel(); setProblem(null); void surface.change('list') }
          else if (inflight.current) { inflight.current.abort(); setJumping(null) }
        }, onKeyDown: (event) => {
          if (event.key === 'Escape' && details.current?.open) {
            event.stopPropagation(); details.current.open = false; summary.current?.focus()
          }
        } },
        h('summary', { ref: summary, 'aria-controls': panelId }, h(Icon, { saved: count > 0 }), label),
        h('section', { ref: panel, id: panelId, 'aria-label': t('list'), className: 'dsh-tbm-panel' },
          (problem || state.error) && h('p', { role: 'status' }, errorText(t, problem ?? state.error)),
          state.items === null && (state.error
            ? h('button', { type: 'button', onClick: () => void surface.change('list') }, t('retry'))
            : h('p', { role: 'status' }, t('wait'))),
          state.items !== null && count === 0 && h('p', null, t('empty')),
          count > 0 && h('ul', null, items.map((item) => {
            const turnLabel = t('turn', { turn: item.turn })
            const title = titles.get(item.turn) ? `${turnLabel} · ${titles.get(item.turn)}` : turnLabel
            return h('li', { key: item.turn },
              h('button', { type: 'button', title, 'aria-disabled': jumping !== null, onClick: () => void jump(item) }, jumping === item.turn ? t('wait') : title),
              h('button', { type: 'button', title: t('remove'), 'aria-label': `${t('remove')} · ${turnLabel}`, disabled: state.busy || jumping !== null,
                onClick: () => { summary.current?.focus({ preventScroll: true }); void surface.change('remove', item.turn) } }, '×'))
          })))))
    }
    return {
      inject: ['slots', 'locale', 'sessions', 'connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, { en, ko }), ns)
        // One page-level sheet: the jump highlight paints in the Chat panel,
        // which stays mounted while the composer list is not.
        ctx.effect(() => {
          const element = document.createElement('style')
          element.textContent = styles
          document.head.append(element)
          return () => element.remove()
        }, 'turn-bookmarks: styles')
        const surfaces = new WeakMap()
        const inject = (sessionId) => {
          const session = ctx.sessions.binding(sessionId)?.session
          if (!session) return { surface: null }
          if (!surfaces.has(session)) surfaces.set(session, createSurface(ctx, session))
          return { surface: surfaces.get(session) }
        }
        for (const [name, Component, order] of [
          ['conversation.chat.turnTail', TurnBinding, 25],
          ['conversation.chat.assistant-actions', AssistantBookmark, 20],
          ['conversation.composer.dock', BookmarkList, 25],
          ['shell.overlay', TurnHighlight, 40],
        ]) {
          ctx.slots.inject(name, () => ctx.slots.register({ name, id: 'local-turn-bookmarks', order, locale: ns, inject }, Component))
        }
      },
      flashBus,
    }
  },
})
