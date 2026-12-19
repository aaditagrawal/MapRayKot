// Timer ticks refresh the display. The event handler must sample the clock
// again because the deadline can pass between ticks.
export function remainingMs(startedAt: number, duration: number, now: number) {
  return Math.max(0, duration - (now - startedAt))
}
