/* ===== the plan =====
   Mara and Finn are invented. Dates, times and notes are those of the demo in the app. A, B and C of a moment are in the order it happened, B is the cover.
   focus: which part of a photo stays in sight while its window is narrow, 0 left to 1 right */
const V = (name, a, b, c, focus, far) => ({
  photos: [["a", a], ["b", b], ["c", c]].map(([l, alt]) => ({ file: `${name}-${l}`, alt })), focus,
  far: far ? { file: `${name}-far`, alt: far[0], focus: far[1] } : null,
});
const PLAN = {
  names: "Mara & Finn", venue: "Beech Avenue House", town: "Ballinvale", updated: "15 July",
  dates: [
    { id: "engaged", title: "We got engaged", date: "2025-12-20", cover: 2, mine: "Finn asked in the snug. Mara said yes before he finished.", ...V("engaged", "Mara looks at the ring", "Mara laughs into her hand", "Mara looks up at Finn", 0.47) },
    { id: "venue", title: "Venue booked", date: "2026-03-14", cover: 2, mine: "Deposit paid on Beech Avenue House.", ...V("venue", "Getting the house in the frame", "Both of them laugh", "A kiss on the cheek", 0.69, ["Mara and Finn walk up the avenue to the house", 0.5]) },
    { id: "save", title: "Save the dates posted", date: "2026-07-04", mine: "All in the post box on the main street.", ...V("save-the-dates", "Mara posts an envelope", "Mara looks round", "Mara lifts the last two envelopes", 0.47, ["Mara's hand at the post box, Finn behind her", 0.36]) },
    { id: "dress", title: "The dress", date: "2026-10-24", priv: true, mine: "Second fitting. Bring the shoes, and tissues for Mam.", ...V("dress", "Mara looks up in the mirror", "Her mother wipes a tear", "They share a laugh", 0.46, ["Mara laughs in the dress, seen from the room", 0.7]) },
    { id: "invitations", title: "Invitations", date: "2027-05-01", cover: 0, note: "Keep an eye on your post.", mine: "Stamps bought. Addresses still to check.", ...V("invitations", "Finn separates a stamp", "He presses it into place", "He catches Mara watching", 0.74) },
    { id: "cake", title: "Cake tasting", date: "2027-06-12", mine: "Four cakes to choose from. Finn wants the carrot one.", ...V("cake", "A very serious inspection", "Finn savours the cake", "They both burst out laughing", 0.4) },
    { id: "toast", title: "Rehearsal dinner", date: "2027-09-17", time: "7pm", place: "The Long Room · Ballinvale", mine: "Long table booked. Ask Dad to keep the toast short.", ...V("toast", "Listening to the speech", "Mara leans on Finn", "A quiet glance", 0.28, ["The whole table laughs through the toast", 0.2]) },
    { id: "day", title: "The wedding day", date: "2027-09-18", time: "2pm", place: "Beech Avenue House · Ballinvale", final: true, mine: "Rings with Finn's brother. Flowers arrive at nine.", ...V("wedding-day", "Out of the doorway", "Petals in the air", "Through the confetti", 0.48) },
  ],
};

/* ---------- how far along they are ---------- */
const STAGES = { start: { today: "2025-12-21", ids: [] }, one: { today: "2025-12-28", ids: ["engaged"] }, two: { today: "2026-03-20", ids: ["engaged", "venue", "day"], fresh: ["venue"] }, half: { today: "2026-07-16", ids: null, fresh: ["save"] }, done: { today: "2027-10-02", ids: null, fresh: ["day"] } };
/* only a day that has been has photos */
const stageOf = (k) => PLAN.dates.filter((d) => !STAGES[k].ids || STAGES[k].ids.includes(d.id)).map((d) => ({ ...d, ...(d.date <= STAGES[k].today ? {} : { photos: [], far: null }), fresh: !!STAGES[k].fresh?.includes(d.id) }));
/* ---------- other plans, to see every state ---------- */
const SOME = [3, 1, 0, 3, 2, 1, 2, 3];
const MORE = "Guest list agreed|Photographer booked|Band booked|Menu tasting|Hair trial|Suits measured|Rings chosen|Flowers chosen|Bus booked|Readings chosen|Hen weekend|Stag weekend|Cake ordered|Seating plan done|First dance lesson|Registrar meeting|Vows written|Final numbers to the kitchen|Table names printed|Shoes worn in|Favours packed|Weather plan agreed".split("|");
const planOf = ({ photos = "all", dates = "8" } = {}) => {
  let L = PLAN.dates.map((d) => ({ ...d }));
  if (photos === "some") L = L.map((d, i) => ({ ...d, photos: d.photos.slice(0, SOME[i]), far: SOME[i] ? d.far : null }));
  if (photos === "none") L = L.map((d) => ({ ...d, photos: [], far: null }));
  if (dates === "3") L = [L[0], { ...L[4], title: "Invitations sent to everybody on both sides, near and far" }, L[7]];
  if (dates === "30") { const a = Date.parse("2026-03-28"), b = Date.parse("2027-09-10"); L = [...L, ...MORE.map((title, i) => ({ id: "m" + i, title, date: new Date(a + (b - a) * i / (MORE.length - 1)).toISOString().slice(0, 10), photos: i % 3 ? [] : L[i % 8].photos, focus: L[i % 8].focus, far: null }))].sort((x, y) => x.date < y.date ? -1 : 1); }
  return L;
};
