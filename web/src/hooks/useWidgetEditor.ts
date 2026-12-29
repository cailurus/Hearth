/**
 * useWidgetEditor — 管理 EditItemDialog 所有状态与逻辑
 */

import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useIconRefresh } from './useIconRefresh'
import { usePendingSave } from './usePendingSave'
import { widgetSizeFor, type WidgetSize } from '../widgets/layout'
import { apiGet, apiPost, apiPut } from '../api'
import type { AppItem, GeocodeResult, IconResolve, WeatherSettings } from '../types'
import {
    normalizeCountryCodes,
    widgetKindFromUrl,
    widgetQueryFromUrl,
    widgetCountries,
    safeParseJSON,
    clocksFromCfg,
    normalizeIanaTimeZone,
    DEFAULT_CLOCKS,
} from '../utils'
import { useCitySearch } from './useCitySearch'
import { widgetWeather, weatherLocation } from '../utils/weatherLocation'

type WidgetKind = import('../types').WidgetKind | null

interface UseWidgetEditorOptions {
    isAdmin: boolean
    lang: 'zh' | 'en'
    updateApp: (id: string, data: {
        groupId: string | null
        name: string
        description: string | null
        url: string
        iconPath: string | null
        iconSource: string | null
    }) => Promise<void>
    reload: () => Promise<void>
    openEditDialog: () => void
    closeEditDialog: () => void
    editDialogOpen: boolean
}

/**
 * Everything the EditItemDialog needs, plus `openEditItem` for callers.
 */
export interface WidgetEditorResult {
    closeEditor: () => Promise<void>
    // Dialog-level
    editErr: string | null
    editItem: AppItem | null
    // Core fields
    editName: string
    setEditName: (v: string) => void
    editDesc: string
    setEditDesc: (v: string) => void
    editUrl: string
    setEditUrl: (v: string) => void
    editIconMode: 'auto' | 'url' | 'lucide'
    setEditIconMode: (v: 'auto' | 'url' | 'lucide') => void
    editIconUrl: string
    setEditIconUrl: (v: string) => void
    editLucideIcon: string | null
    setEditLucideIcon: (v: string | null) => void
    iconResolving: boolean
    fetchingIcon: boolean
    fetchedIconPreview: string | null
    onFetchIcon: () => void
    saveItem: (e: FormEvent) => void
    // Widget kind
    widgetKind: WidgetKind
    onSaveWidget: () => Promise<void>
    widgetSaving: boolean
    // Weather
    wCity: string
    setWCity: (v: string) => void
    pickWCity: (v: string, option?: GeocodeResult) => void
    setCityQuery: (v: string) => void
    cityOptions: GeocodeResult[]
    // Metrics
    mRefreshSec: 1 | 5 | 10
    setMRefreshSec: (v: 1 | 5 | 10) => void
    mShowCpu: boolean
    setMShowCpu: (v: boolean) => void
    mShowMem: boolean
    setMShowMem: (v: boolean) => void
    mShowDisk: boolean
    setMShowDisk: (v: boolean) => void
    mShowNet: boolean
    setMShowNet: (v: boolean) => void
    hCountryCodes: string[]
    setHCountryCodes: (v: string[]) => void
    hCountryQuery: string
    setHCountryQuery: (v: string) => void
    // Timezones
    tzClocks: Array<{ city: string; timezone: string }>
    setTzClocks: React.Dispatch<React.SetStateAction<Array<{ city: string; timezone: string }>>>
    // Docker
    dRefreshSec: 5 | 10 | 30
    setDRefreshSec: (v: 5 | 10 | 30) => void
    // RSS
    rssFeeds: string[]
    setRssFeeds: React.Dispatch<React.SetStateAction<string[]>>
    widgetSize: WidgetSize
    setWidgetSize: (size: WidgetSize) => void
    // Currency
    cPairs: string[]
    setCPairs: React.Dispatch<React.SetStateAction<string[]>>
    // Opener
    openEditItem: (item: AppItem) => void
}

export function useWidgetEditor({
    isAdmin,
    lang,
    updateApp,
    reload,
    openEditDialog,
    closeEditDialog,
    editDialogOpen,
}: UseWidgetEditorOptions): WidgetEditorResult {
    // ── state ──────────────────────────────────────────────────────
    const [editErr, setEditErr] = useState<string | null>(null)
    const [editItem, setEditItem] = useState<AppItem | null>(null)
    const [editName, setEditName] = useState('')
    const [editDesc, setEditDesc] = useState('')
    const [editUrl, setEditUrl] = useState('')
    const [editIconMode, setEditIconMode] = useState<'auto' | 'url' | 'lucide'>('auto')
    const [editIconUrl, setEditIconUrl] = useState('')
    const [editLucideIcon, setEditLucideIcon] = useState<string | null>(null)
    const [iconResolving, setIconResolving] = useState(false)
    const [widgetSaving, setWidgetSaving] = useState(false)

    const { pending: fetchingIcon, result: fetchedIcon, error: iconError, refresh, reset: resetIcon } = useIconRefresh()

    const [widgetKind, setWidgetKind] = useState<WidgetKind>(null)
    const [wLocation, setWLocation] = useState<WeatherSettings>({ city: '' })
    const wCity = wLocation.city
    const setWCity = useCallback((city: string) => setWLocation(weatherLocation(city)), [])
    const pickWCity = useCallback((city: string, option?: GeocodeResult) => setWLocation(weatherLocation(city, option)), [])
    const [cityQuery, setCityQuery] = useState('')

    const [hCountryCodes, setHCountryCodes] = useState<string[]>(['CN', 'US'])
    const [hCountryQuery, setHCountryQuery] = useState('')

    const [tzClocks, setTzClocks] = useState<Array<{ city: string; timezone: string }>>([...DEFAULT_CLOCKS])

    const [mShowCpu, setMShowCpu] = useState(true)
    const [mShowMem, setMShowMem] = useState(true)
    const [mShowDisk, setMShowDisk] = useState(true)
    const [mShowNet, setMShowNet] = useState(true)
    const [mRefreshSec, setMRefreshSec] = useState<1 | 5 | 10>(5)

    // Docker
    const [dRefreshSec, setDRefreshSec] = useState<5 | 10 | 30>(10)

    // RSS
    const [rssFeeds, setRssFeeds] = useState<string[]>([])
    const [widgetSize, setWidgetSize] = useState<WidgetSize>('wide')

    // Currency
    const [cPairs, setCPairs] = useState<string[]>(['USD-CNY', 'EUR-JPY', 'GBP-USD', 'EUR-USD'])

    // ── refs ───────────────────────────────────────────────────────
    const widgetLastSavedDescRef = useRef<string | null>(null)
    const { schedule, flush, cancel, error: saveError } = usePendingSave()

    // ── city search ───────────────────────────────────────────────
    const citySearch = useCitySearch({
        enabled: editDialogOpen && (widgetKind === 'weather' || widgetKind === 'timezones'),
        query: cityQuery,
        lang,
    })

    const handleFetchIcon = useCallback(async () => {
        const url = editUrl.trim()
        if (!url) return
        const icon = await refresh(url)
        if (icon?.iconPath) {
            setEditIconMode('auto')
            setEditLucideIcon(null)
            setEditIconUrl('')
        }
    }, [editUrl, refresh])

    // ── openEditItem ──────────────────────────────────────────────
    const openEditItem = useCallback((item: AppItem) => {
        if (!isAdmin) return
        widgetLastSavedDescRef.current = null
        setEditErr(null)
        setEditItem(item)
        setEditName(item.name)
        setEditDesc(item.description ?? '')
        setEditUrl(item.url)

        // Initialize icon mode based on existing icon
        if (item.iconPath?.startsWith('lucide:')) {
            setEditLucideIcon(item.iconPath.slice('lucide:'.length))
            setEditIconMode('lucide')
            setEditIconUrl('')
        } else if (item.iconSource === 'url') {
            setEditLucideIcon(null)
            setEditIconMode('url')
            setEditIconUrl(item.iconPath ?? '')
        } else {
            setEditLucideIcon(null)
            setEditIconMode('auto')
            setEditIconUrl('')
        }
        setIconResolving(false)
        resetIcon()

        const widgetType = widgetKindFromUrl(item.url)
        if (widgetType) {
            setWidgetKind(widgetType)
            const cfg = safeParseJSON(item.description)
            setWidgetSize(widgetSizeFor(widgetType, cfg?.size))
            if (widgetType === 'weather') {
                const location = widgetWeather(cfg, widgetQueryFromUrl(item.url), { city: '' })
                setWLocation(location)
                setCityQuery('')
            }
            if (widgetType === 'timezones') {
                setTzClocks(clocksFromCfg(cfg))
                setCityQuery('')
            }
            if (widgetType === 'metrics') {
                setMShowCpu(cfg?.showCpu !== false)
                setMShowMem(cfg?.showMem !== false)
                setMShowDisk(cfg?.showDisk !== false)
                setMShowNet(cfg?.showNet !== false)
                const rs = Number(cfg?.refreshSec)
                setMRefreshSec(rs === 1 || rs === 10 ? rs : 5)
            }
            if (widgetType === 'holidays') {
                setHCountryCodes(widgetCountries(cfg?.countries, item.url))
                setHCountryQuery('')
                setCityQuery('')
            }
            if (widgetType === 'docker') {
                const rs = Number(cfg?.refreshSec)
                setDRefreshSec(rs === 5 || rs === 30 ? rs : 10)
            }
            if (widgetType === 'currency') {
                const pairs = Array.isArray(cfg?.pairs) ? (cfg?.pairs as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean) : ['USD-CNY', 'EUR-CNY']
                setCPairs(pairs)
            }
            if (widgetType === 'rss') {
                const feeds = Array.isArray(cfg?.feeds) ? (cfg?.feeds as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean) : []
                setRssFeeds(feeds)
            }
        } else {
            setWidgetKind(null)
        }
        openEditDialog()
    }, [isAdmin, openEditDialog, resetIcon])

    // ── effects ───────────────────────────────────────────────────

    const autoDescription = (() => {
        switch (widgetKind) {
            case 'metrics': return JSON.stringify({
                showCpu: mShowCpu, showMem: mShowMem, showDisk: mShowDisk, showNet: mShowNet, refreshSec: mRefreshSec, size: widgetSize,
            })
            case 'holidays': return JSON.stringify({ countries: normalizeCountryCodes(hCountryCodes), size: widgetSize })
            case 'docker': return JSON.stringify({ refreshSec: dRefreshSec, size: widgetSize })
            case 'notes': return JSON.stringify({ size: widgetSize })
            default: return null
        }
    })()
    useEffect(() => {
        if (!isAdmin || !editDialogOpen || !editItem || autoDescription === null) {
            cancel()
            return
        }
        // Compare the editor's normalized values, including legacy URL defaults.
        if (widgetLastSavedDescRef.current === null) {
            widgetLastSavedDescRef.current = autoDescription
            return
        }
        schedule(async () => {
            if (widgetLastSavedDescRef.current === autoDescription) return
            const { id, groupId, name, url, iconPath, iconSource } = editItem
            await apiPut(`/api/apps/${id}`, { groupId, name, url, iconPath, iconSource, description: autoDescription })
            widgetLastSavedDescRef.current = autoDescription
            await reload()
        }, 450)
    }, [isAdmin, editDialogOpen, editItem, autoDescription, schedule, cancel, reload])

    const closeEditor = async () => {
        if (await flush()) closeEditDialog()
    }

    // ── handleSaveWidget (weather / timezones) ──────────
    const handleSaveWidget = useCallback(async () => {
        if (!editItem || !widgetKind) return
        if (widgetKind !== 'weather' && widgetKind !== 'timezones' && widgetKind !== 'rss' && widgetKind !== 'currency') return

        const snapshot = { ...editItem }
        const kind = widgetKind
        const locationSnapshot = { ...wLocation, city: wCity.trim() }
        const clocksSnapshot = tzClocks.map((c) => ({ ...c }))
        const cPairsSnapshot = [...cPairs]
        const rssFeedsSnapshot = [...rssFeeds]
        setWidgetSaving(true)
        setEditErr(null)

        const itemId = snapshot.id

        try {
            let description: string | null = null

            if (kind === 'weather') {
                const location = locationSnapshot.city ? { ...locationSnapshot, followDefault: false } : { followDefault: true }
                description = JSON.stringify({ ...location, size: widgetSize })
            } else if (kind === 'timezones') {
                const resolved = await Promise.all(clocksSnapshot.map(async (clock, index) => {
                    const city = clock.city.trim()
                    if (!city) return DEFAULT_CLOCKS[index]
                    if (normalizeIanaTimeZone(clock.timezone, '')) return { city, timezone: clock.timezone }
                    const params = new URLSearchParams({ city, lang })
                    const result = await apiGet<{ city: string; timezone: string }>(`/api/widgets/timezone?${params}`)
                    if (!normalizeIanaTimeZone(result.timezone, '')) {
                        throw new Error(lang === 'zh' ? '无法确定城市时区' : 'City time zone unavailable')
                    }
                    return { city: result.city || city, timezone: result.timezone }
                }))
                description = JSON.stringify({ clocks: resolved, size: widgetSize })
            } else if (kind === 'currency') {
                const pairs = cPairsSnapshot.map((p) => p.trim().toUpperCase()).filter(Boolean)
                description = JSON.stringify({ pairs, size: widgetSize })
            } else if (kind === 'rss') {
                const feeds = rssFeedsSnapshot.map((f) => f.trim()).filter(Boolean)
                description = JSON.stringify({ feeds, size: widgetSize })
            }

            if (description == null) return

            await apiPut(`/api/apps/${itemId}`, {
                groupId: snapshot.groupId,
                name: snapshot.name,
                description,
                url: snapshot.url,
                iconPath: snapshot.iconPath,
                iconSource: snapshot.iconSource,
            })

            widgetLastSavedDescRef.current = description
            await reload()
            closeEditDialog()
        } catch (error) {
            setEditErr(error instanceof Error ? error.message : 'failed')
        } finally {
            setWidgetSaving(false)
        }
    }, [editItem, widgetKind, lang, wCity, wLocation, tzClocks, cPairs, rssFeeds, widgetSize, closeEditDialog, reload])

    // ── saveItem (links only) ──────
    const saveItem = useCallback(async (e: FormEvent) => {
        e.preventDefault()
        if (!isAdmin || !editItem || fetchingIcon || iconResolving) return
        setEditErr(null)

        if (widgetKind) return
        const name = editName.trim()
        const url = editUrl.trim()
        if (!name || !url) return
        const description = editDesc || null

        let iconPath: string | null = editItem.iconPath
        let iconSource: string | null = editItem.iconSource

        if (editIconMode === 'lucide' && editLucideIcon) {
            iconPath = `lucide:${editLucideIcon}`
            iconSource = 'lucide'
        } else if (editIconMode === 'url' && editIconUrl.trim()) {
            iconPath = editIconUrl.trim()
            iconSource = 'url'
        } else if (editIconMode === 'auto') {
            // A failed manual attempt must not retry on Save or erase the last good icon.
            let icon = fetchedIcon
            if (!icon && !iconError && (url !== editItem.url || !iconPath)) {
                setIconResolving(true)
                try {
                    icon = await apiPost<IconResolve>('/api/icon/resolve', { url })
                } catch {
                    // The link can still be saved with its current icon.
                } finally {
                    setIconResolving(false)
                }
            }
            if (icon?.iconPath) {
                iconPath = icon.iconPath
                iconSource = icon.iconSource
            }
        }

        try {
            await updateApp(editItem.id, {
                groupId: editItem.groupId,
                name,
                description,
                url,
                iconPath,
                iconSource,
            })
            closeEditDialog()
            setEditItem(null)
        } catch (e2) {
            setEditErr(e2 instanceof Error ? e2.message : 'failed')
        }
    }, [isAdmin, editItem, editName, editDesc, editUrl, editIconMode, editIconUrl, editLucideIcon, fetchedIcon, iconError, fetchingIcon, iconResolving, widgetKind, updateApp, closeEditDialog])

    // ── return ────────────────────────────────────────────────────
    return {
        closeEditor,
        editErr: editErr || iconError || saveError,
        editItem,
        editName,
        setEditName,
        editDesc,
        setEditDesc,
        editUrl,
        setEditUrl: value => {
            resetIcon()
            setEditUrl(value)
        },
        editIconMode,
        setEditIconMode: mode => {
            resetIcon()
            setEditIconMode(mode)
        },
        editIconUrl,
        setEditIconUrl: value => {
            resetIcon()
            setEditIconUrl(value)
        },
        editLucideIcon,
        setEditLucideIcon,
        iconResolving,
        fetchingIcon,
        fetchedIconPreview: fetchedIcon?.iconUrl ?? null,
        onFetchIcon: handleFetchIcon,
        saveItem,
        widgetKind,
        onSaveWidget: handleSaveWidget,
        widgetSaving,
        wCity,
        setWCity,
        pickWCity,
        setCityQuery,
        cityOptions: citySearch.options,
        mRefreshSec,
        setMRefreshSec,
        mShowCpu,
        setMShowCpu,
        mShowMem,
        setMShowMem,
        mShowDisk,
        setMShowDisk,
        mShowNet,
        setMShowNet,
        hCountryCodes,
        setHCountryCodes,
        hCountryQuery,
        setHCountryQuery,
        tzClocks,
        setTzClocks,
        dRefreshSec,
        setDRefreshSec,
        rssFeeds,
        setRssFeeds,
        widgetSize,
        setWidgetSize,
        cPairs,
        setCPairs,
        openEditItem,
    }
}
