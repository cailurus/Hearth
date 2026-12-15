import { useTranslation } from 'react-i18next'
import { Download, Upload } from 'lucide-react'
import type { HostMetrics } from '../../types'
import { formatBytesPerSec, formatGiB, shortenCpuModelName } from '../../utils'
import { Spinner } from '../ui/Spinner'

interface MetricsWidgetProps {
    data: HostMetrics | null
    error: string | null
    netRate: { upBps: number; downBps: number } | null
    config: Record<string, unknown> | null
}

export function MetricsWidget({ data, error, netRate, config }: MetricsWidgetProps) {
    const { t } = useTranslation('widgets')
    if (!data) return <div className="grid h-full place-items-center text-sm">{error ? t('unavailable') : <Spinner size="sm" />}</div>

    const resources = [
        { key: 'cpu', label: 'CPU', enabled: config?.showCpu, value: data.cpuPercent, detail: shortenCpuModelName(data.cpuModel || '') },
        { key: 'memory', label: t('memory'), enabled: config?.showMem, value: data.memPercent, detail: `${formatGiB(data.memUsed)} / ${formatGiB(data.memTotal)}` },
        { key: 'disk', label: t('disk'), enabled: config?.showDisk, value: data.diskPercent, detail: `${formatGiB(data.diskUsed)} / ${formatGiB(data.diskTotal)}` },
    ] as const
    const active = resources.filter(row => row.enabled !== false)
    if (!active.length && config?.showNet === false) return <div className="grid h-full place-items-center">—</div>
    return (
        <div className="host-metrics tabular-nums">
            {active.map(row => {
                const available = !data.unavailable?.includes(row.key) && Number.isFinite(row.value)
                return (
                    <div key={row.key} className="metric-resource">
                        <div className="flex min-w-0 items-baseline justify-between gap-2">
                            <span>{row.label}</span>
                            {available && <span className="metric-detail truncate dashboard-secondary" title={row.detail}>{row.detail}</span>}
                            <strong className="font-medium">{available ? `${row.value.toFixed(row.key === 'cpu' ? 1 : 0)}%` : '—'}</strong>
                        </div>
                        {available && <meter aria-label={row.label} min="0" max="100" value={row.value} />}
                    </div>
                )
            })}
            {config?.showNet !== false && (
                <div className="metric-network flex flex-wrap justify-between gap-x-2 text-white/85">
                    <span className="flex items-center gap-1"><Upload size={15} aria-hidden /><span className="sr-only">{t('upload')}</span>{netRate ? formatBytesPerSec(netRate.upBps) : '—'}</span>
                    <span className="flex items-center gap-1"><Download size={15} aria-hidden /><span className="sr-only">{t('download')}</span>{netRate ? formatBytesPerSec(netRate.downBps) : '—'}</span>
                </div>
            )}
        </div>
    )
}
