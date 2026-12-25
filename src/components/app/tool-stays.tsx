"use client";

import { useToolsUp } from "@/components/app/wedding/tools/shown-page";
import { useStays } from "@/components/app/wedding/tools/tools-wait";

/**
 * For the loading file of a page that Guests, Money and Seating lead to: on the
 * way there the tool stays in sight until the page is whole, and then it is one
 * change. From anywhere else, and when the page is opened by its address, the
 * loading file is drawn as it always was.
 */
export function ToolStays() {
  useStays(useToolsUp());
  return null;
}
