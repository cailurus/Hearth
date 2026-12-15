import { useTranslation } from 'react-i18next'
import type { HolidaysResponse } from '../../types'
import { Spinner } from '../ui/Spinner'
import { getWidgetStatus } from '../../utils/widgetStatus'

interface HolidaysWidgetProps {
    data: HolidaysResponse | null
    error?: string | null
}

/**
 * 假日组件 - 显示即将到来的假日
 */
export function HolidaysWidget({ data, error }: HolidaysWidgetProps) {
    const { t, i18n } = useTranslation('widgets')
    const lang = i18n.language === 'en' ? 'en' : 'zh'

    if (!data) {
        const msg = String(error || '').trim()
        if (msg) return <div className="flex h-full items-center justify-center text-xs dashboard-secondary">{t('unavailable')}</div>
        return <div className="flex h-full items-center justify-center"><Spinner size="sm" className="border-white/40" /></div>
    }

    const items = Array.isArray(data.items) ? data.items.slice(0, 5) : []
    if (items.length === 0) {
        return <div className="flex h-full items-center justify-center text-sm dashboard-secondary">—</div>
    }

    const dayFormatter = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short', day: 'numeric', timeZone: 'UTC',
    })
    const formatDay = (date: string) => dayFormatter.format(new Date(date + 'T00:00:00Z'))

    return (
        <div className="holiday-list tabular-nums">
            {items.map((it) => {
                const label = (lang === 'zh' && it.localName) || it.name
                const { source, sourceUrl } = getWidgetStatus(it)
                const start = it.startDate || it.date
                const withYear = (date: string) => date.slice(0, 4) === start.slice(0, 4)
                    ? formatDay(date) : `${date.slice(0, 4)} · ${formatDay(date)}`
                const range = it.endDate && it.endDate !== start
                    ? `${formatDay(start)} – ${withYear(it.endDate)}` : formatDay(start)
                const countdown = it.daysUntil > 0 ? t(it.daysOff ? 'untilBreak' : 'inDays', { days: it.daysUntil }) : t('today')
                const workdays = it.workdays?.map(withYear).join(lang === 'zh' ? '、' : ', ')
                return (
                    <div key={`${it.country}-${it.date}-${it.name}`} className="holiday-entry">
                        <div className="holiday-name break-words font-medium">
                            {sourceUrl ? (
                                <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline focus-visible:underline"
                                    title={source ? t('dataSource', { source }) : undefined}>{label}</a>
                            ) : label}
                            <span className="holiday-country dashboard-secondary"> · {it.country}</span>
                            {it.daysOff && it.daysOff > 1 ? <span className="holiday-duration"> · {t('daysOff', { days: it.daysOff })}</span> : null}
                            {it.isWorkday && <span className="text-amber-200"> · {t('makeupDay')}</span>}
                        </div>
                        <div className="holiday-countdown" title={countdown}>
                            {it.daysUntil > 0 ? <><strong>{it.daysUntil}</strong> <span>{t('daysAway', { count: it.daysUntil })}</span></> : t('today')}
                        </div>
                        <div className="holiday-dates dashboard-secondary">
                            <span className="holiday-year">{start.slice(0, 4)} · </span>{range}
                            {it.actualDate && ` · ${t('observedHoliday', { date: withYear(it.actualDate) })}`}
                            {workdays && <span className="holiday-workdays text-amber-200">{t('makeupDays', { dates: workdays })}</span>}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

export default HolidaysWidget

import { defineWidget } from '../../widgets/types'
import { apiGet } from '../../api'
import { normalizeCountryCodes } from '../../utils'

export interface HolidaysConfig {
    countries: string[]
}

const HOLIDAYS_DEFAULT_CONFIG: HolidaysConfig = { countries: [] }

function HolidaysView({ data, error }: {
    data: HolidaysResponse | null
    error: string | null
    cfg: HolidaysConfig
    refresh: () => void
    isAdmin: boolean
}) {
    return <HolidaysWidget data={data} error={error} />
}

export const holidaysWidget = defineWidget<HolidaysConfig, HolidaysResponse, 'holidays'>({
    kind: 'holidays',
    labelKey: 'widgets:upcomingHolidays',
    defaultConfig: HOLIDAYS_DEFAULT_CONFIG,
    pollIntervalMs: 5 * 60 * 1000,
    fetchData: async (cfg, signal) => {
        const raw = Array.isArray(cfg.countries) ? cfg.countries : []
        const countries = normalizeCountryCodes(raw.map((x) => String(x ?? '')))
        if (countries.length === 0) {
            return { fetchedAt: 0, items: [] }
        }
        const qs = new URLSearchParams({ countries: countries.join(',') })
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
        if (timezone) qs.set('timezone', timezone)
        return apiGet<HolidaysResponse>(`/api/widgets/holidays?${qs.toString()}`, { signal })
    },
    Component: HolidaysView,
})
