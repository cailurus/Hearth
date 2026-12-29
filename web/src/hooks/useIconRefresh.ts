import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../api'
import type { IconResolve } from '../types'

// A preview belongs to the current link draft. Changing the address or choosing
// a custom icon invalidates both the preview and any outstanding request.
export function useIconRefresh() {
    const { t } = useTranslation('common')
    const sequence = useRef(0)
    const [pending, setPending] = useState(false)
    const [result, setResult] = useState<IconResolve | null>(null)
    const [failed, setFailed] = useState(false)

    const reset = useCallback(() => {
        sequence.current++
        setPending(false)
        setResult(null)
        setFailed(false)
    }, [])

    const refresh = useCallback(async (url: string) => {
        const request = ++sequence.current
        setPending(true)
        setFailed(false)
        try {
            const icon = await apiPost<IconResolve>('/api/icon/resolve', { url, refresh: true })
            if (sequence.current !== request) return
            if (icon.iconPath) {
                const image = new Image()
                image.src = icon.iconUrl
                await image.decode()
                if (sequence.current !== request) return
                setResult(icon)
            } else {
                setFailed(true)
            }
            return icon
        } catch {
            if (sequence.current === request) setFailed(true)
        } finally {
            if (sequence.current === request) setPending(false)
        }
    }, [])

    return { pending, result, error: failed ? t('iconFetchFailed') : null, refresh, reset }
}
