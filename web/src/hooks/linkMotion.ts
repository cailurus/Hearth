import { flushSync } from 'react-dom'

const ease = 'cubic-bezier(.2,.8,.25,1)'
const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const layoutElements = () => Array.from(document.querySelectorAll<HTMLElement>(
    '[data-link-id], [data-link-group] > [data-group-handle], [data-link-group] > .link-empty',
))

// Snapshot the rendered face, including the loaded icon and status, without
// mounting another interactive link or moving pointer capture between grids.
export function liftLink(element: HTMLElement, x: number, y: number, touch: boolean) {
    const box = element.getBoundingClientRect()
    const overlay = element.cloneNode(true) as HTMLElement
    overlay.removeAttribute('data-link-id')
    overlay.querySelector('.link-actions')?.remove()
    overlay.inert = true
    overlay.setAttribute('aria-hidden', 'true')
    overlay.className = 'link-card link-lift'
    overlay.style.width = `${box.width}px`
    overlay.style.transformOrigin = `${x - box.left}px ${y - box.top}px`
    if (touch) overlay.classList.add('link-touch')
    document.body.append(overlay)
    if (motion()) {
        overlay.animate([{ transform: 'none', boxShadow: 'none' }, {}], { duration: 120, easing: ease })
    }

    let left = box.left
    let top = box.top
    return {
        move(clientX: number, clientY: number) {
            left = box.left + clientX - x
            top = box.top + clientY - y
            overlay.style.translate = `${left}px ${top}px`
        },
        remove: () => overlay.remove(),
        settle(card: HTMLElement) {
            if (!motion()) return
            const target = card.getBoundingClientRect()
            const style = getComputedStyle(overlay)
            const transform = `translate(${left - target.left}px, ${top - target.top}px) ${style.transform}`
            const timing = { duration: 178, easing: ease }
            card.animate({
                transform: [transform, 'none'], boxShadow: [style.boxShadow, 'none'],
                transformOrigin: [overlay.style.transformOrigin, overlay.style.transformOrigin], zIndex: [20, 20],
            }, timing)
            const face = getComputedStyle(overlay.querySelector('a')!)
            card.querySelector('a')?.animate([{ backgroundColor: face.backgroundColor }, {}], timing)
        },
    }
}

// Measure only at a slot change. Read the interrupted frame before clearing
// its transform, so a reversal starts exactly where the card is visible.
export function changeLayout(update: () => void, liftedId?: string) {
    if (!motion()) return flushSync(update)
    const before = new Map(layoutElements().map(el => [el.dataset.linkId ?? el, el.getBoundingClientRect()]))
    flushSync(update)
    const next = layoutElements()
    for (const el of next) {
        for (const animation of el.getAnimations()) animation.cancel()
    }
    const targets = next.map(card => card.getBoundingClientRect())
    next.forEach((card, i) => {
        const id = card.dataset.linkId
        const old = before.get(id ?? card)
        if (!old || (liftedId && id === liftedId)) return
        const dx = old.left - targets[i].left
        const dy = old.top - targets[i].top
        if (!dx && !dy) return
        const start = `translate(${dx}px, ${dy}px)`
        // Take the lower row on a wrap, clearing the cards that slide
        // sideways in the upper row. Reverse the same path when moving up.
        if (Math.abs(dx) > targets[i].width * 1.5 && Math.abs(dy) > 20) {
            const middle = `translate(${dx / 2}px, ${dy * (dy > 0 ? .9 : .1)}px)`
            card.animate({ transform: [start, middle, 'none'] }, { duration: 216, easing: 'ease-in-out' })
        } else {
            card.animate({ transform: [start, 'none'] }, { duration: 186, easing: ease })
        }
    })
}

export function confirmDrop(card: HTMLElement) {
    if (!motion()) return
    const neighbors = Array.from(card.parentElement!.querySelectorAll<HTMLElement>('[data-link-id]'))
        .filter(other => other !== card)
        .map(other => ({ other, dx: other.offsetLeft - card.offsetLeft, dy: other.offsetTop - card.offsetTop }))
        .filter(({ dx, dy }) => (!dx && Math.abs(dy) < card.offsetHeight * 1.6) || (!dy && Math.abs(dx) < card.offsetWidth * 1.2))
        .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))
    if (!neighbors.length) {
        card.animate({ scale: ['1', '.982', '1.012', '1'] }, { duration: 238, easing: 'ease-in-out' })
    }
    neighbors.slice(0, 3).forEach(({ other, dx, dy }, i) => {
        const side = Math.sign(dx || dy)
        other.animate({ rotate: [0, 1.05, -.7, .32, 0].map(angle => `${angle * side}deg`) }, {
            duration: 272, delay: 22 * i, easing: 'ease-in-out',
        })
    })
}
