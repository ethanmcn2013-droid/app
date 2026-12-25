import type { RunAnswer } from "@/lib/wedding/tools/run-sheet";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { pressed } from "./rules";
import { readPress, sheetFor } from "./run-sheet";

/**
 * In demo and review the sample wedding's run sheet opens for anybody on its
 * list, by their first name: `/day/aoife`. A press is checked and answered as a
 * real one is, on any day, and kept nowhere.
 */
export async function answerSample(code: string, input?: unknown): Promise<RunAnswer> {
  const sample = { rev: 0, ...(await import("@wedding-tools/made/sample")).sample } as unknown as Wedding;
  const who = sample.people.households.flatMap((h) => h.people).find((p) => p.first?.toLowerCase() === code);
  if (!who) return { ok: false, why: "gone" };
  const W: Wedding = { ...sample, run: { ...sample.run, given: [{ id: who.id, name: [who.first, who.last].filter(Boolean).join(" "), on: sample.day.today }] } };
  const sheet = sheetFor(W, who.id)!;
  if (input === undefined) return { ok: true, rev: 1, sheet };
  const press = readPress(input), is = press && pressed(W, press, who.id);
  return is ? { ok: true, rev: 1, sheet: sheetFor(is.W, who.id)! } : { ok: false, why: "invalid", rev: 1, sheet };
}
