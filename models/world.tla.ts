// SessionConfig owns the request. Start passes its result to the map and
// its companion (Locate scorer or Name inset) in the same playing phase.
let playing = false
let request = "loading"
let mapReady = false
let companionReady = false

export function start() {
  if (playing || request !== "ready") return
  playing = true
  companionReady = mapReady
}

export function settle(ok: boolean) {
  if (request !== "loading") return
  request = ok ? "ready" : "failed"
  mapReady = ok
}

export function retry() {
  if (request !== "failed" || playing) return
  request = "loading"
}

export function usableWhenClockStarts() {
  return !playing || mapReady
}

export function visibleMapHasCompanion() {
  return !playing || !mapReady || companionReady
}
