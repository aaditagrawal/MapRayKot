import { isMatch, rankForSearch } from "../src/lib/match"

// The two overlapping alias/prefix pairs in ISO_META, in menu order.
const pool = [
  {
    id: "180",
    name: "Democratic Republic of the Congo",
    iso2: "CD",
    iso3: "COD",
    aliases: ["congo kinshasa"],
    matchSet: ["democratic republic of the congo", "congo kinshasa"],
  },
  {
    id: "178",
    name: "Republic of the Congo",
    iso2: "CG",
    iso3: "COG",
    aliases: ["congo"],
    matchSet: ["republic of the congo", "congo"],
  },
  {
    id: "804",
    name: "Ukraine",
    iso2: "UA",
    iso3: "UKR",
    aliases: [],
    matchSet: ["ukraine"],
  },
  {
    id: "826",
    name: "United Kingdom",
    iso2: "GB",
    iso3: "GBR",
    aliases: ["uk"],
    matchSet: ["united kingdom", "uk"],
  },
]

let query = ""
let submitted = ""

// CountryAutocomplete.onKeyDown submits the first suggestion on Enter.
export function enter(value: "UK" | "Congo" | "Ukraine" | "con" | "") {
  query = value
  submitted = rankForSearch(value, pool)[0]?.id ?? ""
}

export function exactAnswerWins() {
  const exact = pool.find((country) => isMatch(query, country))
  return !exact || submitted === exact.id
}

export function partialAndEmptyInput() {
  if (query === "con") return submitted === "180"
  return query !== "" || submitted === ""
}
