/**
 * 世界时钟组件
 */

import { useMemo } from 'react'
import { useNow } from '../../hooks/useNow'
import { cityShort, ianaCityLabel, clocksFromCfg } from '../../utils'
import { useTranslation } from 'react-i18next'
import { tzDeltaMeta } from '../../utils/worldClock'
import type { WorldClockCity } from '../../utils'
import { AppleClock } from './AppleClock'
import type { WidgetSize } from '../../widgets/layout'

interface TimezonesWidgetProps {
    localTimezone: string
    clocks: WorldClockCity[]
    compact?: boolean
}

export function TimezonesWidget({ localTimezone, clocks, compact }: TimezonesWidgetProps) {
    const now = useNow(compact ? 60000 : 1000)
    const { t, i18n } = useTranslation('widgets')
    const minute = Math.floor(now / 60000)
    const cities = useMemo(() => {
        const relative = new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' })
        return clocks.map(clock => {
            const meta = tzDeltaMeta(minute * 60000, localTimezone, clock.timezone)
            const label = cityShort(clock.city) || ianaCityLabel(clock.timezone)
            return { ...clock, meta, label, day: meta ? relative.format(meta.day, 'day') : '' }
        })
    }, [clocks, localTimezone, minute, i18n.language])

    return (
        <div className="world-clocks tabular-nums">
            {cities.map(({ timezone, label, meta, day }, idx) => (
                <div key={`${timezone}-${idx}`} className="city-clock" title={`${label} · ${day} ${meta?.offsetLabel ?? ''}`}>
                    {!compact && meta && <AppleClock now={now} timezone={timezone} day={meta.isDay} />}
                    <div className="clock-details">
                        <div className="clock-label truncate">{label}</div>
                        <div className="clock-time">{meta?.time ?? '—'}</div>
                        <div className="clock-offset dashboard-secondary">
                            <span>{meta ? day : t('unavailable')}</span> <span>{meta?.offsetLabel}</span>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    )
}

export default TimezonesWidget

import { defineWidget } from '../../widgets/types'

export interface TimezonesConfig {
    clocks: WorldClockCity[]
    size?: WidgetSize
}

const TIMEZONES_DEFAULT_CONFIG: TimezonesConfig = { clocks: [] }

function TimezonesView({ cfg }: {
    data: null
    error: string | null
    cfg: TimezonesConfig
    refresh: () => void
    isAdmin: boolean
}) {
    const localTimezone = (() => {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        } catch {
            return 'UTC'
        }
    })()
    return <TimezonesWidget localTimezone={localTimezone} clocks={clocksFromCfg(cfg)} compact={cfg.size === 'small'} />
}

export const timezonesWidget = defineWidget<TimezonesConfig, null, 'timezones'>({
    kind: 'timezones',
    labelKey: 'widgets:worldClock',
    defaultConfig: TIMEZONES_DEFAULT_CONFIG,
    // No fetchData — purely cfg-driven local rendering
    Component: TimezonesView,
})
