import { TODAY } from "./live";
import { get, reverse, set, type State } from "./state";
import { say } from "./toast";
import { hold, letGo, release, send, settle, type Sendable } from "./wire";
import { uid } from "@/lib/venue-console/room";

export { get, giving, left, may, me, sealOf, set, useStore, type State } from "./state";
export { hush, say, useToast } from "./toast";
export { go, useRoute } from "./route";

/**
 * Do something, write down who did it, and offer to take it back. The page
 * changes at once. `commands` are what make it real: with an Undo on offer
 * they wait here until it has gone, and are never sent if it is pressed.
 */
export function act(
  patch: (s: State) => Partial<State>,
  log: string | null,
  text?: string,
  commands: Sendable | Sendable[] = [],
) {
  settle();
  const list = Array.isArray(commands) ? commands : [commands];
  const was = get();
  set((s) => ({
    ...patch(s),
    log: log ? [{ id: uid(), who: s.me, what: log, on: TODAY }, ...s.log] : s.log,
  }));
  const then = get();
  if (!text) {
    send(list);
    return;
  }
  say(
    text,
    () => {
      letGo();
      set((now) => reverse(was, then, now));
    },
    release,
  );
  hold(list);
}
