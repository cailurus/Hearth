import { useState, useEffect, useCallback, useRef } from 'react'
import { useWidgetData } from '../../contexts/WidgetDataContext'
import { useTranslation } from 'react-i18next'
import { apiGet, apiPost, apiPut, apiDelete } from '../../api'
import { Spinner } from '../ui/Spinner'
import { NotesModal } from './NotesModal'

interface Note {
    id: string
    title: string
    content: string
    sortOrder: number
    createdAt: number
    updatedAt: number
}

interface NotesWidgetProps {
    isAdmin: boolean
}

function timeAgo(ts: number, lang: string): string {
    if (!ts) return ''
    const now = Math.floor(Date.now() / 1000)
    const diff = now - ts
    if (diff < 60) return lang === 'en' ? 'just now' : '刚刚'
    if (diff < 3600) {
        const m = Math.floor(diff / 60)
        return lang === 'en' ? `${m}m ago` : `${m}分钟前`
    }
    if (diff < 86400) {
        const h = Math.floor(diff / 3600)
        return lang === 'en' ? `${h}h ago` : `${h}小时前`
    }
    const d = Math.floor(diff / 86400)
    return lang === 'en' ? `${d}d ago` : `${d}天前`
}

export function NotesWidget({ isAdmin }: NotesWidgetProps) {
    const { t, i18n } = useTranslation(['widgets', 'common'])
    const lang = i18n.language === 'en' ? 'en' : 'zh'
    const [notes, setNotes] = useState<Note[]>([])
    const [loading, setLoading] = useState(isAdmin)
    const [failed, setFailed] = useState(false)
    const request = useRef<AbortController | null>(null)
    const [modalOpen, setModalOpen] = useState(false)
    const [selectedNote, setSelectedNote] = useState<Note | null>(null)

    const fetchNotes = useCallback(async () => {
        if (!isAdmin) return
        request.current?.abort()
        const controller = new AbortController()
        request.current = controller
        try {
            const data = await apiGet<Note[]>('/api/notes', { signal: controller.signal })
            if (controller.signal.aborted) return
            if (!Array.isArray(data)) throw new Error('Invalid notes')
            setNotes(data)
            setFailed(false)
        } catch {
            if (!controller.signal.aborted) setFailed(true)
        } finally {
            if (!controller.signal.aborted) setLoading(false)
        }
    }, [isAdmin])

    useEffect(() => {
        const resume = () => { if (!document.hidden) void fetchNotes() }
        resume()
        window.addEventListener('online', resume)
        document.addEventListener('visibilitychange', resume)
        return () => {
            request.current?.abort()
            window.removeEventListener('online', resume)
            document.removeEventListener('visibilitychange', resume)
        }
    }, [fetchNotes])

    const handleSave = async (title: string, content: string) => {
        if (selectedNote) {
            await apiPut(`/api/notes/${selectedNote.id}`, { title, content })
        } else {
            await apiPost('/api/notes', { title, content })
        }
        await fetchNotes()
    }

    const handleDelete = async () => {
        if (!selectedNote) return
        await apiDelete(`/api/notes/${selectedNote.id}`)
        await fetchNotes()
    }

    if (loading) {
        return <div className="flex h-full items-center justify-center"><Spinner size="sm" className="border-white/40" /></div>
    }

    return (
        <>
            <div className="note-list flex h-full flex-col">
                {isAdmin ? (
                    <div className="order-last flex shrink-0">
                        <button
                            onClick={() => { setSelectedNote(null); setModalOpen(true) }}
                            className="flex min-h-8 items-center gap-1 text-sm font-medium text-amber-200 hover:text-white"
                        >
                            <span aria-hidden="true">＋</span>{t('widgets:add')}
                        </button>
                    </div>
                ) : null}

                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin space-y-0.5">
                    {failed ? (
                        <button className="text-xs dashboard-secondary" onClick={fetchNotes}>{t('widgets:requestFailed')} ↻</button>
                    ) : notes.length === 0 ? (
                        <div className="flex h-full items-center justify-center text-xs dashboard-secondary">
                            {t('widgets:noItems')}
                        </div>
                    ) : (
                        notes.map((note) => (
                            <button
                                key={note.id}
                                onClick={() => { setSelectedNote(note); setModalOpen(true) }}
                                className="note-line flex w-full items-center justify-between gap-2 text-left text-white/90 hover:text-white"
                            >
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="truncate">{note.title}</span>
                                </div>
                                <span className="note-age shrink-0 text-xs dashboard-secondary">{timeAgo(note.updatedAt, lang)}</span>
                            </button>
                        ))
                    )}
                </div>
            </div>

            <NotesModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                note={selectedNote}
                onSave={handleSave}
                onDelete={selectedNote ? handleDelete : undefined}
            />
        </>
    )
}

// Registry export — no fetchData, NotesWidget manages its own state
import { defineWidget } from '../../widgets/types'

type NotesConfig = Record<string, never>

const NOTES_DEFAULT_CONFIG = {} as NotesConfig

function NotesView({ isAdmin }: {
    data: null
    error: string | null
    cfg: NotesConfig
    refresh: () => void
    isAdmin: boolean
}) {
    const { notesKey } = useWidgetData()
    return <NotesWidget key={notesKey} isAdmin={isAdmin} />
}

export const notesWidget = defineWidget<NotesConfig, null, 'notes'>({
    kind: 'notes',
    labelKey: 'widgets:notes',
    defaultConfig: NOTES_DEFAULT_CONFIG,
    // No fetchData — NotesWidget manages its own data.
    Component: NotesView,
})
