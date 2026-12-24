"use client";

/** Seating, with the code that draws it: a page of the app brings its own tool along, so nothing waits for a second request. */

import type { ReactNode } from "react";
import { tool } from "@wedding-tools/made/seating";
import "./print-letters";
import { ToolsPage, type OpenedTools } from "./tools-host";

export function SeatingTool(props: OpenedTools & { children?: ReactNode }) {
  return <ToolsPage {...props} tool={tool} />;
}
