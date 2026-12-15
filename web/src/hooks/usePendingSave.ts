import { useCallback, useEffect, useRef, useState } from 'react'

// Keep a single pending edit. An older response must finish before the next
// write starts, and closing a dialog must wait for both writes.
export function usePendingSave() {
    const pending = useRef<(() => Promise<void>) | null>(null)
    const running = useRef<Promise<boolean> | null>(null)
    const timer = useRef<number | undefined>(undefined)
    const generation = useRef(0)
    const [error, setError] = useState<string | null>(null)

    const flush = useCallback(async (): Promise<boolean> => {
        window.clearTimeout(timer.current)
        if (running.current) return running.current
        if (!pending.current) return true

        const drain = async () => {
            while (pending.current) {
                const write = pending.current
                const started = generation.current
                pending.current = null
                try {
                    await write()
                    setError(null)
                } catch (err) {
                    if (pending.current || started !== generation.current) continue
                    pending.current = write
                    setError(err instanceof Error ? err.message : 'Save failed')
                    return false
                }
            }
            return true
        }
        running.current = drain().finally(() => { running.current = null })
        return running.current
    }, [])

    const schedule = useCallback((write: () => Promise<void>, delay: number) => {
        window.clearTimeout(timer.current)
        pending.current = write
        if (delay === 0) void flush()
        else timer.current = window.setTimeout(flush, delay)
    }, [flush])

    const cancel = useCallback(() => {
        generation.current++
        window.clearTimeout(timer.current)
        pending.current = null
        setError(null)
    }, [])
    useEffect(() => cancel, [cancel])
    return { schedule, flush, cancel, error }
}
