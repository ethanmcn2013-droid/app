import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * One smoke pass over the 1 March launch routes in demo mode: each route
 * renders, shows a heading, and logs no console or page errors. It does not
 * pin copy, layout or design tokens; behaviour lives in the unit suites.
 *
 * The venue console is not served by this App (it lives in the Studio
 * repository), so it has no route here.
 */
/** The demo's one wedding, at its own address: its name, then six characters of its ID. */
const WEDDING = "/the-orchard-events-demows";

const LAUNCH_ROUTES = [
  { name: "redeem a venue code", path: "/redeem/REVIEW-SUCCESS" },
  { name: "wedding project", path: `${WEDDING}/projects` },
  { name: "guest list", path: `${WEDDING}/guests` },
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

/** Links written before the wedding was in the path. They are in emails, calendars and bookmarks. */
const OLD_LINKS = [
  ["/app", WEDDING],
  ["/app/home?workspaceId=demo-ws", WEDDING],
  ["/app/tasks/list?workspaceId=demo-ws&task=demo-t-1", `${WEDDING}/tasks/list?task=demo-t-1`],
  ["/app/wedding/guests?workspaceId=demo-ws", `${WEDDING}/guests`],
  ["/app/projects/demo-ws/summary", `${WEDDING}/summary`],
  ["/app/settings", `${WEDDING}/settings`],
] as const;

test("an old link opens the wedding's own address in one step", async ({ request, baseURL }) => {
  for (const [from, to] of OLD_LINKS) {
    const first = await request.get(from, { maxRedirects: 0 });
    expect([307, 308], `${from} status`).toContain(first.status());
    const location = new URL(first.headers().location ?? "", baseURL);
    expect(location.pathname + location.search, from).toBe(to);
    expect((await request.get(to, { maxRedirects: 0 })).status(), `${to} status`).toBe(200);
  }
});

test("every link on a wedding's pages names that wedding, and an address that is no wedding names none", async ({ page }) => {
  const inApp = () => page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  for (const at of ["", "/tasks", "/guests", "/timeline"]) {
    await page.goto(`${WEDDING}${at}`);
    await expect(page.getByRole("heading").first()).toBeVisible();
    const links = await inApp();
    expect(links.length, `links on ${at}`).toBeGreaterThan(5);
    // The account's own pages belong to no wedding.
    expect(links.filter((href) => !href.startsWith(WEDDING) && !href.startsWith("/settings/")), `links on ${at || "Home"}`).toEqual([]);
  }

  await page.goto("/nobody-and-no-one-zzzzzz/guests");
  await expect(page.getByRole("heading", { name: "Project unavailable" })).toBeVisible();
  expect((await inApp()).filter((href) => href.startsWith("/nobody") || href.startsWith(WEDDING))).toEqual([]);
});

/**
 * The public pages refuse the hosts the app uploads to, and Google's. The
 * browser keeps that policy until a page loads, so every link out of them has
 * to load the next page. Otherwise it follows the visitor into the app, and
 * their uploads fail until they reload. The next page may run Google's tag,
 * which reports the page before it, so no link says which page that was.
 *
 * Only a browser applies the policy, so this runs here and not in a unit test.
 */
const PUBLIC_PAGES = [
  { name: "a shared board", path: "/share/review-the-orchard", status: 200 },
  { name: "an ended link", path: "/share/review-ended", status: 200 },
  { name: "a share address that is not here", path: "/share/no-such-link", status: 404 },
  { name: "a published address that is not here", path: "/p/no-such-page", status: 404 },
];
const UPLOAD_HOSTS = [
  "https://vercel.com/api/blob/",
  "https://store.private.blob.vercel-storage.com/file",
  "https://www.googleapis.com/upload/drive/v3/files",
];
const ANALYTICS_HOSTS = ["https://www.googletagmanager.com/gtag/js", "https://www.google-analytics.com/g/collect"];

/** The addresses this page's own policy lets a request go to. */
const reachable = (page: Page, urls: string[]) =>
  page.evaluate(async (list) => {
    const answered: string[] = [];
    for (const url of list) await fetch(url, { mode: "no-cors" }).then(() => answered.push(url), () => {});
    return answered;
  }, urls);

test("uploads work after leaving a public page, which itself reaches no outside host", async ({ page }) => {
  test.slow();
  // Outside hosts are answered here, so nothing leaves the machine.
  await page.route(/^https:/, (route) => route.fulfill({ status: 200, body: "" }));

  for (const { name, path, status } of PUBLIC_PAGES) {
    expect((await page.goto(path))?.status(), `${name} status`).toBe(status);
    expect(await reachable(page, [...UPLOAD_HOSTS, ...ANALYTICS_HOSTS]), `${name} reaches`).toEqual([]);

    const links = page.locator('a[href^="/"]');
    const count = await links.count();
    expect(count, `links on ${name}`).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      await page.goto(path);
      const link = links.nth(i);
      const label = await link.innerText();
      // Until React has the link, a click loads the page whatever the link is.
      await expect.poll(() => link.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__react")))).toBe(true);
      await link.click();
      await page.waitForURL((url) => url.pathname !== path);
      expect(await reachable(page, UPLOAD_HOSTS), `after "${label}" on ${name}`).toEqual(UPLOAD_HOSTS);
      expect(await page.evaluate(() => document.referrer), `referrer after "${label}" on ${name}`).toBe("");
    }
  }

  // The demo visitor is always a member, so "Make this yours" never shows
  // above. The shared pages' source is held to the same rule.
  for (const file of readdirSync("src/app/share", { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(file)) continue;
    expect(readFileSync(`src/app/share/${file}`, "utf8"), file).not.toMatch(/next\/link|useRouter/);
  }
});

test("an invoice stays on screen when the connection drops, and the press works once it is back", async ({ page }) => {
  await page.goto("/i/REVIEW-EXTRA");
  const sent = page.getByRole("button", { name: "I have sent a bank transfer" });
  await page.getByRole("button", { name: "Pay by bank transfer" }).click();

  await page.route("**/i/**", (route) => route.request().method() === "POST" ? route.abort("connectionfailed") : route.continue());
  await sent.click();
  await expect(page.getByRole("status").filter({ hasText: "try again" })).toBeVisible();
  await expect(sent).toBeEnabled();

  await page.unroute("**/i/**");
  await sent.click();
  await expect(page.getByText("What happens next")).toBeVisible();
});
