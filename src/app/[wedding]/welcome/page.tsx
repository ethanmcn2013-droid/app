import { WelcomeSetup } from "@/app/welcome/setup";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Welcome · Signal Studio",
};

/** Setup for the project in the address, whichever one the reader has open. */
export default async function NamedWelcomePage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/welcome", ...props });
  return <WelcomeSetup named={wedding?.workspaceId ?? null} use={(await props.searchParams).use} />;
}
