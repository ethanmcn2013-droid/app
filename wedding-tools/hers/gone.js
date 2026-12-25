/* ===== when there is no page to show =====
   A link that was turned off and one that never was look the same, so nothing here says whose it is */
const GONE = {
  gone: ["This link isn\u2019t in use any more", "Ask whoever sent it to you for the new one."],
  limited: ["Too many tries for now", "Wait a few minutes, then open the link again."],
  broken: ["This page can\u2019t be opened right now", "Nothing is lost. Open the link again in a minute."],
};
const goneEl = (why) => { const [head, line] = GONE[why] || GONE.broken; return `<div class="hers" data-k="gone"><main class="h-gone"><svg viewBox="-20 -12 40 24" aria-hidden="true"><circle cx="-5.6" r="9"/><circle cx="5.6" r="9"/></svg><h1 tabindex="-1">${head}</h1><p>${line}</p></main></div>`; };
