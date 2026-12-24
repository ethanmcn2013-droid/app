import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseWedding, hideWeddings, isWeddingPath, parseWeddingSegment, splitWeddingPath,
  weddingName, weddingSegment, weddingsIn, weddingUrl,
} from "./wedding-address";

const AOIFE = { id: "ws-11111111-1111-4111-8111-1111113f2b8c", name: "Aoife & Conor" };

test("the name part reads right for Irish names, and is never empty", () => {
  for (const [name, expected] of [
    ["Aoife & Conor", "aoife-and-conor"],
    ["Seán & Róisín", "sean-and-roisin"],
    ["Seán & Róisín".normalize("NFD"), "sean-and-roisin"],
    ["Méabh+Tom", "meabh-and-tom"],
    ["Siobhán O'Brien & Pádraig O’Shea", "siobhan-obrien-and-padraig-oshea"],
    ["Łukasz & Áine", "lukasz-and-aine"],
    ["  Orla / Finn!! ", "orla-finn"],
    ["Personal", "wedding"],
    ["", "wedding"],
    [undefined, "wedding"],
    ["& +", "wedding"],
    ["李 & 王", "wedding"],
    ["Caoilfhionn Ní Dhomhnaill & Fionnghuala Mac Giolla", "caoilfhionn-ni-dhomhnaill-and"],
    ["x".repeat(60), "x".repeat(40)],
  ] as const) {
    assert.equal(weddingName(name), expected, String(name));
  }
});

test("one builder puts the wedding in front, or gives the bare address", () => {
  assert.equal(weddingUrl(AOIFE), "/aoife-and-conor-3f2b8c");
  assert.equal(weddingUrl(AOIFE, "/?range=30"), "/aoife-and-conor-3f2b8c?range=30");
  assert.equal(weddingUrl(AOIFE, "/tasks?task=t-1#comment-2"), "/aoife-and-conor-3f2b8c/tasks?task=t-1#comment-2");
  // No name to hand: the full ID, which forwards to the named form.
  assert.equal(weddingUrl({ id: AOIFE.id }, "/tasks"), `/${AOIFE.id}/tasks`);
  assert.equal(weddingUrl(null), "/app");
  assert.equal(weddingUrl(null, "/?a=1"), "/app?a=1");
  assert.equal(weddingUrl(null, "/tasks/list"), "/tasks/list");
  // Bare `/settings` is the person's own account, a different page.
  assert.equal(weddingUrl(null, "/settings#project-currency"), "/app/settings#project-currency");
  for (const page of ["tasks", "//evil.example", "/\\evil.example", "https://evil.example"]) {
    assert.throws(() => weddingUrl(AOIFE, page), Error, page);
  }
});

test("only a hyphen and six characters, or a full ID, can be a wedding", () => {
  assert.deepEqual(parseWeddingSegment("aoife-and-conor-3f2b8c"), { kind: "named", name: "aoife-and-conor", code: "3f2b8c" });
  // Typed with a fada or in capitals, it still reads.
  assert.deepEqual(parseWeddingSegment("Se%C3%A1n-3F2B8C"), { kind: "named", name: "sean", code: "3f2b8c" });
  assert.deepEqual(parseWeddingSegment(AOIFE.id), { kind: "id", id: AOIFE.id });
  assert.deepEqual(parseWeddingSegment("ws-2abcdefghijk"), { kind: "id", id: "ws-2abcdefghijk" });
  for (const raw of ["", "tasks", "sign-in", "app", "settings", "3f2b8c", "-3f2b8c", "aoife-3f2b8", "aoife-3f2b8cd", "wp-login.php", "share-target", "review-states", "%E0%A4%A", "x".repeat(300) + "-3f2b8c"]) {
    assert.equal(parseWeddingSegment(raw), null, raw.slice(0, 40));
  }
});

test("a first project's ID gives a proper address, with no personal- in it", () => {
  // Sign-up makes `ws-` and twelve characters of the sign-in ID.
  const first = { id: "ws-2abc3def4ghi", name: "Personal" };
  assert.equal(weddingUrl(first, "/guests"), "/wedding-ef4ghi/guests");
  assert.equal(weddingUrl({ ...first, name: "Aoife & Conor" }), "/aoife-and-conor-ef4ghi");
});

test("the characters choose the wedding; the name only separates two that share them", () => {
  const twin = { id: "ws-99999999-9999-4999-8999-9999993f2b8c", name: "Niamh & Eoin" };
  const other = { id: "ws-22222222-2222-4222-8222-222222b7d4e1", name: "Aoife & Conor" };
  const pick = (raw: string, own: readonly { id: string; name: string }[]) => chooseWedding(parseWeddingSegment(raw)!, own)?.id ?? null;
  // An old name still opens it.
  assert.equal(pick("their-old-name-3f2b8c", [AOIFE, other]), AOIFE.id);
  // The right name with someone else's characters opens nothing.
  assert.equal(pick("aoife-and-conor-ffffff", [AOIFE, other]), null);
  assert.equal(pick("niamh-and-eoin-3f2b8c", [AOIFE, twin]), twin.id);
  assert.equal(pick("neither-of-them-3f2b8c", [AOIFE, twin]), null);
  assert.equal(pick("same-3f2b8c", [{ ...AOIFE, name: "Same" }, { ...twin, name: "Same" }]), null);
  assert.equal(pick(AOIFE.id, [twin, AOIFE]), AOIFE.id);
  assert.equal(pick(twin.id, [AOIFE]), null);
});

test("a path splits into its wedding and its page", () => {
  assert.deepEqual(splitWeddingPath("/aoife-and-conor-3f2b8c"), { wedding: "aoife-and-conor-3f2b8c", page: "/" });
  assert.deepEqual(splitWeddingPath("/aoife-and-conor-3f2b8c/tasks/list"), { wedding: "aoife-and-conor-3f2b8c", page: "/tasks/list" });
  assert.deepEqual(splitWeddingPath("/sign-in/factor-one"), { wedding: null, page: "/sign-in/factor-one" });
  assert.equal(isWeddingPath("/share-target"), false);
  assert.equal(isWeddingPath(`/${weddingSegment({ id: AOIFE.id, name: "Sign in" })}/tasks`), true);
});

test("text sent to another company keeps the page and loses the name and the IDs", () => {
  for (const [text, sent] of [
    ["/aoife-and-conor-3f2b8c", "/[wedding]"],
    ["/aoife-and-conor-3f2b8c/tasks/t-91c2", "/[wedding]/tasks/[id]"],
    ["/aoife-and-conor-3f2b8c/timeline/aoife-conor-june?view=guest", "/[wedding]/timeline/[id]?view=guest"],
    [`/${AOIFE.id}/print/board`, "/[wedding]/print/board"],
    ["GET /aoife-and-conor-3f2b8c/tasks", "GET /[wedding]/tasks"],
    ["https://app.example.test:3000/aoife-and-conor-3f2b8c?_rsc=1", "https://app.example.test:3000/[wedding]?_rsc=1"],
    ["/Se%C3%A1n%20%26%20R%C3%B3is%C3%ADn-3f2b8c/guests", "/[wedding]/guests"],
    // Sign-in carries the page to go back to, and Clerk writes it as a whole address inside another.
    ["/sign-in?redirect_url=%2Faoife-and-conor-3f2b8c%2Ftasks%3Ftask%3Dt-91c2ab", "/sign-in?redirect_url=%2F[wedding]%2Ftasks%3Ftask%3Dt-91c2ab"],
    ["/sign-in?redirect_url=https%3A%2F%2Fapp.example.test%2Faoife-and-conor-3f2b8c", "/sign-in?redirect_url=https%3A%2F%2Fapp.example.test%2F[wedding]"],
    ["/sign-up?next=%252Faoife-and-conor-3f2b8c%252Fguests", "/sign-up?next=%252F[wedding]%252Fguests"],
  ] as const) {
    assert.equal(hideWeddings(text), sent);
    assert.equal(weddingsIn(text).length, 1, text);
  }
  for (const text of [
    "/sign-in", "/share-target", "/app/tasks?workspaceId=ws-1", "/_next/static/chunks/main-abcdef.js",
    "at open (webpack-internal:///(app)/./src/components/app/app-header.tsx:3:1)", "https://js.example.test/v3/fingerprinted/pay-button",
  ]) {
    assert.equal(hideWeddings(text), text);
    assert.deepEqual(weddingsIn(text), []);
  }
});
