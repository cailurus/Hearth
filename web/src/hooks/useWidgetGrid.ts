import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { apiPut } from '../api'
import type { AppItem, WidgetPosition } from '../types'
import { safeParseJSON, widgetKindFromUrl } from '../utils/helpers'
import { dropTarget, fits, overlaps, widgetRect, type GridRect } from '../widgets/grid'
import { widgetSizeFor } from '../widgets/layout'

// Leave old, new and conflicting cards in normal CSS grid flow. Explicit
// placements reserve their entire footprint before the browser fills gaps.
function widgetCards(items: AppItem[], columns: number) {
    const pinned: GridRect[] = []
    return items.map(item => {
        const widget = widgetKindFromUrl(item.url)
        if (!widget) return null
        const cfg = safeParseJSON(item.description)
        const size = widgetSizeFor(widget, cfg?.size)
        const saved = item.widgetPositions?.[columns]
        const card = { widget, cfg, size, style: undefined }
        if (!saved) return card
        const rect = widgetRect(item.id, size, saved)
        if (!fits(rect, columns) || pinned.some(other => overlaps(rect, other))) return card
        pinned.push(rect)
        // Each square consists of two tracks to accommodate legacy app links.
        const style = {
            gridColumn: `${rect.col} / span ${rect.width}`,
            gridRow: `${2 * rect.row - 1} / span ${2 * rect.height}`,
        }
        return { ...card, style }
    })
}

function beginDrag(grid: HTMLElement, items: AppItem[], columns: number, event: ReactPointerEvent<HTMLDivElement>) {
    const bounds = grid.getBoundingClientRect()
    const gap = parseFloat(getComputedStyle(grid).columnGap)
    const step = (bounds.width + gap) / columns
    // Snapshot the actual auto-flow positions before revealing extra rows.
    const cards = Array.from(grid.children, el => {
        const box = el.getBoundingClientRect()
        return {
            id: el.getAttribute('data-widget-id') ?? '',
            col: Math.round((box.left - bounds.left) / step) + 1,
            row: Math.round((box.top - bounds.top) / step) + 1,
            width: Math.round((box.width + gap) / step),
            height: Math.max(1, Math.round((box.height + gap) / step)),
        }
    })
    const origin = cards.find(card => card.id === event.currentTarget.dataset.widgetId)!
    const previous = Object.fromEntries(items.map(item => [item.id, item.widgetPositions?.[columns]]))
    const rows = Math.min(1000, Math.round((bounds.height + gap) / step) + 2)
    return {
        origin, cards, rows, step, gap, bounds, previous, groupId: items[0].groupId,
        x: event.clientX, y: event.clientY, pointer: event.pointerId,
    }
}

type Drag = ReturnType<typeof beginDrag>

function previewAt(drag: Drag, grid: HTMLElement, columns: number, x: number, y: number) {
    const { step, gap, origin, cards, rows, bounds } = drag
    const { top, left, right } = grid.getBoundingClientRect()
    const col = origin.col + Math.round((x - drag.x + bounds.left - left) / step)
    const row = origin.row + Math.round((y - drag.y + bounds.top - top) / step)
    const target = { ...origin, col, row }
    const result = x < left || x >= right || y < top || y >= top + rows * step - gap
        ? { label: 'gridOutside' } as const
        : dropTarget(cards, target, columns, rows)
    const style = {
        left: Math.max(0, Math.min(columns - origin.width, col - 1)) * step,
        top: Math.max(0, Math.min(rows - origin.height, row - 1)) * step,
        width: step * origin.width - gap,
        height: step * origin.height - gap,
    }
    return { ...result, style, target, valid: result.label === 'gridCell' || result.label === 'swapWidgets' }
}

export function useWidgetGrid(items: AppItem[], isAdmin: boolean, reload: () => Promise<void>) {
    const gridRef = useRef<HTMLDivElement>(null)
    const [columns, setColumns] = useState(0)
    const cards = useMemo(() => widgetCards(items, columns), [items, columns])
    const hasWidgets = cards.some(Boolean)
    const [drag, setDrag] = useState<Drag | null>(null)
    const [preview, setPreview] = useState<ReturnType<typeof previewAt> | null>(null)
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!failed) return
        const timer = window.setTimeout(() => setFailed(false), 5000)
        return () => window.clearTimeout(timer)
    }, [failed])

    useLayoutEffect(() => {
        const grid = gridRef.current
        if (!grid || !hasWidgets) return
        const measure = () => setColumns(Number(getComputedStyle(grid).getPropertyValue('--columns')))
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(grid)
        return () => observer.disconnect()
    }, [hasWidgets])

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!isAdmin || saving || drag || !columns || !event.isPrimary || event.button !== 0) return
        const target = event.target as Element
        // React also bubbles events from widget dialogs rendered in a portal.
        if (!event.currentTarget.contains(target)) return
        if (target.closest('a,button,[role="button"],input,textarea,select,[contenteditable]')) return
        if (event.pointerType !== 'mouse' && !target.closest('.widget-title')) return
        event.preventDefault() // keep the enclosing group's native drag from starting
        event.currentTarget.setPointerCapture(event.pointerId)
        setFailed(false)
        setDrag(beginDrag(gridRef.current!, items, columns, event))
    }

    useLayoutEffect(() => {
        const grid = gridRef.current
        if (!grid || !drag) return
        const { origin, pointer } = drag
        let frame = 0
        let moved = false
        const cancel = () => {
            setPreview(null)
            setDrag(null)
        }
        const move = (event: PointerEvent) => {
            if (event.pointerId !== pointer) return
            const { clientX: x, clientY: y } = event
            if (!moved && Math.hypot(x - drag.x, y - drag.y) < 5) return
            moved = true
            cancelAnimationFrame(frame)
            const update = () => {
                const next = previewAt(drag, grid, columns, x, y)
                setPreview(prev => prev?.target.row === next.target.row && prev.target.col === next.target.col &&
                    prev.label === next.label ? prev : next)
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
            if (event.pointerId !== pointer) return
            cancel()
            if (!isAdmin || !moved) return
            const result = previewAt(drag, grid, columns, event.clientX, event.clientY)
            const { col, row } = result.target
            if (!result.valid || (col === origin.col && row === origin.row)) return
            const positions: Record<string, WidgetPosition> = Object.fromEntries(
                drag.cards.filter(card => card.id).map(({ id, col, row }) => [id, { col, row }])
            )
            if (result.label === 'swapWidgets') positions[result.swap] = positions[origin.id]
            positions[origin.id] = { col, row }
            setSaving(true)
            try {
                await apiPut('/api/widgets/layout', { groupId: drag.groupId, columns, positions, previous: drag.previous })
            } catch {
                setFailed(true)
            } finally {
                await reload()
                setSaving(false)
            }
        }
        const controller = new AbortController()
        const { signal } = controller
        window.addEventListener('pointermove', move, { signal })
        window.addEventListener('pointerup', finish, { signal })
        window.addEventListener('pointercancel', cancel, { signal })
        window.addEventListener('lostpointercapture', cancel, { signal })
        window.addEventListener('blur', cancel, { signal })
        window.addEventListener('resize', cancel, { signal })
        window.addEventListener('keydown', event => {
            if (event.key === 'Escape') cancel()
        }, { signal })
        return () => {
            cancelAnimationFrame(frame)
            controller.abort()
        }
    }, [columns, drag, isAdmin, reload])

    return { gridRef, cards, hasWidgets, onPointerDown, preview, saving, failed }
}
