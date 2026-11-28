import { expect, test } from "@playwright/test";
import { collectErrors } from "./auth";

const PAGES = [
  { path: "/about", headline: "Why I built AstroPlanner." },
  { path: "/how-it-works", headline: "Every number shows its work." },
  { path: "/privacy", headline: "Your pictures stay yours." },
  { path: "/cookies", headline: "One cookie, no trackers." },
  { path: "/credits", headline: "Built on open science." },
  { path: "/terms", headline: "Plain terms." },
];

for (const { path, headline } of PAGES) {
  test(`${path} renders outside the app shell without errors`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(headline);
    await expect(page.getByRole("navigation", { name: "Primary" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`${path} fits narrow phones and keeps the header link tappable`, async ({ page }) => {
    for (const size of [
      { width: 320, height: 700 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(headline);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} at ${size.width}px`).toBeLessThanOrEqual(0);
      const link = page.getByRole("banner").getByRole("link", { name: "See tonight’s sky" });
      const box = await link.boundingBox();
      expect(box, "header link has a box").not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      // Signed out, the account slot reads "Sign in": logo, slot and pill share one row, all tappable.
      const signIn = page.getByRole("banner").getByRole("link", { name: "Sign in" });
      await expect(signIn).toHaveAttribute("href", `/login?next=${encodeURIComponent(path)}`);
      const slot = await signIn.boundingBox();
      const logo = await page.getByRole("banner").getByRole("link", { name: "AstroPlanner home" }).boundingBox();
      expect(slot!.height).toBeGreaterThanOrEqual(44);
      expect(slot!.x).toBeGreaterThan(logo!.x + logo!.width);
      expect(slot!.x + slot!.width).toBeLessThanOrEqual(box!.x);
      const mid = (b: { y: number; height: number }) => b.y + b.height / 2;
      expect(Math.abs(mid(slot!) - mid(box!)), "slot and pill on one row").toBeLessThan(4);
      expect(Math.abs(mid(logo!) - mid(box!)), "logo and pill on one row").toBeLessThan(4);
      // The section links sit behind a Menu button on the same row, right of the pill and inside the screen.
      const menu = page.getByRole("banner").getByRole("button", { name: "Menu", exact: true });
      const m = (await menu.boundingBox())!;
      expect(m.x).toBeGreaterThanOrEqual(box!.x + box!.width);
      expect(m.x + m.width).toBeLessThanOrEqual(size.width);
      expect(Math.min(m.width, m.height)).toBeGreaterThanOrEqual(44);
      expect(Math.abs(mid(m) - mid(box!)), "menu and pill on one row").toBeLessThan(4);
      await menu.click();
      await expect(page.getByRole("banner").getByRole("link", { name: "Explore" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
    }
  });
}

test("night vision turns site page text red", async ({ page }) => {
  await page.goto("/privacy");
  await page.evaluate(() => {
    const k = "astroplanner.prefs.v1";
    const p = JSON.parse(localStorage.getItem(k) ?? "{}");
    localStorage.setItem(k, JSON.stringify({ ...p, nightVision: true }));
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-vision", "night");
  const color = await page.evaluate(() => getComputedStyle(document.body).color);
  const [r, g, b] = color.match(/\d+/g)!.map(Number);
  expect(r).toBeGreaterThan(150);
  expect(g).toBeLessThanOrEqual(90); // night ink is #ee5a4b, so g is exactly 90
  expect(b).toBeLessThanOrEqual(90);
});

test("the homescreen footer links to Privacy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
});

test("the app shell footer has the logo and links to About, How it works, Privacy and Cookies", async ({ page }) => {
  for (const [name, url] of [
    ["About", /\/about$/],
    ["How it works", /\/how-it-works$/],
    ["Privacy", /\/privacy$/],
    ["Cookies", /\/cookies$/],
  ] as const) {
    await page.goto("/settings");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "AstroPlanner", exact: true })).toBeVisible();
    await footer.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(url);
  }
});

test("the app shell footer sits clear of the phone tab bar and fits narrow phones", async ({ page }) => {
  for (const size of [
    { width: 320, height: 700 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/settings");
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Terms", exact: true })).toBeVisible();
    // Wait for every loading area to finish: content replacing its skeleton grows the page and moves the footer.
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `/settings at ${size.width}px`).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bar = await page.getByRole("navigation", { name: "Primary" }).last().boundingBox();
    expect(bar, "tab bar has a box").not.toBeNull();
    // Scrolled to the end, the footer's last line ends above the tab bar's top edge.
    const last = await footer.getByText(/^© 2026 AstroPlanner/).boundingBox();
    expect(last!.y + last!.height, `last footer line clears the tab bar at ${size.width}px`).toBeLessThanOrEqual(bar!.y);
    // Every footer link is a 44 px tap target on phones.
    for (const link of await footer.getByRole("navigation").getByRole("link").all()) {
      const box = (await link.boundingBox())!;
      expect(box.height, `${await link.textContent()} at ${size.width}px`).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }
  }
});

test("the site footer links tap at 44 px on narrow phones", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/about");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "AstroPlanner", exact: true })).toBeVisible();
  for (const link of await footer.getByRole("navigation").getByRole("link").all()) {
    const box = (await link.boundingBox())!;
    expect(box.height, `${await link.textContent()}`).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }
});

test("night vision turns the About pictures and the footer red", async ({ page }) => {
  await page.goto("/about");
  await page.evaluate(() => {
    const k = "astroplanner.prefs.v1";
    const p = JSON.parse(localStorage.getItem(k) ?? "{}");
    localStorage.setItem(k, JSON.stringify({ ...p, nightVision: true }));
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-vision", "night");
  for (const frame of await page.locator(".site-about-hero .landing-hero-photo, .site-about-gallery .landing-photo").all()) {
    expect(await frame.locator("img").evaluate((el) => getComputedStyle(el).filter)).toContain("grayscale(1)");
    expect(await frame.evaluate((el) => getComputedStyle(el, "::after").mixBlendMode)).toBe("multiply");
  }
  const red = (c: string) => {
    const [r, g, b] = c.match(/\d+/g)!.map(Number);
    return r > 150 && g <= 90 && b <= 90;
  };
  const footer = page.getByRole("contentinfo");
  const colors = await footer.locator("a, p, h2").evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
  expect(colors.length).toBeGreaterThan(5);
  for (const c of colors) expect(red(c), `footer text ${c}`).toBe(true);
  const logo = await footer.locator("svg circle").evaluateAll((els) => els.map((el) => getComputedStyle(el).stroke + " " + getComputedStyle(el).fill));
  for (const c of logo.join(" ").match(/rgb\([^)]*\)/g) ?? []) expect(red(c), `logo ${c}`).toBe(true);
});

test("opening a page from the footer starts at its top", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50);
});
