import { useTranslation } from 'react-i18next'
import type { Weather, WeatherSettings } from '../../types'
import { cityShort, weekdayLabel, weatherCodeLabel } from '../../utils'
import { WeatherGlyph } from './WeatherGlyph'
import { Spinner } from '../ui/Spinner'
import { defineWidget } from '../../widgets/types'
import { apiGet } from '../../api'
import i18n from '../../i18n'
import { weatherQuery } from '../../utils/weatherLocation'

interface WeatherWidgetProps {
    data: Weather | null
    error?: string | null
    cityName?: string // configured city — shown immediately before data loads
}

export function WeatherWidget({ data, error, cityName }: WeatherWidgetProps) {
    const { t, i18n } = useTranslation('widgets')
    const lang = i18n.language === 'en' ? 'en' : 'zh'

    if (!data) {
        const msg = String(error || '').trim()
        if (msg) return <div className="flex h-full items-center justify-center text-xs dashboard-secondary">{t('unavailable')}</div>

        return (
            <div className="flex h-full flex-col items-center justify-center gap-2" aria-busy="true">
                {cityName && <span className="max-w-full truncate">{cityShort(cityName)}</span>}
                <Spinner size="sm" className="border-white/40" />
            </div>
        )
    }
    const defaultShanghai = ['Shanghai, Shanghai Municipality, China', 'Shanghai, Shanghai, China'].includes(data.city)
    const city = lang === 'zh' && defaultShanghai ? '上海' : cityShort(data.city)
    const cond = weatherCodeLabel(data.weatherCode, lang)

    const daily = (Array.isArray(data.daily) ? data.daily : []).slice(0, 7)
    const low = Math.min(...daily.map(day => day.tempMinC))
    const high = Math.max(...daily.map(day => day.tempMaxC))
    const position = (temp: number) => high === low ? 50 : 100 * (temp - low) / (high - low)

    return (
        <div className="weather-content tabular-nums">
            <div className="current-weather">
                <div className="min-w-0">
                    <div className="truncate font-medium" title={data.city}>{city || t('configuredLocation')}</div>
                    <div className="weather-temperature">{data.temperatureC.toFixed(1)}°C</div>
                </div>
                <div className="weather-condition">
                    <WeatherGlyph code={data.weatherCode} windKph={data.windSpeedKph} size={32} />
                    <div>
                        <div>{cond}</div>
                        <div className="dashboard-secondary text-xs">{t('wind')} {data.windSpeedKph.toFixed(1)} km/h</div>
                    </div>
                </div>
            </div>

            {daily.length ? (
                <div className="weather-forecast" role="list">
                    {daily.map(day => {
                        const condition = weatherCodeLabel(day.weatherCode, lang)
                        return <div key={day.date} className="forecast-day" role="listitem">
                            <time dateTime={day.date} title={day.date}>{weekdayLabel(day.date, lang)}</time>
                            <div className="forecast-condition" title={condition}>
                                <WeatherGlyph code={day.weatherCode} windKph={0} size={20} />
                                <span>{condition}</span>
                            </div>
                            <span className="dashboard-secondary text-right">{Math.round(day.tempMinC)}°</span>
                            <div className="forecast-track" aria-hidden="true">
                                <span style={{ left: `${position(day.tempMinC)}%`, right: `${100 - position(day.tempMaxC)}%` }} />
                            </div>
                            <span className="text-right">{Math.round(day.tempMaxC)}°</span>
                        </div>
                    })}
                </div>
            ) : null}
        </div>
    )
}

export default WeatherWidget

export type WeatherConfig = WeatherSettings

const WEATHER_DEFAULT_CONFIG: WeatherConfig = { city: '' }

function WeatherView({ data, error, cfg }: {
    data: Weather | null
    error: string | null
    cfg: WeatherConfig
    refresh: () => void
    isAdmin: boolean
}) {
    return <WeatherWidget data={data} error={error} cityName={cfg.city || undefined} />
}

export const weatherWidget = defineWidget<WeatherConfig, Weather, 'weather'>({
    kind: 'weather',
    labelKey: 'widgets:weather',
    defaultConfig: WEATHER_DEFAULT_CONFIG,
    pollIntervalMs: 5 * 60 * 1000,
    fetchData: async (cfg, signal, options) => {
        const city = String(cfg.city ?? '').trim()
        if (!city) throw new Error('city not configured')
        const lang = options?.lang ?? (i18n.language === 'en' ? 'en' : 'zh')
        const qs = weatherQuery({ ...cfg, city }, lang)
        if (options?.force) qs.set('nocache', '1')
        return apiGet<Weather>(`/api/widgets/weather?${qs.toString()}`, { signal })
    },
    Component: WeatherView,
})
