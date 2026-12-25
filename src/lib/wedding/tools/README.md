# One wedding, and where each field of it is kept

Guests, Money, Seating and Run sheet work on one wedding, `W = { rev, day, people, money, room, run }`. Its fields and their types are in `wedding.ts`, the way it goes over the wire is in `door.ts`, and `src/server/wedding/tools/rows.ts` turns the rows into it and back.

## How a row and its `more` go together

- A column says what it always said. Home, Calendar, the venue and the screens from before go on reading the columns.
- `more` is one text column with JSON in it. It has only what no column can say. The tables below name its keys.
- When the two disagree, somebody wrote the column later, on a page that knows no `more`, and the column wins. Where that matters `more.at` is a short sum of the columns it was written beside.
- A row that would read back as anything but what it was made of has the thing itself in `more.whole`. So nothing is ever almost kept.
- No `more` at all: the tools have never written this row, and what they want to know is worked out from the columns. The same goes for a household with `more.old`: only its link was made anew.

Money is whole cents. A date is `2027-06-12`.

## day

| Field | Kept in |
| --- | --- |
| `couple`, `called`, `host` | the project's name, and the first names of those who plan it. No step may change them |
| `day` | the project's date (`wedding-day.ts`). No step may change it |
| `place`, `where`, `at`, `eveningAt` | `wedding_settings`: `venue`, `place`, `ceremony_time`, `evening_time` |
| `replyBy`, `seats`, `meals` | `wedding_settings`: `reply_by`, `dinner_places`, `meals_on` |
| `finalBy` | `wedding_settings.more.day` |
| `cur`, `today` | the project's currency, and the day where the reader is. No step may change them |

## people

| Field | Kept in |
| --- | --- |
| `households` | `wedding_households`, in the order of `created_at`, or of `more.nr` where that isn't it |
| `apart` | `wedding_seat_rules` with the kind `apart` |
| `asking`, `looked`, `told`, `off`, `us` | `wedding_settings.more.people`. `off` is who was taken off the list, whole, for Undo. `us` is what the two of the couple eat |
| `ids` | nowhere. The demo counts with it, and here it is always `{ h: 0, p: 0 }` |

A household:

| Field | Kept in |
| --- | --- |
| `name`, `group`, `email`, `phone`, `address` | `name`, `group_label`, `email`, `phone`, `address` |
| `note`, `ours` | `reply_note` (what they wrote), `notes` (what the couple wrote) |
| `invited` | `invited_to` |
| `sent`, `sentFor`, `undated` | `invitation` says whether, `more.sent`, `more.for` and `more.undated` say when and to what. On a row from before the tools the day is the one of its first link: `reply_link_at`, or `more.asked` once a link was made or turned off after that |
| `again` | the last one in `last_reminder`, the ones before in `more.again` |
| `care` | `looking_after` is the account. `more.care` when that one of the two has none |
| `came`, `answers` | `more.came`, and how many there are. `reply_via` and `replied_at` have the newest |
| `was`, `newIn`, `fed` | `more.was` (their answers to the other invitation), `more.newIn`, `more.fed` (the last day they were asked what they eat) |
| its reply link | `reply_token_hash`, `reply_token_sealed`, `reply_token_hash_before`, `reply_link_at`, `reply_link_off_at` (`links.ts`). Not part of `W`. For a household that is off the list it waits in `wedding_settings.more.links` |

A person:

| Field | Kept in |
| --- | --- |
| `first`, `last`, `child`, `plusOf` | `first_name`, `last_name`, `is_child`, `plus_one_of` |
| `reply`, `how`, `on`, `before` | `rsvp`, and `more.yes` or `more.no` with how, when and what they said before |
| `diet`, `allergy`, `ate` | `meal` and `dietary`, and `more.food` where those two can't say it |
| `pair`, `needs`, `short` | `more` |

## money

| Field | Kept in |
| --- | --- |
| `budget` | `wedding_settings.budget_cents`. Nobody typed one: the column is empty, and `more.money.shown` has what the tools show |
| `guests.about`, `later`, `usual`, `gone` | `wedding_settings.more.money` |
| `aside` | `wedding_costs`, as on the page from before: the rows with the state `set_aside`, no `more` and no payments. Another sum goes into the first of them, and with none left there is no such row |
| `costs`, their `pays` and `quotes` | `wedding_costs`, `wedding_payments`, `wedding_quotes` |
| `typed` | `wedding_costs.more.asTyped`: the bills as somebody typed them, before the count made something else of them |
| `people` | `wedding_sources`, the couple's own first (`more.own`) |

A cost: `state` is `estimate` (guess), `booked` (agreed, cancelled) or `set_aside` (aside). `amount_cents` is always what it comes to now, because Home and Calendar read it. `more` has `about`, `open`, `each`, `usual`, `typed`, `headWas`, `off` (cancelled: what they kept, gave back and to whom), and `amount` or `plan` where the column says something else than the tools do.

A payment: `amount_cents` is what it comes to now. For what is left of a price that is worked out, and `more.rest` says so. `more` also has `parts` (who paid it), `how`, `typed`, `off`, `asked` and `gave`.

Somebody who gives: `promised_cents` is everything they give, `arrived_cents` what is here. `more.come` has what is still to come, each with its day, and `more.said` what they promised in words.

## room

| Field | Kept in |
| --- | --- |
| `tables` | `wedding_tables`. `x` and `y` are a part of the room's width and height, and `more.xy` has them exactly. `more` also has `rot`, `no`, `of` and `gap` |
| `tables[].seats` | `wedding_seats`. The couple sit there as `couple-1` and `couple-2` (`couplePlaces` in `src/lib/wedding/couple.ts`) |
| everything else | `wedding_settings.more.room` |

## run

What somebody typed, moved, took out or gave away on Run sheet. Everything else on it is worked out from the other parts (`wedding-tools/run/model.js`). It has two tables of its own and is never in `wedding_settings.more`: the release before writes that anew with every save, and would lose it.

| Field | Kept in |
| --- | --- |
| `list`, `given`, `without` | `wedding_run.more`. The couple stand in it as `couple-1` and `couple-2`, as on a chair. `without` is always a list, and empty when nothing is kept off the page: so each of the two can keep something off at the same moment, and both of it stays off. A row that says nothing of it has an empty one |
| `live` | `wedding_run.live`. Beside it `pressed` says when each thing was last pressed, so the later press counts and not the one that arrives later. That is never part of `W`. `late.who` is whoever said so on their page, and goes when the sheet is taken away from them |
| the link of everybody in `given` | `wedding_run_links`: `token_hash`, `token_sealed`, `off_at`, `opened_at` (`run-links.ts`). Not part of `W`. It opens for as long as they stand in `given`. The row stays after that, so Undo brings the same link back |

Whoever has a link opens `/day/<secret>`, a page made by `wedding-tools/hers`. What it gets and what it may send is in `run-sheet.ts` here, and the server makes the one and checks the other in `src/server/wedding/tools/run-sheet.ts`.

## Beside the wedding

| What | Kept in |
| --- | --- |
| which revision it is | `wedding_settings.revision`. Everything that writes a wedding raises it |
| which presses are in it | `wedding_settings.recent_saves`: for 150 pages the first letters of the page's id, its last press, and the revision |
| what was done last, and by whom | `wedding_settings.more.did`: 30 sentences, each with a short sum of the account (`told.ts`) |

## What isn't quite the same after the way through the rows

- `people.ids` is always 0.
- What is here of somebody's money (the gift `<person>-here`) has the day it was read on.
- `promised` of the couple's own money is always `null`. What they typed on a page from before stays in its columns until somebody changes the money, and after that in `more.said`.
- `covers` and a cost's `looking_after` have no place in the tools. The columns stay as they are. While a cost is off, who looks after it waits in `wedding_settings.more.handled`.
- `covers_cost_id` is emptied once that cost is gone. The page from before can't save a gift that points at nothing.
- A cost's `hours` stands in front of its note, and goes into the note when somebody changes that.
- Several sums set aside on a page from before are one sum in the tools. One that has payments shows as a cost.

## When a field is added

Put it into `wedding.ts` and `rows.ts`, say in `check.ts` what may stand in it, and build the engine again (`node wedding-tools/engine.mjs`) when a rule uses it. `rows.test.ts` finds what doesn't come back.
