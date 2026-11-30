import { notFound } from "next/navigation";

/**
 * Any /app address that no other route owns. Sending it to the segment's
 * not-found keeps the person inside the app shell; without this route an
 * unknown /app address falls through to the site-wide page with no shell.
 * The segment name matches the @overlay slot's catch-all: Next requires one
 * name per dynamic path.
 */
export default function UnknownAppPage() {
  notFound();
}
