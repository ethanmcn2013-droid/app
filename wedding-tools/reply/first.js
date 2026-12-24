/* ===== the first thing that runs =====
   It stands in the head, in words that every browser of the last fifteen years knows, because it is there for when nothing else runs.
     - whoever presses before the page is ready isn't let down: the press is kept, and done as soon as the page can (start.js)
     - somebody whose answer is still on this phone sees the page with their answer in it, never first without (class "wait")
     - when the page never gets ready, because the browser is too old, it says so and the buttons that do nothing are gone (class "dead") */
(function (d, w) {
  var h = d.documentElement, early = [], n = 2166136261, m = 5381, p = w.location.pathname, i;
  /* what this phone keeps has a name that says nothing about the link */
  for (i = 0; i < p.length; i++) { n = Math.imul ? Math.imul(n ^ p.charCodeAt(i), 16777619) : n ^ p.charCodeAt(i); m = (m * 33 + p.charCodeAt(i)) | 0; }
  w.__reply = { key: "reply-" + (n >>> 0).toString(36) + (m >>> 0).toString(36), early: early, on: false };
  d.addEventListener("click", function (e) {
    var t = e.target; if (w.__reply.on) return;
    while (t && t.getAttribute && !t.getAttribute("data-do")) t = t.parentNode;
    if (t && t.getAttribute) early.push(t);
  }, true);
  try { if (w.localStorage.getItem(w.__reply.key)) h.className += " wait"; } catch (e) { /* this browser keeps nothing */ }
  w.addEventListener("load", function () { setTimeout(function () { if (!w.__reply.on) h.className = h.className.replace(" wait", "") + " dead"; }, 60); });
})(document, window);
