"use client";

/** Run sheet, with the code that draws it: a page of the app brings its own tool along, so nothing waits for a second request. */

import { tool } from "@wedding-tools/made/run";
import "./print-letters";
import { ToolsPage, type OpenedTools } from "./tools-host";

export function RunTool(props: OpenedTools) {
  return <ToolsPage {...props} tool={tool} />;
}
