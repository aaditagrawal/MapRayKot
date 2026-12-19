import type { CountryFeature } from "../src/lib/geo"
import { distanceToFeature } from "../src/lib/scoring"
import { mergeCountryFeatures } from "../src/lib/world-features"

// A mainland and an island 20 degrees apart, as in the duplicate-id
// Australia fixture. The unrelated country must keep its own geometry.
let features: CountryFeature[] = []
let mainland = false
let island = false
let other = false

export function add(part: "mainland" | "island" | "other") {
  if (part === "mainland") {
    if (mainland) return
    mainland = true
  } else if (part === "island") {
    if (island) return
    island = true
  } else {
    if (other) return
    other = true
  }
  const x = part === "mainland" ? 0 : part === "island" ? 20 : 40
  features.push({
    type: "Feature",
    id: part === "other" ? "B" : "A",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [x, 0],
          [x, 2],
          [x + 2, 2],
          [x + 2, 0],
          [x, 0],
        ],
      ],
    },
  })
}

export function mergedHits() {
  const merged = mergeCountryFeatures(features)
  const a = merged.find((f) => f.id === "A")
  const b = merged.find((f) => f.id === "B")
  if (merged.length !== Number(mainland || island) + Number(other)) return false
  if (other !== Boolean(b) || (mainland || island) !== Boolean(a)) return false
  if (b && !distanceToFeature([41, 1], b).inside) return false
  if (!a) return true
  return (
    distanceToFeature([1, 1], a).inside === mainland &&
    distanceToFeature([21, 1], a).inside === island &&
    !distanceToFeature([41, 1], a).inside
  )
}
