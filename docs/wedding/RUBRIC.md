# Wedding tools review rubric (fixed; reuse unchanged every round)

Product: three tools for a couple planning their own wedding (Guests, Money, Seating). The user has never used planning software. Target markets Ireland and the UK. Bar: understood with no onboarding, calm, delightful, world class. Target score: 8.5 or higher on every dimension for every tool.

Evidence
- Frames: this folder, `<tool>-<state>-<d|m>.png` (d = 1440x900, m = 390x844) and `<tool>-light-d.png`. Sample wedding: Mara and Finn, 3 October 2026; "today" is 16 July 2026.
- Live: http://localhost:3218/app/wedding/{guests,money,seating}?workspaceId=demo-project-mara-finn (review mode, sample data, nothing saves; "See the first visit" at the page bottom shows the empty state).
- Source: `src/components/app/wedding/suite/` in `C:\Users\ethan\signal-studio-workspace\worktrees\app\design-wedding-tools`. Read only. Do not edit anything.

Decided, do not relitigate: three tools with these names; one headline per tool with its basis; tabs List/Replies/Numbers, Budget/Payments/Who's paying, views Room/List; hairline lists over cards; side panel on desktop, bottom sheet on phone; words Coming / Not coming / No reply yet, Estimate ("about") / Booked / Paid, Still to seat / Seated; no rings or donuts; seating on a phone is a list; it is a sample, so downloads and saving are switched off.

Dimensions (score each 0 to 10, one decimal allowed, per tool)
1. First glance: in five seconds, does the couple know what this is, where they stand and what to do next?
2. Core task: how easy is the one job the tool exists for (record a household's reply; see what is owed next and mark it paid; put a household at a table)? Count steps and hesitations.
3. Visual craft: hierarchy, spacing, alignment, type, colour, density, polish.
4. Family: does it feel like one product with the other two (header, tabs, panels, buttons, first visit, wording)?
5. Words: plain, warm, specific, no jargon, numbers always say what they are out of.
6. Phone: at 390 wide, readable, reachable, nothing clipped, sensible layout.
7. States and feedback: first visit, empty, saved, undo, mistakes, edge cases.
8. Access: keyboard path, focus, contrast, target size, not colour alone, reduced motion.
9. Delight: a moment the couple would show someone else.

Scoring anchors: 10 = best in class anywhere; 8.5 = ship with pride; 7 = good, visible rough edges; 5 = works but confusing or plain; 3 = broken or misleading.

Report format (all seats, under 600 words)
A. A table: rows = the dimensions in your lens, columns = Guests, Money, Seating. Numbers only.
B. Overall per tool from your lens (one number each) and one sentence why.
C. Findings: at most 15, ranked by how much fixing them would lift a score. Each on one line: `[tool] [dimension] [frame or URL state] problem -> specific fix (expected lift, e.g. +0.5 Phone)`.
D. Hard measurements you took, if your lens asks for them.
E. What must not change.
Score what you see, not what was intended. No padding. If you could not check something, say so rather than guess.
