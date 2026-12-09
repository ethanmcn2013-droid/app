// The behaviour gate: the measured seat for how the master BEHAVES.
//
//   node interaction-check.mjs [--only=floor,privacy,numbers,flows] [--quick]
//
// Scaffolded from the elevate skeleton, then owned by this engagement. Every
// time a confirmed panel finding is fixed, an assertion that would have caught
// it is added here while the defect is fresh. Exits 1 on any failure, so a
// regression cannot be talked past.
//
// What this gate is for, in the order it matters for this product:
//   1. Privacy. A viewer's page carries no couple. No address, code or name
//      reaches the address bar. A couple's start is a day, never an hour.
//   2. Truth. A count on one screen is the same count on every other, and it
//      is the fixture's. Small numbers are withheld in words.
//   3. The primary gesture. A plan can be given, by email or by hand, by
//      keyboard alone, and the register shows it.
//   4. The floor every surface owes: no sideways scroll, no console error,
//      every control named, reachable and visibly focused, no clipped text.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const LAB = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(LAB, "elevate.config.json"), "utf8"));
const MASTER = pathToFileURL(path.join(LAB, config.master ?? "master.html")).href;
const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.join("=") || "true"];
}));
const ONLY = args.get("only") ? args.get("only").split(",") : null;
const QUICK = args.get("quick") === "true";
const runs = (section) => !ONLY || ONLY.includes(section);

const results = [];
let failures = 0;
function ok(name, pass, detail = "") {
  results.push({ name, pass: !!pass, detail });
  if (!pass) failures += 1;
  process.stdout.write(`  ${pass ? "pass" : "FAIL"}  ${name}${pass || !detail ? "" : "  · " + detail}\n`);
}
function section(title) { process.stdout.write(`\n${title}\n`); }

const browser = await (async () => {
  try { return await chromium.launch(); }
  catch (error) {
    for (const executablePath of [process.env.ELEVATE_CHROMIUM, "/opt/pw-browsers/chromium"].filter(Boolean)) {
      try { return await chromium.launch({ executablePath }); } catch { /* next */ }
    }
    throw error;
  }
})();
const pageErrors = [];

const DESK = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };

async function open({ state, variant, viewport, params } = {}) {
  const vp = viewport ?? DESK;
  const context = await browser.newContext({
    viewport: vp, reducedMotion: "reduce", hasTouch: vp.width < 800,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(`${state}: ${e}`));
  page.on("console", (m) => m.type() === "error" && pageErrors.push(`${state}: ${m.text()}`));
  const url = new URL(MASTER);
  if (state) url.searchParams.set("state", state);
  url.searchParams.set("v", variant ?? config.defaultVariant);
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
  await page.goto(url.href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts?.ready);
  await page.waitForTimeout(250);
  page.done = () => context.close();
  return page;
}

/* What a person can read on the page, with the one allowed "redeem" (the
   link a couple opens) taken out before any word rule is applied. */
const visibleText = (page) => page.evaluate(() => document.getElementById("app")?.innerText ?? document.body.innerText);
const rootState = (page) => page.evaluate(() => (document.querySelector(".deck") || document.documentElement).dataset.state);
const liveText = (page) => page.evaluate(() => document.querySelector("[data-live]")?.textContent.trim() ?? "");
const focusIsSomewhere = (page) => page.evaluate(() => document.activeElement && document.activeElement !== document.body && document.activeElement !== document.documentElement);

const fixture = await (async () => {
  const page = await open({ state: "home" });
  const data = await page.evaluate(() => ({
    labels: VC.F.plans.map((p) => p.label),
    codes: VC.F.plans.map((p) => p.code),
    coupleEmails: VC.F.plans.map((p) => p.email).filter(Boolean).concat(VC.F.draft.email),
    counts: VC.counts(),
    startedId: VC.F.startedPlanId,
    openId: VC.F.openPlanId,
    startedEnd: VC.longDate(VC.term(VC.plan(VC.F.startedPlanId)).end),
    startedLeft: VC.term(VC.plan(VC.F.startedPlanId)).left,
    farLeft: VC.term(VC.plan("p-18")).left,
    states: VC.STATES.map((s) => s[0]),
    owners: VC.F.staff.filter((s) => s.role === "owner").map((s) => s.id),
  }));
  await page.done();
  return data;
})();

const CODE = /VENUE-[A-Z2-9]{5}-[A-Z2-9]{5}/;
const COUPLE_ADDRESS = /[a-z0-9._-]+@example\.com/i;
const CLOCK = /\b\d{1,2}:\d{2}\b/;
/* Words the interface never says. "redeem" is tested after the link a couple
   opens has been removed, because that address is the one place it lives. */
const NEVER = [
  [/\blicen[cs]e/i, "licence"], [/\bclients?\b/i, "client"], [/\busers?\b/i, "user"],
  [/\bseats?\b/i, "seat"], [/\bdashboards?\b/i, "dashboard"], [/\banalytics\b/i, "analytics"],
  [/\bGDPR\b/i, "GDPR"], [/[€$£]/, "a price"], [/!/, "an exclamation mark"], [/—/, "an em dash"],
  [/\bredeem/i, "redeem"], [/last (active|used|seen|opened)/i, "a last-used time"],
];
/* Where a couple's address may be read: only where the venue typed it. */
const ADDRESS_ALLOWED = new Set(["give", "noemail", "plan", "started"]);
/* Where a code may be read: only where a person allowed to hand it over is
   looking at one plan. */
const CODE_ALLOWED = new Set(["given", "plan"]);

/* ══ 1 · the floor, every state at every size ══════════════════════ */
if (runs("floor")) {
  section("floor");
  const sizes = QUICK ? config.viewports.filter((v) => [390, 1440].includes(v.width)) : config.viewports;
  for (const state of config.states) {
    for (const vp of sizes) {
      const page = await open({ state, viewport: { width: vp.width, height: vp.height } });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`no sideways scroll · ${state} @ ${vp.name}`, overflow <= 1, `${overflow}px`);

      if (vp.width === 1440 || vp.width === 390) {
        const audit = await page.evaluate(() => {
          const out = { unnamed: [], invisible: [], clipped: [], small: [] };
          const touch = window.innerWidth < 800;
          const name = (el) => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") ||
            (el.labels && el.labels[0]?.textContent) || el.getAttribute("placeholder") ||
            (el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby").split(" ")[0])?.textContent) || "").trim();
          const describe = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.dataset.action ? `[${el.dataset.action}]` : "") + "." + String(el.className).split(" ")[0];
          for (const el of document.querySelectorAll("button, a[href], [tabindex], input, textarea, select, [role='button']")) {
            const cs = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            const visible = rect.width > 0 && rect.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.01;
            const focusable = el.tabIndex >= 0 && !el.disabled;
            if (visible && !name(el)) out.unnamed.push(describe(el));
            if (!visible && focusable && cs.pointerEvents !== "none" && !el.closest(".sr") && !el.classList.contains("skip")) out.invisible.push(describe(el));
            /* Thumbs: 44px in the smaller dimension, counting an expander.
               A link inside a sentence is exempt, as it is in WCAG 2.5.8. */
            if (touch && visible && el.tabIndex >= 0 && cs.display !== "inline" && el.type !== "radio" && el.type !== "checkbox" && !el.classList.contains("skip")) {
              let grow = 0;
              for (const pseudo of ["::before", "::after"]) {
                const ps = getComputedStyle(el, pseudo);
                if (!ps || ps.content === "none" || ps.position !== "absolute" || ps.pointerEvents === "none") continue;
                const insets = [ps.top, ps.right, ps.bottom, ps.left].map(parseFloat);
                if (insets.some((v) => !Number.isFinite(v) || v > 0)) continue;
                grow = Math.max(grow, Math.min(...insets.map((v) => -v)));
              }
              const least = Math.min(rect.width, rect.height) + grow * 2;
              if (least < 43.5) out.small.push(`${describe(el)} ${Math.round(least)}px`);
            }
          }
          for (const el of document.querySelectorAll("#app *")) {
            if (!el.childNodes.length) continue;
            /* Gate correction (notes-master.md item 2, SPEC 13.2): text
               hidden on purpose for screen readers (.sr) and the skip link
               at rest are clipped by design, never by accident. */
            if (el.closest(".sr, .skip")) continue;
            const cs = getComputedStyle(el);
            if (cs.overflow !== "hidden" && cs.overflowX !== "hidden") continue;
            /* Text hidden on purpose for screen readers (a 1px clipped box)
               is not clipped by accident, whatever class it carries. */
            if (cs.position === "absolute" && el.clientWidth <= 1 && el.clientHeight <= 1) continue;
            if (el.scrollWidth <= el.clientWidth + 1 || cs.textOverflow === "ellipsis") continue;
            if (Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) out.clipped.push(describe(el));
          }
          return out;
        });
        ok(`every control has a name · ${state} @ ${vp.name}`, audit.unnamed.length === 0, audit.unnamed.slice(0, 4).join(", "));
        ok(`nothing invisible takes focus · ${state} @ ${vp.name}`, audit.invisible.length === 0, audit.invisible.slice(0, 4).join(", "));
        ok(`no silently clipped text · ${state} @ ${vp.name}`, audit.clipped.length === 0, audit.clipped.slice(0, 4).join(", "));
        if (vp.width === 390) ok(`thumb targets are 44px · ${state} @ ${vp.name}`, audit.small.length === 0, audit.small.slice(0, 5).join(", "));

        const text = await visibleText(page);
        const withoutLink = text.replace(/app\.signalstudio\.ie\/redeem\/\S*/g, "");
        const said = NEVER.filter(([re]) => re.test(withoutLink)).map(([, word]) => word);
        ok(`the interface never says what it must not · ${state} @ ${vp.name}`, said.length === 0, said.join(", "));
        if (!ADDRESS_ALLOWED.has(state)) ok(`no couple's address on screen · ${state} @ ${vp.name}`, !COUPLE_ADDRESS.test(text), text.match(COUPLE_ADDRESS)?.[0]);
        if (!CODE_ALLOWED.has(state)) ok(`no code on screen · ${state} @ ${vp.name}`, !CODE.test(text), text.match(CODE)?.[0]);
      }
      await page.done();
    }
  }
  /* The second room holds the same floor. */
  for (const state of config.states) {
    for (const vp of [DESK, PHONE]) {
      const page = await open({ state, variant: "register", viewport: vp });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`no sideways scroll · register room · ${state} @ ${vp.width}`, overflow <= 1, `${overflow}px`);
      await page.done();
    }
  }
  ok("zero console errors across all states and both rooms", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  /* Focus paints, on the light page and on the ink sidebar. */
  {
    const page = await open({ state: "home" });
    for (const [where, selector] of [["the page", "#names"], ["the ink sidebar", 'a[data-nav="plans"]']]) {
      const painted = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const before = getComputedStyle(el);
        const prior = before.outlineWidth + before.outlineColor + before.boxShadow;
        el.focus({ focusVisible: true });
        const after = getComputedStyle(el);
        return after.outlineWidth + after.outlineColor + after.boxShadow !== prior && (parseFloat(after.outlineWidth) > 0 || after.boxShadow !== "none");
      }, selector);
      ok(`focus paints a visible ring on ${where}`, painted);
    }
    await page.done();
  }
}

/* ══ 2 · privacy ══════════════════════════════════════════════════ */
if (runs("privacy")) {
  section("privacy");
  {
    const page = await open({ state: "viewer" });
    const html = await page.evaluate(() => document.getElementById("app").outerHTML);
    const text = await visibleText(page);
    ok("a viewer's page names no couple, in text or in markup", !fixture.labels.some((l) => html.includes(l) || html.includes(l.replace("&", "&amp;"))),
      fixture.labels.find((l) => html.includes(l) || html.includes(l.replace("&", "&amp;"))));
    ok("a viewer's page carries no code, in text or in markup", !CODE.test(html));
    ok("a viewer's page carries no couple's address", !COUPLE_ADDRESS.test(html));
    ok("a viewer has exactly one place, Totals", await page.evaluate(() => document.querySelectorAll("a[data-nav]").length === 1 && !!document.querySelector('a[data-nav="totals"]')));
    ok("a viewer is told who can see couples", /coordinators?|owners?/i.test(text));
    await page.done();
  }
  {
    const page = await open({ state: "insights" });
    const text = await visibleText(page);
    ok("insights name no couple", !fixture.labels.some((l) => text.includes(l)), fixture.labels.find((l) => text.includes(l)));
    ok("insights say small numbers are withheld, in words", /fewer than (3|three)/i.test(text) && /too few/i.test(text));
    ok("insights say counting is not finished", /still being counted/i.test(text));
    ok("insights show no time of day", !CLOCK.test(text), text.match(CLOCK)?.[0]);
    ok("the withheld rate is not printed", !/\b2 of 4\b/.test(text) && !/\b50%/.test(text));
    await page.done();
  }
  {
    const page = await open({ state: "started" });
    const panel = await page.evaluate(() => document.querySelector('[data-panel="plan"]')?.innerText ?? "");
    ok("a started plan opens in its panel", panel.length > 0);
    ok("a couple's start is a day, never an hour", !CLOCK.test(panel), panel.match(CLOCK)?.[0]);
    ok("a started plan shows no code: it has been used", !CODE.test(panel));
    ok("a started plan cannot be withdrawn", await page.evaluate(() => {
      const b = document.querySelector('[data-panel="plan"] [data-action="withdraw"]');
      return !b || b.disabled || b.getAttribute("aria-disabled") === "true";
    }));
    await page.done();
  }
  {
    const page = await open({ state: "team" });
    const line = await page.evaluate(() => {
      const hit = [...document.querySelectorAll("#app li, #app tr, #app [data-event]")].find((el) => /started their plan/.test(el.textContent));
      return hit ? hit.innerText : null;
    });
    ok("the activity record lists a couple starting", line !== null);
    ok("the activity record gives that start a day, never an hour", line !== null && !CLOCK.test(line), line ?? "");
    await page.done();
  }
}

/* ══ 3 · numbers that agree ═══════════════════════════════════════ */
if (runs("numbers")) {
  section("numbers");
  const c = fixture.counts;
  ok("the fixture is the one the lock describes", c.made === 24 && c.given === 23 && c.started === 16 && c.waiting === 7 && c.left === 57 && c.allowance === 80, JSON.stringify(c));
  for (const state of ["home", "account", "viewer"]) {
    const page = await open({ state });
    const figure = await page.evaluate(() => [...document.querySelectorAll("[data-allowance-figure]")].map((n) => n.innerText).join(" "));
    ok(`the allowance reads 23 of 80, 57 left · ${state}`, /\b23\b/.test(figure) && /\b80\b/.test(figure) && /\b57\b/.test(figure), figure.slice(0, 90));
    if (state !== "viewer" || await page.evaluate(() => !!document.querySelector("[data-shelf]"))) {
      const slots = await page.evaluate(() => document.querySelectorAll("[data-shelf] [data-slot]").length);
      ok(`the shelf holds one mark for each of the 80 · ${state}`, slots === 80, String(slots));
    }
    await page.done();
  }
  {
    const page = await open({ state: "first" });
    const slots = await page.evaluate(() => document.querySelectorAll("[data-shelf] [data-slot]").length);
    const text = await visibleText(page);
    ok("a first visit shows 80 plans ready and none given", slots === 80 && /\b80\b/.test(text) && !/\b23\b/.test(text));
    await page.done();
  }
  {
    const page = await open({ state: "home", variant: "register" });
    const figure = await page.evaluate(() => [...document.querySelectorAll("[data-allowance-figure]")].map((n) => n.innerText).join(" "));
    ok("the allowance as a line says the same numbers", /\b23\b/.test(figure) && /\b80\b/.test(figure) && /\b57\b/.test(figure), figure.slice(0, 90));
    ok("the register room sets its three decisions", await page.evaluate(() => {
      const r = document.querySelector(".deck") || document.documentElement;
      return r.dataset.front === "register" && r.dataset.allowance === "line" && r.dataset.density === "compact";
    }));
    await page.done();
  }
  {
    const page = await open({ state: "started" });
    const panel = await page.evaluate(() => document.querySelector('[data-panel="plan"]')?.innerText ?? "");
    ok("a started plan says the date it runs until", panel.includes(fixture.startedEnd), fixture.startedEnd);
    ok("a started plan says how long is left", panel.includes(fixture.startedLeft), fixture.startedLeft);
    ok('a started plan says "at least"', /at least/i.test(panel));
    await page.done();
  }
  {
    const page = await open({ state: "plans" });
    const rows = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-plan-row]")].map((r) => [r.dataset.planRow, r.innerText])));
    ok("the register has a line for every plan", Object.keys(rows).length === c.made, String(Object.keys(rows).length));
    ok("a started line says how long is left", (rows[fixture.startedId] ?? "").includes(fixture.startedLeft), rows[fixture.startedId]?.replace(/\s+/g, " ").slice(0, 90));
    ok("a wedding far out sets the length of its plan", (rows["p-18"] ?? "").includes(fixture.farLeft), fixture.farLeft);
    ok("a line not started does not claim time left", !/\d+ (months|weeks|days) left/.test(rows[fixture.openId] ?? "x months left"));
    const order = await page.evaluate(() => [...document.querySelectorAll("[data-group]")].map((g) => g.dataset.group));
    ok("who has not started sits above who has", order.indexOf("waiting") === 0 && order.indexOf("started") === 1, order.join(","));
    const firstWaiting = await page.evaluate(() => document.querySelector("[data-plan-row]")?.innerText ?? "");
    ok("what could not be delivered comes first", /Clodagh & Marcus/.test(firstWaiting), firstWaiting.replace(/\s+/g, " ").slice(0, 60));
    const filters = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("button[data-filter]")].map((b) => [b.dataset.filter, b.innerText])));
    ok("the filters carry the same counts", /24/.test(filters.all ?? "") && /7/.test(filters.waiting ?? "") && /16/.test(filters.started ?? "") && /1/.test(filters.withdrawn ?? ""), JSON.stringify(filters));
    await page.done();
  }
  {
    const page = await open({ state: "insights" });
    const text = await visibleText(page);
    ok("insights say 6 of the last 7 days", /6 of the last 7 days/.test(text));
    ok("insights say 16 of 23 have started", /16 of 23/.test(text));
    /* Gate correction (SPEC 5.11 item 5): the started share by route is
       withheld whenever either side is withheld, because the other side and
       the total would give it away. By hand is 4, so "14 of 19" by email is
       withheld too, and said to be withheld in words. */
    ok("insights withhold the started share by route, in words", /started by route is not shown/i.test(text) && !/\b14 of 19\b/.test(text));
    await page.done();
  }
}

/* ══ 4 · the things a person does ═════════════════════════════════ */
if (runs("flows")) {
  section("flows");

  /* Giving a plan by email, from Home, typing only. */
  {
    const page = await open({ state: "home" });
    await page.fill("#names", "Saoirse & Liam");
    const shown = await page.evaluate(() => [...document.querySelectorAll("[data-names]")].filter((n) => n.getBoundingClientRect().width > 0).map((n) => n.textContent.trim()));
    ok("the names appear on the card as they are typed", shown.length > 0 && shown.every((t) => t.includes("Saoirse & Liam")), shown.join(" | "));
    await page.press("#names", "Enter");
    await page.waitForTimeout(200);
    ok("Enter in the field opens the give form", (await rootState(page)) === "give");
    ok("the names carry into the form", (await page.inputValue("#names")) === "Saoirse & Liam");
    ok("the names never reach the address bar", !/Saoirse|Liam/i.test(decodeURIComponent(page.url())));

    await page.check('input[name="how"][value="code"]');
    /* Gate correction (SPEC 5.10): the give action reads "Make their plan"
       and "Send their plan". */
    ok('handing over makes the button say "Make their plan"', /Make their plan/.test(await page.innerText('[data-action="send"]')));
    ok("handing over shows the card", await page.isVisible('[data-preview="card"]'));
    ok("handing over asks for no address", !(await page.isVisible("#email")));
    await page.check('input[name="how"][value="email"]');
    ok('emailing makes the button say "Send their plan"', /Send their plan/.test(await page.innerText('[data-action="send"]')));
    ok("emailing shows the email the couple will get", await page.isVisible('[data-preview="email"]'));

    await page.fill("#email", "not an address");
    await page.click('[data-action="send"]');
    await page.waitForTimeout(150);
    ok("a bad address makes nothing", (await rootState(page)) === "give");
    ok("a bad address is marked and explained", await page.evaluate(() => {
      const el = document.getElementById("email");
      const id = el.getAttribute("aria-describedby");
      return el.getAttribute("aria-invalid") === "true" && !!id && id.split(" ").some((i) => document.getElementById(i)?.textContent.trim());
    }));
    ok("focus moves to the field that needs fixing", await page.evaluate(() => document.activeElement?.id === "email"));

    await page.fill("#email", "saoirse@example.com");
    await page.click('[data-action="send"]');
    await page.waitForTimeout(300);
    ok("sending lands on the given moment", (await rootState(page)) === "given");
    ok("the given moment names the couple", (await visibleText(page)).includes("Saoirse & Liam"));
    ok("the new line sits at the head of the register", /Saoirse & Liam/.test(await page.evaluate(() => document.querySelector("[data-plan-row]")?.innerText ?? "")));
    ok("the live region says what happened", (await liveText(page)).length > 0);
    ok("the live region never reads out a code", !CODE.test(await liveText(page)));
    ok("focus is kept after sending", await focusIsSomewhere(page));
    ok("nothing personal is in the address bar after sending", !COUPLE_ADDRESS.test(decodeURIComponent(page.url())) && !CODE.test(page.url()) && !/Saoirse/i.test(decodeURIComponent(page.url())));
    await page.click('a[data-nav="home"]');
    await page.waitForTimeout(200);
    const figure = await page.evaluate(() => [...document.querySelectorAll("[data-allowance-figure]")].map((n) => n.innerText).join(" "));
    ok("giving one plan takes one from the shelf", /\b24\b/.test(figure) && /\b56\b/.test(figure), figure.slice(0, 90));
    await page.done();
  }

  /* Nothing is made without names. */
  {
    const page = await open({ state: "give" });
    await page.fill("#names", "");
    await page.click('[data-action="send"]');
    await page.waitForTimeout(150);
    ok("no names, no plan", (await rootState(page)) === "give" && await page.evaluate(() => document.getElementById("names").getAttribute("aria-invalid") === "true"));
    await page.done();
  }

  /* Email not set up, giving unavailable, cancelled. */
  {
    const page = await open({ state: "noemail" });
    ok("without email, that choice is closed and hand over is chosen", await page.evaluate(() =>
      document.querySelector('input[name="how"][value="email"]').disabled && document.querySelector('input[name="how"][value="code"]').checked));
    ok("without email, the form says why", /email is not set up/i.test(await visibleText(page)));
    await page.done();
  }
  for (const state of ["unavailable", "cancelled"]) {
    const page = await open({ state });
    /* Gate correction (SPEC 6 unavailable): the field and Give a plan stay
       in place marked aria-disabled, so a keyboard still meets them and
       hears why; cancelled has no field and no give action at all. */
    ok(`giving is closed · ${state}`, await page.evaluate(() => {
      const field = document.getElementById("names"), button = document.querySelector('[data-action="give"]');
      const off = (el) => !el || el.disabled || el.getAttribute("aria-disabled") === "true";
      return off(field) && off(button);
    }));
    ok(`the register still reads · ${state}`, await page.evaluate(() => document.querySelectorAll("[data-plan-row]").length > 0));
    await page.done();
  }

  /* The register: find, filter, open, close. */
  {
    const page = await open({ state: "plans" });
    const visibleRows = () => page.evaluate(() => [...document.querySelectorAll("[data-plan-row]")].filter((r) => r.getBoundingClientRect().height > 0).map((r) => r.dataset.planRow));
    await page.fill("#find", "mara");
    await page.waitForTimeout(120);
    ok("finding a couple narrows the sheet as you type", (await visibleRows()).join() === "p-07", (await visibleRows()).join());
    await page.fill("#find", "zzz");
    await page.waitForTimeout(120);
    ok("finding nobody says so in words", (await visibleRows()).length === 0 && /no (couple|plan|one)/i.test(await visibleText(page)));
    await page.fill("#find", "");
    await page.click('button[data-filter="started"]');
    await page.waitForTimeout(120);
    ok("the started filter shows the sixteen", (await visibleRows()).length === 16, String((await visibleRows()).length));
    ok("the filter says it is pressed, and keeps focus", await page.evaluate(() => {
      const b = document.querySelector('button[data-filter="started"]');
      return b.getAttribute("aria-pressed") === "true" && document.activeElement === b;
    }));
    await page.click('button[data-filter="all"]');
    await page.focus('[data-plan-row="p-07"]');
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    ok("Enter on a line opens its plan", await page.isVisible('[data-panel="plan"]'));
    ok("focus moves into the panel", await page.evaluate(() => !!document.activeElement?.closest('[data-panel="plan"]')));
    ok("the panel is named for the couple", await page.evaluate(() => {
      const p = document.querySelector('[data-panel="plan"]'), id = p?.getAttribute("aria-labelledby");
      return !!id && /Mara & Finn/.test(document.getElementById(id)?.textContent ?? "");
    }));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    ok("Escape closes the panel", !(await page.isVisible('[data-panel="plan"]').catch(() => false)));
    ok("focus returns to the line that opened it", await page.evaluate(() => document.activeElement?.dataset?.planRow === "p-07"));
    await page.done();
  }

  /* One plan: send again waits, copy answers, withdraw asks first. */
  {
    const page = await open({ state: "plan" });
    const panel = '[data-panel="plan"]';
    ok("send again waits out the hour and says how long", await page.evaluate((sel) => {
      const b = document.querySelector(`${sel} [data-action="resend"]`);
      return !!b && (b.disabled || b.getAttribute("aria-disabled") === "true") && /\b18 min/.test(b.innerText);
    }, panel));
    await page.click(`${panel} [data-action="copy-link"]`);
    await page.waitForTimeout(150);
    ok('copying answers "Copied"', /Copied/.test(await page.innerText(`${panel} [data-action="copy-link"]`)));
    ok("the copied link is the one a couple opens", /app\.signalstudio\.ie\/redeem\/VENUE-/.test(await page.evaluate(() => navigator.clipboard.readText().catch(() => ""))));
    ok("copying is said aloud without the code", (await liveText(page)).length > 0 && !CODE.test(await liveText(page)));

    await page.click(`${panel} [data-action="withdraw"]`);
    await page.waitForTimeout(150);
    ok("withdraw asks first, in the panel", await page.isVisible(`${panel} [data-action="confirm-withdraw"]`) && await page.isVisible(`${panel} [data-action="keep"]`));
    ok("withdraw says it cannot be undone", /cannot be undone/i.test(await page.innerText(panel)));
    await page.click(`${panel} [data-action="keep"]`);
    await page.waitForTimeout(150);
    ok("keeping it changes nothing", !(await page.isVisible(`${panel} [data-action="confirm-withdraw"]`)) && await page.evaluate(() => VC.plan(VC.F.openPlanId).state === "sent"));
    await page.click(`${panel} [data-action="withdraw"]`);
    await page.click(`${panel} [data-action="confirm-withdraw"]`);
    await page.waitForTimeout(250);
    ok("a withdrawn plan moves to Withdrawn", await page.evaluate((id) => {
      const row = document.querySelector(`[data-plan-row="${id}"]`);
      const group = row?.closest("[data-group-rows]") ?? row?.parentElement;
      return /withdrawn/i.test(row?.innerText ?? "") && (!group?.dataset.groupRows || group.dataset.groupRows === "withdrawn");
    }, fixture.openId));
    ok("focus is kept after withdrawing", await focusIsSomewhere(page));
    ok("withdrawing is said aloud", /withdr/i.test(await liveText(page)));
    await page.keyboard.press("Escape");
    await page.click('a[data-nav="home"]');
    await page.waitForTimeout(200);
    const figure = await page.evaluate(() => [...document.querySelectorAll("[data-allowance-figure]")].map((n) => n.innerText).join(" "));
    ok("a plan withdrawn before it starts goes back on the shelf", /\b22\b/.test(figure) && /\b58\b/.test(figure), figure.slice(0, 90));
    await page.done();
  }

  /* Team: an owner shares the keys, and a venue keeps one owner. */
  {
    const page = await open({ state: "team" });
    const before = await page.evaluate(() => document.querySelectorAll("[data-invitation]").length);
    ok("the invite form opens on the draft, as an owner", await page.evaluate(() => document.getElementById("invite-email")?.value.length > 0 && document.querySelector('input[name="role"][value="owner"]')?.checked));
    await page.click('[data-action="invite"]');
    await page.waitForTimeout(200);
    ok("inviting adds a waiting invitation", await page.evaluate((n) => document.querySelectorAll("[data-invitation]").length === n + 1, before));
    ok("inviting is said aloud", (await liveText(page)).length > 0);
    await page.fill("#invite-email", "nobody");
    await page.click('[data-action="invite"]');
    await page.waitForTimeout(150);
    ok("a bad address invites nobody", await page.evaluate((n) => document.querySelectorAll("[data-invitation]").length === n + 1 && document.getElementById("invite-email").getAttribute("aria-invalid") === "true", before));
    const [first, second] = fixture.owners;
    await page.selectOption(`select[data-role-for="${second}"]`, "coordinator");
    await page.waitForTimeout(200);
    ok("with one owner left, that owner cannot be changed", await page.evaluate((id) => document.querySelector(`select[data-role-for="${id}"]`).disabled, first));
    ok("and the page says a venue always keeps one owner", /always keeps one owner/i.test(await visibleText(page)));
    await page.click('[data-invitation] [data-action="cancel-invitation"]');
    await page.waitForTimeout(150);
    ok("an invitation can be cancelled", await page.evaluate((n) => document.querySelectorAll("[data-invitation]").length === n, before));
    await page.done();
  }

  /* Getting around: the five places, by link and by keyboard. */
  {
    const page = await open({ state: "home" });
    await page.keyboard.press("Tab");
    ok("the first Tab finds a way past the navigation", await page.evaluate(() => /skip/i.test(document.activeElement?.textContent ?? "")));
    for (const place of ["plans", "insights", "team", "account", "home"]) {
      await page.click(`a[data-nav="${place}"]`);
      await page.waitForTimeout(150);
      const current = await page.evaluate(() => [...document.querySelectorAll('a[data-nav][aria-current="page"]')].filter((a) => a.getBoundingClientRect().width > 0).map((a) => a.dataset.nav));
      ok(`${place} marks itself as the current place`, current.join() === place && (await rootState(page)) === place, current.join());
    }
    ok("moving between places reloads nothing", await page.evaluate(() => performance.getEntriesByType("navigation").length === 1));
    await page.done();
  }
  for (const vp of [PHONE, TABLET]) {
    const page = await open({ state: "home", viewport: vp });
    const tabs = await page.evaluate(() => [...document.querySelectorAll("a[data-nav]")].filter((a) => a.getBoundingClientRect().width > 0).map((a) => {
      const r = a.getBoundingClientRect();
      return { nav: a.dataset.nav, right: r.right, height: r.height };
    }));
    ok(`the five places are all on screen without scrolling @ ${vp.width}`, tabs.length === 5 && tabs.every((t) => t.right <= vp.width + 1), JSON.stringify(tabs.map((t) => [t.nav, Math.round(t.right)])));
    await page.done();
  }
  {
    const page = await open({ state: "plan", viewport: PHONE });
    ok("on a phone a plan is the page, with a way back", await page.isVisible('[data-panel="plan"] [data-action="close"]'));
    const covers = await page.evaluate(() => {
      const r = document.querySelector('[data-panel="plan"]').getBoundingClientRect();
      return r.width >= window.innerWidth - 1;
    });
    ok("on a phone the plan takes the full width", covers);
    await page.done();
  }

  /* The Design Console contract. */
  {
    const page = await open({ state: "home" });
    const api = await page.evaluate(() => {
      const e = window.__elevate;
      if (!e) return null;
      e.setState("plans");
      const after = (document.querySelector(".deck") || document.documentElement).dataset.state;
      return { states: (e.states || []).length, controls: (e.controls || []).map((c) => c.key), presets: Object.keys(e.presets || {}), after };
    });
    ok("the master exports the console contract", !!api && api.states === 16 && api.controls.join() === "front,allowance,density" && api.presets.join() === "counter,register", JSON.stringify(api));
    ok("setState re-renders without a reload", api?.after === "plans");
    await page.done();
  }
  ok("zero console errors through every flow", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
}

/* ══ 5 · the Ink spec (SPEC 13.2) ═════════════════════════════════ */
if (runs("spec")) {
  section("spec");
  const errorsBefore = pageErrors.length;

  /* The shelf filter: one press filters the register and fades the seats;
     a second press shows every plan. Focus stays on the count. */
  {
    const page = await open({ state: "home" });
    await page.click('button[data-shelf-filter="started"]');
    await page.waitForTimeout(120);
    const on = await page.evaluate(() => ({
      pressed: document.querySelector('button[data-shelf-filter="started"]').getAttribute("aria-pressed"),
      focused: document.activeElement?.dataset?.shelfFilter,
      only: document.querySelector("[data-shelf]")?.dataset.only,
      waiting: !!document.querySelector('[data-reg] [data-group="waiting"]'),
      started: document.querySelectorAll('[data-reg] [data-group="started"] [data-plan-row]').length,
    }));
    ok("the shelf filter presses, keeps focus and fades the other seats", on.pressed === "true" && on.focused === "started" && on.only === "started", JSON.stringify(on));
    ok("the shelf filter narrows the register to started plans", !on.waiting && on.started === 16, JSON.stringify(on));
    ok("the shelf filter says what shows", /started plans/i.test(await liveText(page)));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(120);
    ok("a second press shows every plan again", await page.evaluate(() => document.querySelector('button[data-shelf-filter="started"]').getAttribute("aria-pressed") === "false" && !document.querySelector("[data-shelf]").dataset.only && !!document.querySelector('[data-reg] [data-group="waiting"]')));
    await page.done();
  }

  /* The season scrub, by keyboard: an arrow steps a week and the register
     follows; Escape shows every plan again and keeps focus on the scrub. */
  {
    const page = await open({ state: "plans" });
    const rows = () => page.evaluate(() => [...document.querySelectorAll("[data-plan-row]")].filter((r) => r.getBoundingClientRect().height > 0).length);
    const all = await rows();
    await page.focus("#season");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const cap = await page.evaluate(() => document.querySelector("[data-sn-cap]")?.textContent ?? "");
    const windowed = await rows();
    ok("an arrow on the season scrub picks four weeks and the register follows", /4 weeks from/i.test(cap) && windowed < all, `${all} -> ${windowed} · ${cap}`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    ok("Escape on the scrub shows every plan again", (await rows()) === all && !/4 weeks from/i.test(await page.evaluate(() => document.querySelector("[data-sn-cap]")?.textContent ?? "")));
    ok("Escape keeps focus on the scrub", await page.evaluate(() => document.activeElement?.id === "season"));
    await page.done();
  }

  /* The delivery switch: arrow keys move between the two ways, and the
     field, the tab, the button and the sentence follow. */
  {
    const page = await open({ state: "give" });
    await page.focus('input[name="how"][value="email"]');
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const hand = await page.evaluate(() => ({
      on: document.querySelector(".sw")?.dataset.on,
      focus: document.activeElement?.value,
      email: !document.querySelector("[data-email-field]")?.hidden,
      tab: !document.getElementById("tab-email")?.hidden,
      send: document.querySelector('[data-form="give"] [data-action="send"]')?.textContent.trim(),
      hint: document.querySelector("[data-how-hint]")?.textContent ?? "",
    }));
    ok("the delivery switch moves by arrow key and keeps focus", hand.on === "code" && hand.focus === "code", JSON.stringify(hand));
    ok("handing over hides the address and the email, and says what you get", !hand.email && !hand.tab && hand.send === "Make their plan" && /link and a code/.test(hand.hint), JSON.stringify(hand));
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(150);
    ok("back to email brings the address and the email face back", await page.evaluate(() => document.querySelector(".sw").dataset.on === "email" && !document.querySelector("[data-email-field]").hidden && !document.getElementById("tab-email").hidden));
    await page.done();
  }

  /* The stack: arrow keys step the tabs and bring the other face to the
     front; the face behind is hidden from assistive tech. */
  {
    const page = await open({ state: "give" });
    await page.focus('[data-preview-tab="card"]');
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => ({
      tab: document.activeElement?.dataset?.previewTab,
      selected: document.getElementById("tab-email")?.getAttribute("aria-selected"),
      front: document.getElementById("face-email")?.classList.contains("is-front"),
      backHidden: document.getElementById("face-card")?.getAttribute("aria-hidden"),
    }));
    ok("the stack's arrow keys bring the email to the front", s.tab === "email" && s.selected === "true" && s.front && s.backHidden === "true", JSON.stringify(s));
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(150);
    ok("and back to the card", await page.evaluate(() => document.activeElement?.dataset?.previewTab === "card" && document.getElementById("face-card").classList.contains("is-front")));
    await page.done();
  }

  /* The first-screen table (SPEC 4.5): each listed thing wholly inside the
     first screen, settled, with nothing scrolled. */
  const FIRST = [
    { view: "Home", state: "home", vp: { width: 1440, height: 900 }, need: {
      question: "[data-head]", field: "#names", button: '[data-form="ask"] [data-action="give"]', card: ".hs-card .card", caption: ".hs-card .cc-cap",
      numeral: ".hs-year .numeral", shelf: "[data-shelf]", legend: ".hs-shelf .legend", ruler: "[data-year-ruler]", "needs head": "#needs-h", "needs first line": "[data-needs] .attn-i" } },
    { view: "Home", state: "home", vp: { width: 1280, height: 800 }, need: {
      question: "[data-head]", field: "#names", button: '[data-form="ask"] [data-action="give"]', card: ".hs-card .card",
      numeral: ".hs-year .numeral", shelf: "[data-shelf]", "needs kicker": "#needs-h", "needs first names": "[data-needs] .attn-i .nm" } },
    { view: "Home", state: "home", vp: { width: 390, height: 844 }, need: {
      kicker: ".hs-ask .kick", headline: "[data-head]", field: "#names", button: '[data-form="ask"] [data-action="give"]',
      card: ".home-phone-obj .card", numeral: ".home-phone-obj .numeral", unit: ".home-phone-obj .unit" } },
    { view: "Give", state: "give", vp: { width: 1440, height: 900 }, need: {
      names: "#names", wedding: "#wedding", email: "#email", "delivery choice": ".sw", send: '[data-form="give"] [data-action="send"]', consequence: ".go-row .s13", card: '[data-preview="card"] .card' } },
    { view: "Given", state: "given", vp: { width: 1440, height: 900 }, need: {
      headline: "[data-head]", card: "[data-receipt]", kit: ".kit", numeral: ".given-allow .numeral", shelf: ".given-allow [data-shelf]" } },
    { view: "Plans", state: "plans", vp: { width: 1440, height: 900 }, need: {
      headline: "[data-head]", find: "#find", filters: ".seg", season: "[data-sn]", "waiting head": '[data-group="waiting"] .grp-h', "fifth line": '[data-group="waiting"] li:nth-child(5)' } },
    { view: "Plan panel", state: "plan", vp: { width: 1440, height: 900 }, need: {
      names: "#panel-h", standing: ".pp-say", card: ".pp-obj .card", facts: ".pp-obj .facts", "first section": '[data-panel="plan"] .pp-sec' } },
    { view: "Plan", state: "plan", vp: { width: 390, height: 844 }, need: {
      names: "#panel-h", standing: ".pp-say", "copy link": '[data-panel="plan"] [data-action="copy-link"]', "copy code": '[data-panel="plan"] [data-action="copy-code"]' } },
    { view: "Insights", state: "insights", vp: { width: 1440, height: 900 }, need: {
      headline: "#ins-h", days: ".days7", legend: ".ins-open .dlg", threshold: ".ins-open .p20", "next kicker": ".band .band-h .lab" } },
  ];
  for (const row of FIRST) {
    const page = await open({ state: row.state, viewport: row.vp, params: { motion: "off" } });
    const out = await page.evaluate((need) => {
      const H = window.innerHeight, W = window.innerWidth, miss = [];
      for (const [label, sel] of Object.entries(need)) {
        const el = [...document.querySelectorAll(sel)].find((n) => n.getClientRects().length);
        if (!el) { miss.push(`${label}: missing`); continue; }
        const r = el.getBoundingClientRect();
        if (r.top < -1 || r.left < -1 || r.bottom > H + 1 || r.right > W + 1) miss.push(`${label}: ${Math.round(r.top)}-${Math.round(r.bottom)}`);
      }
      return miss;
    }, row.need);
    ok(`first screen holds what SPEC 4.5 lists · ${row.view} @ ${row.vp.width}x${row.vp.height}`, out.length === 0, out.join(", "));
    await page.done();
  }

  /* At rest: no text under a transform scale (the stack's back sheet at
     .96 is the one drawing SPEC 5.10 asks for, and it is aria-hidden), and
     no position: fixed anywhere (SPEC 4.1). Every state, both rooms. */
  for (const variant of config.variants) {
    for (const vp of [DESK, PHONE]) {
      const scaled = [], fixed = [];
      for (const state of config.states) {
        const page = await open({ state, variant, viewport: vp, params: { motion: "off" } });
        const r = await page.evaluate(() => {
          const scaleOf = (el) => {
            let s = 1;
            for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
              const t = getComputedStyle(n).transform;
              if (!t || t === "none") continue;
              const m = t.match(/matrix(3d)?\(([^)]+)\)/);
              if (!m) continue;
              const v = m[2].split(",").map(parseFloat);
              s *= m[1] ? Math.hypot(v[0], v[1], v[2]) : Math.hypot(v[0], v[1]);
            }
            return s;
          };
          const bad = [], pos = [];
          for (const el of document.querySelectorAll("body *")) {
            if (getComputedStyle(el).position === "fixed") pos.push(el.tagName.toLowerCase() + "." + String(el.className).split(" ")[0]);
            if (!el.closest("#app") || el.closest(".face.is-back, .sr")) continue;
            if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            if (!el.getClientRects().length) continue;
            const s = scaleOf(el);
            if (Math.abs(s - 1) > 0.01) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} x${s.toFixed(3)}`);
          }
          return { bad: bad.slice(0, 3), pos: pos.slice(0, 3) };
        });
        if (r.bad.length) scaled.push(`${state}: ${r.bad.join(" ")}`);
        if (r.pos.length) fixed.push(`${state}: ${r.pos.join(" ")}`);
        await page.done();
      }
      ok(`no text under a transform scale at rest · ${variant} @ ${vp.width}`, scaled.length === 0, scaled.slice(0, 3).join(" | "));
      ok(`no position: fixed · ${variant} @ ${vp.width}`, fixed.length === 0, fixed.slice(0, 3).join(" | "));
    }
  }

  /* The viewer's #app holds no couple: in either room, at desk and phone. */
  for (const variant of config.variants) {
    for (const vp of [DESK, PHONE]) {
      const page = await open({ state: "viewer", variant, viewport: vp });
      const html = await page.evaluate(() => document.getElementById("app").outerHTML);
      const hit = fixture.labels.find((l) => html.includes(l) || html.includes(l.replace("&", "&amp;"))) || (CODE.test(html) && "a code") || (COUPLE_ADDRESS.test(html) && "an address");
      ok(`the viewer's #app holds no couple name, code or address · ${variant} @ ${vp.width}`, !hit, hit || "");
      await page.done();
    }
  }

  /* The remaining states keep their promises. */
  {
    const page = await open({ state: "unavailable" });
    await page.focus("#names");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    ok("giving closed for now: Enter opens nothing and says why", (await rootState(page)) === "unavailable" && /cannot be made right now/i.test(await liveText(page)));
    ok("giving closed for now: no next seat is ringed", await page.evaluate(() => !document.querySelector(".seat.is-next")));
    await page.done();
  }
  {
    const page = await open({ state: "cancelled" });
    ok("cancelled: no field, no give action, no card, no numeral, no shelf", await page.evaluate(() => !document.getElementById("names") && !document.querySelector('[data-action="give"]') && !document.querySelector(".card") && !document.querySelector(".numeral") && !document.querySelector("[data-shelf]")));
    ok("cancelled: the headline says giving has ended", /Giving has ended/.test(await page.innerText("[data-head]")));
    await page.done();
  }
  {
    const page = await open({ state: "due" });
    ok("payment due: Needs you leads with the payment, beside words", await page.evaluate(() => {
      const first = document.querySelector("[data-needs] .attn-i");
      return !!first && !!first.querySelector(".dot-due") && /payment is due/i.test(first.textContent);
    }));
    ok("payment due: giving carries on", await page.evaluate(() => !document.getElementById("names").hasAttribute("aria-disabled") && !!document.querySelector(".seat.is-next")));
    await page.done();
  }
  {
    const page = await open({ state: "loading" });
    ok("loading: the page is busy and says so once", await page.evaluate(() => document.getElementById("main").getAttribute("aria-busy") === "true" && /loading your plans/i.test(document.querySelector('#app [role="status"]')?.textContent ?? "")));
    await page.waitForTimeout(450);
    ok("loading: after 400ms it says what it is doing", await page.evaluate(() => { const g = document.querySelector("[data-getting]"); return !!g && !g.hidden && g.getClientRects().length > 0; }));
    ok("loading: still, with no loop", await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length === 0));
    await page.done();
  }
  {
    const page = await open({ state: "first" });
    const text = await visibleText(page);
    ok("first visit: who gets the first one, three steps, and where couples will appear", /Who gets the first one/.test(text) && (await page.evaluate(() => document.querySelectorAll(".steps3 li").length)) === 3 && /its couple appears here/.test(text));
    await page.done();
  }
  {
    const page = await open({ state: "team" });
    await page.click('[data-action="invite"]');
    await page.waitForTimeout(200);
    ok("an invitation answers with a confirmation in the page", await page.evaluate(() => /Invitation sent to/.test(document.querySelector(".cp-note.is-ok")?.textContent ?? "")));
    await page.waitForTimeout(1500);
    ok("the confirmation's check is gone by 1400ms, its sentence stays", await page.evaluate(() => !!document.querySelector(".cp-note.is-ok .ok-mark.is-gone") && /Invitation sent to/.test(document.querySelector(".cp-note.is-ok").textContent)));
    await page.done();
  }
  ok("zero console errors through the spec checks", pageErrors.length === errorsBefore, pageErrors.slice(errorsBefore, errorsBefore + 3).join(" | "));
}

await browser.close();
process.stdout.write(`\n${results.length} assertions, ${failures} failing\n`);
process.exit(failures ? 1 : 0);
