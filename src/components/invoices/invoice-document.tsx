"use client";

import { useLayoutEffect, useRef } from "react";
import { MARK, sheetParts } from "@/lib/invoices/document";
import type { Invoice } from "@/lib/invoices/model";

/**
 * The invoice as real A4 pages on desktop and in print, or one continuous
 * sheet on a phone. Pages are measured, as in the prototype: rows flow on,
 * the table header repeats, the totals never stand alone, and every page
 * carries the legal footer and "Page n of N".
 */
export function InvoiceDocument({ invoice, hosted = false, onLaidOut }: { invoice: Invoice; hosted?: boolean; onLaidOut?: (pages: number) => void }) {
  const host = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const phone = matchMedia("screen and (max-width:860px)");
    const print = matchMedia("print");
    const draw = () => {
      el.innerHTML = "";
      const P = sheetParts(invoice, { hosted: hosted && !print.matches });
      const doc = document.createElement("div");
      doc.className = "doc";
      el.appendChild(doc);
      if (phone.matches && !print.matches) {
        doc.dataset.pages = "0";
        doc.innerHTML = `<article class="sheet flow${P.owes ? " has-pay" : ""}" aria-label="${P.docName} ${P.number}">${P.top}${P.head}${P.facts}${P.parties}${P.tableOpen(1)}${P.rows.join("")}${P.tableClose}${P.settle}${P.foot("")}</article>`;
        onLaidOut?.(0);
        return;
      }
      const pages: HTMLElement[] = [];
      let body!: HTMLElement, tbody!: HTMLTableSectionElement;
      const newPage = () => {
        const a = document.createElement("article");
        a.className = "sheet page" + (P.owes ? " has-pay" : "");
        a.innerHTML = `<div class="pbody"></div>${P.foot("Page 1 of 1")}`;
        doc.appendChild(a);
        pages.push(a);
        body = a.firstElementChild as HTMLElement;
        if (pages.length > 1) body.insertAdjacentHTML("beforeend", `<header class="s-cont"><div class="lock">${MARK(16)}Signal Studio</div><span class="lab">Continued from page ${pages.length - 1}</span></header>`);
      };
      const newTable = () => {
        body.insertAdjacentHTML("beforeend", P.tableOpen(pages.length) + P.tableClose);
        tbody = (body.lastElementChild as HTMLTableElement).tBodies[0];
      };
      const over = () => body.scrollHeight > body.clientHeight + 1;
      newPage();
      body.insertAdjacentHTML("beforeend", P.top + P.head + P.facts + P.parties);
      newTable();
      for (const r of P.rows) {
        tbody.insertAdjacentHTML("beforeend", r);
        if (over() && tbody.rows.length > 1) {
          const row = tbody.lastElementChild!;
          row.remove();
          newPage();
          newTable();
          tbody.appendChild(row);
        }
      }
      body.insertAdjacentHTML("beforeend", P.settle);
      if (over()) {
        const st = body.lastElementChild!;
        st.remove();
        const carry = tbody.rows.length > 1 ? tbody.lastElementChild : null;
        carry?.remove();
        newPage();
        if (carry) { newTable(); tbody.appendChild(carry); }
        body.appendChild(st);
      }
      const N = pages.length;
      pages.forEach((p, i) => {
        p.querySelector(".pg")!.textContent = `${P.number} · Page ${i + 1} of ${N}`;
        p.setAttribute("aria-label", `${P.docName} ${P.number}, page ${i + 1} of ${N}`);
      });
      doc.dataset.pages = String(N);
      onLaidOut?.(N);
    };
    draw();
    // lay out again when the fonts land, the width crosses the phone line, or the page goes to print
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) { draw(); el.dataset.ready = "1"; } });
    phone.addEventListener("change", draw);
    print.addEventListener("change", draw);
    addEventListener("beforeprint", draw);
    return () => {
      alive = false;
      phone.removeEventListener("change", draw);
      print.removeEventListener("change", draw);
      removeEventListener("beforeprint", draw);
    };
  }, [invoice, hosted, onLaidOut]);

  return <div ref={host} className="inv-doc-host" />;
}
