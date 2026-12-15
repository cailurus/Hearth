import { useState, useEffect, useCallback, useRef } from 'react'
import { apiGet } from '../api'
import { browserProbe, isPrivateHost } from '../utils'
import type { AppItem } from '../types'

export interface AppStatusItem {
    id: string
    status: 'up' | 'slow' | 'error' | 'down' | 'unknown'
    statusCode: number
    latencyMs: number
}

interface StatusResponse {
    items: AppStatusItem[]
}

interface UseAppStatusOptions {
    enabled?: boolean
    intervalMs?: number
    /**
     * When true, every app whose URL host parses as a private network
     * target is probed from the browser instead of trusting the backend
     * result. Public targets keep the backend probe (it knows status
     * codes and latency, which we lose under no-cors).
     */
    vpnMode?: boolean
}

/**
 * Extract the host portion of an app URL for `isPrivateHost`. Returns
 * empty string on parse failure (caller treats that as non-private).
 */
function hostOf(url: string): string {
    try {
        return new URL(url).hostname
    } catch {
        return ''
    }
}

export function useAppStatus(
    apps: AppItem[],
    options: UseAppStatusOptions = {}
) {
    const { enabled = true, intervalMs = 60000, vpnMode = false } = options
    const [statusMap, setStatusMap] = useState<Record<string, AppStatusItem>>({})
    const generation = useRef(0)
    const pending = useRef<AbortController | null>(null)

    // Stable refs so the fetch callback can read the latest values
    // without triggering a new interval on every render.
    const appsRef = useRef(apps)
    useEffect(() => { appsRef.current = apps }, [apps])
    const targetsKey = JSON.stringify(apps.filter(a => /^https?:/.test(a.url)).map(a => [a.id, a.url]))

    const fetchStatus = useCallback(async () => {
        if (!enabled || document.hidden || pending.current || targetsKey === '[]') return
        const epoch = generation.current
        const controller = new AbortController()
        pending.current = controller
        let backendItems: AppStatusItem[] = []
        try {
            const data = await apiGet<StatusResponse>('/api/apps/status', { signal: controller.signal })
            backendItems = data.items
        } catch {
            // Status is non-critical; soldier on with empty backend results.
        }
        if (generation.current !== epoch) return

        const map: Record<string, AppStatusItem> = {}
        for (const item of backendItems) {
            map[item.id] = item
        }

        // VPN compat mode: for any app whose URL host is private, keep known
        // HTTP errors, which an opaque browser response cannot detect. Public hosts
        // keep the backend result (we lose status codes / latency under
        // no-cors, which would be a regression for them).
        if (vpnMode) {
            const targets = appsRef.current.filter(
                (a) => a.url.startsWith('http://') || a.url.startsWith('https://'),
            ).filter((a) => map[a.id]?.status !== 'error' && isPrivateHost(hostOf(a.url)))

            await Promise.all(targets.map(async (a) => {
                const start = Date.now()
                const result = await browserProbe(a.url, 5000)
                const latencyMs = Date.now() - start
                if (generation.current !== epoch) return
                map[a.id] = {
                    id: a.id,
                    status: result,
                    statusCode: 0,
                    latencyMs,
                }
            }))
        }

        if (generation.current !== epoch) return
        pending.current = null
        setStatusMap(map)
    }, [enabled, vpnMode, targetsKey])

    useEffect(() => {
        if (!enabled) return
        const epoch = generation.current
        const initial = window.setTimeout(fetchStatus, 0)
        const id = window.setInterval(fetchStatus, intervalMs)
        document.addEventListener('visibilitychange', fetchStatus)
        window.addEventListener('online', fetchStatus)
        return () => {
            generation.current = epoch + 1
            pending.current?.abort()
            pending.current = null
            window.clearTimeout(initial)
            window.clearInterval(id)
            document.removeEventListener('visibilitychange', fetchStatus)
            window.removeEventListener('online', fetchStatus)
        }
    }, [enabled, intervalMs, fetchStatus])

    return { statusMap, refresh: fetchStatus }
}
