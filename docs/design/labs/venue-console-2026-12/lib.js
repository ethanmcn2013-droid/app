/* The master's rules and arithmetic. No design lives here, and no DOM.
 *
 * Everything the master says in numbers comes through this file, so a count
 * on Home, the same count on Plans and the same count on Account are one
 * calculation. It reads the fixture and the pinned clock and nothing else: no
 * URL, no storage, no network. The master (and the Design Console, which
 * compiles the master) own state and rendering.
 *
 * The rules mirror `src/lib/venue-console/model.ts` on `feat/venue-console`.
 * Where a rule is a founder decision still open, it is marked ASSUMED.
 */
(function () {
  const F = window.VC_FIXTURE;

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const DAY = DAYS.map((d) => d.slice(0, 3));

  /* A calendar day (YYYY-MM-DD) is read as UTC and never shifted by a time
     zone. Instants are read in Irish time. */
  const day = (iso) => {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return { y, m: m - 1, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
  };
  const stamp = (t) => Date.UTC(t.y, t.m, t.d);
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const dublin = (instant) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Dublin", year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(new Date(instant));
    const get = (t) => parts.find((p) => p.type === t)?.value;
    return { y: +get("year"), m: +get("month") - 1, d: +get("day"), hh: get("hour"), mm: get("minute") };
  };
  const now = new Date(F.now);
  const today = dublin(F.now);
  const todayIso = iso(stamp(today));
  /** The calendar day an instant or a day string falls on, in Irish time. */
  const dayOf = (value) => (value.length <= 10 ? value : iso(stamp(dublin(value))));
  const addDays = (isoDay, n) => iso(stamp(day(isoDay)) + n * 86400000);
  const daysBetween = (a, b) => Math.round((stamp(day(b)) - stamp(day(a))) / 86400000);

  /* ── The plan's length ─────────────────────────────────────────────
     A couple's plan runs for 548 days from the day they start, or until 90
     days after the wedding, whichever is later. The console computes that
     only from what the venue already knows: the start day and the date the
     venue itself entered. A couple who enters a later date of their own gets
     longer, and the console is never told, which is why every sentence built
     on this says "at least". */
  const TERM_DAYS = 548;
  const AFTER_WEDDING_DAYS = 90;
  /* Off, and it stays off until the founder approves ADR-009 section 5. Today
     the only true rule is 548 days from the day a couple starts: a wedding
     date changes nothing, so no screen may say or imply that it does. */
  const WEDDING_SETS_TERM = false;

  function wholeMonths(fromIso, toIso) {
    const a = day(fromIso), b = day(toIso);
    return (b.y - a.y) * 12 + (b.m - a.m) - (b.d < a.d ? 1 : 0);
  }

  /** null until a couple starts. */
  function term(plan) {
    if (plan.state !== "redeemed" || !plan.redeemed) return null;
    const byStart = addDays(plan.redeemed, TERM_DAYS);
    const byWedding = WEDDING_SETS_TERM && plan.weddingDate ? addDays(plan.weddingDate, AFTER_WEDDING_DAYS) : null;
    const weddingSets = byWedding !== null && byWedding > byStart;
    const end = weddingSets ? byWedding : byStart;
    const daysLeft = daysBetween(todayIso, end);
    const total = daysBetween(plan.redeemed, end);
    return {
      start: plan.redeemed,
      end,
      basis: weddingSets ? "wedding" : "start",
      daysLeft,
      monthsLeft: wholeMonths(todayIso, end),
      elapsed: Math.min(1, Math.max(0, daysBetween(plan.redeemed, todayIso) / total)),
      left: leftWords(daysLeft, wholeMonths(todayIso, end)),
    };
  }
  /** "16 months left", "7 weeks left", "9 days left", "Ends today". */
  function leftWords(daysLeft, months) {
    if (daysLeft < 0) return "Ended";
    if (daysLeft === 0) return "Ends today";
    if (months >= 2) return `${months} months left`;
    if (daysLeft >= 14) return `${Math.floor(daysLeft / 7)} weeks left`;
    return `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
  }

  /* ── Counts ───────────────────────────────────────────────────────
     One calculation, used everywhere. */
  function counts() {
    const plans = F.plans;
    const is = (s) => (p) => p.state === s;
    const withdrawn = plans.filter(is("withdrawn"));
    const started = plans.filter(is("redeemed"));
    const failed = plans.filter(is("send_failed"));
    const ready = plans.filter(is("ready"));
    const sent = plans.filter(is("sent"));
    const year = F.venue.allowanceYear;
    const inYear = (p) => !year || (dayOf(p.made) >= year.start && dayOf(p.made) < year.renews);
    /* ASSUMED: a plan withdrawn before the couple started goes back on the
       shelf. A started plan always counts. */
    const counted = plans.filter((p) => inYear(p) && !(p.state === "withdrawn" && F.venue.withdrawnUnstartedReturns));
    const allowance = shownAllowance(F.venue.allowance);
    const monthStart = iso(Date.UTC(today.y, today.m, 1));
    return {
      made: plans.length,
      given: counted.length,
      started: started.length,
      waiting: failed.length + ready.length + sent.length,
      failed: failed.length,
      ready: ready.length,
      sent: sent.length,
      withdrawn: withdrawn.length,
      thisMonth: plans.filter((p) => dayOf(p.made) >= monthStart && p.state !== "withdrawn").length,
      allowance,
      left: allowance === null ? null : Math.max(0, allowance - counted.length),
    };
  }
  /** The allowance appears only when it is a number. */
  function shownAllowance(value) {
    return Number.isInteger(value) && value > 0 ? value : null;
  }

  /* ── Suppression ──────────────────────────────────────────────────
     A count of couples under 3 is not shown. A rate out of fewer than 5 is
     not shown. `null` means "withheld", and the master must say so in words
     rather than print a zero or a dash. */
  const MIN_COUPLES = 3;
  const MIN_RATE_BASE = 5;
  const showCount = (n) => (n >= MIN_COUPLES ? n : null);
  function rate(numerator, denominator) {
    if (denominator < MIN_RATE_BASE || numerator < MIN_COUPLES || denominator - numerator < 0) return null;
    return { numerator, denominator, percent: Math.round((numerator / denominator) * 100) };
  }

  /** How plans were given, and how many of each have started. */
  function byDelivery() {
    const live = F.plans.filter((p) => p.state !== "withdrawn");
    const of = (how) => {
      const given = live.filter((p) => p.delivery === how);
      const started = given.filter((p) => p.state === "redeemed").length;
      return { given: given.length, started, rate: rate(started, given.length) };
    };
    return { email: of("email"), code: of("code") };
  }
  /** Whole days from a plan being made to the couple starting, as a median. */
  function typicalDaysToStart() {
    const days = F.plans.filter((p) => p.state === "redeemed")
      .map((p) => daysBetween(dayOf(p.made), p.redeemed)).sort((a, b) => a - b);
    if (days.length < MIN_COUPLES) return null;
    const mid = days.length / 2;
    return Math.ceil(days.length % 2 ? days[Math.floor(mid)] : (days[mid - 1] + days[mid]) / 2);
  }

  /** Started, by the way each plan reached its couple, with complementary
   *  suppression: when one route's rate is withheld and the totals are on
   *  the same page, the other route's rate would give it away, so both are
   *  withheld. A route with nothing given leaves nothing to work out. */
  function startedSplit(dv) {
    const d = dv || byDelivery();
    const both = d.email.given > 0 && d.code.given > 0;
    const withheld = both ? !(d.email.rate && d.code.rate) : !(d.email.rate || d.code.rate);
    return { withheld, email: withheld ? null : d.email.rate, code: withheld ? null : d.code.rate };
  }
  /** Whole days since the venue gave a plan: 0 on the day it was given. */
  const daysWaiting = (plan) => Math.max(0, daysBetween(dayOf(plan.made), todayIso));
  /** "Given today", "1 day waiting", "43 days waiting". */
  function waitWords(plan) {
    const n = daysWaiting(plan);
    return n === 0 ? "Given today" : n === 1 ? "1 day waiting" : `${n} days waiting`;
  }
  /** Plans given in each week of the allowance year so far, Monday first.
   *  What the venue did, so never withheld. Withdrawn plans are not counted. */
  function weeklyGifts() {
    const year = F.venue.allowanceYear;
    if (!year) return [];
    const out = [];
    for (let start = year.start; start <= todayIso; start = addDays(start, 7)) {
      const end = addDays(start, 7);
      out.push({
        start,
        partial: end > addDays(todayIso, 1),
        n: F.plans.filter((p) => p.state !== "withdrawn" && dayOf(p.made) >= start && dayOf(p.made) < end).length,
      });
    }
    return out;
  }

  /* ── Order ────────────────────────────────────────────────────────
     Who has not started sits above who has. Among those waiting: what could
     not be delivered first, then the soonest wedding, then no date. */
  function waitingOrder(plans) {
    const rank = (p) => (p.state === "send_failed" ? 0 : 1);
    return [...plans].sort((a, b) =>
      rank(a) - rank(b) ||
      (a.weddingDate ?? "9999").localeCompare(b.weddingDate ?? "9999") ||
      b.made.localeCompare(a.made));
  }
  const waiting = () => waitingOrder(F.plans.filter((p) => ["send_failed", "ready", "sent"].includes(p.state)));
  const started = () => F.plans.filter((p) => p.state === "redeemed").sort((a, b) => b.redeemed.localeCompare(a.redeemed));
  const withdrawn = () => F.plans.filter((p) => p.state === "withdrawn");

  /* ── Roles ────────────────────────────────────────────────────────
     Owner: people, the account, everything. Coordinator: gives and manages
     plans. Viewer: totals only, and never a list of couples, because a list
     of couples is not a total. None of these can read inside a plan. */
  const CAN = {
    owner: ["plans.view", "plans.issue", "plans.resend", "plans.withdraw", "plans.handover", "totals.view", "staff.manage", "billing.manage", "record.view"],
    coordinator: ["plans.view", "plans.issue", "plans.resend", "plans.withdraw", "plans.handover", "totals.view"],
    viewer: ["totals.view"],
  };
  const can = (role, action) => CAN[role]?.includes(action) ?? false;
  const ROLE_WORDS = {
    owner: { name: "Owner", does: "Everything a coordinator can do, and manages people and the account." },
    coordinator: { name: "Coordinator", does: "Gives plans to couples and looks after them." },
    viewer: { name: "Viewer", does: "Sees totals only. No couples, no plans." },
  };

  /* ── The states the master answers, in the order a person meets them ── */
  const STATES = [
    ["home", "Home"],
    ["give", "Giving a plan"],
    ["noemail", "Giving, email not set up"],
    ["given", "A plan just made"],
    ["plans", "All plans"],
    ["plan", "One plan, waiting"],
    ["started", "One plan, started"],
    ["insights", "Insights"],
    ["team", "Team"],
    ["account", "Account"],
    ["first", "First visit"],
    ["loading", "Loading"],
    ["due", "Payment due"],
    ["cancelled", "Cancelled"],
    ["unavailable", "Giving unavailable"],
    ["viewer", "A viewer"],
  ];

  window.VC = {
    F, now, today, todayIso, MONTHS, MON, DAYS, DAY, STATES,
    TERM_DAYS, AFTER_WEDDING_DAYS, WEDDING_SETS_TERM, MIN_COUPLES, MIN_RATE_BASE,
    day, dayOf, addDays, daysBetween, wholeMonths,

    /** "19 September 2027" */
    longDate(v) { const t = day(v); return `${t.d} ${MONTHS[t.m]} ${t.y}`; },
    /** "19 Sep 2027", or "19 Sep" when the year is this one. */
    shortDate(v, { year = "auto" } = {}) {
      const t = day(v);
      const showYear = year === "always" || (year === "auto" && t.y !== today.y);
      return `${t.d} ${MON[t.m]}${showYear ? " " + t.y : ""}`;
    },
    /** "Saturday 19 September 2027" */
    fullDate(v) { const t = day(v); return `${DAYS[t.wd]} ${t.d} ${MONTHS[t.m]} ${t.y}`; },
    /** For instants: "today, 09:58", "yesterday, 16:20", "6 Apr". */
    when(instant, { time = true } = {}) {
      const dayOnly = instant.length <= 10;
      const t = dayOnly ? day(instant) : dublin(instant);
      const diff = Math.round((stamp(today) - stamp(t)) / 86400000);
      const clock = dayOnly ? "" : `${t.hh}:${t.mm}`;
      if (diff === 0) return time && clock ? `today, ${clock}` : "today";
      if (diff === 1) return time && clock ? `yesterday, ${clock}` : "yesterday";
      return `${t.d} ${MON[t.m]}${t.y !== today.y ? " " + t.y : ""}`;
    },
    clock(instant) { const t = dublin(instant); return `${t.hh}:${t.mm}`; },
    /** Whole minutes from the pinned now until an instant; 0 once passed. */
    minutesUntil(instant) { return Math.max(0, Math.ceil((new Date(instant) - now) / 60000)); },
    /** Whole days from the pinned today to a calendar day. */
    daysUntil(v) { return daysBetween(todayIso, v); },

    plan(id) { return F.plans.find((p) => p.id === id); },
    redeemLink(plan) { return `app.signalstudio.ie/redeem/${plan.code}`; },
    term, leftWords, counts, shownAllowance, showCount, rate, byDelivery, typicalDaysToStart,
    startedSplit, daysWaiting, waitWords, weeklyGifts,
    waiting, started, withdrawn, waitingOrder,
    can, ROLE_WORDS,
    /** Escape fixture text before it goes into innerHTML. */
    esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
  };
})();
