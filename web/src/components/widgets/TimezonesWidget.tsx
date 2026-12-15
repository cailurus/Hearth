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

interface TimezonesWidgetProps {
    localTimezone: string
    clocks: WorldClockCity[]
}

export function TimezonesWidget({ localTimezone, clocks }: TimezonesWidgetProps) {
    const now = useNow(1000)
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
        <div className="grid h-full grid-cols-4 gap-1 pt-1 text-center">
            {cities.map(({ timezone, label, meta, day }, idx) => (
                <div key={`${timezone}-${idx}`} className="flex min-w-0 flex-col items-center">
                    {meta ? <AppleClock now={now} timezone={timezone} day={meta.isDay} /> : <span>—</span>}
                    <div className="mt-2 w-full truncate text-xs font-semibold text-white/90" title={label}>{label}</div>
                    <div className="text-[11px] capitalize text-white/70">{meta ? day : t('unavailable')}</div>
                    <div className="text-[11px] tabular-nums text-white/70">{meta?.offsetLabel}</div>
                </div>
            ))}
        </div>
    )
}

export default TimezonesWidget

import { defineWidget } from '../../widgets/types'

export interface TimezonesConfig {
    clocks: WorldClockCity[]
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
    return <TimezonesWidget localTimezone={localTimezone} clocks={clocksFromCfg(cfg)} />
}

export const timezonesWidget = defineWidget<TimezonesConfig, null, 'timezones'>({
    kind: 'timezones',
    labelKey: 'widgets:worldClock',
    defaultConfig: TIMEZONES_DEFAULT_CONFIG,
    // No fetchData — purely cfg-driven local rendering
    Component: TimezonesView,
})
