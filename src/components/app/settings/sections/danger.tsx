"use client";

import { useState, useTransition } from "react";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { useToast } from "@/components/primitives/toast";
import { Dialog } from "@/components/primitives/dialog";
import { clearAllTasksAction, seedDomainAction } from "@/server/actions/seed";
import { deleteWorkspace } from "@/server/actions/membership";
import { ACTION_FAULT } from "@/lib/action-refusal";
import { SectionHeader } from "../settings-app";
import { DialogBody, OptionCard, SettingsGroup, SettingsRow, cx, ui } from "../settings-ui";
import { projectRecoveryPath } from "@/lib/projects/recovery";
import { DOMAINS, DOMAIN_ORDER, type DomainId } from "@/lib/domains";
import { updateWorkspaceAction } from "@/server/actions/settings";

const DOMAIN_IDS = new Set<DomainId>(DOMAIN_ORDER);
function isDomainId(value: string | null | undefined): value is DomainId {
  return !!value && DOMAIN_IDS.has(value as DomainId);
}

/**
 * Danger zone (live QA S5, S6, 11 Dec 2026): every control here removes or
 * replaces work, so each one, and each confirm, names the Project it acts on.
 * The Starter pack switch moved here from General because it deletes every
 * task. The wedding demo is offered only on a wedding Project.
 */
export function DangerSection({
  myRole,
  workspaceName,
  projectId,
  isWeddingProject = false,
  activeDomain = null,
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
  /** Only a wedding Project is offered the wedding demo. */
  isWeddingProject?: boolean;
  /** The Project's starter pack, for the Starter pack switch. */
  activeDomain?: string | null;
}) {
  const { toast } = useToast();
  const router = useWaitingRouter();
  const [pending, startTransition] = useTransition();
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [weddingOpen, setWeddingOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [packConfirm, setPackConfirm] = useState<DomainId | null>(null);
  const [reseeding, setReseeding] = useState<DomainId | null>(null);
  const isOwner = myRole === "owner";
  const name = workspaceName;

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

  function loadWeddingDemo() {
    setWeddingOpen(false);
    startTransition(async () => {
      try {
        await seedDomainAction("wedding", projectId ?? undefined);
        toast("Wedding demo loaded", {
          tone: "success",
          body: `${name} now holds the wedding sample tasks.`,
        });
        router.refresh();
      } catch (e) {
        toast("Couldn’t load the demo", {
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
          body: "Members and billing are untouched.",
        });
      } catch (e) {
        toast("Couldn’t clear", {
          tone: "error",
          body: (e as Error).message,
        });
      }
    });
  }

  function confirmDelete() {
    if (confirmText !== workspaceName) return;
    setDeleteOpen(false);
    setConfirmText("");
    startTransition(async () => {
      try {
        const result = await deleteWorkspace(projectId ?? undefined);
        if (!result.ok) {
          toast("Couldn’t delete", { tone: "error", body: result.message });
          return;
        }
        toast(`${name} is deleted`, { tone: "success" });
        // Bounce to /app, the layout will re-resolve the active
        // workspace (or punt to /welcome for fresh users).
        router.push("/app/tasks");
        router.refresh();
      } catch {
        toast("Couldn’t delete", {
          tone: "error",
          body: ACTION_FAULT,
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
        {/* Load the wedding demo: wedding Projects only (live QA S5) */}
        {isWeddingProject ? (
        <SettingsRow
          label="Load the wedding demo"
          description={
            <>
              Replaces the tasks in {name} with the wedding sample set (venue,
              vendors, run-of-show). Handy for demos. It clears the current
              tasks first, so treat it like a reset.
              {!isOwner ? <GateNote /> : null}
            </>
          }
        >
          <button
            type="button"
            onClick={() => setWeddingOpen(true)}
            disabled={pending || !isOwner}
            className={ui.button}
          >
            Load wedding demo
          </button>
        </SettingsRow>
        ) : null}

        {/* Clear tasks */}
        <SettingsRow
          label={<>Clear every task in {name}</>}
          description={
            <>
              Deletes every task, comment and activity in it. Members, billing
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
            description="Erases the project and everything in it: tasks, files, comments, members, timeline and photos. Any shared link stops working. There is no undo."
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
          new starter pack. Members and billing are not affected.
        </DialogBody>
      </Dialog>

      {/* Load-wedding-demo confirmation */}
      <Dialog
        open={weddingOpen}
        onClose={() => setWeddingOpen(false)}
        labelledBy="wedding-demo-title"
        width={440}
      >
        <DialogBody
          titleId="wedding-demo-title"
          tone="warning"
          title={<>Load the wedding demo into {name}?</>}
          actions={
            <>
              <button
                type="button"
                onClick={() => setWeddingOpen(false)}
                className={ui.button}
              >
                Never mind
              </button>
              <button
                type="button"
                onClick={loadWeddingDemo}
                disabled={pending}
                className={ui.primary}
              >
                {pending ? "Loading…" : <>Clear {name} and load</>}
              </button>
            </>
          }
        >
          This clears the current tasks and adds the wedding sample set
          (venue, vendors, run-of-show). Members and billing are not affected.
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
                {pending ? "Clearing…" : <>Clear {name}</>}
              </button>
            </>
          }
        >
          All tasks, comments and activity in {name} are deleted.
          Members and billing are not affected. The project stays open, with an
          empty board.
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
                onClick={confirmDelete}
                disabled={pending || confirmText !== workspaceName}
                className={ui.dangerSolid}
              >
                {pending ? "Deleting…" : <>Delete {name}</>}
              </button>
            </>
          }
        >
          <p>
            This deletes the project and everything inside it, including its
            timeline and photos. Any shared link stops working. Type{" "}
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
