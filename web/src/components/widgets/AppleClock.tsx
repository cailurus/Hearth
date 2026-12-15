/**
 * Apple 风格模拟时钟组件
 */

import { useMemo } from 'react'

interface AppleClockProps {
    now: number
    timezone: string
    day: boolean
}

export function AppleClock({ now, timezone, day }: AppleClockProps) {
    const d = new Date(now)
    const formatter = useMemo(() => new Intl.DateTimeFormat('en-US', {
        timeZone: timezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }), [timezone])
    const parts = formatter.formatToParts(d)
    const hh = Number(parts.find((p) => p.type === 'hour')?.value || '0')
    const mm = Number(parts.find((p) => p.type === 'minute')?.value || '0')
    const ss = Number(parts.find((p) => p.type === 'second')?.value || '0')

    const msFrac = d.getMilliseconds() / 1000

    const hourAngle = ((hh % 12) + mm / 60) * 30
    const minuteAngle = (mm + ss / 60) * 6
    const secondAngle = (ss + msFrac) * 6

    const dial = day ? 'bg-stone-50 text-neutral-950' : 'bg-neutral-950 text-white'

    const numbers: Array<{ n: number; x: number; y: number; big?: boolean }> = [
        { n: 12, x: 50, y: 13, big: true },
        { n: 1, x: 65, y: 17 },
        { n: 2, x: 76, y: 28 },
        { n: 3, x: 80, y: 50, big: true },
        { n: 4, x: 76, y: 72 },
        { n: 5, x: 65, y: 83 },
        { n: 6, x: 50, y: 87, big: true },
        { n: 7, x: 35, y: 83 },
        { n: 8, x: 24, y: 72 },
        { n: 9, x: 20, y: 50, big: true },
        { n: 10, x: 24, y: 28 },
        { n: 11, x: 35, y: 17 },
    ]

    return (
        <div className={`clock-face aspect-square rounded-full ${dial}`}>
            <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
                {numbers.map(({ n, x, y, big }) => (
                    <text
                        key={n}
                        x={x}
                        y={y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="fill-current"
                        style={{ fontSize: big ? 12 : 10, fontWeight: big ? 650 : 500 }}
                    >
                        {n}
                    </text>
                ))}

                {/* Hour hand */}
                <g transform={`rotate(${hourAngle} 50 50)`}>
                    <line x1="50" y1="50" x2="50" y2="28" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </g>

                {/* Minute hand */}
                <g transform={`rotate(${minuteAngle} 50 50)`}>
                    <line x1="50" y1="50" x2="50" y2="20" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                </g>

                {/* Second hand */}
                <g transform={`rotate(${secondAngle} 50 50)`}>
                    <line x1="50" y1="58" x2="50" y2="6" stroke="#f59b32" strokeWidth="1.5" strokeLinecap="round" />
                </g>

                {/* Center dot */}
                <circle cx="50" cy="50" r="3" fill="#f59b32" />
            </svg>
        </div>
    )
}
