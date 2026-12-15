/**
 * 分组区块组件 - 显示应用和小组件的分组
 */

import { memo, useState, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Cog, Trash2 } from 'lucide-react'
import type { AppItem } from '../../types'
import { AppIcon } from '../cards/AppIcon'
import { DockerBadge } from '../cards/DockerBadge'
import type { AppStatusItem } from '../../hooks/useAppStatus'
import { StatusDot } from '../ui/StatusDot'
import { MetricsWidget } from '../widgets/MetricsWidget'
import { WidgetBoundary } from '../ui'
import { WidgetStatusFooter } from '../ui/WidgetStatusFooter'
import { useWidgetData } from '../../contexts/WidgetDataContext'
import { WIDGET_LABEL_KEYS } from '../../utils/constants'

import { safeParseJSON, widgetKindFromUrl } from '../../utils'
import { widgetSizeFor } from '../../widgets/layout'
import '../widgets/widgets.css'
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

    const hasWidgets = items.some(item => widgetKindFromUrl(item.url) !== null)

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
        <div className={hasWidgets ? 'group widget-region' : 'group'}>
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
                    hasWidgets
                        ? 'widget-grid'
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
                            const size = widgetSizeFor(widget, cfg?.size)

                            // When being dragged, show a ghost placeholder
                            const isDragging = draggingId === a.id
                            const isDropTarget = dropTargetId === a.id && draggingId && draggingId !== a.id

                            return (
                                <div
                                    key={a.id}
                                    data-widget={widget} data-size={size}
                                    className={`widget-card group/card relative flex flex-col overflow-hidden ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'opacity-30' : isDropTarget ? 'ring-2 ring-white/70' : ''}`}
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
                                        <div className="widget-actions absolute z-10 flex opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100">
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
                                    <div className="widget-title truncate font-semibold">
                                        {WIDGET_LABEL_KEYS[widget] ? t(WIDGET_LABEL_KEYS[widget] as never) : widget}
                                    </div>
                                    <div className="widget-body min-h-0 min-w-0 flex-1 overflow-auto scrollbar-thin">
                                        <WidgetBoundary
                                            key={widget}
                                            fallbackLabel={t('common:widgetError')}
                                            retryLabel={t('common:retry')}
                                        >
                                        {widget === 'metrics' ? (
                                            <MetricsWidget data={metrics} error={metricsErr} config={cfg} netRate={netRate} />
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
