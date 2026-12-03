/*
 * Lab.m4.renderGuest: the exact page guests see. Master 4, ported, not redesigned.
 *
 * Source: reference/master4/M4-Core.dc.html (viewer "guest"). The stage is
 * Master 4's 1440 x 810 board, scaled to fit, with its two columns (64-924 and
 * 996-1376); below 1024px wide, or when the board would shrink under 85%, it
 * becomes Master 4's single scrolling column. Palette: Master 4's own, scoped
 * under .m4 (m4-guest.css). The rail is Lab.rail, so the marks are one component.
 *
 *   var page = Lab.m4.renderGuest(el, project, {
 *     theme: 'dark' | 'light', layout: 'auto' | 'stage' | 'stack', viewer: 'guest',
 *     follow: 'idle' | 'pending' | 'following', followEmail, lastVisit, today,
 *     onExit: function () {}   // shows Master 4's "Back to your view" in the header
 *   });
 *   page.update(project, options); page.destroy();
 *
 * Lab differences, each deliberate: links that would leave the page (maps, a
 * calendar, the venue's site, signalstudio.ie) are inert text or simulated
 * hand-offs, because the lab makes no remote requests; nothing is stored in
 * localStorage; when the project's page is not shared yet (share.live false) the
 * page says it is a private preview and offers no follow form (the App's Master 3
 * truth rule: the private preview never poses as the live page).
 */
(function () {
  "use strict";

  var Lab = (window.Lab = window.Lab || {});
  var DAY = 86400000;

  function R() {
    if (!Lab.rail) throw new Error("Lab.m4 needs shared/rail.js loaded first");
    return Lab.rail;
  }

  /* Words per kind of project. Wedding is Master 4's own preset; the others
     follow its launch preset and its template rules. */
  var KINDS = {
    wedding: { eyebrow: "A shared wedding timeline", panelLabel: "The wedding day", unitNoun: "the wedding day", timeNote: "Ceremony", afterWord: "Married", afterL1: "at {placeName}", afterMode: "closed", eventTitle: "{owner}’s wedding", news: "news as {owner} tick things off", giftLead: "Gifted by", follower: ["guest", "guests"] },
    birthday: { eyebrow: "A shared birthday timeline", panelLabel: "The party", unitNoun: "the party", timeNote: "From", afterWord: "Celebrated", afterL1: "at {placeName}", afterMode: "closed", eventTitle: "{owner}", news: "news as the plans come together", giftLead: "Shared by", follower: ["guest", "guests"] },
    corporate: { eyebrow: "A shared event timeline", panelLabel: "The event day", unitNoun: "the event", timeNote: "Starts", afterWord: "Done", afterL1: "at {placeName}", afterMode: "closed", eventTitle: "{owner}", news: "news as the day comes together", giftLead: "Shared by", follower: ["person", "people"] },
    launch: { eyebrow: "A shared opening timeline", panelLabel: "Opening day", unitNoun: "opening day", timeNote: "Doors open", afterWord: "Open", afterL1: "now at", afterMode: "open", eventTitle: "{owner} opening day", news: "news as {owner} gets ready", giftLead: "Shared by", follower: ["person", "people"] }
  };

  function slugify(s) { return String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function lowerFirst(t) { return /^[A-Z]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function listJoin(a) { return a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function mask(email) { var e = String(email || ""); var at = e.indexOf("@"); return at < 1 ? e : e.charAt(0) + "•••" + e.slice(at); }

  var ICON = {
    share: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"></path><path d="M7.5 7.5L12 3l4.5 4.5"></path><path d="M8 11H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18 11h-2"></path></svg>',
    tick: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>',
    tickBold: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>',
    cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"></rect><path d="M3.5 10h17"></path><path d="M8 3v4"></path><path d="M16 3v4"></path></svg>',
    chevron: '<svg class="m4-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>',
    out: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"></path><path d="M20 4l-9 9"></path><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"></path></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"></path><path d="M7.5 10.5L12 15l4.5-4.5"></path><path d="M5 20h14"></path></svg>',
    pin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"></path><circle cx="12" cy="10" r="2.4"></circle></svg>',
    mail: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><rect x="3" y="5.5" width="18" height="13" rx="2.5"></rect><path d="M4 7.5l8 5.5 8-5.5"></path></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12"></path><path d="M18 6L6 18"></path></svg>',
    smallTick: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>'
  };

  /* ── the facts and words for one render (Master 4's renderVals, guest) ── */

  function compute(inst) {
    var rail = R(); var f = rail.fmt; var esc = rail.esc;
    var p = inst.project || {}; var o = inst.o; var s = inst.s;
    /* The page's own words: project.guest (Lab.world) first, then the kind's preset. */
    var g = p.guest || {};
    var kind = Object.assign({}, KINDS[p.kind] || KINDS.wedding);
    if (g.eyebrow) kind.eyebrow = g.eyebrow;
    if (g.timeNote) kind.timeNote = g.timeNote;
    if (g.giftLead) kind.giftLead = g.giftLead;
    if (p.dayNoun) kind.unitNoun = p.dayNoun;
    var derive = Lab.derive || null;
    var share = p.share || {};
    var dshare = derive && derive.share ? (function () { try { return derive.share(p); } catch (e) { return null; } })() : null;
    var mod = rail.model(p, { audience: "guest", today: o.today });
    var ms = mod.ms; var N = mod.N;
    var T = mod.T; var ty = new Date(T).getUTCFullYear();
    var yr = function (t) { var y = new Date(t).getUTCFullYear(); return y !== ty ? " ’" + String(y).slice(2) : ""; };
    var owner = g.couple || p.name || "This timeline";
    var ownerBare = String(owner).replace(/\.$/, "");
    var rawPlace = p.place || "";
    var placeParts = rawPlace.split(/\s+·\s+|,\s*/);
    var placeName = g.placeName || placeParts[0] || rawPlace;
    var addressLine = g.addressLine || (placeParts.length > 1 ? placeParts.slice(1).join(" · ") : rawPlace);
    /* Master 4 shows the place as "The Orchard · [Venue town]". */
    var place = g.placeName ? placeName + (addressLine ? " · " + String(addressLine).split(/\s+·\s+/)[0] : "") : rawPlace.replace(/,\s*/g, " · ");
    var fill = function (x) { return x == null ? x : String(x).replace(/\{owner\}/g, owner).replace(/\{placeName\}/g, placeName); };
    var ws = null;
    try { ws = derive && derive.workspace ? derive.workspace() : null; } catch (e) { ws = null; }
    var giftName = g.giftName || (ws && ws.name) || "";
    var urlRaw = (dshare && dshare.url) || share.url;
    var shareUrl = urlRaw ? String(urlRaw).replace(/^https?:\/\//, "") : "signalstudio.ie/t/" + slugify(owner);

    var fin = ms[mod.finalIdx] || null;
    var last = mod.finalIdx;
    var nextIdx = mod.nextIdx;
    var after = mod.after; var onDay = mod.onDay; var dayBefore = mod.dayBefore; var lastDays = mod.lastDays;
    var many = mod.many;
    var afterMode = kind.afterMode;
    var openAfter = after && afterMode === "open";
    var direct = openAfter;
    var timePhrase = function (x) { return x && x.m.time ? (kind.timeNote ? kind.timeNote + " at " + f.time(x.m.time) : "From " + f.time(x.m.time)) : ""; };
    var completeLine = N === 1 ? "The milestone is complete." : "All " + N + " milestones are complete.";
    var nounN = function (n) { return n === 1 ? "milestone" : "milestones"; };

    /* Countdown */
    var big, u1, u2, isWord = false;
    if (!fin) { big = "–"; u1 = "No dates"; u2 = "yet"; isWord = true; }
    else if (after) {
      /* Master 4: "Married / at The Orchard / [Venue town]"; "Open / now at / [Shop address]".
         With no town or address to hand, Master 4's own fallback is the final's date. */
      isWord = true; big = kind.afterWord; u1 = fill(kind.afterL1);
      u2 = (kind.afterMode === "open" ? String(addressLine || "") : String(addressLine || "").split(/\s+·\s+/)[0]) || f.dMY(fin.t);
    }
    else {
      /* The numeral is Lab.derive's countdown whenever the page is drawn on the world's clock. */
      var cd = null;
      if (mod.derived && derive && derive.countdown) { try { cd = derive.countdown(p); } catch (e) { cd = null; } }
      var n = cd && typeof cd.days === "number" ? cd.days : fin.days;
      if (n === 0) { isWord = true; big = "Today"; u1 = "is"; u2 = kind.unitNoun; }
      else { big = String(n); u1 = n === 1 ? "day until" : "days until"; u2 = kind.unitNoun; }
    }
    var countSr = [big, u1, u2].filter(Boolean).join(" ") + "." + (onDay && fin && fin.m.time ? " " + timePhrase(fin) + "." : "");

    /* Names: measured, never clipped */
    var w64 = rail.measure(owner, 64, 600, -0.04);
    var h1 = Math.floor(64 * Math.min(1, (860 * 0.97) / Math.max(1, w64)));
    var nameWrap = h1 < 40; if (nameWrap) h1 = 40;

    /* Panel */
    var panelLabel = fin ? kind.panelLabel + " · " + f.weekday(fin.t) : kind.panelLabel;
    var panelDate = fin ? f.dMY(fin.t) : "Dates to come";
    var panelTime = fin && !after ? timePhrase(fin) : "";
    var showProgress = !after && !lastDays && N > 0;
    var pct = N ? Math.round((mod.doneCount / N) * 100) : 0;
    var progressText = mod.doneCount + " of " + N + " " + nounN(N) + " done";
    var showCal = !after && !onDay && !!fin;
    var showDirSolid = onDay || openAfter;
    var showDirOutline = dayBefore && !after;

    /* Calendar */
    var address = rawPlace || placeName;
    var copyText = fin ? f.long(fin.t) + (fin.m.time ? ", " + f.time(fin.m.time) : "") + ", " + address : "";
    var eventTitle = p.eventTitle || fill(kind.eventTitle);
    var timed = !!(fin && fin.m.time);
    var calNote = fin ? "Adds " + eventTitle + ", " + f.long(fin.t) + (timed ? ", from " + f.time(fin.m.time) + " (Irish time)." : ", as an all-day event.") : "";

    /* Email rules (Master 4): news as things are ticked off, a week before
       anything For you, a month, a week and a day before the final. */
    var reminders = [];
    ms.forEach(function (x) { if (x.forYou && !x.done && !x.isFinal) reminders.push({ t: x.t - 7 * DAY, what: x.title + " reminder" }); });
    if (fin) [[30, "One month to go"], [7, "One week to go"], [1, "One day to go"]].forEach(function (r) { reminders.push({ t: fin.t - r[0] * DAY, what: r[1], fin: true }); });
    var upcomingRem = reminders.filter(function (r) { return r.t >= T; }).sort(function (a, b) { return a.t - b.t; });
    var nextRem = upcomingRem[0];
    var fyLeft = ms.filter(function (x) { return x.forYou && !x.isFinal && x.t - 7 * DAY >= T; });
    var finLeft = reminders.some(function (r) { return r.fin && r.t >= T; });
    var targets = [];
    if (fyLeft.length === 1) targets.push("the " + lowerFirst(fyLeft[0].title));
    else if (fyLeft.length > 1) targets.push("anything you need to do");
    if (finLeft) targets.push(kind.unitNoun);
    var news = fill(kind.news);
    var remPart = targets.length ? "reminders before " + listJoin(targets) : "";
    var pitchFull = "Get " + (remPart ? remPart + ", and " : "") + "news as it happens.";
    var pitchMid = "Get " + (finLeft ? "reminders before " + kind.unitNoun + ", and " : "") + "news as it happens.";
    var pitchShort = "Get news and reminders by email.";
    var fits2 = function (txt) { return rail.measure(txt, 15, 400, 0) <= 380 * 2 * 0.92; };
    var pitchNormal = inst.isStage ? ([pitchFull, pitchMid, pitchShort].filter(fits2)[0] || pitchShort) : pitchFull;
    var followPitch = direct ? "The timeline has ended. Want to hear from " + owner + " directly?" : pitchNormal;
    var followingLine = direct ? "You’ll hear from " + owner + " about offers and events." : "You’ll get " + [news, remPart].filter(Boolean).join(", and ") + ".";
    var nextEmailGuest = "";
    if (!direct) {
      /* The world's scheduled next email wins (a schedule, never a receipt). */
      var given = share.nextEmail;
      var givenDate = given && typeof given === "object" ? given.date : given;
      var givenWhat = given && typeof given === "object" ? given.what : share.nextEmailWhat;
      if (givenDate && /^\d{4}-\d{2}-\d{2}/.test(String(givenDate)) && givenWhat && rail.parseDay(givenDate) >= T) {
        var gt = rail.parseDay(givenDate);
        nextEmailGuest = "Next email: " + (gt === T ? "today" : f.short(gt) + yr(gt)) + " · " + givenWhat;
      } else if (nextRem) nextEmailGuest = "Next email: " + (nextRem.t === T ? "today" : f.short(nextRem.t) + yr(nextRem.t)) + " · " + nextRem.what;
    }

    /* Meta beside Coming up: new since the last visit, or a real Updated date (Master 4). */
    var lvStr = String(o.lastVisit || "").trim();
    var lv = /^\d{4}-\d{2}-\d{2}$/.test(lvStr) ? rail.parseDay(lvStr) : null;
    var newSince = lv != null && lv < T ? ms.filter(function (x) { return x.done && x.t >= lv; }) : [];
    var newText = newSince.length ? "New since your last visit: " + (newSince.length > 2 ? newSince.slice(0, 2).map(function (x) { return x.title; }).join(", ") + " and " + (newSince.length - 2) + " more" : listJoin(newSince.map(function (x) { return x.title; }))) : "";
    var updStr = g.updated || share.updated || p.updated || "";
    var updT = /^\d{4}-\d{2}-\d{2}/.test(String(updStr)) ? rail.parseDay(updStr) : null;
    var updatedText = updT != null && updT <= T && T - updT <= 60 * DAY ? "Updated " + f.dM(updT) : "";
    var metaText = newText || updatedText;
    var metaIsNew = !!newText;

    /* Coming up (stage): never the hero's own target */
    var pool = ms.filter(function (x) { return !x.done && !x.isFinal; });
    var pick = pool.slice(0, 3);
    var fy = pool.filter(function (x) { return x.forYou; })[0];
    if (fy && pick.length === 3 && pick.indexOf(fy) === -1) pick[2] = fy;
    var dot = function (x) { return String(x).replace(/[.\s]+$/, "") + "."; };
    var whenOf = function (d) { return d === 1 ? "tomorrow" : "in " + d + " days"; };
    var rows = after || lastDays ? [] : pick.map(function (x) {
      var d = x.days; var isNext = x.i === nextIdx; var nt = x.m.note || "";
      return {
        sr: dot((isNext ? (d === 0 ? "Today" : "Next") : "Coming up") + (x.forYou ? ", for you" : "") + (d > 0 ? ", " + whenOf(d) : "") + ": " + x.title + ", " + f.long(x.t) + (nt ? ". " + nt : "")),
        num: d === 0 ? "Today" : String(d), unit: d === 0 ? "" : d === 1 ? "day" : "days",
        title: x.title, strong: isNext || x.forYou, isNext: isNext && d !== 0, fy: x.forYou, note: nt, noteFy: x.forYou,
        date: f.short(x.t) + yr(x.t)
      };
    });
    var kBefore = N - 1;
    var doneLine = kBefore === 1 ? "The milestone before " + kind.unitNoun + " is done." : "All " + kBefore + " milestones before " + kind.unitNoun + " are done.";

    /* The last two days */
    var planSrc = g.plan && g.plan.length ? g.plan : (fin && fin.m.time ? [[fin.m.time, kind.timeNote || kind.panelLabel]] : []);
    var planItems = planSrc.slice(0, 4).map(function (q) { return { time: f.time(q[0]), what: fill(q[1]) }; });

    /* Phone: For you block */
    var fyList = ms.filter(function (x) { return x.forYou && !x.done && !x.isFinal; });
    var showForYouBlock = !inst.isStage && !after && !lastDays && fyList.length > 0;
    var fyRows = fyList.map(function (x) {
      var remT = x.t - 7 * DAY; var remindText = ""; var remindLink = "";
      if (remT >= T) {
        if (s.follow === "following") remindText = "We’ll email you a reminder on " + f.short(remT) + yr(remT) + ".";
        else if (s.follow === "confirm") remindText = "Confirm your email to get a reminder on " + f.short(remT) + yr(remT) + ".";
        else remindLink = "Get a reminder a week before";
      }
      var nt = x.m.note || "";
      return { sr: dot("For you" + (x.days > 0 ? ", " + whenOf(x.days) : ", today") + ": " + x.title + ", " + f.long(x.t) + (nt ? ". " + nt : "")), num: x.days === 0 ? "Today" : String(x.days), unit: x.days === 0 ? "" : x.days === 1 ? "day" : "days", title: x.title, date: f.long(x.t), note: nt, remindText: remindText, remindLink: remindLink };
    });

    var live = (dshare ? dshare.live : share.live) !== false;
    return {
      esc: esc, f: f, mod: mod, ms: ms, N: N, fin: fin, last: last, kind: kind, owner: owner, ownerBare: ownerBare, place: place, placeName: placeName,
      addressLine: addressLine, travelNote: g.travelNote || "", dayNote: fill(g.dayNote || ""),
      giftName: giftName, giftLead: kind.giftLead, hasCredit: !!giftName && giftName.replace(/\.$/, "") !== ownerBare, shareUrl: shareUrl,
      after: after, onDay: onDay, dayBefore: dayBefore, lastDays: lastDays, many: many, openAfter: openAfter, direct: direct,
      big: big, u1: u1, u2: u2, isWord: isWord, countSr: countSr, h1: h1, nameWrap: nameWrap,
      panelLabel: after ? kind.panelLabel + (fin ? " · " + f.weekday(fin.t) : "") : panelLabel, panelDate: panelDate, panelTime: panelTime,
      hasPanelPlace: !!place && (!after || openAfter), showProgress: showProgress, pct: pct, progressText: progressText, doneCount: mod.doneCount,
      showCal: showCal, showDirSolid: showDirSolid, showDirOutline: showDirOutline, copyText: copyText, calNote: calNote, eventTitle: eventTitle,
      followPitch: followPitch, followingLine: followingLine, nextEmailGuest: nextEmailGuest,
      trustText: (direct ? "Emails come from " + owner + " via Signal." : "Emails come from Signal for " + ownerBare + ".") + " Unsubscribe in one click ·",
      metaText: metaText, metaIsNew: metaIsNew, newText: newText, updatedText: updatedText,
      rows: rows, doneLine: doneLine, planItems: planItems, completeLine: completeLine,
      showForYouBlock: showForYouBlock, fyRows: fyRows,
      heroDate: fin ? f.long(fin.t) + (!after && fin.m.time ? " · " + f.time(fin.m.time) : "") : "",
      afterNote: g.afterNote ? fill(g.afterNote) : "",
      live: live,
      today: mod.today
    };
  }

  /* ── markup ────────────────────────────────────────────────────── */

  function header(c, inst, stage) {
    var e = c.esc; var s = inst.s;
    var h = '<header class="m4-head">' +
      '<p class="m4-mark"><span aria-hidden="true">timeline<span class="m4-mark-dot">.</span></span><span class="m4-sr">timeline. Made with Signal</span></p>' +
      '<div class="m4-head-actions">';
    if (typeof inst.o.onExit === "function") h += '<button id="' + inst.id + '-unpreview" type="button" class="m4-btn m4-btn--ghost m4-unpreview">' + (stage ? "Back to your view" : "Your view") + "</button>";
    if (!c.live) h += '<span class="m4-private">Private preview. Guests see this page once you share it.</span>';
    else {
      h += '<div class="m4-share-wrap" id="' + inst.id + '-share-wrap"><button id="' + inst.id + '-share" type="button" class="m4-btn m4-btn--outline m4-share" aria-expanded="' + String(!!s.sharePop) + '"' + (s.sharePop ? ' aria-controls="' + inst.id + '-share-pop"' : "") + ">" +
        (s.sharePop === "copied" ? ICON.tick : ICON.share) + (stage ? (s.sharePop === "copied" ? "Link copied" : "Share this timeline") : (s.sharePop === "copied" ? "Copied" : "Share")) + "</button>";
      if (s.sharePop && stage) h += sharePop(c, inst);
      h += "</div>";
    }
    h += "</div></header>";
    if (s.sharePop && !stage) h += sharePop(c, inst);
    return h;
  }

  function sharePop(c, inst) {
    var e = c.esc; var s = inst.s;
    return '<div id="' + inst.id + '-share-pop" class="m4-pop m4-share-pop">' +
      (s.sharePop === "copied" ? '<p class="m4-pop-title">Link copied</p>' : "") +
      (s.sharePop === "manual" ? '<label class="m4-pop-title" for="' + inst.id + '-share-url">Copy this link</label><input id="' + inst.id + '-share-url" class="m4-copy-input" type="text" readonly value="' + e("https://" + c.shareUrl) + '">' : "") +
      '<p class="m4-pop-note">Paste it into a message to share this timeline.</p></div>';
  }

  function calMenu(c, inst) {
    var e = c.esc; var s = inst.s;
    var items = [
      { id: "g", label: "Google Calendar", sub: "Opens a new tab. Press Save there" },
      { id: "a", label: "Apple or Outlook", sub: "Downloads a calendar file to open" },
      { id: "c", label: "Copy the date and place", sub: "To paste anywhere" }
    ];
    var apple = /Macintosh|iPhone|iPad|iPod/.test(navigator.userAgent || "");
    if (apple) items = [items[1], items[0], items[2]];
    inst.calIds = items.map(function (x) { return inst.id + "-cal-" + x.id; });
    var h = '<div class="m4-pop m4-cal-pop">';
    if (!s.calManual) {
      h += '<div role="menu" aria-label="' + e("Add " + c.eventTitle + " to a calendar") + '" aria-describedby="' + inst.id + '-cal-note">';
      items.forEach(function (x) { h += '<button id="' + inst.id + "-cal-" + x.id + '" role="menuitem" tabindex="-1" type="button" class="m4-menu-item" data-cal="' + x.id + '"><span class="m4-menu-label">' + e(x.label) + '</span><span class="m4-menu-sub">' + e(x.sub) + "</span></button>"; });
      h += '</div><p id="' + inst.id + '-cal-note" class="m4-cal-note">' + e(c.calNote) + "</p>";
    } else {
      h += '<div class="m4-cal-manual"><label class="m4-pop-title" for="' + inst.id + '-cal-text">Copy this</label><input id="' + inst.id + '-cal-text" class="m4-copy-input" type="text" readonly value="' + e(c.copyText) + '"></div>';
    }
    return h + "</div>";
  }

  function calButton(c, inst, block) {
    var s = inst.s;
    var label = s.calDone === "google" ? "Opened in a new tab" : s.calDone === "ics" ? "Check your downloads" : s.calDone === "copied" ? "Date copied" : "Add to my calendar";
    var icon = s.calDone === "google" ? ICON.out : s.calDone === "ics" ? ICON.down : s.calDone === "copied" ? ICON.tickBold : ICON.cal;
    return '<div id="' + inst.id + '-cal-wrap" class="m4-cal-wrap' + (block ? " m4-cal-wrap--block" : "") + '">' +
      '<button id="' + inst.id + '-cal" type="button" class="m4-btn m4-btn--solid m4-cal" aria-haspopup="menu" aria-expanded="' + String(!!s.calOpen) + '">' + icon + c.esc(label) + (!s.calDone && !block ? ICON.chevron : "") + "</button>" +
      (s.calOpen ? calMenu(c, inst) : "") + "</div>";
  }

  function directions(c, solid, block) {
    return '<span class="m4-btn ' + (solid ? "m4-btn--solid" : "m4-btn--outline") + (block ? " m4-btn--block" : "") + ' m4-dir">' + ICON.pin + (solid || block ? "Get directions" : "Directions") + "</span>";
  }

  function followSection(c, inst, stage) {
    var e = c.esc; var s = inst.s; var id = inst.id;
    var h = '<section id="' + id + '-follow" class="m4-follow" aria-labelledby="' + id + '-follow-h">' +
      '<h2 id="' + id + '-follow-h" class="m4-label" tabindex="-1">' + (c.direct ? "Stay in touch" : "Follow along") + "</h2>";
    if (!c.live) {
      h += '<p class="m4-follow-text">Guests can follow along once you share this page.</p>';
    } else if (s.follow === "idle") {
      var help = '<p id="' + id + '-email-help" class="m4-help">' + (s.invalid ? '<span class="m4-error">' + e(s.errorText) + "</span>" : "") + "<span>" + e(s.invalid ? "Unsubscribe in one click ·" : c.trustText) + '</span> <span class="m4-link">Privacy</span></p>';
      h += '<p class="m4-follow-text">' + e(c.followPitch) + "</p>" +
        '<label class="m4-field-label" for="' + id + '-email">Email address</label>';
      if (stage) {
        h += '<div class="m4-field' + (s.invalid ? " m4-field--invalid" : "") + '"><input id="' + id + '-email" type="email" autocomplete="email" placeholder="you@example.com" value="' + e(s.email) + '" aria-invalid="' + String(!!s.invalid) + '" aria-describedby="' + id + '-email-help"><button type="button" class="m4-btn m4-btn--soft m4-submit">' + (c.direct ? "Keep me posted" : "Email me updates") + "</button></div>" + help;
      } else {
        h += '<input id="' + id + '-email" class="m4-field m4-field--stack' + (s.invalid ? " m4-field--invalid" : "") + '" type="email" autocomplete="email" placeholder="you@example.com" value="' + e(s.email) + '" aria-invalid="' + String(!!s.invalid) + '" aria-describedby="' + id + '-email-help">' + help +
          '<button type="button" class="m4-btn m4-btn--outline m4-btn--block m4-submit">' + (c.direct ? "Keep me posted" : "Email me updates") + "</button>";
      }
    } else if (s.follow === "confirm") {
      h += '<p id="' + id + '-confirm" class="m4-follow-text" tabindex="-1">Check your inbox for an email from <span class="m4-strong">' + e(c.owner + " via Signal") + "</span>, subject “" + (c.direct ? "Confirm emails" : "Confirm updates") + "”. Open it to start.</p>" +
        '<div class="m4-chip">' + ICON.mail + '<span class="m4-chip-text">Sent to <span class="m4-strong">' + e(s.hint) + '</span></span><button id="' + id + '-resend" type="button" class="m4-btn m4-btn--ghost m4-chip-btn">' + (s.resent ? "Sent again" : "Resend") + "</button></div>" +
        '<p class="m4-wrong">Wrong address? <button id="' + id + '-change" type="button" class="m4-link m4-link-btn">Use a different email</button></p>';
    } else {
      h += '<p class="m4-follow-text">' + e(c.followingLine) + "</p>" +
        '<div class="m4-chip m4-chip--following"><span class="m4-chip-tick">' + ICON.smallTick + '</span><span class="m4-chip-text">Following as <span class="m4-strong">' + e(s.hint) + '</span></span><button id="' + id + '-unfollow" type="button" class="m4-btn m4-btn--ghost m4-chip-btn">Unfollow</button></div>' +
        (c.nextEmailGuest ? '<p class="m4-next-email">' + e(c.nextEmailGuest) + "</p>" : "");
    }
    return h + "</section>";
  }

  function footer(c, inst, stage) {
    var e = c.esc;
    var credit = c.hasCredit ? "<span>" + e(c.giftLead) + ' <span class="m4-link m4-strong">' + e(c.giftName) + "</span></span>" : "";
    var made = '<span class="m4-made">Made with <span class="m4-signal">signal<span class="m4-signal-dot">.</span></span></span>';
    if (stage) {
      var showUpdated = !!c.updatedText && !c.newText && !(c.rows.length || (!c.after && !c.lastDays));
      return '<footer class="m4-foot"><p class="m4-foot-side">' + credit + '</p><p class="m4-foot-side">' + (showUpdated ? "<span>" + e(c.updatedText) + '</span><span aria-hidden="true">·</span>' : "") + made + "</p></footer>";
    }
    return '<footer class="m4-foot m4-foot--stack">' + (credit ? '<p class="m4-foot-side">' + credit + "</p>" : "") + '<p class="m4-foot-side">' + made + "</p></footer>";
  }

  function railHolder(inst) { return '<div class="m4-rail-slot" data-m4-rail></div>'; }

  function stageHTML(c, inst) {
    var e = c.esc; var id = inst.id;
    var heroTop = c.nameWrap ? 80 : 104;
    var h = '<div class="m4-stage-inner">' + header(c, inst, true) + "<main>";
    h += '<div class="m4-hero" style="top:' + heroTop + 'px"><p class="m4-label">' + e(c.kind.eyebrow) + "</p>" +
      '<h1 class="m4-names' + (c.nameWrap ? " m4-names--wrap" : "") + '"' + (c.nameWrap ? "" : ' style="font-size:' + c.h1 + 'px"') + ">" + e(c.owner) + "</h1>" +
      '<p class="m4-count"><span class="m4-sr">' + e(c.countSr) + '</span><span aria-hidden="true" class="m4-big' + (c.isWord ? " m4-big--word" : "") + '">' + e(c.big) + '</span><span aria-hidden="true" class="m4-units"><span>' + e(c.u1) + "</span><span>" + e(c.u2) + "</span></span></p></div>";
    h += '<section class="m4-panel" aria-labelledby="' + id + '-day-h"><h2 id="' + id + '-day-h" class="m4-label">' + e(c.panelLabel) + "</h2>" +
      '<p class="m4-panel-date">' + e(c.panelDate) + "</p>" +
      (c.panelTime ? '<p class="m4-panel-time">' + e(c.panelTime) + "</p>" : "") +
      (c.hasPanelPlace ? '<p class="m4-panel-place" style="margin-top:' + (c.panelTime ? 0 : 8) + 'px"><span class="m4-link">' + e(c.place) + "</span></p>" : "") +
      (c.showProgress ? '<div class="m4-progress"><p aria-hidden="true">' + e(c.progressText) + '</p><div class="m4-bar" role="progressbar" aria-label="Milestones done" aria-valuemin="0" aria-valuemax="' + c.N + '" aria-valuenow="' + c.doneCount + '" aria-valuetext="' + e(c.progressText) + '"><span class="m4-bar-fill" style="width:' + c.pct + '%"></span></div></div>' : "") +
      '<div class="m4-panel-actions">' + (c.showCal ? calButton(c, inst, false) : "") + (c.showDirSolid ? directions(c, true) : "") + (c.showDirOutline ? directions(c, false) : "") + "</div></section>";
    h += '<section class="m4-timeline" aria-labelledby="' + id + '-tl-h"><h2 id="' + id + '-tl-h" class="m4-sr">Milestones</h2>' + railHolder(inst) + "</section>";
    /* Bottom left */
    if (c.after) {
      h += '<section class="m4-left" aria-labelledby="' + id + '-note-h"><h2 id="' + id + '-note-h" class="m4-label">' + e(c.afterNote ? "From " + c.owner : "Thank you for following") + '</h2><p class="m4-note">' + e(c.afterNote || c.completeLine) + "</p></section>";
    } else if (c.lastDays) {
      h += '<section class="m4-left" aria-labelledby="' + id + '-plan-h"><h2 id="' + id + '-plan-h" class="m4-label">On the day</h2>' +
        (c.planItems.length ? '<ul class="m4-plan" style="grid-template-columns:repeat(' + Math.max(3, c.planItems.length) + ',minmax(0,1fr))">' + c.planItems.map(function (q) { return '<li><span class="m4-sr">' + e(q.time + ": " + q.what + ".") + '</span><span aria-hidden="true" class="m4-plan-time">' + e(q.time) + '</span><span aria-hidden="true" class="m4-plan-what">' + e(q.what) + "</span></li>"; }).join("") + "</ul>" : "") +
        (c.dayNote ? '<p class="m4-day-note' + (c.planItems.length ? "" : " m4-day-note--solo") + '">' + e(c.dayNote) + "</p>" : "") + "</section>";
    } else {
      h += '<section class="m4-left" aria-labelledby="' + id + '-up-h"><div class="m4-left-head"><h2 id="' + id + '-up-h" class="m4-label">Coming up</h2><div class="m4-left-meta">' +
        (c.metaText ? '<p class="m4-meta' + (c.metaIsNew ? " m4-meta--new" : "") + '">' + e(c.metaText) + "</p>" : "") +
        (c.many ? '<button id="' + id + '-all" type="button" class="m4-link m4-link-btn m4-all-btn" aria-haspopup="dialog">See all ' + c.N + " dates</button>" : "") + "</div></div>";
      if (c.rows.length) {
        h += '<ul class="m4-rows">' + c.rows.map(function (r) {
          return '<li class="m4-row"><span class="m4-sr">' + e(r.sr) + '</span><span aria-hidden="true" class="m4-row-num"><span class="m4-row-n">' + e(r.num) + '</span><span class="m4-row-unit">' + e(r.unit) + "</span></span>" +
            '<span aria-hidden="true" class="m4-row-main"><span class="m4-row-head"><span class="m4-row-title' + (r.strong ? " m4-row-title--strong" : "") + '">' + e(r.title) + "</span>" +
            (r.isNext ? '<span class="m4-tag m4-tag--next">Next</span>' : "") + (r.fy ? '<span class="m4-tag m4-tag--fy">For you</span>' : "") + "</span>" +
            (r.note ? '<span class="m4-row-note' + (r.noteFy ? " m4-row-note--fy" : "") + '">' + e(r.note) + "</span>" : "") + "</span>" +
            '<span aria-hidden="true" class="m4-row-date">' + e(r.date) + "</span></li>";
        }).join("") + "</ul>";
      } else h += '<p class="m4-done-line">' + e(c.doneLine) + "</p>";
      h += "</section>";
    }
    /* Bottom right */
    if ((!c.after && !c.lastDays) || c.openAfter) h += followSection(c, inst, true);
    else if (c.lastDays && !c.after) {
      h += '<section class="m4-right" aria-labelledby="' + id + '-get-h"><h2 id="' + id + '-get-h" class="m4-label">Getting there</h2><p class="m4-get-place"><span class="m4-link">' + e(c.placeName) + '</span></p><p class="m4-get-address">' + e(c.addressLine) + "</p>" + (c.travelNote ? '<p class="m4-get-note">' + e(c.travelNote) + "</p>" : "") + "</section>";
    } else if (c.after && (c.afterNote || inst.s.follow === "following")) {
      h += '<section class="m4-right" aria-labelledby="' + id + '-closed-h"><h2 id="' + id + '-closed-h" class="m4-label">' + (c.afterNote ? "Milestones" : "Email updates") + '</h2><p class="m4-closed-line">' + e(c.afterNote ? c.completeLine : "You followed along.") + "</p>" +
        (inst.s.follow === "following" ? '<p class="m4-closed-sub">No more emails will be sent. <button id="' + id + '-remove" type="button" class="m4-link m4-link-btn">Remove my email</button></p>' : "") + "</section>";
    }
    h += "</main>" + footer(c, inst, true);
    if (inst.s.allOpen) h += allDialog(c, inst);
    return h + "</div>";
  }

  function allDialog(c, inst) {
    var e = c.esc; var f = c.f; var id = inst.id;
    var rowsPerCol = Math.ceil(c.N / 2);
    return '<div class="m4-scrim" aria-hidden="true"></div><div id="' + id + '-all-dialog" class="m4-dialog m4-pop-anim" role="dialog" aria-modal="true" aria-labelledby="' + id + '-all-h">' +
      '<div class="m4-dialog-head"><h2 id="' + id + '-all-h">All ' + c.N + ' dates</h2><button id="' + id + '-all-close" type="button" class="m4-btn m4-btn--ghost m4-icon-btn" aria-label="Close">' + ICON.close + "</button></div>" +
      '<ol id="' + id + '-all-list" class="m4-all-list" tabindex="0" aria-label="All ' + c.N + ' dates, in order" style="grid-template-rows:repeat(' + rowsPerCol + ',52px)">' +
      c.ms.map(function (x) {
        var st = x.done ? (x.forYou ? "Deadline passed" : "Passed") : x.isNext ? (x.days === 0 ? "Today" : "Next") : x.forYou ? "For you" : x.m.key ? "Key date" : "";
        var strong = x.isNext || x.isFinal || (x.forYou && !x.done) || (x.m.key && !x.done);
        return '<li><span class="m4-sr">' + e((st ? st + ": " : "") + x.title + ", " + f.long(x.t) + ".") + '</span><span aria-hidden="true" class="m4-all-date">' + e(f.shortY(x.t)) + '</span><span aria-hidden="true" class="m4-all-title' + (strong ? " m4-all-title--strong" : "") + (x.done ? " m4-all-title--done" : "") + '">' + e(x.title) + '</span><span aria-hidden="true" class="m4-all-status' + (x.done ? " m4-all-status--done" : x.isNext ? " m4-all-status--next" : "") + '">' + e(st) + "</span></li>";
      }).join("") + "</ol></div>";
  }

  function planCard(c, inst) {
    var e = c.esc; var id = inst.id;
    return '<section class="m4-card" aria-labelledby="' + id + '-plan-h"><h2 id="' + id + '-plan-h" class="m4-label">On the day</h2>' +
      (c.planItems.length ? '<ul class="m4-plan-list">' + c.planItems.map(function (q) { return '<li><span class="m4-sr">' + e(q.time + ": " + q.what + ".") + '</span><span aria-hidden="true" class="m4-plan-list-time">' + e(q.time) + '</span><span aria-hidden="true" class="m4-plan-list-what">' + e(q.what) + "</span></li>"; }).join("") + "</ul>" : "") +
      (c.dayNote ? '<p class="m4-card-note">' + e(c.dayNote) + "</p>" : "") +
      '<div class="m4-card-place"><p class="m4-card-place-name"><span class="m4-link">' + e(c.placeName) + '</span></p><p class="m4-card-address">' + e(c.addressLine) + "</p>" + (c.travelNote ? '<p class="m4-card-travel">' + e(c.travelNote) + "</p>" : "") + "</div>" +
      (c.showCal ? calButton(c, inst, true) : "") + (c.showDirSolid ? directions(c, true, true) : "") + (c.showDirOutline ? directions(c, false, true) : "") + "</section>";
  }

  function stackHTML(c, inst) {
    var e = c.esc; var id = inst.id;
    var h = '<div class="m4-stack">' + header(c, inst, false) + "<main>";
    h += '<div class="m4-stack-hero"><p class="m4-label">' + e(c.kind.eyebrow) + '</p><h1 class="m4-stack-names" style="font-size:' + (c.owner.length > 22 ? 30 : 40) + 'px">' + e(c.owner) + "</h1>" +
      '<p class="m4-stack-count"><span class="m4-sr">' + e(c.countSr) + '</span><span aria-hidden="true" class="m4-stack-big' + (c.isWord ? " m4-stack-big--word" : "") + '">' + e(c.big) + '</span><span aria-hidden="true" class="m4-stack-units"><span>' + e(c.u1) + "</span><span>" + e(c.u2) + "</span></span></p>" +
      (c.heroDate ? '<p class="m4-stack-date">' + e(c.heroDate) + "</p>" : "") +
      (c.place && !c.after ? '<p class="m4-stack-place"><span class="m4-link">' + e(c.place) + "</span></p>" : "") + "</div>";
    var planFirst = c.lastDays && !c.after && inst.o.lastDays !== "timeline-first";
    var planAfter = c.lastDays && !c.after && inst.o.lastDays === "timeline-first";
    if (planFirst) h += planCard(c, inst);
    h += '<section class="m4-stack-list" aria-labelledby="' + id + '-tl-h"><div class="m4-stack-list-head"><h2 id="' + id + '-tl-h" class="m4-label">Milestones</h2>' + (c.metaText ? '<p class="m4-meta' + (c.metaIsNew ? " m4-meta--new" : "") + '">' + e(c.metaText) + "</p>" : "") + "</div>" + railHolder(inst) + "</section>";
    if (planAfter) h += planCard(c, inst);
    if (!c.after && !c.lastDays) {
      h += '<section class="m4-card" aria-label="Add the date to your calendar">' +
        (c.showProgress ? '<p aria-hidden="true" class="m4-card-progress">' + e(c.progressText) + '</p><div class="m4-bar" role="progressbar" aria-label="Milestones done" aria-valuemin="0" aria-valuemax="' + c.N + '" aria-valuenow="' + c.doneCount + '" aria-valuetext="' + e(c.progressText) + '"><span class="m4-bar-fill" style="width:' + c.pct + '%"></span></div>' : "") +
        (c.showCal ? calButton(c, inst, true) : "") + "</section>";
    }
    if (c.showForYouBlock) {
      h += '<section class="m4-fy" aria-labelledby="' + id + '-fy-h"><h2 id="' + id + '-fy-h" class="m4-label">For you</h2><ul class="m4-fy-list">' + c.fyRows.map(function (r) {
        return '<li><span class="m4-sr">' + e(r.sr) + '</span><span aria-hidden="true" class="m4-fy-num"><span class="m4-fy-n">' + e(r.num) + '</span><span class="m4-fy-unit">' + e(r.unit) + '</span></span><span class="m4-fy-main"><span aria-hidden="true" class="m4-fy-title">' + e(r.title) + '</span><span aria-hidden="true" class="m4-fy-date">' + e(r.date) + "</span>" +
          (r.note ? '<span aria-hidden="true" class="m4-fy-note">' + e(r.note) + "</span>" : "") + (r.remindText ? '<span class="m4-fy-remind">' + e(r.remindText) + "</span>" : "") +
          (r.remindLink ? '<button type="button" class="m4-link m4-link-btn m4-fy-link">' + e(r.remindLink) + "</button>" : "") + "</span></li>";
      }).join("") + "</ul></section>";
    }
    if (c.after && c.afterNote) h += '<section class="m4-stack-note" aria-labelledby="' + id + '-note-h"><h2 id="' + id + '-note-h" class="m4-label">From ' + e(c.owner) + '</h2><p class="m4-stack-note-text">' + e(c.afterNote) + "</p></section>";
    if ((!c.after && !c.lastDays) || c.openAfter) h += followSection(c, inst, false);
    else if (c.after && inst.s.follow === "following") h += '<section class="m4-follow" aria-labelledby="' + id + '-closed-h"><h2 id="' + id + '-closed-h" class="m4-label">Email updates</h2><p class="m4-follow-text">No more emails will be sent.</p><button id="' + id + '-remove" type="button" class="m4-link m4-link-btn">Remove my email</button></section>';
    h += "</main>" + footer(c, inst, false) + "</div>";
    return h;
  }

  /* ── render and behaviour ─────────────────────────────────────── */

  var seq = 0;

  function fit(inst) {
    var el = inst.el;
    var aw = el.clientWidth || window.innerWidth || 1440;
    var ah = inst.autoH ? (window.innerHeight || 810) : (el.clientHeight || window.innerHeight || 810);
    var scale = Math.min(aw / 1440, ah / 810);
    var lay = inst.o.layout || "auto";
    var isStage = lay === "stage" ? true : lay === "stack" ? false : aw >= 1024 && scale >= 0.85;
    return { scale: scale, isStage: isStage, ah: ah };
  }

  function paint(inst, focusId) {
    var F = fit(inst);
    var layoutChanged = inst.isStage !== F.isStage;
    inst.isStage = F.isStage; inst.scale = F.scale;
    var c = compute(inst);
    inst.c = c;
    var el = inst.el;
    el.classList.toggle("m4--stage", inst.isStage);
    el.classList.toggle("m4--stack", !inst.isStage);
    if (inst.autoH) el.style.height = inst.isStage ? F.ah + "px" : "";
    /* Keep the rail element (and its state) across repaints. */
    if (inst.railHost.parentNode) inst.railHost.parentNode.removeChild(inst.railHost);
    inst.content.innerHTML = inst.isStage
      ? '<div class="m4-stage" style="transform:translate(-50%,-50%) scale(' + F.scale + ')">' + stageHTML(c, inst) + "</div>"
      : stackHTML(c, inst);
    var slot = inst.content.querySelector("[data-m4-rail]");
    if (slot) slot.parentNode.replaceChild(inst.railHost, slot);
    var railOpts = inst.isStage
      ? { size: "full", labels: "all", orientation: "horizontal", inset: 64, months: true, tips: true }
      : { size: "full", orientation: "vertical", fold: true, notes: c.showForYouBlock ? "notForYou" : "all" };
    railOpts = Object.assign({ viewer: "guest", audience: "guest", today: inst.o.today, timeNote: c.kind.timeNote, label: "Milestones", animate: inst.o.animate || "none" }, railOpts);
    if (!inst.rail) inst.rail = R().render(inst.railHost, inst.project, railOpts);
    else if (layoutChanged || inst.railDirty) { inst.rail.destroy(); inst.rail = R().render(inst.railHost, inst.project, railOpts); }
    /* Moving the rail back into the page restarts its CSS animations, so Next would pulse
       again on every repaint (opening the calendar menu, say). Redraw it on its own clock:
       a pulse that has finished stays finished. */
    else inst.rail.update();
    inst.railDirty = false;
    if (focusId) setTimeout(function () { var t = document.getElementById(focusId); if (t) t.focus(); }, 30);
  }

  function say(inst, msg) { inst.flip = !inst.flip; inst.live.textContent = msg + (inst.flip ? " " : ""); }
  function later(inst, key, ms, fn) { clearTimeout(inst.timers[key]); if (fn) inst.timers[key] = setTimeout(fn, ms); }
  function set(inst, patch, focusId) { Object.assign(inst.s, patch); paint(inst, focusId); }

  function wire(inst) {
    var el = inst.el; var id = inst.id;
    var q = function (sfx) { return document.getElementById(id + sfx); };
    var closeCal = function (refocus) { set(inst, { calOpen: false, calManual: false }, refocus ? id + "-cal" : null); };
    var calFlash = function (kind, msg) {
      set(inst, { calOpen: false, calManual: false, calDone: kind }, id + "-cal");
      say(inst, msg);
      later(inst, "cal", 4000, function () { set(inst, { calDone: "" }); });
    };
    /* The menu's item ids exist only once it is painted, so pick the first after painting. */
    var openCal = function (first) {
      set(inst, { calOpen: true, calManual: false });
      var f = first && (inst.calIds || []).indexOf(first) > -1 ? first : first === "last" ? (inst.calIds || []).slice(-1)[0] : (inst.calIds || [])[0];
      if (f) setTimeout(function () { var n = document.getElementById(f); if (n) n.focus(); }, 30);
    };
    var copy = function (text, ok, fail) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fail); else fail(); } catch (e) { fail(); }
    };
    var submit = function () {
      var input = q("-email");
      var em = String(input ? input.value : inst.s.email || "").trim();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        var msg = em ? "Check for a typo. It should look like name@example.com." : "Enter your email address to get updates.";
        set(inst, { invalid: true, errorText: msg, email: em }, id + "-email");
        say(inst, msg);
        return;
      }
      set(inst, { follow: "confirm", invalid: false, email: "", hint: mask(em), resent: false }, id + "-confirm");
    };

    inst.onClick = function (e) {
      var t = e.target; var c = inst.c;
      var hit = function (sel) { return t.closest && t.closest(sel); };
      if (hit("#" + id + "-unpreview")) { if (typeof inst.o.onExit === "function") inst.o.onExit(); return; }
      if (hit("#" + id + "-share")) {
        if (inst.s.sharePop) { set(inst, { sharePop: "" }); return; }
        copy("https://" + c.shareUrl, function () {
          set(inst, { sharePop: "copied" }, id + "-share"); say(inst, "Link copied.");
          later(inst, "share", 5000, function () { set(inst, { sharePop: "" }); });
        }, function () { set(inst, { sharePop: "manual" }, id + "-share-url"); });
        return;
      }
      if (hit("#" + id + "-cal")) { if (inst.s.calOpen) closeCal(false); else openCal(); return; }
      var item = hit("[data-cal]");
      if (item) {
        var k = item.getAttribute("data-cal");
        if (k === "g") calFlash("google", "In the live page, Google Calendar opens in a new tab. Press Save there to add it.");
        else if (k === "a") calFlash("ics", "In the live page, a calendar file downloads. Open it to add the date.");
        else copy(c.copyText, function () { calFlash("copied", "Date and place copied."); }, function () { set(inst, { calManual: true }, id + "-cal-text"); say(inst, "Couldn’t copy automatically. The text is selected for you to copy."); });
        return;
      }
      if (hit(".m4-submit")) { submit(); return; }
      if (hit("#" + id + "-resend")) { set(inst, { resent: true }, id + "-resend"); say(inst, "We sent it again to " + inst.s.hint + "."); later(inst, "resent", 6000, function () { set(inst, { resent: false }); }); return; }
      if (hit("#" + id + "-change")) { set(inst, { follow: "idle", resent: false, hint: "" }, id + "-email"); return; }
      if (hit("#" + id + "-unfollow")) { set(inst, { follow: "idle", email: "", hint: "" }, id + "-email"); say(inst, "Unfollowed. You won’t get any more emails."); return; }
      if (hit("#" + id + "-remove")) { set(inst, { follow: "idle", email: "", hint: "" }, id + "-share"); say(inst, "Your email has been removed."); return; }
      if (hit(".m4-fy-link")) { var input = q("-email"); if (input) input.focus(); else { var hh = q("-follow-h"); if (hh) hh.focus(); } return; }
      if (hit("#" + id + "-all")) { set(inst, { allOpen: true }, id + "-all-close"); return; }
      if (hit("#" + id + "-all-close")) { set(inst, { allOpen: false }, id + "-all"); return; }
    };
    inst.onDown = function (e) {
      var s = inst.s; var t = e.target; var patch = {};
      var inside = function (sfx) { var n = q(sfx); return !!(n && n.contains(t)); };
      if (s.calOpen && !inside("-cal-wrap")) { patch.calOpen = false; patch.calManual = false; }
      if (s.sharePop && !inside("-share-wrap") && !inside("-share-pop")) patch.sharePop = "";
      if (s.allOpen && !inside("-all-dialog")) patch.allOpen = false;
      if (!Object.keys(patch).length) return;
      /* Pressing a control outside an open popover closes the popover without repainting
         under the pointer, so the control's own click still lands. */
      if (t.closest && t.closest("button, input, a, label, [data-cal]")) {
        Object.assign(s, patch);
        if (patch.calOpen === false) { var cw = q("-cal-wrap"); if (cw) { cw.querySelectorAll(".m4-pop").forEach(function (n) { n.hidden = true; }); var cb = q("-cal"); if (cb) cb.setAttribute("aria-expanded", "false"); } }
        if (patch.sharePop === "") { var sp = q("-share-pop"); if (sp) sp.hidden = true; var sb = q("-share"); if (sb) sb.setAttribute("aria-expanded", "false"); }
        return; /* state already says closed; the next paint drops the hidden nodes */
      }
      set(inst, patch, patch.allOpen === false ? id + "-all" : null);
    };
    inst.onInput = function (e) { if (e.target && e.target.id === id + "-email") { inst.s.email = e.target.value; if (inst.s.invalid) { inst.s.invalid = false; } } };
    inst.onKey = function (e) {
      var s = inst.s; var t = e.target;
      if (t && t.id === id + "-email" && e.key === "Enter") { e.preventDefault(); submit(); return; }
      if (s.allOpen) {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); set(inst, { allOpen: false }, id + "-all"); return; }
        if (e.key === "Tab") { e.preventDefault(); var a = q("-all-close"); var b = q("-all-list"); (document.activeElement === a ? b : a).focus(); return; }
      }
      if (s.sharePop && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); set(inst, { sharePop: "" }, id + "-share"); return; }
      var wrap = q("-cal-wrap");
      if (wrap && wrap.contains(t)) {
        var ids = inst.calIds || [];
        if (!s.calOpen) {
          if (t.id === id + "-cal" && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); openCal(e.key === "ArrowUp" ? "last" : null); }
          return;
        }
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeCal(true); return; }
        if (e.key === "Tab") { var tr = q("-cal"); if (tr) tr.focus(); set(inst, { calOpen: false, calManual: false }); return; }
        if (s.calManual || ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(e.key) < 0) return;
        e.preventDefault();
        var cur = ids.indexOf(document.activeElement ? document.activeElement.id : ""); var k = ids.length;
        var nx = e.key === "Home" ? 0 : e.key === "End" ? k - 1 : e.key === "ArrowDown" ? (cur + 1) % k : (cur <= 0 ? k - 1 : cur - 1);
        var n = document.getElementById(ids[nx]); if (n) n.focus();
      }
    };
    inst.onFocusIn = function (e) {
      if (e.target && /-share-url$|-cal-text$/.test(e.target.id || "")) { try { e.target.select(); } catch (err) { /* read only */ } }
    };
    el.addEventListener("click", inst.onClick);
    el.addEventListener("mousedown", inst.onDown);
    el.addEventListener("input", inst.onInput);
    el.addEventListener("keydown", inst.onKey);
    el.addEventListener("focusin", inst.onFocusIn);
    inst.onResize = function () {
      var F = fit(inst);
      if (F.isStage !== inst.isStage) { paint(inst); return; }
      if (F.isStage) {
        if (inst.autoH) el.style.height = F.ah + "px";
        var st = inst.content.querySelector(".m4-stage");
        if (st && Math.abs(F.scale - inst.scale) > 0.0005) { inst.scale = F.scale; st.style.transform = "translate(-50%,-50%) scale(" + F.scale + ")"; }
      }
    };
    window.addEventListener("resize", inst.onResize);
    if (typeof ResizeObserver === "function") { inst.ro = new ResizeObserver(inst.onResize); inst.ro.observe(el); }
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!inst.dead) paint(inst); }); } catch (e) { /* system font until Geist loads */ }
  }

  function initialFollow(inst) {
    var f = inst.o.follow || "idle";
    var hint = mask(inst.o.followEmail || "m.guest@example.com");
    return f === "pending" ? { follow: "confirm", hint: hint } : f === "following" ? { follow: "following", hint: hint } : { follow: "idle", hint: "" };
  }

  function renderGuest(el, project, options) {
    if (!el) throw new Error("Lab.m4.renderGuest needs an element");
    if (el.__m4) el.__m4.destroy();
    var o = Object.assign({ theme: (Lab.kit && Lab.kit.theme && Lab.kit.theme()) || "dark", layout: "auto", viewer: "guest" }, options || {});
    var inst = {
      el: el, project: project, o: o, id: "m4g" + (++seq), timers: {},
      s: Object.assign({ email: "", invalid: false, errorText: "", resent: false, calOpen: false, calManual: false, calDone: "", sharePop: "", allOpen: false }, initialFollow({ o: o })),
      autoH: !el.style.height && el.clientHeight < 200
    };
    el.classList.add("m4", "m4-root");
    el.classList.toggle("dark", o.theme === "dark");
    el.classList.toggle("light", o.theme !== "dark");
    el.innerHTML = '<div class="m4-sr" role="status" aria-live="polite"></div><div class="m4-content"></div>';
    inst.live = el.firstChild; inst.content = el.lastChild;
    inst.railHost = document.createElement("div");
    inst.railHost.className = "m4-rail";
    paint(inst);
    wire(inst);
    var api = {
      el: el,
      get facts() { return inst.c; },
      update: function (nextProject, nextOptions) {
        if (nextProject) { inst.project = nextProject; inst.railDirty = true; }
        if (nextOptions) {
          inst.o = Object.assign({}, inst.o, nextOptions);
          if (nextOptions.theme) { el.classList.toggle("dark", inst.o.theme === "dark"); el.classList.toggle("light", inst.o.theme !== "dark"); }
          if (nextOptions.follow) Object.assign(inst.s, initialFollow(inst));
          inst.railDirty = true;
        }
        paint(inst);
        return api;
      },
      destroy: function () {
        inst.dead = true;
        Object.keys(inst.timers).forEach(function (k) { clearTimeout(inst.timers[k]); });
        el.removeEventListener("click", inst.onClick);
        el.removeEventListener("mousedown", inst.onDown);
        el.removeEventListener("input", inst.onInput);
        el.removeEventListener("keydown", inst.onKey);
        el.removeEventListener("focusin", inst.onFocusIn);
        window.removeEventListener("resize", inst.onResize);
        if (inst.ro) inst.ro.disconnect();
        if (inst.rail) inst.rail.destroy();
        el.innerHTML = "";
        el.classList.remove("m4", "m4-root", "dark", "light", "m4--stage", "m4--stack");
        if (inst.autoH) el.style.height = "";
        el.__m4 = null;
      }
    };
    el.__m4 = api;
    return api;
  }

  Lab.m4 = { renderGuest: renderGuest, KINDS: KINDS };
})();
