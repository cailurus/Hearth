import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, apiPut, apiDelete } from '../api'
import type { AppItem, BackgroundInfo, Group, Settings } from '../types'

type Me = { admin: boolean; username?: string; mustChangePassword?: boolean }

interface DashboardState {
    notesRevision: number
    me: Me | null
    settings: Settings | null
    bg: BackgroundInfo | null
    groups: Group[]
    apps: AppItem[]
    loading: boolean
    error: string | null
}

interface DashboardActions {
    reload: () => Promise<void>
    restored: () => Promise<void>
    login: (username: string, password: string) => Promise<void>
    logout: () => Promise<void>
    updateSettings: (settings: Settings) => Promise<void>
    createGroup: (name: string, kind: 'system' | 'app' | 'bookmark') => Promise<Group>
    updateGroup: (id: string, name: string) => Promise<void>
    deleteGroup: (id: string) => Promise<void>
    reorderGroups: (ids: string[]) => Promise<void>
    createApp: (data: CreateAppData) => Promise<AppItem>
    updateApp: (id: string, data: UpdateAppData) => Promise<void>
    deleteApp: (id: string) => Promise<void>
    reorderApps: (groupId: string | null, ids: string[]) => Promise<void>
    refreshBackground: () => Promise<void>
}

interface CreateAppData {
    groupId: string | null
    name: string
    description: string | null
    url: string
    iconPath: string | null
    iconSource: string | null
}

interface UpdateAppData {
    groupId: string | null
    name: string
    description: string | null
    url: string
    iconPath: string | null
    iconSource: string | null
}

export function useDashboard(): [DashboardState, DashboardActions] {
    const [state, setState] = useState<DashboardState>({
        notesRevision: 0,
        me: null,
        settings: null,
        bg: null,
        groups: [],
        apps: [],
        loading: true,
        error: null,
    })

    const active = useRef<AbortController | null>(null)
    const retryTimer = useRef<number | undefined>(undefined)
    const failures = useRef(0)
    const settingsRevision = useRef(0)

    const reload = useCallback(async function load() {
        window.clearTimeout(retryTimer.current)
        active.current?.abort()
        const controller = new AbortController()
        active.current = controller
        const { signal } = controller
        const revision = settingsRevision.current
        let failed = false
        const optional = async <K extends 'me' | 'settings' | 'bg'>(key: K, path: string) => {
            try {
                const data = await apiGet<DashboardState[K]>(path, { signal, timeoutMs: 8000 })
                if (signal.aborted || (key === 'settings' && revision !== settingsRevision.current)) return
                setState(prev => ({ ...prev, [key]: data }))
            } catch {
                failed = true
                if (key === 'me' && !signal.aborted) setState(prev => ({ ...prev, me: null }))
            }
        }
        const core = async () => {
            try {
                const [groups, apps] = await Promise.all([
                    apiGet<Group[]>('/api/groups', { signal, timeoutMs: 8000 }),
                    apiGet<AppItem[]>('/api/apps', { signal, timeoutMs: 8000 }),
                ])
                if (signal.aborted) return
                if (!Array.isArray(groups) || !Array.isArray(apps)) throw new Error('Invalid dashboard data')
                setState(prev => ({ ...prev, groups, apps, loading: false, error: null }))
            } catch (err) {
                failed = true
                if (!signal.aborted) setState(prev => ({ ...prev, loading: false,
                    error: err instanceof Error ? err.message : 'Failed to load dashboard' }))
            }
        }
        await Promise.all([core(), optional('me', '/api/auth/me'), optional('settings', '/api/settings'), optional('bg', '/api/background')])
        if (signal.aborted) return
        active.current = null
        failures.current = failed ? Math.min(failures.current + 1, 6) : 0
        // Reconcile Docker labels even when the initial snapshot was empty.
        const delay = failed ? Math.min(30000, 1000 * 2 ** (failures.current - 1)) : 30000
        if (!document.hidden) retryTimer.current = window.setTimeout(load, delay)
    }, [])

    useEffect(() => {
        const resume = () => {
            window.clearTimeout(retryTimer.current)
            if (!document.hidden && !active.current) void reload()
        }
        retryTimer.current = window.setTimeout(resume, 0)
        window.addEventListener('online', resume)
        window.addEventListener('focus', resume)
        document.addEventListener('visibilitychange', resume)
        return () => {
            active.current?.abort()
            active.current = null
            window.clearTimeout(retryTimer.current)
            window.removeEventListener('online', resume)
            window.removeEventListener('focus', resume)
            document.removeEventListener('visibilitychange', resume)
        }
    }, [reload])

    const restored = useCallback(async () => {
        settingsRevision.current++
        setState(prev => ({ ...prev, settings: null, notesRevision: prev.notesRevision + 1 }))
        await reload()
    }, [reload])

    const login = useCallback(
        async (username: string, password: string) => {
            await apiPost('/api/auth/login', { username, password })
            await reload()
        },
        [reload]
    )

    const logout = useCallback(async () => {
        await apiPost('/api/auth/logout')
        active.current?.abort()
        setState((prev) => ({ ...prev, me: { admin: false } }))
    }, [])

    const updateSettings = useCallback(
        async (settings: Settings) => {
            await apiPut('/api/settings', settings)
            settingsRevision.current++
            setState((prev) => ({ ...prev, settings }))
        },
        []
    )

    const createGroup = useCallback(
        async (name: string, kind: 'system' | 'app' | 'bookmark') => {
            const group = await apiPost<Group>('/api/groups', { name, kind })
            await reload()
            return group
        },
        [reload]
    )

    const updateGroup = useCallback(
        async (id: string, name: string) => {
            await apiPut(`/api/groups/${id}`, { name })
            await reload()
        },
        [reload]
    )

    const deleteGroup = useCallback(
        async (id: string) => {
            await apiDelete(`/api/groups/${id}`)
            await reload()
        },
        [reload]
    )

    const reorderGroups = useCallback(
        async (ids: string[]) => {
            await apiPost('/api/groups/reorder', { ids })
            await reload()
        },
        [reload]
    )

    const createApp = useCallback(
        async (data: CreateAppData) => {
            const app = await apiPost<AppItem>('/api/apps', data)
            await reload()
            return app
        },
        [reload]
    )

    const updateApp = useCallback(
        async (id: string, data: UpdateAppData) => {
            await apiPut(`/api/apps/${id}`, data)
            await reload()
        },
        [reload]
    )

    const deleteApp = useCallback(
        async (id: string) => {
            await apiDelete(`/api/apps/${id}`)
            await reload()
        },
        [reload]
    )

    const reorderApps = useCallback(
        async (groupId: string | null, ids: string[]) => {
            await apiPost('/api/apps/reorder', { groupId, ids })
            await reload()
        },
        [reload]
    )

    const refreshBackground = useCallback(async () => {
        await apiPost('/api/background/refresh')
        await reload()
    }, [reload])

    const actions: DashboardActions = {
        reload,
        restored,
        login,
        logout,
        updateSettings,
        createGroup,
        updateGroup,
        deleteGroup,
        reorderGroups,
        createApp,
        updateApp,
        deleteApp,
        reorderApps,
        refreshBackground,
    }

    return [state, actions]
}
