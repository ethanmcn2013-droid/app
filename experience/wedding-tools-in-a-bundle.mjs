/**
 * Guests, Money and Seating in a bundle that shows something else.
 *
 * Every page of a wedding can be the way to one of the three, so the left bar
 * and the waiting pages bring their letters, pictures and made files along
 * (src/components/app/wedding/tools). A bundle that isn't made by Next needs
 * three things for that:
 *
 *   the made files     they aren't in Git, so they are made here
 *   toolsLoader        letters and pictures: nothing in these fixtures shows them
 *   toolsDefine        an address for `new URL(file, import.meta.url)`, which a plain script hasn't got
 */
import "../wedding-tools/ready.mjs";

export const toolsLoader = Object.freeze({ ".woff2": "empty", ".webp": "empty" });
export const toolsDefine = Object.freeze({ "import.meta.url": "document.baseURI" });
