"use client";

/** On screen only: one line above the pages and a Print button. Never printed. */
export function PrintBar({ number, paid, back }: { number: string; paid: boolean; back: string }) {
  return (
    <div className="notprint" style={{ display: "flex", justifyContent: "center", padding: "16px 16px 0" }}>
      <div style={{ width: "210mm", maxWidth: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <a className="tl" href={back} style={{ paddingLeft: 0 }}>Back to invoice {number}</a>
        <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="lab">SignalStudio-{number}{paid ? "-paid" : ""}.pdf</span>
          <button type="button" className="ghost" onClick={() => window.print()}>Print or save as PDF</button>
        </span>
      </div>
    </div>
  );
}
