# d1 · gaps found in the shared foundation

Found while integrating d1 (stage 3, 3 December 2026). `shared/` is not d1's to edit; these are for the foundation's
owner. Each has a contained workaround inside d1.

## 1 · `Lab.derive` still carries the retired Inbox and My tasks

- **What**: the founder's change of 3 December retires Inbox, My tasks and Notes from the whole front end.
  `D.sidebarCounts()` still returns `inbox` and `myTasks`, `D.inbox()` and `D.myTasks()` are still exported, the
  README's "Today's numbers" still pins "inbox 4, my tasks 9", and the brief's world still holds `inbox[]`.
- **d1's workaround**: d1 reads none of them. The sidebar's Work counts are live projects (`D.activeProjects()`) and
  open tasks (`D.kpis().open`), and those are what tick when a task moves.
- **Fix**: drop the two counts and the inbox from derive and the README (or mark them retired) so no direction can
  draw them by accident; keep `check-world.mjs` in step.

## 2 · Facts views still assemble from lists

- **What**: derive has no names for "projects off course" (off track plus at risk), "guests following across live
  pages" or "colleagues online on this project". Projects and Timeline each filtered `D.needsALook()` and summed
  `D.share(p).following` themselves.
- **d1's workaround**: one place, `Lab.d1.facts` in `d1/shell.js` (`projectsOffCourse`, `liveShares`,
  `followingTotal`, `othersOnline`), so every d1 view asks the same function.
- **Fix**: `D.projectsOffCourse()`, `D.followingTotal()` and an `online(projectId)` in derive, pinned by
  `check-world.mjs`.

## 3 · No `addTask` or `addProject`

- **What**: New task and New project push into `Lab.world` and then emit a change through `setTaskStatus` /
  `addMilestone` so every view hears it.
- **d1's workaround**: contained in the two composers (`d1/tasks.js`, `d1/projects.js`).
- **Fix**: `D.addTask(task)` and `D.addProject(project)` that validate, store and emit.

## 4 · `shared/rail.js` label fit (also found by d2)

- **What**: `widthOf()` measures every label at weight 600 and assumes a two-line wrap, so a done label drawn at 400
  on one line can be wider than the check believed.
- **d1**: not hit in d1's frames (d1's working rails place labels from the stack's own measured boxes, and the plan's
  full rail fits every label at 1440 and 390). Listed so the owner sees it twice.
