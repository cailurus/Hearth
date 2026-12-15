import type { WidgetKind } from '../types'

// Dimensions are rows × columns. One cell is square at every breakpoint.
export const widgetSizes = { small: '1×1', wide: '1×2', large: '2×2' } as const
export type WidgetSize = keyof typeof widgetSizes

// The first layout is the default for new cards and unsupported saved sizes.
export const layouts: Record<WidgetKind, readonly [WidgetSize, ...WidgetSize[]]> = {
    weather: ['large'],
    timezones: ['large'],
    metrics: ['large', 'wide'],
    holidays: ['large', 'wide'],
    docker: ['small', 'wide'],
    notes: ['small', 'wide'],
    rss: ['wide', 'large'],
    currency: ['large', 'wide'],
}

export function widgetSizeFor(kind: WidgetKind, saved?: unknown): WidgetSize {
    const sizes = layouts[kind]
    const requested = kind === 'rss' && saved === 'tall' ? 'large' : saved
    return sizes.find(size => size === requested) ?? sizes[0]
}
