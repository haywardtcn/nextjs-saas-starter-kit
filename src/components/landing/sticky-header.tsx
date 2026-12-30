"use client"

import { useEffect, useRef } from "react"

/**
 * The navbar, pinned to the top, publishing their own height
 * as `--header-h`.
 *
 * Anything that has to sit *under* a sticky header needs to know how tall it
 * is, and a number written into a class goes wrong as soon as the header changes:
 * a small misalignment rather than a visible bug, so nobody would chase it.
 *
 * The docs rails read the variable to know where to stop. Everything else
 * ignores it.
 */
export function StickyHeader({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const publish = () =>
      document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="sticky top-0 z-50">
      {children}
    </div>
  )
}
