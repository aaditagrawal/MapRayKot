// Active in play.name.tsx. Two unique remaining countries. Event time can
// cross the deadline without a tick, or between an input and React's effects.
let now = 59400
let solved = 0
let skipped = 0
let flashUntil = 0
let pendingRender = false
let done = false
let saves = 0
let lateAnswer = false

export function elapse(to: 59999 | 60000 | 60001) {
  if (!done && to > now) now = to
}

function finish() {
  done = true
  saves++
}

export function answer(kind: "solve" | "skip" | "wrong") {
  if (done || pendingRender || kind === "wrong") return
  if (now >= 60000) lateAnswer = true
  if (kind === "solve") solved++
  else skipped++
  if (solved + skipped === 2) {
    finish()
    return
  }
  flashUntil = kind === "skip" ? now + 600 : 0
  pendingRender = true
}

// Interval renders also run the end-of-session effect. The flash effect
// only runs on a new phase; both effects see the same playing snapshot.
export function render() {
  if (done) return
  if (now >= 60000 && saves === 0) finish()
  if (pendingRender && flashUntil !== 0 && flashUntil <= now) {
    flashUntil = 0
    done = false
  }
  pendingRender = false
}

export function noLateAnswer() {
  return !lateAnswer
}

export function savedOnceAndTerminal() {
  return saves === (done ? 1 : 0)
}

export function validCursor() {
  return solved + skipped <= 2 && (done || solved + skipped < 2)
}
