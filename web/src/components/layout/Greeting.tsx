import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { QuoteResponse } from '../../types'
import { getWidgetStatus } from '../../utils/widgetStatus'

interface DailyQuoteProps {
    quote?: QuoteResponse | null
    quoteError?: string | null
    quoteRefreshing?: boolean
    refreshQuote?: () => void
}

interface GreetingProps extends DailyQuoteProps {
    now: number
    username?: string
    lang: 'zh' | 'en'
}

const actionClass = 'inline-flex min-h-7 items-center justify-center rounded hover:text-white '
    + 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-white '
    + '[@media(any-pointer:coarse)]:min-h-11 [@media(any-pointer:coarse)]:min-w-11'

function DailyQuote({ quote, quoteError, quoteRefreshing, refreshQuote }: DailyQuoteProps) {
    const { t, i18n } = useTranslation(['widgets', 'common'])
    const [showUpdated, setShowUpdated] = useState(false)
    if (!quote && !quoteError && !quoteRefreshing) return null

    const { source, sourceUrl, fetchedAt, stale, warning, refreshing } = getWidgetStatus(quote)
    const author = quote?.author?.trim()
    const provider = source?.trim()
    const busy = quoteRefreshing || (!quoteError && refreshing)
    const retry = !!(quoteError || stale || warning)
    const action = t(retry ? 'common:retry' : 'widgets:refreshData')
    const date = fetchedAt ? new Date(fetchedAt * 1000) : null
    const updated = date && Number.isFinite(date.getTime())
        ? t('widgets:lastUpdated', { time: date.toLocaleString(i18n.language) }) : null
    const showActionLabel = !provider && !updated && !!(quote || quoteError)
    // Center the visible icon while keeping a larger touch target around it.
    const iconMargin = showActionLabel ? '' : '-mx-1.5 [@media(any-pointer:coarse)]:-mr-3.5'
    const status = [
        stale || (quote && quoteError) ? t('widgets:cachedData') : null,
        quoteError ? t(quote ? 'widgets:refreshFailed' : 'widgets:requestFailed') : null,
        warning && !quoteError ? t('widgets:partialData') : null,
    ].filter(Boolean).join(' · ')
    const detail = quoteError || warning
    const statusLabel = detail ? `${status}: ${detail}` : undefined

    return (
        <figure lang={i18n.language} className="dashboard-panel mx-auto mt-1.5 w-fit max-w-xl rounded-2xl px-4 pb-0.5 pt-1.5 [overflow-wrap:anywhere]">
            {quote ? <blockquote className="text-balance text-base leading-6 text-white">{quote.text}</blockquote> : null}
            <figcaption className="text-[13px] leading-5 text-white/90">
                <div className={`${quote ? '' : 'py-3'} flex flex-wrap items-center justify-center gap-x-3`}>
                    {author && author.toLowerCase() !== provider?.toLowerCase() ? (
                        <span className="text-balance">{author}</span>
                    ) : null}
                    {!quote ? (
                        <span role="status" title={detail} aria-label={statusLabel}>
                            {quoteError ? status : t('widgets:loading')}
                        </span>
                    ) : null}
                    <div className="flex max-w-full items-center gap-2 [@media(any-pointer:coarse)]:-my-1">
                        {provider && sourceUrl ? (
                            <a className={`${actionClass} underline decoration-white/40 underline-offset-2`}
                                href={sourceUrl} target="_blank" rel="noopener noreferrer" title={t('widgets:dataSource', { source: provider })}>
                                {provider}
                            </a>
                        ) : provider ? <span>{provider}</span> : null}
                        {date && updated ? (
                            <button type="button"
                                className={`${actionClass} shrink-0 text-xs tabular-nums text-white/85 underline decoration-dotted decoration-white/40 underline-offset-2`}
                                title={updated} aria-label={updated} aria-expanded={showUpdated}
                                onClick={() => setShowUpdated(!showUpdated)} onBlur={() => setShowUpdated(false)}
                                onKeyDown={event => { if (event.key === 'Escape') setShowUpdated(false) }}>
                                <time dateTime={date.toISOString()}>
                                    {date.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}
                                </time>
                            </button>
                        ) : null}
                        {refreshQuote ? (
                            <button type="button"
                                className={`${actionClass} ${iconMargin} min-w-7 shrink-0 gap-1 hover:bg-white/10 aria-disabled:opacity-60`}
                                aria-label={busy ? t('widgets:refreshingData') : action} title={action} aria-disabled={busy}
                                onClick={event => {
                                    event.stopPropagation()
                                    if (!busy) refreshQuote()
                                }}>
                                <RefreshCw size={14} className={busy ? 'animate-spin' : ''} aria-hidden="true" />
                                {showActionLabel ? action : null}
                            </button>
                        ) : null}
                    </div>
                </div>
                {showUpdated && updated ? <div className="pb-1 text-xs tabular-nums">{updated}</div> : null}
                {quote ? (
                    <div role="status" aria-atomic="true" className="text-amber-100">
                        {status ? <span className="block pb-1" title={detail} aria-label={statusLabel}>{status}</span> : null}
                        {busy ? <span className="sr-only">{t('widgets:refreshingData')}</span> : null}
                    </div>
                ) : null}
            </figcaption>
        </figure>
    )
}

export function Greeting({ now, username, lang, ...quoteProps }: GreetingProps) {
    const hour = new Date(now).getHours()

    let greeting: string
    if (lang === 'zh') {
        if (hour >= 5 && hour < 12) greeting = '早上好'
        else if (hour >= 12 && hour < 18) greeting = '下午好'
        else greeting = '晚上好'
    } else {
        if (hour >= 5 && hour < 12) greeting = 'Good morning'
        else if (hour >= 12 && hour < 18) greeting = 'Good afternoon'
        else greeting = 'Good evening'
    }

    const display = username ? `${greeting}, ${username}` : greeting

    return (
        <div className="mt-2">
            <p className="text-base text-white/85 font-light">{display}</p>
            <DailyQuote {...quoteProps} />
        </div>
    )
}
