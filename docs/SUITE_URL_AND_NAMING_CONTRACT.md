# Signal Studio: names and addresses

**Status:** in force from 24 December 2026. It replaces the July 2026 contract. The decision behind it is `docs/adr/0002-wedding-in-the-path.md`.

## The product

Signal Studio is one app for planning a wedding.

| Place | What it is |
|---|---|
| Home | Overview, Projects, Files and Analytics, as four tabs |
| Tasks | Board, list and calendar |
| Timeline | The dates, and the page guests see |
| Wedding hub | Guests, Money, Seating and Run sheet |

Tasks and Timeline are the two products named outside the app ("Signal Tasks", "Signal Timeline"). Inside it they are "Tasks" and "Timeline". Signal is the company. The `signal` product ID survives in code only. Notes, Inbox, Chat and the Full Briefing are retired and are never linked to.

## One pattern

`https://app.signalstudio.ie/{wedding}/{page}`

`{wedding}` is the wedding's name as it is now, then a hyphen, then the last six characters of its project ID: `aoife-and-conor-3f2b8c`. It is worked out each time and never stored.

How the name part is made (`weddingName` in `src/lib/projects/wedding-address.ts`, the only place that does it):

- "&" and "+" become "and". Fadas and other accents fold, so Seán gives `sean`. Apostrophes drop, so O'Brien gives `obrien`.
- Anything else that isn't a to z or 0 to 9 becomes one hyphen. At most 40 characters, cut at a hyphen.
- A wedding nobody has named gives `wedding`. That is an empty name, the sign-up default "Personal", or its owner's own name on their first project (`src/server/projects/wedding-name.ts`, the only place that decides it). On screen it is "Your wedding".

## Every page, old and new

Each old address goes to one new address, in one step. `{w}` is the wedding.

| Page | Old | New |
|---|---|---|
| Home, Overview | `/app/home` | `/{w}` |
| Home, Projects | `/app/project`, `/app/projects` | `/{w}/projects` |
| Home, Files | `/app/files` | `/{w}/files` |
| Home, Analytics | `/app/analytics` | `/{w}/analytics` |
| Tasks, board | `/app/tasks` | `/{w}/tasks` |
| Tasks, list | `/app/tasks/list` | `/{w}/tasks/list` |
| Tasks, calendar | `/app/tasks/calendar` | `/{w}/tasks/calendar` |
| One task | `/app/task/<id>` | `/{w}/tasks?task=<id>` |
| My tasks | `/app/my-tasks`, `/app/your-work` | `/{w}/my-tasks` |
| Archived tasks | `/app/archived` | `/{w}/archived` |
| Import | `/app/import` | `/{w}/import` |
| Timeline | `/app/timeline` | `/{w}/timeline` |
| One of a wedding's timelines | `/app/timeline/<plan>` | `/{w}/timeline/<plan>` |
| Timeline, as guests see it | `/app/timeline/<plan>/preview` | `/{w}/timeline/<plan>?view=guest` |
| Timeline, private preview | `/app/timeline/<plan>/current-preview` | `/{w}/timeline/<plan>/current-preview` |
| Timeline, with Share open | `/app/timeline/audience` | `/{w}/timeline?share=open` |
| Details of one shared page | `/app/timeline/audience/<id>` | `/{w}/timeline/audience/<id>` |
| Guests | `/app/wedding`, `/app/wedding/guests` | `/{w}/guests` |
| Money | `/app/wedding/money` | `/{w}/money` |
| Seating | `/app/wedding/seating` | `/{w}/seating` |
| Run sheet | None, it is new | `/{w}/run-sheet` |
| The wedding's own page | `/app/project/overview` | `/{w}/overview` |
| Finished-project summary | `/app/projects/<id>/summary` | `/{w}/summary` |
| Settings for the wedding | `/app/settings` | `/{w}/settings` |
| Wedding hub list | `/app/tools/wedding-planner` | `/{w}/tools/wedding-planner` |
| Apps and tools | `/app/tools` | `/{w}/tools` |
| Automations, and one of them | `/app/automations`, `/app/automations/<id>` | `/{w}/automations`, `/{w}/automations/<id>` |
| First setup of a wedding that isn't the open one | `/welcome?workspaceId=<id>` | `/{w}/welcome` |
| Print a board, list or calendar | `/print/board`, `/print/list`, `/print/calendar` | `/{w}/print/board`, `/{w}/print/list`, `/{w}/print/calendar` |
| Print the finished summary | `/print/summary` | `/{w}/print/summary` |
| Review only: the error page | `/app/review-states/broke` | `/{w}/review-states/broke` |

Retired pages:

| Old | New |
|---|---|
| `/app` | `/{w}` |
| `/app/signal/*`, `/app/home/briefing/*`, `/app/brief/*` | `/{w}` |
| `/app/notes/*`, `/app/inbox/*`, `/app/messages/*` | `/{w}` |
| `/app/board`, `/app/tasks/board`, `/app/tasks/timeline` | `/{w}/tasks` |
| `/app/list` | `/{w}/tasks/list` |
| `/app/calendar` | `/{w}/tasks/calendar` |
| `/app/plan`, `/app/plan/<plan>` | `/{w}/timeline`, `/{w}/timeline/<plan>` |
| `/print/timeline` | `/{w}/print/board` |
| `/app?contextVersion=2&workspaceId=<id>` | `/{w}/my-tasks` |

`/{w}/tasks/<id>` is one task as a link to send someone. It opens the same thing: the task, over the board.

What an old address said after its question mark:

| Part | What happens to it |
|---|---|
| `workspaceId` | Becomes the wedding in the path, after its shape is checked |
| `project`, `projectId`, `projectSlug` | Dropped. On Timeline, a plan's short name moves into the path |
| `planningPeriodId`, `sourceProduct`, `contextVersion`, `open=project` | Dropped |
| Everything else, such as `task`, `range`, `view`, `show`, `sort` | Kept as it was |

Addresses that didn't change: `/sign-in`, `/sign-up`, `/welcome`, `/welcome/plan`, everything under `/settings/`, `/share-target`, and the links sent to people (below).

Any other address under `/app` is a 404.

## The rules

1. **One home for the signed-in app:** `app.signalstudio.ie`, with no `/app` in front. Signed-in pages are served on that host only.
2. **The wedding is the first part of the path.** It is never after the question mark. `workspaceId` and `project=` are never written.
3. **Only the last six characters count, and they are an address, not a permission.** The server looks for them among the projects the reader belongs to, then runs the membership check in ADR 0001 section 4. An old or misspelt name still opens the right wedding and forwards to the current one. Missing, forbidden and deleted give one neutral "unavailable". If two of the reader's own projects share the six characters, the name decides; if it can't, the answer is "unavailable". Never guess.
4. **The full ID works in the same place.** `/{id}/tasks` opens for a member and forwards to the named form. Code that has no name to hand uses it.
5. **After the question mark is view state only:** a range, a filter, an open panel. Never who, or which wedding. "Every project" is a view too: `?scope=all`.
6. **Bare addresses forward.** `/app`, `/tasks`, `/guests` and the like find the last wedding the person chose, then their first one, and forward to it. So does `/` for someone signed in. With no wedding at all, they show the page that starts one.
7. **Every old address forwards once,** permanently, after its ID's shape is checked. Old addresses are accepted and never written.
8. **Fixed routes win.** A wedding part ends in a hyphen and six characters, or is a full ID. Any other unknown first part is a 404, not a wedding and not a trip to sign-in. An unknown page inside a wedding says "This page is not here" and keeps search engines out, but its status is 200, because the frame around it has already started to arrive.
9. **One builder.** Every in-app link comes from `weddingUrl` in `src/lib/projects/wedding-address.ts`, or something that calls it. No address is typed by hand.
10. **Names stay out of analytics and error reports.** Google's tag doesn't run on a wedding's pages, because it reads addresses and page titles by itself. An error report gets the page's pattern (`/[wedding]/tasks`), never the address. The referrer policy stays at `strict-origin-when-cross-origin` or stricter.

## Links sent to people

These are public contracts. Their paths and codes don't change, because sent emails, printed codes and calendar feeds depend on them. The long code is what keeps strangers out.

| Link | What it opens |
|---|---|
| `/s/<code>` | A timeline shared with guests |
| `/share/<code>` | A shared board |
| `/invite/<code>` | An invitation to a wedding |
| `/reply/<code>` | A household's reply |
| `/day/<code>` | The run sheet, for somebody the couple gave it to |
| `/redeem/<code>` | A venue's gift |
| `/i/<code>` | An invoice |
| `/p/<short name>` | A published project |
| `/the-wedding`, `/embed/*` | The public sample, and embeds |

Each one has a preview card: who it is from, what it is for, one line, and an image. A card shows no more than the page shows before anyone does anything. All of them stay out of search engines, apart from `/the-wedding`; a published project that isn't a wedding relies on `robots.txt` alone. Where the app shows one of these links to copy, it shows where the link goes and leaves out the code (`src/lib/link-label.ts`).

`tasks.signalstudio.ie` and `timeline.signalstudio.ie` stay alive for links already sent. A signed-in address on either goes to `app.signalstudio.ie`.

`signalstudio.ie` is the one marketing site. Marketing pages are paths on it.

## Where it lives in code

| File | What it holds |
|---|---|
| `src/lib/projects/wedding-address.ts` | The name rule, the wedding part, and the builder |
| `src/lib/projects/old-addresses.ts` | The old-to-new table above |
| `src/lib/product-urls.ts` | The pages, and the three origins |
| `src/server/projects/wedding-route.ts` | Finds the wedding among the reader's own projects |
| `src/lib/link-card.ts` | The preview card for each link sent to people |
| `src/app/(signed-in)/[wedding]/` | The signed-in pages |
| `src/app/[wedding]/` | First setup and the print pages, which have no sidebar around them |
| `src/app/app/[[...path]]/page.tsx` | The forwarder for old and bare addresses |
| `src/proxy.ts` | The sign-in gate |
| `src/lib/suite-contracts.v1.json` | The origins and product entries other repos read |

## Changing an address

1. Give the old address one new one, in the table above and in `old-addresses.ts`.
2. Leave the links sent to people alone.
3. Test it signed out, signed in, on a phone size, on a direct reload, and with Back and Forward.
4. Change this file, the Studio copy and the code in the same release.
