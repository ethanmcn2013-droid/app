import "server-only";
import { isDemoMode } from "@/lib/access-mode";
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTOS_PER_DATE,
  PHOTO_BUSY,
  PHOTO_DATE_FULL,
  PHOTO_DATE_HAS_ONE,
  PHOTO_GONE,
  PHOTO_NOT_MOVED,
  PHOTO_NO_ROOM,
  PHOTO_NOT_PROVED,
  PHOTO_NOT_SAVED,
  PHOTO_TOO_LARGE,
  PHOTO_WRONG_TYPE,
  isPhotoSize,
  type PhotoOrderResponse,
  type PhotoRemoveResponse,
  type PhotoUploadResponse,
} from "../lib/date-photo";
import { checkRateLimit } from "../lib/rate-limit";
import { ARCHIVED_PROJECT_REFUSAL, readBoundProjectArchiveState } from "./archived-project-policy";
import { requireFreshAudienceMutationAuthority } from "./audience-authority";
import { UnauthorizedError, requireUser } from "./auth";
import {
  dateIsOnLivePage,
  datePhotosAvailable,
  findOwnerPhoto,
  hasRoomForPhoto,
  orderDatePhotos,
  photosPerDate,
  readyPhotoCount,
  removeDatePhoto,
  storeDatePhoto,
} from "./date-photos";
import { getEffectiveNodesForWorkspace, getWorkspace } from "./db/timeline-queries";
import { isPhotoId } from "./photo-files";
import { photoGate } from "./photo-gate";
import { preparePhoto } from "./photo-image";
import { photoFileResponse } from "./photo-response";

/**
 * The owner's photo requests: add, put in order, see, remove. This is the only
 * Timeline file the routes under `src/app/api/timeline/photos` may import.
 */

/** Room for the form's own framing and three short fields around the photo. */
const FORM_OVERHEAD_BYTES = 32 * 1024;

const headers = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
const reply = (body: PhotoUploadResponse | PhotoRemoveResponse | PhotoOrderResponse, status = 200) =>
  Response.json(body, { status, headers });
const refuse = (code: string, message: string, status: number) =>
  reply({ ok: false, code, message }, status);
const notFound = () => refuse("photo_unavailable", "This photo is unavailable.", 404);
const demo = () => refuse("read_only", "Demo mode is read-only.", 403);

function crossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
}

/** The body, or null as soon as it passes the limit, whatever length it claimed. */
async function boundedBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get("content-length")) > limit) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) return null;
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** The signed-in owner of a workspace and nobody else. */
async function ownedWorkspace(userId: string, slug: string) {
  const workspace = await getWorkspace(slug);
  return workspace && workspace.ownerUserId === userId ? workspace : null;
}

function failure(error: unknown, code: string, message: string): Response {
  return error instanceof UnauthorizedError
    ? refuse("signed_out", "Sign in and try again.", 401)
    : refuse(code, message, 503);
}

/**
 * POST a form with `workspaceSlug`, `projectSlug`, `nodeId` and `photo`.
 * The photo goes on the end of the date's set, and a full date is refused.
 * With `replaces`, the id of a photo on that date, it takes that one's place.
 */
export async function handleOwnerPhotoUpload(request: Request): Promise<Response> {
  if (isDemoMode()) return demo();
  if (crossOrigin(request)) return refuse("origin_invalid", "This request could not be verified.", 403);
  let leave: (() => void) | null = null;
  try {
    const userId = await requireUser();
    // Before the body is read, so a flood of photos never sits in memory.
    leave = photoGate.enter(userId);
    if (!leave) return refuse("busy", PHOTO_BUSY, 429);
    if (!(await datePhotosAvailable())) {
      return refuse("photos_unavailable", "Photos are not available yet.", 503);
    }
    if (!(await checkRateLimit("timeline-photo-upload", userId, 60, 3600)).allowed) {
      return refuse("rate_limited", "That is a lot of photos at once. Try again later.", 429);
    }

    const body = await boundedBody(request, MAX_PHOTO_BYTES + FORM_OVERHEAD_BYTES);
    if (!body) return refuse("too_large", PHOTO_TOO_LARGE, 413);
    let form: FormData;
    try {
      form = await new Response(body, {
        headers: { "content-type": request.headers.get("content-type") ?? "" },
      }).formData();
    } catch {
      return refuse("request_invalid", PHOTO_NOT_SAVED, 400);
    }
    const [workspaceSlug, projectSlug, nodeId, photo] = [
      "workspaceSlug", "projectSlug", "nodeId", "photo",
    ].map((name) => form.get(name));
    if (
      typeof workspaceSlug !== "string" || typeof projectSlug !== "string" ||
      typeof nodeId !== "string" || !(photo instanceof Blob)
    ) return refuse("request_invalid", PHOTO_NOT_SAVED, 400);
    const replaces = form.get("replaces");
    if (replaces !== null && (typeof replaces !== "string" || !isPhotoId(replaces))) return refuse("request_invalid", PHOTO_NOT_SAVED, 400);

    const workspace = await ownedWorkspace(userId, workspaceSlug);
    const date = workspace && (await getEffectiveNodesForWorkspace(workspace.slug)).find(
      (node) => node.id === nodeId && node.projectSlug === projectSlug && !node.hidden,
    );
    // One answer for someone else's plan and for a date that has gone.
    if (!workspace || !date) {
      return refuse("date_unavailable", "That date is no longer part of this project.", 404);
    }
    if ((await readBoundProjectArchiveState(userId, workspace)).kind === "archived") {
      return refuse("archived", ARCHIVED_PROJECT_REFUSAL, 409);
    }

    // A new photo on a date guests can see is published as it lands, so it needs the proof sharing does.
    if (await dateIsOnLivePage(workspace.slug, nodeId)) {
      try {
        await requireFreshAudienceMutationAuthority(userId, workspace);
      } catch {
        return refuse("not_proved", PHOTO_NOT_PROVED, 403);
      }
    }
    if (!(await hasRoomForPhoto(workspace.slug, replaces))) return refuse("no_room", PHOTO_NO_ROOM, 409);
    // Before the photo is decoded. Saving asks again, inside its lock.
    const perDate = await photosPerDate();
    const full = perDate === 1 ? PHOTO_DATE_HAS_ONE : PHOTO_DATE_FULL;
    if (replaces === null && (await readyPhotoCount(workspace.slug, nodeId)) >= perDate) return refuse("date_full", full, 409);

    const prepared = await photoGate.decode(async () => preparePhoto(new Uint8Array(await photo.arrayBuffer())));
    if (!prepared.ok) {
      return prepared.reason === "too-large"
        ? refuse("too_large", PHOTO_TOO_LARGE, 413)
        : refuse("wrong_type", PHOTO_WRONG_TYPE, 415);
    }
    const stored = await storeDatePhoto({ workspaceSlug: workspace.slug, projectSlug, nodeId }, prepared.image, replaces);
    if (stored.status === "full") return refuse("date_full", full, 409);
    if (stored.status === "gone") return refuse("photo_gone", PHOTO_GONE, 409);
    return stored.status === "saved"
      ? reply({ ok: true, photo: stored.photo })
      : refuse("not_saved", PHOTO_NOT_SAVED, 503);
  } catch (error) {
    return failure(error, "not_saved", PHOTO_NOT_SAVED);
  } finally {
    leave?.();
  }
}

const ORDER_KEYS = ["nodeId", "order", "projectSlug", "workspaceSlug"];

/**
 * PATCH `{ workspaceSlug, projectSlug, nodeId, order }`: a date's photos in a
 * new order, cover first. Asked for as an upload is, because on a date guests
 * can see a new cover is published at once.
 */
export async function handleOwnerPhotoOrder(request: Request): Promise<Response> {
  if (isDemoMode()) return demo();
  if (crossOrigin(request)) return refuse("origin_invalid", "This request could not be verified.", 403);
  const invalid = () => refuse("request_invalid", PHOTO_NOT_MOVED, 400);
  try {
    const userId = await requireUser();
    const body = await boundedBody(request, 2048);
    if (!body) return refuse("too_large", PHOTO_NOT_MOVED, 413);
    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
    } catch {
      return invalid();
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) return invalid();
    const fields = input as Record<string, unknown>;
    if (Object.keys(fields).sort().join() !== ORDER_KEYS.join()) return invalid();
    const { workspaceSlug, projectSlug, nodeId, order } = fields;
    if (
      typeof workspaceSlug !== "string" || typeof projectSlug !== "string" || typeof nodeId !== "string" ||
      !Array.isArray(order) || order.length < 1 || order.length > MAX_PHOTOS_PER_DATE ||
      order.some((id) => typeof id !== "string")
    ) return invalid();

    const workspace = await ownedWorkspace(userId, workspaceSlug);
    const date = workspace && (await getEffectiveNodesForWorkspace(workspace.slug)).find(
      (node) => node.id === nodeId && node.projectSlug === projectSlug && !node.hidden,
    );
    if (!workspace || !date) {
      return refuse("date_unavailable", "That date is no longer part of this project.", 404);
    }
    if ((await readBoundProjectArchiveState(userId, workspace)).kind === "archived") {
      return refuse("archived", ARCHIVED_PROJECT_REFUSAL, 409);
    }
    if (await dateIsOnLivePage(workspace.slug, nodeId)) {
      try {
        await requireFreshAudienceMutationAuthority(userId, workspace);
      } catch {
        return refuse("not_proved", PHOTO_NOT_PROVED, 403);
      }
    }
    const result = await orderDatePhotos({ workspaceSlug: workspace.slug, projectSlug, nodeId }, order as string[]);
    if (result.status === "saved") return reply({ ok: true, photos: result.photos });
    return result.status === "stale"
      ? refuse("stale", PHOTO_NOT_MOVED, 409)
      : refuse("photos_unavailable", PHOTO_NOT_MOVED, 503);
  } catch (error) {
    return failure(error, "not_moved", PHOTO_NOT_MOVED);
  }
}

/** DELETE `{ "photoId": "..." }`. Allowed on an archived project: taking a photo down always is. */
export async function handleOwnerPhotoRemove(request: Request): Promise<Response> {
  if (isDemoMode()) return demo();
  if (crossOrigin(request)) return refuse("origin_invalid", "This request could not be verified.", 403);
  try {
    const userId = await requireUser();
    const body = await boundedBody(request, 1024);
    let photoId: unknown;
    try {
      photoId = body && JSON.parse(new TextDecoder().decode(body))?.photoId;
    } catch {}
    if (typeof photoId !== "string") return refuse("request_invalid", "That photo was not removed. Try again.", 400);
    const photo = await findOwnerPhoto(photoId);
    if (!photo || !(await ownedWorkspace(userId, photo.workspaceSlug))) return notFound();
    await removeDatePhoto(photo.workspaceSlug, photo.id);
    return reply({ ok: true });
  } catch (error) {
    return failure(error, "not_removed", "That photo was not removed. Try again.");
  }
}

/** GET one size of a photo, for its owner only. */
export async function handleOwnerPhotoRead(
  request: Request,
  photoId: string,
  size: string,
): Promise<Response> {
  if (isDemoMode() || !isPhotoSize(size)) return notFound();
  try {
    const userId = await requireUser();
    const photo = await findOwnerPhoto(photoId);
    if (!photo || !(await ownedWorkspace(userId, photo.workspaceSlug))) return notFound();
    return (await photoFileResponse(request, photo, size)) ?? notFound();
  } catch (error) {
    return failure(error, "service_unavailable", "This photo is unavailable right now.");
  }
}
