/* Venue console master fixture. INVENTED: no real venue, couple, address or code.
 *
 * This is the fixture the locked master renders. The three explore artboards
 * keep their own (`data.js`, eleven plans), frozen with their frames. This one
 * is the same invented venue six weeks in, at a size the register has to earn:
 * twenty-four plans, sixteen of them started.
 *
 * What a venue may see is the whole of what is in a plan row below: the names
 * and date it entered, the address it typed, how the plan was given, its state
 * and the day the couple started. There is deliberately no field here for
 * anything inside a couple's plan, because the console can never show it.
 * Nothing here records when one couple last used their plan, and nothing may.
 *
 * Counts are never typed twice. Given, started, waiting and left are derived
 * from the rows in `lib.js`, so two numbers on one screen cannot disagree.
 * The only typed aggregates are in `insights`, because they describe use the
 * rows deliberately do not carry.
 *
 * Addresses use example.com. Codes have the real shape (VENUE-XXXXX-XXXXX,
 * the alphabet with no 0, O, 1, I or L), were typed by hand for this file,
 * were never minted and unlock nothing.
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
    /* Founder, 2 December 2026: eighty plans a year, and a venue can buy more
       at a reduced rate. The year is read from the day the venue joined. That
       reading, and whether a plan withdrawn before it starts goes back on the
       shelf, are delegated assumptions waiting on the founder (see lock.md). */
    allowance: 80,
    allowanceYear: { start: "2027-03-01", renews: "2028-03-01" },
    withdrawnUnstartedReturns: true,
  },

  /* The person looking at the console in most states. */
  me: { id: "s-dara", name: "Dara Flynn", first: "Dara", role: "coordinator", initials: "DF" },
  /* `first`, `team`, `account`, `due` and `cancelled` are an owner's view. */
  owner: { id: "s-roisin", name: "Róisín Kehoe", first: "Róisín", role: "owner", initials: "RK" },
  /* `viewer` is Pauline's. */
  viewerPerson: { id: "s-pauline", name: "Pauline Hayes", first: "Pauline", role: "viewer", initials: "PH" },

  staff: [
    { id: "s-roisin", name: "Róisín Kehoe", role: "owner", email: "roisin@glenmara.example", joined: "2027-03-01", initials: "RK" },
    { id: "s-tomas", name: "Tomás Brennan", role: "owner", email: "tomas@glenmara.example", joined: "2027-03-22", initials: "TB", madeOwnerBy: "Róisín Kehoe" },
    { id: "s-dara", name: "Dara Flynn", role: "coordinator", email: "dara@glenmara.example", joined: "2027-03-02", initials: "DF" },
    { id: "s-pauline", name: "Pauline Hayes", role: "viewer", email: "accounts@glenmara.example", joined: "2027-03-09", initials: "PH" },
  ],
  invitations: [
    { email: "weddings@glenmara.example", role: "coordinator", sent: "2027-04-12", by: "Róisín Kehoe" },
  ],
  /* The invitation being written in the `team` state. */
  inviteDraft: { email: "siobhan@glenmara.example", role: "owner" },

  /* state: ready | sent | send_failed | redeemed | withdrawn
     delivery: email | code
     weddingDate: null means the venue has not entered one.
     redeemed is a day, never a time: the console shows the day a couple
     started and nothing finer. Newest first. */
  plans: [
    { id: "p-24", label: "Emma & Oisín", weddingDate: null, delivery: "email", email: "emma@example.com",
      state: "sent", made: "2027-04-14T09:58:00+01:00", sent: "2027-04-14T09:58:00+01:00", by: "Dara Flynn",
      /* Sent 42 minutes ago: the resend cooldown (one hour) is still running. */
      resendAvailableAt: "2027-04-14T10:58:00+01:00", code: "VENUE-EMMA9-QSHN4" },
    { id: "p-23", label: "Niamh & Ruairí", weddingDate: "2028-05-21", delivery: "code", email: null,
      state: "ready", made: "2027-04-13T16:20:00+01:00", by: "Dara Flynn", code: "VENUE-NHRU8-FXTR2" },
    { id: "p-22", label: "Clodagh & Marcus", weddingDate: "2027-10-16", delivery: "email", email: "clodagh@example.com",
      state: "send_failed", made: "2027-04-12T11:05:00+01:00", failed: "2027-04-12T11:06:00+01:00", by: "Dara Flynn",
      failure: "The address did not accept the email.", code: "VENUE-CDMR7-FXTR3" },
    { id: "p-21", label: "Jenny & Cormac", weddingDate: null, delivery: "code", email: null,
      state: "ready", made: "2027-04-08T12:10:00+01:00", by: "Dara Flynn", code: "VENUE-JNCM6-FXTR4" },
    { id: "p-20", label: "Áine & Stephen", weddingDate: "2028-07-01", delivery: "email", email: "aine@example.com",
      state: "redeemed", made: "2027-04-07T10:40:00+01:00", sent: "2027-04-07T10:40:00+01:00",
      redeemed: "2027-04-09", by: "Dara Flynn", code: "VENUE-ANST5-FXTR5" },
    { id: "p-19", label: "Sadhbh & Eoin", weddingDate: "2027-08-28", delivery: "email", email: "sadhbh@example.com",
      state: "sent", made: "2027-04-06T14:30:00+01:00", sent: "2027-04-06T14:30:00+01:00", by: "Róisín Kehoe",
      code: "VENUE-SDEN6-FXTR6" },
    /* A wedding more than two years out: three months after the day is later
       than eighteen months from the start, so the date sets how long it runs.
       That holds from the venue's side only with ADR-009 section 5. */
    { id: "p-18", label: "Bríd & Colm", weddingDate: "2029-06-09", delivery: "email", email: "brid@example.com",
      state: "redeemed", made: "2027-03-31T11:15:00+01:00", sent: "2027-03-31T11:15:00+01:00",
      redeemed: "2027-04-01", by: "Dara Flynn", code: "VENUE-BRCM4-FXTR7" },
    { id: "p-17", label: "Laura & Pádraig", weddingDate: "2027-07-24", delivery: "email", email: "laura@example.com",
      state: "sent", made: "2027-03-29T10:15:00+01:00", sent: "2027-03-29T10:15:00+01:00", by: "Dara Flynn",
      code: "VENUE-PDRG5-FXTR8" },
    { id: "p-16", label: "Deirdre & Niall", weddingDate: "2028-03-17", delivery: "email", email: "deirdre@example.com",
      state: "redeemed", made: "2027-03-24T15:05:00+00:00", sent: "2027-03-24T15:05:00+00:00",
      redeemed: "2027-03-30", by: "Róisín Kehoe", code: "VENUE-DRNA3-FXTR9" },
    { id: "p-15", label: "Fiona & Declan", weddingDate: "2028-04-08", delivery: "email", email: "fiona@example.com",
      state: "redeemed", made: "2027-03-22T09:50:00+00:00", sent: "2027-03-22T09:50:00+00:00",
      redeemed: "2027-03-24", by: "Dara Flynn", code: "VENUE-FNDC2-FXTRA" },
    { id: "p-14", label: "Caoimhe & Rory", weddingDate: "2027-11-13", delivery: "code", email: null,
      state: "redeemed", made: "2027-03-19T12:30:00+00:00", redeemed: "2027-03-21", by: "Dara Flynn",
      code: "VENUE-CMRY9-FXTRB" },
    { id: "p-13", label: "Kate & Daniel", weddingDate: "2027-12-05", delivery: "email", email: "kate@example.com",
      state: "withdrawn", made: "2027-03-18T12:00:00+00:00", sent: "2027-03-18T12:00:00+00:00",
      withdrawn: "2027-03-26T09:12:00+00:00", by: "Dara Flynn", withdrawnBy: "Róisín Kehoe", code: "VENUE-KTDN4-FXTRC" },
    { id: "p-12", label: "Róisín & James", weddingDate: "2028-02-14", delivery: "email", email: "james@example.com",
      state: "redeemed", made: "2027-03-15T15:40:00+00:00", sent: "2027-03-15T15:40:00+00:00",
      redeemed: "2027-03-17", by: "Dara Flynn", code: "VENUE-RSJM3-FXTRD" },
    { id: "p-11", label: "Eimear & Seán", weddingDate: "2027-10-02", delivery: "email", email: "eimear@example.com",
      state: "redeemed", made: "2027-03-10T10:20:00+00:00", sent: "2027-03-10T10:20:00+00:00",
      redeemed: "2027-03-10", by: "Dara Flynn", code: "VENUE-EMSN8-FXTRE" },
    { id: "p-10", label: "Hannah & Mark", weddingDate: "2027-09-04", delivery: "email", email: "hannah@example.com",
      state: "redeemed", made: "2027-03-09T14:10:00+00:00", sent: "2027-03-09T14:10:00+00:00",
      redeemed: "2027-03-11", by: "Dara Flynn", code: "VENUE-HNMK7-FXTRF" },
    { id: "p-09", label: "Aisling & Tom", weddingDate: "2027-07-03", delivery: "code", email: null,
      state: "redeemed", made: "2027-03-08T11:30:00+00:00", redeemed: "2027-03-08", by: "Róisín Kehoe",
      code: "VENUE-ASTM2-FXTRG" },
    { id: "p-08", label: "Nora & Cian", weddingDate: "2027-06-12", delivery: "email", email: "nora@example.com",
      state: "redeemed", made: "2027-03-05T09:20:00+00:00", sent: "2027-03-05T09:20:00+00:00",
      redeemed: "2027-03-06", by: "Dara Flynn", code: "VENUE-NRCN9-FXTRH" },
    { id: "p-07", label: "Mara & Finn", weddingDate: "2027-09-19", delivery: "email", email: "mara@example.com",
      state: "redeemed", made: "2027-03-03T10:12:00+00:00", sent: "2027-03-03T10:12:00+00:00",
      redeemed: "2027-03-04", by: "Dara Flynn", code: "VENUE-MRFN8-FXTRJ",
      /* The one couple who chose to share their timeline with the venue. */
      sharedTimeline: { since: "2027-03-20" } },
    /* The six below were given at once, on the venue's second day: the
       couples already booked when Glenmara House joined. */
    { id: "p-06", label: "Orlaith & Brian", weddingDate: "2027-08-14", delivery: "email", email: "orlaith@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      redeemed: "2027-03-09", by: "Róisín Kehoe", code: "VENUE-RTBR6-FXTRK" },
    { id: "p-05", label: "Megan & Liam", weddingDate: "2027-07-10", delivery: "email", email: "megan@example.com",
      state: "sent", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      by: "Róisín Kehoe", code: "VENUE-MGNM5-FXTRM" },
    { id: "p-04", label: "Sinéad & Kevin", weddingDate: "2027-06-19", delivery: "email", email: "sinead@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      redeemed: "2027-03-05", by: "Róisín Kehoe", code: "VENUE-SNKV4-FXTRN" },
    { id: "p-03", label: "Gráinne & Paul", weddingDate: "2027-06-05", delivery: "email", email: "grainne@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      redeemed: "2027-03-02", by: "Róisín Kehoe", code: "VENUE-GRPA3-FXTRP" },
    { id: "p-02", label: "Aoife & Darragh", weddingDate: "2027-05-22", delivery: "email", email: "aoife@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      redeemed: "2027-03-03", by: "Róisín Kehoe", code: "VENUE-AFDR2-FXTRQ" },
    { id: "p-01", label: "Ciara & Shane", weddingDate: "2027-05-08", delivery: "email", email: "ciara@example.com",
      state: "redeemed", made: "2027-03-02T13:45:00+00:00", sent: "2027-03-02T13:45:00+00:00", batch: "b-01",
      redeemed: "2027-03-02", by: "Róisín Kehoe", code: "VENUE-CRSH7-FXTRR" },
  ],

  /* The plan the `plan` state opens (sent, cooling down), the one `started`
     opens (started, and sharing a timeline), the one `given` has just made,
     and the couple being typed into `give`. */
  openPlanId: "p-24",
  startedPlanId: "p-07",
  justGivenId: "p-23",
  draft: { label: "Orla & Conor", weddingDate: "2028-06-10", delivery: "email", email: "orla@example.com" },

  /* Use across all couples together. Never one couple, never a time of day.
     The rules, which bind: a number of couples under 3 is not shown, and a
     rate out of fewer than 5 is not shown. A day counts as "planning" only
     when 3 or more couples used their plans that day, so every mark on the
     week is itself a figure the rule allows, and a day without a mark says
     only "fewer than 3", which is what the rule says anyway. */
  insights: {
    completeThrough: "2027-04-12",
    incomplete: true, // the last two days are still being counted
    dayThreshold: 3,
    /* The last seven complete days, oldest first. */
    week: [
      { day: "2027-04-06", planning: true },
      { day: "2027-04-07", planning: true },
      { day: "2027-04-08", planning: false },
      { day: "2027-04-09", planning: true },
      { day: "2027-04-10", planning: true },
      { day: "2027-04-11", planning: true },
      { day: "2027-04-12", planning: true },
    ],
    /* Couples who used their plan at least once in each week, Monday first.
       The current week has one counted day and too few couples to show. */
    weeks: [
      { start: "2027-03-01", couples: 6 },
      { start: "2027-03-08", couples: 9 },
      { start: "2027-03-15", couples: 9 },
      { start: "2027-03-22", couples: 11 },
      { start: "2027-03-29", couples: 10 },
      { start: "2027-04-05", couples: 12 },
      { start: "2027-04-12", withheld: true, partial: true },
    ],
    /* Couples who have added their own wedding date. A count, never who. */
    addedDate: { count: 11 },
  },

  /* The activity record, newest first. Actor and time, never an address or a
     code. A couple starting is recorded by its day, never its hour. */
  events: [
    { at: "2027-04-14T09:58:00+01:00", actor: "Dara Flynn", kind: "plan_sent", text: "sent a plan to Emma & Oisín by email" },
    { at: "2027-04-13T16:20:00+01:00", actor: "Dara Flynn", kind: "plan_issued", text: "made a plan for Niamh & Ruairí to hand over" },
    { at: "2027-04-12T14:02:00+01:00", actor: "Róisín Kehoe", kind: "staff_invited", text: "invited a new coordinator" },
    { at: "2027-04-12T11:06:00+01:00", actor: "Signal Studio", kind: "send_failed", text: "could not deliver the plan for Clodagh & Marcus" },
    { at: "2027-04-09T15:30:00+01:00", actor: "Signal Studio support", kind: "hq_view", text: "looked at this console to help with a question" },
    { at: "2027-04-09", dayOnly: true, actor: "Áine & Stephen", kind: "plan_redeemed", text: "started their plan" },
    { at: "2027-04-08T12:10:00+01:00", actor: "Dara Flynn", kind: "plan_issued", text: "made a plan for Jenny & Cormac to hand over" },
    { at: "2027-04-06T14:30:00+01:00", actor: "Róisín Kehoe", kind: "plan_sent", text: "sent a plan to Sadhbh & Eoin by email" },
    { at: "2027-03-26T09:12:00+00:00", actor: "Róisín Kehoe", kind: "plan_withdrawn", text: "withdrew the plan for Kate & Daniel" },
    { at: "2027-03-22T10:05:00+00:00", actor: "Róisín Kehoe", kind: "staff_role", text: "made Tomás Brennan an owner" },
    { at: "2027-03-09T10:00:00+00:00", actor: "Róisín Kehoe", kind: "staff_joined", text: "added Pauline Hayes as a viewer" },
    { at: "2027-03-02T13:45:00+00:00", actor: "Róisín Kehoe", kind: "plans_batch", text: "gave six plans at once by email" },
  ],
};
