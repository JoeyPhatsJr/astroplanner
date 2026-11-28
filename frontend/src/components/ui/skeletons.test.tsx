import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExplorePage } from "../../pages/ExplorePage";
import { TonightPage } from "../../pages/TonightPage";
import { DEFAULT_PREFS, PrefsProvider } from "../../state/prefs";
import { seedSignedOut } from "../../test/auth";
import { HeaderControls } from "../layout/HeaderControls";
import { LoadingRegion, PendingNote, Skeleton, SkeletonText } from "./States";

// Loading states are content-shaped skeletons: each loading area speaks once (one role="status" with a name), and
// every grey bar inside it is silent. jsdom has no layout, so the shapes themselves are checked by screenshots.

const place = { id: "l1", label: "Backyard", latitude_deg: 40, longitude_deg: -75, timezone: "America/New_York", is_sample: false };
const loading = { data: undefined, isLoading: true, isFetching: true, error: null, refetch: () => {} };
const m = vi.hoisted(() => ({
  locLoading: false,
  tonightLoading: false,
  recsLoading: false,
  locationsLoading: false,
  equipmentLoading: false,
}));

vi.mock("../../api/hooks", async (orig) => ({
  ...(await orig<typeof import("../../api/hooks")>()),
  useCurrentLocation: () => ({ location: m.locLoading ? null : place, isLoading: m.locLoading, error: null, refetch: () => {} }),
  useCurrentEquipment: () => null,
  useNightDate: () => ({ nightDate: m.locLoading ? null : "2026-11-09", isAuto: true }),
  useTonight: () => (m.tonightLoading ? loading : { ...loading, isLoading: false, isFetching: false }),
  useVisibility: () => ({ ...loading, isLoading: false, isFetching: false }),
  useRecommendations: () =>
    m.recsLoading
      ? loading
      : { ...loading, isLoading: false, isFetching: false, data: { observable_count: 0, results: [], weather_status: "ok", has_darkness: true } },
  useLocations: () => (m.locationsLoading ? loading : { ...loading, isLoading: false, data: [place] }),
  useEquipmentList: () => (m.equipmentLoading ? loading : { ...loading, isLoading: false, data: [{ id: "e1", name: "Seestar S30" }] }),
}));
vi.mock("../../state/activeSession", () => ({
  useActiveSession: () => ({ auth: "signedIn", signedIn: true, addTarget: () => {}, inSession: () => false, isAdding: false, error: null }),
}));
vi.mock("../session/SessionPlanPanel", () => ({ SessionPlanPanel: () => <section aria-label="Session plan" /> }));
vi.mock("../targets/TargetDetail", () => ({ TargetDetail: () => null }));

beforeEach(() => {
  Object.assign(m, { locLoading: false, tonightLoading: false, recsLoading: false, locationsLoading: false, equipmentLoading: false });
});
afterEach(cleanup);

function wrap(ui: ReactNode, path = "/") {
  const qc = new QueryClient();
  seedSignedOut(qc);
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <PrefsProvider initial={DEFAULT_PREFS}>{ui}</PrefsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Every grey bar is hidden from assistive tech (inside aria-hidden), unless it is itself a named status. */
function expectSilentBars(container: HTMLElement) {
  const bars = [...container.querySelectorAll(".skeleton")];
  expect(bars.length).toBeGreaterThan(0);
  for (const bar of bars) {
    const hidden = bar.closest('[aria-hidden="true"]') !== null;
    const namedStatus = bar.getAttribute("role") === "status" && !!bar.getAttribute("aria-label");
    expect(hidden || namedStatus).toBe(true);
  }
}

describe("skeleton primitives", () => {
  it("LoadingRegion is one named status over silent bars, and marks its area busy", () => {
    const { container } = render(
      <LoadingRegion label="Loading targets…">
        <Skeleton className="h-9" />
        <SkeletonText className="w-1/2 text-sm" />
        <Skeleton className="h-9" />
      </LoadingRegion>,
    );
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status", { name: "Loading targets…" })).toHaveTextContent("Loading targets…");
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expectSilentBars(container);
  });

  it("SkeletonText is one line tall in the text size it stands in for", () => {
    const { container } = render(<SkeletonText className="w-40 text-xl" />);
    const line = container.firstElementChild!;
    expect(line.className).toContain("h-[1lh]");
    expect(line.className).toContain("text-xl");
    expect(line).toHaveAttribute("aria-hidden", "true");
  });

  it("PendingNote says what is happening once, over a silent bar", () => {
    const { container } = render(<PendingNote>Measuring the stack…</PendingNote>);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Measuring the stack…");
    expectSilentBars(container);
  });
});

describe("Tonight while loading", () => {
  it("before the place is known: the real title, heading and filters, with the conditions and cards in outline", () => {
    m.locLoading = true;
    const { container } = wrap(<TonightPage />, "/tonight");
    expect(screen.getByRole("heading", { level: 1, name: "Tonight" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Best targets tonight" })).toBeInTheDocument();
    expect(screen.getByLabelText("Type")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Session plan" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading tonight…" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading tonight's targets…" })).toBeInTheDocument();
    // two areas, each speaking once: the conditions and the target cards
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.queryByText(/Add an observing location/)).toBeNull();
    expectSilentBars(container);
  });

  it("with the place known: one status for the conditions and six card outlines for the targets", () => {
    m.tonightLoading = true;
    m.recsLoading = true;
    const { container } = wrap(<TonightPage />, "/tonight");
    expect(screen.getByRole("status", { name: "Computing tonight…" })).toBeInTheDocument();
    const cards = screen.getByRole("status", { name: "Loading tonight's targets…" }).parentElement!;
    expect(cards.querySelectorAll(":scope > .panel")).toHaveLength(6);
    expectSilentBars(container);
  });
});

describe("Explore while loading", () => {
  it("draws the target list as one panel of row outlines, under one status", () => {
    m.recsLoading = true;
    const { container } = wrap(<ExplorePage />, "/explore");
    const status = screen.getByRole("status", { name: "Loading targets…" });
    const list = status.parentElement!.querySelector("ul.panel")!;
    expect(list).not.toBeNull();
    expect(list.querySelectorAll(":scope > li")).toHaveLength(8);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expectSilentBars(container);
  });
});

describe("Header pickers while their lists load", () => {
  it("shows a picker-sized pill named for screen readers, not a 'Loading…' placeholder", () => {
    m.locationsLoading = true;
    m.equipmentLoading = true;
    wrap(<HeaderControls />);
    expect(screen.getByRole("status", { name: "Loading places…" })).toHaveClass("skeleton");
    expect(screen.getByRole("status", { name: "Loading equipment profiles…" })).toHaveClass("skeleton");
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("swaps the pill for the real select once the places arrive", () => {
    wrap(<HeaderControls />);
    expect(screen.queryByRole("status", { name: "Loading places…" })).toBeNull();
    expect(screen.getByLabelText("Observing location")).toBeInTheDocument();
    expect(within(document.body).getByLabelText("Equipment profile")).toBeInTheDocument();
  });
});
