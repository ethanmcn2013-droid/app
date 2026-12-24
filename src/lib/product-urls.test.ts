import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import suiteContracts from "./suite-contracts.v1.json";
import {
  APP_ORIGIN,
  PRODUCT_APP_URLS,
  PRODUCT_MARKETING_URLS,
  STUDIO_ORIGIN,
  TASKS_VIEW_PATHS,
  TASKS_PUBLIC_ORIGIN,
  TIMELINE_PUBLIC_ORIGIN,
  productIdFromAppPath,
  suiteSurfaceFromAppPath,
} from "./product-urls";

describe("Signal Studio URL contract", () => {
  it("keeps one marketing origin and three path-based product homes", () => {
    assert.equal(suiteContracts.origins.marketing, "https://signalstudio.ie");
    assert.deepEqual(
      [
        suiteContracts.products.tasks.name,
        suiteContracts.products.timeline.name,
        suiteContracts.products.signal.name,
      ],
      ["Signal Tasks", "Signal Timeline", "Signal"],
    );
    assert.deepEqual(PRODUCT_MARKETING_URLS, {
      tasks: `${STUDIO_ORIGIN}/tasks`,
      timeline: `${STUDIO_ORIGIN}/timeline`,
      signal: `${STUDIO_ORIGIN}/signal`,
    });
  });

  it("keeps one app origin, where a page with no wedding opens the last one chosen", () => {
    assert.equal(suiteContracts.origins.app, "https://app.signalstudio.ie");
    assert.deepEqual(PRODUCT_APP_URLS, {
      tasks: `${APP_ORIGIN}/tasks`,
      timeline: `${APP_ORIGIN}/timeline`,
      signal: `${APP_ORIGIN}/app`,
    });
    for (const product of ["tasks", "timeline", "signal"] as const) {
      assert.equal(suiteContracts.products[product].appUrl, PRODUCT_APP_URLS[product], product);
    }
  });

  it("keeps Tasks views below Tasks", () => {
    assert.deepEqual(TASKS_VIEW_PATHS, { board: "/tasks", list: "/tasks/list", calendar: "/tasks/calendar" });
    // Schedule is retired: no Tasks view may point at a timeline path.
    assert.ok(!Object.values(TASKS_VIEW_PATHS).some((path) => path.includes("timeline")));
  });

  it("derives the active product without treating Tasks views as products", () => {
    for (const [page, product] of [
      ["/tasks/calendar", "tasks"],
      ["/timeline", "timeline"],
      ["/timeline/our-day", "timeline"],
      ["/settings", "tasks"],
    ] as const) {
      assert.equal(productIdFromAppPath(`/aoife-and-conor-3f2b8c${page}`), product, page);
    }
    // Home is a place in the app, not a product.
    assert.equal(suiteSurfaceFromAppPath("/aoife-and-conor-3f2b8c"), "home");
  });

  it("reserves product subdomains for narrow public surfaces", () => {
    assert.equal(TASKS_PUBLIC_ORIGIN, "https://tasks.signalstudio.ie");
    assert.equal(TIMELINE_PUBLIC_ORIGIN, "https://timeline.signalstudio.ie");
  });

  it("redirects legacy Tasks app paths to the one app origin", () => {
    const nextConfig = readFileSync(
      new URL("../../next.config.ts", import.meta.url),
      "utf8",
    );

    assert.match(
      nextConfig,
      /source: "\/app"[\s\S]*?tasks\.signalstudio\.ie[\s\S]*?https:\/\/app\.signalstudio\.ie\/tasks/,
    );
    assert.match(
      nextConfig,
      /source: "\/app\/:path\*"[\s\S]*?tasks\.signalstudio\.ie[\s\S]*?https:\/\/app\.signalstudio\.ie\/app\/:path\*/,
    );
  });
});
