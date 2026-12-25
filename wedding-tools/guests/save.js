/* ===== a file they keep =====
   true: it is saved. "no": they were asked and said no. "wait": too many at once, try again in a moment. "here": this window is not allowed to save files.
   words: what is written in the file. A PDF can not be read back, so hand its words over here, or no check ever reads them.
   Inside a claude.ai page a plain link saves nothing and says nothing about it, so there it goes through the page's own way of saving */
const saveFile = async (filename, data, words) => {
  if (words) window.__files?.push(words); // only there while it is being tested
  if (window.claude?.use) {
    const d = await window.claude.use("downloads"); if (!d) return "here";
    try { await d.save({ filename, data }); return true; } catch (e) {
      const c = e?.code || ""; if (c === "declined") return "no"; if (c === "rate_limited") return "wait";
      if (/unavailable|not_granted|^capability_|not_enabled/.test(c)) return "here"; throw e;
    }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(data); a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000); return true;
};
try { window.claude?.use?.("downloads")?.catch?.(() => 0); } catch {} // asked for early, so the first press does not have to wait for it
