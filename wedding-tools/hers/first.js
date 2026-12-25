/* ===== the first thing that runs =====
   It stands in the head. The server has drawn the page by its own clock. Where the phone's clock says something else, or stands in another zone than the server thought, or a press is still waiting on this phone, the page isn't seen until the phone has drawn it: a moment later, and right the first time.
   What this phone keeps has a name that says nothing about the link. When the link is off, that goes too */
(function (d, w) {
  var h = d.documentElement, n = 2166136261, m = 5381, p = w.location.pathname, i, at = h.getAttribute("data-at"), off = h.getAttribute("data-off"), key;
  for (i = 0; i < p.length; i++) { n = Math.imul(n ^ p.charCodeAt(i), 16777619); m = (m * 33 + p.charCodeAt(i)) | 0; }
  key = "day-" + (n >>> 0).toString(36) + (m >>> 0).toString(36); w.__hers = { key: key }; if (at === "gone") { try { w.localStorage.removeItem(key); } catch (e) { /* this browser keeps nothing */ } return; }
  try { if (/"wait":\{"done":\{"|"late":\{"v"/.test(w.localStorage.getItem(key) || "")) h.className += " wait"; } catch (e) { /* this browser keeps nothing */ }
  if (at !== "still" && (Math.abs(Math.floor(Date.now() / 6e4) - at) > 1 || (off !== null && +off !== -new Date().getTimezoneOffset()))) h.className += " wait";
  w.addEventListener("load", function () { setTimeout(function () { h.className = h.className.replace(/ ?wait/g, ""); }, 60); });
})(document, window);
