import { scoreForDistanceKm } from "../src/lib/scoring"

type Distance =
  | 0
  | 1
  | 499
  | 500
  | 501
  | 1999
  | 2000
  | 2001
  | 4999
  | 5000
  | 5001
  | 20000

let km = 0
let points = 1000

export function pin(distance: Distance) {
  km = distance
  points = scoreForDistanceKm(km, false)
}

export function tiers() {
  if (km === 0) return points === 1000 && scoreForDistanceKm(0, true) === 1000
  if (km === 500) return points === 500
  if (km === 2000) return points === 100
  if (km >= 5000) return points === 0
  return points >= 0 && points <= 1000
}

/** @always */
export function fartherNeverScoresMore(before: { km: number; points: number }) {
  return km <= before.km || points <= before.points
}
