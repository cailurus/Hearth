import { usePendingSave } from './usePendingSave'
/**
 * useSettingsDraft - 设置草稿管理和自动保存
 */

import { useState, useCallback, useEffect, useMemo } from 'react'
import type { Settings } from '../types'

export type SiteDraft = Pick<Settings, 'siteTitle' | 'background' | 'time' | 'language' | 'greeting' | 'weather'>

interface UseSettingsDraftOptions {
    settings: Settings | null
    isAdmin: boolean
    systemTimezone: string
    onSave: (settings: Settings) => Promise<void>
}

export interface UseSettingsDraftResult {
    draft: SiteDraft | null
    setDraft: React.Dispatch<React.SetStateAction<SiteDraft | null>>
    saveError: string | null
    flush: () => Promise<boolean>
    saveDraft: (draft: SiteDraft, mode: 'now' | 'debounce') => void
}

export function useSettingsDraft({
    settings,
    isAdmin,
    systemTimezone,
    onSave,
}: UseSettingsDraftOptions): UseSettingsDraftResult {
    const [edited, setEdited] = useState<SiteDraft | null>(null)
    if (!isAdmin && edited) setEdited(null)
    const { schedule, flush, cancel, error } = usePendingSave()
    useEffect(() => {
        if (!isAdmin) cancel()
    }, [isAdmin, cancel])

    const initial = useMemo(() => {
        if (!settings) return null
        const allowedIntervals = new Set(['0', '1h', '3h', '6h', '12h', '24h'])
        const providerRaw = String(settings.background?.provider ?? '').trim() || 'default'
        const provider = providerRaw === 'bing' ? 'bing_daily' : providerRaw
        const intervalRaw = String(settings.background?.interval ?? '').trim()
        const interval =
            provider === 'bing_daily'
                ? '24h'
                : provider === 'default'
                    ? '0'
                    : allowedIntervals.has(intervalRaw)
                        ? intervalRaw
                        : '0'

        return {
            siteTitle: settings.siteTitle,
            language: settings.language || 'zh',
            background: { ...settings.background, provider, interval },
            time: settings.time ? { ...settings.time, timezone: systemTimezone } : settings.time,
            greeting: settings.greeting ?? { enabled: true },
            weather: settings.weather ?? { city: '' },
        }
    }, [settings, systemTimezone])
    const draft = edited ?? initial
    const setDraft = useCallback<UseSettingsDraftResult['setDraft']>((action) => {
        setEdited(typeof action === 'function' ? action(draft) : action)
    }, [draft])

    const saveDraft = useCallback<UseSettingsDraftResult['saveDraft']>((next, timing) => {
        if (!isAdmin || !settings) return
        schedule(() => onSave({
            ...settings,
            ...next,
            time: { ...next.time, mode: 'digital', timezone: systemTimezone },
            weather: { ...next.weather, city: next.weather.city.trim() },
        }), timing === 'now' ? 0 : 300)
    }, [isAdmin, settings, onSave, systemTimezone, schedule])

    return { draft, setDraft, saveError: error, saveDraft, flush }
}
