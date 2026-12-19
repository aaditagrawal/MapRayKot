import {
  historyLocate,
  historyName,
  saveLocateBest,
  saveNameBest,
} from "../src/lib/storage"

// One tab with synchronous, successful storage. Only the two storage
// operations are substituted; exercise the actual JSON codec and ranking.
let disk = new Map<string, string>()
const storage = {
  getItem: (key: string) => disk.get(key) ?? null,
  setItem(key: string, value: string) {
    disk.set(key, value)
  },
}
Object.defineProperty(globalThis, "localStorage", { value: storage })
Object.defineProperty(globalThis, "window", { value: globalThis })

let at = 0
let names = 0
let pins = 0

export function save(mode: "name" | "locate", hit: boolean) {
  if (at === 3) return
  at++
  if (mode === "name") {
    names++
    saveNameBest({
      score: hit ? 4 : -1,
      correct: hit ? 1 : 0,
      skipped: hit ? 0 : 1,
      totalSeconds: 60,
      at,
    })
  } else {
    pins++
    saveLocateBest({ score: hit ? 1000 : 0, turns: 1, perTurn: 5, at })
  }
}

function ranked(runs: { score: number; at: number }[]) {
  return runs.every(
    (run, i) =>
      i === 0 ||
      runs[i - 1].score > run.score ||
      (runs[i - 1].score === run.score && runs[i - 1].at > run.at)
  )
}

export function separateRankedHistories() {
  const name = historyName()
  const locate = historyLocate()
  return (
    name.length === names &&
    locate.length === pins &&
    ranked(name) &&
    ranked(locate)
  )
}
