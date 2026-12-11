import { createHash } from 'node:crypto';
import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from './db/timeline-client';
import { projects, tasks, nodeOverlays, workspaces, timelineProjectPresentation, timelinePublicationPresentation, timelinePublications, timelinePublicationItems } from './db/timeline-schema';
import { validateMaster3ProjectSettings, type Master3ItemPresentation, type Master3ProjectSettings } from '../lib/master3-presentation';

/** The three optional milestone details the plan editor sets. Empty or null clears one. */
export type MilestoneDetailsPatch = Readonly<{ time?: string | null; place?: string | null; note?: string | null; forYou?: boolean | null }>;
const DETAIL_KEYS = ['time', 'place', 'note'] as const;

/**
 * Merge a details patch into one milestone's presentation. Pure, so the rule
 * is tested without a database: other keys (final, forYou, short...) stay as
 * they are, an empty value removes its key, and an item left empty is dropped.
 */
export function mergeMilestoneDetails(settings: Master3ProjectSettings, nodeId: string, patch: MilestoneDetailsPatch): Master3ProjectSettings {
    const item: Record<string, unknown> = { ...(settings.items?.[nodeId] ?? {}) };
    for (const key of DETAIL_KEYS) {
        if (!(key in patch))
            continue;
        const value = patch[key];
        if (value !== null && value !== undefined && typeof value !== 'string')
            throw new TypeError('Invalid milestone details');
        const trimmed = typeof value === 'string' ? value.trim() : '';
        if (trimmed)
            item[key] = trimmed;
        else
            delete item[key];
    }
    // "For you": a flag, so it is stored only when on.
    if ('forYou' in patch) {
        const value = patch.forYou;
        if (value !== null && value !== undefined && typeof value !== 'boolean')
            throw new TypeError('Invalid milestone details');
        if (value)
            item.forYou = true;
        else
            delete item.forYou;
    }
    const items: Record<string, Master3ItemPresentation> = { ...(settings.items ?? {}) };
    if (Object.keys(item).length)
        items[nodeId] = item as Master3ItemPresentation;
    else
        delete items[nodeId];
    // Re-validate the whole document: the same allowlist and limits every
    // other writer of this column uses.
    return validateMaster3ProjectSettings({ ...(settings.presentation ? { presentation: settings.presentation } : {}), ...(Object.keys(items).length ? { items } : {}) });
}
/** No new-column selects before the additive migration; old releases remain readable. */
export function createMaster3SettingsStore(database: typeof db) {
    async function available() {
        const rows = (await database.run(sql `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('timeline_project_presentation','timeline_publication_presentation')`)).rows;
        return rows.length === 2;
    }
    async function project(workspaceSlug: string, projectSlug: string): Promise<Master3ProjectSettings | undefined> {
        if (!await available())
            return undefined;
        const [row] = await database
            .select()
            .from(timelineProjectPresentation)
            .where(and(eq(timelineProjectPresentation.workspaceSlug, workspaceSlug), eq(timelineProjectPresentation.projectSlug, projectSlug)))
            .limit(1);
        return row ? validateMaster3ProjectSettings(row.settingsJson) : undefined;
    }
    async function publication(publicationId: string): Promise<Master3ProjectSettings | undefined> {
        if (!await available())
            return undefined;
        const [row] = await database
            .select()
            .from(timelinePublicationPresentation)
            .where(eq(timelinePublicationPresentation.publicationId, publicationId))
            .limit(1);
        return row ? validateMaster3ProjectSettings(row.settingsJson) : undefined;
    }
    async function owner(actorId: string, workspaceSlug: string) {
        const [row] = await database
            .select({
            id: workspaces.slug
        })
            .from(workspaces)
            .where(and(eq(workspaces.slug, workspaceSlug), eq(workspaces.ownerUserId, actorId)))
            .limit(1);
        if (!row)
            throw new TypeError('Timeline not found');
    }
    async function saveProject(actorId: string, workspaceSlug: string, projectSlug: string, value: unknown) {
        await owner(actorId, workspaceSlug);
        if (!await available())
            throw new TypeError('Timeline settings are not available yet');
        const [p] = await database
            .select({
            slug: projects.slug
        })
            .from(projects)
            .where(and(eq(projects.workspaceSlug, workspaceSlug), eq(projects.slug, projectSlug)))
            .limit(1);
        if (!p)
            throw new TypeError('Timeline not found');
        const settings = validateMaster3ProjectSettings(value), now = new Date();
        const [milestones, overlays, workspaceProjects] = await Promise.all([
            database
            .select({
                id: tasks.id
            })
            .from(tasks)
            .where(and(eq(tasks.workspaceSlug, workspaceSlug), eq(tasks.projectSlug, projectSlug), eq(tasks.kind, 'milestone'))),
            database
            .select({
                id: nodeOverlays.nodeId, hidden: nodeOverlays.hidden, source: nodeOverlays.source
            })
            .from(nodeOverlays)
            .where(eq(nodeOverlays.workspaceSlug, workspaceSlug)),
            database
            .select({
                slug: projects.slug
            })
            .from(projects)
            .where(eq(projects.workspaceSlug, workspaceSlug))
            .orderBy(asc(projects.sortOrder)),
        ]);
        const hidden = new Set(overlays.filter(item => item.hidden).map(item => item.id));
        const allowed = new Set(milestones.filter(item => !hidden.has(item.id)).map(item => item.id));
        const fallback = workspaceProjects[0]?.slug ?? workspaceSlug;
        for (const item of overlays) {
            if (item.source !== 'manual' || item.hidden)
                continue;
            let slug = fallback;
            if (item.id.startsWith('manual:'))
                try {
                    slug = decodeURIComponent(item.id.slice(7).split(':', 1)[0]) || fallback;
                }
                catch { /* Existing effective-node fallback semantics. */ }
            if (slug === projectSlug)
                allowed.add(item.id);
        }
        if (Object.keys(settings.items ?? {}).some(id => !allowed.has(id)))
            throw new TypeError('A milestone is outside this timeline');
        await database.transaction(async (tx) => {
            const [current] = await tx
            .select({
                id: workspaces.slug
            })
            .from(workspaces)
            .where(and(eq(workspaces.slug, workspaceSlug), eq(workspaces.ownerUserId, actorId)))
            .limit(1);
            if (!current)
                throw new TypeError('Timeline not found');
            await tx.insert(timelineProjectPresentation)
            .values({
                workspaceSlug, projectSlug, settingsJson: settings, updatedAt: now
            })
            .onConflictDoUpdate({
                target: [
                    timelineProjectPresentation.workspaceSlug, timelineProjectPresentation.projectSlug
                ], set: {
                    settingsJson: settings, updatedAt: now
                }
            });
        }, {
            behavior: 'immediate'
        });
    }
    async function savePublication(actorId: string, workspaceSlug: string, publicationId: string, value: unknown) {
        await owner(actorId, workspaceSlug);
        if (!await available())
            throw new TypeError('Timeline settings are not available yet');
        const [p] = await database
            .select({
            id: timelinePublications.id
        })
            .from(timelinePublications)
            .where(and(eq(timelinePublications.workspaceSlug, workspaceSlug), eq(timelinePublications.id, publicationId)))
            .limit(1);
        if (!p)
            throw new TypeError('Timeline not found');
        const settings = validateMaster3ProjectSettings(value);
        const ids = new Set((await database
            .select({
            id: timelinePublicationItems.publicId
        })
            .from(timelinePublicationItems)
            .where(eq(timelinePublicationItems.publicationId, publicationId))).map(x => x.id));
        if (Object.keys(settings.items ?? {}).some(id => !ids.has(id)))
            throw new TypeError('A milestone is outside this publication');
        const now = new Date();
        await database.transaction(async (tx) => {
            const [snapshot]=await tx.select({settings:timelinePublicationPresentation.settingsJson}).from(timelinePublicationPresentation).where(eq(timelinePublicationPresentation.publicationId,publicationId)).limit(1);
            const previous=snapshot?validateMaster3ProjectSettings(snapshot.settings):undefined;
            const [current] = await tx
            .select({
                id: workspaces.slug
            })
            .from(workspaces)
            .where(and(eq(workspaces.slug, workspaceSlug), eq(workspaces.ownerUserId, actorId)))
            .limit(1);
            if (!current)
                throw new TypeError('Timeline not found');
            await tx.insert(timelinePublicationPresentation)
            .values({
                publicationId, settingsJson: settings, updatedAt: now
            })
            .onConflictDoUpdate({
                target: timelinePublicationPresentation.publicationId, set: {
                    settingsJson: settings, updatedAt: now
                }
            });
            await tx.update(timelinePublications)
            .set({
                updatedAt: now, lastUpdatedAt: now, ...(settings.presentation?.timezone ? {
                    timezone: settings.presentation.timezone
                } : {})
            })
            .where(eq(timelinePublications.id, publicationId));
        if(JSON.stringify(previous??{})!==JSON.stringify(settings)){
            const kind=settings.presentation?.photosUrl && previous?.presentation?.photosUrl!==settings.presentation.photosUrl?'photos':'update';
            const eventKey=createHash('sha256').update(JSON.stringify([settings,Math.floor(now.getTime()/1000)])).digest('hex');
            await queueMaster3PublishedUpdate(tx,{publicationId,kind,eventKey,now});
        }
        }, {behavior:'immediate'});

    }
    /** Atomic field patch: never replay a settings snapshot read by the caller. */
    async function setPublicationReferral(actorId:string,workspaceSlug:string,publicationId:string,enabled:boolean){
        if(typeof enabled!=='boolean')throw new TypeError('Invalid referral preference');
        await owner(actorId,workspaceSlug);
        if(!await available())throw new TypeError('Timeline settings are not available yet');
        await database.transaction(async tx=>{
            const [owned]=await tx.select({id:timelinePublications.id}).from(timelinePublications)
                .innerJoin(workspaces,eq(workspaces.slug,timelinePublications.workspaceSlug))
                .where(and(eq(timelinePublications.id,publicationId),eq(timelinePublications.workspaceSlug,workspaceSlug),eq(workspaces.ownerUserId,actorId))).limit(1);
            if(!owned)throw new TypeError('Timeline not found');
            const [snapshot]=await tx.select({settings:timelinePublicationPresentation.settingsJson}).from(timelinePublicationPresentation).where(eq(timelinePublicationPresentation.publicationId,publicationId)).limit(1);
            const current=snapshot?validateMaster3ProjectSettings(snapshot.settings):{};
            if((current.presentation?.referral??true)===enabled)return;
            const settings=validateMaster3ProjectSettings({...current,presentation:{...current.presentation,referral:enabled}}),now=new Date();
            await tx.insert(timelinePublicationPresentation).values({publicationId,settingsJson:settings,updatedAt:now})
                .onConflictDoUpdate({target:timelinePublicationPresentation.publicationId,set:{settingsJson:settings,updatedAt:now}});
            await tx.update(timelinePublications).set({updatedAt:now,lastUpdatedAt:now}).where(eq(timelinePublications.id,publicationId));
            const eventKey=createHash('sha256').update(JSON.stringify(['referral',settings,Math.floor(now.getTime()/1000)])).digest('hex');
            await queueMaster3PublishedUpdate(tx,{publicationId,kind:'update',eventKey,now});
        },{behavior:'immediate'});
    }
    /**
     * One milestone's time, place and guest note, read and written inside one
     * transaction so a concurrent save of another milestone is never replayed
     * over. The node must belong to this plan (hidden ones included: their
     * details never reach a shared page, because publishing copies only the
     * selected, shown milestones).
     */
    async function setProjectItemDetails(actorId: string, workspaceSlug: string, projectSlug: string, nodeId: string, patch: MilestoneDetailsPatch): Promise<Master3ItemPresentation> {
        await owner(actorId, workspaceSlug);
        if (!await available())
            throw new TypeError('Timeline settings are not available yet');
        const [milestone, overlay, workspaceProjects] = await Promise.all([
            database.select({ id: tasks.id }).from(tasks)
                .where(and(eq(tasks.workspaceSlug, workspaceSlug), eq(tasks.projectSlug, projectSlug), eq(tasks.kind, 'milestone'), eq(tasks.id, nodeId))).limit(1),
            database.select({ id: nodeOverlays.nodeId, source: nodeOverlays.source }).from(nodeOverlays)
                .where(and(eq(nodeOverlays.workspaceSlug, workspaceSlug), eq(nodeOverlays.nodeId, nodeId))).limit(1),
            database.select({ slug: projects.slug }).from(projects)
                .where(eq(projects.workspaceSlug, workspaceSlug)).orderBy(asc(projects.sortOrder)),
        ]);
        if (!workspaceProjects.some(item => item.slug === projectSlug))
            throw new TypeError('Timeline not found');
        // Same effective-node rule as saveProject: a manual milestone belongs
        // to the plan its id names, else to the workspace's first plan.
        const manualHere = (() => {
            const row = overlay[0];
            if (!row || row.source !== 'manual')
                return false;
            let slug = workspaceProjects[0]?.slug ?? workspaceSlug;
            if (nodeId.startsWith('manual:'))
                try {
                    slug = decodeURIComponent(nodeId.slice(7).split(':', 1)[0]) || slug;
                }
                catch { /* Existing effective-node fallback semantics. */ }
            return slug === projectSlug;
        })();
        if (!milestone[0] && !manualHere)
            throw new TypeError('A milestone is outside this timeline');
        let saved: Master3ItemPresentation = {};
        await database.transaction(async (tx) => {
            const [current] = await tx.select({ id: workspaces.slug }).from(workspaces)
                .where(and(eq(workspaces.slug, workspaceSlug), eq(workspaces.ownerUserId, actorId))).limit(1);
            if (!current)
                throw new TypeError('Timeline not found');
            const [row] = await tx.select({ settings: timelineProjectPresentation.settingsJson }).from(timelineProjectPresentation)
                .where(and(eq(timelineProjectPresentation.workspaceSlug, workspaceSlug), eq(timelineProjectPresentation.projectSlug, projectSlug))).limit(1);
            const before = row ? validateMaster3ProjectSettings(row.settings) : {};
            const settings = mergeMilestoneDetails(before, nodeId, patch), now = new Date();
            saved = settings.items?.[nodeId] ?? {};
            if (JSON.stringify(before) === JSON.stringify(settings))
                return;
            await tx.insert(timelineProjectPresentation)
                .values({ workspaceSlug, projectSlug, settingsJson: settings, updatedAt: now })
                .onConflictDoUpdate({
                target: [timelineProjectPresentation.workspaceSlug, timelineProjectPresentation.projectSlug],
                set: { settingsJson: settings, updatedAt: now },
            });
        }, { behavior: 'immediate' });
        return saved;
    }
    async function projectUpdatedAt(workspaceSlug: string, projectSlug: string) {
        if (!await available())
            return undefined;
        const [row] = await database
            .select({
            updatedAt: timelineProjectPresentation.updatedAt
        })
            .from(timelineProjectPresentation)
            .where(and(eq(timelineProjectPresentation.workspaceSlug, workspaceSlug), eq(timelineProjectPresentation.projectSlug, projectSlug)))
            .limit(1);
        return row?.updatedAt;
    }
    return {
        available, project, projectUpdatedAt, publication, saveProject, savePublication, setPublicationReferral, setProjectItemDetails
    };
}
export const master3Settings = createMaster3SettingsStore(db);
/** Server-only schema readiness shared with guest capability composition. */
export async function master3SchemaAvailable(): Promise<boolean> {
    const result = await db.run(sql `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('timeline_project_presentation','timeline_publication_presentation','timeline_guest_subscriptions','timeline_guest_deliveries')`);
    return result.rows.length === 4;
}

/** Durable intent is part of the primary transaction. Only the separate worker performs physical mail. */
export async function queueMaster3PublishedUpdate(
    executor: Pick<typeof db, 'select'|'insert'|'update'|'run'>,
    input: {
        publicationId: string;
        kind: 'update' | 'date_change' | 'photos';
        eventKey: string;
        now?: Date;
    },
): Promise<number> {
    const [publication] = await executor.select({state:timelinePublications.state})
        .from(timelinePublications).where(eq(timelinePublications.id,input.publicationId)).limit(1);
    if(publication?.state!=='published')return 0;
    const {enqueuePublishedGuestUpdate}=await import('./guest-notifications');
    return enqueuePublishedGuestUpdate(executor,input);
}
