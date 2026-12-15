import { useEffect, useState } from 'react'

/**
 * 定时更新当前时间的 Hook
 * @param tickMs 更新间隔（毫秒）
 * @returns 当前时间戳
 */
export function useNow(tickMs: number = 1000): number {
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        let id: number | undefined
        const tick = () => {
            window.clearTimeout(id)
            if (document.hidden) return
            const current = Date.now()
            setNow(current)
            // A minute-only display must change on the minute, even after resuming.
            id = window.setTimeout(tick, tickMs - current % tickMs)
        }
        tick()
        document.addEventListener('visibilitychange', tick)
        return () => {
            window.clearTimeout(id)
            document.removeEventListener('visibilitychange', tick)
        }
    }, [tickMs])

    return now
}
