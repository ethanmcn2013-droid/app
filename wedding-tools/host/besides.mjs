/* ===== what Home knows besides the wedding =====
   The tasks and the Timeline's dates aren't in the wedding (core/). They come with the page, and this keeps them for Home, as CORE.core.home:
     tasks, columns, people, moments, can     as the server gave them (HomeFirst in src/lib/home/picture.ts), with what was pressed here on top. Whoever presses may write the tasks as well, and tells it here after it
     tick(id), untick(id, column)             it counts here at once, and is told. A promise: is it saved? When it isn't, it is taken back here, and told again
     date(iso)                                the day of the wedding. A promise: true, or why not in words
     on(f)                                    f() after every change of these, from here or from the server. Gives the way to stop
     take(next)                               the server has newer ones. What was pressed here and may not be in them yet stays on top
   first: what the page came with.   way: { today(), tick(task), untick(task, column), date(iso) }. The last three give a promise, of true when it is done there. task: as the server gave it last */
export const besides = (first, way) => {
  let is = first; const seen = new Set(), pressed = new Map(), tell = () => seen.forEach((f) => f()); // pressed: by task, { now, sent }. sent: the server has it, so the next that comes from there has it as well
  const put = (t) => (pressed.has(t.id) ? { ...t, ...pressed.get(t.id).now } : t); let tasks = first.tasks;
  const again = () => { tasks = is.tasks.map(put); tell(); };
  const press = async (id, now, send) => {
    const t = is.tasks.find((t) => t.id === id); if (!t || !is.can.tick) return false; const before = pressed.get(id), mine = { now, sent: false }; pressed.set(id, mine); again();
    let done = false; try { done = (await send(t)) === true; } catch { /* the line is down */ } mine.sent = done; if (!done && pressed.get(id) === mine) { if (before) pressed.set(id, before); else pressed.delete(id); again(); } return done;
  };
  const doneIn = () => (is.columns.find((c) => c.done) || is.columns.at(-1))?.key ?? "done";
  return {
    get tasks() { return tasks; }, set tasks(list) { tasks = list; }, get columns() { return is.columns; }, get people() { return is.people; }, get moments() { return is.moments; }, get can() { return is.can; },
    /* one that repeats has its next date from the server, so until that is here it is only done */
    tick: (id) => press(id, { done: true, column: doneIn(), finished: way.today() }, (t) => way.tick(t)),
    untick: (id, column) => press(id, { done: false, column, finished: null }, (t) => way.untick(t, column)),
    date: async (iso) => { if (!is.can.date) return "Only whoever opened this wedding can set its day."; try { return await way.date(iso); } catch { return "That couldn’t be saved. Try once more."; } },
    on: (f) => { seen.add(f); return () => seen.delete(f); },
    take: (next) => { if (next === is) return; is = next; for (const [id, p] of pressed) if (p.sent) pressed.delete(id); again(); },
  };
};
