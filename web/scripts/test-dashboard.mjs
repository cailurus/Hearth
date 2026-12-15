// Serve the production bundle with synthetic responses. The test browser never
// needs an account, an upstream weather feed, or a Docker socket.
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

async function exerciseDashboard() {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
    const check = (ok, message) => { if (!ok) throw new Error(message) }
    const wait = async (fn, message) => {
        for (let i = 0; i < 250; i++) {
            if (fn()) return
            await sleep(20)
        }
        throw new Error(message)
    }
    const find = selector => document.querySelector(selector)
    const button = text => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === text)
    const text = label => document.body.innerText.includes(label)
    const change = (input, value) => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value)
        input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    }
    const show = visible => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: !visible })
        document.dispatchEvent(new Event('visibilitychange'))
    }
    show(true)
    localStorage.setItem('hearth_onboarded_v1', '1')
    const groups = [{ id: 'sys', name: 'System Widgets', kind: 'system', sortOrder: 1 }, { id: 'links', name: 'Links', kind: 'app', sortOrder: 2 }]
    const apps = [
        { id: 'metrics', groupId: 'sys', name: 'Metrics', url: 'widget:metrics' },
        { id: 'notes', groupId: 'sys', name: 'Notes', url: 'widget:notes' },
        { id: 'legacy', groupId: 'sys', name: 'Weather', url: 'widget:weather?city=Paris#forecast' },
        { id: 'app', groupId: 'links', name: 'Test link', url: location.origin, iconPath: 'lucide:Server' },
        { id: 'follow', groupId: 'sys', name: 'Default city', url: 'widget:weather', description: '{"followDefault":true}' },
        { id: 'calendar', groupId: 'sys', name: 'Holidays', url: 'widget:holidays?c=CN#today' },
        { id: 'clocks', groupId: 'sys', name: 'World clock', url: 'widget:timezones', description: '{"clocks":[]}' },
        { id: 'rss', groupId: 'sys', name: 'RSS', url: 'widget:rss', description: '{"size":"tall","feeds":["https://example.org/feed"]}' },
    ].map((app, sortOrder) => ({ ...app, sortOrder }))
    let settings = {
        language: 'en', siteTitle: 'Fixture', greeting: { enabled: false },
        background: { provider: 'picsum', interval: '0', blur: 3 },
        time: { enabled: true, showSeconds: true }, weather: { city: 'Beijing' },
    }
    let admin = true
    let note = 'First note'
    let delayed = false
    let finishOldRequest
    let tag = false
    let statusCalls = 0
    let metricsCalls = 0
    let backgroundCalls = 0
    let savedMetrics
    let rssCalls = 0
    let rssWrites = 0
    let previewed = false
    const cities = new Set()
    let calendarQuery
    let rejectFirstEdit = true
    let videoAttempts = 0
    let flakyApps = false
    let shownAlert = ''
    const imageTimers = []
    const originalInterval = window.setInterval
    window.setInterval = (fn, delay, ...args) => {
        if (delay === 3600000) imageTimers.push(fn)
        return originalInterval(fn, delay, ...args)
    }
    const json = (data, status = 200) => Response.json(data, { status })
    window.confirm = () => true
    window.alert = message => { shownAlert = message }
    window.fetch = async (path, options = {}) => {
        const url = new URL(path, location.href)
        if (url.pathname.endsWith('rain.mp4')) {
            videoAttempts++
            return json({}, 503)
        }
        switch (url.pathname) {
            case '/api/health': return json({ version: 'dev' })
            case '/api/auth/me': return json({ admin, username: admin ? 'fixture' : '' })
            case '/api/settings':
                if (options.method === 'PUT') settings = JSON.parse(options.body)
                return json(settings)
            case '/api/background': return ++backgroundCalls === 1 ? json({}, 503) : json({ imageUrl: '/api/background/image' })
            case '/api/groups': return json(groups)
            case '/api/apps':
                if (flakyApps) {
                    flakyApps = false
                    return json({ error: 'temporary failure' }, 503)
                }
                return json(tag ? [...apps, { ...apps[3], id: 'docker:abc', name: 'Label app', source: 'docker' }] : apps)
            case '/api/apps/status':
                statusCalls++
                return json({ items: [{ id: 'app', status: 'error', statusCode: 500, latencyMs: 1 }] })
            case '/api/apps/metrics':
                if (rejectFirstEdit) {
                    rejectFirstEdit = false
                    return json({ error: 'Test write failure' }, 503)
                }
                savedMetrics = JSON.parse(JSON.parse(options.body).description)
                return json({ ok: true })
            case '/api/apps/rss':
                rssWrites++
                apps.find(app => app.id === 'rss').description = JSON.parse(options.body).description
                return json({ ok: true })
            case '/api/widgets/rss':
                rssCalls++
                return json({ items: [{ title: 'Fixture story', link: 'https://example.org/story' }] })
            case '/api/widgets/weather': {
                const city = url.searchParams.get('city')
                cities.add(city)
                return json({ city, temperatureC: 20, windSpeedKph: 5, weatherCode: 0, daily: [], fetchedAt: Math.floor(Date.now() / 1000) })
            }
            case '/api/widgets/holidays':
                calendarQuery = url.searchParams
                return json({ items: [{ country: 'CN', name: 'Spring Festival', localName: '春节', date: '2027-02-05',
                    startDate: '2027-02-05', endDate: '2027-02-13', daysOff: 9, daysUntil: 52, workdays: ['2027-01-31', '2027-02-14'] }] })
            case '/api/metrics/host':
                metricsCalls++
                return json({ cpuPercent: 4, memPercent: 10, diskPercent: 10, collectedAt: Date.now() })
            case '/api/notes':
                if (delayed) return new Promise(resolve => { finishOldRequest = () => resolve(json([{ id: 'old', title: 'Late note' }])) })
                return json([{ id: 'note', title: note, updatedAt: 1 }])
            case '/api/import':
                if (url.searchParams.has('preview')) {
                    check(settings.siteTitle === 'Pending title', 'Restore skipped a pending save')
                    previewed = true
                    return json({ result: { groups: 2, apps: apps.length, notes: 1 } })
                }
                check(previewed, 'Restore without preview')
                settings = { ...settings, siteTitle: 'Restored', weather: { city: 'London' } }
                note = 'Restored note'
                return json({ ok: true })
            default: return json({ results: [] })
        }
    }
    await wait(() => text('Test link') && text('First note'), 'Background failure hid the dashboard')
    await wait(() => statusCalls > 0 && text('Paris') && text('Beijing'), 'Legacy or default weather did not render')
    check(statusCalls === 1 && cities.size === 2, 'Duplicate first probe or incorrect weather city')
    await wait(() => text('Tokyo') && text('London') && text('New York') && text('Paris'), 'Clock defaults missing')
    await wait(() => text('9 days off') && text('Work on Jan 31, Feb 14') && text('Feb 5 – Feb 13'), 'Holiday range or makeup days missing')
    await wait(() => find('[aria-label="Server error · HTTP 500"]'), 'Server error marked healthy')
    await wait(() => find('a svg.lucide rect'), 'Local custom icon missing')
    check(calendarQuery?.get('countries') === 'CN' && calendarQuery.get('timezone') === Intl.DateTimeFormat().resolvedOptions().timeZone,
        'Legacy holiday query or browser timezone missing')
    show(false)
    const pausedAt = metricsCalls
    await sleep(1100)
    check(metricsCalls === pausedAt, 'Hidden page kept polling')
    show(true)
    await wait(() => metricsCalls > pausedAt && backgroundCalls > 1, 'Resume did not refresh')
    tag = true
    flakyApps = true
    window.dispatchEvent(new Event('online'))
    await wait(() => text('Label app'), 'Retry missed the Docker label')
    tag = false
    delayed = true
    show(false)
    show(true)
    await wait(() => finishOldRequest && !text('Label app'), 'Docker removal or note refresh missing')
    admin = false
    window.dispatchEvent(new Event('online'))
    await wait(() => !!find('[aria-label=user]') && !text('First note'), 'Guest inherited admin notes')
    finishOldRequest()
    await sleep(40)
    check(!text('Late note'), 'Old identity repopulated notes')
    admin = true
    delayed = false
    window.dispatchEvent(new Event('online'))
    await wait(() => text('First note'), 'Admin did not reload notes')
    const card = kind => find(`[data-widget="${kind}"]`)
    const appName = [...document.querySelectorAll('main a div')].find(el => el.textContent === 'Test link')
    const appTitle = getComputedStyle(appName)
    const appPanel = getComputedStyle(appName.closest('a'))
    for (const widget of document.querySelectorAll('.widget-card')) {
        const title = getComputedStyle(widget.querySelector('.widget-title'))
        const panel = getComputedStyle(widget)
        check(title.fontSize === appTitle.fontSize && title.fontWeight === appTitle.fontWeight,
            `${widget.dataset.widget} title differs from app link typography`)
        check(panel.backgroundColor === appPanel.backgroundColor && panel.borderRadius === appPanel.borderRadius,
            `${widget.dataset.widget} panel differs from app links`)
    }
    const gap = parseFloat(getComputedStyle(find('.widget-grid')).columnGap)
    const square = card('notes').getBoundingClientRect()
    const wide = card('timezones').getBoundingClientRect()
    const large = card('holidays').getBoundingClientRect()
    const near = (a, b) => Math.abs(a - b) < 1
    check(square.width > 0 && near(square.width, square.height), 'Small card must be square')
    check(near(wide.width, 2 * square.width + gap) && near(wide.height, square.height), 'World clock lost its 1×2 footprint')
    check(near(large.width, wide.width) && near(large.height, large.width), 'Holiday card must cover 2×2 cells')
    const clockBody = card('timezones').querySelector('.widget-body')
    check(clockBody.querySelectorAll('.clock-time').length === 4, 'Expected four digital times')
    const lastClock = clockBody.querySelector('.city-clock:last-child .clock-details').getBoundingClientRect()
    check(wide.bottom - lastClock.bottom < wide.height * 0.2, 'World clock left excessive blank space below the cities')
    check(clockBody.scrollHeight <= clockBody.clientHeight + 1 && clockBody.scrollWidth <= clockBody.clientWidth + 1,
        'World clock should fit without scrolling')

    const editFeed = async size => {
        card('rss').querySelector('[aria-label=edit]').click()
        await wait(() => find('[name=widget-size]:checked')?.value === size, 'RSS size missing on open')
    }
    await wait(() => text('Fixture story'), 'RSS failed to load')
    const callsBeforeResize = rssCalls
    check(card('rss').dataset.size === 'large', 'Legacy tall RSS card lost its height')
    await editFeed('large')
    find('[name=widget-size][value=small]').click()
    find('[aria-label=close]').click()
    await wait(() => !find('[role=dialog]'), 'Cancelled feed editor remained open')
    check(rssWrites === 0 && card('rss').dataset.size === 'large', 'Closing saved unconfirmed RSS changes')
    await editFeed('large')
    find('[name=widget-size][value=wide]').click()
    button('Save').click()
    await wait(() => !find('[role=dialog]') && card('rss').dataset.size === 'wide', 'RSS resize failed')
    const savedFeed = JSON.parse(apps.find(app => app.id === 'rss').description)
    check(savedFeed.feeds[0] === 'https://example.org/feed' && rssWrites === 1 && rssCalls === callsBeforeResize,
        'Resizing replaced the feed or reloaded its data')
    await editFeed('wide')
    find('[aria-label=close]').click()
    await wait(() => !find('[role=dialog]'), 'Feed editor did not close')
    find('[aria-label=edit]').click()
    await wait(() => find('[role=dialog] select'), 'Metrics editor did not open')
    check(find('[role=dialog] select').value === '5', 'Wrong default metrics interval')
    find('[aria-label=close]').click()
    await wait(() => !find('[role=dialog]'), 'Metrics editor did not close')
    check(rejectFirstEdit, 'Opening the editor wrote unnecessary defaults')
    find('[aria-label=edit]').click()
    await wait(() => find('[role=dialog] select'), 'Metrics editor did not reopen')
    find('[name=widget-size][value=small]').click()
    change(find('[role=dialog] select'), '10')
    await sleep(50)
    find('[aria-label=close]').click()
    await wait(() => text('Test write failure') && find('[role=dialog]'), 'Failed save closed the editor')
    find('[aria-label=close]').click()
    await wait(() => savedMetrics?.refreshSec === 10 && savedMetrics.size === 'small' && !find('[role=dialog]'),
        'Fast close or retry lost the metrics interval or size')
    find('[aria-label=settings]').click()
    await wait(() => button('Background'), 'Settings did not open')
    button('Background').click()
    await wait(() => find('select option[value=picsum]'), 'Provider missing')
    const provider = find('select')
    check(provider.options.length === 5 && getComputedStyle(provider).colorScheme === 'dark', 'Native menu lost dark scheme')
    change(document.querySelectorAll('select')[1], '1h')
    await wait(() => imageTimers.length, 'No timer after selecting 1h')
    const oldImage = find('img[alt=background]').src
    imageTimers.at(-1)()
    await wait(() => find('img[alt=background]').src !== oldImage, 'Timer missed image revalidation')
    // Reconnect as soon as the fallback is visible, before the next polling tick.
    let reconnected = false
    const fallback = new MutationObserver(() => {
        if (videoAttempts < 2 || !find('img[alt=background]')) return
        fallback.disconnect()
        reconnected = true
        window.dispatchEvent(new Event('online'))
    })
    fallback.observe(find('img[alt=background]').parentElement, { childList: true })
    change(provider, 'default_video')
    await wait(() => reconnected, 'Video failure did not fall back')
    await wait(() => videoAttempts >= 4, 'Video did not retry on reconnect')
    button('General').click()
    await wait(() => find('fieldset input'), 'General settings missing')
    change(find('fieldset input'), 'Pending title')
    button('Data').click()
    await wait(() => find('input[type=file]'), 'Restore picker missing')
    const transfer = new DataTransfer()
    transfer.items.add(new File(['{"version":2}'], 'fixture.json'))
    const picker = find('input[type=file]')
    picker.files = transfer.files
    picker.dispatchEvent(new Event('change', { bubbles: true }))
    await wait(() => previewed && shownAlert && text('Restored note') && text('London') && text('Paris'), 'Restore missed notes or default city')
    button('General').click()
    await wait(() => find('fieldset input')?.value === 'Restored', 'Old draft survived import')
    find('fieldset input[type=checkbox]').click()
    await sleep(450)
    check(settings.siteTitle === 'Restored' && settings.weather.city === 'London' && settings.greeting.enabled, 'Old edit overwrote import')
}

const dist = new URL('../dist/', import.meta.url)
const index = await readFile(new URL('index.html', dist), 'utf8')
const script = `<script>
    (${exerciseDashboard})().then(() => 'passed', error => error.message).then(result => {
        document.documentElement.dataset.result = result
        navigator.sendBeacon('/result', result)
    })
</script>`
const result = Promise.withResolvers()
const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/result' && req.method === 'POST') {
        let message = ''
        for await (const chunk of req) message += chunk
        res.writeHead(204).end()
        return result.resolve(message)
    }
    if (path === '/') return res.end(index.replace('<body>', `<body>${script}`))
    if (/^\/assets\/[\w.-]+\.(js|css)$/.test(path)) {
        res.setHeader('content-type', path.endsWith('.js') ? 'text/javascript' : 'text/css')
        return res.end(await readFile(new URL(path.slice(1), dist)))
    }
    res.writeHead(404).end()
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = `http://127.0.0.1:${server.address().port}/`
if (process.argv.includes('--serve')) {
    console.log(url)
} else {
    const profile = await mkdtemp(join(tmpdir(), 'hearth-chrome-'))
    const browser = spawn('google-chrome', ['--headless', '--disable-gpu', '--disable-background-networking',
        `--user-data-dir=${profile}`, url], { stdio: 'inherit', timeout: 30000 })
    const closed = once(browser, 'close')
    try {
        const message = await Promise.race([result.promise, closed.then(() => 'Dashboard test did not complete')])
        if (message !== 'passed') throw new Error(message)
        console.log('Dashboard lifecycle checks passed')
    } finally {
        server.close()
        browser.kill()
        await closed
        await rm(profile, { recursive: true, force: true, maxRetries: 3 })
    }
}
