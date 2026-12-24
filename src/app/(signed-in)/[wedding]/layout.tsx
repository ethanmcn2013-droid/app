import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseWeddingSegment } from "@/lib/projects/wedding-address";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Every page about one wedding. The first part of the path has to look like a
 * wedding; anything else is a 404. Which wedding it is, and whether the reader
 * may open it, is each page's own question (`openWedding`), because moving
 * between pages doesn't run this again.
 */
export default async function WeddingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ wedding: string }> }) {
  if (!parseWeddingSegment((await params).wedding)) notFound();
  return children;
}
