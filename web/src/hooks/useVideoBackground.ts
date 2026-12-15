/**
 * Hook for managing video background download and state
 */

import { useState, useEffect, useRef } from 'react'

// Video is stored in public/assets/videos/rain.mp4
// In Docker, this file doesn't exist - need to download from GitHub
const LOCAL_VIDEO_PATH = '/assets/videos/rain.mp4'
const GITHUB_VIDEO_URL = 'https://raw.githubusercontent.com/cailurus/Hearth/main/web/public/assets/videos/rain.mp4'

// IndexedDB for storing downloaded video
const DB_NAME = 'hearth-video-bg'
const DB_VERSION = 1
const STORE_NAME = 'videos'
const VIDEO_KEY = 'rain.mp4'

interface VideoBackgroundState {
    videoUrl: string | null
    isDownloading: boolean
    downloadProgress: number
    error: string | null
    isReady: boolean
    playbackFailed: () => void
}

async function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve(request.result)
        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME)
            }
        }
    })
}

async function getVideoFromDB(): Promise<Blob | null> {
    try {
        const db = await openDB()
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly')
            const store = tx.objectStore(STORE_NAME)
            const request = store.get(VIDEO_KEY)
            request.onerror = () => reject(request.error)
            request.onsuccess = () => resolve(request.result as Blob | null)
        })
    } catch {
        return null
    }
}

async function saveVideoToDB(blob: Blob): Promise<void> {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        const store = tx.objectStore(STORE_NAME)
        const request = store.put(blob, VIDEO_KEY)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve()
    })
}

async function checkLocalVideo(signal: AbortSignal): Promise<boolean> {
    try {
        const response = await fetch(LOCAL_VIDEO_PATH, { method: 'HEAD', signal })
        // Check if file exists and has reasonable size (not an error page)
        const contentLength = response.headers.get('content-length')
        return response.ok && contentLength !== null && parseInt(contentLength, 10) > 1000000
    } catch {
        return false
    }
}

export function useVideoBackground(enabled: boolean): VideoBackgroundState {
    const [videoUrl, setVideoUrl] = useState<string | null>(null)
    const [isDownloading, setIsDownloading] = useState(false)
    const [downloadProgress, setDownloadProgress] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [isReady, setIsReady] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const skipBrokenSource = useRef(false)

    // Cleanup revokes any blob URL. A later switch back must start a fresh load.
    if (!enabled && (videoUrl || isReady || isDownloading || error)) {
        setVideoUrl(null)
        setIsReady(false)
        setIsDownloading(false)
        setError(null)
    }

    useEffect(() => {
        if (!enabled) return
        const controller = new AbortController()
        const { signal } = controller
        const deadline = window.setTimeout(() => controller.abort(), 45000)
        let disposed = false
        let objectUrl: string | undefined

        const load = async () => {
            if (!skipBrokenSource.current && await checkLocalVideo(signal)) return LOCAL_VIDEO_PATH
            signal.throwIfAborted()
            const cached = skipBrokenSource.current ? null : await getVideoFromDB()
            signal.throwIfAborted()
            if (cached?.size) {
                objectUrl = URL.createObjectURL(cached)
                return objectUrl
            }
            setIsDownloading(true)
            setDownloadProgress(0)
            const response = await fetch(GITHUB_VIDEO_URL, { signal })
            if (!response.ok || !response.body) throw new Error('Video unavailable')
            const total = Number(response.headers.get('content-length'))
            const reader = response.body.getReader()
            const chunks: BlobPart[] = []
            let received = 0
            while (true) {
                const { done, value } = await reader.read()
                signal.throwIfAborted()
                if (done) break
                chunks.push(value.slice().buffer)
                received += value.length
                if (total > 0) setDownloadProgress(Math.round(received * 100 / total))
            }
            if (!received) throw new Error('Empty video')
            const blob = new Blob(chunks, { type: 'video/mp4' })
            void saveVideoToDB(blob).catch(() => { /* Playback works without persistent storage. */ })
            objectUrl = URL.createObjectURL(blob)
            return objectUrl
        }

        const fail = () => {
            if (disposed) return
            setIsReady(false)
            setIsDownloading(false)
            setError('Video unavailable')
        }
        signal.addEventListener('abort', fail)
        void load().then(url => {
            if (disposed || signal.aborted) return
            setVideoUrl(url)
            setError(null)
            setIsReady(true)
            skipBrokenSource.current = false
        }).catch(fail).finally(() => {
            window.clearTimeout(deadline)
            if (!disposed) setIsDownloading(false)
        })
        return () => {
            disposed = true
            window.clearTimeout(deadline)
            controller.abort()
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [enabled, attempt])

    useEffect(() => {
        if (!enabled || !error) return
        const retry = () => { if (!document.hidden) setAttempt(value => value + 1) }
        const timer = window.setInterval(retry, 60000)
        window.addEventListener('online', retry)
        document.addEventListener('visibilitychange', retry)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener('online', retry)
            document.removeEventListener('visibilitychange', retry)
        }
    }, [enabled, error])

    const playbackFailed = () => {
        skipBrokenSource.current = true
        setIsReady(false)
        setError('Video playback failed')
    }
    return { videoUrl, isDownloading, downloadProgress, error, isReady, playbackFailed }
}
