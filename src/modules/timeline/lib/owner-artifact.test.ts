import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { defaultAudienceKind } from "./default-audience-kind";
import type { AudienceOwnerPublication } from "@/modules/timeline/server/audience-timeline";
import {
  ownerProjectToTimelineDto,
  ownerPublicationToTimelineDto,
} from "./owner-artifact";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import {
  isReviewSuiteWorkspaceId,
  REVIEW_PRIMARY_PROJECT,
  REVIEW_SUITE_FIXTURE,
  REVIEW_TIMELINE_MILESTONES,
} from "@/lib/review-suite-fixture";
import {
  demoEffectiveNodes,
  demoProjects,
  demoWorkspace,
} from "@/modules/timeline/lib/roadmap/demo-data";
import { REVIEW_AUDIENCE_TIMELINE_DTO } from "@/modules/timeline/lib/review-audience-fixture";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";

test("the review suite runs on one clock: Timeline's fixture today equals the pinned calendar frame", () => {
  assert.equal(
    REVIEW_SUITE_FIXTURE.reviewToday,
    PINNED_REVIEW_CALENDAR_FRAME.today,
  );
  // The frozen public projection served at /s/[token] in review mode must
  // carry the same today as the owner surfaces — the two-routes-one-clock
  // guarantee, cross-checked at the DTO level.
  assert.equal(
    REVIEW_AUDIENCE_TIMELINE_DTO.today,
    PINNED_REVIEW_CALENDAR_FRAME.today,
  );
  // The fixture's last-updated stamp must not postdate the review "today",
  // or owner surfaces show an update from the future.
  assert.ok(
    REVIEW_SUITE_FIXTURE.lastUpdatedAt.slice(0, 10) <=
      REVIEW_SUITE_FIXTURE.reviewToday,
  );
});

const publication: AudienceOwnerPublication = {
  id: "publication-1",
  projectSlug: "mara-finn",
  label: "Mara & Finn",
  audienceKind: "couple",
  ownerDisplayLabel: "Shared by Mara & Finn",
  primaryDateLabel: "Wedding day",
  primaryDate: "2026-10-03",
  timezone: "Europe/Dublin",
  state: "published",
  lastUpdatedAt: new Date("2026-07-22T10:00:00.000Z"),
  // Distinct from lastUpdatedAt on purpose: the owner's visibility line says
  // "live since", and that is the day it went live, not the day it moved.
  publishedAt: new Date("2026-07-04T09:00:00.000Z"),
  qualifiedViewCount: 12,
  lastQualifiedViewAt: new Date("2026-07-22T10:30:00.000Z"),
  activeShareCount: 1,
  items: [
    {
      publicId: "later",
      sourceRelation: "tasks-milestone-later",
      title: "Wedding day",
      calendarDate: "2026-10-03",
      state: "later",
      sortOrder: 2,
      divergedAt: null,
    },
    {
      publicId: "done",
      sourceRelation: "tasks-milestone-done",
      title: "Venue chosen",
      calendarDate: "2026-05-12",
      state: "covered",
      sortOrder: 0,
      divergedAt: null,
    },
  ],
};

test("owner preview uses the same strict public projection as the shared artifact", () => {
  const dto = ownerPublicationToTimelineDto(
    publication,
    new Date("2026-07-22T12:00:00.000Z"),
  );

  assert.equal(dto.label, "Mara & Finn");
  assert.equal(dto.today, "2026-07-22");
  assert.deepEqual(dto.sections.map((section) => section.state), ["covered", "later"]);
  assert.equal("qualifiedViewCount" in dto, false);
  assert.equal("workspaceSlug" in dto, false);
});

const effectiveNodes: EffectiveNode[] = [
  {
    id: "private-source-id",
    projectSlug: "mara-finn",
    workspaceSlug: "weddings",
    title: "The Orchard reserved",
    status: "shipped",
    targetDate: "2026-04-18",
    sourceTargetDate: "2026-04-18",
    sortOrder: 1,
    lane: "Shipped",
    audienceState: "covered",
    sourceAudienceState: "covered",
    audienceStateOverride: null,
    hidden: false,
    laneOverride: null,
    labelOverride: null,
    dateOverride: null,
    dateOverrideMode: "inherit",
    source: "synced",
    driftDetected: false,
    updatedAt: new Date("2026-07-20T09:00:00.000Z"),
  },
  {
    id: "hidden-private-source-id",
    projectSlug: "mara-finn",
    workspaceSlug: "weddings",
    title: "Supplier contact details",
    status: "next",
    targetDate: null,
    sourceTargetDate: null,
    sortOrder: 2,
    lane: "Later",
    audienceState: "later",
    sourceAudienceState: "later",
    audienceStateOverride: null,
    hidden: true,
    laneOverride: null,
    labelOverride: null,
    dateOverride: null,
    dateOverrideMode: "inherit",
    source: "manual",
    driftDetected: false,
    updatedAt: new Date("2026-07-21T09:00:00.000Z"),
  },
];

test("live owner project preview preserves the public allowlist and wedding framing", () => {
  const dto = ownerProjectToTimelineDto({
    project: { slug: "mara-finn", name: "Mara & Finn" },
    workspace: {
      ownerName: "Luna Events",
      templateId: "wedding-planning-workspace",
    },
    nodes: effectiveNodes,
    now: new Date("2026-07-22T12:00:00.000Z"),
  });

  assert.equal(dto.audienceKind, "couple");
  assert.equal(dto.ownerDisplayLabel, undefined);
  assert.equal(dto.label, "Mara & Finn");
  assert.equal(JSON.stringify(dto).includes("Luna Events"), false);
  assert.equal(dto.primaryDate?.date, "2026-04-18");
  assert.equal(dto.sections[0]?.items[0]?.title, "The Orchard reserved");
  assert.equal(dto.sections.flatMap((section) => section.items).length, 1);
  assert.equal(dto.sections[0]?.items[0]?.publicId, "owner-preview-1");
  assert.equal(
    JSON.stringify(dto).includes("private-source-id"),
    false,
  );
  assert.equal(
    JSON.stringify(dto).includes("Supplier contact details"),
    false,
  );
});

test("review context uses the canonical Tasks workspace and three authorised weddings", () => {
  assert.equal(isReviewSuiteWorkspaceId("demo-ws"), true);
  assert.equal(isReviewSuiteWorkspaceId(demoWorkspace.slug), false);
  assert.equal(demoWorkspace.suiteWorkspaceId, REVIEW_SUITE_FIXTURE.workspace.id);
  assert.equal(demoWorkspace.name, "The Orchard, events");
  assert.equal(demoProjects.length, 3);
  assert.deepEqual(
    demoProjects.map(({ slug, name }) => ({ slug, name })),
    REVIEW_SUITE_FIXTURE.projects.map(({ slug, name }) => ({ slug, name })),
  );
  assert.ok(
    demoProjects.every(
      (project) =>
        project.workspaceSlug === demoWorkspace.slug &&
        project.sourceTasksWorkspaceId === REVIEW_SUITE_FIXTURE.workspace.id,
    ),
  );
});

test("review owner artifact is the approved Mara and Finn public projection", () => {
  const dto = ownerProjectToTimelineDto({
    project: {
      slug: REVIEW_PRIMARY_PROJECT.slug,
      name: REVIEW_PRIMARY_PROJECT.name,
    },
    workspace: {
      ownerName: REVIEW_SUITE_FIXTURE.workspace.ownerName,
      templateId: REVIEW_SUITE_FIXTURE.workspace.templateId,
    },
    nodes: demoEffectiveNodes(demoWorkspace.slug),
    settings: {
      publicationId: "demo-audience-publication",
      label: REVIEW_PRIMARY_PROJECT.name,
      audienceKind: "couple",
      ownerDisplayLabel: `Shared by ${REVIEW_PRIMARY_PROJECT.name}`,
      primaryDateLabel: REVIEW_SUITE_FIXTURE.primaryDate.label,
      primaryDate: REVIEW_SUITE_FIXTURE.primaryDate.date,
      timezone: "Europe/Dublin",
    },
    now: new Date(`${REVIEW_SUITE_FIXTURE.reviewToday}T12:00:00.000Z`),
  });

  assert.equal(dto.label, "Mara & Finn");
  assert.equal(dto.ownerDisplayLabel, "Shared by Mara & Finn");
  assert.deepEqual(dto.primaryDate, REVIEW_SUITE_FIXTURE.primaryDate);
  assert.deepEqual(
    dto.sections.flatMap((section) =>
      section.items.map((item) => ({
        title: item.title,
        date: item.date ?? null,
        state: item.state,
      })),
    ),
    REVIEW_TIMELINE_MILESTONES.map(({ title, date, state }) => ({
      title,
      date,
      state,
    })),
  );
  assert.deepEqual(
    dto.sections.map(({ state, label, items }) => ({
      state,
      label,
      items: items.map(({ title, date, state: itemState }) => ({
        title,
        date: date ?? null,
        state: itemState,
      })),
    })),
    REVIEW_AUDIENCE_TIMELINE_DTO.sections.map(({ state, label, items }) => ({
      state,
      label,
      items: items.map(({ title, date, state: itemState }) => ({
        title,
        date: date ?? null,
        state: itemState,
      })),
    })),
  );

  const serialized = JSON.stringify(dto);
  const publicSerialized = JSON.stringify(REVIEW_AUDIENCE_TIMELINE_DTO);
  assert.equal(serialized.includes(REVIEW_SUITE_FIXTURE.workspace.id), false);
  assert.equal(serialized.includes(demoWorkspace.slug), false);
  assert.equal(
    REVIEW_TIMELINE_MILESTONES.some(({ sourceId }) =>
      serialized.includes(sourceId),
    ),
    false,
  );
  assert.equal(publicSerialized.includes(REVIEW_SUITE_FIXTURE.workspace.id), false);
  assert.equal(publicSerialized.includes(demoWorkspace.slug), false);
  assert.equal(
    REVIEW_TIMELINE_MILESTONES.some(({ sourceId }) =>
      publicSerialized.includes(sourceId),
    ),
    false,
  );
  assert.equal(
    REVIEW_TIMELINE_MILESTONES.filter(
      (milestone) => milestone.state !== "cancelled",
    ).length,
    9,
  );
});

// Public settings are explicit snapshots; private node descriptions and identity never supply them.
test('Master3 owner projection copies only explicit settings and does not leak private node ids',()=>{
 const nodes=demoEffectiveNodes(demoWorkspace.slug).slice(0,2);
 const settings={presentation:{market:'event' as const,onDayNote:'Public owner note'},items:{[nodes[0].id]:{note:'Public milestone note',forYou:true}}};
 const projected=ownerProjectToTimelineDto({project:{slug:'test',name:'Test'},workspace:{ownerName:null,templateId:null},nodes,presentationSettings:settings,now:new Date('2026-10-18T00:00:00Z')});
 assert.equal(projected.presentation?.onDayNote,'Public owner note');assert.ok(!JSON.stringify(projected).includes(nodes[0].id));assert.equal(projected.sections.flatMap(x=>x.items).find(x=>x.title===nodes[0].title)?.presentation?.note,'Public milestone note');
 const frozen=ownerPublicationToTimelineDto({...publication,presentation:{market:'event',onDayNote:'Frozen'},items:publication.items.map((item,index)=>({...item,...(index===0?{presentation:{note:'Frozen item'}}:{})}))},new Date('2026-10-18T00:00:00Z'));
 settings.presentation.onDayNote='Changed current plan';settings.items[nodes[0].id].note='Changed';assert.equal(frozen.presentation?.onDayNote,'Frozen');assert.equal(frozen.sections.flatMap(x=>x.items).find(item=>item.publicId===publication.items[0].publicId)?.presentation?.note,'Frozen item');
});

test('timed public items inherit the actual publication timezone when presentation omits it',()=>{
 const frozen=ownerPublicationToTimelineDto({...publication,timezone:'America/New_York',items:publication.items.map((item,index)=>({...item,...(index===0?{presentation:{time:'14:00'}}:{})}))},new Date('2026-10-18T00:30:00Z'));
 assert.equal(frozen.presentation?.timezone,'America/New_York');
 assert.equal(frozen.today,'2026-10-17');
});
test('timed owner items inherit the resolved project timezone without sample fields',()=>{
 const nodes=demoEffectiveNodes(demoWorkspace.slug).slice(0,1);
 const projected=ownerProjectToTimelineDto({project:{slug:'test',name:'Test'},workspace:{ownerName:null,templateId:null},nodes,settings:{timezone:'America/New_York'},presentationSettings:{items:{[nodes[0].id]:{time:'14:00'}}},now:new Date('2026-10-18T00:30:00Z')});
 assert.equal(projected.presentation?.timezone,'America/New_York');
 assert.equal(projected.today,'2026-10-17');
});


test("explicit null omits owner credit for both couple and non-couple previews", () => {
  for (const audienceKind of ["couple", "module"] as const) {
    const dto = ownerProjectToTimelineDto({
      project: { slug: "actual-project", name: "Actual project title" },
      workspace: { ownerName: "Orla", templateId: null },
      nodes: effectiveNodes,
      settings: { audienceKind, ownerDisplayLabel: null },
      now: new Date("2026-07-22T12:00:00.000Z"),
    });
    assert.equal(dto.label, "Actual project title");
    assert.equal(Object.hasOwn(dto, "ownerDisplayLabel"), false);
    assert.equal(JSON.stringify(dto).includes("Orla"), false);
  }
});

test("couple previews retain explicit shared names without inferring actor identity", () => {
  const dto = ownerProjectToTimelineDto({
    project: { slug: "wedding", name: "Wedding plan" },
    workspace: { ownerName: "Orla", templateId: "wedding" },
    nodes: effectiveNodes,
    settings: { ownerDisplayLabel: "Aoife & Cian" },
    now: new Date("2026-07-22T12:00:00.000Z"),
  });
  assert.equal(dto.label, "Wedding plan");
  assert.equal(dto.ownerDisplayLabel, "Aoife & Cian");
  assert.equal(JSON.stringify(dto).includes("Orla"), false);
});

test("non-couple previews preserve the legacy credit only when not explicitly suppressed", () => {
  const input = {
    project: { slug: "course", name: "Course milestones" },
    workspace: { ownerName: "Orla", templateId: null },
    nodes: effectiveNodes,
    now: new Date("2026-07-22T12:00:00.000Z"),
  };
  assert.equal(ownerProjectToTimelineDto(input).ownerDisplayLabel, "Shared by Orla");
  assert.equal(
    ownerProjectToTimelineDto({ ...input, settings: { ownerDisplayLabel: "Course team" } }).ownerDisplayLabel,
    "Course team",
  );
  assert.equal(
    Object.hasOwn(ownerProjectToTimelineDto({ ...input, workspace: { ...input.workspace, ownerName: null } }), "ownerDisplayLabel"),
    false,
  );
});

test("a shared page starts in the wording of the Project's current type", () => {
  const template = "wedding-planning-workspace";
  // Changed to "Wedding or private event" after it was made from nothing.
  assert.equal(defaultAudienceKind({ primaryUseCase: "wedding", activeDomain: "wedding", templateId: null }), "couple");
  // A couple whose Project was made general and then became a wedding.
  assert.equal(defaultAudienceKind({ primaryUseCase: "other", activeDomain: "wedding", templateId: template }), "couple");
  for (const primaryUseCase of ["student", "teacher"]) {
    assert.equal(defaultAudienceKind({ primaryUseCase, activeDomain: "student" }), "class");
  }
  // The current type beats the template it was first made from.
  assert.equal(defaultAudienceKind({ primaryUseCase: "small-business", activeDomain: "marketing", templateId: template }), "module");
  assert.equal(defaultAudienceKind({ primaryUseCase: "venue", activeDomain: "wedding", templateId: template }), "module");
  // With no type to read, the template still answers for a wedding.
  assert.equal(defaultAudienceKind({ templateId: template }), "couple");
});

test("an unknown Project type is Project wording, never Class", () => {
  for (const facts of [{}, { templateId: null }, { primaryUseCase: "something-new" }, { activeDomain: "freelance" }]) {
    assert.equal(defaultAudienceKind(facts), "module");
  }
});

test("creating a preview never hands the form to React's reset", () => {
  const manager = readFileSync(new URL("../app/audience/audience-manager.tsx", import.meta.url), "utf8");
  assert.match(manager, /<form action=\{createAction\} onSubmit=\{createKeepingForm\}/);
  const submit = manager.slice(manager.indexOf("const createKeepingForm"), manager.indexOf("return (", manager.indexOf("const createKeepingForm")));
  assert.match(submit, /event\.preventDefault\(\)/);
  assert.match(submit, /startTransition\(\(\) => createAction\(formData\)\)/);
  assert.match(manager, /defaultAudienceKind = "module"/);
});

// ── The big day: owner's final flag, else the target date, else the last dated row ──

const bigDayNodes: EffectiveNode[] = (
  [
    ["n-tasting", "Menu tasting", "2027-03-01"],
    ["n-day", "The wedding day", "2027-06-12"],
    ["n-brunch", "Brunch", "2027-06-13"],
  ] as const
).map(([id, title, targetDate], sortOrder) => ({
  ...effectiveNodes[0],
  id,
  title,
  targetDate,
  sortOrder,
  hidden: false,
  audienceState: "next",
}));

async function finalTitle(input: { primaryDate?: string | null; finalNodeId?: string }) {
  const { buildM4Model } = await import("@/modules/timeline/components/m4/m4-model");
  const dto = ownerProjectToTimelineDto({
    project: { slug: "plan", name: "Invented plan" },
    workspace: { ownerName: null, templateId: "wedding-planning-workspace" },
    nodes: bigDayNodes,
    now: new Date("2027-01-10T12:00:00.000Z"),
    settings: {
      ownerDisplayLabel: null,
      ...(input.primaryDate ? { primaryDate: input.primaryDate } : {}),
    },
    ...(input.finalNodeId
      ? { presentationSettings: { items: { [input.finalNodeId]: { final: true } } } }
      : {}),
  });
  const model = buildM4Model(dto, { viewer: "owner" });
  return { dto, title: model.marks.find((mark) => mark.isFinal)?.title };
}

test("the countdown points at the target date, not the last dated row", async () => {
  const { dto, title } = await finalTitle({ primaryDate: "2027-06-12" });
  assert.equal(dto.primaryDate?.date, "2027-06-12");
  assert.equal(title, "The wedding day");
});

test("with no target date the last dated row is still the final one", async () => {
  const { dto, title } = await finalTitle({});
  assert.equal(dto.primaryDate?.date, "2027-06-13");
  assert.equal(title, "Brunch");
});

test("owner final flag still outranks the target date", async () => {
  const { title } = await finalTitle({ primaryDate: "2027-06-12", finalNodeId: "n-tasting" });
  assert.equal(title, "Menu tasting");
});

test("a target date with no row on it falls back to the last dated row", async () => {
  const { title } = await finalTitle({ primaryDate: "2027-08-01" });
  assert.equal(title, "Brunch");
});

// ── The big day is drawn before its row is saved, by the Project page's rule ──

const BIG_DAY = { nodeId: "manual:plan:big-day", title: "The wedding day" };

async function drawn(input: { nodes: EffectiveNode[]; primaryDate: string }) {
  const { buildM4Model } = await import("@/modules/timeline/components/m4/m4-model");
  const dto = ownerProjectToTimelineDto({
    project: { slug: "plan", name: "Invented plan" },
    workspace: { ownerName: null, templateId: "wedding-planning-workspace" },
    nodes: input.nodes,
    now: new Date("2027-01-10T12:00:00.000Z"),
    settings: { ownerDisplayLabel: null, primaryDate: input.primaryDate, bigDay: BIG_DAY },
  });
  const model = buildM4Model(dto, { viewer: "owner" });
  const items = dto.sections.flatMap((section) => section.items);
  return {
    model,
    titles: items.map((item) => `${item.date}|${item.title}`),
    drawnOnes: items.filter((item) => item.publicId === "owner-preview-big-day").length,
  };
}

test("a target date with no saved row is drawn as the big day on first paint", async () => {
  const none = await drawn({ nodes: [], primaryDate: "2027-08-01" });
  assert.deepEqual(none.titles, ["2027-08-01|The wedding day"]);
  assert.equal(none.drawnOnes, 1);
  assert.equal(none.model.empty, false);
  assert.equal(none.model.counts.total, 1);
  assert.equal(none.model.hero.isWord, false, "a countdown, not Soon");

  const withOthers = await drawn({ nodes: bigDayNodes, primaryDate: "2027-08-01" });
  assert.equal(withOthers.model.marks.find((mark) => mark.isFinal)?.title, "The wedding day");
  assert.equal(withOthers.model.counts.total, 4);
});

test("the big day is not drawn twice, nor against the owner's own call", async () => {
  // A shown date already sits on the day.
  assert.equal((await drawn({ nodes: bigDayNodes, primaryDate: "2027-06-12" })).model.counts.total, 3);
  // The owner has the row and hid it, cancelled it, or moved it.
  const row = { ...bigDayNodes[0], id: BIG_DAY.nodeId, title: "The wedding day", targetDate: "2027-08-01" };
  for (const held of [
    { ...row, hidden: true },
    { ...row, audienceState: "cancelled" as const },
    { ...row, targetDate: "2027-08-08" },
    { ...row, targetDate: null },
  ]) {
    assert.equal((await drawn({ nodes: [held], primaryDate: "2027-08-01" })).drawnOnes, 0);
  }
});

test("today follows the reader's time zone, as the Project page does", () => {
  const at = (readerTimeZone?: string) =>
    ownerProjectToTimelineDto({
      project: { slug: "plan", name: "Invented plan" },
      workspace: { ownerName: null, templateId: null },
      nodes: [],
      // 19:30 in New York on 11 Dec; already 12 Dec in Dublin.
      now: new Date("2026-12-12T00:30:00.000Z"),
      settings: { ownerDisplayLabel: null, ...(readerTimeZone ? { readerTimeZone } : {}) },
    }).today;
  assert.equal(at("America/New_York"), "2026-12-11");
  assert.equal(at("UTC"), "2026-12-12");
  assert.equal(at(), "2026-12-12", "unchanged when no reader zone is passed");
});
