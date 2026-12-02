/* Venue console lab fixture. INVENTED: no real venue, couple, address or code.
 *
 * One fixture, three directions. Every direction renders these same people on
 * the same pinned morning, so a difference between two frames is a design
 * difference and never a content one. Nothing here is fetched; nothing here is
 * written. Addresses use example.com. Codes have the real shape
 * (VENUE-XXXXX-XXXXX, the 31-symbol alphabet with no 0, O, 1, I or L) and were
 * typed by hand for this file. They were never minted and unlock nothing.
 *
 * What a venue may see is the whole of what is in a plan row below: the label
 * and date it entered, the address it typed, the plan's state and the day the
 * couple started. There is deliberately no field here for anything inside a
 * couple's plan, because the console can never show it.
 */
window.VC_FIXTURE = {
  /* Wednesday 14 April 2027, 10:40, Europe/Dublin. */
  now: "2027-04-14T10:40:00+01:00",

  venue: {
    name: "Glenmara House",
    slug: "glenmara-house",
    /* active | payment_due | cancelled | pilot */
    standing: "active",
    since: "2027-03-01",
    /* The allowance is shown only when it is a number. The terms state none. */
    allowance: null,
  },

  /* The person looking at the console in every state except `viewer`. */
  me: { id: "s-dara", name: "Dara Flynn", first: "Dara", role: "coordinator", initials: "DF" },
  /* `first` and `team` are the owner's view; `viewer` is Pauline's. */
  owner: { id: "s-roisin", name: "Róisín Kehoe", first: "Róisín", role: "owner", initials: "RK" },
  viewerPerson: { id: "s-pauline", name: "Pauline Hayes", first: "Pauline", role: "viewer", initials: "PH" },

  staff: [
    { id: "s-roisin", name: "Róisín Kehoe", role: "owner", email: "roisin@glenmara.example", joined: "2027-03-01", initials: "RK" },
    { id: "s-dara", name: "Dara Flynn", role: "coordinator", email: "dara@glenmara.example", joined: "2027-03-02", initials: "DF" },
    { id: "s-pauline", name: "Pauline Hayes", role: "viewer", email: "accounts@glenmara.example", joined: "2027-03-09", initials: "PH" },
  ],
  invitations: [
    { email: "weddings@glenmara.example", role: "coordinator", sent: "2027-04-12", by: "Róisín Kehoe" },
  ],

  /* state: ready | sent | send_failed | redeemed | withdrawn
     delivery: email | code
     weddingDate: null means the venue has not entered one. */
  plans: [
    { id: "p-11", label: "Emma & Oisín", weddingDate: null, delivery: "email", email: "emma@example.com",
      state: "sent", made: "2027-04-14T09:58:00+01:00", sent: "2027-04-14T09:58:00+01:00", by: "Dara Flynn",
      /* Sent 42 minutes ago: the resend cooldown (one hour) is still running. */
      resendAvailableAt: "2027-04-14T10:58:00+01:00", code: "VENUE-EMMA9-QSHN4" },
    { id: "p-10", label: "Niamh & Ruairí", weddingDate: "2028-05-21", delivery: "code", email: null,
      state: "ready", made: "2027-04-13T16:20:00+01:00", by: "Dara Flynn", code: "VENUE-NHRU8-FXTR2" },
    { id: "p-09", label: "Clodagh & Marcus", weddingDate: "2027-10-16", delivery: "email", email: "clodagh@example.com",
      state: "send_failed", made: "2027-04-12T11:05:00+01:00", failed: "2027-04-12T11:06:00+01:00", by: "Dara Flynn",
      failure: "The address did not accept the email.", code: "VENUE-CLMR7-FXTR3" },
    { id: "p-08", label: "Sadhbh & Eoin", weddingDate: "2027-08-28", delivery: "email", email: "sadhbh@example.com",
      state: "sent", made: "2027-04-06T14:30:00+01:00", sent: "2027-04-06T14:30:00+01:00", by: "Róisín Kehoe",
      code: "VENUE-SDEN6-FXTR4" },
    { id: "p-07", label: "Laura & Pádraig", weddingDate: "2027-07-24", delivery: "email", email: "laura@example.com",
      state: "sent", made: "2027-03-29T10:15:00+01:00", sent: "2027-03-29T10:15:00+01:00", by: "Dara Flynn",
      code: "VENUE-LRPD5-FXTR5" },
    { id: "p-06", label: "Kate & Daniel", weddingDate: "2027-12-05", delivery: "email", email: "kate@example.com",
      state: "withdrawn", made: "2027-03-18T12:00:00+00:00", sent: "2027-03-18T12:00:00+00:00",
      withdrawn: "2027-03-26T09:12:00+00:00", by: "Dara Flynn", withdrawnBy: "Róisín Kehoe", code: "VENUE-KTDN4-FXTR6" },
    { id: "p-05", label: "Róisín & James", weddingDate: "2028-02-14", delivery: "email", email: "james@example.com",
      state: "redeemed", made: "2027-03-15T15:40:00+00:00", sent: "2027-03-15T15:40:00+00:00",
      redeemed: "2027-03-17", by: "Dara Flynn", code: "VENUE-RSJM3-FXTR7" },
    { id: "p-04", label: "Aisling & Tom", weddingDate: "2027-07-03", delivery: "code", email: null,
      state: "redeemed", made: "2027-03-08T11:30:00+00:00", redeemed: "2027-03-08", by: "Róisín Kehoe",
      code: "VENUE-ASTM2-FXTR8" },
    { id: "p-03", label: "Nora & Cian", weddingDate: "2027-06-12", delivery: "email", email: "nora@example.com",
      state: "redeemed", made: "2027-03-05T09:20:00+00:00", sent: "2027-03-05T09:20:00+00:00",
      redeemed: "2027-03-06", by: "Dara Flynn", code: "VENUE-NRCN9-FXTR9" },
    { id: "p-02", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "email", email: "mara@example.com",
      state: "redeemed", made: "2027-03-03T10:12:00+00:00", sent: "2027-03-03T10:12:00+00:00",
      redeemed: "2027-03-04", by: "Dara Flynn", code: "VENUE-MRFN8-FXTRA",
      /* The one couple who chose to share their timeline with the venue. */
      sharedTimeline: { since: "2027-03-20" } },
    { id: "p-01", label: "Ciara & Shane", weddingDate: "2027-05-08", delivery: "email", email: "ciara@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00",
      redeemed: "2027-03-02", by: "Róisín Kehoe", code: "VENUE-CRSH7-FXTRB" },
  ],

  /* The plan the `plan` state opens, the one `given` has just made, and the
     couple being typed into the `give` state. */
  openPlanId: "p-11",
  justGivenId: "p-10",
  draft: { label: "Orla & Conor", weddingDate: "2028-06-10", delivery: "email", email: "orla@example.com" },

  usage: {
    /* Plans given, counted by the day they were made. */
    thisMonth: 4,
    total: 11,
    started: 5,
    waiting: 5, // sent, ready or not delivered
    withdrawn: 1,
  },

  /* Totals a viewer may see. Rates need 5 couples; behaviour needs 3.
     `withheld: true` is a number the console knows and will not show. */
  totals: {
    completeThrough: "2027-04-12",
    incomplete: true, // the last two days are still being counted
    started: 5,
    rateStarted: { numerator: 5, denominator: 10, percent: 50 }, // 10 given and not withdrawn
    addedDate: { withheld: false, count: 4 },
    activeThisMonth: { withheld: false, count: 4 },
    sharedTimeline: { withheld: true }, // fewer than 3 couples
  },

  /* The activity record, newest first. Actor and time, never an address or a code. */
  events: [
    { at: "2027-04-14T09:58:00+01:00", actor: "Dara Flynn", kind: "plan_sent", text: "sent a plan to Emma & Oisín by email" },
    { at: "2027-04-13T16:20:00+01:00", actor: "Dara Flynn", kind: "plan_issued", text: "made a plan for Niamh & Ruairí to hand over" },
    { at: "2027-04-12T14:02:00+01:00", actor: "Róisín Kehoe", kind: "staff_invited", text: "invited a new coordinator" },
    { at: "2027-04-12T11:06:00+01:00", actor: "Signal Studio", kind: "send_failed", text: "could not deliver the plan for Clodagh & Marcus" },
    { at: "2027-04-09T15:30:00+01:00", actor: "Signal Studio support", kind: "hq_view", text: "looked at this console to help with a question" },
    { at: "2027-04-06T14:30:00+01:00", actor: "Róisín Kehoe", kind: "plan_sent", text: "sent a plan to Sadhbh & Eoin by email" },
    { at: "2027-03-26T09:12:00+00:00", actor: "Róisín Kehoe", kind: "plan_withdrawn", text: "withdrew the plan for Kate & Daniel" },
    { at: "2027-03-17T19:44:00+00:00", actor: "Róisín & James", kind: "plan_redeemed", text: "started their plan" },
    { at: "2027-03-09T10:00:00+00:00", actor: "Róisín Kehoe", kind: "staff_joined", text: "added Pauline Hayes as a viewer" },
  ],
};
