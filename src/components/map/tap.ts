/** Use client pixels regardless of map zoom or SVG scale. */
export function withinTapSlop(dx: number, dy: number) {
  return Math.abs(dx) <= 6 && Math.abs(dy) <= 6
}

// Pointer capture can deliver an up outside the SVG or without a last move.
export function isMapTap(
  start: { startX: number; startY: number } | null,
  end: { clientX: number; clientY: number },
  bounds: Pick<DOMRect, "left" | "right" | "top" | "bottom">
) {
  return (
    start !== null &&
    withinTapSlop(end.clientX - start.startX, end.clientY - start.startY) &&
    end.clientX >= bounds.left &&
    end.clientX < bounds.right &&
    end.clientY >= bounds.top &&
    end.clientY < bounds.bottom
  )
}
