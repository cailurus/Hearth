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
        const resume = () => {
            window.clearInterval(id)
            if (document.hidden) return
            setNow(Date.now())
            id = window.setInterval(() => setNow(Date.now()), tickMs)
        }
        resume()
        document.addEventListener('visibilitychange', resume)
        return () => {
            window.clearInterval(id)
            document.removeEventListener('visibilitychange', resume)
        }
    }, [tickMs])

    return now
}
