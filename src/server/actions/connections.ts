"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/access-mode";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import { projectDriveUiEnabled } from "@/lib/project-drive-ui";
import { WEDDING_PAGES, weddingUrl } from "@/lib/projects/wedding-address";
import {
  disconnectGoogleDriveConnection,
  getGoogleDriveConnectionSummary,
  type DisconnectedGoogleDriveConnection,
  type GoogleDriveConnectionSummary,
} from "@/server/connections/drive-connections";
import { authorizeProjectDrive } from "@/server/connections/project-drive-authz";
import {
  ARCHIVED_PROJECT_DRIVE_FOLDER_SETUP_STATE,
  DEMO_PROJECT_DRIVE_FOLDER_SETUP_STATE,
  enableProjectGoogleDriveStorage,
  type ProjectDriveFolderSetupState,
} from "@/server/connections/project-drive-folder-management";
import { restoreProjectGoogleDriveStorage } from "@/server/connections/project-drive-storage-restore";
import {
  ARCHIVED_PROJECT_DRIVE_STORAGE_HANDOVER_STATE,
  DEMO_PROJECT_DRIVE_STORAGE_HANDOVER_STATE,
  handoverProjectGoogleDriveStorage,
  type ProjectDriveStorageHandoverState,
} from "@/server/connections/project-drive-storage-handover";

const EMPTY_SUMMARY: GoogleDriveConnectionSummary = Object.freeze({
  connected: false,
  accountEmail: null,
  status: null,
  connectedAt: null,
  rootFolderUrl: null,
  projectUsesThisAccount: false,
  affectedProjectCount: 0,
  revocationPending: false,
});

/** Return the same-origin route that starts a freshly authorized OAuth flow. */
export async function beginGoogleDriveConnectionAction(
  projectId: string,
): Promise<Readonly<{ url: string }>> {
  if (isDemoMode()) return { url: weddingUrl(null, `${SETTINGS_APP_PATH}?drive=review`) };
  const authorization = await authorizeProjectDrive(
    projectId,
    "manageProject",
  );
  return {
    url: `/api/connections/google/start?projectId=${encodeURIComponent(authorization.projectId)}`,
  };
}

/** Read only the caller's own current connection and this Project's use of it. */
export async function getGoogleDriveConnectionSummaryAction(
  projectId: string,
): Promise<GoogleDriveConnectionSummary> {
  // The initial flags-off production promotion still has the pre-Drive
  // schema. A hidden Settings summary must not touch the newer columns.
  if (isDemoMode()) return EMPTY_SUMMARY;
  if (!projectDriveUiEnabled()) return EMPTY_SUMMARY;
  const authorization = await authorizeProjectDrive(
    projectId,
    "manageProject",
  );
  return getGoogleDriveConnectionSummary(authorization);
}

/**
 * Explicitly enable Google Drive for one Project. OAuth consent by itself
 * creates only the caller's private connection/root and never selects board
 * storage (D15).
 */
export async function enableGoogleDriveForProjectAction(
  projectId: string,
): Promise<ProjectDriveFolderSetupState> {
  if (isDemoMode()) return DEMO_PROJECT_DRIVE_FOLDER_SETUP_STATE;
  const authorization = await authorizeProjectDrive(
    projectId,
    "manageProject",
  );
  if (authorization.archived) {
    return ARCHIVED_PROJECT_DRIVE_FOLDER_SETUP_STATE;
  }
  const result = await enableProjectGoogleDriveStorage(authorization);
  revalidatePath(WEDDING_PAGES, "layout");
  return result;
}

/** Recheck the same owner's existing folder after a confirmed reconnect. */
export async function restoreGoogleDriveForProjectAction(
  projectId: string,
): Promise<ProjectDriveFolderSetupState | null> {
  if (isDemoMode()) return DEMO_PROJECT_DRIVE_FOLDER_SETUP_STATE;
  // This new UI-only repair path is unavailable during the flags-off,
  // pre-Drive-schema production promotion. Disconnect cleanup remains live.
  if (!projectDriveUiEnabled()) return null;
  const authorization = await authorizeProjectDrive(projectId, "manageProject");
  if (authorization.archived) return ARCHIVED_PROJECT_DRIVE_FOLDER_SETUP_STATE;
  const result = await restoreProjectGoogleDriveStorage(authorization);
  revalidatePath(WEDDING_PAGES, "layout");
  return result;
}

/**
 * Select a different Project owner for all future Drive uploads. Historical
 * folder generations stay with their original owners and are never moved or
 * deleted as a side effect of handover.
 */
export async function handoverGoogleDriveForProjectAction(
  projectId: string,
  targetOwnerUserId: string,
): Promise<ProjectDriveStorageHandoverState> {
  if (isDemoMode()) return DEMO_PROJECT_DRIVE_STORAGE_HANDOVER_STATE;
  const authorization = await authorizeProjectDrive(
    projectId,
    "manageProject",
  );
  if (authorization.archived) {
    return ARCHIVED_PROJECT_DRIVE_STORAGE_HANDOVER_STATE;
  }
  const result = await handoverProjectGoogleDriveStorage(authorization, {
    targetOwnerUserId,
  });
  revalidatePath(WEDDING_PAGES, "layout");
  return result;
}

/**
 * Retire and revoke the caller's current Drive credential. Folder/resource
 * history stays; affected Projects fall back to Signal-native storage.
 */
export async function disconnectGoogleDriveConnectionAction(
  projectId: string,
): Promise<DisconnectedGoogleDriveConnection> {
  if (isDemoMode()) {
    return {
      disconnected: false,
      affectedProjectCount: 0,
      revocationConfirmed: false,
    };
  }
  const authorization = await authorizeProjectDrive(
    projectId,
    "manageProject",
  );
  const result = await disconnectGoogleDriveConnection(authorization);
  revalidatePath(WEDDING_PAGES, "layout");
  return result;
}
