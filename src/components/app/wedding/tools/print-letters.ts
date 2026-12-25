/**
 * The letters of what is printed: Seating's signs, name cards, menus and
 * sheets, and the sheet that looks out from behind the phone in Run sheet. They
 * come with these two and nowhere else, and each file only when something set
 * in it is drawn.
 *
 * Both ask for them by their own names, "Cormorant Garamond" and "Pinyon
 * Script", which is what the font loader calls them in the page too. They draw
 * with these four cuts of the first and no other (print-letters.test.ts).
 */

import { Cormorant_Garamond, Pinyon_Script } from "next/font/google";

export const cormorant = Cormorant_Garamond({ weight: ["500", "600", "700"], style: "normal", subsets: ["latin", "latin-ext"], preload: false, adjustFontFallback: false });
export const cormorantItalic = Cormorant_Garamond({ weight: "500", style: "italic", subsets: ["latin", "latin-ext"], preload: false, adjustFontFallback: false });
export const pinyon = Pinyon_Script({ weight: "400", subsets: ["latin", "latin-ext"], preload: false, adjustFontFallback: false });
