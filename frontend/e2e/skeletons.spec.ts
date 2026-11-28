import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./auth";

// Loading states are content-shaped skeletons, never spinners. The API is held back with page.route so the
// skeleton stays on screen long enough to check, then released so the real content replaces it.

test.beforeEach(async ({ page }) => {
  await signUp(page);
});

/** Hold every request matching `pattern` until the returned function is called. */
function hold(page: Page, pattern: RegExp): () => void {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  void page.route(pattern, async (route) => {
    await gate;
    await route.continue().catch(() => undefined); // the page may have moved on
  });
  return release;
}

test("Tonight: the conditions and targets load as skeletons in the page's own layout, then fill in", async ({ page }) => {
  const releaseTonight = hold(page, /\/api\/tonight\?/);
  const releaseRecs = hold(page, /\/api\/recommendations\?/);
  await page.goto("/tonight");

  const conditions = page.getByRole("status", { name: "Computing tonight…" });
  const cards = page.getByRole("status", { name: "Loading tonight's targets…" });
  await expect(conditions).toBeAttached();
  await expect(cards).toBeAttached();
  // The title, the targets heading and the filters are real while the numbers load.
  await expect(page.getByRole("heading", { name: "Tonight", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Best targets tonight" })).toBeVisible();
  await expect(page.getByLabel("Type")).toBeVisible();
  // Six card outlines where the cards will be, and nothing spins.
  await expect(cards.locator("xpath=..").locator(":scope > .panel")).toHaveCount(6);
  expect(await page.locator(".animate-spin").count()).toBe(0);
  const spinning = await page.evaluate(() =>
    [...document.querySelectorAll("*")].some((el) => getComputedStyle(el).animationName.includes("spin")),
  );
  expect(spinning).toBe(false);

  releaseTonight();
  releaseRecs();
  await expect(page.getByTestId("score-total").or(page.getByTestId("score-no-total"))).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add .* to session$/ }).first()).toBeVisible();
  await expect(conditions).toHaveCount(0);
  await expect(cards).toHaveCount(0);
});

test("skeletons fit a 320 px screen (no sideways scroll while loading)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const [path, pattern, status] of [
    ["/tonight", /\/api\/(tonight|recommendations)\?/, "Computing tonight…"],
    ["/explore", /\/api\/recommendations\?/, "Loading targets…"],
    ["/settings", /\/api\/(equipment|about)$/, "Loading equipment profiles…"],
  ] as const) {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    hold(page, pattern);
    await page.goto(path);
    await expect(page.getByRole("status", { name: status })).toBeAttached();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} while loading`).toBeLessThanOrEqual(0);
  }
});

test("reduced motion: skeletons hold still (no sheen)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  hold(page, /\/api\/tonight\?/);
  await page.goto("/tonight");
  await expect(page.getByRole("status", { name: "Computing tonight…" })).toBeAttached();
  const sheen = await page
    .locator(".skeleton")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el, "::after");
      return { animation: s.animationName, display: s.display };
    });
  expect(sheen).toEqual({ animation: "none", display: "none" });
});

test("night vision: skeletons are drawn from the red palette", async ({ page }) => {
  await page.addInitScript(() => {
    const k = "astroplanner.prefs.v1";
    const prev = JSON.parse(localStorage.getItem(k) ?? "{}");
    localStorage.setItem(k, JSON.stringify({ ...prev, nightVision: true }));
  });
  hold(page, /\/api\/tonight\?/);
  await page.goto("/tonight");
  await expect(page.locator("html")).toHaveAttribute("data-vision", "night");
  await expect(page.getByRole("status", { name: "Computing tonight…" })).toBeAttached();
  const [r, g, b] = await page
    .locator(".skeleton")
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number));
  expect(r).toBeGreaterThan(g);
  expect(g).toBeLessThanOrEqual(10);
  expect(b).toBeLessThanOrEqual(10);
});
