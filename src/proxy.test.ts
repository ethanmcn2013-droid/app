import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import type { NextFetchEvent } from "next/server";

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

test("a print page knows who is signed in, and sends anyone else to sign in and back", async () => {
  const { NextRequest } = await import("next/server");
  const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
  const { default: proxy, config } = await import("./proxy");
  const visit = (path: string, cookie?: string) => proxy(new NextRequest(APP + path, {
    headers: { accept: "text/html", "sec-fetch-dest": "document", ...(cookie ? { cookie } : {}) },
  }), {} as NextFetchEvent);

  for (const view of ["board", "list", "timeline", "calendar", "summary"]) {
    const path = `/print/${view}?workspaceId=ws-invented`;
    assert.ok(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: path }),
      `the proxy must run for ${view}, or the page cannot ask who is signed in`);

    const member = await visit(path, `__session=${session(now - 60, now + 3600)}; __client_uat=${now - 600}`);
    assert.equal(member?.headers.get("location"), null);
    assert.equal(member?.headers.get("x-middleware-request-x-clerk-auth-status"), "signed-in");

    const stranger = new URL((await visit(path))?.headers.get("location") ?? "about:blank");
    assert.equal(stranger.pathname, "/sign-in");
    assert.equal(stranger.searchParams.get("redirect_url"), path);
  }
});
