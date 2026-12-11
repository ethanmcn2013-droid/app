import { redirect } from "next/navigation";
import { PROJECT_APP_PATH } from "@/lib/product-urls";

export const dynamic = "force-dynamic";

/**
 * `/app/projects` is the address people type for the list of Projects, which
 * lives at `/app/project`. Send them there with whatever they asked for
 * (`?view=`, `?show=`, `?workspaceId=`) intact; the list canonicalises it.
 */
export default async function ProjectsAliasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const rest = query.toString();
  redirect(rest ? `${PROJECT_APP_PATH}?${rest}` : PROJECT_APP_PATH);
}
