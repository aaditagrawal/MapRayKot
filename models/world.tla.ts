// useWorld has a shared request but per-mount data, error and retry state.
// The map and its companion (Locate scorer or Name inset) mount together
// on a cold Start. Only WorldMap offers retry.
let playing = false
let request = "loading"
let mapReady = false
let companionReady = false
let retrying = false

export function start() {
  if (playing) return
  playing = true
  if (request === "failed") request = "loading"
}

export function settle(ok: boolean) {
  if (request !== "loading") return
  request = ok ? "ready" : "failed"
  mapReady = ok
  if (!retrying) companionReady = ok
}

export function retry() {
  if (request !== "failed" || !playing) return
  request = "loading"
  retrying = true
}

export function usableWhenClockStarts() {
  return !playing || mapReady
}

export function visibleMapHasCompanion() {
  return !playing || !mapReady || companionReady
}
