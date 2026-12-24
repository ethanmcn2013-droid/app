/* ===== the list, for a spreadsheet =====
   One line for each person, with the household beside them, so that families stay together when it is sorted. What the couple wrote for themselves is not in it.
     listText(S)   the file as text       saveList(S)   hands it over, and gives back what saveFile() says */
const listText = (S) => {
  const cell = (v) => { const t = String(v ?? ""); return /^[=+\-@\t\r\n＝＋－＠]/.test(t) && !/^\+[\d\s()]+$/.test(t) ? `"'${t.replace(/"/g, '""')}"` : /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }; // a name that starts with = would be a sum in a spreadsheet, and so would +1-800-555. A number like +353 86 123 4567 is none
  const say = { yes: "Coming", no: "Can't come", waiting: "No reply yet", notInvited: "Invitation not sent yet" }, rows = [["Household", "First name", "Surname", "Child", "Reply", "Invited for", "Food", "On the day", "Group", "Phone", "Email", "Address"]];
  for (const h of S.households) for (const p of h.people) rows.push([h.name, p.first || called(h, p), p.last, p.child ? "Child" : "", say[standsAt(h, p)], h.invited === "evening" ? "The evening" : "The whole day", foodOf(p), p.needs, h.group, h.phone, h.email, h.address]);
  return "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
};
const saveList = (S) => { const t = listText(S); return saveFile("our-guests.csv", new Blob([t], { type: "text/csv" }), t); };
