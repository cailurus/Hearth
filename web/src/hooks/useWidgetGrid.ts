import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppItem } from '../types'
import { safeParseJSON, widgetKindFromUrl } from '../utils/helpers'
import { fits, overlaps, widgetRect, type GridRect } from '../widgets/grid'
import { widgetSizeFor } from '../widgets/layout'

// Leave old, new and conflicting cards in normal CSS grid flow. Explicit
// placements reserve their entire footprint before the browser fills gaps.
function widgetCards(items: AppItem[], columns: number) {
    const pinned: GridRect[] = []
    return items.map(item => {
        if (item.source === 'docker') return null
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
