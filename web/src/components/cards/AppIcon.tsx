import { useState } from 'react'
import { isPrivateHost } from '../../utils'
import { useVpnModeEnabled } from '../../contexts/VpnModeContext'

import { LocalIcon } from '../ui/LocalIcon'

export interface AppIconProps {
    iconPath: string | null
    name: string
    size?: 'sm' | 'md' | 'lg'
    /**
     * The app's URL. Used by the VPN compat fallback path: when the
     * backend can't resolve an icon for a LAN service (because the
     * server's network can't reach it) but the user's browser can, we
     * point an `<img>` straight at `${origin}/favicon.ico`. Browsers
     * load cross-origin images fine — they just can't read the pixels,
     * which we don't need.
     */
    appUrl?: string | null
}

/**
 * App icon component with error handling fallback
 * Supports:
 * - Lucide icons (iconPath starts with "lucide:")
 * - Regular image icons (server-cached)
 * - VPN compat mode: when iconPath is empty and appUrl points at a
 *   private host, try the app's own /favicon.ico via the browser
 * - Fallback to first letter of name
 */
export function AppIcon(props: AppIconProps) {
    return <IconImage key={JSON.stringify([props.iconPath, props.appUrl])} {...props} />
}

function IconImage({ iconPath, name, size = 'md', appUrl }: AppIconProps) {
    const [hasError, setHasError] = useState(false)
    const [vpnFaviconErr, setVpnFaviconErr] = useState(false)
    const vpnMode = useVpnModeEnabled()

    const px = size === 'sm' ? 28 : size === 'lg' ? 44 : 36
    const lucidePx = size === 'sm' ? 18 : size === 'lg' ? 28 : 22
    const textClass = size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-base' : 'text-sm'
    const boxStyle: React.CSSProperties = { width: px, height: px, minWidth: px, minHeight: px }
    const boxClass = 'flex items-center justify-center rounded-lg bg-white/10 '

    // Lucide icon
    if (iconPath?.startsWith('lucide:')) {
        const iconName = iconPath.slice('lucide:'.length)

        return (
            <div className={boxClass} style={boxStyle}>
                <LocalIcon name={iconName} size={lucidePx} className="text-white/80" fallback={name.slice(0, 1).toUpperCase()} />
            </div>
        )
    }

    // VPN compat mode: when there's no server-cached icon for a LAN
    // service, attempt a direct browser load of `${origin}/favicon.ico`
    // before giving up. We only do this for private hosts so we don't
    // hammer random public sites with extra requests when they already
    // have a working server-cached path.
    if (!iconPath && vpnMode && appUrl && !vpnFaviconErr) {
        let origin: string | null = null
        let host = ''
        try {
            const u = new URL(appUrl)
            origin = u.origin
            host = u.hostname
        } catch {
            // fall through to letter fallback
        }
        if (origin && isPrivateHost(host)) {
            return (
                <img
                    src={`${origin}/favicon.ico`}
                    alt=""
                    className="rounded-lg bg-white/10 object-contain"
                    style={boxStyle}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setVpnFaviconErr(true)}
                />
            )
        }
    }

    // Fallback: first letter
    if (!iconPath || hasError) {
        return (
            <div className={`${boxClass} ${textClass} font-semibold`} style={boxStyle}>
                {name.slice(0, 1).toUpperCase()}
            </div>
        )
    }

    // Regular image icon (server-cached or absolute URL)
    const src = iconPath.startsWith('http') || iconPath.startsWith('data:')
        ? iconPath
        : `/assets/icons/${iconPath}`

    return (
        <img
            src={src}
            alt=""
            className={`rounded-lg bg-white/10  object-contain`}
            style={boxStyle}
            loading="lazy"
            onError={() => setHasError(true)}
        />
    )
}

export default AppIcon
