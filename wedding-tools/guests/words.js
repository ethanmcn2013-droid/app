/* ===== how a name, a date and a number are written on the screen =====
   Every digit on the screen is one of two things: a count, which comes from facts(S) through num(), or something inside data-raw,
   which is what a person typed, a date or a time. The checks look for a digit that is neither. */
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* a count, with its word if there is one: num(S, "yes"), num(S, "households", "household"), num(S, "children", "child", "children") */
const num = (S, k, one = "", more = one && one + "s") => {
  const n = facts(S)[k]; if (n === undefined) throw new Error("facts() has no " + k);
  return `<b data-n="${esc(k)}" data-swap="n-${esc(k)}">${n}</b>${one ? "\u00a0" + esc(n === 1 ? one : more) : ""}`;
};
/* what somebody typed. bdi keeps an Arabic name where it belongs in an English line */
const nm = (t) => `<bdi data-raw>${esc(t)}</bdi>`;
/* a sentence from changes.js or next.js, with the names, the dates and the counts in it marked the same way */
const words = (t) => esc(t).replace(/\u2068([^\u2069]*)\u2069/g, "<bdi data-raw>$1</bdi>").replace(/\u2066([^=\u2069]*)=([^\u2069]*)\u2069/g, '<b data-n="$1" data-swap="n-$1">$2</b>');
const raw = (t) => `<span data-raw>${esc(t)}</span>`;
const onDay = (S, iso) => raw(dayText(iso, yearOf(S)));
const longDay = (S, iso) => raw(`${weekday(iso)} ${dayText(iso, yearOf(S))}`);
/* "" while nobody knows the day */
const toGo = (S) => !S.day ? "" : isOver(S) ? "Married" : S.today === S.day ? "Today" : daysTo(S.today, S.day) === 1 ? "Tomorrow" : `${num(S, "toGo", "day")} to go`;
