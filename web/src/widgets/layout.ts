import type { WidgetKind } from '../types'

// Dimensions are rows × columns. One cell is square at every breakpoint.
export const widgetSizes = { small: '1×1', wide: '1×2', large: '2×2' } as const
export type WidgetSize = keyof typeof widgetSizes

export const defaultWidgetSizes: Record<WidgetKind, WidgetSize> = {
    weather: 'large',
    timezones: 'wide',
    metrics: 'wide',
    holidays: 'large',
    docker: 'small',
    notes: 'small',
    rss: 'wide',
    currency: 'large',
}

export function widgetSizeFor(kind: WidgetKind, saved: unknown): WidgetSize {
    if (saved === 'small' || saved === 'wide' || saved === 'large') return saved
    if (kind === 'rss' && saved === 'tall') return 'large'
    return defaultWidgetSizes[kind]
}
