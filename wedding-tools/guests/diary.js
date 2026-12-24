/* ===== the day in a guest's own calendar =====
   A file every calendar opens. It is a whole day, because a couple write the time in their own words, and those words stand in it as well.
     ACT.gday        saves it.   diaryNote()  what to say about it afterwards, "" when there is nothing to say
     diaryText(S, h) the file itself. The same wedding always has the same number, so saving it twice does not make two days of it */
let diarySaid = null; // [household, what saveFile() gave back]
const diaryText = (S, h) => {
  const put = (t) => plain(t).replace(/\u00a0/g, " ").replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\r?\n/g, "\\n"), day = (iso) => iso.replace(/-/g, ""), next = new Date(S.day + "T00:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
  const us = gName(S), eve = h.invited === "evening", at = eve ? S.eveningAt && `The evening, from ${S.eveningAt}` : S.at, place = [S.place, S.where].filter(Boolean).join(", "); let n = 2166136261; for (const c of us + S.day) n = Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Signal Studio//Guests//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:wedding-${day(S.day)}-${n.toString(36)}@signalstudio.ie`, `DTSTAMP:${day(S.today)}T120000Z`, `DTSTART;VALUE=DATE:${day(S.day)}`, `DTEND;VALUE=DATE:${day(next.toISOString().slice(0, 10))}`, `SUMMARY:${put(gTwo(S) ? `${us} get married` : us)}`, ...(place ? [`LOCATION:${put(place)}`] : []), ...(at ? [`DESCRIPTION:${put(at)}`] : []), "TRANSP:OPAQUE", "END:VEVENT", "END:VCALENDAR"];
  /* no line may be longer than 75 bytes: it goes on in the next one, after a space, and never in the middle of a letter */
  const size = (t) => new TextEncoder().encode(t).length, fold = (l) => { const out = []; let now = ""; for (const c of l) { if (size(now + c) > 74) { out.push(now); now = " "; } now += c; } return [...out, now].join("\r\n"); };
  return lines.map(fold).join("\r\n") + "\r\n";
};
const diaryNote = () => (!diarySaid || diarySaid[0] !== UI.reply ? "" : { true: "Saved. Open the file, and the day is in your calendar.", wait: "One moment, then press it again.", here: "This window can't save files. Open the page in your browser and it can.", no: "" }[diarySaid[1]] || "");
ACT.gday = async () => {
  const S = guestPlan(Store.S), id = UI.reply, h = houseBy(S, id); if (!h || !S.day) return; const name = `${gName(S)}, ${plain(dayText(S.day))}.ics`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ");
  let got; try { got = await saveFile(name, new Blob([diaryText(S, h)], { type: "text/calendar" })); } catch { got = "here"; } diarySaid = [id, String(got)]; if (UI.reply === id) draw({ plain: true });
};
