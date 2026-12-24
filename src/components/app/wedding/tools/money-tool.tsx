"use client";

/** Money, with the code that draws it: a page of the app brings its own tool along, so nothing waits for a second request. */

import type { ReactNode } from "react";
import { tool } from "@wedding-tools/made/money";
import { ToolsPage, type OpenedTools } from "./tools-host";

export function MoneyTool(props: OpenedTools & { children?: ReactNode }) {
  return <ToolsPage {...props} tool={tool} />;
}
