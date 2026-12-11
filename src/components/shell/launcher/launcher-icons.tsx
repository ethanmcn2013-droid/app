/**
 * Launcher glyphs: 20px line drawings at 1.5 stroke, currentColor, drawn on
 * a 20px box so they sit beside the shell's 16px set without borrowing a
 * brand. Drive is a generic shape, never the Google mark.
 */
import type { SVGProps } from "react";
import { ShellIcon, type ShellIconName } from "../shell-icons";
import type { ToolGlyph } from "./launcher-catalog";

type GlyphProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: GlyphProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const ToolIcon: Record<ToolGlyph, (props: GlyphProps) => React.ReactElement> = {
  /** Two interlocking rings. */
  rings: (p) => (
    <Svg {...p}><circle cx="7.5" cy="10" r="4.75" /><circle cx="12.5" cy="10" r="4.75" /></Svg>
  ),
  /** A generic drive: a triangle of three strokes. */
  drive: (p) => (
    <Svg {...p}><path d="M7.25 3.5h5.5L17.5 12l-2.75 4.5h-9.5L2.5 12Z" /><path d="M7.25 3.5 12 12h5.5M2.5 12h9.5l-2.75 4.5" /></Svg>
  ),
};

/** Any launcher glyph by name: a tool glyph or a shell icon drawn at 20px. */
export function LauncherGlyph({
  name,
  size = 20,
}: {
  name: ToolGlyph | ShellIconName;
  size?: number;
}) {
  if (name in ToolIcon) {
    const Glyph = ToolIcon[name as ToolGlyph];
    return <Glyph size={size} />;
  }
  const Icon = ShellIcon[name as ShellIconName];
  // The shell set is drawn on 16px; scale the stroke so it lands at 1.5.
  return <Icon size={size} strokeWidth={(1.5 * 16) / size} />;
}
