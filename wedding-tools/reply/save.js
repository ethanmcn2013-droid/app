/* ===== the day for their own calendar =====
   An iPhone opens a calendar file from an address: it shows the day at once, with a button that adds it. A file that the page makes itself lands among its downloads, where nobody finds it. So there it comes from the server,
   by the same diaryText(). Everywhere else the page saves it, which also works without signal. What it gives back is read by diary.js: true, or "" when the phone has something to say itself */
const saveFile = async (filename, data) => {
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) { location.href = `${location.pathname}?calendar`; return ""; }
  const a = document.createElement("a"), url = URL.createObjectURL(data); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000); return true;
};
