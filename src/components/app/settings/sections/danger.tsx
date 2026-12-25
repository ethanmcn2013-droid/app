"use client";

import { useState, useTransition } from "react";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { useToast } from "@/components/primitives/toast";
import { Dialog } from "@/components/primitives/dialog";
import { clearAllTasksAction, seedDomainAction } from "@/server/actions/seed";
import { deleteWorkspaceAction } from "@/server/actions/settings";
import { forgetWedding } from "@/components/app/wedding/tools/kept-here";
import { SectionHeader } from "../settings-app";
import { DialogBody, OptionCard, SettingsGroup, SettingsRow, cx, ui } from "../settings-ui";
import { projectRecoveryPath } from "@/lib/projects/recovery";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { DOMAINS, DOMAIN_ORDER, type DomainId } from "@/lib/domains";
import { updateWorkspaceAction } from "@/server/actions/settings";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import { LeavesWedding } from "./leaves-wedding";

const DOMAIN_IDS = new Set<DomainId>(DOMAIN_ORDER);
function isDomainId(value: string | null | undefined): value is DomainId {
  return !!value && DOMAIN_IDS.has(value as DomainId);
}

/**
 * Danger zone (live QA S5, S6, 11 Dec 2026): every control here removes or
 * replaces work, so each one, and each confirm, names the Project it acts on.
 * The Starter pack switch moved here from General because it deletes every
 * task. The sample tasks are offered only on a wedding Project. On one, each
 * text also says what becomes of its guests, money, seating and run sheet.
 */
export function DangerSection({
  myRole,
  workspaceName,
  projectId,
  isWeddingProject = false,
  activeDomain = null,
  contextType = null,
  templateId = null,
}: {
  myRole: "owner" | "member" | "none";
  workspaceName: string;
  /**
   * The Project this panel was rendered for — the same one `workspaceName`
   * came from, and therefore the same one the confirm-by-typing modal asks the
   * operator to name. Passed to the destructive actions so they cannot land in
   * whichever Project the ambient cookie has drifted to since this page
   * rendered (ADR 0001 §9).
   */
  projectId: string | null;
  /** Guests, Money, Seating and Run sheet belong to a wedding Project and to no other. */
  isWeddingProject?: boolean;
  /** The Project's starter pack, for the Starter pack switch. */
  activeDomain?: string | null;
  /** The other two things a wedding is known by: a switch may leave it without any. */
  contextType?: string | null;
  templateId?: string | null;
}) {
  const { toast } = useToast();
  const router = useWaitingRouter();
  const [pending, startTransition] = useTransition();
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [packConfirm, setPackConfirm] = useState<DomainId | null>(null);
  const [reseeding, setReseeding] = useState<DomainId | null>(null);
  const isOwner = myRole === "owner";
  const name = workspaceName;
  /** Everybody's first question here: what of ours does this leave alone? */
  const stays = isWeddingProject ? "Guests, money, seating, run sheet, members and billing" : "Members and billing";
  const leavesWedding = isWeddingProject && packConfirm !== null && !isWeddingWorkspace({ contextType, activeDomain: packConfirm, templateId });

  function applyPack(next: DomainId) {
    setPackConfirm(null);
    setReseeding(next);
    startTransition(async () => {
      try {
        await updateWorkspaceAction({ domain: next, projectId: projectId ?? undefined });
        toast(`${name} now has the ${DOMAINS[next].label} pack`, {
          tone: "success",
          body: "Its old tasks are gone and the new starter tasks are in.",
        });
        router.refresh();
      } catch (e) {
        toast("The pack didn’t change", {
          tone: "error",
          body: (e as Error).message,
        });
      } finally {
        setReseeding(null);
      }
    });
  }

  function loadSampleTasks() {
    setSamplesOpen(false);
    startTransition(async () => {
      try {
        await seedDomainAction("wedding", projectId ?? undefined);
        toast("Sample tasks loaded", {
          tone: "success",
          body: `${name} now has a sample set of tasks.`,
        });
        router.refresh();
      } catch (e) {
        toast("Couldn’t load the sample tasks", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  function clearAllTasks() {
    setClearOpen(false);
    startTransition(async () => {
      try {
        await clearAllTasksAction(projectId ?? undefined);
        toast(`Every task in ${name} is cleared`, {
          tone: "success",
          body: `${stays} are as they were.`,
        });
      } catch (e) {
        toast("Couldn’t clear", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  function deleteWorkspace() {
    if (confirmText !== workspaceName) return;
    setDeleteOpen(false);
    setConfirmText("");
    startTransition(async () => {
      try {
        await deleteWorkspaceAction(projectId ?? undefined);
        if (projectId) forgetWedding(projectId);
        toast(`${name} is deleted`, { tone: "success" });
        // This address has gone. The bare one opens another wedding, or
        // setup when there is none.
        router.push(weddingUrl(null, PRODUCT_APP_PATHS.tasks));
        router.refresh();
      } catch (e) {
        toast("Couldn’t delete", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  return (
    <div>
      <SectionHeader
        title="Danger zone"
        description={<>These change or remove work in <strong className="font-semibold text-[color:var(--v3-text)]">{name}</strong> for everyone in it. Each one asks you to confirm first.</>}
      />

      {projectId ? (
        <p className="mb-6 -mt-2 text-[12.5px] leading-[1.55] text-[color:var(--v3-text-2)]">
          <a className={ui.link} href={projectRecoveryPath(projectId)}>Project recovery</a> keeps export, file downloads and permitted public-access controls available on a page of its own.
        </p>
      ) : null}

      <SettingsGroup tone="danger">
        {/* Sample tasks: wedding Projects only (live QA S5). Tasks and nothing
            else, so that nobody's guest list is ever filled with invented people. */}
        {isWeddingProject ? (
        <SettingsRow
          label="Load sample tasks"
          description={
            <>
              Replaces the tasks in {name} with a sample set for a wedding.
              Your own tasks are deleted first, so treat it like a reset.
              Guests, money, seating and run sheet stay as they are.
              {!isOwner ? <GateNote /> : null}
            </>
          }
        >
          <button
            type="button"
            onClick={() => setSamplesOpen(true)}
            disabled={pending || !isOwner}
            className={ui.button}
          >
            Load sample tasks
          </button>
        </SettingsRow>
        ) : null}

        {/* Clear tasks */}
        <SettingsRow
          label={<>Clear every task in {name}</>}
          description={
            <>
              Deletes every task, comment and activity in it.{" "}
              {isWeddingProject ? "Guests, money, seating, run sheet, members" : "Members"}, billing
              and the project itself stay, with an empty board to start from.
              {!isOwner ? <GateNote /> : null}
            </>
          }
        >
          <button
            type="button"
            onClick={() => setClearOpen(true)}
            disabled={pending || !isOwner}
            className={ui.danger}
          >
            Clear tasks
          </button>
        </SettingsRow>

        {/* Delete project */}
        {isOwner ? (
          <SettingsRow
            label={<>Delete {name}</>}
            labelTone="danger"
            description={isWeddingProject
              ? "Erases the project and everything in it: guests, money, seating, run sheet, tasks, files, comments, members, timeline and photos. Shared links, your guests’ reply links and the links to your run sheet stop working. There is no undo."
              : "Erases the project and everything in it: tasks, files, comments, members, timeline and photos. Any shared link stops working. There is no undo."}
          >
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={pending}
              className={ui.danger}
            >
              Delete project
            </button>
          </SettingsRow>
        ) : (
          <SettingsRow
            label={<>Delete {name}</>}
            description="Only the owner sees the delete control. That’s on purpose."
          />
        )}
      </SettingsGroup>

      {/* Starter pack: moved from General, because switching deletes every task (live QA S6) */}
      <SettingsGroup
        bare
        title="Starter pack"
        description={<>Switching packs deletes every task in {name} and adds the new starter set. Only do this before real work starts.{!isOwner ? " Only the owner can switch it." : ""}</>}
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {DOMAIN_ORDER.map((id) => {
            const pack = DOMAINS[id];
            const current = isDomainId(activeDomain) && activeDomain === id;
            return (
              <OptionCard
                key={id}
                label={pack.label}
                description={pack.description}
                active={current}
                working={reseeding === id ? "Reseeding…" : null}
                canEdit={isOwner}
                disabled={!isOwner || pending || current}
                onClick={() => setPackConfirm(id)}
              />
            );
          })}
        </div>
      </SettingsGroup>

      <Dialog
        open={packConfirm !== null}
        onClose={() => setPackConfirm(null)}
        labelledBy="pack-confirm-title"
        width={440}
      >
        <DialogBody
          titleId="pack-confirm-title"
          tone="warning"
          title={<>Switch {name} to the {packConfirm ? DOMAINS[packConfirm].label : ""} pack?</>}
          actions={
            <>
              <button type="button" onClick={() => setPackConfirm(null)} className={ui.button}>
                Keep what I have
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => packConfirm && applyPack(packConfirm)}
                className={ui.dangerSolid}
              >
                {reseeding ? "Reseeding…" : <>Delete tasks and switch</>}
              </button>
            </>
          }
        >
          This deletes every task, comment and activity in {name} and adds the
          new starter pack. {leavesWedding ? "Members and billing" : stays} are not affected.
          {leavesWedding ? <LeavesWedding /> : null}
        </DialogBody>
      </Dialog>

      {/* Load-sample-tasks confirmation */}
      <Dialog
        open={samplesOpen}
        onClose={() => setSamplesOpen(false)}
        labelledBy="sample-tasks-title"
        width={440}
      >
        <DialogBody
          titleId="sample-tasks-title"
          tone="warning"
          title={<>Load sample tasks into {name}?</>}
          actions={
            <>
              <button
                type="button"
                onClick={() => setSamplesOpen(false)}
                className={ui.button}
              >
                Never mind
              </button>
              <button
                type="button"
                onClick={loadSampleTasks}
                disabled={pending}
                className={ui.primary}
              >
                {pending ? "Loading…" : "Delete tasks and load"}
              </button>
            </>
          }
        >
          This deletes every task, comment and activity in {name} and adds a
          sample set for a wedding. {stays} are not affected.
        </DialogBody>
      </Dialog>

      {/* Clear-tasks confirmation */}
      <Dialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        labelledBy="clear-tasks-title"
        width={440}
      >
        <DialogBody
          titleId="clear-tasks-title"
          tone="warning"
          title={<>Clear every task in {name}?</>}
          actions={
            <>
              <button
                type="button"
                onClick={() => setClearOpen(false)}
                className={ui.button}
              >
                Never mind
              </button>
              <button
                type="button"
                onClick={clearAllTasks}
                disabled={pending}
                className={ui.dangerSolid}
              >
                {pending ? "Clearing…" : "Clear every task"}
              </button>
            </>
          }
        >
          All tasks, comments and activity in {name} are deleted. {stays} are
          not affected. The project stays open, with an empty board.
        </DialogBody>
      </Dialog>

      {/* Delete-project confirmation, type-to-confirm */}
      <Dialog
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setConfirmText("");
        }}
        labelledBy="delete-ws-title"
        width={460}
      >
        <DialogBody
          titleId="delete-ws-title"
          tone="danger"
          title={<>Delete {name}?</>}
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setDeleteOpen(false);
                  setConfirmText("");
                }}
                className={ui.button}
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={deleteWorkspace}
                disabled={pending || confirmText !== workspaceName}
                className={ui.dangerSolid}
              >
                {pending ? "Deleting…" : <>Delete {name}</>}
              </button>
            </>
          }
        >
          <p>
            {isWeddingProject
              ? "This deletes the project and everything inside it, with its guests, money, seating, run sheet, timeline and photos. Shared links, your guests’ reply links and the links to your run sheet stop working."
              : "This deletes the project and everything inside it, including its timeline and photos. Any shared link stops working."}{" "}
            Type{" "}
            <span className={ui.code}>{workspaceName}</span>{" "}
            to confirm.
          </p>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={workspaceName}
            aria-label="Project name to confirm"
            autoComplete="off"
            className={cx(ui.input, "mt-3")}
          />
        </DialogBody>
      </Dialog>
    </div>
  );
}

function GateNote() {
  return (
    <span className="mt-1 block text-[12px] text-[color:var(--v3-text-3)]">
      Only the owner can do this.
    </span>
  );
}
