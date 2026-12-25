/* ===== the words around a guest's page, on the server and on the phone =====
   goneEl(why)          when there is no page to show. A link that was turned off and one that never was look the same, so nothing here says whose it is
   netWords(why, S)     the line at the foot about an answer on its way: "" when there is nothing to say
   aloneWords(S)        for a browser where nothing can be pressed
   curl(text), bookish(html)   the apostrophe of a book after a letter: can’t, 2 o’clock, O’Brien. The tools' own letters draw it that way by themselves, and those of this page don't. What is in a field stays as it was typed */
const curl = (t) => t.replace(/([a-z\u00c0-\u024f])(?:'|&#39;)/gi, "$1’"), bookish = (html) => html.replace(/(<textarea[^>]*>)[^<]*|>[^<]+/gi, (t, field) => (field ? t : curl(t)));
const GONE_WORDS = {
  gone: ["This link isn't in use", "It may have been replaced by a newer one. Ask whoever sent it to you for the new one."],
  lost: ["This link isn't in use any more", "Your last answer didn't get through, so tell them yourself, or ask for the new link."],
  limited: ["Too many tries for now", "Wait a few minutes, then open the link again."],
  broken: ["This page can't be opened right now", "Nothing is lost. Open the link again in a minute."],
};
const goneEl = (why) => { const [head, line] = GONE_WORDS[why]; return bookish(`<main class="gp" data-k="gp"><div class="gc" data-k="gone"><h1 tabindex="-1">${head}</h1><p class="gs">${line}</p></div></main>`); };
const netWords = (why, S, kept = true) => ({
  signal: kept ? "Not sent yet. Your answer is kept on this phone, and goes out by itself as soon as there is signal." : "Not sent yet. Keep this page open, and it goes out by itself as soon as there is signal.",
  busy: kept ? "Not sent yet. Your answer is kept on this phone, and goes out by itself in a few minutes." : "Not sent yet. Keep this page open, and it goes out by itself in a few minutes.",
  sent: `Sent. ${gThem(S).replace(/^t/, "T")} ${S.host ? "has" : "have"} your answer.`,
  other: S.households[0].people.length > 1 ? "Somebody else in your family has answered in the meantime. This is what stands now, and you can change it." : "This was changed in the meantime. This is what stands now, and you can change it.",
})[why] || "";
const aloneWords = (S) => `Your answer can't be sent from this browser. Open the link in another one, or tell ${gThem(S)} yourself.`;
