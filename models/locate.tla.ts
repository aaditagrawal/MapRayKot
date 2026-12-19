import { scoreForDistanceKm } from "../src/lib/scoring"
import { remainingMs } from "../src/lib/timer"

// ActiveRound in play.locate.tsx, with the world loaded. Distance zero
// stands for an inside hit. Ticks and pointer releases compete to resolve.
let now = 4999
let rounds = 0
let score = 0
let feedback = false
let done = false
let missed = false
let latePin = false
let saves = 0

export function elapse(to: 5000 | 5001) {
  if (!feedback && !done && to > now) now = to
}

function resolve(km: number | null) {
  missed = km === null
  if (km !== null) score += scoreForDistanceKm(km, km === 0)
  if (now >= 5000 && !missed) latePin = true
  rounds++
  feedback = true
}

export function releasePin(km: 0 | 500 | 5001) {
  if (feedback || done) return
  resolve(remainingMs(0, 5000, now) === 0 ? null : km)
}

export function tick() {
  if (feedback || done || remainingMs(0, 5000, now) > 0) return
  resolve(null)
}

export function advance() {
  if (!feedback) return
  feedback = false
  if (rounds === 2) {
    saves++
    done = true
  } else {
    now = 4999
  }
}

export function expiredRoundIsMissed() {
  return !latePin
}

export function historyAndScoreAgree() {
  return (
    rounds <= 2 &&
    score >= 0 &&
    score <= 1000 * rounds &&
    (rounds < 2 || feedback || done) &&
    saves === (done ? 1 : 0)
  )
}
