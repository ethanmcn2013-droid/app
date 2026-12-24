import { ToolsWait } from "@/components/app/wedding/tools/tools-host";
import WeddingLoading from "../loading";

/** Money and Seating on their way: the ground the tools will stand on, or the wait every page of a wedding has. */
export default function WeddingToolsLoading() {
  return <ToolsWait><WeddingLoading /></ToolsWait>;
}
