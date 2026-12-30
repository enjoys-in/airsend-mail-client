"use client"

import React from "react"
import { SWIPE_SLOP_PX, swipeCommits, swipeDirection, type SwipeSettings } from "@/lib/mail/swipe-actions"

/** How long the row takes to slide out, or back. */
const SETTLE_MS = 180

type Gesture = { id: number; x: number; y: number; state: "pending" | "dragging" | "scrolling" }

/**
 * A mail row's swipe (touch and pen only; a mouse keeps the hover buttons). The page keeps scrolling up and down
 * (touch-action: pan-y); a sideways move slides the row. Let go far enough and the row slides out and `onCommit`
 * runs with the direction, else it springs back. A direction whose action is "none" doesn't slide.
 */
export function useRowSwipe(enabled: Record<keyof SwipeSettings, boolean>, onCommit: (direction: keyof SwipeSettings) => void) {
    const [dx, setDx] = React.useState(0)
    const [dragging, setDragging] = React.useState(false)
    const gesture = React.useRef<Gesture | null>(null)
    // A tap that ended a swipe is not a click on the row
    const swallowClick = React.useRef(false)
    const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
    React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

    const clamp = React.useCallback((value: number) => {
        if (value > 0 && !enabled.right) return 0
        if (value < 0 && !enabled.left) return 0
        return value
    }, [enabled.left, enabled.right])

    const onPointerDown = React.useCallback((e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType === "mouse" || !e.isPrimary || (!enabled.left && !enabled.right)) return
        gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, state: "pending" }
    }, [enabled.left, enabled.right])

    const onPointerMove = React.useCallback((e: React.PointerEvent<HTMLElement>) => {
        const g = gesture.current
        if (!g || g.id !== e.pointerId || g.state === "scrolling") return
        const moveX = e.clientX - g.x
        const moveY = e.clientY - g.y
        if (g.state === "pending") {
            if (Math.abs(moveY) > SWIPE_SLOP_PX && Math.abs(moveY) > Math.abs(moveX)) {
                g.state = "scrolling"
                return
            }
            if (Math.abs(moveX) <= SWIPE_SLOP_PX || Math.abs(moveX) <= Math.abs(moveY)) return
            g.state = "dragging"
            setDragging(true)
            e.currentTarget.setPointerCapture?.(e.pointerId)
        }
        setDx(clamp(moveX))
    }, [clamp])

    const finish = React.useCallback((e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
        const g = gesture.current
        if (!g || g.id !== e.pointerId) return
        gesture.current = null
        if (g.state !== "dragging") return
        // The click a browser may send after the swipe; none comes after most swipes, so don't wait for one
        swallowClick.current = true
        setTimeout(() => { swallowClick.current = false }, 400)
        setDragging(false)
        const moved = clamp(e.clientX - g.x)
        const width = e.currentTarget.getBoundingClientRect().width
        if (!cancelled && moved !== 0 && swipeCommits(moved, width)) {
            const direction = swipeDirection(moved)
            setDx(direction === "right" ? width : -width)
            timer.current = setTimeout(() => {
                onCommit(direction)
                // A row the action keeps (read, star, pin) comes back
                setDx(0)
            }, SETTLE_MS)
        } else {
            setDx(0)
        }
    }, [clamp, onCommit])

    const onPointerUp = React.useCallback((e: React.PointerEvent<HTMLElement>) => finish(e, false), [finish])
    const onPointerCancel = React.useCallback((e: React.PointerEvent<HTMLElement>) => finish(e, true), [finish])

    /** Whether a click is the end of a swipe (then the row shouldn't open). Resets once read. */
    const consumeClick = React.useCallback(() => {
        const swallowed = swallowClick.current
        swallowClick.current = false
        return swallowed
    }, [])

    return {
        dx,
        dragging,
        settleMs: SETTLE_MS,
        consumeClick,
        handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
    }
}
