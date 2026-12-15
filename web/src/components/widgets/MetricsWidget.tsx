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

    const cpu = shortenCpuModelName(data.cpuModel || '')
    const resources = [
        { key: 'cpu', label: 'CPU', enabled: config?.showCpu, value: data.cpuPercent, detail: cpu },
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
                        <div className="metric-heading">
                            <span>{row.label}</span>
                            {available && (
                                <span className="metric-detail truncate dashboard-secondary" title={row.detail}>
                                    {row.detail}
                                    {row.key === 'cpu' && data.cpuCores > 0 && (
                                        <span className="metric-cores">{cpu && ' · '}{t('cpuCores', { count: data.cpuCores })}</span>
                                    )}
                                </span>
                            )}
                            <strong className="font-medium">{available ? `${row.value.toFixed(row.key === 'cpu' ? 1 : 0)}%` : '—'}</strong>
                        </div>
                        {available && <meter aria-label={row.label} min="0" max="100" value={row.value} />}
                    </div>
                )
            })}
            {config?.showNet !== false && (
                <div className="metric-network flex flex-wrap justify-between gap-x-2 text-white/85">
                    <span><Upload size={15} aria-hidden /><span className="metric-direction">{t('upload')}</span>{netRate ? formatBytesPerSec(netRate.upBps) : '—'}</span>
                    <span><Download size={15} aria-hidden /><span className="metric-direction">{t('download')}</span>{netRate ? formatBytesPerSec(netRate.downBps) : '—'}</span>
                </div>
            )}
        </div>
    )
}
