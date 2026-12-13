import { handleTimelineGuestPhoto } from "@/modules/timeline/server/guest-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string; publicId: string; size: string }> },
) {
  const { token, publicId, size } = await params;
  return handleTimelineGuestPhoto(request, token, publicId, size);
}
