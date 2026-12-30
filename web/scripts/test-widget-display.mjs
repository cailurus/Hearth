import assert from 'node:assert/strict'
import { tzDeltaMeta } from '../src/utils/worldClock.ts'
import { layouts, widgetSizeFor, widgetSizes } from '../src/widgets/layout.ts'
import { dropTarget, widgetRect } from '../src/widgets/grid.ts'
import { weatherCodeLabel } from '../src/utils/weather.ts'
import { getNearestSolarTerm } from '../src/utils/solarTerms.ts'
import { getWidgetStatus } from '../src/utils/widgetStatus.ts'
import { ymdKey } from '../src/utils/formatting.ts'
import { financialRowState } from '../src/utils/financialDisplay.ts'
import { weatherCoordinates, weatherLocation, weatherQuery, weatherExpired, widgetWeather } from '../src/utils/weatherLocation.ts'
import { getWidgetSources, getWidgetSourceErrors } from '../src/utils/widgetSources.ts'

assert.equal(financialRowState(false, { pending: true }), 'pending')
assert.equal(financialRowState(false, { error: 'failed' }), 'unavailable')
assert.equal(financialRowState(false, undefined, false), 'unavailable', 'Missing rows in completed responses are unavailable')
assert.equal(financialRowState(false, undefined, true), 'pending')
assert.equal(financialRowState(true, { pending: true, error: 'failed' }), 'ready', 'Refreshes retain valid cached values')
assert.equal(financialRowState(false, { pending: true }, false, 'failed'), 'unavailable', 'A failed refresh must not leave a retained pending row loading')

assert.deepEqual(getWidgetSources({ sources: [{ source: 'Official', sourceUrl: 'https://example.com/' }, { source: 'Unsafe', sourceUrl: 'javascript:alert(1)' }] }), [
    { source: 'Official', sourceUrl: 'https://example.com/' }, { source: 'Unsafe', sourceUrl: undefined },
])
assert.deepEqual(getWidgetSourceErrors({ sourceErrors: [{ source: 'Feed', error: 'Timed out' }, null, { source: 'Bad', error: 42 }] }), [{ source: 'Feed', error: 'Timed out' }])
assert.deepEqual(getWidgetSources(null), [])

const option = { displayName: 'Paris, France', lat: 48.8566, lon: 2.3522 }
const selected = weatherLocation(option.displayName, option)
const legacy = new URLSearchParams('city=London&lat=51&lon=0')
const fallback = { city: 'Beijing', lat: 40, lon: 116 }
assert.deepEqual(widgetWeather({ followDefault: true }, legacy, fallback), fallback)
assert.deepEqual(widgetWeather(null, legacy, fallback), { city: 'London', lat: 51, lon: 0 })
assert.deepEqual(widgetWeather(selected, legacy, fallback), selected)
assert.equal(weatherExpired({ fetchedAt: 100 }, 100000 + 24 * 3600000), true)
assert.equal(weatherExpired({ fetchedAt: 100 }, 100000 + 24 * 3600000 - 1), false)
assert.deepEqual(selected, { city: option.displayName, lat: option.lat, lon: option.lon })
assert.deepEqual(weatherLocation('Paris, Texas '), { city: 'Paris, Texas ' }, 'Editing text invalidates coordinates without trimming keystrokes')
assert.deepEqual(weatherCoordinates({ lat: 0, lon: 0 }), { lat: 0, lon: 0 })
for (const value of [{ lat: 91, lon: 1 }, { lat: 1, lon: -181 }, { lat: '1', lon: 2 }, { lat: NaN, lon: 2 }, { lat: 1 }]) {
    assert.deepEqual(weatherCoordinates(value), {})
}
assert.deepEqual(Object.fromEntries(weatherQuery(selected, 'en')), {
    city: option.displayName, lang: 'en', lat: '48.8566', lon: '2.3522',
})
assert.deepEqual(Object.fromEntries(weatherQuery({ city: ' Shanghai ' }, 'zh')), { city: 'Shanghai', lang: 'zh' })
assert.deepEqual(Object.fromEntries(weatherQuery({ city: 'Paris', lat: 48.8 }, 'en')), { city: 'Paris', lang: 'en' })
assert.deepEqual(layouts.weather, ['large'])
assert.deepEqual(layouts.timezones, ['large'])
for (const [kind, allowed] of Object.entries(layouts)) {
    const defaultSize = allowed[0]
    assert.equal(widgetSizeFor(kind, undefined), defaultSize)
    assert.equal(widgetSizeFor(kind, 'invalid'), defaultSize)
    for (const size of Object.keys(widgetSizes)) {
        assert.equal(widgetSizeFor(kind, size), allowed.includes(size) ? size : defaultSize)
    }
}
assert.equal(widgetSizeFor('rss', 'tall'), 'large')
assert.equal(widgetSizeFor('rss', 'normal'), 'wide')
const tiles = [
    widgetRect('weather', 'large', { row: 1, col: 2 }),
    widgetRect('clocks', 'large', { row: 2, col: 4 }),
    widgetRect('notes', 'small', { row: 1, col: 6 }),
    widgetRect('rss', 'wide', { row: 4, col: 2 }),
]
const drop = (index, row, col) => dropTarget(tiles, { ...tiles[index], row, col }, 6, 6)
assert.equal(drop(2, 1, 1).label, 'gridCell')
assert.equal(drop(3, 5, 5).label, 'gridCell')
assert.equal(drop(0, 1, 1).label, 'gridCell', 'Moving over part of the source is valid')
assert.deepEqual(drop(0, 2, 4), { label: 'swapWidgets', swap: 'clocks' })
assert.equal(dropTarget(tiles, { ...tiles[0], row: 2, col: 4 }, 6, 6, false).label, 'gridOccupied', 'Cross-group drops cannot swap')
assert.equal(drop(3, 2, 3).label, 'gridOccupied')
assert.equal(drop(0, 3, 3).label, 'gridOccupied')
assert.equal(drop(0, 1, 6).label, 'gridOutside')
assert.equal(drop(1, 6, 1).label, 'gridOutside')
assert.equal(drop(2, 0, 1).label, 'gridOutside')
const winter = Date.UTC(2027, 0, 1, 0, 0)
assert.equal(tzDeltaMeta(winter, 'UTC', 'Asia/Kathmandu').time, '05:45')
assert.equal(tzDeltaMeta(winter, 'Asia/Shanghai', 'America/New_York').time, '19:00')
assert.equal(ymdKey(new Date(winter), 'Asia/Shanghai'), '2027-01-01')
assert.equal(ymdKey(new Date(winter), 'America/New_York'), '2026-12-31')
assert.equal(tzDeltaMeta(winter, 'Asia/Shanghai', 'Asia/Kolkata').offsetLabel, '−02:30')
assert.equal(tzDeltaMeta(winter, 'Asia/Shanghai', 'Asia/Kathmandu').offsetLabel, '−02:15')
assert.equal(tzDeltaMeta(winter, 'UTC', 'Asia/Kathmandu').offsetLabel, '+05:45')
assert.equal(tzDeltaMeta(winter, 'Asia/Shanghai', 'America/New_York').day, -1)
assert.equal(tzDeltaMeta(winter, 'UTC', 'America/New_York').offsetLabel, '−05:00')
assert.equal(tzDeltaMeta(Date.UTC(2027, 6, 1), 'UTC', 'America/New_York').offsetLabel, '−04:00')
assert.equal(tzDeltaMeta(winter, 'UTC', 'bad/timezone'), null)
for (const [year, month, day, name] of [[2026, 1, 5, '小寒'], [2026, 2, 18, '雨水'], [2027, 1, 5, '小寒'], [2028, 12, 21, '冬至']]) {
    const term = getNearestSolarTerm(new Date(year, month - 1, day, 23, 59), 'zh')
    assert.equal(term.name, name)
    assert.equal(term.daysFromNow, 0)
}
assert.equal(weatherCodeLabel(1, 'zh'), '大致晴朗')
assert.equal(weatherCodeLabel(1, 'en'), 'Mainly clear')
assert.equal(weatherCodeLabel(66, 'zh'), '冻雨')
const report = { observedAt: 100, fetchedAt: 500 }
assert.equal(getWidgetStatus(report).fetchedAt, 100)
assert.ok(weatherExpired(report, 100000 + 24 * 3600000))
console.log('Widget display, clock, calendar and weather smoke tests passed')
