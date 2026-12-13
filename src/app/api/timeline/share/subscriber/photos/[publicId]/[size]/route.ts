import { handleSignedGuestPhoto } from "@/modules/timeline/server/guest-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The page a follower opens from an email has a signed proof instead of a share token. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ publicId: string; size: string }> },
) {
  const { publicId, size } = await params;
  return handleSignedGuestPhoto(request, publicId, size);
}
