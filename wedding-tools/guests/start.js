/* ===== start =====
   Addresses:  ?w=<wedding>   #k7m2qx, the page one household sees, see keyFor() in say.js.   Inside a claude.ai page only the part after # gets through */
const fromHash = () => { let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch {} UI.reply = h ? byKey(Store.S, h.toLowerCase().replace(/[^a-z0-9]/g, "") || "-")?.id || "nobody" : null; UI.peek = false; UI.g = FRESH_G(); }; // half a link, or one with something behind it, must not open the couple's own list
addEventListener("hashchange", () => { fromHash(); draw({ plain: true }); }); AT_START.push(fromHash);
