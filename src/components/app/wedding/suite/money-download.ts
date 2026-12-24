import type { Couple } from "@/lib/wedding/couple";
import { esc, fileWords, save, slug } from "./seating-downloads";
import ui from "./suite.module.css";
import m from "./money.module.css";

/**
 * Money's one page as a file (24 Dec 2026): it opens in any browser to print
 * or save as a PDF, the same as Seating's sign.
 *
 * It is a copy of the page on screen, not a second page built from the
 * figures. So a contributor's file says what their page says and no more:
 * their own part, one total for everyone else, and nobody's money called late.
 */
export function downloadStatement(page: HTMLElement, title: string, couple: Couple, reader: string | null) {
  const copy = page.cloneNode(true) as HTMLElement;
  // The app's own ids stay in the app. The leaves keep the marks that place them.
  for (const node of [copy, ...copy.querySelectorAll("*")]) {
    for (const { name } of [...node.attributes]) if (name.startsWith("data-") && name !== "data-sprig" && name !== "data-corner") node.removeAttribute(name);
  }
  const html = `<!doctype html><html lang="en-IE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>${STYLES}</style></head><body>${copy.outerHTML}</body></html>`;
  // The name says whose page it is: the couple's own shows what everyone is giving.
  save(`${slug(couple)}-money${reader === null ? "" : `-for-${fileWords(reader) || "family"}`}.html`, "text/html;charset=utf-8", html);
}

/**
 * The page as it looks on screen, then set for A4: one sheet, even with three
 * dates to come and five people helping. A longer one breaks between sections.
 */
const STYLES = `
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
:root { color-scheme: light; }
body { padding: 32px 16px; background: #f3f5ef; color: #30332c; font-family: system-ui, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
article { position: relative; overflow: hidden; max-width: 620px; margin: 0 auto; padding: 76px 56px 150px; border: 1px solid #e2e6d9; border-radius: 4px; background: #fff; font-size: 16.5px; line-height: 1.4; font-variant-numeric: tabular-nums lining-nums; }
article > :not([data-sprig]) { position: relative; }
[data-sprig] { position: absolute; width: 214px; height: 214px; }
[data-corner="top"] { top: 0; right: 0; }
[data-corner="foot"] { bottom: 0; left: 0; width: 184px; height: 184px; transform: rotate(180deg); }
.${ui.srOnly} { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.${m.stHead}, .${m.stClose}, .${m.stFootnote} { text-align: center; }
.${m.stTitle}, .${m.stWhen}, .${m.stAsOf}, .${m.stPrepared}, .${m.stTable}, .${m.stNext}, .${m.stClose}, .${m.stFootnote} { font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif; }
.${m.stEyebrow}, .${m.stLabel} { font-size: 11.5px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: #666b5a; }
.${m.stTitle} { margin-top: 12px; font-size: 42px; line-height: 1.05; letter-spacing: -.01em; }
.${m.stTitle} i { color: #6f7a55; }
.${m.stSign} i { color: #586243; }
.${m.stRule} { display: block; width: 44px; height: 1px; margin: 18px auto 16px; background: #6f7a55; }
.${m.stWhen} { font-size: 19px; line-height: 1.3; }
.${m.stAsOf}, .${m.stSub}, .${m.stNext} { font-size: 14px; font-style: italic; color: #666b5a; }
.${m.stAsOf} { margin-top: 4px; }
.${m.stPrepared} { margin-top: 12px; font-size: 15.5px; color: #474b40; }
.${m.stSection} { margin-top: 34px; break-inside: avoid; }
.${m.stLabel} { padding-bottom: 9px; border-bottom: 1px solid #6f7a55; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 0; font-weight: 400; text-align: left; vertical-align: baseline; }
tbody tr + tr { border-top: 1px solid #e2e6d9; }
.${m.stNum}.${m.stNum} { padding-left: 16px; text-align: right; white-space: nowrap; }
.${m.stNum} em { font-size: .88em; color: #666b5a; }
.${m.stLead} .${m.stNum} { font-size: 18px; }
tbody tr.${m.stPart} { border-top: 0; font-size: 15px; color: #474b40; }
.${m.stPart} th, .${m.stPart} td { padding-top: 0; padding-bottom: 7px; }
.${m.stPart} th { padding-left: 18px; }
.${m.stSub} { display: block; margin-top: 1px; }
.${m.stNext} { margin-top: 6px; padding: 10px 0 2px; border-top: 1px solid #e2e6d9; }
.${m.stDates} th, .${m.stDates} td, .${m.stWho} th, .${m.stWho} td { padding: 8px 0; font-size: 15.5px; }
.${m.stDates} tbody tr + tr { border-top: 0; }
.${m.stDay}.${m.stDay} { width: 31%; padding-right: 12px; color: #474b40; white-space: nowrap; }
.${m.stWho} thead th { padding: 12px 0 0; font-size: 14px; font-style: italic; color: #666b5a; }
.${m.stWho} .${m.stNum} { width: 22%; }
.${m.stWho} tfoot tr { border-top: 1px solid #30332c; }
.${m.stClose} { margin-top: 30px; break-inside: avoid; }
.${m.stClose} .${m.stRule} { margin: 0 auto 22px; }
.${m.stSentence} { max-width: 400px; margin: 0 auto; font-size: 20px; font-style: italic; text-wrap: balance; }
.${m.stThanks} { margin-top: 14px; font-size: 17px; color: #474b40; }
.${m.stSign} { margin-top: 16px; font-size: 22px; line-height: 1.2; }
.${m.stFootnote} { margin-top: 26px; font-size: 13px; font-style: italic; color: #666b5a; }
@media screen and (max-width: 640px) {
  body { padding: 0; }
  article { padding: 100px 24px 116px; border: 0; border-radius: 0; font-size: 15.5px; }
  [data-sprig] { width: 124px; height: 124px; }
  [data-corner="foot"] { width: 112px; height: 112px; }
  .${m.stTitle} { font-size: 36px; }
}
@media print {
  body { padding: 0; background: none; }
  article { max-width: none; min-height: calc(min(100vh, 297mm) / .8); padding: 54px 100px; border: 0; border-radius: 0; zoom: .8; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .${m.stEyebrow}, .${m.stLabel} { font-size: 12.5px; }
  .${m.stSection} { margin-top: 24px; }
  th, td { padding: 8px 0; }
  .${m.stPart} th, .${m.stPart} td { padding-bottom: 5px; }
  .${m.stNext} { padding-top: 8px; }
  .${m.stDates} th, .${m.stDates} td, .${m.stWho} th, .${m.stWho} td { padding: 5px 0; }
  .${m.stWho} thead th { padding-top: 8px; }
  .${m.stClose} { margin-top: 22px; }
  .${m.stClose} .${m.stRule} { margin-bottom: 18px; }
  .${m.stFootnote} { margin-top: 18px; break-before: avoid; }
}
`;
