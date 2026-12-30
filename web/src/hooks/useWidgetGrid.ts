import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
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
        const style = {
            gridColumn: `${rect.col} / span ${rect.width}`,
            gridRow: `${rect.row} / span ${rect.height}`,
        }
        return { ...card, style }
    })
}

export function useWidgetGrid(items: AppItem[]) {
    const gridRef = useRef<HTMLDivElement>(null)
    const [columns, setColumns] = useState(0)
    const cards = useMemo(() => widgetCards(items, columns), [items, columns])
    const hasWidgets = cards.some(Boolean)

    useLayoutEffect(() => {
        const grid = gridRef.current
        if (!grid || !hasWidgets) return
        const measure = () => setColumns(Number(getComputedStyle(grid).getPropertyValue('--columns')))
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(grid)
        return () => observer.disconnect()
    }, [hasWidgets])

    return { gridRef, cards, hasWidgets }
}

// App links stay in their own sortable rows below the square widget grid.
// Even an empty grid has a width and can accept a widget on its first row.
function measureGrid(element: HTMLElement) {
    const bounds = element.getBoundingClientRect()
    const css = getComputedStyle(element)
    const columns = Number(css.getPropertyValue('--columns'))
    const gap = parseFloat(css.columnGap)
    const step = (bounds.width + gap) / columns
    const cards = Array.from(element.querySelectorAll<HTMLElement>('[data-widget-id]'), el => {
        const box = el.getBoundingClientRect()
        return {
            id: el.dataset.widgetId!,
            col: Math.round((box.left - bounds.left) / step) + 1,
            row: Math.round((box.top - bounds.top) / step) + 1,
            width: Math.round((box.width + gap) / step),
            height: Math.round((box.height + gap) / step),
        }
    })
    const rows = Math.round((bounds.height + gap) / step)
    return { element, groupId: element.dataset.widgetGroup!, columns, cards, step, gap, rows }
}

function beginDrag(apps: AppItem[], event: ReactPointerEvent<HTMLDivElement>) {
    const el = event.currentTarget
    const grids = Array.from(document.querySelectorAll<HTMLElement>('[data-widget-group]'), measureGrid)
    const source = grids.find(grid => grid.element.contains(el))!
    const origin = source.cards.find(card => card.id === el.dataset.widgetId)!
    const bounds = el.getBoundingClientRect()
    const previous = new Map(apps.map(item => [item.id, item.widgetPositions?.[source.columns]]))
    return {
        grids, source, origin, previous, pointer: event.pointerId, x: event.clientX, y: event.clientY,
        offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top,
    }
}

type Drag = ReturnType<typeof beginDrag>

function previewAt(drag: Drag, x: number, y: number) {
    // Include the gap below the group so a full last row can be extended.
    // Re-read bounds as edge scrolling or a newly opened grid moves them.
    const destination = drag.grids.find(({ element }) => {
        const box = element.parentElement?.getBoundingClientRect()
        if (!box) return false
        return y >= box.top && y < box.bottom + 24
    })
    const grid = destination ?? drag.source
    const { columns, step, gap, cards, rows, element } = grid
    const { top, left, right } = element.getBoundingClientRect()
    const { origin } = drag
    const cross = grid !== drag.source
    // Across groups, place the grabbed cell under the pointer. Within a
    // grid, preserve the original half-cell threshold for a move or swap.
    const cell = (px: number) => Math.floor((px + gap / 2) / step)
    const col = cross ? cell(x - left) - cell(drag.offsetX) + 1 : Math.round((x - left - drag.offsetX) / step) + 1
    const row = cross ? Math.max(1, cell(y - top) - cell(drag.offsetY) + 1) : Math.round((y - top - drag.offsetY) / step) + 1
    const target = { ...origin, col, row }
    const outside = !destination || columns !== drag.source.columns || x < left || x >= right ||
        (!cross && y < top) || y >= top + (rows + 2) * step - gap
    const result = outside ? { label: 'gridOutside' } as const
        : dropTarget(cards, target, columns, Math.min(1000, rows + 2), !cross)
    const style = {
        left: Math.max(0, Math.min(columns - origin.width, col - 1)) * step,
        top: Math.max(0, Math.min(rows + 2 - origin.height, row - 1)) * step,
        width: step * origin.width - gap,
        height: step * origin.height - gap,
    }
    return { ...result, grid, cross, style, target, valid: result.label === 'gridCell' || result.label === 'swapWidgets' }
}

function layoutRequest(drag: Drag, result: ReturnType<typeof previewAt>) {
    const { grid, target, cross } = result
    const positionsOf = (cards: GridRect[]): Record<string, WidgetPosition> => Object.fromEntries(
        cards.map(({ id, col, row }) => [id, { col, row }])
    )
    const positions = positionsOf(grid.cards)
    if (result.label === 'swapWidgets') positions[result.swap] = positions[target.id]
    positions[target.id] = { col: target.col, row: target.row }
    const move = cross ? {
        id: target.id, fromGroupId: drag.source.groupId,
        sourcePositions: positionsOf(drag.source.cards.filter(card => card.id !== target.id)),
    } : undefined
    const ids = [...Object.keys(positions), ...Object.keys(move?.sourcePositions ?? {})]
    const previous = Object.fromEntries(ids.map(id => [id, drag.previous.get(id)]))
    return { groupId: grid.groupId, columns: grid.columns, positions, previous, move }
}

export function useWidgetDrag(apps: AppItem[], isAdmin: boolean, reload: () => Promise<void>) {
    const [drag, setDrag] = useState<Drag | null>(null)
    const [preview, setPreview] = useState<ReturnType<typeof previewAt> | null>(null)
    const [expanded, setExpanded] = useState<string[]>([])
    const [saving, setSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!failed) return
        const timer = window.setTimeout(() => setFailed(false), 5000)
        return () => window.clearTimeout(timer)
    }, [failed])

    // Pause over a group to open two more rows. Keep them open until drop
    // so passing the next heading doesn't pull that group out from under us.
    useEffect(() => {
        if (!preview || preview.label === 'gridOutside') return
        const { grid, target } = preview
        if (expanded.includes(grid.groupId) || target.row + target.height - 1 < grid.rows) return
        const timer = window.setTimeout(() => setExpanded(ids => [...ids, grid.groupId]), 250)
        return () => window.clearTimeout(timer)
    }, [preview, expanded])

    const onPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
        if (!isAdmin || !event.isPrimary || event.button !== 0) return
        const target = event.target as Element
        // React also bubbles events from widget dialogs rendered in a portal.
        if (!event.currentTarget.contains(target)) return
        if (target.closest('a,button,[role="button"],input,textarea,select,[contenteditable]')) return
        if (event.pointerType !== 'mouse' && !target.closest('.widget-title')) return
        // Suppress the enclosing group's native drag even during a save.
        event.preventDefault()
        if (saving || drag) return
        event.currentTarget.setPointerCapture(event.pointerId)
        setFailed(false)
        setDrag(beginDrag(apps, event))
    }, [apps, drag, isAdmin, saving])

    useLayoutEffect(() => {
        if (!drag) return
        const { origin, pointer } = drag
        let frame = 0
        let moved = false
        const cancel = () => {
            setExpanded([])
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
                const next = previewAt(drag, x, y)
                setPreview(prev => prev?.grid === next.grid && prev.target.row === next.target.row && prev.target.col === next.target.col &&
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
            const result = previewAt(drag, event.clientX, event.clientY)
            const { col, row } = result.target
            if (!result.valid || (result.grid === drag.source && col === origin.col && row === origin.row)) return
            setSaving(true)
            try {
                await apiPut('/api/widgets/layout', layoutRequest(drag, result))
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
    }, [drag, isAdmin, reload])

    return useMemo(() => ({ onPointerDown, preview, expanded, saving, failed }), [onPointerDown, preview, expanded, saving, failed])
}
