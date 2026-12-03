# d4: defects and gaps found in the shared foundation

Written by d4 stage 3. d4 does not edit `shared/`; each item says how d4 works around it today. None blocks a frame or
a gate.

1. **`rail.js`, vertical rail with nothing done: Today sits below Next.** A project holding only "Book the boat"
   (18 Sep) and its big day (20 Nov) draws Book the boat above "Today · Thu 16 Jul" on the phone. Mara & Finn, which
   has done milestones, places Today correctly. Not reachable in any of the 24 frames; it shows only after New
   project plus one added milestone, on the phone. d4 does not work around it.
2. **`rail.js`, one milestone sits in the centre.** A project with only its big day draws its single mark centred on
   the rail, where every other final sits at the right end. d4's plan says "New milestone adds the first step" in that
   case, and the first new milestone defaults to halfway between today and the big day. Suggested fix: a lone final
   pins right, like every other final.
3. **`derive.js` has no `addTask` or `addProject`.** Tasks' composer and Projects' New project push into
   `Lab.world.tasks` / `Lab.world.projects` and then make derive tell every view with a no-op change
   (`setTaskStatus(id, "todo")`, `setMilestone(id, finalId, {})`). Every count stays derive's, but two setters would
   make it honest.
4. **`derive.js` has no "projects that need a look".** Projects' summary ("2 need a look") partitions
   `needsALook()` by `kind === "project"`, the same way Home partitions derive's lists for its week strip, so Home and
   Projects always name the same projects. A `projectsNeedingALook()` would remove the last arrangement a view makes.
