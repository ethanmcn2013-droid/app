"use client";

import { ReplyPage } from "@/components/app/wedding/suite/reply-page";
import { submitReplyAction } from "@/server/actions/wedding-reply";
import type { ReplyPageData } from "@/lib/wedding/reply";

/** The live page: the same component as the couple's preview, sending for real. */
export function ReplyClient({ token, data }: Readonly<{ token: string; data: ReplyPageData }>) {
  return <ReplyPage data={data} mode="live" onSend={(submission) => submitReplyAction(token, submission)} />;
}
