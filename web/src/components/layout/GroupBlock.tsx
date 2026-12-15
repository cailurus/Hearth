/**
 * 分组区块组件 - 显示应用和小组件的分组
 */

import { memo, useState, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Cog, Cpu, Download, HardDrive, MemoryStick, Trash2, Upload } from 'lucide-react'
import type { AppItem } from '../../types'
import { AppIcon } from '../cards/AppIcon'
import { DockerBadge } from '../cards/DockerBadge'
import type { AppStatusItem } from '../../hooks/useAppStatus'
import { StatusDot } from '../ui/StatusDot'
import { Spinner } from '../ui/Spinner'
import { WidgetBoundary } from '../ui'
import { WidgetStatusFooter } from '../ui/WidgetStatusFooter'
import { useWidgetData } from '../../contexts/WidgetDataContext'
import { WIDGET_LABEL_KEYS } from '../../utils/constants'

import { safeParseJSON, widgetKindFromUrl, formatBytesPerSec, formatGiB, shortenCpuModelName, isSystemGroup, isWidgetItem } from '../../utils'
import { getWidget } from '../../widgets/registry'

const noop = () => {}

interface GroupBlockProps {
    groupId: string | null
    name: string
    groupKind: 'system' | 'app' | string
    items: AppItem[]
    isAdmin: boolean
    onAdd: (groupId: string | null) => void
    onEdit: (item: AppItem) => void
    onDelete: (id: string) => void
    onDeleteGroup?: (groupId: string) => void
    onRenameGroup?: (groupId: string, name: string) => void
    onReorder: (groupId: string | null, ids: string[]) => Promise<void>
    localTimezone: string
    statusMap?: Record<string, AppStatusItem>
    lang?: 'zh' | 'en'
}

function GroupBlockImpl({
    groupId,
    name,
    groupKind,
    items,
    isAdmin,
    onAdd,
    onEdit,
    onDelete,
    onDeleteGroup,
    onRenameGroup,
    onReorder,
    statusMap,
}: GroupBlockProps) {
    // Widget fetch state used to be 21 props drilled from HomePage. They're
    // now read from a Context backed by useWidgets — 4 fields instead of
    // 21, with all per-instance state consolidated under byId.
    const { byId, metrics, metricsErr, netRate } = useWidgetData()
    const { t } = useTranslation(['widgets', 'common'])
    const [draggingId, setDraggingId] = useState<string | null>(null)
    const [dropTargetId, setDropTargetId] = useState<string | null>(null)
    const draggingIdRef = useRef<string | null>(null)

    // Inline rename state
    const [renaming, setRenaming] = useState(false)
    const [renameValue, setRenameValue] = useState('')
    const renameInputRef = useRef<HTMLInputElement>(null)

    const isDockerGroup = groupId === 'docker:'

    const startRename = useCallback(() => {
        if (!isAdmin || !groupId || !onRenameGroup || isDockerGroup) return
        setRenameValue(name)
        setRenaming(true)
        requestAnimationFrame(() => renameInputRef.current?.select())
    }, [isAdmin, groupId, onRenameGroup, isDockerGroup, name])

    const commitRename = useCallback(() => {
        const trimmed = renameValue.trim()
        if (trimmed && trimmed !== name && groupId && onRenameGroup) {
            onRenameGroup(groupId, trimmed)
        }
        setRenaming(false)
    }, [renameValue, name, groupId, onRenameGroup])

    const isSysGroup = isSystemGroup(groupKind, name)
    const isSystemWidgetsOnly = isSysGroup && items.length > 0 && items.every((it) => isWidgetItem(it.url))

    const dragItems = items

    const getNextOrder = (fromId: string, toId: string) => {
        const ids = dragItems.map((it) => it.id)
        const fromIndex = ids.indexOf(fromId)
        const toIndex = ids.indexOf(toId)
        if (fromIndex < 0 || toIndex < 0) return null
        if (fromIndex === toIndex) return null

        const next = [...ids]
        next.splice(fromIndex, 1)
        next.splice(toIndex, 0, fromId)
        return next
    }

    return (
        <div className="group">
            <div className="mb-3 flex items-center gap-2">
                {renaming ? (
                    <input
                        ref={renameInputRef}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={commitRename}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename()
                            if (e.key === 'Escape') setRenaming(false)
                        }}
                        className="rounded bg-white/10 px-2 py-0.5 text-base font-semibold text-white/80 outline-none focus:ring-1 focus:ring-white/30"
                        autoFocus
                    />
                ) : (
                    <h2
                        className={`text-base font-semibold text-white/80 ${isAdmin && groupId ? 'cursor-pointer hover:text-white/90' : ''}`}
                        onDoubleClick={startRename}
                    >
                        {name}
                    </h2>
                )}
                {isAdmin ? (
                    <>
                        <button
                            onClick={() => onAdd(groupId)}
                            className="invisible rounded-lg bg-white/[0.08] px-2 py-1 text-xs text-white/70 transition-colors hover:bg-white/[0.15] hover:text-white group-hover:visible"
                            aria-label="add"
                            title={t('widgets:add')}
                        >
                            +
                        </button>
                        {groupId && onDeleteGroup && !isDockerGroup ? (
                            <button
                                onClick={() => {
                                    if (window.confirm(t('widgets:deleteGroupConfirm'))) {
                                        onDeleteGroup(groupId)
                                    }
                                }}
                                className="invisible rounded-lg bg-white/[0.08] px-2 py-1 text-xs text-white/70 transition-colors hover:bg-red-500/40 hover:text-white group-hover:visible"
                                aria-label="delete group"
                                title={t('widgets:deleteGroup')}
                            >
                                −
                            </button>
                        ) : null}
                    </>
                ) : null}
            </div>
            <div
                className={
                    isSystemWidgetsOnly
                        ? 'grid grid-cols-2 gap-3 lg:grid-cols-3'
                        : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4'
                }
            >
                {items.length === 0 ? (
                    <div className="col-span-full rounded-2xl bg-black/25 p-3 text-sm text-white/50">{t('widgets:noItems')}</div>
                ) : (
                    items.map((a) => {
                        const widget = widgetKindFromUrl(a.url)
                        if (widget) {
                            const cfg = safeParseJSON(a.description)
                            // Widget card spans - responsive grid layout
                            const widgetCardClass =
                                isSystemWidgetsOnly
                                    ? 'col-span-2 sm:col-span-1'  // All widgets: full width on mobile, 1 col on tablet+
                                    : widget === 'timezones'
                                        ? 'col-span-2 sm:col-span-3 lg:col-span-2'
                                        : widget === 'metrics' || widget === 'docker'
                                            ? 'col-span-2 sm:col-span-1'
                                            : ''

                            // Let dated rows grow to fit wrapped names and makeup days.
                            const isRssTall = widget === 'rss' && cfg?.size === 'tall'
                            const fitRows = widget === 'holidays' || widget === 'currency' || widget === 'weather'
                            const widgetHeightClass = isRssTall ? 'h-[492px] row-span-2' : 'min-h-[240px]'
                            const bodyClass = fitRows ? 'flex-auto' : 'min-h-0 flex-1 [contain:size] overflow-x-hidden overflow-y-auto scrollbar-thin'

                            const widgetPadClass = 'p-4'

                            // When being dragged, show a ghost placeholder
                            const isDragging = draggingId === a.id
                            const isDropTarget = dropTargetId === a.id && draggingId && draggingId !== a.id

                            return (
                                <div
                                    key={a.id}
                                    className={`group/card relative flex flex-col overflow-hidden rounded-2xl bg-black/45 backdrop-blur-md ${widgetPadClass} transition-all duration-200 ease-out ${widgetCardClass} ${widgetHeightClass} ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-30 border-2 border-dashed border-white/20 bg-black/20' : isDropTarget ? 'ring-2 ring-white/30 scale-[1.02]' : 'hover:bg-black/50 hover:shadow-lg hover:shadow-black/10'}`}
                                    draggable={isAdmin}
                                    onDragStart={(e) => {
                                        if (!isAdmin) return
                                        draggingIdRef.current = a.id
                                        e.dataTransfer.effectAllowed = 'move'
                                        e.dataTransfer.setData('text/plain', a.id)
                                        // Create a clipped drag ghost to avoid showing full scrollable content
                                        const el = e.currentTarget
                                        const ghost = el.cloneNode(true) as HTMLElement
                                        ghost.style.width = `${el.offsetWidth}px`
                                        ghost.style.height = `${el.offsetHeight}px`
                                        ghost.style.overflow = 'hidden'
                                        ghost.style.position = 'absolute'
                                        ghost.style.top = '-9999px'
                                        ghost.style.left = '-9999px'
                                        document.body.appendChild(ghost)
                                        e.dataTransfer.setDragImage(ghost, e.nativeEvent.offsetX, e.nativeEvent.offsetY)
                                        setTimeout(() => document.body.removeChild(ghost), 0)
                                        // Delay state update so browser can capture drag image first
                                        setTimeout(() => {
                                            setDraggingId(a.id)
                                        }, 0)
                                    }}
                                    onDragEnd={() => {
                                        draggingIdRef.current = null
                                        setDraggingId(null)
                                        setDropTargetId(null)
                                    }}
                                    onDragEnter={(e) => {
                                        if (!isAdmin) return
                                        const fromId = draggingIdRef.current
                                        if (!fromId || fromId === a.id) return
                                        e.preventDefault()
                                        setDropTargetId(a.id)
                                    }}
                                    onDragOver={(e) => {
                                        if (!isAdmin) return
                                        const fromId = draggingIdRef.current
                                        if (!fromId || fromId === a.id) return
                                        e.preventDefault()
                                        e.dataTransfer.dropEffect = 'move'
                                        if (dropTargetId !== a.id) {
                                            setDropTargetId(a.id)
                                        }
                                    }}
                                    onDrop={async (e) => {
                                        if (!isAdmin) return
                                        e.preventDefault()
                                        const fromId = draggingIdRef.current || e.dataTransfer.getData('text/plain')
                                        draggingIdRef.current = null
                                        setDraggingId(null)
                                        setDropTargetId(null)
                                        if (!fromId || fromId === a.id) return
                                        const next = getNextOrder(fromId, a.id)
                                        if (!next) return
                                        await onReorder(groupId, next)
                                    }}
                                >
                                    {isAdmin ? (
                                        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover/card:opacity-100">
                                            <button
                                                className="rounded-lg bg-black/50 p-1 text-white/80 backdrop-blur-sm hover:bg-black/70 hover:text-white"
                                                aria-label="edit"
                                                title={t('widgets:edit')}
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onEdit(a)
                                                }}
                                            >
                                                <Cog className="h-4 w-4" />
                                            </button>
                                            <button
                                                className="rounded-lg bg-black/50 p-1 text-white/80 backdrop-blur-sm hover:bg-black/70 hover:text-white"
                                                aria-label="delete"
                                                title={t('common:delete')}
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onDelete(a.id)
                                                }}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ) : null}
                                    <div className="mb-3 truncate whitespace-nowrap text-sm font-semibold leading-tight text-white/90">
                                        {WIDGET_LABEL_KEYS[widget] ? t(WIDGET_LABEL_KEYS[widget] as never) : widget}
                                    </div>
                                    <div className={`min-w-0 ${bodyClass}`}>
                                        <WidgetBoundary
                                            key={widget}
                                            fallbackLabel={t('common:widgetError')}
                                            retryLabel={t('common:retry')}
                                        >
                                        {widget === 'metrics' ? (
                                            // Carve-out: metrics renders inline (cpu/mem/disk/net rows) and
                                            // shares one polling interval across all metrics widget instances —
                                            // doesn't fit the registry shape.
                                            metrics ? (
                                                <div className="space-y-2 sm:space-y-3 text-[11px] sm:text-xs text-white/85 overflow-hidden">
                                                    {cfg?.showCpu !== false ? (
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="flex items-center gap-1.5 sm:gap-2 shrink-0"><Cpu className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/70" />CPU</span>
                                                            <span className="text-right min-w-0 truncate">
                                                                {metrics.cpuModel ? <span className="mr-1">{shortenCpuModelName(metrics.cpuModel)} ·</span> : null}
                                                                <span className="tabular-nums">{metrics.unavailable?.includes('cpu') ? '—' : `${metrics.cpuPercent.toFixed(1)}%`}</span>
                                                            </span>
                                                        </div>
                                                    ) : null}
                                                    {cfg?.showMem !== false ? (
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="flex items-center gap-1.5 sm:gap-2 shrink-0"><MemoryStick className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/70" />{t('widgets:memory')}</span>
                                                            <span className="tabular-nums text-right min-w-0 truncate">
                                                                {metrics.unavailable?.includes('memory') ? '—' : `${formatGiB(metrics.memUsed)}/${formatGiB(metrics.memTotal)} · ${metrics.memPercent.toFixed(0)}%`}
                                                            </span>
                                                        </div>
                                                    ) : null}
                                                    {cfg?.showDisk !== false ? (
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="flex items-center gap-1.5 sm:gap-2 shrink-0"><HardDrive className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/70" />{t('widgets:disk')}</span>
                                                            <span className="tabular-nums text-right min-w-0 truncate">
                                                                {metrics.unavailable?.includes('disk') ? '—' : `${formatGiB(metrics.diskUsed)}/${formatGiB(metrics.diskTotal)} · ${metrics.diskPercent.toFixed(0)}%`}
                                                            </span>
                                                        </div>
                                                    ) : null}
                                                    {cfg?.showNet !== false ? (
                                                        <>
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="flex items-center gap-1.5 sm:gap-2 text-white/85 shrink-0"><Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/70" />{t('widgets:upload')}</span>
                                                                <span className="tabular-nums">{netRate ? formatBytesPerSec(netRate.upBps) : '—'}</span>
                                                            </div>
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="flex items-center gap-1.5 sm:gap-2 text-white/85 shrink-0"><Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-white/70" />{t('widgets:download')}</span>
                                                                <span className="tabular-nums">{netRate ? formatBytesPerSec(netRate.downBps) : '—'}</span>
                                                            </div>
                                                        </>
                                                    ) : null}
                                                </div>
                                            ) : metricsErr ? (
                                                <div className="flex h-full items-center justify-center text-xs text-white/60">{t('widgets:unavailable')}</div>
                                            ) : (
                                                <div className="flex h-full items-center justify-center"><Spinner size="sm" className="border-white/40" /></div>
                                            )
                                        ) : (() => {
                                            const spec = getWidget(widget)
                                            if (!spec) return null
                                            const slice = byId.get(a.id)
                                            return (
                                                <spec.Component
                                                    data={slice?.data ?? null}
                                                    error={slice?.error ?? null}
                                                    cfg={{ ...spec.defaultConfig as object, ...cfg }}
                                                    refresh={slice?.refresh ?? noop}
                                                    isAdmin={isAdmin}
                                                />
                                            )
                                        })()}
                                        </WidgetBoundary>
                                    </div>
                                    {widget === 'metrics' && metricsErr ? (
                                        <WidgetStatusFooter error={metricsErr} />
                                    ) : getWidget(widget)?.fetchData ? (
                                        <WidgetStatusFooter
                                            data={byId.get(a.id)?.data}
                                            error={byId.get(a.id)?.error}
                                            loading={byId.get(a.id)?.loading}
                                            refreshing={byId.get(a.id)?.refreshing}
                                            refresh={byId.get(a.id)?.refresh}
                                        />
                                    ) : null}
                                </div>
                            )
                        }

                        // When being dragged, show a ghost placeholder
                        const isDragging = draggingId === a.id
                        const isDropTarget = dropTargetId === a.id && draggingId && draggingId !== a.id

                        return (
                            <div
                                key={a.id}
                                className={`group/card relative transition-all duration-200 ease-out ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-30' : ''}`}
                                draggable={isAdmin}
                                onDragStart={(e) => {
                                    if (!isAdmin) return
                                    draggingIdRef.current = a.id
                                    e.dataTransfer.effectAllowed = 'move'
                                    e.dataTransfer.setData('text/plain', a.id)
                                    // Delay state update so browser can capture drag image first
                                    setTimeout(() => {
                                        setDraggingId(a.id)
                                    }, 0)
                                }}
                                onDragEnd={() => {
                                    draggingIdRef.current = null
                                    setDraggingId(null)
                                    setDropTargetId(null)
                                }}
                                onDragEnter={(e) => {
                                    if (!isAdmin) return
                                    const fromId = draggingIdRef.current
                                    if (!fromId || fromId === a.id) return
                                    e.preventDefault()
                                    setDropTargetId(a.id)
                                }}
                                onDragOver={(e) => {
                                    if (!isAdmin) return
                                    const fromId = draggingIdRef.current
                                    if (!fromId || fromId === a.id) return
                                    e.preventDefault()
                                    e.dataTransfer.dropEffect = 'move'
                                    if (dropTargetId !== a.id) {
                                        setDropTargetId(a.id)
                                    }
                                }}
                                onDrop={async (e) => {
                                    if (!isAdmin) return
                                    e.preventDefault()
                                    const fromId = draggingIdRef.current || e.dataTransfer.getData('text/plain')
                                    draggingIdRef.current = null
                                    setDraggingId(null)
                                    setDropTargetId(null)
                                    if (!fromId || fromId === a.id) return
                                    const next = getNextOrder(fromId, a.id)
                                    if (!next) return
                                    await onReorder(groupId, next)
                                }}
                            >
                                {isAdmin && a.source !== 'docker' ? (
                                    <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity group-hover/card:opacity-100">
                                        <button
                                            className="rounded-lg bg-black/50 p-1 text-white/80 backdrop-blur-sm hover:bg-black/70 hover:text-white"
                                            aria-label="edit"
                                            title={t('widgets:edit')}
                                            onClick={(e) => {
                                                e.preventDefault()
                                                e.stopPropagation()
                                                onEdit(a)
                                            }}
                                        >
                                            <Cog className="h-4 w-4" />
                                        </button>
                                        <button
                                            className="rounded-lg bg-black/50 p-1 text-white/80 backdrop-blur-sm hover:bg-black/70 hover:text-white"
                                            aria-label="delete"
                                            title={t('common:delete')}
                                            onClick={(e) => {
                                                e.preventDefault()
                                                e.stopPropagation()
                                                onDelete(a.id)
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ) : null}

                                <a
                                    href={a.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    draggable={false}
                                    className={`group block rounded-2xl bg-black/30 backdrop-blur-md p-3 transition-all duration-200 ease-out hover:bg-black/35 hover:shadow-lg hover:shadow-black/10 ${isDropTarget ? 'ring-2 ring-white/30 scale-[1.02]' : ''}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="relative">
                                            <AppIcon iconPath={a.iconPath} name={a.name} appUrl={a.url} />
                                            {a.source === 'docker' ? (
                                                <DockerBadge className="absolute -top-1 -right-1 ring-1 ring-black/40" />
                                            ) : null}
                                            {statusMap?.[a.id] ? (
                                                <StatusDot
                                                    status={statusMap[a.id].status}
                                                    statusCode={statusMap[a.id].statusCode}
                                                    className="absolute -bottom-0.5 -right-0.5 ring-1 ring-black/40"
                                                />
                                            ) : null}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="truncate text-sm font-medium text-white">{a.name}</div>
                                            {a.description ? (
                                                <div className="mt-1 line-clamp-2 text-xs text-white/70">{a.description}</div>
                                            ) : (
                                                <div className="truncate text-xs text-white/60">{a.url}</div>
                                            )}
                                        </div>
                                    </div>
                                </a>
                            </div>
                        )
                    })
                )}
            </div>
        </div>
    )
}

/**
 * GroupBlock is wrapped in React.memo so HomePage state churn (clock tick,
 * dialog state, drag hover) doesn't force every group on the page to
 * re-render. Widget data flows through WidgetDataContext and is therefore
 * not part of the prop comparison.
 */
export const GroupBlock = memo(GroupBlockImpl)
GroupBlock.displayName = 'GroupBlock'
