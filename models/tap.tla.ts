import { isMapTap } from "../src/components/map/tap"

// One pointer on a 960x520 map. Capture can deliver a release outside;
// a release may also be the first event carrying the final position.
let pressed = false
let primary = false
let moved = false
let pinned = false
let releaseX = 2

export function down(leftButton: boolean) {
  if (pressed) return
  pressed = true
  primary = leftButton
  moved = false
  pinned = false
}

export function drag() {
  if (pressed && primary) moved = true
}

export function up(x: -1 | 2 | 8 | 9) {
  if (!pressed) return
  pressed = false
  releaseX = x
  // useZoomPan returns a start only for an undragged, tracked pointer.
  const start = primary && !moved ? { startX: 2, startY: 260 } : null
  pinned = isMapTap(
    start,
    { clientX: x, clientY: 260 },
    { left: 0, right: 960, top: 0, bottom: 520 }
  )
}

export function onlyMapTapsPin() {
  if (pressed) return true
  return pinned === (primary && !moved && releaseX >= 0 && releaseX <= 8)
}
