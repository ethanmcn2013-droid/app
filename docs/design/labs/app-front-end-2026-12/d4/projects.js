/*
 * d4 Projects: a wall of countdowns. Every active project is a small stage (its colour, name,
 * standing, the numeral to its big day, a Master 4 rail, what is next, its tasks), in the order of
 * the next big day. Hover a card for about 250ms, or focus it and press Space, and its timeline
 * grows out of the card: the peek. On a phone the same content rises as a bottom sheet.
 * Every fact comes from Lab.derive.
 */
(function () {
  "use strict";
  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};

  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Corporate day", launch: "Launch" };
  /* what a new project of each kind counts down to */
  var NEW = {
    wedding: { noun: "the wedding day", day: "Wedding day" },
    birthday: { noun: "the party", day: "The party" },
    corporate: { noun: "the team day", day: "Team day" },
    launch: { noun: "launch night", day: "Launch night" }
  };
  var HOVER_MS = 250;
  var live = null; /* the drawn wall: { open(id, how), close(how), isOpen(id) } */

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

  /* the board's progress as a small split bar: the same grammar as the Tasks header */
  function miniBar(D, p) {
    var bp = D.boardProgress(p.id);
    var order = ["done", "check", "waiting", "doing", "todo"], by = {};
    bp.byStatus.forEach(function (s) { by[s.status] = s.count; });
    return '<span class="pbar" aria-hidden="true">' + order.map(function (k) {
      return by[k] ? '<i class="tk__seg--' + k + '" style="flex-grow:' + by[k] + '"><b></b></i>' : "";
    }).join("") + "</span>";
  }

  function setUrlProject(id) {
    try {
      var u = new URL(window.location.href);
      if (id) u.searchParams.set("project", id); else u.searchParams.delete("project");
      window.history.replaceState(window.history.state, "", u.href);
    } catch (e) { /* file:// may refuse; the state still moves */ }
  }

  Lab.views.projects = {
    title: "Projects",
    action: { label: "New project", icon: "plus", go: "projects", extra: { compose: "1" } },
    update: function (el, ctx) {
      if (!live) return false;
      if (ctx.state === "peek") { if (!live.isOpen(ctx.project)) live.open(ctx.project, "url"); }
      else if (live.isOpen()) live.close("url");
      return true;
    },
    render: function (root, ctx) {
      var D = ctx.derive, K = ctx.kit, esc = ctx.esc, icon = ctx.icon;
      var phone = ctx.isPhone;
      var arrive = ctx.first && !ctx.reduced;
      var order = D.timelineOrder();
      var wrapped = D.wrappedProjects();
      var big = D.nextBigDay();
      /* Needs a look, partitioned from derive's own list so Home and Projects name the same projects. */
      var flagged = D.needsALook().filter(function (n) { return n.kind === "project"; });
      var rails = [];

      function standingTag(p) {
        var s = D.standing(p);
        if (s.tone === "warn") return '<span class="tag tag--warn">' + esc(s.label) + "</span>";
        if (s.tone === "done") return '<span class="tag tag--done">' + esc(s.label) + "</span>";
        return '<span class="tag">' + esc(s.label) + "</span>";
      }

      /* Far off (more than 180 days) reads quieter: a smaller figure in the second ink. */
      var FAR = 180;
      function isFar(p) { return D.countdown(p).days > FAR; }
      function sizeOf(p, i) { return i === 0 ? "xl" : isFar(p) ? "m" : "l"; }

      /* The head and the figure are shared by the card and its peek, so the peek grows out of the
         card with both in the same place. The standing sits in the head only when it needs a look:
         an amber tag, and the reason in place of the kind line. On track says nothing. */
      function headHTML(p, hid) {
        var s = D.standing(p), warn = s.tone === "warn";
        var h = hid ? "h2" : "h3";
        return '<div class="pcard__head">' +
          '<span class="tile c-' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + "</span>" +
          '<div class="pcard__id"><p class="pcard__nameline"><' + h + ' class="pcard__name"' + (hid ? ' id="' + hid + '"' : "") + ">" + esc(p.name) + "</" + h + ">" +
            (warn ? '<span class="tag tag--warn">' + esc(s.label) + "</span>" : "") + "</p>" +
          (warn ? '<p class="pcard__kind is-warn">' + esc(s.reason) + "</p>" : '<p class="pcard__kind">' + esc(KIND[p.kind] + " · " + D.person(p.owner).name) + "</p>") +
          "</div>" +
        "</div>";
      }
      var hidRail = false; /* the peek repeats the figure without a second rail host */
      function countHTML(p, size) {
        var cd = D.countdown(p);
        if (size === "xl") {
          return '<div class="pcard__count pcard__count--lead">' + Lab.d4.numeralHTML(cd.numeral, "t-num-xl") +
            '<div class="pcard__leadfacts"><p class="pcard__unit pcard__unit--lead">' + esc(cd.unit) + "<br>" + esc(cd.noun) + "</p>" +
            '<p class="pcard__date">' + esc(K.fmtDay(cd.date)) + '</p><p class="pcard__place">' + esc([cd.timeLabel, cd.place].filter(Boolean).join(" · ")) + "</p></div></div>";
        }
        return '<div class="pcard__count pcard__count--' + size + '">' + Lab.d4.numeralHTML(cd.numeral, "t-num-" + size) +
          '<div class="pcard__unitwrap"><p class="pcard__unit"><span>' + esc(cd.unit + " " + cd.noun) + "</span>" +
          '<span class="pcard__date t-mono">' + esc(K.fmtDay(cd.date)) + "</span></p>" +
          (size === "m" && !hidRail ? '<div class="pcard__rail pcard__rail--far" data-rail="' + p.id + '"></div>' : "") + "</div></div>";
      }

      function cardHTML(p, i) {
        var cd = D.countdown(p), s = D.standing(p), nx = D.nextMilestone(p), bp = D.boardProgress(p.id);
        var size = sizeOf(p, i);
        var next = nx ? '<p class="pcard__next"><span class="pcard__lbl">Next</span><span class="pcard__nn">' + esc(nx.name) + '</span><span class="pcard__rel t-mono">' + esc(K.relative(nx.date)) + "</span></p>" : "";
        /* the card beside the lead has the lead's height: it uses it for its next three dates */
        var beside = i === 1 && !phone;
        if (beside) {
          next = '<div class="pcard__three"><p class="pcard__lbl">Next three dates</p>' + nextHTML(p) + "</div>";
        }
        var tasks = '<p class="pcard__tasks">' + (bp.total ? '<span><span class="t-mono">' + bp.done + "</span> of <span class=\"t-mono\">" + bp.total + "</span> tasks done</span>" + miniBar(D, p) : "<span>No tasks yet</span>") + "</p>";
        var name = p.name + ". " + cd.sentence + " " + (s.tone === "warn" ? s.label + ": " + s.reason : s.label + ".") + " " + (nx ? "Next: " + nx.name + ", " + K.fmtDay(nx.date) + ". " : "") + bp.label + ". Open the plan.";
        return '<article class="pcard pcard--' + (size === "xl" ? "lead" : size === "m" ? "far" : "near") + (beside ? " pcard--beside" : "") + " stage stage--card" + (arrive ? " a-rise" : "") + '" data-ground="floor" data-pid="' + p.id + '" role="listitem" style="--i:' + i + '">' +
          '<a class="pcard__link" href="' + K.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '" aria-label="' + esc(name) + '" aria-describedby="pj-hint" aria-expanded="false" aria-controls="pj-peek"></a>' +
          '<div class="pcard__top">' + headHTML(p) + countHTML(p, size) + "</div>" +
          (size === "m" ? "" : '<div class="pcard__rail" data-rail="' + p.id + '"></div><div class="pcard__foot">' + next + tasks + "</div>") +
          '<button class="iconbtn pcard__peekbtn" type="button" data-peek="' + p.id + '" aria-label="' + esc("Peek at " + p.name + "’s timeline") + '" aria-haspopup="dialog">' + icon("timeline") + "</button>" +
        "</article>";
      }
      /* the wall: the soonest big day leads across two columns; far-off days stack quietly in one cell */
      function wallHTML() {
        var near = [], far = [];
        order.forEach(function (p, i) { if (i > 0 && isFar(p)) far.push([p, i]); else near.push([p, i]); });
        return near.map(function (x) { return cardHTML(x[0], x[1]); }).join("") +
          (far.length ? '<div class="pj__far">' + far.map(function (x) { return cardHTML(x[0], x[1]); }).join("") + "</div>" : "");
      }

      var summary = [
        D.activeProjects().length + " active",
        flagged.length ? flagged.length + " at risk or off track" : "all on track",
        big ? "next big day " + K.relative(big.countdown.date) : null
      ].filter(Boolean).join(" · ");

      var wrappedHTML = wrapped.map(function (p) {
        var bp = D.boardProgress(p.id), s = D.standing(p);
        return '<a class="li pj__wrapped" href="' + K.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">' +
          '<span class="tile c-' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + "</span>" +
          '<span class="li__body"><span class="li__title">' + esc(p.name) + '</span><span class="li__sub">' + esc(KIND[p.kind] + " · " + s.reason + " " + bp.label) + "</span></span>" +
          '<span class="li__end"><span class="pj__wrapdays rl rl--mini" aria-hidden="true">' + Lab.rail.markHTML("finalDone") + "</span>" + standingTag(p) + icon("chevron", "li__chev") + "</span></a>";
      }).join("");

      root.innerHTML =
        '<div class="page pj' + (arrive ? " is-arriving" : "") + '">' +
          '<div class="page__head pj__head">' +
            "<div>" +
              '<h1 class="t-title">Projects</h1>' +
              '<p class="t-lead pj__sum">' + esc(summary) + "</p>" +
            "</div>" +
            '<p class="pj__order t-small">' + (wrapped.length ? '<a class="link" href="#pj-wrapped" data-wrapjump>' + esc(wrapped.length + " wrapped") + "</a><span aria-hidden=\"true\">·</span>" : "") + "<span>By next big day</span></p>" +
          "</div>" +
          '<p class="sr-only" id="pj-hint">' + (phone ? "Use the timeline button for a peek." : "Press Space for a peek at its timeline.") + "</p>" +
          '<div class="pj__wall" role="list" aria-label="Active projects, by next big day">' + wallHTML() + "</div>" +
          (wrapped.length ? '<section class="sec pj__done" id="pj-wrapped" aria-labelledby="pj-w-h"><div class="sec__head"><h2 class="t-section" id="pj-w-h">Wrapped</h2><span class="t-mono">' + wrapped.length + '</span></div><div class="list">' + wrappedHTML + "</div></section>" : "") +
        "</div>";

      var wall = root.querySelector(".pj__wall");
      if (K.param("compose", "") === "1") composer();
      order.forEach(function (p, i) {
        var host = wall.querySelector('[data-rail="' + p.id + '"]');
        if (!phone && i === 0) {
          /* the lead carries its whole plan: every name, kept */
          var lr = Lab.d4.railLabels(host, p, { rail: { size: "full", months: false, showToday: true, animate: arrive ? "draw" : "none", label: p.name + " milestones" } });
          rails.push({ destroy: lr.destroy });
        } else rails.push(Lab.rail.render(host, p, { size: "mini", showToday: true, animate: arrive ? "draw" : "none" }));
      });
      var wj = root.querySelector("[data-wrapjump]");
      if (wj) wj.addEventListener("click", function (e) {
        e.preventDefault();
        var t = root.querySelector("#pj-wrapped");
        ctx.scroller.scrollTo({ top: t.offsetTop - 24, behavior: ctx.reduced ? "auto" : "smooth" });
        var first = t.querySelector("a"); if (first) first.focus({ preventScroll: true });
      });

      /* ── New project: a card that joins the wall in date order ────── */
      function composer() {
        var kinds = Object.keys(KIND);
        var box = document.createElement("form");
        box.className = "pnew";
        box.noValidate = true;
        box.setAttribute("aria-labelledby", "pnew-h");
        box.innerHTML =
          '<h2 class="pnew__h" id="pnew-h">New project</h2>' +
          '<label class="pnew__field"><span>Name</span><input name="title" type="text" autocomplete="off" maxlength="60" placeholder="Róisín & Eoin" required></label>' +
          '<fieldset class="pnew__kinds"><legend>Kind</legend>' + kinds.map(function (k, i) {
            return '<label class="pnew__kind"><input type="radio" name="kind" value="' + k + '"' + (i ? "" : " checked") + "><span>" + esc(KIND[k]) + "</span></label>";
          }).join("") + "</fieldset>" +
          '<label class="pnew__field"><span>The big day</span><input name="bigday" type="date" min="' + D.addDays(D.today(), 1) + '" required></label>' +
          '<p class="pnew__err t-small" role="alert" hidden></p>' +
          '<div class="pnew__acts"><button class="btn btn--quiet" type="submit">Start the countdown</button><button class="btn btn--ghost" type="button" data-cancel>Cancel</button></div>';
        wall.parentNode.insertBefore(box, wall);
        var dropEsc = K.onEscape(cancel);
        function cancel() { dropEsc(); ctx.navigate("projects", { compose: null }); }
        box.querySelector("[data-cancel]").addEventListener("click", cancel);
        box.addEventListener("submit", function (e) {
          e.preventDefault();
          var fName = box.querySelector("input[name=title]"), fDate = box.querySelector("input[name=bigday]");
          var name = fName.value.trim(), date = fDate.value, kind = (box.querySelector("input[name=kind]:checked") || {}).value || "wedding";
          var err = box.querySelector(".pnew__err");
          if (!name) { err.hidden = false; err.textContent = "Give it a name people will recognise."; fName.focus(); return; }
          if (!date || D.daysFromToday(date) < 1) { err.hidden = false; err.textContent = "Pick a big day after today."; fDate.focus(); return; }
          var base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project", id = base, n = 2;
          while (D.project(id)) { id = base + "-" + n; n += 1; }
          var used = D.projects().length;
          Lab.world.projects.push({
            id: id, name: name, eventTitle: name, dayNoun: NEW[kind].noun, kind: kind, colour: (used % 6) + 1, owner: D.me().id, team: [D.me().id],
            date: date, time: null, place: D.workspace().name, pinned: false, wrapped: false, oneLiner: "",
            milestones: [{ id: id + "-day", name: NEW[kind].day, date: date, final: true }],
            share: { live: false, url: null, following: 0, nextEmail: null }
          });
          D.setMilestone(id, id + "-day", {}); /* tells every view the world changed */
          dropEsc();
          K.announce("Started " + name + ". " + D.countdown(id).sentence);
          ctx.navigate("projects", { compose: null });
          var link = document.querySelector('.pcard[data-pid="' + id + '"] .pcard__link');
          if (link) { link.focus({ preventScroll: true }); link.closest(".pcard").scrollIntoView({ block: "nearest" }); }
        });
        setTimeout(function () { box.querySelector("input[name=title]").focus(); }, 0);
      }

      /* ── the peek ─────────────────────────────────────────────────── */
      var P = { el: null, id: null, card: null, rail: null, dropEsc: null, sheetClose: null, hoverT: null, leaveT: null, prior: undefined };

      function nextThree(p) {
        return D.rail(p).filter(function (r) { return r.state !== "done" && r.state !== "passed" && r.state !== "finalDone"; }).slice(0, 3);
      }
      function nextHTML(p) {
        return '<ol class="peek__next">' + nextThree(p).map(function (r) {
          var m = r.milestone;
          return '<li><span class="peek__mark rl rl--mini" aria-hidden="true">' + Lab.rail.markHTML(r.state) + "</span>" +
            '<span class="peek__nm">' + esc(m.name) + (phone ? '<span class="peek__st">' + esc(r.status) + "</span>" : "") + "</span>" +
            '<span class="peek__when t-mono">' + esc(K.fmtDay(m.date)) + '</span><span class="peek__rel t-mono">' + esc(K.relative(m.date)) + "</span></li>";
        }).join("") + "</ol>";
      }
      function factsHTML(p) {
        var cd = D.countdown(p), mp = D.milestoneProgress(p);
        return '<div class="peek__facts">' +
          '<p class="peek__daylabel">' + esc(cap(cd.noun) + " · " + cd.weekday) + "</p>" +
          '<p class="peek__date">' + esc(K.fmtLong(cd.date).replace(/^\w+ /, "")) + "</p>" +
          '<p class="peek__place">' + esc((cd.timeLabel ? cd.timeLabel + " · " : "") + cd.place) + "</p>" +
          '<p class="peek__mp">' + esc(mp.label) + "</p>" +
        "</div>";
      }
      function actsHTML(p) {
        return '<div class="peek__acts">' +
          '<a class="btn btn--quiet' + (phone ? "" : " btn--sm") + '" href="' + K.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">' + icon("timeline") + "<span>Open timeline</span></a>" +
          '<a class="btn btn--ghost' + (phone ? "" : " btn--sm") + '" href="' + K.href("tasks", { project: p.id }) + '" data-go="tasks" data-project="' + p.id + '">' + icon("tasks") + "<span>Open tasks</span><span class=\"t-mono peek__tc\">" + esc(D.boardProgress(p.id).done + " of " + D.boardProgress(p.id).total) + "</span></a>" +
        "</div>";
      }
      function sayPeek(p) {
        var cd = D.countdown(p), nx = D.nextMilestone(p);
        return p.name + " timeline. " + cd.sentence + (nx ? " Next: " + nx.name + ", " + K.fmtDay(nx.date) + "." : "");
      }

      function isOpen(id) { return id ? P.id === id : !!P.id; }

      function open(id, how) {
        var p = D.project(id);
        if (!p || p.wrapped) p = D.project(order[0].id);
        if (P.id === p.id) return;
        if (P.id) close("swap");
        P.id = p.id;
        if (how !== "url") {
          if (P.prior === undefined) P.prior = K.param("project", "") || null;
          setUrlProject(p.id);
          K.setState("peek", { replace: true });
        }
        if (phone) return openSheet(p, how);

        var card = wall.querySelector('.pcard[data-pid="' + p.id + '"]');
        P.card = card;
        var link = card.querySelector(".pcard__link");
        link.setAttribute("aria-expanded", "true");

        /* The peek is the card, grown sideways by one column (towards the wall's open side), at the
           card's own height. The card's part stays where it was; the new column and the rail band
           arrive. A far card, half height, grows to its cell. The rest of the wall steps back. */
        var gap = parseFloat(getComputedStyle(wall).columnGap) || 16;
        var cols = getComputedStyle(wall).gridTemplateColumns.split(" ").length || 3;
        var colW = (wall.clientWidth - gap * (cols - 1)) / cols;
        var cardW = card.offsetWidth;
        var w = Math.min(wall.clientWidth, Math.round(cardW + gap + colW));
        var mirrored = card.offsetLeft + w > wall.clientWidth + 1;
        var left = mirrored ? card.offsetLeft + cardW - w : card.offsetLeft;
        left = Math.max(0, left);
        var box = card.closest(".pj__far") || card;
        var top = box.offsetTop, h = box.offsetHeight;
        var size = card.classList.contains("pcard--lead") ? "xl" : card.classList.contains("pcard--far") ? "m" : "l";

        var el = document.createElement("div");
        el.className = "peek stage" + (mirrored ? " is-mirrored" : "");
        el.id = "pj-peek";
        el.setAttribute("data-ground", "floor");
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-labelledby", "pj-peek-h");
        el.style.cssText = "left:" + left + "px;top:" + top + "px;width:" + w + "px;height:" + h + "px;--cw:" + cardW + "px";
        el.innerHTML =
          '<div class="peek__grid">' +
            '<div class="peek__card">' + headHTML(p, "pj-peek-h") + (function () { hidRail = true; var h = countHTML(p, size); hidRail = false; return h; })() + "</div>" +
            '<div class="peek__more">' + factsHTML(p) + '<div class="peek__low"><h3 class="peek__h3">Next three dates</h3>' + nextHTML(p) + "</div>" + actsHTML(p) + "</div>" +
          "</div>" +
          '<div class="peek__band' + (size === "xl" ? " peek__band--lead" : "") + '"><div class="peek__rail"></div></div>' +
          '<button class="iconbtn peek__close" type="button" aria-label="Close the peek">' + icon("close") + "</button>";
        wall.appendChild(el);
        P.el = el;
        /* a card's peek adds a 96px band with the rail's key names; the lead already carries its
           whole rail, so its band is that rail, every name kept, now the wall's width */
        var lr = size === "xl"
          ? Lab.d4.railLabels(el.querySelector(".peek__rail"), p, { rail: { size: "full", months: false, showToday: true, animate: "none", label: p.name + " milestones" } })
          : Lab.d4.railLabels(el.querySelector(".peek__rail"), p, {
              rail: { size: "compact", showToday: true, animate: ctx.reduced ? "none" : "draw", label: p.name + " milestones" },
              only: function (x) { return x.isNext || x.isFinal || (x.forYou && !x.done); },
              today: false,
              drop: true
            });
        P.rail = { destroy: lr.destroy };
        wall.classList.add("is-peeking");
        card.classList.add("is-peeked");

        /* the growth: a clip from the card's own rectangle, sideways */
        var inset = [card.offsetTop - top, (left + w) - (card.offsetLeft + cardW), (top + h) - (card.offsetTop + card.offsetHeight), card.offsetLeft - left];
        if (ctx.reduced) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "linear" });
        } else {
          var ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "ease-out";
          el.animate([
            { clipPath: "inset(" + inset.map(function (v) { return Math.max(0, v) + "px"; }).join(" ") + " round 12px)" },
            { clipPath: "inset(0px 0px 0px 0px round 12px)" }
          ], { duration: 220, easing: ease });
          Array.prototype.forEach.call(el.querySelectorAll(size === "xl" ? ".peek__more, .peek__close" : ".peek__more, .peek__band, .peek__close"), function (n, i) {
            n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 60 + i * 40, easing: ease, fill: "both" });
          });
        }

        el.querySelector(".peek__close").addEventListener("click", function () { close("key"); });
        el.addEventListener("pointerenter", function () { clearTimeout(P.leaveT); });
        el.addEventListener("pointerleave", function () { scheduleLeave(); });
        el.addEventListener("focusout", function (e) {
          var to = e.relatedTarget;
          if (to && !el.contains(to) && !card.contains(to)) close("blur");
        });
        P.dropEsc = K.onEscape(function () { close("key", true); });
        K.announce(sayPeek(p));
        if (how === "key") { var f = el.querySelector(".peek__acts .btn"); if (f) f.focus({ preventScroll: true }); }
      }

      function close(how, returnFocus) {
        if (!P.id) return;
        clearTimeout(P.hoverT); clearTimeout(P.leaveT);
        var id = P.id;
        P.id = null;
        /* Dismissed on purpose (Escape or the close button): the pointer still resting on the card must
           not grow it again. It may once the pointer has left the card. */
        if (how === "key") P.quiet = id;
        if (P.dropEsc) { P.dropEsc(); P.dropEsc = null; }
        if (P.sheetClose) { var sc = P.sheetClose; P.sheetClose = null; sc(returnFocus !== false && how !== "url" && how !== "swap"); }
        if (P.rail) { P.rail.destroy(); P.rail = null; }
        if (P.el) {
          var el = P.el, card = P.card;
          P.el = null; P.card = null;
          wall.classList.remove("is-peeking");
          if (card) card.classList.remove("is-peeked");
          var link = card && card.querySelector(".pcard__link");
          if (link) link.setAttribute("aria-expanded", "false");
          if (returnFocus && link && el.contains(document.activeElement)) link.focus({ preventScroll: true });
          else if (returnFocus && link) link.focus({ preventScroll: true });
          if (ctx.reduced || how === "swap" || how === "teardown") el.remove();
          else {
            el.style.pointerEvents = "none";
            var a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" });
            a.onfinish = function () { el.remove(); };
          }
        }
        if (how !== "url" && how !== "swap" && how !== "teardown" && K.state() === "peek") {
          /* a glance does not change which project the rest of the app is looking at */
          if (how !== "nav" && P.prior !== undefined) setUrlProject(P.prior);
          K.setState("projects", { replace: true });
        }
        if (how !== "swap") P.prior = undefined;
        return id;
      }

      function scheduleLeave() {
        clearTimeout(P.leaveT);
        P.leaveT = setTimeout(function () {
          if (!P.el) return;
          if (P.el.matches(":hover") || (P.card && P.card.matches(":hover"))) return;
          if (P.el.contains(document.activeElement)) return;
          close("hover");
        }, 160);
      }

      /* the phone: the same content as a bottom sheet */
      function openSheet(p, how) {
        var cd = D.countdown(p);
        var opener = how === "url" ? null : wall.querySelector('[data-peek="' + p.id + '"]');
        P.sheetClose = ctx.openSheet({
          title: p.name, label: p.name + " timeline", opener: opener, focus: how !== "url",
          render: function (body) {
            body.innerHTML =
              '<div class="peek peek--sheet stage stage--card" data-ground="floor">' +
                '<p class="peek__sheetkind">' + esc(KIND[p.kind] + " · " + D.person(p.owner).name) + "</p>" +
                countHTML(p, "l") + factsHTML(p) +
                '<div class="peek__rail"></div>' +
              "</div>" +
              '<h3 class="peek__h3">Next three dates</h3>' + nextHTML(p) + actsHTML(p);
            P.rail = Lab.rail.render(body.querySelector(".peek__rail"), p, { size: "full", labels: "key", months: false, animate: ctx.reduced ? "none" : "draw" });
            body.addEventListener("click", function (e) { if (e.target.closest("[data-go]")) close("nav", false); });
            return function () { if (P.rail) { P.rail.destroy(); P.rail = null; } };
          },
          onClose: function () {
            if (!P.id) return;
            P.sheetClose = null;
            close("sheet");
          }
        });
        K.announce(sayPeek(p) + " " + cd.dateLabel + ".");
      }

      /* ── who opens it ──────────────────────────────────────────── */
      if (!phone) {
        wall.addEventListener("pointerover", function (e) {
          if (e.pointerType && e.pointerType !== "mouse") return;
          var card = e.target.closest && e.target.closest(".pcard");
          if (!card) return;
          var id = card.getAttribute("data-pid");
          if (P.id === id) { clearTimeout(P.leaveT); return; }
          if (P.quiet === id) return;
          clearTimeout(P.hoverT);
          P.hoverT = setTimeout(function () { if (card.matches(":hover")) open(id, "hover"); }, HOVER_MS);
        });
        wall.addEventListener("pointerout", function (e) {
          var card = e.target.closest && e.target.closest(".pcard");
          if (!card || card.contains(e.relatedTarget)) return;
          if (P.quiet === card.getAttribute("data-pid") && !(P.el && P.el.contains(e.relatedTarget))) P.quiet = null;
          clearTimeout(P.hoverT);
          if (P.id && P.card === card && !(P.el && P.el.contains(e.relatedTarget))) scheduleLeave();
        });
      }
      wall.addEventListener("keydown", function (e) {
        var link = e.target.closest && e.target.closest(".pcard__link");
        if (!link || (e.key !== " " && e.key !== "Spacebar")) return;
        e.preventDefault();
        var id = link.closest(".pcard").getAttribute("data-pid");
        if (P.id === id) close("key", true); else open(id, "key");
      });
      wall.addEventListener("focusin", function (e) {
        /* focus moving to another card closes an open peek */
        if (!P.id || !P.el) return;
        if (P.el.contains(e.target) || (P.card && P.card.contains(e.target))) return;
        close("blur");
      });
      wall.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-peek]");
        if (!b) return;
        e.preventDefault();
        open(b.getAttribute("data-peek"), "key");
      });
      var onScroll = function () { if (P.id && !phone) { var r = P.el && P.el.getBoundingClientRect(); var s = ctx.scroller.getBoundingClientRect(); if (r && (r.bottom < s.top || r.top > s.bottom)) close("hover"); } };
      ctx.scroller.addEventListener("scroll", onScroll, { passive: true });
      var onResize = function () { if (P.id && !phone) close("hover"); };
      window.addEventListener("resize", onResize);

      live = { open: open, close: close, isOpen: isOpen };
      if (ctx.state === "peek") {
        /* opened from the address: wait for the wall's fonts so the peek measures true */
        var pid = ctx.project;
        var go = function () { if (live && !P.id) open(pid, "url"); };
        if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(go); else go();
      }

      return function () {
        close("teardown");
        rails.forEach(function (r) { r.destroy(); });
        ctx.scroller.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        live = null;
      };
    }
  };
})();
