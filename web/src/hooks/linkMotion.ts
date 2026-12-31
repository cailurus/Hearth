import { flushSync } from 'react-dom'

const ease = 'cubic-bezier(.2,.8,.25,1)'
const dropEffect = 'link-drop'
const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const layoutElements = () => Array.from(document.querySelectorAll<HTMLElement>(
    '[data-link-id], [data-link-group] > [data-group-handle], [data-link-group] > .link-empty',
))

// Snapshot the rendered face, including the loaded icon and status, without
// mounting another interactive link or moving pointer capture between grids.
export function liftLink(element: HTMLElement, x: number, y: number, touch: boolean) {
    // Keep the previous drop's tilt out of the new lift and FLIP snapshot.
    // In-flight layout translations still need to be measured as rendered.
    for (const animation of document.getAnimations()) {
        if (animation.id === dropEffect) animation.cancel()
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
            const timing = { id: dropEffect, duration: 178, easing: ease }
            const landing = card.animate({
                transform: [transform, 'none'], boxShadow: [style.boxShadow, 'none'],
                transformOrigin: [overlay.style.transformOrigin, overlay.style.transformOrigin], zIndex: [20, 20],
            }, timing)
            const face = getComputedStyle(overlay.querySelector('a')!)
            card.querySelector('a')?.animate([{ backgroundColor: face.backgroundColor }, {}], timing)
            return landing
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

export function confirmDrop(card: HTMLElement, before: string[], expected: string[]) {
    if (!motion() || document.hidden || !card.isConnected) return
    const grid = card.parentElement!
    const links = Array.from(grid.querySelectorAll<HTMLElement>('[data-link-id]'))
    if (links.length !== expected.length || links.some((el, i) => el.dataset.linkId !== expected[i])) return

    // Only links displaced by this move can respond. Check the visible
    // edges too: adjacent indices can be at opposite ends of two rows.
    const { columnGap, rowGap } = getComputedStyle(grid)
    const box = card.querySelector('a')!.getBoundingClientRect()
    const near = (a: number, b: number) => Math.abs(a - b) < 1
    let delay = 0
    links.forEach((other, i) => {
        if (other === card || before[i] === expected[i]) return
        const rect = other.querySelector('a')!.getBoundingClientRect()
        const gapX = Math.max(rect.left - box.right, box.left - rect.right)
        const gapY = Math.max(rect.top - box.bottom, box.top - rect.bottom)
        const across = near(rect.top, box.top) && near(gapX, parseFloat(columnGap))
        const vertical = near(rect.left, box.left) && near(gapY, parseFloat(rowGap))
        if (!across && !vertical) return
        const side = Math.sign(across ? rect.left - box.left : rect.top - box.top)
        other.animate({ rotate: [0, .8, -.45, .18, 0].map(angle => `${angle * side}deg`) }, {
            id: dropEffect, duration: 220, delay, easing: 'ease-in-out',
        })
        delay += 16
    })
}
