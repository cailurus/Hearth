import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { apiPost } from '../api'
import type { AppItem } from '../types'

interface Drag {
    id: string
    from: string
    orders: Map<string, string[]>
    element: HTMLElement
    pointer: number
    x: number
    y: number
}

// Keep the source in flow while previewing. Read the actual wrapped rows
// on each move so scrolling and different card heights don't shift the slot.
function dropAt(drag: Drag, x: number, y: number) {
    const group = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-link-group]')
    const to = group?.dataset.linkGroup
    if (!group || to === undefined || (drag.from !== to && (!drag.from || !to))) return null
    const cards = Array.from(group.querySelectorAll<HTMLElement>('[data-link-id]'))
    const order = drag.orders.get(to) ?? []
    if (cards.length !== order.length || cards.some((card, i) => card.dataset.linkId !== order[i])) return null
    const others = cards.filter(card => card.dataset.linkId !== drag.id)
    let index = 0
    for (const card of others) {
        const rect = card.getBoundingClientRect()
        if (y < rect.top - 6 || (y <= rect.bottom + 6 && x < rect.left + rect.width / 2)) break
        index++
    }
    if (drag.from === to && order.indexOf(drag.id) === index) return null
    return { to, index, before: others[index]?.dataset.linkId, after: index === others.length ? others.at(-1)?.dataset.linkId : undefined }
}

export function useLinkDrag(appsByGroup: Map<string | null, AppItem[]>, isAdmin: boolean, reload: () => Promise<void>) {
    const [drag, setDrag] = useState<Drag | null>(null)
    const [preview, setPreview] = useState<ReturnType<typeof dropAt>>(null)
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!failed) return
        const timer = window.setTimeout(() => setFailed(false), 5000)
        return () => window.clearTimeout(timer)
    }, [failed])

    const onPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
        if (!isAdmin || saving || drag || !event.isPrimary || event.button !== 0) return
        const element = event.currentTarget
        const target = event.target as Element
        if (target.closest('button') || !element.contains(target)) return
        if (event.pointerType !== 'mouse' && !target.closest('.link-grip')) return
        const orders = new Map<string, string[]>()
        for (const [group, apps] of appsByGroup) {
            orders.set(group ?? '', apps.filter(a => a.source !== 'docker').map(a => a.id))
        }
        setFailed(false)
        setDrag({
            id: element.dataset.linkId!, from: element.closest<HTMLElement>('[data-link-group]')!.dataset.linkGroup!,
            orders, element, pointer: event.pointerId, x: event.clientX, y: event.clientY,
        })
    }, [appsByGroup, drag, isAdmin, saving])

    useLayoutEffect(() => {
        if (!drag) return
        let frame = 0
        let moved = false
        const controller = new AbortController()
        const { signal } = controller
        const cleanup = () => {
            controller.abort()
            cancelAnimationFrame(frame)
        }
        const cancel = () => {
            cleanup()
            setDrag(null)
            setPreview(null)
        }
        const move = (event: PointerEvent) => {
            if (!isAdmin) return cancel()
            if (event.pointerId !== drag.pointer) return
            const { clientX: x, clientY: y } = event
            if (!moved) {
                if (Math.hypot(x - drag.x, y - drag.y) < 5) return
                // Capture on the wrapper only after activation. A normal
                // click still reaches the link, a drop cannot open it.
                if (!drag.element.isConnected) return cancel()
                drag.element.setPointerCapture(drag.pointer)
                moved = true
            }
            cancelAnimationFrame(frame)
            const update = () => {
                setPreview(dropAt(drag, x, y))
                if (y < 0 || y > window.innerHeight) return
                const dy = y < 44 ? -12 : y > window.innerHeight - 44 ? 12 : 0
                if (!dy) return
                const before = window.scrollY
                window.scrollBy(0, dy)
                if (before !== window.scrollY) frame = requestAnimationFrame(update)
            }
            update()
        }
        const finish = async (event: PointerEvent) => {
            if (event.pointerId !== drag.pointer) return
            cancel()
            if (!isAdmin || !moved || !drag.element.isConnected) return
            const result = dropAt(drag, event.clientX, event.clientY)
            if (!result) return
            const { id, from, orders } = drag
            const { to, index } = result
            const source = orders.get(from)!
            setSaving(true)
            try {
                if (!from) {
                    const ids = source.filter(item => item !== id)
                    ids.splice(index, 0, id)
                    await apiPost('/api/apps/reorder', { groupId: null, ids })
                } else {
                    await apiPost('/api/apps/move', { id, from, to, index, source, target: orders.get(to) ?? [] })
                }
            } catch {
                setFailed(true)
            } finally {
                await reload()
                setSaving(false)
            }
        }
        window.addEventListener('pointermove', move, { signal })
        window.addEventListener('pointerup', finish, { signal })
        window.addEventListener('pointercancel', cancel, { signal })
        window.addEventListener('lostpointercapture', event => {
            if (event.target === drag.element) cancel()
        }, { signal })
        window.addEventListener('blur', cancel, { signal })
        window.addEventListener('resize', cancel, { signal })
        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') cancel()
        }, { signal })
        return cleanup
    }, [drag, isAdmin, reload])

    return useMemo(() => ({ onPointerDown, preview, draggingId: preview && drag?.id, saving, failed }), [onPointerDown, preview, drag, saving, failed])
}
