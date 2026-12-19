import { classNames } from "@/ui.stylex"
import { Link, createFileRoute } from "@tanstack/react-router"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Country } from "@/lib/countries"
import type { WorldData } from "@/lib/geo"
import { WorldMap } from "@/components/map/WorldMap"
import { CountryInset } from "@/components/map/CountryInset"
import { GameHUD } from "@/components/game/GameHUD"
import { CountryAutocomplete } from "@/components/game/CountryAutocomplete"
import { SessionConfig } from "@/components/game/SessionConfig"
import { Button } from "@/components/ui/button"
import { COUNTRIES, shuffle } from "@/lib/countries"
import { saveNameBest } from "@/lib/storage"
import { remainingMs } from "@/lib/timer"

export const Route = createFileRoute("/play/name")({ component: NamePage })

type RoundOutcome =
  | { kind: "solved"; country: Country }
  | { kind: "skipped"; country: Country }

type Phase =
  | { kind: "setup" }
  | {
      kind: "playing"
      world: WorldData
      queue: Array<Country>
      cursor: number
      totalMs: number
      startedAt: number
      solved: Array<Country>
      skipped: Array<Country>
      flash: { country: Country; until: number } | null
    }
  | {
      kind: "done"
      totalMs: number
      solved: Array<Country>
      skipped: Array<Country>
    }

function NamePage() {
  const [phase, setPhase] = useState<Phase>({ kind: "setup" })

  if (phase.kind === "setup") {
    return (
      <Shell>
        <SessionConfig
          title="Name mode"
          description="We highlight a country on the map and point to it. Type its name — +4 correct, −1 skip."
          ctaLabel="Start naming"
          groups={[
            {
              key: "minutes",
              label: "Session length",
              unit: "min",
              choices: [
                { label: "5m", value: 5 },
                { label: "10m", value: 10 },
                { label: "15m", value: 15 },
                { label: "30m", value: 30 },
              ],
              defaultValue: 10,
              min: 1,
              max: 120,
            },
          ]}
          onStart={({ minutes }, world) => {
            setPhase({
              kind: "playing",
              world,
              queue: shuffle(COUNTRIES),
              cursor: 0,
              totalMs: minutes * 60_000,
              startedAt: performance.now(),
              solved: [],
              skipped: [],
              flash: null,
            })
          }}
        />
      </Shell>
    )
  }

  if (phase.kind === "done") {
    return (
      <Shell>
        <Summary
          phase={phase}
          onPlayAgain={() => setPhase({ kind: "setup" })}
        />
      </Shell>
    )
  }

  return (
    <Shell>
      <Active phase={phase} setPhase={setPhase} />
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className={classNames.routesPlayLocate190}>
      <nav className={classNames.routesPlayLocate191}>
        <Link to="/" className={classNames.routesPlayLocate192}>
          <span aria-hidden className={classNames.routesPlayLocate193}>
            ←
          </span>
          <span>Atlas</span>
        </Link>
        <span className={classNames.routesPlayLocate194}>
          <span className={classNames.routesPlayLocate195}>II.</span>
          Name
        </span>
      </nav>
      {children}
    </div>
  )
}

function Active({
  phase,
  setPhase,
}: {
  phase: Extract<Phase, { kind: "playing" }>
  setPhase: (p: Phase) => void
}) {
  const [, setTick] = useState(0)
  const endedRef = useRef(false)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 200)
    return () => clearInterval(id)
  }, [])

  const now = performance.now()
  const remaining = remainingMs(phase.startedAt, phase.totalMs, now)
  const timerPct = (remaining / phase.totalMs) * 100
  const remainingSec = Math.ceil(remaining / 1000)
  const flash = phase.flash && phase.flash.until > now ? phase.flash : null

  const finish = useCallback(
    (solved: Country[], skipped: Country[]) => {
      if (endedRef.current) return
      endedRef.current = true
      saveNameBest({
        score: solved.length * 4 - skipped.length,
        correct: solved.length,
        skipped: skipped.length,
        totalSeconds: phase.totalMs / 1000,
        at: Date.now(),
      })
      setPhase({ kind: "done", totalMs: phase.totalMs, solved, skipped })
    },
    [phase.totalMs, setPhase]
  )

  useEffect(() => {
    if (remaining === 0) finish(phase.solved, phase.skipped)
  }, [remaining, finish, phase.solved, phase.skipped])

  const target = phase.queue[phase.cursor]

  const solvedIds = useMemo(
    () => new Set(phase.solved.map((c) => c.id)),
    [phase.solved]
  )
  const pool = useMemo(() => {
    const taken = new Set<string>([
      ...phase.solved.map((c) => c.id),
      ...phase.skipped.map((c) => c.id),
    ])
    return COUNTRIES.filter((c) => !taken.has(c.id))
  }, [phase.solved, phase.skipped])

  const advanceCursor = (outcome: RoundOutcome) => {
    const answeredAt = performance.now()
    if (remainingMs(phase.startedAt, phase.totalMs, answeredAt) === 0) {
      finish(phase.solved, phase.skipped)
      return
    }
    const usedIds = new Set<string>([
      ...phase.solved.map((c) => c.id),
      ...phase.skipped.map((c) => c.id),
      outcome.country.id,
    ])
    const solved =
      outcome.kind === "solved"
        ? [...phase.solved, outcome.country]
        : phase.solved
    const skipped =
      outcome.kind === "skipped"
        ? [...phase.skipped, outcome.country]
        : phase.skipped
    let next = phase.cursor + 1
    while (next < phase.queue.length && usedIds.has(phase.queue[next].id)) {
      next++
    }
    if (next >= phase.queue.length) {
      finish(solved, skipped)
      return
    }
    setPhase({
      ...phase,
      cursor: next,
      solved,
      skipped,
      flash:
        outcome.kind === "solved"
          ? null
          : { country: outcome.country, until: answeredAt + 600 },
    })
  }

  const onSolve = (c: Country) => {
    if (c.id !== target.id) {
      // wrong country typed — ignore (no penalty)
      return
    }
    advanceCursor({ kind: "solved", country: c })
  }

  const onSkip = () => {
    advanceCursor({ kind: "skipped", country: target })
  }

  const score = phase.solved.length * 4 - phase.skipped.length

  return (
    <div className={classNames.routesPlayLocate196}>
      <GameHUD
        timerPct={timerPct}
        stats={[
          { label: "Time left", value: formatMMSS(remainingSec) },
          { label: "Score", value: `${score}`, accent: true },
          { label: "Correct", value: `${phase.solved.length}` },
          { label: "Skipped", value: `${phase.skipped.length}` },
        ]}
      />
      <div className={classNames.routesPlayName222}>
        <div className={classNames.routesPlayLocate197}>
          <WorldMap
            world={phase.world}
            targetId={target.id}
            solvedIds={solvedIds}
            wrongId={flash?.country.id ?? null}
            className={classNames.routesPlayLocate198}
          />
        </div>
        <div className={classNames.routesPlayName223}>
          <section className={classNames.routesPlayLocate197}>
            <div className={classNames.routesPlayName224}>
              <span className={classNames.componentsGameGameHUD10}>Region</span>
              <span className={classNames.routesPlayName225}>close-up</span>
            </div>
            <div className={classNames.routesPlayName226}>
              <CountryInset
                world={phase.world}
                targetId={target.id}
                className={classNames.routesPlayLocate198}
              />
            </div>
          </section>

          <section className={classNames.routesPlayLocate197}>
            <div className={classNames.routesPlayName224}>
              <span className={classNames.componentsGameGameHUD10}>
                Your answer
              </span>
              <span className={classNames.routesPlayName225}>+4 / −1</span>
            </div>
            <div className={classNames.routesPlayName226}>
              <CountryAutocomplete pool={pool} onSolve={onSolve} />
            </div>
          </section>

          <Button
            variant="outline"
            onClick={onSkip}
            className={classNames.routesPlayName227}
          >
            <span>Skip</span>
            <span className={classNames.routesPlayLocate195}>−1</span>
          </Button>

          {flash && (
            <div className={classNames.routesPlayName228}>
              <div className={classNames.routesPlayName229}>Skipped</div>
              <div className={classNames.routesPlayName230}>
                {flash.country.name}
              </div>
            </div>
          )}
        </div>
      </div>

      <p className={classNames.routesPlayLocate203}>
        <span>Type the highlighted country</span>
        <span aria-hidden>·</span>
        <span>Enter submits</span>
        <span aria-hidden>·</span>
        <span>Pinch / scroll to zoom</span>
      </p>
    </div>
  )
}

function Summary({
  phase,
  onPlayAgain,
}: {
  phase: Extract<Phase, { kind: "done" }>
  onPlayAgain: () => void
}) {
  const score = phase.solved.length * 4 - phase.skipped.length
  const total = phase.solved.length + phase.skipped.length
  const accuracy =
    total > 0 ? Math.round((phase.solved.length / total) * 100) : 0
  return (
    <div className={classNames.componentsGameSessionConfig27}>
      <header className={classNames.routesPlayLocate196}>
        <span className={classNames.componentsGameSessionConfig29}>
          <span className={classNames.componentsGameSessionConfig30} />
          Session complete
        </span>
        <div className={classNames.routesPlayLocate204}>
          <h2 className={classNames.routesPlayLocate205}>{score}</h2>
          <dl className={classNames.routesPlayName231}>
            <NameStat label="Correct" value={`${phase.solved.length}`} />
            <NameStat label="Skipped" value={`${phase.skipped.length}`} />
            <NameStat label="Accuracy" value={`${accuracy}%`} />
            <NameStat
              label="Length"
              value={`${Math.round(phase.totalMs / 60_000)} min`}
            />
          </dl>
        </div>
      </header>

      {phase.skipped.length > 0 && (
        <section className={classNames.componentsGameSessionConfig46}>
          <div className={classNames.routesPlayName232}>
            <span className={classNames.componentsGameGameHUD10}>Missed</span>
            <span className={classNames.routesIndex178}>
              {phase.skipped.length}
            </span>
          </div>
          <ul className={classNames.componentsGameSessionConfig41}>
            {phase.skipped.map((c) => (
              <li key={c.id} className={classNames.routesPlayName233}>
                {c.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={classNames.routesPlayLocate216}>
        <Button
          size="lg"
          onClick={onPlayAgain}
          className={classNames.routesPlayLocate217}
        >
          Play again
          <span aria-hidden className={classNames.routesPlayLocate218}>
            →
          </span>
        </Button>
        <Link to="/" className={classNames.routesPlayLocate192}>
          <span aria-hidden className={classNames.routesPlayLocate193}>
            ←
          </span>
          Atlas
        </Link>
      </div>
    </div>
  )
}

function NameStat({ label, value }: { label: string; value: string }) {
  return (
    <div className={classNames.routesPlayLocate219}>
      <dt className={classNames.routesPlayLocate220}>{label}</dt>
      <dd className={classNames.routesPlayLocate221}>{value}</dd>
    </div>
  )
}

function formatMMSS(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}
