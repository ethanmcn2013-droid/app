/** Calendar days as the venue means them: always Irish, always `YYYY-MM-DD`. */
const DAY = 86_400_000;
const irish = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" });
export const irishDay = (at: number) => irish.format(at);
export const plus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

const onYear = (joined: string, year: number) => {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${joined.slice(5) === "02-29" && !leap ? "02-28" : joined.slice(5)}`;
};
/** The allowance year starts on the day the venue joined and renews on each anniversary. */
export function allowanceYear(joined: string, today: string): { start: string; end: string; renews: string } {
  let year = Math.max(+joined.slice(0, 4), +today.slice(0, 4));
  if (year > +joined.slice(0, 4) && onYear(joined, year) > today) year -= 1;
  const renews = onYear(joined, year + 1);
  return { start: onYear(joined, year), end: plus(renews, -1), renews };
}
