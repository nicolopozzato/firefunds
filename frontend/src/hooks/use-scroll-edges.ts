import { useCallback, useEffect, useState } from 'react'

/**
 * Whether a box that scrolls sideways has something hidden on its left or on
 * its right, so a fixed column draws its edge only when rows pass under it.
 * Use the returned ref on the scrolling element.
 */
export function useScrollEdges<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const update = useCallback(() => {
    if (!element) return
    const left = element.scrollLeft > 1
    const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
    setEdges((current) => (current.left === left && current.right === right ? current : { left, right }))
  }, [element])

  useEffect(() => {
    if (!element) return
    update()
    element.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    if (element.firstElementChild) observer.observe(element.firstElementChild)
    return () => {
      element.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [element, update])

  return { ref: setElement, ...edges }
}
