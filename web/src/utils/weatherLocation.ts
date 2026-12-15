import type { GeocodeResult, WeatherSettings } from '../types'

export function widgetWeather(saved: Record<string, unknown> | null, legacy: URLSearchParams, fallback: WeatherSettings): WeatherSettings {
    if (saved?.followDefault === true) return fallback
    const city = String(saved?.city ?? '').trim()
    if (city) return { city, ...weatherCoordinates(saved) }
    const queryCity = legacy.get('city')?.trim()
    if (!queryCity) return fallback
    const lat = legacy.get('lat')?.trim()
    const lon = legacy.get('lon')?.trim()
    return { city: queryCity, ...weatherCoordinates(lat && lon ? { lat: Number(lat), lon: Number(lon) } : null) }
}

export function weatherExpired(data: { fetchedAt?: number, observedAt?: number } | null, now = Date.now()): boolean {
    const timestamp = data?.observedAt || data?.fetchedAt
    return !timestamp || now - timestamp * 1000 >= 24 * 60 * 60 * 1000
}

export function weatherCoordinates(value: { lat?: unknown; lon?: unknown } | null | undefined): Pick<WeatherSettings, 'lat' | 'lon'> {
    if (typeof value?.lat !== 'number' || typeof value.lon !== 'number'
        || !Number.isFinite(value.lat) || !Number.isFinite(value.lon)
        || Math.abs(value.lat) > 90 || Math.abs(value.lon) > 180) return {}
    return { lat: value.lat, lon: value.lon }
}

export function weatherLocation(city: string, option?: GeocodeResult): WeatherSettings {
    return { city, ...weatherCoordinates(option) }
}

export function weatherQuery(cfg: WeatherSettings, lang: 'zh' | 'en'): URLSearchParams {
    const params = new URLSearchParams({ city: cfg.city.trim(), lang })
    const { lat, lon } = weatherCoordinates(cfg)
    if (lat !== undefined && lon !== undefined) {
        params.set('lat', String(lat))
        params.set('lon', String(lon))
    }
    return params
}
