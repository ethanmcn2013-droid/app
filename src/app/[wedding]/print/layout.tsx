// Print routes read the DB at request time, no static pre-render.
export const dynamic = "force-dynamic";

/**
 * Print chrome only. No Project resolution happens here: each page proves the
 * one in its address and prints a refusal otherwise; see `print-project.tsx`.
 */
export default function PrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // The root layout already provides <html> + <body>.
    // This wrapper strips all app chrome and gives the browser
    // a clean white print surface.
    <div className="print-root">
      {children}
    </div>
  );
}
