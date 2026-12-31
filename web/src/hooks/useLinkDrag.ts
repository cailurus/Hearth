import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { apiPost } from '../api'
import type { AppItem } from '../types'
import { changeLayout, confirmDrop, liftLink } from './linkMotion'

type Groups = Map<string | null, AppItem[]>
interface Drag {
    id: string
    from: string
    groups: Groups
    element: HTMLElement
    host: HTMLElement
    pointer: number
    x: number
    y: number
}

interface Slot {
    to: string
    index: number
}

interface Preview {
    id: string
    slot: Slot | null
    groups: Groups
}

function order(groups: Groups, groupId: string) {
    return (groups.get(groupId || null) ?? []).filter(a => a.source !== 'docker').map(a => a.id)
}

// Keep both preview and optimistic drop on the same immutable order snapshot.
// The API index counts links after removing the one being moved.
function project(drag: Drag, slot: Slot) {
    const { groups, from, id } = drag
    const projected = new Map(groups)
    const source = groups.get(from || null)!
    const item = source.find(app => app.id === id)!
    projected.set(from || null, source.filter(app => app !== item))
    const target = [...(projected.get(slot.to || null) ?? [])]
    target.splice(slot.index, 0, item)
    projected.set(slot.to || null, target)
    return projected
}

// Read layout offsets, never the animated card boxes. The slot participates
// in row sizing, including when a description wraps onto a second line.
function dropAt(drag: Drag, x: number, y: number): Slot | null {
    const group = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-link-group]')
    const to = group?.dataset.linkGroup
    if (!group || to === undefined || (drag.from !== to && (!drag.from || !to))) return null
    const grid = group.querySelector<HTMLElement>('.link-grid')
    if (!grid) return { to, index: 0 }
    const rect = grid.getBoundingClientRect()
    const cards = grid.querySelectorAll<HTMLElement>('[data-link-id]')
    const gap = parseFloat(getComputedStyle(grid).rowGap) / 2
    // Within the source, pick a cell. In another group, split each cell
    // into before/after halves, ignoring the extra cell opened by the slot.
    const sameGroup = drag.from === to
    // A named app group can also contain read-only Docker label cards.
    const count = order(drag.groups, to).length
    const last = sameGroup ? count - 1 : count
    const rowY = Math.max(rect.top, y)
    let index = 0
    while (index < last && index < cards.length) {
        const card = cards[index]
        const top = rect.top + card.offsetTop - gap
        const bottom = top + card.offsetHeight + gap * 2
        const right = sameGroup ? card.offsetWidth + gap : card.offsetWidth / 2
        if (rowY < top || (rowY < bottom && x < rect.left + card.offsetLeft + right)) break
        index++
    }
    return { to, index }
}

async function save(drag: Drag, { to, index }: Slot) {
    const { id, from, groups } = drag
    const source = order(groups, from)
    if (!from) {
        const ids = source.filter(item => item !== id)
        ids.splice(index, 0, id)
        return apiPost('/api/apps/reorder', { groupId: null, ids })
    }
    return apiPost('/api/apps/move', { id, from, to, index, source, target: order(groups, to) })
}

export function useLinkDrag(appsByGroup: Groups, isAdmin: boolean, reload: () => Promise<void>) {
    const [drag, setDrag] = useState<Drag | null>(null)
    const [preview, setPreview] = useState<Preview | null>(null)
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    // A background session refresh can revoke editing mid-gesture.
    if (!isAdmin && (drag || preview)) {
        setDrag(null)
        setPreview(null)
    }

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
        const host = element.closest<HTMLElement>('[data-link-group]')!
        setFailed(false)
        setDrag({
            id: element.dataset.linkId!, from: host.dataset.linkGroup!, groups: appsByGroup,
            element, host,
            pointer: event.pointerId, x: event.clientX, y: event.clientY,
        })
    }, [appsByGroup, drag, isAdmin, saving])

    useLayoutEffect(() => {
        if (!drag) return
        let frame = 0
        let lift: ReturnType<typeof liftLink> | undefined
        let current: Preview | undefined
        let focusLink = false
        // Keep a wrapped row from moving the next target out from under
        // a stationary pointer. Release the spare room as part of settling.
        const reserved = new Set<HTMLElement>()
        const reserve = (group: HTMLElement) => {
            group.style.minHeight = String(group.getBoundingClientRect().height) + 'px'
            reserved.add(group)
        }
        const release = () => {
            for (const group of reserved) group.style.removeProperty('min-height')
            reserved.clear()
        }
        const controller = new AbortController()
        const { signal } = controller
        const stop = () => {
            controller.abort()
            cancelAnimationFrame(frame)
        }
        const finish = async (slot: Slot | null) => {
            stop()
            if (!lift) return setDrag(null)
            const { id, from, groups } = drag
            const changed = slot && (from !== slot.to || order(groups, from).indexOf(id) !== slot.index)
            const drop = changed ? { id, slot, groups: project(drag, slot) } : null
            changeLayout(() => {
                release()
                setSaving(!!drop)
                setPreview(drop)
            }, id)
            const findCard = () => document.querySelector<HTMLElement>(`[data-link-id="${CSS.escape(id)}"]`)
            const card = findCard()
            const landing = card && lift.settle(card)
            if (focusLink) card?.querySelector('a')?.focus({ preventScroll: true })
            lift.remove()
            setDrag(null)
            if (!drop) return
            try {
                await save(drag, drop.slot)
            } catch {
                const restoreFocus = card?.contains(document.activeElement)
                setFailed(true)
                changeLayout(() => setPreview(null))
                if (restoreFocus) findCard()?.querySelector('a')?.focus({ preventScroll: true })
                await reload()
                setSaving(false)
                return
            }
            await reload()
            flushSync(() => {
                setPreview(null)
                setSaving(false)
            })
            // A slow save or refresh must not replay feedback after the card landed.
            if (!card || landing?.playState !== 'running') return
            const { to } = drop.slot
            landing.onfinish = () => {
                if (card.closest<HTMLElement>('[data-link-group]')?.dataset.linkGroup !== to) return
                confirmDrop(card, order(groups, to), order(drop.groups, to))
            }
        }
        const cancel = () => void finish(null)
        let x = drag.x
        let y = drag.y
        const previewAtPointer = () => {
            if (!lift) return
            const slot = dropAt(drag, x, y)
            if (current && current.slot?.to === slot?.to && current.slot?.index === slot?.index) return
            const previous = document.querySelector<HTMLElement>('[data-link-slot]')?.closest<HTMLElement>('[data-link-group]')
            reserve(previous ?? drag.host)
            // Crossing the gap between groups hides only the outline.
            const groups = slot ? project(drag, slot) : current?.groups ?? drag.groups
            const next = { id: drag.id, slot, groups }
            current = next
            changeLayout(() => setPreview(next), drag.id)
        }
        const scroll = () => {
            if (y < 0 || y > window.innerHeight) return
            const dy = y < 44 ? -12 : y > window.innerHeight - 44 ? 12 : 0
            if (!dy) return
            const before = window.scrollY
            window.scrollBy(0, dy)
            if (before !== window.scrollY) frame = requestAnimationFrame(scroll)
        }
        const move = (event: PointerEvent) => {
            if (event.pointerId !== drag.pointer) return
            if (!isAdmin || !drag.host.isConnected) return cancel()
            x = event.clientX
            y = event.clientY
            if (!lift) {
                if (Math.hypot(x - drag.x, y - drag.y) < 5) return
                if (!drag.element.isConnected) return cancel()
                // The original card may unmount across groups. Capture on a
                // stable ancestor only after activation so clicks still open.
                drag.host.setPointerCapture(drag.pointer)
                focusLink = drag.element.contains(document.activeElement)
                lift = liftLink(drag.element, drag.x, drag.y, event.pointerType !== 'mouse')
            }
            lift.move(x, y)
            previewAtPointer()
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(scroll)
        }
        window.addEventListener('pointermove', move, { signal })
        window.addEventListener('pointerup', event => {
            if (event.pointerId !== drag.pointer) return
            void finish(isAdmin && lift && drag.host.isConnected ? dropAt(drag, event.clientX, event.clientY) : null)
        }, { signal })
        window.addEventListener('pointercancel', event => {
            if (event.pointerId === drag.pointer) cancel()
        }, { signal })
        window.addEventListener('lostpointercapture', event => {
            if (event.target === drag.host && event.pointerId === drag.pointer) cancel()
        }, { signal })
        window.addEventListener('scroll', previewAtPointer, { signal })
        window.addEventListener('blur', cancel, { signal })
        window.addEventListener('resize', cancel, { signal })
        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') cancel()
        }, { signal })
        return () => {
            stop()
            release()
            lift?.remove()
        }
    }, [drag, isAdmin, reload])

    const groups = preview?.groups ?? appsByGroup
    const active = saving ? null : preview
    return useMemo(() => ({
        onPointerDown, groups, preview: active?.slot, draggingId: active?.id, saving, failed,
    }), [onPointerDown, groups, active, saving, failed])
}
