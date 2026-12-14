import {
  handleOwnerPhotoOrder,
  handleOwnerPhotoRemove,
  handleOwnerPhotoUpload,
} from "@/modules/timeline/server/photo-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const POST = handleOwnerPhotoUpload;
export const DELETE = handleOwnerPhotoRemove;
export const PATCH = handleOwnerPhotoOrder;
