/* Shared plumbing for the three directions. No design lives here.
 *
 * The contract with the toolchain is one URL parameter: ?state=<name>. Each
 * direction sets it on <body data-state> and renders that state from the
 * fixture. ?nav=1 shows a small state switcher for a person reviewing by hand;
 * frames are always shot without it.
 */
(function () {
  const F = window.VC_FIXTURE;
  const STATES = ["home", "give", "given", "plan", "first", "loading", "due", "unavailable", "viewer", "team"];
  const q = new URLSearchParams(location.search);
  const state = STATES.includes(q.get("state")) ? q.get("state") : "home";
  const now = new Date(F.now);

  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MON = MONTHS.map((m) => m.slice(0, 3));
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  /* A wedding date is a calendar day (YYYY-MM-DD), so it is read as UTC and
     never shifted by a time zone. Instants are read in Irish time. */
  const day = (iso) => {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return { y, m: m - 1, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
  };
  const dublin = (iso) => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Dublin", year: "numeric", month: "numeric", day: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
    }).formatToParts(new Date(iso));
    const get = (t) => parts.find((p) => p.type === t)?.value;
    return { y: +get("year"), m: +get("month") - 1, d: +get("day"), hh: get("hour"), mm: get("minute") };
  };
  const today = dublin(F.now);

  const VC = {
    F, STATES, state, now, today, MONTHS, MON, DAYS,

    /** "19 September 2027" */
    longDate(iso) { const t = day(iso); return `${t.d} ${MONTHS[t.m]} ${t.y}`; },
    /** "19 Sep 2027", or "19 Sep" when the year is this one. */
    shortDate(iso, { year = "auto" } = {}) {
      const t = day(iso);
      const showYear = year === "always" || (year === "auto" && t.y !== today.y);
      return `${t.d} ${MON[t.m]}${showYear ? " " + t.y : ""}`;
    },
    /** "Saturday 19 September 2027" */
    fullDate(iso) { const t = day(iso); return `${DAYS[t.wd]} ${t.d} ${MONTHS[t.m]} ${t.y}`; },
    /** For instants: "today, 09:58", "yesterday, 16:20", "6 Apr", "26 Mar". */
    when(iso, { time = true } = {}) {
      const t = dublin(iso);
      const a = Date.UTC(today.y, today.m, today.d), b = Date.UTC(t.y, t.m, t.d);
      const diff = Math.round((a - b) / 86400000);
      const clock = `${t.hh}:${t.mm}`;
      if (diff === 0) return time ? `today, ${clock}` : "today";
      if (diff === 1) return time ? `yesterday, ${clock}` : "yesterday";
      return `${t.d} ${MON[t.m]}${t.y !== today.y ? " " + t.y : ""}`;
    },
    clock(iso) { const t = dublin(iso); return `${t.hh}:${t.mm}`; },
    /** Whole minutes from the pinned now until an instant; 0 when it has passed. */
    minutesUntil(iso) { return Math.max(0, Math.ceil((new Date(iso) - now) / 60000)); },
    /** Whole days from the pinned today to a wedding date (negative once past). */
    daysUntil(iso) {
      const t = day(iso);
      return Math.round((Date.UTC(t.y, t.m, t.d) - Date.UTC(today.y, today.m, today.d)) / 86400000);
    },
    day,

    plan(id) { return F.plans.find((p) => p.id === id); },
    redeemLink(plan) { return `app.signalstudio.ie/redeem/${plan.code}`; },
    /** Escape fixture text before it goes into innerHTML. */
    esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
  };

  document.documentElement.dataset.state = state;
  document.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.state = state;
    if (q.get("nav") === "1") {
      const nav = document.createElement("nav");
      nav.setAttribute("aria-label", "Lab states");
      nav.style.cssText = "position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:999;display:flex;gap:2px;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 24px);padding:4px;border-radius:999px;background:#141414;box-shadow:0 8px 28px rgba(20,20,20,.25);font:400 12px/1 Geist,system-ui,sans-serif";
      nav.innerHTML = STATES.map((s) => `<a href="?state=${s}&nav=1" style="padding:7px 10px;border-radius:999px;color:${s === state ? "#141414" : "#fff"};background:${s === state ? "#fff" : "transparent"}">${s}</a>`).join("");
      document.body.appendChild(nav);
    }
  });

  window.VC = VC;
})();
