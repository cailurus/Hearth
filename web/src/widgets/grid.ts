import type { WidgetPosition } from '../types'
import type { WidgetSize } from './layout'

export interface GridRect extends WidgetPosition {
    id: string
    width: number
    height: number
}

export function widgetRect(id: string, size: WidgetSize, position: WidgetPosition): GridRect {
    return { id, ...position, width: size === 'small' ? 1 : 2, height: size === 'large' ? 2 : 1 }
}

export function overlaps(a: GridRect, b: GridRect) {
    return a.col < b.col + b.width && b.col < a.col + a.width &&
        a.row < b.row + b.height && b.row < a.row + a.height
}

export function fits(rect: GridRect, columns: number, rows = 1000) {
    return Number.isInteger(rect.col) && Number.isInteger(rect.row) && rect.col > 0 && rect.row > 0 &&
        rect.col + rect.width - 1 <= columns && rect.row + rect.height - 1 <= rows
}

export function dropTarget(cards: GridRect[], target: GridRect, columns: number, rows: number, allowSwap = true) {
    if (!fits(target, columns, rows)) return { label: 'gridOutside' } as const
    const other = cards.find(card => card.id !== target.id && overlaps(card, target))
    if (!other) return { label: 'gridCell' } as const
    if (allowSwap && other.id && target.row === other.row && target.col === other.col &&
        target.width === other.width && target.height === other.height) {
        return { label: 'swapWidgets', swap: other.id } as const
    }
    return { label: 'gridOccupied' } as const
}
