import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import ts from "typescript";

type Element = Readonly<{ type: unknown; props: Readonly<Record<string, unknown> & { children?: unknown }> }>;
const isElement = (x: unknown): x is Element => typeof x === "object" && x !== null && "props" in x;

/**
 * The menu without a browser: its own code, with stand-ins for what is round it.
 * `saved` is how logging out waits for the last changes in the wedding tools.
 */
function menu(saved: () => Promise<boolean>) {
  const kept: unknown[] = [], told: string[] = [];
  let slot = 0, out = 0;
  const around: Record<string, unknown> = {
    react: {
      useCallback: (f: unknown) => f, useEffect: () => {}, useRef: () => ({ current: null }),
      useState: (first: unknown) => { const i = slot++; if (!(i in kept)) kept[i] = first; return [kept[i], (next: unknown) => { kept[i] = typeof next === "function" ? next(kept[i]) : next; }]; },
    },
    "next/link": { __esModule: true, default: "a" },
    "@clerk/nextjs": { useUser: () => ({ user: { fullName: "Mara Byrne" } }), useClerk: () => ({ signOut: async () => { out++; } }) },
    "@/lib/access-mode": { isDemoMode: () => false },
    "@/lib/billing-availability": { IN_APP_UPGRADE_ENABLED: false },
    "@/lib/product-urls": { SETTINGS_APP_PATH: "/settings" },
    "@/components/app/use-wedding-url": { useWeddingUrl: () => (path: string) => path },
    "@/components/app/wedding/tools/kept-here": { savedKept: saved, forgetKept: () => () => {} },
    "@/components/primitives/toast": { useToast: () => ({ toast: (title: string) => told.push(title) }) },
    "./shell-icons": { ShellIcon: new Proxy({}, { get: () => "i" }) },
    "./shell.module.css": { __esModule: true, default: {} },
  };
  const code = ts.transpileModule(readFileSync(new URL("./account-menu.tsx", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const made = { exports: {} as { AccountMenu: () => unknown } }, real = createRequire(import.meta.url);
  new Function("require", "module", "exports", "window", code)((name: string) => around[name] ?? real(name), made, made.exports, { setTimeout: () => 0, clearTimeout: () => {} });

  const all = (x: unknown): Element[] => Array.isArray(x) ? x.flatMap(all) : !isElement(x) ? [] : typeof x.type === "function" ? all((x.type as (props: unknown) => unknown)(x.props)) : [x, ...all(x.props.children)];
  const draw = () => { slot = 0; return all(made.exports.AccountMenu()); };
  const words = (x: unknown): string => Array.isArray(x) ? x.map(words).join("") : typeof x === "string" ? x : isElement(x) ? words(x.props.children) : "";
  const press = (is: (e: Element) => boolean) => { const e = draw().find(is); assert.ok(e, "there is something to press"); (e.props.onClick as () => void)(); };
  return {
    told, out: () => out,
    isOpen: () => draw().some((e) => e.props.role === "menu"),
    open: () => press((e) => e.props["aria-haspopup"] === "menu"),
    logOut: () => press((e) => e.props.role === "menuitem" && words(e).trim() === "Log out"),
  };
}
const settled = () => new Promise((ok) => setTimeout(ok));

test("the account menu shuts on Log out, and not only once the last changes are saved", async () => {
  let done = (_: boolean) => {};
  const m = menu(() => new Promise((ok) => { done = ok; }));
  m.open();
  assert.equal(m.isOpen(), true);
  m.logOut();
  assert.equal(m.isOpen(), false);
  assert.equal(m.out(), 0, "still saving");
  done(true);
  await settled();
  assert.equal(m.out(), 1);
});

test("it is shut as well when they can't be saved, and says that nobody was logged out", async () => {
  const m = menu(async () => false);
  m.open();
  m.logOut();
  await settled();
  assert.equal(m.isOpen(), false);
  assert.equal(m.out(), 0);
  assert.deepEqual(m.told, ["You’re still logged in"]);
});
