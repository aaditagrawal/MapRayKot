/**
 * Diacritic-insensitive normalization + matching for country names.
 */
import type { Country } from "./countries"

export function normalize(s: string): string {
  let out = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  out = out.toLowerCase()
  out = out.replace(/[’'`]/g, "")
  out = out.replace(/[^a-z0-9]+/g, " ").trim()
  if (out.startsWith("the ")) out = out.slice(4)
  return out
}

export function isMatch(query: string, country: Country): boolean {
  const q = normalize(query)
  if (!q) return false
  return country.matchSet.includes(q)
}

/** Enter submits the first suggestion, so exact names and aliases win. */
export function rankForSearch(
  query: string,
  countries: ReadonlyArray<Country>
): Array<Country> {
  const q = normalize(query)
  if (!q) return []
  const exact: Array<Country> = []
  const starts: Array<Country> = []
  const contains: Array<Country> = []
  for (const c of countries) {
    if (c.matchSet.includes(q)) exact.push(c)
    else if (c.matchSet.some((m) => m.startsWith(q))) starts.push(c)
    else if (c.matchSet.some((m) => m.includes(q))) contains.push(c)
  }
  return [...exact, ...starts, ...contains].slice(0, 8)
}
