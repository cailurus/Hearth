import { useEffect, useRef, useState } from 'react'
import { apiGet } from '../api'
import i18n from '../i18n'
import type { AppItem, HostMetrics, Weather } from '../types'
import { safeParseJSON, widgetCountries, widgetKindFromUrl, widgetQueryFromUrl } from '../utils'
import { usePageVisible } from './usePageVisible'
import { widgetWeather, weatherExpired } from '../utils/weatherLocation'
import { getWidget } from '../widgets/registry'
import type { WidgetSlice } from '../widgets/types'
import { getWidgetStatus } from '../utils/widgetStatus'

export interface UseWidgetsResult {
    notesKey: string
    byId: Map<string, WidgetSlice>
    metrics: HostMetrics | null
    metricsErr: string | null
    netRate: { upBps: number; downBps: number } | null
}

interface UseWidgetsOptions {
    notesKey: string
    apps: AppItem[]
    lang: 'zh' | 'en'
    defaultCity?: string
    defaultLat?: number
    defaultLon?: number
}

interface ActiveWidget {
    key: string
    configKey: string
    dispose: () => void
}

function configObject(value: unknown): object {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function useWidgets({ apps, lang, notesKey, defaultCity, defaultLat, defaultLon }: UseWidgetsOptions): UseWidgetsResult {
    const [byId, setById] = useState<Map<string, WidgetSlice>>(() => new Map())
    const activeRef = useRef(new Map<string, ActiveWidget>())
    const visible = usePageVisible()
    const [metrics, setMetrics] = useState<HostMetrics | null>(null)
    const [metricsErr, setMetricsErr] = useState<string | null>(null)
    const [netRate, setNetRate] = useState<{ upBps: number; downBps: number } | null>(null)
    const lastMetricsRef = useRef<HostMetrics | null>(null)

    useEffect(() => {
        const active = activeRef.current
        if (!visible) {
            active.forEach(widget => {
                widget.dispose()
                widget.key = ''
            })
            lastMetricsRef.current = null
            return
        }
        const liveIDs = new Set<string>()

        for (const app of apps) {
            const kind = widgetKindFromUrl(app.url)
            const spec = kind ? getWidget(kind) : undefined
            if (!kind || !spec?.fetchData) continue
            const fetchData = spec.fetchData
            liveIDs.add(app.id)
            const saved = safeParseJSON(app.description)
            const fetchConfig = { ...configObject(spec.defaultConfig), ...configObject(saved) } as Record<string, unknown>
            // Resizing a card shouldn't evict its data or restart the poll timer.
            delete fetchConfig.size
            let cfg: object = fetchConfig
            if (kind === 'weather') {
                cfg = widgetWeather(saved, widgetQueryFromUrl(app.url), { city: defaultCity ?? '', lat: defaultLat, lon: defaultLon })
            } else if (kind === 'holidays') {
                cfg = { countries: widgetCountries(saved?.countries, app.url) }
            }
            const configKey = JSON.stringify([kind, cfg])
            const key = `${lang}:${configKey}`
            const previous = active.get(app.id)
            if (previous?.key === key) continue
            previous?.dispose()

            let disposed = false
            let controller: AbortController | null = null
            let timer: number | undefined
            const rawInterval = spec.pollIntervalMs
            const interval = typeof rawInterval === 'function' ? rawInterval(cfg) : rawInterval
            const baseInterval = typeof interval === 'number' && interval > 0 ? interval : undefined
            let failures = 0

            const load = async (force = false) => {
                if (disposed || (controller && !force)) return
                if (timer !== undefined) window.clearTimeout(timer)
                controller?.abort()
                const current = new AbortController()
                controller = current
                let timedOut = false
                let nextInterval = baseInterval
                const timeout = window.setTimeout(() => {
                    timedOut = true
                    current.abort()
                }, 25000)

                setById((prev) => {
                    const slice = prev.get(app.id)
                    if (!slice) return prev
                    const next = new Map(prev)
                    next.set(app.id, { ...slice, loading: slice.data == null, refreshing: slice.data != null })
                    return next
                })

                try {
                    const data = await fetchData(cfg, current.signal, { force, lang })
                    if (disposed || current.signal.aborted || controller !== current) return
                    const status = getWidgetStatus(data)
                    failures = 0
                    if (status.refreshing) nextInterval = 2000
                    else if (status.warning) nextInterval = Math.min(baseInterval ?? 60000, 15000)
                    setById((prev) => {
                        const next = new Map(prev)
                        next.set(app.id, {
                            kind, data, error: null, refresh: () => { void load(true) },
                            loading: false, refreshing: status.refreshing,
                        })
                        return next
                    })
                } catch (error) {
                    if (disposed || controller !== current || (current.signal.aborted && !timedOut)) return
                    failures = Math.min(6, failures + 1)
                    nextInterval = Math.min(60000, 2000 * 2 ** (failures - 1))
                    setById((prev) => {
                        const slice = prev.get(app.id)
                        if (!slice) return prev
                        const next = new Map(prev)
                        next.set(app.id, {
                            ...slice,
                            data: kind === 'weather' && weatherExpired(slice.data as Weather | null) ? null : slice.data,
                            error: timedOut ? i18n.t('widgets:requestTimeout')
                                : error instanceof Error ? error.message : i18n.t('common:widgetError'),
                            loading: false, refreshing: false,
                        })
                        return next
                    })
                } finally {
                    window.clearTimeout(timeout)
                    if (!disposed && controller === current) {
                        controller = null
                        if (nextInterval !== undefined) timer = window.setTimeout(() => { void load() }, nextInterval)
                    }
                }
            }

            active.set(app.id, {
                key, configKey,
                dispose: () => {
                    disposed = true
                    controller?.abort()
                    if (timer !== undefined) window.clearTimeout(timer)
                },
            })
            setById((prev) => {
                const old = previous?.configKey === configKey ? prev.get(app.id) : undefined
                const data = kind === 'weather' && weatherExpired(old?.data as Weather | null) ? null : old?.data ?? null
                const next = new Map(prev)
                next.set(app.id, {
                    kind, data, error: null,
                    refresh: () => { void load(true) }, loading: data == null, refreshing: data != null,
                })
                return next
            })
            void load()
        }

        for (const [id, widget] of active) {
            if (!liveIDs.has(id)) {
                widget.dispose()
                active.delete(id)
            }
        }
        setById((prev) => {
            if ([...prev.keys()].every((id) => liveIDs.has(id))) return prev
            return new Map([...prev].filter(([id]) => liveIDs.has(id)))
        })
    }, [apps, lang, visible, defaultCity, defaultLat, defaultLon])

    useEffect(() => {
        const active = activeRef.current
        return () => {
            active.forEach((widget) => widget.dispose())
            active.clear()
        }
    }, [])

    const metricIntervals = apps.filter((app) => widgetKindFromUrl(app.url) === 'metrics').map((app) => {
        const seconds = Number(safeParseJSON(app.description)?.refreshSec)
        return (seconds === 1 || seconds === 10 ? seconds : 5) * 1000
    })
    const metricsInterval = metricIntervals.length > 0 ? Math.min(...metricIntervals) : null
    useEffect(() => {
        if (!visible) return
        if (metricsInterval === null) {
            setMetrics(null)
            setMetricsErr(null)
            setNetRate(null)
            lastMetricsRef.current = null
            return
        }
        let disposed = false
        let timer: number | undefined
        let controller: AbortController | null = null
        const load = async () => {
            controller = new AbortController()
            try {
                const value = await apiGet<HostMetrics>('/api/metrics/host', { signal: controller.signal })
                if (disposed) return
                const previous = lastMetricsRef.current
                if (value.unavailable?.includes('network') || previous?.unavailable?.includes('network')) {
                    setNetRate(null)
                } else if (previous && value.collectedAt > previous.collectedAt) {
                    const seconds = (value.collectedAt - previous.collectedAt) / 1000
                    setNetRate({
                        upBps: Math.max(0, value.netBytesSent - previous.netBytesSent) / seconds,
                        downBps: Math.max(0, value.netBytesRecv - previous.netBytesRecv) / seconds,
                    })
                }
                lastMetricsRef.current = value
                setMetrics(value)
                setMetricsErr(null)
            } catch (error) {
                if (disposed) return
                lastMetricsRef.current = null
                setNetRate(null)
                setMetrics(null)
                setMetricsErr(error instanceof Error ? error.message : i18n.t('common:widgetError'))
            } finally {
                if (!disposed) timer = window.setTimeout(load, metricsInterval)
            }
        }
        void load()
        return () => {
            disposed = true
            controller?.abort()
            if (timer !== undefined) window.clearTimeout(timer)
        }
    }, [metricsInterval, visible])

    return { byId, metrics, metricsErr, netRate, notesKey }
}
