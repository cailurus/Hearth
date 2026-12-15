import { useTranslation } from 'react-i18next'
import type { AppStatusItem } from '../../hooks/useAppStatus'

const labels = {
    up: 'statusUp', slow: 'statusSlow', error: 'statusError', down: 'statusDown', unknown: 'statusUnknown',
} as const

const colors: Record<string, string> = {
    error: 'bg-orange-400',
    up: 'bg-green-400',
    slow: 'bg-yellow-400',
    down: 'bg-red-400',
    unknown: 'bg-gray-400',
}

const glowColors: Record<string, string> = {
    error: 'rgba(251,146,60,0.7)',
    up: 'rgba(74,222,128,0.7)',
    slow: 'rgba(250,204,21,0.7)',
    down: 'rgba(248,113,113,0.7)',
    unknown: 'rgba(156,163,175,0.5)',
}

interface StatusDotProps {
    status: AppStatusItem['status']
    statusCode: number
    className?: string
}

export function StatusDot({ status, statusCode, className = '' }: StatusDotProps) {
    const { t } = useTranslation('common')
    const label = t(labels[status]) + (statusCode ? ` · HTTP ${statusCode}` : '')
    const glow = glowColors[status] || glowColors.unknown

    return (
        <span
            className={`inline-block h-2 w-2 rounded-full ${colors[status] || colors.unknown} ${className}`}
            style={{
                animation: 'statusBreath 2s ease-in-out infinite',
                boxShadow: `0 0 4px 1px ${glow}`,
            }}
            title={label}
            role="img"
            aria-label={label}
        />
    )
}
