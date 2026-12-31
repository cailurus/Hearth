import { flushSync } from 'react-dom'

const ease = 'cubic-bezier(.2,.8,.25,1)'
const settleId = 'link-settle'
const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const layoutElements = () => Array.from(document.querySelectorAll<HTMLElement>(
    '[data-link-id], [data-link-group] > [data-group-handle], [data-link-group] > .link-empty',
))

// Snapshot the rendered face, including the loaded icon and status, without
// mounting another interactive link or moving pointer capture between grids.
export function liftLink(element: HTMLElement, x: number, y: number, touch: boolean) {
    // Measure the next lift without the previous card's settling transform.
    // Layout slides still need to be measured as rendered.
    for (const animation of document.getAnimations()) {
        if (animation.id === settleId) animation.cancel()
    }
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
            const timing = { id: settleId, duration: 178, easing: ease }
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
    // An unrelated slot change must not restart a slide that's already
    // heading to the right cell (e.g. a whole group moving up by one row).
    const next = layoutElements().filter(el => {
        if (liftedId && el.dataset.linkId === liftedId) return true
        const old = before.get(el.dataset.linkId ?? el)
        const rect = el.getBoundingClientRect()
        return old && (old.left !== rect.left || old.top !== rect.top)
    })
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
