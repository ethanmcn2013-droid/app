/* ===== drawing, presses, letters and keys on a guest's page =====
   The rules are those of guests/kit.js, less everything that this page has no use for. What was read when the finger went down is what happens, whatever has become of the button when it comes up: an answer from
   somebody else in the family can come in between. And a second press in the same place was meant for what stood there before */
if (!CAN_GLIDE) { Move.calm = { matches: true }; setAnim(); } // an old phone: everything is simply there
let drawn = false, painting = false; const AFTER = []; // f() after every drawing
const paint = () => { painting = true; try { morph($("#root"), bookish(guestEl(Store.S))); } finally { painting = false; } AFTER.forEach((f) => f()); };
const draw = (o = {}) => { if (!drawn || o.plain || still()) paint(); else carry(paint); drawn = true; };
const field = (k) => $(`[data-k="${k}"]`), focusOn = (k) => { const f = field(k); if (!f) return; f.focus({ preventScroll: true }); try { f.setSelectionRange(1e6, 1e6); } catch { /* not a field with letters */ } };

const press = (does, el) => { const i = does.indexOf(":"), k = i < 0 ? does : does.slice(0, i), a = i < 0 ? [] : does.slice(i + 1).split("|"); ACT[k]?.(...a, ...(a.length < 2 ? Array(2 - a.length) : []), el); };
let held = null, finger = false; const far = (e, o, by = 14) => Math.hypot(e.clientX - o.x, e.clientY - o.y) >= by, doer = (t) => t.closest?.("[data-do]") || null;
addEventListener("pointerdown", (e) => { finger = e.pointerType === "touch"; const b = doer(e.target); held = { b, does: b?.dataset.do, x: e.clientX, y: e.clientY }; }, true);
/* with a mouse the browser says nothing when the button has become another one in between. With a finger it always says it, a little later */
addEventListener("pointerup", (e) => { const h = held; if (h?.b && e.pointerType === "mouse" && !e.button && !far(e, h)) setTimeout(() => { if (!h.done && h === held) pressed({ timeStamp: e.timeStamp, detail: 1, clientX: h.x, clientY: h.y, preventDefault() {} }, h.b, h.does); }); }, true);
addEventListener("click", () => { if (held) held.done = true; }, true);
/* the last press that counted: when, where, and what for. any: the last one at all. walked: they have gone on themselves since then, with Tab or with a letter */
let last = { at: -1e4, any: -1e4, does: "", x: -99, y: -99 }, walked = true;
addEventListener("keydown", (e) => { if (!/^(Enter| |Shift|Control|Alt|Meta)$/.test(e.key)) walked = true; }, true); addEventListener("input", () => { walked = true; }, true);
const slip = (e, b, does = b?.dataset.do) => { const t = e.timeStamp; if (e.detail ? far(e, last, finger ? 44 : 14) : !b || walked) return false; return t - last.any < 350 || t - last.at < 700 && !!b && does !== last.does; };
const counts = (e, does) => { last = { at: e.timeStamp, any: e.timeStamp, does, x: e.detail ? e.clientX : -99, y: e.detail ? e.clientY : -99 }; walked = false; };
const pressed = (e, b, does) => { if (slip(e, b, does)) { e.preventDefault(); last.any = e.timeStamp; return; } if (!b || b.disabled) return; counts(e, does); press(does, b); };
addEventListener("mousedown", (e) => { if (slip(e, doer(e.target))) e.preventDefault(); }, true);
addEventListener("click", (e) => { const h = held, mine = h?.b && e.detail && !far(e, h), b = mine ? h.b : doer(e.target); pressed(e, b, mine ? h.does : b?.dataset.do); });
addEventListener("input", (e) => { const k = e.target.dataset?.type; if (k && !painting) TYPE[k]?.(e.target.value, e.target); });
/* Enter in a field sends it. Not while a letter is still being put together, as in Japanese */
addEventListener("keydown", (e) => {
  const t = e.target; if (e.key !== "Enter" || !t.dataset?.enter || e.shiftKey || e.isComposing || e.keyCode === 229) return; e.preventDefault();
  if (slip(e, t, t.dataset.enter)) { last.any = e.timeStamp; return; } counts(e, t.dataset.enter); press(t.dataset.enter, t);
});
let sizeT = 0; addEventListener("resize", () => { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(() => { land(); draw({ plain: true }); }); });
