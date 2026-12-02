# Venue console · visual bar · 2 December 2026

For six designers, each building one bold visual treatment of the locked hybrid. Distilled from the company's own documents. Nothing here is a design. Quotes are verbatim, so a few carry the source's em dashes: never copy that punctuation into the UI.

Path key: `studio/` and `signal-design-system/` (DS) are sibling repositories in the workspace. `app:` is this repository. `lab:` is `docs/design/labs/venue-console-2026-12/`. `elevate:` is `~/.claude/skills/elevate/references/`.

## 1. The register, in the company's words

- `studio/BRAND.md` §5 "Visual register" (amended 2026-07-31, A1): "expressive by default, restraint is the edit. Confident, premium, expressive — edited, not timid. Indigo `#4f46e5` is the anchor, not a cage — its tints, gradients, and supporting tones are welcome when the moment earns them. Motion is a first-class material: use it generously where it clarifies or delights, cut it where it merely decorates. Reach further than feels safe in exploration; restraint is the edit at the end, never the brief at the start. Never cheap: no clutter, no stock effects, no noise."
- Same section, A1.1 (same day, "permanent"): "creativity and emotion outrank restraint. No rule in this register may be used to flatten a genuinely better idea. When a rule and a better idea conflict, the rule goes under review [...] never the idea pre-censored. Design for feeling as much as function: the work should move the person using it (wonder, relief, delight, pride). Voice remains the one standing exception; §3 never bends."
- Workspace `AGENTS.md`, "North star": "Creativity and emotion outrank restraint during exploration. Restraint is the final edit, never the initial brief." Priority order: experience, then design, then utility. "delight is deliberate."
- `studio/BRAND.md` §5 "Reference register": "Aspire to: Apple, Linear, Arc, Notion Calendar, Raycast." "Avoid: Jira, Monday, Tableau, PowerBI, Salesforce."
- `lab:lock.md`, "The founder's objection to the first build": "very underwhelming. It's not world class in front-end design at all. I need for it to be beautiful, delightful." The lock then says: "The palette, the type ramp, the materials, the motion and the delight moments are all open again. 'There is no green' and 'three hues, each with one job' are withdrawn as rules; a treatment may keep them only if it earns them."
- The restrained end, for contrast: DS `docs/01-color.md` opens "One indigo, on white paper, in black ink." `elevate:register.md` defaults to a "monochrome instrument" register but says "A brief can replace this file's palette and materials wholesale (a client with a warm editorial brand should not receive an instrument panel)" and "The words stay warm."
- The measured gate in `lab:elevate.config.json` still carries the first lock (22 colours, weights 400 and 600, eight sizes, three durations). `lab:lock.md` says it "is replaced when the new treatment is chosen". It grades `master.html`, not the treatments in `visual/`.
- Not open: the pick itself (`lab:lock.md` "What was chosen"), the App shell (ink sidebar from 1024px, a top bar and a row of five places below it, no bottom tabs, no drawer), the privacy boundary, and voice.

## 2. Colour

**Anchor.** "`#4f46e5` is the brand. The same hex from a 16-pixel favicon to a billboard." (DS `docs/01-color.md`, "The accent".)

| Group | Sanctioned values | Source |
|---|---|---|
| Indigo ramp | 50 `#eef2ff` · 100 `#e0e7ff` · 200 `#c7d2fe` · 300 `#a5b4fc` · 400 `#818cf8` · 500 `#6366f1` · **600 `#4f46e5`** · 700 `#4338ca` · 800 `#3730a3` · 900 `#312e81` | DS `tokens/tokens.css` v2.1.0 |
| Accent roles | `--accent` `#4f46e5` · `--accent-hover` `#4338ca` · `--accent-tint` `#eef2ff` · `--accent-glow` `rgba(79,70,229,0.32)` (focus rings, "key-surface aura") · `--accent-soft` `rgba(79,70,229,0.12)` | same |
| Paper, ink, rules (DS) | paper `#ffffff` `#fafafa` `#f4f4f5` · ink `#111111` `#3f3f46` `#71717a` `#d4d4d8` · hairline `rgba(17,17,17,0.10)` and `0.06` | same |
| Zinc ("charts and decoration only") | `#fafafa` `#f4f4f5` `#e4e4e7` `#d4d4d8` `#a1a1aa` `#71717a` `#52525b` `#3f3f46` `#27272a` `#18181b` `#09090b` | same |
| Status (DS) | done `#10b981` on `#d1fae5` · in flight `#f59e0b` on `#fef3c7` · blocked `#ef4444` on `#fee2e2` · queued is `--ink-faint`, neutral on purpose | same |
| App v3 light, the newest layer | text `#141414` `#474747` `#686868` · border `#e7e7e7` `#d6d6d6` · sunken `#f7f7f7` · fill `#f1f1f1` · control edge `#878787` · accent soft `rgba(79,70,229,0.1)` · danger `#cd2b31` (text `#ac272c`) · warning `#e5a93b` (text `#7d5710`, stroke `#b87d14`) · success `#2f9e6a` (text `#24674a`) · scrim `rgba(10,10,12,0.36)` | `app:src/ds/v3.css`, copied in `lab:foundation.css` |
| Ink sidebar | ground `#141414` · border `#2c2c2c` · text `#ececec` `#b8b8b8` `#8f8f8f` · fills are white at 7%, 6% and 10% · focus on ink `#8b87f8` | `lab:foundation.css` |
| Indigo on dark | `#6366f1` on charcoal `#17171a`, because indigo 600 measures 2.84:1 there and fails 3:1 · `#6f68ee` on ink | `app:docs/brand.md` "App icon" · `elevate:register.md` |
| Ink alpha ladder | type at 1, 0.72, 0.62; decorative 0.28; rules and washes 0.16, 0.08, 0.06, 0.04 | `elevate:register.md` · Tasks master (section 7) |
| Wedding accent | `--aud-wedding` `#be185d` (rose), soft companion mixed at 10% | `studio/BRAND.md` §7 · `app:docs/brand.md` "Color" |
| Dark theme, "designed, not shipped" | paper `#0f0f10` `#161618` `#1d1d20` · ink `#f4f4f5` `#d4d4d8` `#a1a1aa` `#3f3f46` | DS `tokens/tokens.css` |

**Tints, gradients, supporting tones.**
- Welcome "when the moment earns them" (`studio/BRAND.md` §5, A1). That is the newest statement.
- The older rule it loosens: "one earned indigo moment per view [...] If two things are indigo, one of them is lying." The indigo primitives are "reachable only for data visualisation" and stray indigo literals are "drift-gate failures" (DS `docs/01-color.md`). Navigation is never indigo: "Active item: `--ink` at 500 — not indigo" (DS `docs/05-components.md`).
- Rose is sanctioned only for Tasks audience pages and domain packs, "used sparingly". "When in doubt: indigo on the umbrella" (`studio/BRAND.md` §7). Using it in the console is a reach you must argue.
- Status colour "is never load-bearing — every status pill carries a dot and a word" (DS `docs/01-color.md`). The lab keeps state "said in words first, then in fill" (`lab:lock.md`).
- Any value not in the table is declared under an `--x-` name inside your own file, "so it can never be mistaken for a system value" (`lab:foundation.css`; DS `tokens/tokens.css` header).
- Contrast holds against the real composited ground: text AA, controls and focus rings 3:1 (`elevate:register.md` principle 8).

**Forbidden.** "Purple gradients (specifically `rgba(124, 92, 255, ...)` and `#7c5cff`)", "holographic gradients, robot iconography, glow blooms" (`studio/BRAND.md` §5 "Banned visuals"). Retired: antique gold `#c9a96a`, Notes green `#335f54` and mustard (DS `docs/01-color.md` "Retired").

## 3. Type

- **Faces.** "Geist and Geist Mono. Nothing else, anywhere." (DS `docs/02-typography.md`.) Only two files exist here: `lab:fonts/Geist.woff2` and `lab:fonts/GeistMono.woff2`, both variable from 100 to 900. From `visual/` that is `../fonts/`.
- **Weights.** DS: "400 · 500 · 600. Three weights, full stop. [...] There is no 700." `elevate:register.md` and the first lock use 400 and 600 only, with Mono at 400. No source permits 700 or heavier.
- **DS scale** (size / leading / tracking), "Nine named steps [...] there is no tenth": display clamp 44 to 88px / 1.04 / -0.04em · title 30 to 52 / 1.10 / -0.03em · section 24 to 36 / 1.15 / -0.02em · heading 20 / 1.30 / -0.01em · body-lg 17 / 1.60 · body 15 / 1.55 · body-sm 13 / 1.50 · caption 12 / 1.40 / +0.01em · label 11 / 1 / +0.08em, mono, caps, 500. Headings are 600. "Display sizes are for landing and marketing surfaces; in-product hierarchy tops out at `--text-section`."
- **App ramp** (`app:docs/brand.md` "Type"): 11, 12, 13, 13.5, 14, 15, 20, 24, 40px. "We don't ship a 16px body." Tracking -0.02em on display, -0.01em on h2 and h3, normal on body, 0.12em on uppercase eyebrows. Leading by job: 1 (chips, buttons, cells), 1.2 (headings), 1.35 (interface text), 1.55 (prose).
- **First lock ramp** (`lab:lock.md`, reopened): 11, 12, 13, 14, 15, 20, 24, 40. "Every text element declares its leading."
- **Kicker.** "Geist Mono · uppercase · `--text-label` · `--ink-faint` · middot separators." (DS `docs/02-typography.md`.)
- **Numerals.** "Any figure a user might compare — counts, dates, money, durations — renders in Geist Mono with `font-variant-numeric: tabular-nums`." (DS.) The Tasks master refines it: tabular for digits that stack or tick, proportional inside a sentence. Prose says "3 of 8 done", never a percentage (DS `docs/06-voice.md` rule 7).
- **Rules.** Body measure 45 to 75 characters. "Never letterspace lowercase body text." Real quotes and en dashes for ranges. Drift failures: "a heading at 700, a tenth font size, Inter anywhere." A person's words get larger, denser type than the machine's (`elevate:lessons.md`).

## 4. Motion

| Layer | Durations | Curves | Source |
|---|---|---|---|
| DS tokens | `--motion-instant` 80ms · `--motion-fast` 140ms · `--motion-base` 220ms · `--motion-slow` 400ms | `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)` · `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)` | DS `tokens/tokens.css`, `docs/04-motion.md` |
| App springs | | `--spring-snap` `cubic-bezier(.2, .9, .2, 1.2)` · `--spring-soft` `cubic-bezier(.32, .72, 0, 1)` · `--spring-glide` `cubic-bezier(.16, 1, .3, 1)` | `app:docs/brand.md` "Motion" |
| App v3 | | `--v3-ease` `cubic-bezier(0.2, 0.8, 0.2, 1)` | `lab:foundation.css` |
| First lock (reopened) | 0.12s · 0.2s · 0.32s | `--m-ease` `cubic-bezier(0.2, 0.8, 0.2, 1)` · `--m-ease-settle` `cubic-bezier(0.32, 0.72, 0, 1)` | `lab:foundation.css`, `lab:lock.md` |

- **Stance.** "A first-class material, generous where it clarifies or delights, cut where it merely decorates [...] Restraint is the edit applied after the reach, not a ceiling on it." (`studio/BRAND.md` §5 "Motion".) The older DS line: "Every animation answers 'what just happened?' or 'where did that come from?' — if it answers neither, delete it."
- **DS principles** (`docs/04-motion.md`): "Causality, not decoration." "Nothing loops", except the five wordmark gestures. "Transform and opacity only" on interaction paths. Long narrative animation "never ships inside a product."
- **The carry** (`app:docs/COMPONENT_AND_MOTION_PLAYBOOK.md` §5, research, not adopted tokens): "Things in Signal Studio are carried from one place to the next. They are never destroyed and rebuilt." Test: "is something being carried, or is something being performed?" Laws: nothing that survives a change is redrawn; the object leads and the container follows; frequency sets amplitude; "Motion may never be the reason to wait."
- **Frequency budget** (playbook §6.3). Frequent (hover, press, focus): 80ms, 0px travel, scale 0.98 to 1.02, no bounce. Occasional (open, move, create): 220ms, 8px, scale 0.96 to 1.04, bounce up to 0.15. Rare (a threshold a few times a day or less): 480ms, 16px, scale 0.9 to 1.1, bounce up to 0.35, blur up to 4px. "Bounce above 0.35 is not available."
- **Spring names** (playbook §6.2, visual duration / bounce): crisp 0.14 / 0 · carry 0.22 / 0.12 · arrive 0.32 / 0.24 · reward 0.48 / 0.35.
- **Page budget** (`studio/docs/experience/DELIGHT_MOTION_CONTRACT.md`, marketing scope): "One dominant motion idea per page." Press is `scale(0.98)` for 140ms. Hover movement runs on fine pointers only.
- **Reduced motion.** "`prefers-reduced-motion` zeroes every duration" (DS). `lab:foundation.css` forces every animation and transition to 0.001ms. The settled state renders at once and "the still version stays fully legible" (`studio/BRAND.md` §5.1). Words and colour stay, travel goes.
- **Loading** (DS `docs/04-motion.md`): static skeleton matching the final geometry, "No fake progress, no fake data", no shimmer outside Timeline.

## 5. Voice

Source of truth: `studio/BRAND.md` §3. "Four absolutes. Never, no exceptions":
- "Em dashes. Banned in all front-facing copy. Use a comma, colon, or full stop. Title separators use a middot `·`, never an em dash."
- "Cringe marketing. Banned. No hype, no 'finally', no 'supercharge', no exclamation-point energy, no 'unlock your potential'."
- "Cringe copy. Banned. If it would make you wince reading it aloud to a skeptical tradesperson, cut it."
- "Jargon. Banned. AI-marketing, SaaS-fluff, PM, and engineering jargon (lists below). Say it the way the 80% would."

Cadence: declarative, about a 7th-grade reading level, verbs over nouns, concrete over abstract, "No exclamation marks. Anywhere. Confidence doesn't shout." Tone: not "Task overdue." but "This may need attention."

Banned words, verbatim from `studio/BRAND.md` §3 "Banned words and phrases":

```
AI-marketing register
- AI · AI-powered · AI-aware · machine learning
- intelligent (when describing the system) · smart (when describing the system)
- copilot · agent · assistant
- moves itself · thinks · knows · decides · predicts · recommends · autonomous
- automatically (when implying decision-making — "auto-saves" is fine, "automatically prioritizes" is not)
SaaS-marketing fluff
- best-in-class · world-class · industry-leading · cutting-edge
- seamless · turnkey · robust · enterprise-grade
- transform · revolutionize · reimagine · unleash · supercharge
- pleasure · delight (when describing UX)
- synergy · leverage (as a verb)
- 3-adjective trios in any order
PM jargon
- epic · sprint · story · story point · burndown · burn rate · backlog grooming
- stakeholder · MVP (in body copy) · "blocker" in the agile sense (Timeline uses "blocker" in its plain-English public-timeline meaning — that's different and stays)
- Kanban · Scrum · Agile (capitalized as method names)
Tech jargon on user-facing pages (security/docs pages can carry technical terms)
- API · webhook · endpoint · schema · OAuth · JWT · SSO · SAML
- deploy · build · CI/CD · repo · branch · PR · merge · pull request · commit
- WebSocket (use "real-time" instead) · integration (use "connect" or "works with")
```

- Also never, from `app:docs/brand.md` "Voice": thrilled, excited, launching today, huge, amazing, game-changer, revolutionize, disrupt, committed to your privacy, paramount, industry-leading, and any emoji.
- In the interface (DS `docs/06-voice.md`): sentence case everywhere except mono-caps kickers. The middot is the only separator. Buttons are verbs with objects ("Save note"), never "Submit" or "OK". Empty states teach in one sentence, then offer one action. Errors say what happened and what to do. "Nothing exclaims."
- In this lab (`lab:brief.md` "Decided", "What binds"): the interface says **plan**; "code" only where a couple types one. No price anywhere. No GDPR claims. Invented venue and couples only, exactly as `lab:fixture.js` gives them.

## 6. Delight

- **The rule.** "Delightful moments require an explicit animate-or-restrained verdict." (`app:AGENTS.md`, "Product, design and access contracts".) Workspace `AGENTS.md`: "delight is deliberate."
- **There is no delight catalog.** No `DELIGHT_CATALOG.md` exists in this worktree, the main app checkout or Studio. `app:docs/design/FLOOR_CANON.md` "History" records that on 2026-08-22 the founder retired `docs/DELIGHT_CATALOG.md` and `docs/design/TASKS_DELIGHT_MOTION_CONTRACT.md`: "What survives is taste: the north star, the quality council, and this page." The last text is in git only (`git show cbb895bd^:docs/DELIGHT_CATALOG.md`). `studio/AGENTS.md` still points at `app/docs/DELIGHT_CATALOG.md`. That pointer is stale. Studio keeps `docs/experience/DELIGHT_MOTION_CONTRACT.md` and `MARKETING_DELIGHT_LEDGER.md`, for marketing pages only.
- **Verdict format**, as every lab here writes it (`lab:notes-a.md`, `notes-b.md`, `notes-c.md`, `notes-master.md`): one table row per moment, `Moment | Verdict | How`. The verdict is **animate** or **restrained**. An animate row states the trigger and when it must not fire, the duration, the curve, the distance, and what reduced motion shows. A restrained row states the reason, "explicitly decided, not forgotten" (retired catalog). Founder-verdict example from the retired catalog, S9: "animate, restrained. Fires only when `completed` increases (never on mount, filter change, or a decrease); one 280ms accent-tint pass [...]; `prefers-reduced-motion` removes it."
- **Recorded moments for giving something or finishing an act:**

| Moment | Verdict on record | Source |
|---|---|---|
| The card lands on the given moment | animate: one settle onto the stack, once, a few pixels and under a degree. About 240ms in `notes-b.md`, 0.32s on the soft curve in `notes-master.md` | `lab:notes-b.md`, `lab:notes-master.md` |
| The new line is written into the register | animate: the row opens over 220ms and holds an indigo tint about two seconds; reduced motion keeps the tint | `lab:notes-a.md`, `lab:notes-master.md` |
| Names appear on the card and email as typed | restrained: instant. "The delight is that it is true." | `lab:notes-b.md` |
| "Copied" on a copy button | restrained in B and the master, "Animate, minimal" in A: a word swap for 1.4 to 1.6s, no toast, no tick, no colour | `lab:notes-a.md`, `lab:notes-b.md`, `lab:notes-master.md` |
| The card prints at true size (A6, 105mm) | restrained: "The delight is in the hand, not on the screen." | `lab:notes-b.md` |
| Something becomes visible to other people (publish, share receipt) | adopt: "A real threshold", the drawn check at the reward spring; "deserves weight" | playbook §10 · retired catalog T9 |
| Completing one item | circle dips to 0.86, the check draws 60ms later, counts settle, 320ms, "No colour, no bounce" | `app:docs/design/labs/tasks-2026-08/floor.html` |
| A count that advanced | animate, restrained: one 280ms accent-tint pass, only when the number rises | retired catalog S9 |
| The last problem clears | animate, restrained: words speak once in the success tone, then leave | retired catalog S10 |
| First completion ever | keep, "fires exactly once, ever" | playbook §10 |
| A couple starting their plan | restrained: "The venue is almost never watching at that moment." | `lab:notes-a.md` |

- **Refused** (playbook §10; retired catalog ground rules; `studio/BRAND.md` §5.1): confetti anywhere, a celebration for a frequent act, streaks and counters, sound, celebrating creation. `lab:lock.md` names "no moment of delight" as a failing of the first build, so every treatment needs at least one earned moment with a written verdict.

## 7. What has scored 9 or above

Plainly: nothing in this system has passed the 9.5 gate, and one seat score of 9 is on record. Two labs carry a `panel.json`: `app:docs/design/labs/tasks-2026-08/` (eleven rounds; the copy in the main app checkout is the same lab) and this lab (`rounds: []`, not graded yet). There is no second or third scored lab to draw on.

- **Tasks lab record.** Floor by round: 6.3, 7.1, 7.2, 7.2, 6.3, 7.1, 7.4, 8.3, 8.6, 8.5, 8.1 (final). Seat highs: UI composition 9.0 (round 8), typography 8.9, UX 8.9, brand 8.9, interaction 8.7, taste 8.7, measured evidence 8.7. Its lock is `app:docs/design/FLOOR_CANON.md` (flat card, soft radius, compact density, subtle indigo, calm type), its directions are `DIRECTIONS.md`, its master is `floor.html`.
- **Material.** An ink floor `#111111` holding one white sheet at 16px radius and an 18px inset. The rail is "a lighter cut in the same material": white at 7% with a 10% inner line. One 28px leading edge that every element in the sheet resolves to. The direction picked was the one `DIRECTIONS.md` calls "the one that reaches furthest".
- **Colour.** Three values and their alphas only. State by ink density and fill: overdue is a filled ink chip with white type ("The loudest object"), due today is outlined at 600, indigo marks the next milestone and nothing else in the work, plus the wordmark’s 4.5px dot and the focus ring.
- **Type.** Geist 400 and 600. Sizes 10 to 19px (22 in the expressive preset). One tracking curve by size: -0.026em at 19px, -0.022em at 18, -0.016em at 15, -0.014em at 14, -0.010em at 13, -0.006em at 12, 0 at 11, +0.008em reversed out of ink. Mono counts at 11px with +0.1em. `font-feature-settings: "ss01", "cv01"`.
- **Elevation.** Borders are 1px rings in `box-shadow`, so a hover never moves layout. Stacked micro-shadows on their own alpha ladder (2, 3, 6, 8, 16%). "One heavy shadow exists in this product. It is a card in flight."
- **Motion.** One duration (140ms) and one curve (`cubic-bezier(0.23, 1, 0.32, 1)`) for everything, tooltips leaving in 50ms. One 320ms completion beat. A 260ms flight with both trays moving on the same curve and duration.
- **What bought the 9.0 round** (round 8, mean 7.67 to 8.53): every drawn control works or says why it does not; a finished card steps back as a whole so its rank survives; the one designed moment reads as one event; filtered columns say what they show.
- **Ceilings the seats named.** Taste, round 4: "an extremely well-made kanban that happens to contain wedding words". Typography, round 7: 8.7 "unless the card gets a real measure". Final round, left standing: "Emptiness has no design." The master's own comment: "the only thing designed to be felt was bad news". Restraint alone has never taken taste or brand past 8.9 here.
- **Other graded work, none at 9.** The project header panel "did not reach its 9.5 bar" (`app:CHANGELOG.md`, T·140). Nine reviewers graded the shipped board "7.2 to 8.4" (`app:CHANGELOG.md`, T·132). A suite panel recorded "Suite floor 6.8/10 against a 9.5 gate" (`app:docs/wave/DECISIONS.md`). The first build of this console was judged by the founder alone (section 1).
- **What costs score before round one** (`elevate:lessons.md`): mid-word clamps, self-contradicting counts, more than one grammar for one fact, dates with no "today" on screen, floating objects that cover controls, a measure checked at 1440 but not 1280, undesigned empty and filtered states.

## 8. Forbidden or rejected before

- Purple gradients and `#7c5cff`, holographic gradients, glow blooms, robot iconography, stock photography or illustration, three-adjective feature grids (`studio/BRAND.md` §5 "Banned visuals").
- Gold `#c9a96a`, Notes green `#335f54`, mustard (retired). Any serif: no serif file exists here, and the serif monogram was rejected on 2026-05-11 (`studio/BRAND.md` §10). Inter, weight 700, a tenth size (DS `docs/02-typography.md`).
- Glass and `backdrop-filter` as a material, SVG "gooey" filters, canvas or WebGL, effect libraries (playbook §3.5, §3.6, §4, scored 3.4 and rejected).
- Hover that translates or lifts, error shake, looping motion, shimmer, fake progress, motion that delays an action (playbook §9; DS `docs/04-motion.md`).
- Confetti, gamification, streaks, sound (section 6).
- "No emoji anywhere", "No metric tile that doesn't earn its pixels", no mac-window chrome on the real app (`app:docs/brand.md` "Refusal list (visual)"). No zebra striping; "cards never nest" (DS `docs/05-components.md`). No mascots (`studio/BRAND.md` §2.3). Chart junk: gradient-filled area charts, 3-D, pie charts, decorative sparklines (`studio/BRAND.md` §5.1, written for HQ).
- In this lab (`lab:lock.md` "What was rejected with it"): the diary as the front door; the light 64px bar and the centred 1160px column on every page; a bottom tab bar; a drawer. The first build's look: "greys, one accent, a small white card, no moment of delight."
- Never on screen (`lab:brief.md` "What binds"): a price, one couple's activity, an hour of day, a ranking, a count under 3 or a rate out of fewer than 5.
- No remote requests: fonts, images and scripts are local or inline, and the shoot fails on a failed request, a console error or sideways scroll (`lab:visual/shoot-visual.mjs`).

## 9. Where the documents disagree

| Topic | The two sides | Newer |
|---|---|---|
| Em dashes | `app:docs/brand.md` "Em-dashes welcome" (2026-05-07) against `studio/BRAND.md` §3 "Banned" (2026-07-03). DS `docs/06-voice.md` rule 6 prints one in its own example | `studio/BRAND.md`. Use none |
| Exclamation marks | DS `docs/06-voice.md` rule 8 allows "One exclamation mark per product" (2026-07-02) against `studio/BRAND.md` "Anywhere" | BRAND, restated by A1.1 on 2026-07-31. Use none |
| How much indigo | DS "one earned indigo moment per view" (2026-07-02) against A1 "the anchor, not a cage" (2026-07-31). The `studio/BRAND.md` header says DS wins on tokens | A1 and A1.1 for register; DS for token names. `lab:lock.md` (2026-12-02) reopens the palette |
| How much motion | DS "delete it" (2026-07-02) against A1 "use it generously where it clarifies or delights" | A1 |
| Paper | `studio/BRAND.md` §5 warm stone `#fafaf7`, "Never pure white in elevated surfaces", against DS "White, locked" (2026-07-02) and v3 white | v3 (2026-10-12) |
| Ink | DS `#111111` (2026-07-15) against v3 `#141414` | v3 (2026-10-12) |
| Status hues | `studio/BRAND.md` §5 next `#6366f1`, then DS neutral queued, then v3 `#2f9e6a` `#e5a93b` `#cd2b31`. First lock: "There is no green" | v3 for values. The no-green rule was withdrawn on 2026-12-02 |
| Weights | DS 400, 500, 600 against `elevate:register.md` and the first lock, 400 and 600 | The lock is newer but reopened. 500 is DS-sanctioned |
| Top size in product | DS section step, 24 to 36px, against the app ramp's 40px | App ramp. The ramp is reopened |
| Curves and durations | DS two curves and 400ms slow; app springs; v3 ease; the playbook proposes 480ms and `cubic-bezier(0.2, 0, 0, 1)`, which DS lists as retired | First lock (2026-12-02), reopened. The playbook is research |
| Bounce | `elevate:register.md` "Nothing bounces" against the playbook's budget up to 0.35 and `--spring-snap` overshoot | Playbook (2026-09-08), rare moments only |
| Shadows and radii | DS "Hairlines, not shadows", two shadows, radii 4, 6, 10; against the Tasks master's stacked shadows and v3 radii 6, 8, 12, 16 | v3 and the Tasks master |
| Delight catalog | `studio/AGENTS.md` points at it (2026-08-02); `app:docs/design/FLOOR_CANON.md` retires it | `FLOOR_CANON.md` (2026-08-22) |
| Kicker tracking | `studio/BRAND.md` §5 0.14em at 600; `app:docs/brand.md` 0.12em; DS +0.08em at 500 | DS is the declared token source (2026-07-02). BRAND §5 type is superseded by its own header |
| Numerals | DS "Geist Mono" for any comparable figure against the Tasks master's proportional figures in prose | Tasks master (2026-08) |
