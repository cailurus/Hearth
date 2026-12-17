/**
 * Lucide 图标选择器组件
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, X, Loader2 } from 'lucide-react'

import { LocalIcon } from './LocalIcon'

interface LucideIcon {
    name: string
    tags: string[]
}

interface IconPickerProps {
    open: boolean
    onClose: () => void
    onSelect: (iconName: string) => void
}

export function IconPicker({ open, ...props }: IconPickerProps) {
    return open ? <IconPickerPanel {...props} /> : null
}

function IconPickerPanel({ onClose, onSelect }: Omit<IconPickerProps, 'open'>) {
    const { t } = useTranslation('common')

    const [search, setSearch] = useState('')
    const [icons, setIcons] = useState<LucideIcon[]>([])
    const [loading, setLoading] = useState(true)
    const [hasSearched, setHasSearched] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const controller = new AbortController()
        const loadPopularIcons = async () => {
            try {
                const res = await fetch('/api/icons/lucide/search?limit=48', { signal: controller.signal })
                if (res.ok) setIcons(await res.json() || [])
            } catch (e) {
                if (!controller.signal.aborted) console.error('Failed to load icons:', e)
            } finally {
                if (!controller.signal.aborted) setLoading(false)
            }
        }
        void loadPopularIcons()
        const timer = setTimeout(() => inputRef.current?.focus(), 100)
        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [])

    const handleSearch = async () => {
        const query = search.trim()
        setHasSearched(true)
        setLoading(true)

        try {
            const res = await fetch(`/api/icons/lucide/search?q=${encodeURIComponent(query)}&limit=100`)
            if (res.ok) {
                const data = await res.json()
                setIcons(data || [])
            }
        } catch (e) {
            console.error('Failed to search icons:', e)
        } finally {
            setLoading(false)
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            handleSearch()
        }
    }

    const handleSelect = useCallback((iconName: string) => {
        // Convert kebab-case to PascalCase for storage
        const pascalName = iconName
            .split('-')
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('')
        onSelect(pascalName)
        onClose()
    }, [onSelect, onClose])

    // Close on escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onClose])

    // Close on click outside
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                onClose()
            }
        }
        const timer = setTimeout(() => {
            window.addEventListener('click', handleClick)
        }, 100)
        return () => {
            clearTimeout(timer)
            window.removeEventListener('click', handleClick)
        }
    }, [onClose])

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div
                ref={containerRef}
                className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                    <h3 className="text-base font-semibold text-white">
                        {t('selectIcon')}
                    </h3>
                    <button
                        onClick={onClose}
                        className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Search */}
                <div className="border-b border-white/10 px-4 py-3">
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={t('searchIcon')}
                                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-10 pr-4 text-sm text-white outline-none placeholder:text-white/30 focus:border-white/20"
                            />
                        </div>
                        <button
                            onClick={handleSearch}
                            disabled={loading}
                            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 disabled:opacity-50"
                        >
                            {loading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                t('iconSearch', 'Search')
                            )}
                        </button>
                    </div>
                    <div className="mt-2 text-xs text-white/40">
                        {hasSearched
                            ? t('iconFoundCount', { count: icons.length })
                            : t('iconPopular', 'Popular icons')
                        }
                    </div>
                </div>

                {/* Icon Grid */}
                <div className="flex-1 overflow-y-auto p-4">
                    {loading && icons.length === 0 ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-8 w-8 animate-spin text-white/40" />
                        </div>
                    ) : icons.length > 0 ? (
                        <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                            {icons.map((icon) => (
                                <button
                                    key={icon.name}
                                    onClick={() => handleSelect(icon.name)}
                                    className="flex flex-col items-center justify-center rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                                    title={`${icon.name}${icon.tags?.length ? ` (${icon.tags.slice(0, 3).join(', ')})` : ''}`}
                                >
                                    <LocalIcon name={icon.name} className="h-6 w-6" />
                                </button>
                            ))}
                        </div>
                    ) : hasSearched ? (
                        <div className="py-8 text-center text-sm text-white/40">
                            {t('iconNotFound', 'No icons found')}
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    )
}

export { LocalIcon as LucideIconDisplay }
