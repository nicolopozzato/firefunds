import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SwipeAction {
  label: string
  icon: ReactNode
  onAction: () => void
  /** The destructive one is red, comes last, and a long swipe does it. */
  destructive?: boolean
}

interface SwipeRowProps {
  /** Shown from the right, in order, when the row is dragged to the left. */
  actions: SwipeAction[]
  disabled?: boolean
  children: ReactNode
}

const ACTION_WIDTH = 76
/** A finger moving less than this hasn't chosen a direction yet. */
const SLOP_PX = 10
/** From the left edge iOS goes back: never a swipe of ours. */
const EDGE_PX = 24

/** One row open at a time: opening one closes the others. */
const openRows = new Set<() => void>()

/**
 * Phones: a list row that, dragged to the left, shows its actions (edit,
 * delete) as mail and banking apps do. A long swipe does the destructive one
 * at once; a tap on an open row closes it instead of opening the row. The
 * page still scrolls up and down, and a tap still opens the row.
 */
export default function SwipeRow({ actions, disabled = false, children }: SwipeRowProps) {
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef<{ x: number; y: number; base: number; horizontal: boolean | null; width: number } | null>(null)
  const moved = useRef(false)
  const open = actions.length * ACTION_WIDTH
  const destructive = actions.find((action) => action.destructive)

  const close = useRef(() => setOffset(0))
  useEffect(() => {
    const closeThis = close.current
    if (offset !== 0) {
      openRows.forEach((other) => other !== closeThis && other())
      openRows.clear()
      openRows.add(closeThis)
    } else {
      openRows.delete(closeThis)
    }
  }, [offset])
  useEffect(() => () => void openRows.delete(close.current), [])

  if (disabled || actions.length === 0) return <>{children}</>

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    moved.current = false
    if (event.pointerType === 'mouse' || event.clientX < EDGE_PX) return
    gesture.current = { x: event.clientX, y: event.clientY, base: offset, horizontal: null, width: event.currentTarget.offsetWidth }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current) return
    const dx = event.clientX - current.x
    const dy = event.clientY - current.y
    if (current.horizontal === null) {
      if (Math.hypot(dx, dy) < SLOP_PX) return
      current.horizontal = Math.abs(dx) > Math.abs(dy)
      if (!current.horizontal) {
        gesture.current = null
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    moved.current = true
    // Only to the left; beyond the actions it follows the finger, so a long swipe can delete.
    setOffset(Math.min(0, Math.max(-current.width, current.base + dx)))
  }

  const onPointerEnd = () => {
    const current = gesture.current
    gesture.current = null
    if (!current?.horizontal) return
    setDragging(false)
    if (destructive && -offset > current.width * 0.55) {
      setOffset(-current.width)
      navigator.vibrate?.(10)
      window.setTimeout(() => {
        destructive.onAction()
        setOffset(0)
      }, 180)
      return
    }
    setOffset(-offset > open / 2 ? -open : 0)
  }

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-y-0 right-0 flex" style={{ width: Math.max(open, -offset) }} aria-hidden={offset === 0}>
        {actions.map((action) => {
          // A long swipe: the destructive action takes the whole revealed width.
          const grows = action.destructive && -offset > open
          return (
            <button
              key={action.label}
              type="button"
              tabIndex={offset === 0 ? -1 : 0}
              onClick={() => {
                setOffset(0)
                action.onAction()
              }}
              className={cn(
                'flex flex-col items-center justify-center gap-1 text-xs font-medium transition-[flex-basis] duration-150',
                action.destructive ? 'bg-destructive text-destructive-foreground' : 'bg-muted text-foreground',
                grows ? 'flex-1' : 'shrink-0'
              )}
              style={grows ? undefined : { width: ACTION_WIDTH }}
            >
              <span className="[&>svg]:h-5 [&>svg]:w-5">{action.icon}</span>
              {action.label}
            </button>
          )
        })}
      </div>
      <div
        className={cn('relative bg-card touch-pan-y', !dragging && 'transition-transform duration-200 ease-out')}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(event) => {
          // The click ending a drag, or a tap on an open row, doesn't open the row.
          if (moved.current || offset !== 0) {
            event.preventDefault()
            event.stopPropagation()
            if (!moved.current) setOffset(0)
            moved.current = false
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}
