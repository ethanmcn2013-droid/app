"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";

/**
 * Hands the Active Project provider a way to refresh the Clerk session token
 * before it retries a failed switch. Renders nothing. Mounted only under a
 * ClerkProvider: `useAuth` throws anywhere else, which is why it is its own
 * component rather than a hook call in the provider.
 *
 * `getToken({ skipCache: true })` mints a fresh session token and Clerk's
 * browser runtime writes it to the `__session` cookie, so the retried Server
 * Action carries a live token.
 */
export function ClerkSessionRefresher({
  register,
}: {
  register: (refresh: (() => Promise<unknown>) | null) => void;
}) {
  const { getToken } = useAuth();
  useEffect(() => {
    register(() => getToken({ skipCache: true }));
    return () => register(null);
  }, [getToken, register]);
  return null;
}
