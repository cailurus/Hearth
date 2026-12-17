/**
 * useCitySearch - 城市搜索防抖
 */

import { useState, useEffect, useMemo, useRef } from 'react'
import { apiGet } from '../api'
import type { GeocodeResult, GeocodeResponse } from '../types'
import { weatherCoordinates } from '../utils/weatherLocation'

interface UseCitySearchOptions {
    enabled: boolean
    query: string
    lang: 'zh' | 'en'
    debounceMs?: number
}

interface UseCitySearchResult {
    options: GeocodeResult[]
    loading: boolean
    clear: () => void
}

export function useCitySearch({
    enabled,
    query,
    lang,
    debounceMs = 250,
}: UseCitySearchOptions): UseCitySearchResult {
    const search = useMemo(() => {
        const trimmed = (query || '').trim()
        return enabled && trimmed.length >= 2 ? { query: trimmed, lang, debounceMs } : null
    }, [enabled, query, lang, debounceMs])
    const [result, setResult] = useState<{ search: typeof search; options: GeocodeResult[] } | null>(null)
    const seqRef = useRef(0)

    useEffect(() => {
        if (!search) return
        const seq = ++seqRef.current
        const controller = new AbortController()

        const timer = window.setTimeout(async () => {
            try {
                const res = await apiGet<GeocodeResponse>(
                    `/api/widgets/geocode?${new URLSearchParams({ query: search.query, lang: search.lang })}`,
                    { signal: controller.signal },
                )

                if (controller.signal.aborted || seq !== seqRef.current) return

                const unique = new Map<string, GeocodeResult>()
                for (const result of res?.results || []) {
                    if (result.displayName && !unique.has(result.displayName)) {
                        unique.set(result.displayName, { displayName: result.displayName, timezone: result.timezone, ...weatherCoordinates(result) })
                    }
                }
                setResult({ search, options: [...unique.values()].slice(0, 12) })
            } catch {
                if (controller.signal.aborted || seq !== seqRef.current) return
                setResult({ search, options: [] })
            }
        }, search.debounceMs)

        return () => {
            window.clearTimeout(timer)
            controller.abort()
        }
    }, [search])

    const clear = () => {
        setResult({ search, options: [] })
        seqRef.current++
    }

    const options = result?.search === search ? result.options : []
    const loading = !!search && result?.search !== search
    return { options, loading, clear }
}
