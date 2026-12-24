import { coupleTitle, type Couple } from "@/lib/wedding/couple";
import { mealLabel, occupants, type Person, type Plan } from "./seating-model";

/**
 * Seating's three downloads (19 Dec 2026): the caterer's and the venue's
 * spreadsheets, and the guest sign as a page to print. Made in the browser
 * from the plan on screen, with no new dependency: a spreadsheet opens in
 * Excel or Numbers, and the sign prints, or saves as a PDF, from any browser.
 * Never contact details or private notes: a Person carries none.
 */

const cell = (value: string | number): string => {
  const text = String(value);
  // A leading = + - @ would run as a formula in a spreadsheet; a quote keeps it text.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (rows: readonly (readonly (string | number)[])[]): string => `\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

export function save(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A name as part of a file's name: "aunt-mary". Empty when it has no letters. */
export const fileWords = (name: string): string => name.toLowerCase().normalize("NFKD").replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
export const slug = (couple: Couple): string => fileWords(couple.names?.join(" ") ?? coupleTitle(couple)) || "wedding";

/** The couple's one line at their table: they are printed once, together. */
export const coupleOnSign = ({ names }: Couple): string => names?.join(" & ") ?? "The couple";

export function downloadCaterer(plan: Plan, people: Map<string, Person>, couple: Couple) {
  const rows: (string | number)[][] = [["Table", "Table name", "Guest", "Meal", "Dietary need", "Child"]];
  for (const table of plan.tables) {
    for (const id of occupants(plan, table.id)) {
      const p = people.get(id);
      if (!p) continue;
      rows.push([table.number, table.name, p.full, p.couple ? "" : mealLabel(p.meal), p.dietary ?? "", p.isChild ? "Yes" : ""]);
    }
  }
  save(`${slug(couple)}-caterer.csv`, "text/csv;charset=utf-8", csv(rows));
}

export function downloadVenue(plan: Plan, people: Map<string, Person>, couple: Couple, basis: string) {
  const rows: (string | number)[][] = [[basis], [], ["Table", "Table name", "Shape", "Places", "Seated", "Children", "Needs"]];
  for (const table of plan.tables) {
    const persons = occupants(plan, table.id).map((id) => people.get(id)).filter((p): p is Person => Boolean(p));
    const needs = persons.map((p) => (p.need ? `${p.first}: ${p.need}` : null)).filter(Boolean).join("; ");
    rows.push([table.number, table.name, table.shape === "long" ? (table.oneSide ? "Long, one side" : "Long") : "Round", table.places, persons.length, persons.filter((p) => p.isChild).length, needs]);
  }
  save(`${slug(couple)}-venue.csv`, "text/csv;charset=utf-8", csv(rows));
}

export const esc = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The guest sign: every table and who sits there, by first and last name, on one page to print. */
export function downloadSign(plan: Plan, people: Map<string, Person>, couple: Couple, when: string, leaveOff: boolean) {
  const tables = plan.tables.map((table) => {
    const persons = occupants(plan, table.id).map((id) => people.get(id)).filter((p): p is Person => Boolean(p));
    const lines = [...(persons.some((p) => p.couple) ? [coupleOnSign(couple)] : []), ...persons.filter((p) => !p.couple && !(leaveOff && p.waiting)).map((p) => p.full)];
    return `<section><h2>${esc(table.name)}</h2><ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul></section>`;
  }).join("");
  const heading = couple.names ? couple.names.map(esc).join(" <i>&amp;</i> ") : esc(coupleTitle(couple));
  const html = `<!doctype html><html lang="en-IE"><head><meta charset="utf-8"><title>${esc(`${coupleTitle(couple)}: table plan`)}</title>
<style>
@page { size: A2 portrait; margin: 18mm; }
* { box-sizing: border-box; }
body { margin: 0; padding: 48px; background: #fbf8f1; color: #30332c; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; }
header { text-align: center; margin-bottom: 40px; }
header p { margin: 0; font: 600 13px/18px system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #666b5a; }
h1 { margin: 12px 0 8px; font-size: 56px; line-height: 1.05; font-weight: 400; }
h1 i { color: #6f7a55; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 28px 32px; }
section { break-inside: avoid; text-align: center; }
h2 { margin: 0 0 8px; padding-bottom: 8px; border-bottom: 1px solid #cdd3c0; font-size: 22px; font-weight: 400; }
ul { margin: 0; padding: 0; list-style: none; font-size: 16px; line-height: 1.6; }
</style></head><body><header><p>Please find your seat</p><h1>${heading}</h1>${when ? `<p>${esc(when)}</p>` : ""}</header><main>${tables}</main></body></html>`;
  save(`${slug(couple)}-table-plan.html`, "text/html;charset=utf-8", html);
}

