/*
 * The one sample world for the App front-end lab (window.Lab.world).
 *
 * Every person, workspace, venue and business here is invented. Read it only
 * through Lab.derive (shared/derive.js): views never count or compare dates
 * themselves, so Home, Projects, Timeline, Tasks and the sidebar cannot
 * disagree about the same fact.
 *
 * Unified from the App's review sources:
 * - src/lib/review-suite-fixture.ts: Mara & Finn's ten milestones (names,
 *   dates, the cancelled hotel shortlist), the wedding on 3 October 2026,
 *   the pinned review day 16 July 2026.
 * - src/server/demo/tasks-demo.ts: the board's task stories and ids.
 * - src/server/demo/messages-demo.ts: the team (Niamh, Dara, Aoife,
 *   Ciaran), who is online, and the chat unread counts.
 * - src/lib/board-columns.ts: the board's columns and their order.
 * - src/lib/calendar-frame.ts: Europe/Dublin, en-GB.
 * - src/server/home/home-bento-read.ts: a seeded year of activity.
 * - src/lib/product-urls.ts and the audience-timeline action: a shared
 *   timeline link is https://timeline.signalstudio.ie/s/<token>.
 *
 * Classic script, no modules, no random numbers: the same world every load.
 * It also loads in Node through vm (shared/check-world.mjs).
 */
(function (root) {
  "use strict";
  var Lab = (root.Lab = root.Lab || {});

  // ── The pinned clock ──────────────────────────────────────────────────────
  var TODAY = "2026-07-16"; // Thursday
  var NOW = "2026-07-16T09:10"; // local time in Europe/Dublin (Irish Summer Time)

  // ── People ────────────────────────────────────────────────────────────────
  // Orla is the reader. Niamh and Aoife are online (as in the Messages demo).
  var people = [
    { id: "orla", name: "Orla Byrne", initials: "OB", role: "Coordinator", online: true, owner: true },
    { id: "niamh", name: "Niamh Kelly", initials: "NK", role: "Floor lead", online: true },
    { id: "dara", name: "Dara Quinn", initials: "DQ", role: "Head chef", online: false },
    { id: "aoife", name: "Aoife Walsh", initials: "AW", role: "Bar manager", online: true },
    { id: "ciaran", name: "Ciarán Byrne", initials: "CB", role: "Grounds and setup", online: false },
  ];

  // ── Workspaces (only The Orchard is real inside the lab; the other two
  // appear in the switcher, and are invented) ────────────────────────────────
  var workspaces = [
    { id: "the-orchard", name: "The Orchard", kind: "Events", initials: "O", colour: 1, current: true, members: 5 },
    { id: "fennel-foxglove", name: "Fennel & Foxglove", kind: "Catering", initials: "F", colour: 4, current: false, members: 3 },
    { id: "quiet-pier", name: "The Quiet Pier", kind: "Private dining", initials: "Q", colour: 6, current: false, members: 2 },
  ];

  // Sample wording; the real trial length and plan names are the founder's call.
  var trial = { plan: "Free trial", started: "2026-07-08", ends: "2026-07-22", days: 14 };

  // ── Projects ──────────────────────────────────────────────────────────────
  // Milestone dates are local calendar days. `done` is the coordinator's tick;
  // Lab.derive.milestoneState turns dates and ticks into Master 4 marks.
  var projects = [
    {
      id: "mara-finn",
      name: "Mara & Finn",
      eventTitle: "Mara & Finn’s wedding",
      dayNoun: "the wedding day",
      kind: "wedding",
      colour: 1,
      owner: "orla",
      team: ["orla", "niamh", "dara", "aoife", "ciaran"],
      date: "2026-10-03",
      time: "14:00",
      place: "The Orchard, Ardcarrig",
      pinned: true,
      wrapped: false,
      oneLiner: "What is settled, what comes next, and what the couple can share.",
      // Master 4's guest page content for this project (the exact page guests see).
      guest: {
        eyebrow: "A shared wedding timeline",
        couple: "Mara & Finn",
        timeNote: "Ceremony",
        endTime: "23:30",
        plan: [["14:00", "Ceremony"], ["15:30", "Drinks reception"], ["18:00", "Dinner"], ["00:30", "Carriages"]],
        placeName: "The Orchard",
        addressLine: "Ardcarrig · Co. Wicklow",
        dayNote: "Come dressed for an orchard: heels sink in the grass. Children are welcome all day.",
        travelNote: "Parking in the lower field. A shuttle leaves Ardcarrig village at 13:15.",
        giftLead: "Gifted by",
        giftName: "The Orchard",
        updated: "2026-07-15",
      },
      // The ten milestones of src/lib/review-suite-fixture.ts, names and dates kept.
      milestones: [
        { id: "demo-milestone-we-said-yes", name: "We said yes", date: "2026-01-02", forGuests: true, done: true, doneOn: "2026-01-02" },
        { id: "demo-milestone-orchard-reserved", name: "The Orchard reserved", date: "2026-04-18", forGuests: true, done: true, doneOn: "2026-04-18" },
        { id: "demo-task-menu-tasting", name: "Menu tasting at The Orchard", date: "2026-08-01", time: "12:30", forGuests: true, taskId: "demo-task-menu-tasting" },
        { id: "demo-milestone-invitations", name: "Send the invitations", date: "2026-08-08", forGuests: true, note: "Keep an eye on your post." },
        { id: "demo-milestone-fitting", name: "Final dress fitting", date: "2026-08-22", forGuests: true },
        { id: "demo-milestone-music", name: "Choose the evening music", date: "2026-08-29", forGuests: true },
        // Master 4 shows this date to guests as their RSVP deadline.
        { id: "demo-milestone-guests", name: "Final guest numbers", guestName: "RSVP deadline", date: "2026-09-05", forGuests: true, forYou: true, note: "Reply using the card in your invitation.", ownerNote: "Guests reply using the card in their invitation." },
        { id: "demo-milestone-walkthrough", name: "Venue walk-through", date: "2026-09-19", forGuests: true },
        { id: "demo-milestone-wedding-day", name: "Wedding day", date: "2026-10-03", time: "14:00", final: true, forGuests: true },
        // Not going ahead. The fixture gives it no date; every view drops it (Lab.derive.milestones).
        { id: "demo-milestone-hotel-shortlist", name: "City hotel shortlist", date: null, cancelled: true },
      ],
      share: {
        live: true,
        url: "https://timeline.signalstudio.ie/s/k7Qm2xVr9TfL",
        following: 14,
        followerNoun: ["guest", "guests"],
        // Master 4's rule: a reminder goes out 7 days before a "for you" date.
        nextEmail: "2026-08-29",
        nextEmailWhat: "RSVP deadline reminder",
      },
    },
    {
      id: "nora-cian",
      name: "Nora & Cian",
      eventTitle: "Nora & Cian’s wedding",
      dayNoun: "the wedding day",
      kind: "wedding",
      colour: 2,
      owner: "niamh",
      team: ["niamh", "orla", "dara"],
      date: "2027-04-17",
      time: "15:00",
      place: "The Orchard, Ardcarrig",
      pinned: false,
      wrapped: false,
      oneLiner: "A spring wedding moving from venue decisions into suppliers.",
      milestones: [
        { id: "nc-venue", name: "Venue booked", date: "2026-05-09", forGuests: true, done: true, doneOn: "2026-05-09" },
        { id: "nc-save-dates", name: "Save the dates sent", date: "2026-06-20", forGuests: true, done: true, doneOn: "2026-06-19" },
        // The one deadline in the world that has passed without being met.
        { id: "nc-florist", name: "Florist chosen", date: "2026-07-10" },
        { id: "nc-photographer", name: "Photographer booked", date: "2026-08-14" },
        { id: "nc-tasting", name: "Menu tasting", date: "2026-11-07", time: "12:00" },
        { id: "nc-rsvp", name: "RSVP deadline", date: "2027-03-13", forGuests: true, forYou: true, note: "Reply on the card in your invitation." },
        { id: "nc-day", name: "Wedding day", date: "2027-04-17", time: "15:00", final: true, forGuests: true },
      ],
      share: { live: false, url: null, following: 0, nextEmail: null },
    },
    {
      id: "aisling-tom",
      name: "Aisling & Tom",
      eventTitle: "Aisling & Tom’s wedding",
      dayNoun: "the wedding day",
      kind: "wedding",
      colour: 3,
      owner: "orla",
      team: ["orla", "niamh"],
      date: "2027-09-18",
      time: "13:30",
      place: "The Orchard, Ardcarrig",
      pinned: false,
      wrapped: false,
      oneLiner: "An autumn wedding at the start of its planning timeline.",
      milestones: [
        { id: "at-first-visit", name: "First visit to The Orchard", date: "2026-06-27", done: true, doneOn: "2026-06-27" },
        { id: "at-date-held", name: "Date held", date: "2026-07-03", forGuests: true, done: true, doneOn: "2026-07-03" },
        { id: "at-deposit", name: "Deposit paid", date: "2026-07-24" },
        { id: "at-save-dates", name: "Save the dates out", date: "2026-10-02", forGuests: true },
        { id: "at-walkthrough", name: "Venue walk-through", date: "2027-03-06" },
        { id: "at-rsvp", name: "RSVP deadline", date: "2027-08-14", forGuests: true, forYou: true, note: "Reply on the card in your invitation." },
        { id: "at-day", name: "Wedding day", date: "2027-09-18", time: "13:30", final: true, forGuests: true },
      ],
      share: { live: false, url: null, following: 0, nextEmail: null },
    },
    {
      id: "maureen-60",
      name: "Maureen’s 60th",
      eventTitle: "Maureen’s 60th",
      dayNoun: "the party",
      kind: "birthday",
      colour: 4,
      owner: "niamh",
      team: ["niamh", "orla", "aoife", "dara"],
      date: "2026-10-24",
      time: "19:00",
      place: "The Long Room, The Orchard",
      pinned: true,
      wrapped: false,
      oneLiner: "A surprise dinner for sixty, planned with her daughters.",
      milestones: [
        { id: "mk-booked", name: "Date and room booked", date: "2026-06-05", done: true, doneOn: "2026-06-05" },
        { id: "mk-menu", name: "Menu chosen", date: "2026-07-03", done: true, doneOn: "2026-07-02" },
        { id: "mk-invites", name: "Invitations out", date: "2026-07-31", forGuests: true, note: "Keep it quiet: it is a surprise." },
        { id: "mk-cake", name: "Cake design agreed", date: "2026-08-21" },
        { id: "mk-rsvp", name: "RSVP by", date: "2026-09-26", forGuests: true, forYou: true, note: "Reply to Siobhán, not to Maureen." },
        { id: "mk-seating", name: "Seating plan", date: "2026-10-10" },
        { id: "mk-party", name: "Maureen’s 60th", date: "2026-10-24", time: "19:00", final: true, forGuests: true },
      ],
      share: {
        live: true,
        url: "https://timeline.signalstudio.ie/s/Pz4nW8cLx2Hd",
        following: 22,
        followerNoun: ["guest", "guests"],
        nextEmail: "2026-09-19",
        nextEmailWhat: "RSVP by reminder",
      },
    },
    {
      id: "ashgrove-day",
      name: "Ashgrove Tiles team day",
      eventTitle: "Ashgrove Tiles team day",
      dayNoun: "the team day",
      kind: "corporate",
      colour: 5,
      owner: "aoife",
      team: ["aoife", "orla", "ciaran", "dara"],
      date: "2026-10-09",
      time: "10:00",
      place: "The meadow marquee, The Orchard",
      pinned: true,
      wrapped: false,
      oneLiner: "Eighty staff, a day outdoors, dinner in the marquee.",
      milestones: [
        { id: "ag-brief", name: "Brief agreed", date: "2026-05-22", done: true, doneOn: "2026-05-21" },
        { id: "ag-quote", name: "Quote signed", date: "2026-06-12", done: true, doneOn: "2026-06-12" },
        { id: "ag-headcount", name: "Headcount confirmed", date: "2026-07-31" },
        { id: "ag-activities", name: "Activities booked", date: "2026-08-28" },
        { id: "ag-coaches", name: "Coaches confirmed", date: "2026-09-18" },
        { id: "ag-day", name: "Team day", date: "2026-10-09", time: "10:00", final: true },
      ],
      share: { live: false, url: null, following: 0, nextEmail: null },
    },
    {
      id: "saltbox-launch",
      name: "Saltbox supper club",
      eventTitle: "Saltbox supper club launch",
      dayNoun: "launch night",
      kind: "launch",
      colour: 6,
      owner: "dara",
      team: ["dara", "orla", "aoife", "ciaran"],
      date: "2026-11-05",
      time: "19:00",
      place: "The old barn, The Orchard",
      pinned: false,
      wrapped: false,
      oneLiner: "A monthly supper club in the old barn, opening in November.",
      milestones: [
        { id: "sb-concept", name: "Concept signed off", date: "2026-06-19", done: true, doneOn: "2026-06-18" },
        { id: "sb-chef", name: "Guest chef confirmed", date: "2026-07-23" },
        { id: "sb-friends", name: "Tasting night for friends", date: "2026-09-17", time: "19:30" },
        { id: "sb-tickets", name: "Tickets on sale", date: "2026-09-24", forGuests: true },
        { id: "sb-book", name: "Book your table by", date: "2026-10-22", forGuests: true, forYou: true, note: "Tables of two to eight." },
        { id: "sb-launch", name: "Launch night", date: "2026-11-05", time: "19:00", final: true, forGuests: true },
      ],
      share: { live: false, url: null, following: 0, nextEmail: null },
    },
    {
      id: "summer-open-day",
      name: "Summer open day",
      eventTitle: "Summer open day",
      dayNoun: "the open day",
      kind: "launch",
      colour: 3,
      owner: "niamh",
      team: ["niamh", "orla", "aoife", "ciaran"],
      date: "2026-07-12",
      time: "11:00",
      place: "The Orchard, Ardcarrig",
      pinned: false,
      wrapped: true,
      oneLiner: "Nine couples through, three asked for dates.",
      milestones: [
        { id: "od-date", name: "Date set", date: "2026-05-15", done: true, doneOn: "2026-05-15" },
        { id: "od-flyers", name: "Flyers out", date: "2026-06-12", forGuests: true, done: true, doneOn: "2026-06-11" },
        { id: "od-suppliers", name: "Suppliers confirmed", date: "2026-06-26", done: true, doneOn: "2026-06-26" },
        { id: "od-couples", name: "Couples booked in", date: "2026-07-03", done: true, doneOn: "2026-07-03" },
        { id: "od-day", name: "Open day", date: "2026-07-12", time: "11:00", final: true, forGuests: true, done: true, doneOn: "2026-07-12" },
      ],
      share: { live: false, url: null, following: 0, nextEmail: null },
    },
  ];

  // ── Tasks ─────────────────────────────────────────────────────────────────
  // status follows the board's columns: todo (To do), doing (In progress),
  // check (To check, the shipped "Review"), waiting (Waiting), done (Done).
  // Mara & Finn: thirteen, five done. Ids from tasks-demo.ts where the story came from there.
  var tasks = [
    // Mara & Finn
    { id: "demo-t-01", projectId: "mara-finn", title: "Confirm marquee sides with the hire company", status: "todo", due: "2026-07-24", assignee: "ciaran" },
    { id: "mf-band-load-in", projectId: "mara-finn", title: "Agree the band’s load-in time", status: "todo", due: "2026-08-20", assignee: "niamh" },
    { id: "mf-welcome-sign", projectId: "mara-finn", title: "Order the welcome sign", status: "todo", due: "2026-08-28", assignee: "orla" },
    { id: "demo-task-menu-tasting", projectId: "mara-finn", title: "Menu tasting at The Orchard", status: "doing", due: "2026-08-01", assignee: "dara", milestoneId: "demo-task-menu-tasting" },
    { id: "demo-t-05", projectId: "mara-finn", title: "Build the wedding-day run-sheet", status: "doing", due: "2026-07-16", assignee: "orla" },
    { id: "mf-invite-wording", projectId: "mara-finn", title: "Draft the invitation wording with Mara", status: "doing", due: "2026-07-31", assignee: "orla", milestoneId: "demo-milestone-invitations" },
    { id: "demo-t-07", projectId: "mara-finn", title: "Approve the final seating plan", status: "check", due: "2026-07-17", assignee: "niamh" },
    { id: "mf-dietary", projectId: "mara-finn", title: "Final dietary list from Mara", status: "waiting", due: "2026-07-20", assignee: "orla", waitingOn: "Mara’s reply" },
    { id: "demo-t-10", projectId: "mara-finn", title: "Deposit invoice settled", status: "done", assignee: "orla", doneOn: "2026-06-30" },
    { id: "demo_task_registrar", projectId: "mara-finn", title: "Send the registrar paperwork", status: "done", assignee: "orla", doneOn: "2026-07-07" },
    { id: "mf-chairs", projectId: "mara-finn", title: "Book the ceremony chairs", status: "done", assignee: "ciaran", doneOn: "2026-07-10" },
    { id: "mf-photographer", projectId: "mara-finn", title: "Confirm the photographer", status: "done", assignee: "orla", doneOn: "2026-07-14" },
    { id: "demo_task_checkout", projectId: "mara-finn", title: "Clear Sunday late checkout with housekeeping", status: "done", assignee: "niamh", doneOn: "2026-07-15" },

    // Nora & Cian (at risk: the florist deadline has passed)
    { id: "nc-florist-shortlist", projectId: "nora-cian", title: "Send Nora the florist shortlist", status: "check", due: "2026-07-21", assignee: "niamh", milestoneId: "nc-florist" },
    { id: "nc-photographer-quotes", projectId: "nora-cian", title: "Collect three photographer quotes", status: "todo", due: "2026-08-07", assignee: "niamh" },
    { id: "nc-room-block", projectId: "nora-cian", title: "Hold a room block for the family", status: "todo", due: "2026-09-04", assignee: "orla" },
    { id: "nc-deposit", projectId: "nora-cian", title: "Venue deposit received", status: "done", assignee: "orla", doneOn: "2026-05-11" },
    { id: "nc-save-dates-sent", projectId: "nora-cian", title: "Post the save the dates", status: "done", assignee: "niamh", doneOn: "2026-06-19" },

    // Aisling & Tom (just starting)
    { id: "at-deposit-invoice", projectId: "aisling-tom", title: "Send the deposit invoice", status: "doing", due: "2026-07-17", assignee: "orla", milestoneId: "at-deposit" },
    { id: "at-welcome-pack", projectId: "aisling-tom", title: "Post the welcome pack", status: "todo", due: "2026-07-29", assignee: "niamh" },
    { id: "at-hold-date", projectId: "aisling-tom", title: "Hold the date in the diary", status: "done", assignee: "orla", doneOn: "2026-07-03" },
    { id: "at-first-visit-notes", projectId: "aisling-tom", title: "Write up the first visit", status: "done", assignee: "orla", doneOn: "2026-07-13" },
    { id: "at-call", projectId: "aisling-tom", title: "Call Aisling about guest numbers", status: "done", assignee: "orla", doneOn: "2026-07-16" },

    // Maureen's 60th (on track)
    { id: "mk-menu-options", projectId: "maureen-60", title: "Send Siobhán the final menu", status: "doing", due: "2026-07-17", assignee: "niamh" },
    { id: "mk-cake", projectId: "maureen-60", title: "Cake design from the bakery", status: "waiting", due: "2026-08-14", assignee: "niamh", waitingOn: "the bakery’s sketch", milestoneId: "mk-cake" },
    { id: "mk-invites", projectId: "maureen-60", title: "Print the invitations", status: "todo", due: "2026-07-27", assignee: "orla", milestoneId: "mk-invites" },
    { id: "mk-wine", projectId: "maureen-60", title: "Choose the wine with Aoife", status: "todo", due: "2026-09-11", assignee: "aoife" },
    { id: "mk-room", projectId: "maureen-60", title: "Book the Long Room", status: "done", assignee: "niamh", doneOn: "2026-06-05" },
    { id: "mk-menu", projectId: "maureen-60", title: "Agree the menu with Dara", status: "done", assignee: "dara", doneOn: "2026-07-02" },
    { id: "mk-guest-list", projectId: "maureen-60", title: "Get the guest list from Siobhán", status: "done", assignee: "niamh", doneOn: "2026-07-14" },

    // Ashgrove Tiles team day (off track: three tasks late)
    { id: "demo-t-06", projectId: "ashgrove-day", title: "Order tonic and the good olives", status: "doing", due: "2026-07-14", assignee: "aoife" },
    { id: "ag-headcount-form", projectId: "ashgrove-day", title: "Send Ashgrove the headcount form", status: "todo", due: "2026-07-10", assignee: "orla", milestoneId: "ag-headcount" },
    { id: "ag-coach", projectId: "ashgrove-day", title: "Get coach quotes", status: "todo", due: "2026-07-15", assignee: "ciaran", milestoneId: "ag-coaches" },
    { id: "ag-activities", projectId: "ashgrove-day", title: "Shortlist the afternoon activities", status: "todo", due: "2026-08-14", assignee: "aoife", milestoneId: "ag-activities" },
    { id: "ag-marquee", projectId: "ashgrove-day", title: "Reserve the meadow marquee", status: "done", assignee: "ciaran", doneOn: "2026-06-15" },
    { id: "ag-quote", projectId: "ashgrove-day", title: "Send the signed quote", status: "done", assignee: "orla", doneOn: "2026-06-12" },

    // Saltbox supper club (on track)
    { id: "sb-chef-shortlist", projectId: "saltbox-launch", title: "Shortlist guest chefs", status: "done", assignee: "dara", doneOn: "2026-07-16" },
    { id: "sb-chef-call", projectId: "saltbox-launch", title: "Call the first-choice chef", status: "doing", due: "2026-07-18", assignee: "dara", milestoneId: "sb-chef" },
    { id: "sb-barn-lights", projectId: "saltbox-launch", title: "Price festoon lights for the barn", status: "todo", due: "2026-08-21", assignee: "ciaran" },
    { id: "sb-ticket-page", projectId: "saltbox-launch", title: "Write the ticket page", status: "todo", due: "2026-09-10", assignee: "orla", milestoneId: "sb-tickets" },
    { id: "sb-name", projectId: "saltbox-launch", title: "Settle on the name", status: "done", assignee: "dara", doneOn: "2026-06-18" },

    // Summer open day (wrapped: everything done)
    { id: "demo-t-09", projectId: "summer-open-day", title: "Open day, nine couples through", status: "done", assignee: "niamh", doneOn: "2026-07-12" },
    { id: "od-thank-you", projectId: "summer-open-day", title: "Send thank-you notes to the couples", status: "done", assignee: "orla", doneOn: "2026-07-13" },
    { id: "od-enquiries", projectId: "summer-open-day", title: "Log the three date enquiries", status: "done", assignee: "orla", doneOn: "2026-07-14" },
    { id: "demo_task_linen", projectId: "summer-open-day", title: "Chase the linen order", status: "done", assignee: "niamh", doneOn: "2026-07-08" },
    { id: "od-flyers", projectId: "summer-open-day", title: "Print the flyers", status: "done", assignee: "ciaran", doneOn: "2026-06-11" },
  ];

  // ── Chat ──────────────────────────────────────────────────────────────────
  var chat = [
    { id: "chat-room", kind: "room", title: "The Orchard", unread: 4, mentions: 1 },
    { id: "chat-niamh", kind: "dm", title: "Niamh Kelly", with: "niamh", unread: 1, mentions: 0 },
    { id: "chat-aoife", kind: "dm", title: "Aoife Walsh", with: "aoife", unread: 2, mentions: 0 },
    { id: "chat-dara", kind: "dm", title: "Dara Quinn", with: "dara", unread: 0, mentions: 0 },
    { id: "chat-ciaran", kind: "dm", title: "Ciarán Byrne", with: "ciaran", unread: 0, mentions: 0 },
    { id: "chat-run-sheet", kind: "task", title: "Build the wedding-day run-sheet", taskId: "demo-t-05", unread: 1, mentions: 1 },
    { id: "chat-seating", kind: "task", title: "Approve the final seating plan", taskId: "demo-t-07", unread: 1, mentions: 0 },
  ];

  // ── Home KPI history ──────────────────────────────────────────────────────
  // The seven weeks before this one, oldest first, as they read each Thursday
  // morning. This week's value always comes from the live data (Lab.derive.kpis).
  // Done this week has no stored history: it is summed from activity().
  var kpiHistory = {
    open: [24, 26, 27, 25, 28, 29, 27],
    due: [5, 3, 6, 4, 5, 3, 5],
    late: [0, 1, 1, 0, 2, 1, 2],
  };

  // ── A year of activity (things done, by day) ──────────────────────────────
  // Seeded, deterministic. Weekdays carry the work, Saturdays are event days,
  // Sundays are quiet; spring and summer are the busy season; the week around
  // Christmas is near empty. Ends on Sunday 12 July 2026: this week's days
  // (Monday 13 to today) are counted from the tasks by Lab.derive.activity, so
  // Home's "done this week" and the board can never disagree.
  var activityHistory = (function () {
    var seed = 20260716;
    function rnd() {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    var WEEKDAY = [1.0, 1.1, 1.0, 1.15, 0.9, 0.45, 0.12]; // Monday first
    var SEASON = [0.35, 0.5, 0.7, 0.85, 1.0, 1.1, 1.15, 1.0, 1.0, 0.95, 0.7, 0.45]; // January first
    var out = [];
    var start = Date.UTC(2025, 6, 14); // Monday 14 July 2025
    var end = Date.UTC(2026, 6, 12); // Sunday 12 July 2026
    for (var t = start; t <= end; t += 86400000) {
      var d = new Date(t);
      var iso = d.toISOString().slice(0, 10);
      var wd = (d.getUTCDay() + 6) % 7;
      var month = d.getUTCMonth();
      var day = d.getUTCDate();
      var holiday = (month === 11 && day >= 23) || (month === 0 && day <= 2);
      var r = rnd();
      var n = 0;
      if (!holiday && r > 0.1) n = Math.round(2.6 * WEEKDAY[wd] * SEASON[month] * (0.35 + rnd() * 1.3));
      out.push({ date: iso, count: n });
    }
    return out;
  })();

  Lab.world = {
    today: NOW,
    timeZone: "Europe/Dublin",
    locale: "en-GB",
    me: "orla",
    workspace: "the-orchard",
    workspaces: workspaces,
    people: people,
    projects: projects,
    tasks: tasks,
    chat: chat,
    trial: trial,
    kpiHistory: kpiHistory,
    activityHistory: activityHistory,
    // The board's real columns, in order (src/lib/board-columns.ts with
    // withPlainColumnNames: the shipped "Review" reads "To check").
    boardColumns: [
      { status: "todo", key: "todo", name: "To do" },
      { status: "doing", key: "doing", name: "In progress" },
      { status: "check", key: "review", name: "To check" },
      { status: "waiting", key: "waiting", name: "Waiting" },
      { status: "done", key: "done", name: "Done" },
    ],
  };
})(typeof window !== "undefined" ? window : globalThis);
