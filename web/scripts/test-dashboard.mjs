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
    const groups = [
        { id: 'sys', name: 'System Widgets', kind: 'system', sortOrder: 1 },
        { id: 'links', name: 'Links', kind: 'app', sortOrder: 2 },
        { id: 'empty', name: 'Empty', kind: 'app', sortOrder: 3 },
        { id: 'row', name: 'Full row', kind: 'app', sortOrder: 4 },
    ]
    const apps = [
        { id: 'metrics', groupId: 'sys', name: 'Metrics', url: 'widget:metrics', widgetPositions: { 6: { row: 3, col: 4 } } },
        { id: 'notes', groupId: 'sys', name: 'Notes', url: 'widget:notes' },
        { id: 'legacy', groupId: 'sys', name: 'Weather', url: 'widget:weather?city=Paris#forecast', description: '{"size":"small"}' },
        { id: 'app', groupId: 'links', name: 'Test link', url: location.origin, iconPath: 'lucide:Server' },
        { id: 'follow', groupId: 'sys', name: 'Default city', url: 'widget:weather', description: '{"followDefault":true}' },
        { id: 'calendar', groupId: 'sys', name: 'Holidays', url: 'widget:holidays?c=CN#today' },
        { id: 'clocks', groupId: 'sys', name: 'World clock', url: 'widget:timezones', description: '{"clocks":[],"size":"wide"}' },
        { id: 'rss', groupId: 'sys', name: 'RSS', url: 'widget:rss', description: '{"size":"tall","feeds":["https://example.org/feed"]}' },
        { id: 'docker', groupId: 'sys', name: 'Docker', url: 'widget:docker' },
        ...['one', 'two', 'three', 'four'].map(id => ({ id, name: id, groupId: 'row', url: location.origin, iconPath: 'lucide:Folder' })),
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
    let finishQuoteRefresh
    let metricsCalls = 0
    let backgroundCalls = 0
    let layoutWrites = 0
    const moves = []
    let resumeTransfer
    const iconRequests = []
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
                if (options.method === 'POST') {
                    const added = { ...JSON.parse(options.body), id: 'new-notes', sortOrder: apps.length }
                    apps.push(added)
                    return json(added, 201)
                }
                if (flakyApps) {
                    flakyApps = false
                    return json({ error: 'temporary failure' }, 503)
                }
                return json(tag ? [...apps, { ...apps[3], id: 'docker:abc', name: 'Label app', source: 'docker' }] : apps)
            case '/api/groups/reorder':
            case '/api/widgets/layout':
                layoutWrites++
                return json({ ok: true })
            case '/api/apps/move': {
                const move = JSON.parse(options.body)
                moves.push(move)
                if (move.to === 'empty') await new Promise(resolve => { resumeTransfer = resolve })
                const item = apps.find(app => app.id === move.id)
                item.groupId = move.to
                const target = move.target.filter(id => id !== move.id)
                target.splice(move.index, 0, move.id)
                target.forEach((id, index) => { apps.find(app => app.id === id).sortOrder = index + 1 })
                return json({ ok: true })
            }
            case '/api/apps/status':
                statusCalls++
                return json({ items: [{ id: 'app', status: 'error', statusCode: 500, latencyMs: 1 }] })
            case '/api/icon/resolve':
                iconRequests.push(JSON.parse(options.body))
                return json(iconRequests.length === 1
                    ? { iconPath: 'fixture.svg', iconUrl: '/assets/icons/fixture.svg', iconSource: 'site' }
                    : { iconPath: '', iconUrl: '', iconSource: '' })
            case '/api/apps/app':
                Object.assign(apps[3], JSON.parse(options.body))
                return json({ ok: true })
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
            case '/api/widgets/quote':
                if (url.searchParams.get('refresh') === '1') {
                    return new Promise(resolve => {
                        finishQuoteRefresh = () => resolve(json({ text: 'New words', author: ' zenquotes ' }))
                    })
                }
                return json({ text: 'A quiet moment', author: 'Avery Reed', fetchedAt: 1798500000 })
            case '/api/widgets/docker':
                return json({ available: true, containers: [], totalCpu: 0, totalMemUsed: 0, totalMemLimit: 0 })
            case '/api/widgets/rss':
                rssCalls++
                return json({ items: [{ title: 'Fixture story', link: 'https://example.org/story' }] })
            case '/api/widgets/weather': {
                const city = url.searchParams.get('city')
                cities.add(city)
                const daily = Array.from({ length: 7 }, (_, i) => ({
                    date: `2027-02-0${i + 1}`, weatherCode: 2, tempMinC: -3 + i, tempMaxC: 8 + i,
                }))
                return json({ city, temperatureC: 5, windSpeedKph: 5, weatherCode: 0, daily, fetchedAt: Math.floor(Date.now() / 1000) })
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
    // Synthetic clicks alone skip the pointer capture that can redirect a
    // real click from a nested control to the enclosing draggable card.
    const docker = card('docker')
    let captured = false
    docker.setPointerCapture = () => { captured = true }
    const press = target => {
        target.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true, pointerId: 1,
        }))
        check(!captured, 'Docker card captured a press on ' + target.outerHTML.slice(0, 80))
    }
    await wait(() => docker.querySelector('.docker-counts strong'), 'Docker summary missing')
    const count = docker.querySelector('.docker-counts strong')
    press(count)
    count.click()
    await wait(() => find('[role=dialog][aria-label="Container Details"]'), 'Docker details did not open')
    press(find('[role=dialog] .tabular-nums'))
    delete docker.setPointerCapture
    find('[role=dialog] [aria-label=close]').click()
    await wait(() => !find('[role=dialog]'), 'Docker details did not close')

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
    const large = card('timezones').getBoundingClientRect()
    const near = (a, b) => Math.abs(a - b) < 1
    check(square.width > 0 && near(square.width, square.height), 'Small card must be square')
    check(near(large.width, 2 * square.width + gap) && near(large.height, large.width), 'World clock must cover 2×2 cells')
    check(card('weather').querySelectorAll('.forecast-day').length === 7, 'Missing days in the weekly forecast')
    const bars = card('weather').querySelectorAll('.forecast-track span')
    check(bars[0].style.left === '0%' && bars[6].style.right === '0%' && parseFloat(bars[1].style.left) > 0,
        'Forecast temperatures must use a shared scale')
    const clockBody = card('timezones').querySelector('.widget-body')
    check(clockBody.querySelectorAll('.clock-time').length === 4, 'Expected four digital times')
    const lastClock = clockBody.querySelector('.city-clock:last-child .clock-details').getBoundingClientRect()
    check(large.bottom - lastClock.bottom < large.height * 0.2, 'World clock left excessive blank space below the cities')
    const faces = [...clockBody.querySelectorAll('.clock-face')].map(el => el.getBoundingClientRect())
    check(faces.length === 4 && near(faces[0].top, faces[1].top) && near(faces[0].left, faces[2].left)
        && faces[0].bottom < faces[2].top && faces[0].right < faces[1].left, 'Wrong four-city grid')
    check(clockBody.scrollHeight <= clockBody.clientHeight + 1 && clockBody.scrollWidth <= clockBody.clientWidth + 1,
        'World clock should fit without scrolling')

    // Saved anchors and automatic siblings survive changes in width.
    const region = find('.widget-region')
    const grid = find('.widget-grid')
    const resize = async width => {
        region.style.width = width + 'px'
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    const cells = () => {
        const { left, top, width } = grid.getBoundingClientRect()
        const css = getComputedStyle(grid)
        const step = (width + parseFloat(css.columnGap)) / Number(css.getPropertyValue('--columns'))
        const occupied = new Set()
        const result = {}
        for (const el of grid.children) {
            const box = el.getBoundingClientRect()
            const col = Math.round((box.left - left) / step)
            const row = Math.round((box.top - top) / step)
            check(box.right <= left + width + 1 && box.width > 0, 'Widget escaped the grid')
            for (let x = col; x < col + Math.round(box.width / step); x++) {
                for (let y = row; y < row + Math.round(box.height / step); y++) {
                    const key = x + ',' + y
                    check(!occupied.has(key), 'Overlapping widgets')
                    occupied.add(key)
                }
            }
            result[el.dataset.widgetId] = [row, col]
        }
        check(Object.keys(result).length === 8, 'Missing widgets')
        return result
    }
    await resize(960)
    const initial = cells()
    const metrics = card('metrics')
    check(metrics.style.gridRow === '3 / span 2' && metrics.style.gridColumn === '4 / span 2', 'Lost the saved desktop position')
    check(!metrics.closest('[draggable=true]') && !region.hasAttribute('data-link-group') &&
        !find('.widget-region [aria-label="delete group"]'), 'System widgets must stay in their group')
    for (const width of [740, 358, 960]) {
        await resize(width)
        cells()
    }
    check(JSON.stringify(cells()) === JSON.stringify(initial), 'Resize changed the desktop layout')
    region.style.width = ''
    const pointer = (el, type, point) => el.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerType: 'mouse', isPrimary: true, pointerId: 1,
        clientX: point.left + 12, clientY: point.top + 15,
    }))
    const dragItem = async (item, target, valid, inspect) => {
        target.scrollIntoView({ block: 'center' })
        const from = item.getBoundingClientRect()
        const to = target.getBoundingClientRect()
        const host = item.closest('[data-link-group]')
        if (host) host.setPointerCapture = () => {}
        pointer(item, 'pointerdown', from)
        await new Promise(requestAnimationFrame)
        pointer(item, 'pointermove', to)
        await new Promise(requestAnimationFrame)
        check(!!find('[data-link-group] [role=status]') === valid, 'Unexpected link preview for ' + target.outerHTML.slice(0, 60))
        check(document.querySelectorAll('[data-link-slot="true"]').length === Number(valid), 'Wrong number of landing slots')
        if (inspect) inspect(host, to)
        pointer(host ?? item, 'pointerup', to)
        await new Promise(requestAnimationFrame)
    }
    const link = () => find('[data-link-id=app]')
    const empty = find('[data-link-group=empty]')
    const links = find('[data-link-group=links]')
    await dragItem(metrics.querySelector('.widget-title'), empty, false)
    await dragItem(link(), metrics, false)
    check(!layoutWrites && !moves.length, 'A forbidden drag changed the dashboard')
    const row = find('[data-link-group=row] .link-grid')
    row.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))'
    const rowOrder = () => [...row.children].map(el => el.dataset.linkId).join()
    await dragItem(link(), find('[data-link-id=three]'), true, (host, to) => {
        const lift = find('.link-lift')
        check(lift?.inert && lift.textContent.includes('Test link') && lift.querySelector('svg') &&
            lift.querySelector('[role=img]') && !lift.querySelector('button'), 'Missing card face or interactive drag copy')
        check(rowOrder() === 'one,two,app,three,four' && row.lastElementChild.offsetTop > row.firstElementChild.offsetTop,
            'Preview did not wrap the last link')
        pointer(host, 'pointermove', { left: to.left + 1, top: to.top })
        check(rowOrder() === 'one,two,app,three,four' && !moves.length, 'Moving cards changed the hit zone or wrote early')
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    check(!moves.length && !find('.link-lift, [data-link-slot]') && links.contains(link()) && rowOrder() === 'one,two,three,four',
        'Escape left a preview or saved a move')

    // Allow grid translations and one short settle on the dragged card.
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const settles = []
    const feedback = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, timing) {
        if (this.dataset.linkId && frames.boxShadow) settles.push(this.dataset.linkId)
        if (this.dataset.linkId && (frames.rotate || frames.scale)) feedback.push(this.dataset.linkId)
        return animate.call(this, frames, timing)
    }
    const landed = async item => {
        await Promise.all(item.getAnimations().map(animation => animation.finished))
        await new Promise(requestAnimationFrame)
        check(settles.join() === (reducedMotion ? '' : item.dataset.linkId), 'Unexpected settle sequence for ' + item.dataset.linkId)
        check(!feedback.length, 'Unexpected tilt or bounce on ' + feedback.join())
        settles.length = 0
    }
    await dragItem(link(), empty, true)
    await wait(() => resumeTransfer && links.hasAttribute('aria-busy'), 'Missing pending transfer')
    await dragItem(link(), empty, false)
    await landed(link())
    resumeTransfer()
    await wait(() => empty.contains(link()) && !links.hasAttribute('aria-busy'), 'Link did not reach the empty group')
    check(!feedback.length && !settles.length, 'A delayed save replayed a drop animation')
    await dragItem(link(), links, true)
    await wait(() => links.contains(link()) && !links.hasAttribute('aria-busy'), 'Could not return the last link')
    await landed(link())
    check(!layoutWrites && moves.length === 2 && moves.every((move, i) => move.id === 'app' && move.from === (i ? 'empty' : 'links') &&
        move.source.join() === 'app' && !move.target.length && move.index === 0), 'Bad order snapshot or duplicate write')
    check(document.querySelectorAll('[data-link-id=app]').length === 1 && region.contains(metrics), 'Item moved twice or disappeared')

    await dragItem(link(), find('[data-link-id=three]'), true)
    await landed(link())
    check(rowOrder() === 'one,two,app,three,four', 'Wrong order after inserting into a full row')

    const one = find('[data-link-id=one]')
    await dragItem(one, find('[data-link-id=two]'), true)
    await landed(one)
    check(rowOrder() === 'two,one,app,three,four', 'Wrong order after swapping adjacent links')
    const three = find('[data-link-id=three]')
    await dragItem(three, find('[data-link-id=four]'), true)
    await landed(three)
    check(rowOrder() === 'two,one,app,four,three', 'Wrong order after swapping across rows')
    Element.prototype.animate = animate

    // Reopen before Modal finishes its exit animation. Cancelled drafts must be discarded.
    const checkReopen = async (trigger, selector, initial) => {
        trigger.click()
        await wait(() => find(selector)?.value === initial, `Missing initial value for ${selector}`)
        change(find(selector), 'Discard this draft')
        find('[role=dialog] [aria-label=close]').click()
        await sleep(55)
        trigger.click()
        await wait(() => find(selector)?.value === initial && document.activeElement === find(selector),
            `Reopening ${selector} retained a draft or lost focus`)
        find('[role=dialog] [aria-label=close]').click()
        await wait(() => !find('[role=dialog]'), `Could not close ${selector}`)
    }
    await checkReopen(find('.note-line'), '[role=dialog] input', 'First note')
    const addLink = [...document.querySelectorAll('[aria-label=add]')].find(el => !el.closest('.widget-region'))
    await checkReopen(addLink, '[role=dialog] form input', '')

    const editLink = () => link().querySelector('[aria-label=edit]').click()
    const iconPreview = () => find('[role=dialog] img[src="/assets/icons/fixture.svg"]')?.naturalWidth
    check(iconRequests.length === 0, 'Background refresh touched a custom icon')
    editLink()
    await wait(() => button('Auto'), 'Missing automatic icon option')
    button('Auto').click()
    await wait(iconPreview, 'Refresh did not display a decoded preview')
    check(apps[3].iconPath === 'lucide:Server', 'Preview changed the saved icon')
    button('Save').click()
    await wait(() => !find('[role=dialog]') && find('a img[src="/assets/icons/fixture.svg"]')?.naturalWidth,
        'Saved icon missing from the card')
    editLink()
    await wait(iconPreview, 'Reopened editor lost the saved icon')
    button('Refresh icon').click()
    await wait(() => find('[role=alert]') && iconPreview(), 'Failed refresh hid the icon or error')
    button('Save').click()
    await wait(() => !find('[role=dialog]'), 'Saving after a failed refresh did not close the editor')
    check(iconRequests.length === 2 && iconRequests.every(req => req.refresh && req.url === location.origin)
        && apps[3].iconPath === 'fixture.svg' && apps[3].iconSource === 'site', 'Save retried or cleared the icon')

    for (const kind of ['weather', 'timezones']) {
        check(card(kind).dataset.size === 'large', `Legacy ${kind} did not switch to 2×2`)
        card(kind).querySelector('[aria-label=edit]').click()
        await wait(() => find('[role=dialog]'), `Could not edit ${kind}`)
        check(!find('[name=widget-size]'), `Fixed ${kind} exposed a size picker`)
        find('[aria-label=close]').click()
        await wait(() => !find('[role=dialog]'), `Could not close ${kind}`)
    }
    find('.widget-region [aria-label=add]').click()
    await wait(() => find('[aria-label="World Clock 2×2"]'), 'Add widget dialog did not show clock size')
    check(find('[aria-label="Weather 2×2"]') && document.querySelectorAll('[role=dialog] .widget-size-preview').length === 14,
        'Add widget dialog offered the wrong size families')
    find('[aria-label="Notes 1×2"]').click()
    await wait(() => !find('[role=dialog]') && find('[data-widget=notes][data-size=wide]'), 'Adding wide notes failed')
    check(JSON.parse(apps.at(-1).description).size === 'wide', 'New widget size was not persisted')
    const editFeed = async size => {
        card('rss').querySelector('[aria-label=edit]').click()
        await wait(() => find('[name=widget-size]:checked')?.value === size, 'RSS size missing on open')
    }
    await wait(() => text('Fixture story'), 'RSS failed to load')
    const callsBeforeResize = rssCalls
    check(card('rss').dataset.size === 'large', 'Legacy tall RSS card lost its height')
    await editFeed('large')
    check(!find('[name=widget-size][value=small]'), 'RSS offered an unsupported layout')
    find('[name=widget-size][value=wide]').click()
    find('[aria-label=close]').click()
    await wait(() => !find('[role=dialog]'), 'Cancelled feed editor remained open')
    check(rssWrites === 0 && card('rss').dataset.size === 'large', 'Closing saved unconfirmed RSS changes')
    await editFeed('large')
    find('[name=widget-size][value=wide]').click()
    button('Save').click()
    await wait(() => !find('[role=dialog]') && card('rss').dataset.size === 'wide', 'RSS resize failed')
    const wide = card('rss').getBoundingClientRect()
    check(near(wide.width, large.width) && near(wide.height, square.height), 'RSS lost its 1×2 footprint')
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
    find('[name=widget-size][value=wide]').click()
    change(find('[role=dialog] select'), '10')
    await sleep(50)
    find('[aria-label=close]').click()
    await wait(() => text('Test write failure') && find('[role=dialog]'), 'Failed save closed the editor')
    find('[aria-label=close]').click()
    await wait(() => savedMetrics?.refreshSec === 10 && savedMetrics.size === 'wide' && !find('[role=dialog]'),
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

    find('[role=dialog] [aria-label=close]').click()
    await wait(() => !find('[role=dialog]') && text('A quiet moment'), 'Enabling the greeting did not load the quote')
    const caption = find('figcaption')
    const quote = find('blockquote')
    check(quote?.textContent === 'A quiet moment' && caption?.innerText.includes('Avery Reed'),
        'Keep the author below the quote')
    const quoteStyle = getComputedStyle(quote)
    const surface = getComputedStyle(quote.closest('figure'))
    check(surface.backgroundColor === 'rgba(0, 0, 0, 0)' && surface.backdropFilter === 'none', 'Quote gained a separate panel')
    check(quoteStyle.fontWeight === getComputedStyle(find('h1 + div p')).fontWeight && quoteStyle.fontStyle === 'normal'
        && parseFloat(getComputedStyle(caption).fontSize) < parseFloat(quoteStyle.fontSize), 'Quote typography lost its hierarchy')
    const source = caption.querySelector('a')
    check(source.href === 'https://zenquotes.io/' && source.innerText === 'ZenQuotes', 'Missing provider attribution')
    const author = caption.querySelector('span').getBoundingClientRect()
    const icon = caption.querySelector('button svg').getBoundingClientRect()
    const title = find('h1').getBoundingClientRect()
    check(near((author.left + icon.right) / 2, title.left + title.width / 2), 'Quote attribution drifted off the title axis')
    check(near(author.top + author.height / 2, icon.top + icon.height / 2) && icon.left - source.getBoundingClientRect().right < 80,
        'Refresh icon detached from the quote source')
    const stamp = caption.querySelector('time').closest('button')
    check(getComputedStyle(source).textDecorationLine === 'underline' && getComputedStyle(stamp).textDecorationLine === 'none',
        'Only the provider link should be underlined at rest')
    check(stamp.ariaLabel.includes('2026'), 'Full update date missing from accessible name')
    stamp.click()
    await wait(() => caption.innerText.includes(stamp.ariaLabel), 'Full update time unavailable on tap')
    stamp.click()
    const refresh = caption.querySelector('[aria-label=Refresh]')
    refresh.click()
    await wait(() => finishQuoteRefresh && refresh.ariaDisabled === 'true', 'Missing forced quote refresh')
    check(near(refresh.getBoundingClientRect().top + refresh.offsetHeight / 2, icon.top + icon.height / 2), 'Quote moved during refresh')
    finishQuoteRefresh()
    await wait(() => text('New words'), 'Quote did not refresh')
    check(caption.innerText.trim() === 'ZenQuotes', 'Repeated provider as author or showed a missing timestamp')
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
    if (path === '/assets/icons/fixture.svg') {
        res.setHeader('content-type', 'image/svg+xml')
        return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle r="8"/></svg>')
    }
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
