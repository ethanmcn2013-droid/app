import { TODAY } from "./live";

/** Days are always `YYYY-MM-DD`, and read as the venue would say them. */
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const between = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86_400_000);
const forms = new Map<string, Intl.DateTimeFormat>();
export function show(
  d: string,
  o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" },
): string {
  const key = JSON.stringify(o);
  let form = forms.get(key);
  if (!form) forms.set(key, (form = new Intl.DateTimeFormat("en-IE", { ...o, timeZone: "UTC" })));
  return form.format(ms(d)).replace(/ /g, "\u00a0");
}
export const short = (d: string) => show(d, { day: "numeric", month: "short" });
export const weekday = (d: string) => show(d, { weekday: "long" });
/** 0 for Monday to 6 for Sunday, as the year map is ruled. */
export const rowOf = (d: string) => (new Date(ms(d)).getUTCDay() + 6) % 7;
/** The last time somebody was here, or something happened. */
export const seen = (d: string) => {
  if (!d) return "Not yet";
  const n = between(d, TODAY);
  return n < 1 ? "Today" : n === 1 ? "Yesterday" : n < 14 ? `${n} days ago` : short(d);
};
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
