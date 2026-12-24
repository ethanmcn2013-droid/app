import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { AuthStage } from "@/components/auth/auth-stage";
import { signalAuthPageAppearance } from "@/components/auth/clerk-appearance";
import { DemoAuthCard } from "@/components/auth/demo-auth-card";
import { isDemoMode } from "@/lib/access-mode";
import { authRouteRobots } from "@/lib/launch";
import { signInRedirectProps } from "@/lib/auth/app-return";

/**
 * The route stays live and working before launch. It is unlinked and
 * noindexed, not switched off: the allowlist (the founder, pilot accounts)
 * signs in here while the public sees the waitlist, and requireAppAccess()
 * bounces anyone else off /app. Taking the route down would lock the
 * operator out of their own product. See src/lib/launch.ts.
 */
type Props = { searchParams: Promise<{ redirect_url?: string | string[] }> };

/** The page to go back to can name a wedding, so an address that has one is never listed. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const returning = Boolean((await searchParams).redirect_url);
  return { title: "Sign in · Signal Studio", robots: returning ? { index: false, follow: false } : authRouteRobots() };
}

export default async function SignInPage({ searchParams }: Props) {
  const requestedPath = (await searchParams).redirect_url;
  if (isDemoMode()) {
    return (
      <AuthStage headline="You’re already signed in here.">
        <DemoAuthCard mode="sign-in" bare />
      </AuthStage>
    );
  }

  return (
    <AuthStage headline="Sign in to Signal Studio.">
      <SignIn
        appearance={signalAuthPageAppearance}
        {...signInRedirectProps(requestedPath)}
      />
    </AuthStage>
  );
}
