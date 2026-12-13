import { handleOwnerPhotoRead } from "@/modules/timeline/server/photo-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ photoId: string; size: string }> },
) {
  const { photoId, size } = await params;
  return handleOwnerPhotoRead(request, photoId, size);
}
