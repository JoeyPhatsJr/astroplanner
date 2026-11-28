import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "../../App";
import { DEFAULT_PREFS, PrefsProvider } from "../../state/prefs";
import { seedSignedOut } from "../../test/auth";
import { ConfirmProvider } from "../ui/ConfirmDialog";
import { FOOTER_GROUPS, FOOTER_ROUTES, SOURCE_URL } from "./links";

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  seedSignedOut(qc);
  return render(
    <QueryClientProvider client={qc}>
      <PrefsProvider initial={DEFAULT_PREFS}>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[path]}>
            <App />
          </MemoryRouter>
        </ConfirmProvider>
      </PrefsProvider>
    </QueryClientProvider>,
  );
}

/** Every route the app answers (App.tsx); a footer link outside this set would be a dead link. */
const REAL_ROUTES = new Set(["/", "/about", "/how-it-works", "/privacy", "/cookies", "/credits", "/terms", "/tonight", "/explore", "/astrolog", "/variables", "/settings"]);

const SITE_PAGES = ["/", "/about", "/how-it-works", "/privacy", "/cookies", "/credits", "/terms"];
const APP_PAGES = ["/tonight", "/explore", "/variables", "/settings"];

describe("footer", () => {
  it("links only to real routes", () => {
    expect(FOOTER_ROUTES.length).toBeGreaterThan(0);
    for (const to of FOOTER_ROUTES) expect(REAL_ROUTES, `footer links to ${to}`).toContain(to);
  });

  it.each([...SITE_PAGES, ...APP_PAGES])("has the logo and every link, grouped App, About, Legal (%s)", async (path) => {
    renderAt(path);
    // One footer landmark per page (the shell used to render a second, phone-only copy).
    const footer = await screen.findByRole("contentinfo");
    const home = within(footer).getByRole("link", { name: "AstroPlanner" });
    expect(home).toHaveAttribute("href", "/");
    expect(home.querySelector("svg")).not.toBeNull();

    for (const g of FOOTER_GROUPS) {
      const nav = within(footer).getByRole("navigation", { name: g.label });
      const links = within(nav).getAllByRole("link");
      expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(g.links.map((l) => [l.label, l.to]));
    }
    expect(within(footer).getByRole("link", { name: "Source on GitHub" })).toHaveAttribute("href", SOURCE_URL);
    expect(within(footer).getByRole("link", { name: "Source on GitHub" })).toHaveAttribute("rel", "noreferrer");
    // Forecasts are shown in the app, so the Open-Meteo credit travels with every footer.
    expect(within(footer).getByRole("link", { name: "Open-Meteo" })).toHaveAttribute("href", "https://open-meteo.com/");
    expect(footer.textContent).toMatch(/CC BY 4\.0, non-commercial/);
    expect(footer.textContent).toContain("© 2026 AstroPlanner · Free, non-commercial");
  });

  it("names no person in the copyright line", () => {
    renderAt("/");
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText(/^© 2026/).textContent).toBe("© 2026 AstroPlanner · Free, non-commercial");
  });
});

describe("site header", () => {
  it("links About from the header", () => {
    renderAt("/privacy");
    const site = screen.getByRole("navigation", { name: "Site" });
    expect(within(site).getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
  });
});
