import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { NextFetchEvent } from "next/server";
import ts from "typescript";
import { PAGES_WITHOUT_THE_FRAME, SIGNED_IN_PAGE_HEADER } from "@/lib/auth/gate-header";
import { isBareChromePath } from "@/lib/bare-artifact-path";
import { APP_FRAME_ID, PAPER_GUARD, PAPER_LIGHT } from "@/lib/document-paper";
import { BARE_PAGE_WORDS } from "@/lib/projects/old-addresses";
import { FIXED_ROUTES_LIKE_A_WEDDING, isWeddingPath } from "@/lib/projects/wedding-address";

/**
 * Who a shared board thinks is looking at it.
 *
 * The page asks for its viewer so that a member can be shown the way back to
 * their own workspace. Clerk only knows the answer on paths this proxy runs
 * for, so leaving /share off the list made every owner a stranger on their own
 * board. Demo builds treat everyone as a member, so no demo test can see that.
 *
 * The second half matters as much. When Clerk wants a fresh session it
 * redirects a page load through its own host with the whole address attached,
 * and a shared board's address is its key. Nobody may be redirected from here.
 *
 * This runs the real proxy and the installed Clerk SDK, with a key made here
 * and Clerk's API answered below, so an SDK upgrade that starts redirecting
 * again fails this test.
 */

const APP = "https://app.signalstudio.ie";
const SECRET = "invented-board-token";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });

process.env.SIGNAL_ACCESS_MODE = "production";
process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "production";
const publishableKey = `pk_live_${Buffer.from("clerk.example.test$").toString("base64")}`;
process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = publishableKey;
process.env.CLERK_SECRET_KEY = "sk_live_synthetic";
/** Clerk only reads its renewal cookie under a name made from the publishable key. */
const RENEWAL_COOKIE = `__refresh_${createHash("sha1").update(publishableKey).digest("base64url").slice(0, 8)}`;

const now = Math.floor(Date.now() / 1000);

function session(issued: number, expires: number): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part({ alg: "RS256", typ: "JWT", kid: "test" })}.${part({
    iss: "https://clerk.example.test", azp: APP, sub: "user_synthetic", sid: "sess_synthetic",
    iat: issued, nbf: issued, exp: expires, v: 2,
  })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

/** Everything the SDK sends to Clerk, so the board's address can be looked for in it. */
const sentToClerk: string[] = [];
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  sentToClerk.push([request.url, ...request.headers.values(), await request.text()].join("\n"));
  const { pathname } = new URL(request.url);
  if (pathname === "/v1/jwks") {
    return Response.json({
      keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256", use: "sig" }],
    });
  }
  if (pathname === "/v1/sessions/sess_synthetic/refresh") {
    return Response.json({
      object: "cookies",
      cookies: [`__session=${session(now - 60, now + 3600)}; Path=/`, `__client_uat=${now - 600}; Path=/`],
    });
  }
  throw new Error(`Unexpected call to Clerk: ${pathname}`);
};

test("a shared board knows its members, and never redirects a visitor through Clerk", async (t) => {
  const { NextRequest } = await import("next/server");
  const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
  const { default: proxy, config } = await import("./proxy");

  const fresh = `__session=${session(now - 60, now + 3600)}; __client_uat=${now - 600}`;
  const lapsed = `__session=${session(now - 6000, now - 5940)}; __client_uat=${now - 6001}`;
  const visitors = [
    { who: "a signed-in person", cookie: fresh, seenAs: "signed-in" },
    { who: "a signed-in person arriving from another site", cookie: fresh, referer: "https://mail.example.test/", seenAs: "signed-in" },
    { who: "a lapsed session that can be renewed", cookie: `${lapsed}; ${RENEWAL_COOKIE}=synthetic`, seenAs: "signed-in" },
    { who: "a lapsed session that can't be renewed", cookie: lapsed, seenAs: "signed-out" },
    { who: "someone who was signed in once", cookie: `__client_uat=${now - 6000}`, seenAs: "signed-out" },
    { who: "a visitor who has never signed in", seenAs: "signed-out" },
  ];

  const board = `/share/${SECRET}`;
  assert.ok(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: board }),
    "the proxy must run for a shared board, or nobody is ever recognised on one");
  assert.ok(!unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: "/share" }),
    "/share on its own is a page that doesn't exist, not a sign-in wall");

  for (const { who, cookie, referer, seenAs } of visitors) {
    await t.test(who, async () => {
      const headers = new Headers({ accept: "text/html", "sec-fetch-dest": "document" });
      if (cookie) headers.set("cookie", cookie);
      if (referer) headers.set("referer", referer);
      const response = await proxy(
        new NextRequest(APP + board, { headers }), {} as NextFetchEvent,
      );
      assert.ok(response);
      assert.equal(response.headers.get("location"), null, "must not be redirected");
      assert.equal(response.headers.get("x-middleware-request-x-clerk-auth-status"), seenAs);
    });
  }
  assert.ok(sentToClerk.length > 0, "Clerk was consulted");
  assert.ok(!sentToClerk.some((sent) => sent.includes(SECRET)), "Clerk is never told the board's address");
});

/** The gate as it runs in production: who it runs for, and what it answers. */
async function gate() {
  const { NextRequest } = await import("next/server");
  const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
  const { default: proxy, config } = await import("./proxy");
  const member = `__session=${session(now - 60, now + 3600)}; __client_uat=${now - 600}`;
  const visit = async (path: string, { cookie, origin = APP }: { cookie?: string; origin?: string } = {}) => {
    const response = await proxy(new NextRequest(origin + path, {
      headers: { host: new URL(origin).host, accept: "text/html", "sec-fetch-dest": "document", ...(cookie ? { cookie } : {}) },
    }), {} as NextFetchEvent);
    assert.ok(response);
    return {
      status: response.status,
      location: response.headers.get("location"),
      rewrite: response.headers.get("x-middleware-rewrite"),
      seenAs: response.headers.get("x-middleware-request-x-clerk-auth-status"),
      checked: response.headers.get(`x-middleware-request-${SIGNED_IN_PAGE_HEADER}`),
      /** The request as the page gets it. */
      asked: new Headers([...response.headers].flatMap(([name, value]) =>
        name.startsWith("x-middleware-request-") ? [[name.slice("x-middleware-request-".length), value] as [string, string]] : [])),
    };
  };
  return {
    runsFor: (path: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: path }),
    signedIn: (path: string, origin?: string) => visit(path, { cookie: member, origin }),
    signedOut: (path: string, origin?: string) => visit(path, { origin }),
    /** Where sign-in sends someone back to, when that is where the gate sent them. */
    async backFromSignIn(path: string) {
      const to = new URL((await visit(path)).location ?? "about:blank");
      assert.equal(to.pathname, "/sign-in", `${path} must ask a signed-out visitor to sign in`);
      return to.searchParams.get("redirect_url");
    },
  };
}

const WEDDING = "/aoife-and-conor-3f2b8c";
const FULL_ID = "/ws-11111111-1111-4111-8111-1111113f2b8c";
const SAMPLE: Record<string, string> = { slug: "wedding-planner" };

const IN_THE_FRAME = "src/app/(signed-in)/[wedding]";
const WITHOUT_IT = "src/app/[wedding]";

/** Every page under a wedding, read from the folders, so a new one is asked about too. */
function weddingPages(...folders: string[]): string[] {
  const pages: string[] = [];
  const walk = (folder: string, path: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name === "page.tsx") pages.push(path || "/");
      if (!entry.isDirectory()) continue;
      const name = /^\[(.+)\]$/.exec(entry.name)?.[1];
      const part = /^\(.*\)$/.test(entry.name) ? "" : `/${name ? (SAMPLE[name] ?? "t-91c2ab00") : entry.name}`;
      walk(`${folder}/${entry.name}`, path + part);
    }
  };
  for (const folder of folders) walk(folder, "");
  return pages;
}

test("every page under a wedding asks who is there, and sends anyone else to sign in and back", async (t) => {
  const { runsFor, signedIn, backFromSignIn } = await gate();
  const pages = weddingPages(IN_THE_FRAME, WITHOUT_IT);
  assert.ok(pages.length > 25, "the folders were found");
  for (const page of pages) {
    await t.test(page, async () => {
      for (const wedding of [WEDDING, FULL_ID]) {
        const address = page === "/" ? wedding : wedding + page;
        assert.ok(runsFor(address), `the proxy must run for ${address}, or the page cannot ask who is signed in`);
        const answer = await signedIn(address);
        assert.deepEqual([answer.location, answer.seenAs, answer.checked], [null, "signed-in", wedding.slice(1)], address);
        assert.equal(await backFromSignIn(address), address);
      }
    });
  }
});

/** The document's head, as the root layout writes it for a request the gate has let through. */
async function headFor(asked: Headers): Promise<string> {
  const code = ts.transpileModule(readFileSync("src/app/layout.tsx", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const font = () => ({ variable: "" });
  const through = ({ children }: { children?: ReactNode }) => children ?? null;
  const instead: Record<string, unknown> = {
    "next/headers": { headers: async () => asked },
    "next/font/google": { Geist: font, Geist_Mono: font },
    "./globals.css": {},
    "@/components/analytics/google-tag": { GoogleTag: () => null },
    "@/components/app/suite-chrome-gate": { SuiteChromeGate: through },
    "@/components/dev-banner": { DevBanner: () => null },
    "@/components/motion-provider": { MotionProvider: through },
  };
  const own = createRequire(import.meta.url);
  const layout = { exports: {} as { default: (props: { children: ReactNode }) => Promise<ReactElement> } };
  new Function("require", "module", "exports", code)((name: string) => instead[name] ?? own(name), layout, layout.exports);
  const page = renderToStaticMarkup(await layout.exports.default({ children: null }));
  return page.slice(page.indexOf("<head>"), page.indexOf("</head>"));
}

test("a page in the app's frame has its look before it is painted, and every other page is white paper", async (t) => {
  const { signedIn, signedOut } = await gate();
  const wait = `<link rel="expect" href="#${APP_FRAME_ID}" blocking="render"/>`;
  /** What the head brings of the app: the script that finds the look, and the wait for the frame. */
  const brings = async (asked: Headers) => {
    const head = await headFor(asked);
    assert.ok(head.includes(PAPER_GUARD), "every document has the guard");
    return { look: /<script>[^<]*data-theme/.test(head), wait: head.includes(wait) };
  };
  const both = { look: true, wait: true }, neither = { look: false, wait: false };

  await t.test("in the frame: the pages in the app's folder, and an address on a wedding that has no page", async () => {
    // Settings' overlay matches every address, so the app's layout answers those, in the frame.
    readFileSync("src/app/(signed-in)/@overlay/[wedding]/[...catchAll]/page.tsx");
    const unknown = ["/nonsense", "/print", "/print/timeline", "/welcome/again", "/guests/again"];
    for (const page of [...weddingPages(IN_THE_FRAME), ...unknown]) {
      for (const wedding of [WEDDING, FULL_ID]) {
        const address = page === "/" ? wedding : wedding + page;
        assert.deepEqual(await brings((await signedIn(address)).asked), both, address);
        assert.equal(isBareChromePath(address), false, `${address} has the frame drawn round it`);
      }
    }
  });

  await t.test("without it: a wedding's setup and what it prints", async () => {
    const pages = weddingPages(WITHOUT_IT);
    assert.deepEqual(pages.toSorted(), [...PAGES_WITHOUT_THE_FRAME].toSorted(), "the list says what the folder holds");
    for (const page of pages) {
      for (const wedding of [WEDDING, FULL_ID]) {
        const { asked, checked } = await signedIn(wedding + page);
        assert.equal(checked, wedding.slice(1), "the gate has looked at it all the same");
        assert.deepEqual(await brings(asked), neither, wedding + page);
      }
    }
  });

  await t.test("without it: every page that names no wedding", async () => {
    for (const address of ["/welcome", "/app", "/waitlist", "/venue"]) {
      assert.deepEqual(await brings((await signedIn(address)).asked), neither, address);
    }
    for (const address of ["/s/invented", "/share/invented", "/reply/invented", "/day/invented", "/sign-in"]) {
      assert.deepEqual(await brings((await signedOut(address)).asked), neither, address);
    }
  });

  await t.test("without a look the guard paints one ground, white", () => {
    const rules = [...PAPER_GUARD.replace(/@media[^{]+\{/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [selector, body]);
    assert.ok(rules.length > 3, "the rules were read");
    assert.deepEqual(rules.filter(([selector]) => !selector!.startsWith("html[data-theme")), [["html", `background:${PAPER_LIGHT}`]]);
  });
});

test("a wedding's name can't open its pages", async () => {
  const { runsFor, signedIn, backFromSignIn } = await gate();
  for (const [address, tidy] of [
    ["/sign-in-3f2b8c/tasks", "/sign-in-3f2b8c/tasks"],
    ["/sign-up-3f2b8c", "/sign-up-3f2b8c"],
    ["/Se%C3%A1n%20%26%20R%C3%B3is%C3%ADn-B7D4E1/guests", "/sean-and-roisin-b7d4e1/guests"],
  ] as const) {
    assert.ok(runsFor(address), address);
    assert.equal(await backFromSignIn(address), tidy);
    assert.equal((await signedIn(address)).checked, address.split("/")[1], address);
  }
});

test("a page with no wedding, and an old address, are asked about too, and go on in one step", async () => {
  const { runsFor, signedIn, backFromSignIn } = await gate();
  for (const word of BARE_PAGE_WORDS) {
    const address = word === "print" ? "/print/board" : `/${word}`;
    assert.ok(runsFor(address), address);
    assert.equal(await backFromSignIn(address), address);
    const answer = await signedIn(`${address}?task=t-1`);
    assert.deepEqual([answer.location, answer.rewrite, answer.seenAs], [null, `${APP}/app${address}?task=t-1`, "signed-in"]);
  }
  for (const address of ["/app", "/app/home", "/app/files", "/app/wedding/money", "/app/task/t-91c2ab00", "/app/notes",
    "/app/tasks?workspaceId=ws-invented&task=t-91c2ab00", "/print/summary?workspaceId=ws-invented"]) {
    assert.ok(runsFor(address), address);
    assert.equal(await backFromSignIn(address), address);
    assert.equal((await signedIn(address)).seenAs, "signed-in", address);
  }
});

test("links sent to people still open for anyone", async () => {
  const { runsFor, signedOut } = await gate();
  for (const link of ["/s/invented", "/share/invented", "/i/invented", "/invite/invented", "/reply/invented", "/day/invented", "/redeem/invented", "/p/invented"]) {
    if (runsFor(link)) assert.equal((await signedOut(link)).location, null, link);
  }
});

test("the front door opens the last wedding, and older hosts send signed-in pages to this one", async () => {
  const { signedIn, signedOut } = await gate();
  assert.equal((await signedIn("/")).rewrite, `${APP}/app`);
  assert.deepEqual(await signedOut("/").then(({ status, location }) => [status, new URL(location!).host]), [308, "signalstudio.ie"]);
  for (const origin of ["https://tasks.signalstudio.ie", "https://timeline.signalstudio.ie"]) {
    const moved = await signedOut(`${WEDDING}/tasks?task=t-1`, origin);
    assert.deepEqual([moved.status, moved.location], [308, `${APP}${WEDDING}/tasks?task=t-1`]);
    assert.equal((await signedOut("/s/invented", origin)).location, null);
  }
});

test("no folder at the root can be taken for a wedding", async () => {
  const { runsFor } = await gate();
  const root = readdirSync("src/app").map((name) => name.replace(/\.[a-z]+$/, ""));
  for (const name of root) assert.equal(isWeddingPath(`/${name}`), false, name);
  for (const name of FIXED_ROUTES_LIKE_A_WEDDING) {
    assert.ok(root.includes(name), `${name} is no longer a folder, so a wedding may have it`);
    assert.equal(runsFor(`/${name}`), false, name);
  }
  // Next adds six characters to the address of an image kept in a root group.
  const images = readdirSync("src/app/(signed-in)").filter((name) => /^(?:opengraph-image|twitter-image|icon|apple-icon)/.test(name));
  assert.deepEqual(images, []);
});
