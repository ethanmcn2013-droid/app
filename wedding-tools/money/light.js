/* ===== the look =====
   Dark, or light when the page has data-theme="light". Every colour is a name in the style sheets, and light.css has the light values, so all of it follows by itself. This is the one place where the tool knows which page has the look. It asks once, while it is up: asleep it is shown another page.
   Another look is there in one frame, whatever they are doing. What is on its way is at its end, as it is after any press (land(), motion.js): the copy of what goes has the old colours written on it, and what comes stays hidden until that copy is gone. And what would fade to its new colour has it at once.
   Letter for letter the same in Guests and Money. Seating has it in its own light.js, with the pictures */
const PAGE = document.documentElement; let lookWas = PAGE.dataset.theme; new MutationObserver(() => {
  if (PAGE.dataset.theme === lookWas) return; lookWas = PAGE.dataset.theme;
  land(); document.querySelector("#ghosts")?.replaceChildren(); for (const a of document.getAnimations()) if (a.transitionProperty && a.pending) a.finish(); // pending: it has begun with the new look, just now
}).observe(PAGE, { attributes: true, attributeFilter: ["data-theme"] });
