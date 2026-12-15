// Compare two wall-clock readings at the same instant, independent of browser DST.
function civilMinutes(now: number, timeZone: string) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now)
    const value = (type: string) => Number(parts.find(part => part.type === type)?.value)
    return Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute')) / 60000
}

export function tzDeltaMeta(now: number, localTz: string, otherTz: string) {
    if (!otherTz) return null
    try {
        const local = civilMinutes(now, localTz)
        const other = civilMinutes(now, otherTz)
        const difference = other - local
        const sign = difference < 0 ? '−' : '+'
        const minutes = Math.abs(difference)
        const hoursPart = String(Math.floor(minutes / 60)).padStart(2, '0')
        const minutesPart = String(minutes % 60).padStart(2, '0')
        const day = Math.floor(other / 1440) - Math.floor(local / 1440)
        const wallClock = new Date(other * 60000)
        const hour = wallClock.getUTCHours()
        const time = wallClock.toISOString().slice(11, 16)
        return { day, time, offsetLabel: `${sign}${hoursPart}:${minutesPart}`, isDay: hour >= 7 && hour <= 18 }
    } catch {
        return null
    }
}
