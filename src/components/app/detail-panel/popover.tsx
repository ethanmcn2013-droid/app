"use client";

import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  anchoredLayerProps,
  type AnchoredDismiss,
} from "@/components/primitives/anchored-layer";
import { cn } from "@/lib/utils";

/** The least room between the layer and the side of the screen. */
const EDGE = 12;

export function Popover({
  trigger,
  children,
  align = "start",
  side = "bottom",
  width = 220,
  className,
  "aria-label": ariaLabel = "Field editor",
  defaultOpen = false,
}: {
  trigger: (props: {
    onClick: () => void;
    "aria-expanded": boolean;
    ref: React.Ref<HTMLButtonElement>;
  }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "start" | "end";
  /** Which side of the trigger the layer opens on. Positioning stays with the
   *  caller's className; this only tells the entrance where the trigger is, so
   *  a popover rendered upward grows from its bottom edge rather than sinking
   *  away from a corner it never touched. */
  side?: "bottom" | "top";
  width?: number;
  className?: string;
  /** Accessible label for the dialog. Callers SHOULD provide a specific
   *  label describing the field being edited (e.g. "Edit assignee").
   *  Defaults to "Field editor" when omitted. */
  "aria-label"?: string;
  /** Opens on arrival, for a link that names this control (Home's "Set a target date"). */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const reduceMotion = useReducedMotion();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  /**
   * How this layer is leaving. State rather than a ref, because the exit
   * variant and AnimatePresence both read it while rendering, and a value
   * render depends on is state by definition — a ref read during render is
   * exactly what the compiler rule forbids. Set in the same handler as
   * `setOpen(false)`, so React batches them and the render that starts the
   * exit already carries the right value: Escape is a command and cuts
   * (motion contract: no animated keyboard commands), everything else takes
   * the short exit.
   */
  const [dismiss, setDismiss] = useState<AnchoredDismiss>("pointer");
  /** How far the layer slides so all of it is on the screen. Zero where it fits. */
  const [slide, setSlide] = useState(0);

  useLayoutEffect(() => {
    const box = open ? triggerRef.current?.getBoundingClientRect() : null;
    if (!box) return;
    const left = align === "end" ? box.right - width : box.left;
    const furthest = document.documentElement.clientWidth - width - EDGE;
    setSlide(Math.max(EDGE, Math.min(left, furthest)) - left);
  }, [open, align, width]);

  function close(reason: AnchoredDismiss = "pointer") {
    setDismiss(reason);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (
        !popRef.current?.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      ) {
        close("pointer");
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close("keyboard");
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span className="relative inline-block">
      {trigger({
        onClick: () => {
          setDismiss("pointer");
          setOpen((v) => !v);
        },
        "aria-expanded": open,
        ref: triggerRef,
      })}
      <AnimatePresence custom={dismiss}>
        {open ? (
          <motion.div
            ref={popRef}
            {...anchoredLayerProps(reduceMotion, dismiss)}
            className={cn(
              "absolute z-50 mt-1.5 rounded-lg border border-line bg-white p-1 shadow-[0_18px_44px_-16px_rgba(20,21,26,0.22),0_0_0_1px_rgba(20,21,26,0.04)]",
              align === "end" ? "right-0" : "left-0",
              className,
            )}
            style={{
              // The anchor: the corner of the layer that touches its trigger.
              transformOrigin: `${side === "top" ? "bottom" : "top"} ${align === "end" ? "right" : "left"}`,
              width,
              ...(align === "end" ? { right: -slide } : { left: slide }),
            }}
            role="dialog"
            aria-label={ariaLabel}
          >
            {children(() => close("pointer"))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
