import { ToolsHost } from "@/components/app/wedding/tools/tools-host";

/**
 * Guests, Money and Seating share what holds them (tools-host.tsx), and it
 * stays when someone goes from one to another. Each page asks for itself who
 * may see it: this gives nothing away.
 */
export default function WeddingToolsLayout({ children }: { children: React.ReactNode }) {
  return <ToolsHost>{children}</ToolsHost>;
}
