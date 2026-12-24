import { permanentRedirect } from "next/navigation";
import { queryString, type AddressQuery } from "@/lib/projects/old-addresses";
import { parseProjectId } from "@/lib/projects/project-ref";
import { namedAddress } from "@/server/projects/wedding-route";
import { WelcomeSetup } from "./setup";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Welcome · Signal Studio",
};

/** Setup for the project the reader has open. Another one is named in the address: `/{wedding}/welcome`. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<AddressQuery> }) {
  const query = await searchParams;
  if (query.workspaceId === undefined) return <WelcomeSetup use={query.use} />;
  // An old setup link names its project after the question mark.
  const id = parseProjectId(query.workspaceId);
  if (!id) return <WelcomeSetup named={null} />;
  permanentRedirect(await namedAddress(id, `/welcome${queryString(query, new Set(["workspaceId"]))}`));
}
