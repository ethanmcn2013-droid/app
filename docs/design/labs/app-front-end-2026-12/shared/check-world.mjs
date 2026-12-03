// Checks the lab's one sample world and its accessor.
// Run from the lab: node shared/check-world.mjs
// Loads shared/world.js and shared/derive.js in Node with a fake window (vm),
// recomputes every count from the raw data and fails loudly on any mismatch.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const worldSrc = readFileSync(join(here, "world.js"), "utf8");
const deriveSrc = readFileSync(join(here, "derive.js"), "utf8");
const kitSrc = readFileSync(join(here, "kit.js"), "utf8");
const readme = readFileSync(join(here, "README.md"), "utf8");

function load() {
  const sandbox = {};
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(worldSrc, sandbox, { filename: "world.js" });
  vm.runInContext(deriveSrc, sandbox, { filename: "derive.js" });
  return sandbox.Lab;
}

const failures = [];
let passed = 0;
function check(name, ok, detail) {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === undefined ? "" : `\n      ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
}
const eq = (name, actual, expected) => check(name, JSON.stringify(actual) === JSON.stringify(expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);

// ── Independent calendar helpers (not derive's) ─────────────────────────────
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const utc = (s) => new Date(`${s}T00:00:00Z`);
const isRealDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s).getTime()) && utc(s).toISOString().slice(0, 10) === s;
const weekday = (s) => DAYS[utc(s).getUTCDay()];
const plusDays = (s, n) => new Date(utc(s).getTime() + n * 86400000).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);

const Lab = load();
const W = Lab.world;
const D = Lab.derive;
check("Lab.world and Lab.derive load", !!W && !!D);

// ── Sources: no randomness, voice ───────────────────────────────────────────
check("no Math.random in world.js or derive.js", !/Math\.random/.test(worldSrc + deriveSrc));
const again = load();
eq("the world is deterministic (two loads agree)", JSON.stringify(again.world), JSON.stringify(W));
eq("activity is deterministic (two loads agree)", again.derive.activity(), D.activity());

// ── The clock ───────────────────────────────────────────────────────────────
const TODAY = "2026-07-16";
eq("today is 2026-07-16 09:10", W.today, "2026-07-16T09:10");
eq("today is a Thursday", weekday(TODAY), "Thursday");
eq("derive.today agrees", D.today(), TODAY);
eq("time zone is Europe/Dublin", W.timeZone, "Europe/Dublin");
const MONDAY = "2026-07-13";
const SUNDAY = "2026-07-19";
eq("week starts Monday 13 July", D.weekStart(TODAY), MONDAY);
eq("greeting", D.greeting(), "Good morning, Orla");

// ── People and workspaces ───────────────────────────────────────────────────
const people = new Map(W.people.map((p) => [p.id, p]));
const me = people.get(W.me);
check("me is Orla Byrne, coordinator, owner, online", me && me.name === "Orla Byrne" && /coordinator/i.test(me.role) && me.owner === true && me.online === true, me);
eq("me initials are OB", me.initials, "OB");
const others = W.people.filter((p) => p.id !== W.me);
check("four or five colleagues", others.length >= 4 && others.length <= 5, others.length);
eq("exactly two colleagues online", others.filter((p) => p.online).length, 2);
for (const p of W.people) {
  check(`person ${p.id} has the Person shape`, typeof p.name === "string" && typeof p.initials === "string" && typeof p.role === "string" && typeof p.online === "boolean", p);
  eq(`person ${p.id} initials match the name`, p.initials, p.name.split(" ").map((w) => w[0].normalize("NFD")[0]).join("").toUpperCase());
}
eq("person ids are unique", new Set(W.people.map((p) => p.id)).size, W.people.length);
eq("three workspaces", W.workspaces.length, 3);
eq("current workspace is The Orchard", D.workspace().name, "The Orchard");
eq("only one workspace is current", W.workspaces.filter((w) => w.current).length, 1);

// ── Projects ────────────────────────────────────────────────────────────────
const projects = new Map(W.projects.map((p) => [p.id, p]));
const active = W.projects.filter((p) => !p.wrapped);
const wrapped = W.projects.filter((p) => p.wrapped);
eq("seven projects", W.projects.length, 7);
eq("six active", active.length, 6);
eq("one wrapped", wrapped.length, 1);
eq("project ids are unique", projects.size, 7);
const kinds = active.map((p) => p.kind).sort();
eq("active kinds: three weddings, a birthday, a corporate day, a launch", kinds, ["birthday", "corporate", "launch", "wedding", "wedding", "wedding"]);
eq("three pinned projects", W.projects.filter((p) => p.pinned).length, 3);
check("pinned projects are active", W.projects.filter((p) => p.pinned).every((p) => !p.wrapped));
eq("active colours are 1 to 6, one each", active.map((p) => p.colour).sort(), [1, 2, 3, 4, 5, 6]);

const EXPECTED_WEEKDAY = {
  "mara-finn": "Saturday",
  "nora-cian": "Saturday",
  "aisling-tom": "Saturday",
  "maureen-60": "Saturday",
  "ashgrove-day": "Friday",
  "saltbox-launch": "Thursday",
  "summer-open-day": "Sunday",
};
const milestoneIds = new Set();
for (const p of W.projects) {
  check(`${p.id}: kind is known`, ["wedding", "birthday", "corporate", "launch"].includes(p.kind), p.kind);
  check(`${p.id}: colour 1..6`, Number.isInteger(p.colour) && p.colour >= 1 && p.colour <= 6, p.colour);
  check(`${p.id}: owner is a real person`, people.has(p.owner), p.owner);
  check(`${p.id}: team are real people`, p.team.every((id) => people.has(id)), p.team);
  check(`${p.id}: owner is in the team`, p.team.includes(p.owner));
  check(`${p.id}: date is a real calendar day`, isRealDay(p.date), p.date);
  eq(`${p.id}: weekday of the big day`, weekday(p.date), EXPECTED_WEEKDAY[p.id]);
  check(`${p.id}: time is HH:MM`, /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time), p.time);
  check(`${p.id}: place is set`, typeof p.place === "string" && p.place.length > 0);
  check(`${p.id}: 5 to 10 milestones`, p.milestones.length >= 5 && p.milestones.length <= 10, p.milestones.length);
  const finals = p.milestones.filter((m) => m.final);
  eq(`${p.id}: exactly one final milestone`, finals.length, 1);
  eq(`${p.id}: the final milestone is the project's day`, finals[0].date, p.date);
  eq(`${p.id}: the final milestone's time is the project's time`, finals[0].time, p.time);
  const drawn = p.milestones.filter((m) => !m.cancelled).map((m) => m.date).sort();
  eq(`${p.id}: the final milestone is the last date`, drawn[drawn.length - 1], p.date);
  for (const m of p.milestones) {
    check(`${p.id}/${m.id}: milestone id unique across the world`, !milestoneIds.has(m.id));
    milestoneIds.add(m.id);
    if (m.cancelled) check(`${p.id}/${m.id}: a cancelled milestone has no date or a real one`, m.date === null || isRealDay(m.date), m.date);
    else check(`${p.id}/${m.id}: date is a real calendar day`, isRealDay(m.date), m.date);
    if (m.time) check(`${p.id}/${m.id}: time is HH:MM`, /^([01]\d|2[0-3]):[0-5]\d$/.test(m.time), m.time);
    if (m.done) check(`${p.id}/${m.id}: done has a real doneOn on or before today`, isRealDay(m.doneOn) && m.doneOn <= TODAY, m.doneOn);
    if (m.taskId) {
      const t = W.tasks.find((x) => x.id === m.taskId);
      check(`${p.id}/${m.id}: taskId is a real task in the same project`, t && t.projectId === p.id, m.taskId);
    }
  }
  if (p.wrapped) check(`${p.id}: every milestone of a wrapped project is done and past`, p.milestones.every((m) => m.done && m.date < TODAY));
  const sh = p.share;
  check(`${p.id}: share has the shape`, sh && typeof sh.live === "boolean" && "url" in sh && typeof sh.following === "number" && "nextEmail" in sh, sh);
  if (sh.live) {
    check(`${p.id}: shared link has the App's public shape`, /^https:\/\/timeline\.signalstudio\.ie\/s\/[A-Za-z0-9]{8,}$/.test(sh.url), sh.url);
    // Master 4's email rule (M4-Core "Email rules"), recomputed here: a reminder 7 days before
    // each "for you" date still ahead, and 30, 7 and 1 days before the final; the soonest from today.
    const fin = p.milestones.find((m) => m.final);
    const rem = [
      ...p.milestones.filter((m) => m.forYou && !m.cancelled && m.date >= TODAY).map((m) => [plusDays(m.date, -7), `${m.guestName || m.name} reminder`]),
      [plusDays(fin.date, -30), "One month to go"], [plusDays(fin.date, -7), "One week to go"], [plusDays(fin.date, -1), "One day to go"],
    ].filter(([d]) => d >= TODAY).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const want = sh.following > 0 && rem[0] ? rem[0] : [null, null];
    eq(`${p.id}: the world's next email follows Master 4's reminder rule`, [sh.nextEmail, sh.nextEmailWhat], want);
    eq(`${p.id}: Lab.derive.share computes the same next email`, [D.share(p).nextEmail, D.share(p).nextEmailWhat], want);
  } else {
    eq(`${p.id}: an unshared page sends no email`, [sh.url, sh.following, sh.nextEmail, D.share(p).nextEmail], [null, 0, null, null]);
  }
}

// ── Mara & Finn, the hero ───────────────────────────────────────────────────
const mf = projects.get("mara-finn");
// From src/lib/review-suite-fixture.ts, in its order.
const FIXTURE = [
  ["We said yes", "2026-01-02"],
  ["The Orchard reserved", "2026-04-18"],
  ["Menu tasting at The Orchard", "2026-08-01"],
  ["Send the invitations", "2026-08-08"],
  ["Final dress fitting", "2026-08-22"],
  ["Choose the evening music", "2026-08-29"],
  ["Final guest numbers", "2026-09-05"],
  ["Venue walk-through", "2026-09-19"],
  ["Wedding day", "2026-10-03"],
  ["City hotel shortlist", null],
];
eq("Mara & Finn: the fixture's ten milestones, names and dates", mf.milestones.map((m) => [m.name, m.date]), FIXTURE);
check("Mara & Finn: the hotel shortlist is cancelled", mf.milestones[9].cancelled === true);
eq("Mara & Finn: wedding on Saturday 3 October 2026", [mf.date, weekday(mf.date)], ["2026-10-03", "Saturday"]);
eq("Mara & Finn: 79 days away (independent)", gap(TODAY, mf.date), 79);
eq("Mara & Finn: countdown says 79", D.countdown("mara-finn").days, 79);
eq("Mara & Finn: countdown label", D.countdown("mara-finn").label, "79 days away");
const mfTasks = W.tasks.filter((t) => t.projectId === "mara-finn");
eq("Mara & Finn: thirteen tasks", mfTasks.length, 13);
eq("Mara & Finn: five done", mfTasks.filter((t) => t.status === "done").length, 5);
eq("Mara & Finn: board reads 5 of 13 done", D.boardProgress("mara-finn").label, "5 of 13 done · 8 to go");
check("Mara & Finn: shared page is live with people following", mf.share.live && mf.share.following > 0 && isRealDay(mf.share.nextEmail));
check("Mara & Finn: has a for-you guest action", mf.milestones.some((m) => m.forYou));
eq("Mara & Finn: Master 4 states in date order", D.milestones("mara-finn").map((m) => D.milestoneState(m, mf)), ["done", "done", "next", "upcoming", "upcoming", "upcoming", "forYou", "upcoming", "final"]);
eq("Mara & Finn: the cancelled milestone is never drawn", D.milestones("mara-finn").length, 9);

eq("Mara & Finn: countdown date and time words", [D.countdown(mf).dateLabel, D.countdown(mf).weekday, D.countdown(mf).timeLabel, D.countdown(mf).numeral, D.countdown(mf).unit, D.countdown(mf).noun], ["Saturday 3 October 2026", "Saturday", "2pm", "79", "days until", "the wedding day"]);
eq("Mara & Finn: next is the menu tasting on 1 August", [D.nextMilestone(mf).name, D.nextMilestone(mf).date, D.milestoneStatus(D.nextMilestone(mf), mf)], ["Menu tasting at The Orchard", "2026-08-01", "Next"]);
eq("Mara & Finn: the RSVP date reads For guests to the coordinator, For you to a guest", [D.milestoneStatus(D.milestone(mf, "demo-milestone-guests"), mf), D.milestoneStatus(D.milestone(mf, "demo-milestone-guests"), mf, false)], ["For guests", "For you"]);
eq("Mara & Finn: share line", [D.share(mf).followersText, D.share(mf).nextEmailLabel], ["14 guests get email updates", "Next email: RSVP deadline reminder, Sat 29 Aug."]);
eq("milestoneState finds the project when none is passed", D.milestoneState(D.milestone(mf, "demo-task-menu-tasting")), "next");

// ── Tasks ───────────────────────────────────────────────────────────────────
const STATUSES = ["todo", "doing", "check", "waiting", "done"];
eq("task ids are unique", new Set(W.tasks.map((t) => t.id)).size, W.tasks.length);
for (const t of W.tasks) {
  check(`task ${t.id}: project is real`, projects.has(t.projectId), t.projectId);
  check(`task ${t.id}: status is a board column`, STATUSES.includes(t.status), t.status);
  if (t.assignee !== undefined) check(`task ${t.id}: assignee is a real person and on the project team`, people.has(t.assignee) && projects.get(t.projectId).team.includes(t.assignee), t.assignee);
  if (t.due !== undefined) check(`task ${t.id}: due is a real calendar day`, isRealDay(t.due), t.due);
  if (t.status === "done") check(`task ${t.id}: done has a real doneOn on or before today`, isRealDay(t.doneOn) && t.doneOn <= TODAY, t.doneOn);
  else check(`task ${t.id}: an open task has no doneOn`, t.doneOn === undefined);
  if (t.milestoneId) check(`task ${t.id}: milestoneId is a milestone of the same project`, projects.get(t.projectId).milestones.some((m) => m.id === t.milestoneId), t.milestoneId);
}
for (const p of W.projects) {
  const n = W.tasks.filter((t) => t.projectId === p.id).length;
  check(`${p.id}: has tasks`, n >= 5, n);
  if (p.wrapped) check(`${p.id}: a wrapped project has no open task`, W.tasks.filter((t) => t.projectId === p.id).every((t) => t.status === "done"));
}

// ── Raw counts, recomputed here without derive ──────────────────────────────
const activeSet = new Set(active.map((p) => p.id));
const open = W.tasks.filter((t) => t.status !== "done" && activeSet.has(t.projectId));
const rawLate = W.tasks.filter((t) => t.status !== "done" && t.due && t.due < TODAY);
const rawDue = W.tasks.filter((t) => t.status !== "done" && t.due && t.due >= TODAY && t.due <= SUNDAY);
const rawDone = W.tasks.filter((t) => t.status === "done" && t.doneOn >= MONDAY && t.doneOn <= TODAY);
const rawWaiting = W.tasks.filter((t) => t.status === "waiting" && activeSet.has(t.projectId));
const rawChat = W.chat.reduce((a, c) => a + c.unread, 0);

// Standing, recomputed by the rule named in derive.js.
function rawStanding(p) {
  if (p.wrapped) return "wrapped";
  const late = W.tasks.filter((t) => t.projectId === p.id && t.status !== "done" && t.due && t.due < TODAY).length;
  const passed = p.milestones.filter((m) => !m.cancelled && !m.final && !m.forYou && !m.done && m.date < TODAY).length;
  if (late >= 3 || (late >= 1 && passed >= 1) || passed >= 2) return "off-track";
  if (late >= 1 || passed >= 1) return "at-risk";
  return "on-track";
}
for (const p of W.projects) eq(`${p.id}: standing matches the rule`, D.standing(p).id, rawStanding(p));
eq("standings across active projects", active.map((p) => [p.id, D.standing(p).id]), [
  ["mara-finn", "on-track"],
  ["nora-cian", "at-risk"],
  ["aisling-tom", "on-track"],
  ["maureen-60", "on-track"],
  ["ashgrove-day", "off-track"],
  ["saltbox-launch", "on-track"],
]);
const passedDeadlines = active.flatMap((p) => D.milestones(p).filter((m) => !m.forYou && D.milestoneState(m, p) === "passed").map((m) => [p.id, m.id]));
eq("exactly one coordinator deadline has passed, on the at-risk project", passedDeadlines, [["nora-cian", "nc-florist"]]);
check("every passed milestone is grey: done is never also passed", W.projects.every((p) => D.milestones(p).every((m) => !(m.done && !m.forYou && D.milestoneState(m, p) === "passed"))));

// ── Milestone states ────────────────────────────────────────────────────────
const VALID_STATES = ["done", "passed", "next", "upcoming", "forYou", "final", "finalNext", "finalDone"];
for (const p of W.projects) {
  const states = D.milestones(p).map((m) => D.milestoneState(m, p));
  check(`${p.id}: every state is one of Master 4's eight`, states.every((s) => VALID_STATES.includes(s)), states);
  const future = p.milestones.some((m) => !m.cancelled && !m.done && m.date >= TODAY);
  const nexts = states.filter((s) => s === "next" || s === "finalNext").length;
  if (!p.wrapped && future) eq(`${p.id}: exactly one next`, nexts, 1);
  else eq(`${p.id}: no next once everything is done`, nexts, 0);
  // The next is the first not-done milestone dated today or later.
  const expectNext = D.milestones(p).find((m) => !m.done && m.date >= TODAY);
  const gotNext = D.milestones(p).find((m) => ["next", "finalNext"].includes(D.milestoneState(m, p)));
  eq(`${p.id}: next is the first not done from today on`, gotNext && gotNext.id, expectNext && expectNext.id);
  // Everything before today is done, passed or (for the final) finalDone; nothing after the next is done unless ticked.
  for (const m of D.milestones(p)) {
    const s = D.milestoneState(m, p);
    if (m.date < TODAY) check(`${p.id}/${m.id}: a past date reads done or passed`, ["done", "passed", "finalDone"].includes(s), s);
    if (m.forYou && m.date < TODAY && !m.final) eq(`${p.id}/${m.id}: a past for-you date reads deadline passed`, s, "passed");
  }
  eq(`${p.id}: the final milestone wears a final mark`, ["final", "finalNext", "finalDone"].includes(D.milestoneState(D.finalMilestone(p), p)), true);
}
eq("the wrapped project's final reads finalDone", D.milestoneState(D.finalMilestone("summer-open-day"), "summer-open-day"), "finalDone");
check("for-you guest actions exist on at least four projects", W.projects.filter((p) => p.milestones.some((m) => m.forYou)).length >= 4);
check("some milestones are for guests on every active project but the corporate day", active.filter((p) => p.kind !== "corporate").every((p) => p.milestones.some((m) => m.forGuests)));

// ── Progress and the board ──────────────────────────────────────────────────
eq("board columns, in the App's order", D.boardColumns().map((c) => c.name), ["To do", "In progress", "To check", "Waiting", "Done"]);
for (const p of W.projects) {
  const bp = D.boardProgress(p.id);
  const raw = W.tasks.filter((t) => t.projectId === p.id);
  eq(`${p.id}: board byStatus is in column order`, bp.byStatus.map((s) => s.status), STATUSES);
  eq(`${p.id}: board counts match raw tasks`, bp.byStatus.map((s) => s.count), STATUSES.map((s) => raw.filter((t) => t.status === s).length));
  eq(`${p.id}: board done/total`, [bp.done, bp.total, bp.left], [raw.filter((t) => t.status === "done").length, raw.length, raw.filter((t) => t.status !== "done").length]);
  eq(`${p.id}: progress agrees with the board`, [D.progress(p).done, D.progress(p).total], [bp.done, bp.total]);
}

// ── Across projects ─────────────────────────────────────────────────────────
eq("next big day is Mara & Finn's wedding", D.nextBigDay().project.id, "mara-finn");
const order = D.timelineOrder().map((p) => p.id);
eq("timeline order holds every active project", [...order].sort(), [...activeSet].sort());
check("timeline order is by the final date", D.timelineOrder().every((p, i, a) => i === 0 || a[i - 1].date <= p.date), order);
const soonest = active.map((p) => p.date).sort()[0];
eq("next big day is the soonest final among active projects", D.nextBigDay().milestone.date, soonest);
const coming = D.comingUp(8);
eq("comingUp(8) gives eight", coming.length, 8);
check("comingUp is in date order, from today, nothing done", coming.every((c, i, a) => c.milestone.date >= TODAY && !c.milestone.done && (i === 0 || a[i - 1].milestone.date <= c.milestone.date)));
check("comingUp only holds active projects", coming.every((c) => activeSet.has(c.project.id)));

// ── KPIs ────────────────────────────────────────────────────────────────────
const k = D.kpis();
eq("KPI open = raw open tasks on active projects", k.open.value, open.length);
eq("KPI due this week = raw open tasks due today to Sunday", k.due.value, rawDue.length);
eq("KPI late = raw late tasks", k.late.value, rawLate.length);
eq("KPI done this week = raw tasks done Monday to today", k.done.value, rawDone.length);
for (const key of ["open", "due", "late", "done"]) {
  eq(`KPI ${key}: eight weeks of trend`, k[key].trend.length, 8);
  eq(`KPI ${key}: the trend ends on this week's value`, k[key].trend[7], k[key].value);
  eq(`KPI ${key}: change is from last week`, k[key].change, k[key].value - k[key].trend[6]);
  check(`KPI ${key}: trend values are whole numbers`, k[key].trend.every((n) => Number.isInteger(n) && n >= 0), k[key].trend);
  check(`KPI ${key}: has a change label`, typeof k[key].changeLabel === "string" && k[key].changeLabel.length > 0);
}
for (const key of ["open", "due", "late"]) eq(`kpiHistory.${key} holds the seven weeks before this one`, W.kpiHistory[key].length, 7);

// Done this week on Home equals what Tasks would say (the boards, summed).
const boardsDone = W.projects.reduce((a, p) => a + W.tasks.filter((t) => t.projectId === p.id && t.status === "done" && t.doneOn >= MONDAY && t.doneOn <= TODAY).length, 0);
eq("Home's done this week equals the boards' done this week", k.done.value, boardsDone);

// ── Sidebar ─────────────────────────────────────────────────────────────────
const sc = D.sidebarCounts();
eq("sidebar chat = unread across conversations (9, as messages-demo)", [sc.chat, rawChat], [9, 9]);
eq("sidebar online = colleagues online", sc.online, 2);
for (const c of W.chat) check(`chat ${c.id}: refers to real people and tasks`, (!c.with || people.has(c.with)) && (!c.taskId || W.tasks.some((t) => t.id === c.taskId)), c);

// ── Needs a look ────────────────────────────────────────────────────────────
const look = D.needsALook();
eq("needs a look: late items = late KPI", look.filter((x) => x.kind === "late").length, k.late.value);
eq("needs a look: waiting items = raw waiting tasks", look.filter((x) => x.kind === "waiting").length, rawWaiting.length);
eq("needs a look: projects = those not on track", look.filter((x) => x.kind === "project").map((x) => x.id).sort(), active.filter((p) => rawStanding(p) !== "on-track").map((p) => p.id).sort());
check("needs a look: every item has a one-line reason", look.every((x) => typeof x.reason === "string" && x.reason.length > 0 && !x.reason.includes("\n")), look);
check("needs a look: every item refers to real data", look.every((x) => projects.has(x.projectId) && (!x.taskId || W.tasks.some((t) => t.id === x.taskId))));

// The figures README.md states, pinned so the README cannot drift from the world.
eq("README figures: open, due, late, done this week", [k.open.value, k.due.value, k.late.value, k.done.value], [24, 5, 3, 8]);
eq("README figures: chat, online", [sc.chat, sc.online], [9, 2]);
eq("README figures: Needs a look holds seven", look.length, 7);
eq("Needs a look order: off track, at risk, late, waiting", look.map((x) => x.kind), ["project", "project", "late", "late", "late", "waiting", "waiting"]);
for (const p of W.projects) check(`${p.id}: standing tone is never green (neutral, warn or done)`, ["neutral", "warn", "done"].includes(D.standing(p).tone), D.standing(p).tone);
eq("workspaces: The Orchard plus two invented others, neither current", W.workspaces.filter((w) => !w.current).map((w) => w.name), ["Fennel & Foxglove", "The Quiet Pier"]);
check("no person is the App's old placeholder", W.people.every((p) => !/demo|operator/i.test(p.name) && p.initials !== "DO"));

// ── Home's sentence, the trial ──────────────────────────────────────────────
eq("Home's sentence", D.homeSentence(), `${rawDue.length} due this week, ${rawLate.length} late. Mara & Finn’s wedding is 79 days away.`);
eq("trial label", D.trial().label, "Free trial · 6 of 14 days left");
eq("trial days left, independent", gap(TODAY, W.trial.ends), 6);
eq("trial length, independent", gap(W.trial.started, W.trial.ends), 14);

// ── Activity ────────────────────────────────────────────────────────────────
const act = D.activity();
check("activity covers a year", act.length >= 365, act.length);
eq("activity ends today", act[act.length - 1].date, TODAY);
check("activity days are real and consecutive", act.every((d, i) => isRealDay(d.date) && (i === 0 || gap(act[i - 1].date, d.date) === 1)));
check("activity counts are whole numbers", act.every((d) => Number.isInteger(d.count) && d.count >= 0));
const doneOnCount = {};
for (const t of W.tasks) if (t.status === "done") doneOnCount[t.doneOn] = (doneOnCount[t.doneOn] || 0) + 1;
check("activity never shows fewer than the tasks done that day", act.every((d) => d.count >= (doneOnCount[d.date] || 0)));
eq("activity this week sums to done this week", act.filter((d) => d.date >= MONDAY).reduce((a, d) => a + d.count, 0), k.done.value);
const byWeekday = [0, 0, 0, 0, 0, 0, 0];
const nWeekday = [0, 0, 0, 0, 0, 0, 0];
for (const d of act) {
  const w = (utc(d.date).getUTCDay() + 6) % 7;
  byWeekday[w] += d.count;
  nWeekday[w] += 1;
}
const avg = byWeekday.map((s, i) => s / nWeekday[i]);
check("weekly rhythm: weekdays busier than Saturday, Saturday busier than Sunday", Math.min(...avg.slice(0, 5)) > avg[5] && avg[5] > avg[6], avg.map((x) => x.toFixed(2)));
const weeks = D.activityWeeks();
check("activity weeks start on Mondays and have seven days", weeks.every((w) => weekday(w.start) === "Monday" && w.days.length === 7));
eq("activity weeks hold every day once", weeks.flatMap((w) => w.days).filter(Boolean).length, act.length);

// ── Voice in every string the world and derive produce ──────────────────────
const strings = [];
const walk = (v) => {
  if (typeof v === "string") strings.push(v);
  else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === "object") Object.values(v).forEach(walk);
};
walk(W);
walk(look);
walk(k);
walk(W.projects.map((p) => [D.standing(p), D.countdown(p), D.share(p), D.boardProgress(p.id)]));
walk(W.tasks.map((t) => D.dueLabel(t)));
strings.push(D.homeSentence(), D.trial().label, D.greeting());
// Studio BRAND.md "Banned words and phrases" (AI-marketing, SaaS fluff, PM and tech jargon).
// Plain-English senses that collide are left out on purpose: build, branch, merge, commit, story.
const BANNED = /coming soon|!|—|\b(AI|AI-powered|machine learning|intelligent|smart|copilot|agent|assistant|autonomous|best-in-class|world-class|industry-leading|cutting-edge|seamless|seamlessly|turnkey|robust|enterprise-grade|transform|revolutioni[sz]e|reimagine|unleash|supercharge|unlock|pleasure|delight|synergy|leverage|epic|sprint|story point|burndown|burn rate|backlog|stakeholder|MVP|kanban|scrum|agile|API|webhook|endpoint|schema|OAuth|SSO|deploy|repo|pull request|integration|finally)\b|Demo operator/i;
// "DO" as initials (the App's old placeholder) is case-sensitive: "To do" is a column.
const bad = strings.filter((s) => (BANNED.test(s) || /\bDO\b/.test(s)) && !/^https:\/\//.test(s));
eq("no banned words, exclamation marks, em dashes or Coming soon", bad, []);

// ── A card landing in Done grows the bar, on a private copy of the world ────
const live = load();
const before = live.derive.boardProgress("mara-finn");
const beforeDone = live.derive.kpis().done.value;
let heard = 0;
live.derive.onChange(() => (heard += 1));
live.derive.setTaskStatus("demo-t-07", "done");
eq("moving a card to Done: the bar grows", [live.derive.boardProgress("mara-finn").done, live.derive.boardProgress("mara-finn").label], [before.done + 1, "6 of 13 done · 7 to go"]);
eq("moving a card to Done: Home's done this week grows with it", live.derive.kpis().done.value, beforeDone + 1);
eq("moving a card to Done: listeners hear it", heard, 1);
eq("the shared world was not touched by that", D.boardProgress("mara-finn").done, 5);
const doneBefore = live.world.tasks.find((t) => t.id === "mf-photographer").doneOn;
live.derive.setTaskStatus("mf-photographer", "done");
eq("moving a card that is already done keeps its done day", live.world.tasks.find((t) => t.id === "mf-photographer").doneOn, doneBefore);
live.derive.setTaskStatus("demo-t-07", "check");
eq("moving a card out of Done forgets its done day and shrinks the bar", [live.world.tasks.find((t) => t.id === "demo-t-07").doneOn, live.derive.boardProgress("mara-finn").done], [undefined, 5]);
live.derive.setMilestone("mara-finn", "demo-milestone-invitations", { done: true });
eq("ticking a milestone records today", live.derive.milestone("mara-finn", "demo-milestone-invitations").doneOn, TODAY);
live.derive.setMilestone("mara-finn", "demo-milestone-invitations", { done: false });
eq("unticking a milestone forgets the day", live.derive.milestone("mara-finn", "demo-milestone-invitations").doneOn, undefined);
// The world has no "for you" date in the past, so prove that rule on the private copy.
const gone = live.derive.addMilestone("maureen-60", { name: "Dietary needs by", date: "2026-07-10", forGuests: true, forYou: true });
const goneTicked = live.derive.addMilestone("maureen-60", { name: "Save the date reply", date: "2026-07-01", forGuests: true, forYou: true, done: true, doneOn: "2026-07-01" });
eq("a past for-you date reads deadline passed, ticked or not", [live.derive.milestoneState(gone, "maureen-60"), live.derive.milestoneState(goneTicked, "maureen-60"), live.derive.milestoneStatus(gone, "maureen-60")], ["passed", "passed", "Deadline passed"]);
eq("a guest's passed deadline does not count against the team", live.derive.standing("maureen-60").id, "on-track");
const a1 = live.derive.addMilestone("mara-finn", { name: "Cake tasting", date: "2026-08-15" });
const a2 = live.derive.addMilestone("mara-finn", { name: "Hair trial", date: "2026-08-16" });
check("added milestones get unique ids", a1.id !== a2.id && live.world.projects.flatMap((p) => p.milestones).filter((m) => m.id === a1.id || m.id === a2.id).length === 2, [a1.id, a2.id]);
eq("an added milestone is drawn in date order with an upcoming mark", live.derive.rail("mara-finn").flatMap((r, i) => (r.milestone.name === "Cake tasting" ? [[i, r.state]] : [])), [[4, "upcoming"]]);

// ── The kit (shared/kit.js) on the pinned clock, in a fake page ─────────────
// A minimal window and document: enough for kit.js to read the URL, write
// data-theme and data-state, and keep history. No browser is opened.
function loadKit(search, opts = {}) {
  const attrs = {};
  const sandbox = {
    URL, URLSearchParams, setTimeout, clearTimeout, console,
    matchMedia: () => ({ matches: !!opts.reduced }),
    addEventListener() {},
  };
  sandbox.window = sandbox;
  let href = `file:///C:/lab/d1.html${search}`;
  sandbox.location = { get href() { return href; }, get search() { return new URL(href).search; } };
  sandbox.history = { replaceState: (_s, _t, url) => { href = url; }, pushState: (_s, _t, url) => { href = url; } };
  sandbox.document = {
    readyState: "complete",
    documentElement: { setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => attrs[k] ?? null },
    addEventListener() {},
    body: null,
  };
  vm.createContext(sandbox);
  if (!opts.noWorld) vm.runInContext(worldSrc, sandbox, { filename: "world.js" });
  vm.runInContext(deriveSrc, sandbox, { filename: "derive.js" });
  vm.runInContext(kitSrc, sandbox, { filename: "kit.js" });
  return { K: sandbox.Lab.kit, attrs, url: () => href };
}
{
  const { K, attrs, url } = loadKit("");
  eq("kit: default state home, theme dark, on <html>", [K.state(), K.theme(), attrs["data-state"], attrs["data-theme"]], ["home", "dark", "home", "dark"]);
  eq("kit: now() is the pinned 09:10", [K.iso(K.now()), K.fmtTime(K.now())], [TODAY, "09:10"]);
  eq("kit: today is Thursday 16 July 2026", [K.fmtLong(K.today()), K.fmtWeekday(K.today()), K.fmtDay(K.today())], ["Thursday 16 July 2026", "Thursday", "Thu 16 Jul"]);
  eq("kit: the wedding is Saturday 3 October 2026, 79 days away", [K.fmtLong("2026-10-03"), K.daysFromToday("2026-10-03"), K.daysBetween(TODAY, "2026-10-03"), K.relative("2026-10-03")], ["Saturday 3 October 2026", 79, 79, "in 79 days"]);
  eq("kit: weekdays of every big day agree with an independent count", W.projects.map((p) => K.fmtWeekday(p.date)), W.projects.map((p) => weekday(p.date)));
  eq("kit: fmtDay adds the year outside 2026, as derive.format.short does", [K.fmtDay("2027-04-17"), D.format.short("2027-04-17"), K.fmtDay("2026-10-03"), D.format.short("2026-10-03")], ["Sat 17 Apr 2027", "Sat 17 Apr 2027", "Sat 3 Oct", "Sat 3 Oct"]);
  eq("kit: short and month forms", [K.fmtShort("2026-10-03"), K.fmtMonth("2026-10-03"), K.fmtTime("14:00"), K.fmtTime("9:05")], ["3 Oct", "October 2026", "14:00", "09:05"]);
  eq("kit: relative words", [K.relative(TODAY), K.relative("2026-07-17"), K.relative("2026-07-14"), K.relative("2026-07-15", { past: "ago" }), K.relative("2026-07-13", { past: "ago" })], ["today", "tomorrow", "2 days late", "yesterday", "3 days ago"]);
  eq("kit: a missing date formats as nothing, never NaN", [K.fmtDay(null), K.fmtLong(undefined), K.iso(null), K.relative(null), K.fmtTime(null)], ["", "", "", "", ""]);
  eq("kit: plural", [K.plural(1, "task"), K.plural(8, "task"), K.plural(2, "person", "people")], ["1 task", "8 tasks", "2 people"]);
  eq("kit: the date helpers cross the clocks change without slipping a day", [K.daysBetween("2026-10-24", "2026-10-26"), K.daysBetween("2026-03-28", "2026-03-30")], [2, 2]);
  const heard = [];
  const off = K.onState((n, p) => heard.push([n, p]));
  K.setState("tasks");
  K.go("plan");
  off();
  K.setState("home");
  eq("kit: setState and go move data-state, the URL and listeners", [attrs["data-state"], new URL(url()).searchParams.get("state"), heard], ["home", "home", [["tasks", "home"], ["plan", "tasks"]]]);
  K.setTheme("light");
  eq("kit: setTheme writes data-theme and ?theme=", [attrs["data-theme"], new URL(url()).searchParams.get("theme")], ["light", "light"]);
  eq("kit: href keeps the theme and drops ?v=", K.href("tasks", { project: "mara-finn" }), "?state=tasks&theme=light&project=mara-finn");
  check("kit: every brief state id is listed", ["home", "tasks", "projects", "peek", "timeline", "calendar", "plan", "edit", "guest", "collapsed", "switcher", "account", "drawer"].every((s) => K.states.includes(s)), K.states);
}
{
  const a = loadKit("?state=plan&theme=light");
  const b = loadKit("?state=guest&v=light");
  const c = loadKit("?theme=sepia");
  eq("kit: ?state= and ?theme= are read before first paint", [a.attrs["data-state"], a.attrs["data-theme"]], ["plan", "light"]);
  eq("kit: ?v= is the gate's alias for the theme", [b.attrs["data-state"], b.attrs["data-theme"]], ["guest", "light"]);
  eq("kit: an unknown theme falls back to dark", c.attrs["data-theme"], "dark");
  const d = loadKit("", { noWorld: true });
  eq("kit: without world.js the clock is still the brief's", d.K.iso(d.K.now()) + " " + d.K.fmtTime(d.K.now()), "2026-07-16 09:10");
}
// The same date answers in time zones either side of Dublin: a calendar day never slips.
{
  const probe = `
    const vm = require("node:vm"); const fs = require("node:fs");
    const [w, k] = process.argv.slice(1);
    const s = { URL, URLSearchParams, setTimeout, matchMedia: () => ({ matches: false }), addEventListener() {} };
    s.window = s; s.location = { href: "file:///x.html", search: "" }; s.history = { replaceState() {}, pushState() {} };
    s.document = { readyState: "complete", documentElement: { setAttribute() {} }, addEventListener() {} };
    vm.createContext(s); vm.runInContext(fs.readFileSync(w, "utf8"), s); vm.runInContext(fs.readFileSync(k, "utf8"), s);
    const K = s.Lab.kit;
    console.log(JSON.stringify({ offset: new Date(2026, 6, 16).getTimezoneOffset(), out: [K.fmtLong(K.today()), K.fmtTime(K.now()), K.fmtDay("2026-10-03"), K.daysFromToday("2026-10-03"), K.daysBetween("2026-10-24", "2026-10-26"), K.fmtWeekday("2027-04-17")] }));`;
  const zones = ["UTC", "America/Los_Angeles", "Pacific/Kiritimati", "Europe/Dublin"];
  const results = zones.map((tz) => {
    const r = spawnSync(process.execPath, ["-e", probe, join(here, "world.js"), join(here, "kit.js")], { env: { ...process.env, TZ: tz }, encoding: "utf8" });
    try { return JSON.parse(r.stdout); } catch { return { error: (r.stderr || r.stdout).slice(0, 200) }; }
  });
  check("kit: the time-zone probe ran in four zones with four different offsets", results.every((r) => !r.error) && new Set(results.map((r) => r.offset)).size === 4, results);
  for (let i = 0; i < zones.length; i++) eq(`kit: dates read the same in ${zones[i]}`, results[i].out, ["Thursday 16 July 2026", "09:10", "Sat 3 Oct", 79, 2, "Saturday"]);
}

// ── README.md is the contract: every call it names exists, every export is named ─
function section(from, to) {
  const a = readme.indexOf(from);
  const b = to ? readme.indexOf(to, a + from.length) : readme.length;
  return a < 0 ? "" : readme.slice(a, b < 0 ? readme.length : b);
}
const named = (text) => new Set([...text.matchAll(/`(?:Lab\.\w+\.)?([a-zA-Z]+)(?:\(|`)/g)].map((m) => m[1]));
{
  const kitText = section("## Kit", "\n---");
  const kitNamed = named(kitText);
  const K = loadKit("").K;
  const kitMissing = Object.keys(K).filter((n) => !kitNamed.has(n));
  eq("README Kit section names every Lab.kit export", kitMissing, []);
  const deriveText = section("### `Lab.derive`", "### Invariants");
  const deriveNamed = named(deriveText);
  const deriveMissing = Object.keys(D).filter((n) => !deriveNamed.has(n));
  eq("README World section names every Lab.derive export", deriveMissing, []);
  // Calls named in the first cell of each table row (the "Call" column).
  const calls = (text) => text.split("\n").filter((l) => l.startsWith("| `")).flatMap((l) => [...l.split(/(?<!\\)\|/)[1].matchAll(/`([a-zA-Z]+)\(/g)].map((m) => m[1]));
  eq("every kit call the README names exists", [...new Set(calls(kitText))].filter((n) => typeof K[n] !== "function"), []);
  eq("every derive call the README names exists", [...new Set(calls(deriveText))].filter((n) => typeof D[n] !== "function"), []);
  check("README has a Master 4 section", /^## Master 4/m.test(readme));
  check("README has a Gate section", /^## Gate/m.test(readme));
}

// ── Result ──────────────────────────────────────────────────────────────────
const summary = {
  today: `${weekday(TODAY)} ${TODAY} ${W.today.slice(11)}`,
  hero: `${D.countdown("mara-finn").days} days · ${D.boardProgress("mara-finn").label}`,
  sentence: D.homeSentence(),
  kpis: Object.fromEntries(Object.entries(k).map(([key, v]) => [key, `${v.value} (${v.changeLabel}) [${v.trend.join(",")}]`])),
  sidebar: sc,
  needsALook: look.length,
  activityDays: act.length,
};
if (failures.length) {
  console.error(`check-world: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error(`  x ${f}`);
  process.exit(1);
}
console.log(`check-world: all ${passed} checks passed`);
console.log(JSON.stringify(summary, null, 2));
