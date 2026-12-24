"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { useWeddingUrl } from "@/components/app/use-wedding-url";

/** A link to a page of the open wedding, for server components and anything else that can't use the hook. */
export function WeddingLink({ page, ...link }: Omit<ComponentProps<typeof Link>, "href"> & { page: string }) {
  const to = useWeddingUrl();
  return <Link {...link} href={to(page)} />;
}
