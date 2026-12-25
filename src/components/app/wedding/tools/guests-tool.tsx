"use client";

/** Guests, with the code that draws it: a page of the app brings its own tool along, so nothing waits for a second request. */

import type { ReactNode } from "react";
import { tool } from "@wedding-tools/made/guests";
import { readCore, ToolsPage, type OpenedTools } from "./tools-host";

export { readCore };

export function GuestsTool(props: OpenedTools & { children?: ReactNode }) {
  return <ToolsPage {...props} tool={tool} />;
}
