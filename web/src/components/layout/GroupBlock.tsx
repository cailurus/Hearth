/**
 * 分组区块组件 - 显示应用和小组件的分组
 */

import { memo, useState, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Cog, GripVertical, Trash2 } from 'lucide-react'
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

import { useWidgetGrid } from '../../hooks/useWidgetGrid'
import type { useLinkDrag } from '../../hooks/useLinkDrag'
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
    linkDrag: ReturnType<typeof useLinkDrag>
    localTimezone: string
    statusMap?: Record<string, AppStatusItem>
    lang?: 'zh' | 'en'
}

function GroupBlockImpl({
    groupId,
    groupKind,
    name,
    items,
    isAdmin,
    onAdd,
    onEdit,
    onDelete,
    onDeleteGroup,
    onRenameGroup,
    linkDrag,
    statusMap,
}: GroupBlockProps) {
    // Widget fetch state used to be 21 props drilled from HomePage. They're
    // now read from a Context backed by useWidgets — 4 fields instead of
    // 21, with all per-instance state consolidated under byId.
    const { byId, metrics, metricsErr, netRate } = useWidgetData()
    const { t } = useTranslation(['widgets', 'common'])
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

    const { gridRef, cards, hasWidgets } = useWidgetGrid(items)
    const acceptsLinks = isAdmin && groupKind === 'app' && !isDockerGroup
    const preview = acceptsLinks && linkDrag.preview?.to === (groupId ?? '') ? linkDrag.preview : null
    const links = items.filter((_, index) => !cards[index])
    const dragGroup = !!groupId && isAdmin && !isDockerGroup && !renaming

    return (
        <div className={groupKind === 'system' ? 'group widget-region' : 'group widget-host'}
            data-link-group={acceptsLinks ? groupId ?? '' : undefined}
            aria-busy={acceptsLinks && linkDrag.saving || undefined}
        >
            <div data-group-handle draggable={dragGroup} className={`mb-3 flex items-center gap-2 ${dragGroup ? 'cursor-grab' : ''}`}>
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
                        className="rounded bg-white/10 px-2 py-0.5 dashboard-heading outline-none focus:ring-1 focus:ring-white/30"
                        autoFocus
                    />
                ) : (
                    <h2
                        className={`dashboard-heading ${isAdmin && groupId ? 'cursor-pointer hover:underline' : ''}`}
                        onDoubleClick={startRename}
                    >
                        {name}
                    </h2>
                )}
                {isAdmin && !isDockerGroup ? (
                    <>
                        <button
                            onClick={() => onAdd(groupId)}
                            className="invisible rounded-lg bg-white/[0.08] px-2 py-1 text-xs text-white/70 transition-colors hover:bg-white/[0.15] hover:text-white group-hover:visible"
                            aria-label="add"
                            title={t('widgets:add')}
                        >
                            +
                        </button>
                        {groupId && onDeleteGroup && groupKind !== 'system' ? (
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
                {preview && (
                    <span role="status" className="truncate rounded-md bg-black/60 px-2 py-1 text-xs text-white">
                        {t('widgets:linkSlot', { group: name, position: preview.index + 1 })}
                    </span>
                )}
            </div>
            <div ref={gridRef} className="widget-grid">
                {items.map((a, index) => {
                    const card = cards[index]
                    if (!card) return null
                    const { widget, cfg, size } = card
                    return (
                        <div
                            key={a.id}
                            data-widget-id={a.id}
                            data-widget={widget} data-size={size}
                            style={card.style}
                            className="dashboard-panel widget-card group/card relative flex flex-col overflow-hidden rounded-2xl text-sm"
                            onDragStart={event => {
                                event.stopPropagation()
                                event.preventDefault()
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
                            <div className="widget-title truncate font-medium">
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
                })}
            </div>
            {items.length === 0 && (
                <div className={`dashboard-panel rounded-2xl p-3 text-sm dashboard-secondary ${preview ? 'ring-2 ring-sky-200' : ''}`}>
                    {t(preview ? 'widgets:dropLink' : 'widgets:noItems')}
                </div>
            )}
            {links.length > 0 && (
                <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${hasWidgets ? 'mt-3' : ''}`}>
                    {links.map(a => {
                        const movable = acceptsLinks && a.source !== 'docker'
                        const isDragging = linkDrag.draggingId === a.id
                        return (
                            <div
                                key={a.id}
                                data-link-id={movable ? a.id : undefined}
                                className={`group/card relative ${movable ? 'link-card select-none' : ''} ${isDragging ? 'opacity-30' : ''}`}
                                onPointerDown={movable ? linkDrag.onPointerDown : undefined}
                                onDragStart={e => {
                                    e.stopPropagation()
                                    e.preventDefault()
                                }}
                            >
                                {(preview?.before === a.id || preview?.after === a.id) && (
                                    <span className={`absolute inset-y-0 w-1 rounded-full bg-sky-200 ${preview.before === a.id ? '-left-2' : '-right-2'}`} />
                                )}
                                {movable && (
                                    <span className="link-grip" title={t('widgets:moveLink')}>
                                        <GripVertical className="h-5 w-4" aria-hidden="true" />
                                    </span>
                                )}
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
                                    className="dashboard-panel group block rounded-2xl p-3 transition-all duration-200 ease-out hover:bg-black/35 hover:shadow-lg hover:shadow-black/10"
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
                                                <div className="mt-1 line-clamp-2 text-xs dashboard-secondary">{a.description}</div>
                                            ) : (
                                                <div className="truncate text-xs dashboard-secondary">{a.url}</div>
                                            )}
                                        </div>
                                    </div>
                                </a>
                            </div>
                        )
                    })}
                </div>
            )}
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
