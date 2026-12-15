import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
    document.addEventListener('visibilitychange', listener)
    window.addEventListener('online', listener)
    window.addEventListener('offline', listener)
    return () => {
        document.removeEventListener('visibilitychange', listener)
        window.removeEventListener('online', listener)
        window.removeEventListener('offline', listener)
    }
}

export function usePageVisible() {
    return useSyncExternalStore(subscribe, () => !document.hidden && navigator.onLine !== false, () => true)
}
