import { createHash } from "node:crypto";

/**
 * How a template application names its receipt and its tasks. Applying a
 * template and finding its tasks again later must agree, so both read this.
 * These values are stored: changing one orphans every earlier application.
 */
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export const templateApplicationId = (workspaceId: string, actorUserId: string, requestId: string) =>
  digest(["template-application:v1", workspaceId, actorUserId, requestId]);

export const templateApplicationKeyPrefix = (workspaceId: string) => `board:${workspaceId}:template-application:`;

/** An omitted anchor means the Project's own date was read. */
export const templateFingerprint = (templateId: string, anchorDate: string | null | undefined) =>
  digest([templateId, anchorDate === undefined ? ["project-date"] : ["explicit-date", anchorDate]]);

export const templateTaskId = (applicationId: string, index: number) => `t-${digest([applicationId, index])}`;
