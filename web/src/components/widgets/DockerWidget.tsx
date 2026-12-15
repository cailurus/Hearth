import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DockerContainer, DockerResponse } from '../../types/models'
import { formatGiB } from '../../utils'
import { Spinner } from '../ui/Spinner'
import { DockerDetailModal } from './DockerDetailModal'
import { defineWidget } from '../../widgets/types'
import { apiGet } from '../../api'

interface DockerWidgetProps {
    data: DockerResponse | null
    error?: string | null
    isAdmin?: boolean
}

export function DockerWidget({ data, error, isAdmin }: DockerWidgetProps) {
    const { t } = useTranslation('widgets')
    const [detailOpen, setDetailOpen] = useState(false)

    if (!data) {
        const msg = String(error || '').trim()
        if (msg) return <div className="flex h-full items-center justify-center text-xs dashboard-secondary">{msg}</div>
        return <div className="flex h-full items-center justify-center"><Spinner size="sm" className="border-white/40" /></div>
    }

    if (data.error) return <div className="text-xs dashboard-secondary">{t("unavailable")}</div>

    if (!data.available) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                <div className="text-xs dashboard-secondary">{t('dockerNotAvailable')}</div>
                <div className="text-xs dashboard-secondary">{t('dockerMountHint')}</div>
            </div>
        )
    }

    const running = data.containers.filter((c: DockerContainer) => c.status === 'running').length
    const stopped = data.containers.filter((c: DockerContainer) => c.status !== 'running').length
    const sortedRunning = data.containers
        .filter((c: DockerContainer) => c.status === 'running')
        .sort((a: DockerContainer, b: DockerContainer) => b.cpuPercent - a.cpuPercent)

    return (
        <>
            <div
                className="docker-summary flex h-full cursor-pointer flex-col tabular-nums"
                role="button" tabIndex={0} aria-label={t('dockerDetails')}
                onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setDetailOpen(true)
                    }
                }}
                onClick={() => setDetailOpen(true)}
            >
                {/* Top: container counts */}
                <div className="docker-counts flex flex-wrap items-center gap-x-3 shrink-0">
                    <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full bg-green-400" />
                        <span><strong>{running}</strong> {t('dockerRunning')}</span>
                    </span>
                    {stopped > 0 && (
                        <span className="flex items-center gap-1">
                            <span className="inline-block h-2 w-2 rounded-full bg-gray-400" />
                            <span className="text-white/80"><strong>{stopped}</strong> {t('dockerStopped')}</span>
                        </span>
                    )}
                </div>

                {/* Middle: container list (scrollable) */}
                <div className="docker-list flex-1 min-h-0 overflow-y-auto scrollbar-thin">
                    {sortedRunning.map((c: DockerContainer) => (
                        <div key={c.id} className="flex items-center justify-between text-white/90">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-green-400/70" />
                                <span className="truncate">{c.name}</span>
                            </div>
                            <span className="shrink-0 ml-2 text-white/80">{c.statsAvailable === false ? '—' : `${c.cpuPercent.toFixed(1)}%`}</span>
                        </div>
                    ))}
                    {data.containers
                        .filter((c: DockerContainer) => c.status !== 'running')
                        .map((c: DockerContainer) => (
                            <div key={c.id} className="flex items-center justify-between dashboard-secondary">
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-gray-500/50" />
                                    <span className="truncate">{c.name}</span>
                                </div>
                                <span className="tabular-nums shrink-0 ml-2">{t('dockerStopped')}</span>
                            </div>
                        ))}
                </div>

                {/* Bottom: resource summary */}
                <div className="docker-resources flex flex-wrap items-center justify-between dashboard-secondary shrink-0">
                    <span>CPU <span className="tabular-nums text-white/80">{data.statsIncomplete ? "—" : `${data.totalCpu.toFixed(1)}%`}</span></span>
                    <span>MEM <span className="tabular-nums text-white/80">{data.statsIncomplete ? "—" : formatGiB(data.totalMemUsed)}</span></span>
                </div>
            </div>

            <DockerDetailModal
                open={detailOpen}
                onClose={() => setDetailOpen(false)}
                data={data}
                isAdmin={!!isAdmin}
            />
        </>
    )
}

export interface DockerConfig {
    refreshSec: 5 | 10 | 30
}

const DOCKER_DEFAULT_CONFIG: DockerConfig = { refreshSec: 10 }

function DockerView({ data, error, isAdmin }: {
    data: DockerResponse | null
    error: string | null
    cfg: DockerConfig
    refresh: () => void
    isAdmin: boolean
}) {
    return <DockerWidget data={data} error={error} isAdmin={isAdmin} />
}

export const dockerWidget = defineWidget<DockerConfig, DockerResponse, 'docker'>({
    kind: 'docker',
    labelKey: 'widgets:docker',
    defaultConfig: DOCKER_DEFAULT_CONFIG,
    pollIntervalMs: (cfg) => {
        const sec = cfg.refreshSec
        return (sec === 5 || sec === 10 || sec === 30 ? sec : 10) * 1000
    },
    fetchData: async (_cfg, signal) => {
        return apiGet<DockerResponse>('/api/widgets/docker', { signal })
    },
    Component: DockerView,
})
