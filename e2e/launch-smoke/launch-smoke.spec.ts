import { expect, test, type Page } from "@playwright/test";

/**
 * One smoke pass over the 1 March launch routes in demo mode: each route
 * renders, shows a heading, and logs no console or page errors. It does not
 * pin copy, layout or design tokens; behaviour lives in the unit suites.
 *
 * The venue console is not served by this App (it lives in the Studio
 * repository), so it has no route here.
 */
const LAUNCH_ROUTES = [
  { name: "redeem a venue code", path: "/redeem/REVIEW-SUCCESS" },
  { name: "wedding project", path: "/app/project" },
  { name: "guest list", path: "/app/wedding/guests" },
] as const;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

for (const route of LAUNCH_ROUTES) {
  test(`${route.name} renders a heading without console errors`, async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `${route.path} status`).toBeLessThan(400);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForLoadState("load");
    expect(errors, `${route.path} logged errors`).toEqual([]);
  });
}
