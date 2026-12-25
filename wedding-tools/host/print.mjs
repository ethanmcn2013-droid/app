/* ===== on paper =====
   With Ctrl or ⌘ and P Seating prints its document and nothing else: it hangs the pages into its body at their true size and hides the rest. In the app that body is a box in the middle of a page, and paper would end at its edge.
   So as long as the browser prints, the pages stand at the end of the app's own page, in a root of their own with the same styles, and the app is hidden.
   A rule about the paper itself (@page) only counts in the document, so it goes there. */

/** What the window calls once the tools have heard that printing begins, and that it is over. */
export const onPaper = (page, root) => {
  let paper = null, rules = null; const el = (name) => page.createElement(name);
  const over = () => { paper?.remove(); rules?.remove(); paper = rules = null; };
  const begin = () => {
    over(); const sheet = root.getElementById("printout"); if (!sheet) return;
    const own = sheet.querySelector("style"), html = root.querySelector("wt-html").cloneNode(false), body = el("wt-body"); own?.remove(); body.append(sheet); html.append(body);
    paper = el("div"); paper.dataset.weddingPaper = ""; paper.attachShadow({ mode: "open" }).append(...[...root.querySelectorAll("style")].map((s) => s.cloneNode(true)), html);
    rules = el("style"); rules.textContent = `${own?.textContent || ""}\n@media print{html,body{display:block!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important}body>:not([data-wedding-paper]){display:none!important}}\n@media screen{[data-wedding-paper]{display:none}}`;
    page.head.append(rules); (page.head.parentElement?.querySelector(":scope > body") || page.body).append(paper); // in the demo's page `document.body` is the tools' own, and paper in there would be hidden with them: it printed an empty sheet
  };
  return { beforeprint: begin, afterprint: over };
};
