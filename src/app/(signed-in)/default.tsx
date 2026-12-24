import { notFound } from "next/navigation";

/**
 * What this layout shows at an address under a wedding that isn't one of its
 * pages: nothing, a 404. Next has to be told, because Settings' overlay matches
 * every address under a wedding, and the print and setup pages (`src/app/[wedding]`)
 * have theirs there too, outside this layout. Without this file the dev server
 * answers 404 for those pages.
 */
export default function NoSuchPage(): never {
  notFound();
}
