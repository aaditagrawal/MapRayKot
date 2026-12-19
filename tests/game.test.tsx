import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { afterEach, expect, test, vi } from "vitest"
import { COUNTRIES } from "../src/lib/countries"
import { rankForSearch } from "../src/lib/match"
import { historyName } from "../src/lib/storage"

// Keep the shuffle in order. A small square around the view center makes
// the first Locate result deterministic without mocking the projection.
const world = {
  features: [
    {
      type: "Feature",
      id: COUNTRIES[0].id,
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-10, -10],
            [-10, 10],
            [10, 10],
            [10, -10],
            [-10, -10],
          ],
        ],
      },
    },
  ],
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

async function setup(mode: "name" | "locate", pending?: Promise<Response>) {
  // Each case needs a fresh world request, not the previous route's cache.
  vi.resetModules()
  vi.spyOn(window, "scrollTo").mockImplementation(() => {})
  const fetchMap = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => Response.json(world))
  if (pending) fetchMap.mockReturnValueOnce(pending)
  const { Route } =
    mode === "name"
      ? await import("../src/routes/play.name")
      : await import("../src/routes/play.locate")
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: Route.options.component,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  vi.spyOn(Math, "random").mockReturnValue(0.9999)
  const clock = vi.spyOn(performance, "now").mockReturnValue(0)
  const start = screen.getByRole("button", { name: /Start/ })
  return { clock, start }
}

function mapSurface() {
  const svg = document.querySelector("svg[viewBox='0 0 960 520']")
  if (!(svg instanceof SVGSVGElement)) throw new Error("Missing world map")
  svg.setPointerCapture = () => {}
  svg.getBoundingClientRect = () => new DOMRect(0, 0, 960, 520)
  return svg
}

function release(from = 480, to = from, button = 0) {
  const svg = mapSurface()
  const pointer = { button, pointerId: 1, pointerType: "mouse", clientY: 260 }
  fireEvent.pointerDown(svg, { ...pointer, clientX: from })
  fireEvent.pointerUp(svg, { ...pointer, clientX: to })
}

test("every full name and alias wins over partial matches on Enter", () => {
  for (const country of COUNTRIES) {
    for (const query of [country.name, ...country.aliases]) {
      expect
        .soft(rankForSearch(query, COUNTRIES)[0]?.id, query)
        .toBe(country.id)
    }
  }
})

async function retryMap(mode: "name" | "locate") {
  let fail: () => void
  const pending = new Promise<Response>((resolve) => {
    fail = () => resolve(new Response(null, { status: 503 }))
  })
  const { start } = await setup(mode, pending)
  expect.soft(start.hasAttribute("disabled")).toBe(true)
  fireEvent.click(start)
  await act(async () => fail())
  await act(async () => fireEvent.click(screen.getByText("Try again")))
  const ready = screen.queryByRole("button", { name: /Start/ })
  if (ready) fireEvent.click(ready)
}

test("Locate waits for the map and scores after retry", async () => {
  await retryMap("locate")
  release()
  expect(screen.queryByText("+1000")).not.toBeNull()
})

test("Name waits for the map and shows the inset after retry", async () => {
  await retryMap("name")
  expect(
    document.querySelector("svg[viewBox='0 0 360 240'] path")
  ).not.toBeNull()
})

test("a correct answer just before expiry is saved once", async () => {
  const { clock, start } = await setup("name")
  fireEvent.click(start)
  const input = screen.getByRole("textbox")
  fireEvent.change(input, { target: { value: COUNTRIES[0].name } })
  clock.mockReturnValue(599999)
  act(() => {
    fireEvent.keyDown(input, { key: "Enter" })
    clock.mockReturnValue(600000)
  })
  expect(historyName()).toMatchObject([{ correct: 1, skipped: 0, score: 4 }])
})

test.each(["solve", "skip"])(
  "a late %s cannot change the saved score before the next tick",
  async (action) => {
    const { clock, start } = await setup("name")
    fireEvent.click(start)
    const input = screen.getByRole("textbox")
    fireEvent.change(input, { target: { value: COUNTRIES[0].name } })
    clock.mockReturnValue(600000)
    if (action === "skip") fireEvent.click(screen.getByText("Skip"))
    else fireEvent.keyDown(input, { key: "Enter" })
    expect(historyName()).toMatchObject([{ correct: 0, skipped: 0, score: 0 }])
    expect(screen.getByText("Session complete")).toBeDefined()
  }
)

test("a delayed skip reveal cannot reopen a completed Name run", async () => {
  const { clock, start } = await setup("name")
  fireEvent.click(start)
  clock.mockReturnValue(599400)
  act(() => {
    fireEvent.click(screen.getByText("Skip"))
    clock.mockReturnValue(600000)
  })
  expect(historyName()).toMatchObject([{ skipped: 1, score: -1 }])
  expect(screen.queryByText("Session complete")).not.toBeNull()
})

test("a pin released on the deadline counts as a miss, even before the tick", async () => {
  const { clock, start } = await setup("locate")
  fireEvent.click(start)
  clock.mockReturnValue(20000)
  release()
  expect(screen.queryByText("Time up")).not.toBeNull()
  expect(screen.getByText("+0")).toBeDefined()
  fireEvent.click(screen.getByText("Next round"))
  expect(screen.getByText("2 / 10")).toBeDefined()
})

test.each([
  [480, 480, 2],
  [2, -1, 0],
  [2, 9, 0],
])(
  "ignore non-taps (%i to %i, button %i) without using the round",
  async (from, to, button) => {
    const { clock, start } = await setup("locate")
    fireEvent.click(start)
    release(from, to, button)
    expect(screen.queryByText("Next round")).toBeNull()
    clock.mockReturnValue(19999)
    release(474, 480)
    expect(screen.getByText("+1000")).toBeDefined()
  }
)
