import { useRef, useState } from "react";
import type { Couple } from "@/lib/venue-console/types";
import { pair } from "./couple";
import { Dialog } from "./dialog";
import { say } from "./store";
import { Icon } from "./ui";
import { ask } from "./wire";

/** Links asked for on this visit. They are never kept anywhere else. */
const links = new Map<string, string>();
export const keepLink = (id: string, link: string) => {
  links.set(id, link);
};
export const bare = (link: string) => link.replace(/^https?:\/\//, "");

async function linkOf(id: string): Promise<string> {
  const kept = links.get(id);
  if (kept) return kept;
  const reply = await ask({ do: "plan_link", id });
  if (!reply.ok || !reply.made?.link) throw new Error("refused");
  links.set(id, reply.made.link);
  return reply.made.link;
}
/**
 * Safari only lets a page copy while a press is being handled, so the browser
 * is given the promise of the words rather than the words themselves.
 */
async function copyWhenHere(text: Promise<string>): Promise<boolean> {
  text.catch(() => {});
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const blob = text.then((t) => new Blob([t], { type: "text/plain" }));
      blob.catch(() => {});
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    }
  } catch {
    /* tried the older way below */
  }
  try {
    await navigator.clipboard.writeText(await text);
    return true;
  } catch {
    return false;
  }
}
export const copy = (text: string) => copyWhenHere(Promise.resolve(text));

export type Shown = { title: string; link: string };
/** Copies a couple's link. When the browser will not, `blocked` is given the link to show instead. */
export async function copyLink(c: Couple, blocked: (shown: Shown) => void) {
  const link = linkOf(c.id);
  const copied = await copyWhenHere(link);
  const text = await link.catch(() => null);
  // Why it was refused has already been said.
  if (!text) return;
  if (copied) say(`Link for ${pair(c)} copied.`);
  else blocked({ title: `The link for ${pair(c)}`, link: text });
}

/** A link in a field that selects itself, with a button to copy it. */
export function LinkLine({
  link,
  label = "Copy link",
  autoFocus,
}: {
  link: string;
  label?: string;
  autoFocus?: boolean;
}) {
  const [done, setDone] = useState<"copied" | "blocked" | null>(null);
  const code = useRef<HTMLElement>(null);
  const press = async () => {
    if (await copy(link)) {
      setDone("copied");
      setTimeout(() => setDone(null), 2000);
      return;
    }
    setDone("blocked");
    getSelection()?.selectAllChildren(code.current!);
  };
  return (
    <>
      <div className="copyline">
        <code ref={code}>{bare(link)}</code>
        <button type="button" className="btn primary" data-autofocus={autoFocus || undefined} onClick={press}>
          <Icon name={done === "copied" ? "check" : "copy"} />
          {done === "copied" ? "Copied" : label}
        </button>
      </div>
      {done === "blocked" ? (
        <p className="err" role="alert">
          Your browser blocked copying. The link is selected, so copy it by hand.
        </p>
      ) : null}
    </>
  );
}
export function LinkDialog({ shown, onClose }: { shown: Shown; onClose: () => void }) {
  return (
    <Dialog title={shown.title} onClose={onClose}>
      <div className="dialog-body">
        <p className="lead">Your browser would not copy it from there. Copy it here instead.</p>
        <LinkLine link={shown.link} autoFocus />
      </div>
    </Dialog>
  );
}
