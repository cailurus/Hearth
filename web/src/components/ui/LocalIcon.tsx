import { lazy, Suspense } from 'react'
import { Icon, type IconNode } from 'lucide-react'

interface LocalIconProps {
    name: string
    size?: number
    className?: string
    fallback?: string
}

// Load the icon geometry only for dashboards with custom Lucide icons or
// when opening the picker. Both old PascalCase and new catalog names work.
const CatalogIcon = lazy(async () => {
    const icons = new Map<string, IconNode>()
    try {
        const { default: nodes } = await import('lucide-static/icon-nodes.json')
        for (const [name, paths] of Object.entries(nodes)) {
            icons.set(name.replaceAll('-', ''), (paths as IconNode).map(([tag, attrs], index) =>
                [tag, { ...attrs, key: String(index) }]))
        }
    } catch {
        // A browser may still reference an older asset after an upgrade.
    }
    const aliases = new Map([['home', 'house'], ['edit', 'squarepen'], ['barchart', 'chartnoaxescolumn']])
    function Glyph({ name, size, className, fallback }: LocalIconProps) {
        const key = name.replaceAll('-', '').toLowerCase()
        const node = icons.get(aliases.get(key) || key)
        return node ? <Icon iconNode={node} size={size} className={className} /> : <span>{fallback}</span>
    }
    return { default: Glyph }
})

export function LocalIcon({ name, fallback = name.slice(0, 1).toUpperCase(), ...rest }: LocalIconProps) {
    return (
        <Suspense fallback={<span>{fallback}</span>}>
            <CatalogIcon name={name} fallback={fallback} {...rest} />
        </Suspense>
    )
}
