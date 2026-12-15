import type { RSSResponse } from '../../types'
import { Spinner } from '../ui/Spinner'
import { defineWidget } from '../../widgets/types'
import { apiGet } from '../../api'
import { useTranslation } from 'react-i18next'

interface RSSWidgetProps {
    data: RSSResponse | null
    error: string | null
    lang: 'zh' | 'en'
}

function timeAgo(ts: number, lang: 'zh' | 'en'): string {
    if (ts <= 0 || ts > Date.now() / 1000 + 60) return ''
    const now = Date.now() / 1000
    const diff = Math.max(0, now - ts)

    if (diff < 60) return lang === 'zh' ? '刚刚' : 'just now'
    if (diff < 3600) {
        const m = Math.floor(diff / 60)
        return lang === 'zh' ? `${m}分钟前` : `${m}m ago`
    }
    if (diff < 86400) {
        const h = Math.floor(diff / 3600)
        return lang === 'zh' ? `${h}小时前` : `${h}h ago`
    }
    const d = Math.floor(diff / 86400)
    return lang === 'zh' ? `${d}天前` : `${d}d ago`
}

export function RSSWidget({ data, error, lang }: RSSWidgetProps) {
    const { t } = useTranslation('widgets')
    if (!data && !error) {
        return (
            <div className="flex h-full items-center justify-center">
                <Spinner size="sm" className="border-white/40" />
            </div>
        )
    }

    if (error && !data) {
        return (
            <div className="flex h-full items-center justify-center text-xs text-white/40">
                {t('unavailable')}
            </div>
        )
    }

    const items = data?.items ?? []

    if (items.length === 0) {
        return (
            <div className="flex h-full items-center justify-center text-xs text-white/40">
                {lang === 'zh' ? '暂无文章' : 'No articles yet'}
            </div>
        )
    }

    return (
        <div className="scrollbar-thin -mr-1 flex h-full flex-col gap-2.5 overflow-y-auto pr-1">
            {items.map((item, i) => (
                <div key={`${item.link}-${i}`} className="min-w-0 shrink-0">
                    <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="line-clamp-2 break-words text-[12px] leading-snug text-white/85 hover:text-white sm:text-[13px]"
                        title={item.title}
                    >
                        {item.title}
                    </a>
                    <div className="mt-0.5 truncate text-[11px] text-white/75">
                        {[item.source, timeAgo(item.publishedAt, lang)].filter(Boolean).join(' · ')}
                    </div>
                </div>
            ))}
        </div>
    )
}

export interface RSSConfig {
    feeds: string[]
}

const RSS_DEFAULT_CONFIG: RSSConfig = { feeds: [] }

function RSSView({ data, error }: {
    data: RSSResponse | null
    error: string | null
    cfg: RSSConfig
    refresh: () => void
    isAdmin: boolean
}) {
    const { i18n } = useTranslation()
    const lang: 'zh' | 'en' = i18n.language === 'en' ? 'en' : 'zh'
    return <RSSWidget data={data} error={error} lang={lang} />
}

export const rssWidget = defineWidget<RSSConfig, RSSResponse, 'rss'>({
    kind: 'rss',
    labelKey: 'widgets:rss',
    defaultConfig: RSS_DEFAULT_CONFIG,
    pollIntervalMs: 15 * 60 * 1000,
    fetchData: async (cfg, signal, options) => {
        const raw = Array.isArray(cfg.feeds) ? cfg.feeds : []
        const feeds = raw.map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, 10)
        if (feeds.length === 0) {
            return { fetchedAt: 0, items: [] } as RSSResponse
        }
        const qs = new URLSearchParams()
        for (const f of feeds) qs.append('feed', f)
        if (options?.force) qs.set('nocache', '1')
        return apiGet<RSSResponse>(`/api/widgets/rss?${qs.toString()}`, { signal })
    },
    Component: RSSView,
})
