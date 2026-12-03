// Build the Round 1 comparison page the founder picks from.
//
//   node review/build-review.mjs            pack the frames the page needs, then write the page
//   node review/build-review.mjs --no-pack  write the page only (frames already packed)
//   node review/build-review.mjs --force    repack every frame, even ones already current
//
// Reads review/review.json (candidates, scores, the recommendation, zones and
// surfaces) and the frames in shots/ (named by frames.mjs). Each frame is
// resized in a browser canvas, through the lab's queued browser, to WebP in
// review/frames/: desk frames at 1440 wide for the lightbox and 720 for the
// grid, phone frames at 390. Then it writes review/index.html, which loads only
// its own files and the Geist stylesheets from fonts.googleapis.com, because
// the page is published as a claude.ai artifact.
//
// review/frames/ is derived from shots/ and is not committed.
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withBrowser } from "../browser.mjs";
import { frameName } from "../frames.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LAB = path.dirname(HERE);
const SHOTS = path.join(LAB, "shots");
const OUT = path.join(HERE, "frames");
const args = new Set(process.argv.slice(2));
const data = JSON.parse(await readFile(path.join(HERE, "review.json"), "utf8"));
await mkdir(OUT, { recursive: true });

/* ---------- What the page shows ---------- */

/* Candidates in one order everywhere: the directions by key, today's app last. */
const directions = data.candidates.filter((c) => !c.control).sort((a, b) => a.key.localeCompare(b.key));
const control = data.candidates.find((c) => c.control);
const ORDER = [...directions, ...(control ? [control] : [])];
const base = data.recommendation?.base;
const nameOf = (c) => (c.control ? "Today's app" : c.name);
const byKey = Object.fromEntries(data.candidates.map((c) => [c.key, c]));
const zoneOf = Object.fromEntries(data.zones.map((z) => [z.n, z]));

const STATE_LABEL = {
  home: "Home", tasks: "Tasks board", projects: "Projects", peek: "The peek", timeline: "Countdowns", calendar: "Calendar",
  plan: "The plan", edit: "Editing a milestone", guest: "Guest page", collapsed: "Collapsed rail", switcher: "Workspace switcher",
  account: "Profile menu", drawer: "Sidebar drawer",
};
const desk = (state, extra = {}) => ({ state, w: 1440, h: 900, theme: "dark", ...extra });
const phone = (state) => ({ state, w: 390, h: 844, theme: "dark", mobile: true });
const tall = (state) => desk(state, { h: 1600 });
const light = (state) => desk(state, { theme: "light" });
const frameLabel = (f) => (f.h === 1600 ? `${STATE_LABEL[f.state]}, full length` : STATE_LABEL[f.state]);
const sizeLabel = (f) => `${f.w} × ${f.h}${f.theme === "light" ? ", light" : ""}`;

const ZONE_FOR = { shell: 1, home: 2, tasks: 3, projects: 4, timeline: 5, plan: 6, light: 7 };
const PHONE_ORDER = ["home", "tasks", "projects", "peek", "timeline", "plan", "drawer"];

/* One band per surface, from review.json, with the tall frames added where the panel judged below the fold. */
const BANDS = [];
for (const s of data.surfaces) {
  const frames = s.id === "light" ? s.frames.map(light) : s.frames.map((st) => desk(st));
  if (s.id === "home" || s.id === "plan") frames.push(tall(s.id));
  const z = zoneOf[ZONE_FOR[s.id]];
  BANDS.push({
    id: s.id, label: s.label, score: s.id === "light" ? null : s.id,
    eyebrow: s.id === "light" ? "Zone 7, in light" : z ? `Zone ${z.n}` : "", what: s.id === "light" ? "Home, Projects and the plan in the light theme, at 1440 by 900." : z?.what ?? "",
    frames,
  });
  if (s.id === "plan") {
    const phones = new Set(data.surfaces.flatMap((x) => x.phone ?? []));
    BANDS.push({
      id: "phone", label: "Phone", score: "phone", eyebrow: "Every zone, on a phone",
      what: "Home, Tasks, Projects, the peek as a bottom sheet, countdowns, the plan, and the sidebar as a drawer, at 390 by 844.",
      frames: PHONE_ORDER.filter((p) => phones.has(p)).map(phone),
    });
  }
}

/* ---------- Pack the frames ---------- */

const jobs = new Map();
const want = (key, f) => {
  const name = frameName(key, f);
  if (f.mobile) jobs.set(`${name}.webp`, { name, width: 390 });
  else {
    jobs.set(`${name}.webp`, { name, width: 1440 });
    jobs.set(`${name}.720.webp`, { name, width: 720 });
  }
};
for (const c of ORDER) {
  want(c.key, desk("home"));
  for (const b of BANDS) for (const f of b.frames) want(c.key, f);
}

const missing = new Set();
const mtime = async (p) => { try { return (await stat(p)).mtimeMs; } catch { return -1; } };
const todo = [];
for (const [file, job] of jobs) {
  const src = path.join(SHOTS, `${job.name}.png`);
  const srcTime = await mtime(src);
  if (srcTime < 0) { missing.add(job.name); continue; }
  if (args.has("--no-pack")) continue;
  if (!args.has("--force") && (await mtime(path.join(OUT, file))) >= srcTime) continue;
  todo.push({ file, src, width: job.width });
}

if (todo.length) {
  let bytes = 0;
  await withBrowser("build-review", async (browser) => {
    const page = await browser.newPage();
    await page.goto("about:blank");
    for (const job of todo) {
      const png = await readFile(job.src);
      const dataUrl = await page.evaluate(async ([source, target]) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const scale = Math.min(1, target / image.naturalWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext("2d");
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/webp", target >= 1440 ? 0.88 : 0.86);
      }, [`data:image/png;base64,${png.toString("base64")}`, job.width]);
      if (!dataUrl.startsWith("data:image/webp")) throw new Error(`the browser did not encode WebP for ${job.file}`);
      const webp = Buffer.from(dataUrl.split(",")[1], "base64");
      await writeFile(path.join(OUT, job.file), webp);
      bytes += webp.length;
    }
  });
  console.log(`${todo.length} frame file(s) packed, ${(bytes / 1048576).toFixed(1)} MB`);
} else console.log("frames already current");

/* ---------- Write the page ---------- */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fmt = (n) => (typeof n === "number" ? n.toFixed(1) : "·");
const has = (key, f) => !missing.has(frameName(key, f));
const fullSrc = (key, f) => `frames/${frameName(key, f)}.webp`;
const gridSrc = (key, f) => (f.mobile ? fullSrc(key, f) : `frames/${frameName(key, f)}.720.webp`);
const gridDims = (f) => (f.mobile ? [390, 844] : [720, Math.round((720 * f.h) / f.w)]);

const dot = (c) => `<span class="cdot${c.key === base ? " cdot--pick" : ""}${c.control ? " cdot--control" : ""}" aria-hidden="true"></span>`;
const keyChip = (c) => `<span class="key">${esc(c.key)}</span>`;
const tags = (c) => (c.key === base ? `<span class="pill pill--pick">Recommended base</span>` : "") + (c.control ? `<span class="pill">Control</span>` : "");

/* Every lightbox sequence: the directions overview, then one per band. */
const LIGHTBOX = {};
const shot = (seq, c, f, label) => {
  const list = (LIGHTBOX[seq] ??= []);
  const alt = `${nameOf(c)}: ${label}, ${sizeLabel(f)}`;
  if (!has(c.key, f)) return `<div class="shot shot--missing${f.mobile ? " shot--phone" : ""}"><p>Not photographed</p></div>`;
  list.push({ src: fullSrc(c.key, f), w: f.w, h: f.h, name: nameOf(c), key: c.key, label, size: sizeLabel(f), phone: !!f.mobile });
  const [w, h] = gridDims(f);
  return `<button type="button" class="shot${f.mobile ? " shot--phone" : ""}" data-seq="${seq}" data-i="${list.length - 1}" aria-label="Open ${esc(alt)} at full size"><img src="${gridSrc(c.key, f)}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></button>`;
};

const metric = (label, value, cls = "") => `<div class="metric ${cls}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
const seatCount = data.seats.length;
const found = (c) => `
  <details class="found">
    <summary>What the panel found</summary>
    <div class="found__body">
      ${c.strengths?.length ? `<h4>Strengths</h4><ul>${c.strengths.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
      ${c.confirmed?.length ? `<h4>Confirmed problems</h4><ul class="found__problems">${c.confirmed.map((p) => `<li><span class="found__seat">${esc(p.seat)}</span>${esc(p.problem)}</li>`).join("")}</ul>` : ""}
    </div>
  </details>`;

const directionCard = (c) => `
<article class="dir${c.key === base ? " dir--pick" : ""}" aria-labelledby="dir-${c.key}">
  ${shot("directions", c, desk("home"), "Home")}
  <header class="dir__head">
    <h3 id="dir-${c.key}">${dot(c)}${esc(c.name)}</h3>
    ${keyChip(c)}${tags(c)}
  </header>
  <p class="dir__thesis">${esc(c.thesis)}</p>
  <dl class="dir__metrics">
    ${metric("Floor", `<span class="num num--xl">${fmt(c.floor)}</span>`, "metric--floor")}
    ${metric("Mean", `<span class="num">${fmt(c.mean)}</span>`)}
    ${metric("Fidelity", `<span class="num">${fmt(c.fidelity)}</span>`)}
    ${metric("Would build on it", `<span class="num">${c.ships}</span><span class="of"> of ${seatCount}</span>`)}
  </dl>
  <p class="dir__lowest">Lowest seat: ${esc(c.lowestSeat)}</p>
  <div class="dir__notes">
    <div><h4>What it gives up</h4><p>${esc(c.sacrifices)}</p></div>
    <div><h4>Its moment</h4><p>${esc(c.memorable)}</p></div>
  </div>
  ${found(c)}
</article>`;

const controlCard = (c) => `
<article class="ctl" aria-labelledby="dir-${c.key}">
  <div class="ctl__frame">${shot("directions", c, desk("home"), "Home")}</div>
  <div class="ctl__text">
    <p class="eyebrow">The control, scored blind beside the directions</p>
    <header class="dir__head">
      <h3 id="dir-${c.key}">${dot(c)}Today's app</h3>
      ${keyChip(c)}${tags(c)}
    </header>
    <p class="dir__thesis">${esc(c.thesis)}</p>
    <dl class="dir__metrics">
      ${metric("Floor", `<span class="num num--xl">${fmt(c.floor)}</span>`, "metric--floor")}
      ${metric("Mean", `<span class="num">${fmt(c.mean)}</span>`)}
      ${metric("Fidelity", `<span class="num">${fmt(c.fidelity)}</span>`)}
      ${metric("Would build on it", `<span class="num">${c.ships}</span><span class="of"> of ${seatCount}</span>`)}
    </dl>
    <div class="dir__notes dir__notes--one"><div><h4>Caveats</h4><p>${esc(c.sacrifices)}</p></div><div><h4>What the panel would keep</h4><p>${esc(c.memorable)}</p></div></div>
    ${found(c)}
  </div>
</article>`;

/* The panel table: one row per seat, one column per candidate, the floor marked in each column. */
const cell = (c, v, isFloor) => `<td class="sc${isFloor ? " sc--floor" : ""}${c.key === base ? " sc--pick" : ""}">
  <span class="sc__n">${fmt(v)}</span>${isFloor ? `<span class="sc__floor">Floor</span>` : ""}
  <span class="sc__bar" aria-hidden="true"><span style="width:${(Math.max(0, Math.min(10, v ?? 0)) * 10).toFixed(1)}%"></span></span>
</td>`;
/* The floor is review.json's own figure: the lowest of the seven craft seats. The fidelity lens is scored apart. */
const LENS = "Fidelity";
const craft = data.seats.filter((s) => s !== LENS);
for (const c of ORDER) {
  const low = Math.min(...craft.map((s) => data.bySeat[c.key]?.[s] ?? 99));
  if (low !== c.floor) console.warn(`note: ${c.key} floor ${c.floor} differs from its lowest craft seat ${low}`);
}
const panelTable = `
<div class="tablewrap">
<table class="panel">
  <caption class="sr">Each seat's score for each candidate. The lowest score in each column is its floor.</caption>
  <thead><tr><th scope="col" class="panel__seat">Seat</th>${ORDER.map((c) => `<th scope="col" class="${c.key === base ? "sc--pick" : ""}"><span class="panel__who">${dot(c)}${esc(nameOf(c))}</span><span class="key">${esc(c.key)}</span></th>`).join("")}</tr></thead>
  <tbody>
    ${data.seats.map((s) => `<tr${s === LENS ? ' class="is-lens"' : ""}><th scope="row" class="panel__seat">${esc(s)}${s === LENS ? `<span class="panel__lens">The lens, scored apart from the floor</span>` : ""}</th>${ORDER.map((c) => cell(c, data.bySeat[c.key]?.[s], s !== LENS && data.bySeat[c.key]?.[s] === c.floor)).join("")}</tr>`).join("")}
  </tbody>
  <tfoot>
    <tr><th scope="row" class="panel__seat">Mean</th>${ORDER.map((c) => `<td class="tot${c.key === base ? " sc--pick" : ""}">${fmt(c.mean)}</td>`).join("")}</tr>
    <tr><th scope="row" class="panel__seat">Floor</th>${ORDER.map((c) => `<td class="tot tot--floor${c.key === base ? " sc--pick" : ""}">${fmt(c.floor)}</td>`).join("")}</tr>
    <tr><th scope="row" class="panel__seat">Seats that would build on it</th>${ORDER.map((c) => `<td class="tot${c.key === base ? " sc--pick" : ""}">${c.ships}<span class="of"> of ${seatCount}</span></td>`).join("")}</tr>
  </tfoot>
</table>
</div>`;

const band = (b, n) => {
  const scores = b.score ? ORDER.map((c) => c.surfaces?.[b.score]) : [];
  const top = scores.length ? Math.max(...scores.filter((v) => typeof v === "number")) : null;
  const tabs = b.frames.length > 1;
  const panelId = (i) => `band-${b.id}-p${i}`;
  return `
<section class="band" id="band-${b.id}" aria-labelledby="band-${b.id}-h">
  <header class="band__head">
    <p class="band__n">${esc(b.eyebrow)}</p>
    <div class="band__title">
      <h3 id="band-${b.id}-h">${esc(b.label)}</h3>
      <p>${esc(b.what)}</p>
    </div>
    ${scores.length ? `<dl class="band__scores">${ORDER.map((c, i) => `<div class="${scores[i] === top ? "is-top" : ""}"><dt>${dot(c)}${esc(nameOf(c))}</dt><dd class="num">${fmt(scores[i])}</dd></div>`).join("")}</dl>` : `<p class="band__noscore">Scored within zone 7, type and colour.</p>`}
  </header>
  ${tabs ? `<div class="tabs" role="tablist" aria-label="${esc(b.label)}: which frame">${b.frames.map((f, i) => `<button type="button" role="tab" id="${panelId(i)}-t" aria-controls="${panelId(i)}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(frameLabel(f))}</button>`).join("")}</div>` : ""}
  ${b.frames.map((f, i) => `<div class="frames${b.id === "phone" ? " frames--phone" : ""}${f.h === 1600 ? " frames--tall" : ""}" id="${panelId(i)}"${tabs ? ` role="tabpanel" aria-labelledby="${panelId(i)}-t"` : ""}${i === 0 ? "" : " hidden"}>
    ${ORDER.map((c) => `<figure class="fig${c.control ? " fig--control" : ""}">
      <figcaption>${dot(c)}<span class="fig__name">${esc(nameOf(c))}</span>${keyChip(c)}${c.control ? `<span class="pill">Control</span>` : ""}${b.score ? `<span class="fig__score num">${fmt(c.surfaces?.[b.score])}</span>` : ""}</figcaption>
      ${shot(`band-${b.id}`, c, f, frameLabel(f))}
    </figure>`).join("")}
  </div>`).join("")}
</section>`;
};

const rec = data.recommendation;
const recBase = byKey[rec.base];
const graftZones = data.zones.map((z) => ({ z, list: rec.grafts.filter((g) => g.zone === z.n) })).filter((g) => g.list.length);
const recommendation = `
<section class="section rec" id="recommendation" aria-labelledby="rec-h">
  <p class="eyebrow eyebrow--pick">The panel's recommendation</p>
  <h2 id="rec-h">Build on ${esc(recBase.name)}, and graft the best of the others onto it.</h2>
  <div class="rec__top">
    <p class="lede">${esc(rec.why)}</p>
    <dl class="rec__stats">
      ${metric("Floor", `<span class="num num--xl">${fmt(recBase.floor)}</span>`)}
      ${metric("Mean", `<span class="num num--xl">${fmt(recBase.mean)}</span>`)}
      ${metric("Would build on it", `<span class="num num--xl">${recBase.ships}</span><span class="of"> of ${seatCount}</span>`)}
    </dl>
  </div>
  <h3 class="sub">Grafts from the others</h3>
  <div class="grafts">
    ${graftZones.map(({ z, list }) => `<div class="graft">
      <h4><span class="num">${z.n}</span>${esc(z.name)}</h4>
      <ul>${list.map((g) => `<li><span class="from">${dot(byKey[g.from])}From ${esc(nameOf(byKey[g.from]))}</span>${esc(g.what)}</li>`).join("")}</ul>
    </div>`).join("")}
  </div>
  <div class="distance">
    <h3 class="sub">How far it is from 9.5</h3>
    <p>${esc(rec.distance)}</p>
  </div>
</section>`;

const reactions = `
<section class="section" id="reactions" aria-labelledby="rx-h">
  <p class="eyebrow">Your turn</p>
  <h2 id="rx-h">Your reactions</h2>
  <p class="lede">Mark what you like and what you do not, zone by zone, and add a note where it helps. Nothing is saved on this page: copy the digest at the end and paste it into chat.</p>
  <fieldset class="pick">
    <legend>Your pick</legend>
    <div class="pick__opts">
      ${directions.map((c) => `<label class="opt"><input type="radio" name="pick" value="${c.key}"><span>${dot(c)}${esc(c.name)} <span class="key">${c.key}</span></span></label>`).join("")}
      <label class="opt"><input type="radio" name="pick" value="" checked><span>Not decided yet</span></label>
    </div>
  </fieldset>
  <div class="rx" role="group" aria-label="Reactions by zone">
    <div class="rx__row rx__row--head" aria-hidden="true"><span>Zone</span>${directions.map((c) => `<span>${dot(c)}${esc(c.name)} <span class="key">${c.key}</span></span>`).join("")}</div>
    ${data.zones.map((z) => `<div class="rx__row" role="group" aria-labelledby="rx-z${z.n}">
      <div class="rx__zone"><h3 id="rx-z${z.n}"><span class="num">${z.n}</span>${esc(z.name)}</h3><p>${esc(z.what)}</p></div>
      ${directions.map((c) => `<div class="rx__cell" data-zone="${z.n}" data-key="${c.key}">
        <span class="rx__who">${dot(c)}${esc(c.name)}</span>
        <div class="seg">
          <button type="button" class="seg__b" data-v="like" aria-pressed="false" aria-label="Like ${esc(c.name)} for ${esc(z.name)}">Like</button>
          <button type="button" class="seg__b" data-v="dislike" aria-pressed="false" aria-label="Dislike ${esc(c.name)} for ${esc(z.name)}">Dislike</button>
        </div>
        <textarea rows="2" placeholder="Add a note" aria-label="Note on ${esc(c.name)} for ${esc(z.name)}"></textarea>
      </div>`).join("")}
    </div>`).join("")}
  </div>
  <label class="extra"><span>Anything else</span><textarea id="rx-extra" rows="3" placeholder="Something not yet good enough, a question, or what you want next"></textarea></label>
  <div class="digest">
    <div class="digest__bar">
      <h3 class="sub">Your digest</h3>
      <div class="digest__actions">
        <button type="button" class="btn btn--ghost" id="rx-clear">Clear</button>
        <button type="button" class="btn" id="rx-copy">Copy the digest</button>
      </div>
    </div>
    <p class="digest__status" id="rx-status" role="status" aria-live="polite"></p>
    <label class="sr" for="rx-digest">The digest, as plain text</label>
    <textarea id="rx-digest" class="digest__text" rows="14" readonly spellcheck="false"></textarea>
    <p class="hint">If Copy is blocked where you read this, select the text above and copy it by hand.</p>
  </div>
</section>`;

const [titleA, ...titleRest] = String(data.title).split(" · ");
const titleHtml = `${esc(titleA)}${titleRest.length ? `<span>${esc(titleRest.join(" · "))}</span>` : ""}`;
const floorsChart = `
<figure class="floors" aria-labelledby="floors-h">
  <figcaption id="floors-h"><span>Each candidate's floor</span><span class="floors__gate-label">Gate <span class="num">9.5</span></span></figcaption>
  <ol>
    ${ORDER.map((c) => `<li class="${c.key === base ? "is-pick" : ""}${c.control ? " is-control" : ""}">
      <span class="floors__who">${dot(c)}${esc(nameOf(c))}</span>
      <span class="floors__track" aria-hidden="true"><span style="width:${((c.floor ?? 0) * 10).toFixed(1)}%"></span></span>
      <span class="floors__n num">${fmt(c.floor)}</span>
    </li>`).join("")}
  </ol>
  <p class="floors__note">The floor is a candidate's lowest craft seat. The gate asks for 9.5 from every seat.</p>
</figure>`;

const STEPS = [
  "You pick a direction and say it in your own words, in chat.",
  "lock.md records the choice, anything you call out as not yet good enough, and your answers on four open questions: the stage ground token, the light-theme stage, density on working views and guest-facing milestone names.",
  "The palette, families, weights and type ramp move into the measured gate, so every later frame is checked against them.",
  "The grafts and the confirmed problems run as polish rounds in the lab, scored by the same panel.",
  "The build waves start in the App: shell and sidebar with the Tasks progress bar, then Timeline, then Projects, then Home. Each one passes the measured and behaviour gates and the panel at 9.5.",
];
const after = `
<section class="section after" id="after" aria-labelledby="after-h">
  <p class="eyebrow">After the pick</p>
  <h2 id="after-h">What happens next</h2>
  <ol class="steps">${STEPS.map((s, i) => `<li><span class="num">${String(i + 1).padStart(2, "0")}</span><p>${esc(s)}</p></li>`).join("")}</ol>
</section>`;

const client = {
  title: data.title,
  date: data.date,
  directions: directions.map((c) => ({ key: c.key, name: c.name })),
  zones: data.zones.map((z) => ({ n: z.n, name: z.name })),
  lightbox: LIGHTBOX,
};
const safe = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

const NAV = [["directions", "Directions"], ["panel", "Panel"], ["surfaces", "Surfaces"], ["recommendation", "Recommendation"], ["reactions", "Your reactions"], ["after", "After the pick"]];

const CSS = String.raw`
:root {
  color-scheme: light dark;
  --floor: light-dark(#f5f5f5, #141414);
  --sheet: light-dark(#ffffff, #1c1c1c);
  --surface: light-dark(#ffffff, #232323);
  --sunken: light-dark(#f5f5f5, #181818);
  --ink: light-dark(#141414, #ececec);
  --ink-2: light-dark(#474747, #b8b8b8);
  --ink-3: light-dark(#636363, #8f8f8f);
  --line: light-dark(#e3e3e3, #2c2c2c);
  --line-2: light-dark(#cccccc, #3b3b3b);
  --accent: light-dark(#4f46e5, #8b87f8);
  --accent-soft: light-dark(rgba(79, 70, 229, 0.1), rgba(139, 135, 248, 0.16));
  --accent-text: light-dark(#4f46e5, #aaa7f8);
  --btn: light-dark(#141414, #ededef);
  --btn-hover: light-dark(#3c3c3c, #cdcdcd);
  --on-btn: light-dark(#ffffff, #141414);
  --scrim: light-dark(rgba(10, 10, 12, 0.36), rgba(0, 0, 0, 0.56));
  --shot-shadow: light-dark(0 1px 2px rgba(20, 20, 20, 0.06), 0 1px 2px rgba(0, 0, 0, 0.4));
  --shot-shadow-hover: light-dark(0 10px 32px rgba(20, 20, 20, 0.14), 0 16px 40px rgba(0, 0, 0, 0.55));
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --sans: "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --mono: "Geist Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --pad: 56px;
}
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 80px; -webkit-text-size-adjust: 100%; }
html.lb-open { overflow: hidden; }
body { margin: 0; background: var(--floor); color: var(--ink); font: 400 16px/1.55 var(--sans); -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; font-feature-settings: "ss01"; }
::selection { background: var(--accent); color: #fff; }
.num, .key, .of, td, .sc__n { font-variant-numeric: tabular-nums; }
.num { font-family: var(--mono); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 6px; }
a { color: inherit; text-decoration: underline; text-decoration-color: var(--line-2); text-underline-offset: 3px; }
a:hover { text-decoration-color: var(--ink); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
h1, h2, h3, h4, p { margin: 0; }
ul, ol { margin: 0; padding: 0; list-style: none; }

/* The sheet over the floor */
.sheet { margin: 8px; min-height: calc(100vh - 16px); background: var(--sheet); border: 1px solid var(--line); border-radius: 16px; overflow: clip; }
.wrap { max-width: 1320px; margin: 0 auto; padding: 0 var(--pad); }

/* Top bar */
.bar { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--sheet) 86%, transparent); backdrop-filter: saturate(1.4) blur(14px); -webkit-backdrop-filter: saturate(1.4) blur(14px); border-bottom: 1px solid var(--line); }
.bar__in { display: flex; align-items: center; gap: 28px; height: 56px; }
.mark { font: 600 15px/1 var(--sans); letter-spacing: -0.02em; white-space: nowrap; text-decoration: none; }
.mark i { font-style: normal; color: var(--accent); }
.mark span { color: var(--ink-3); font-weight: 400; letter-spacing: 0; margin-left: 10px; }
.nav { display: flex; gap: 2px; margin-left: auto; overflow-x: auto; scrollbar-width: none; }
.nav::-webkit-scrollbar { display: none; }
.nav a { font: 400 13px/1 var(--sans); color: var(--ink-2); text-decoration: none; padding: 8px 10px; border-radius: 6px; white-space: nowrap; transition: color 120ms var(--ease-out), background-color 120ms var(--ease-out); }
.nav a:hover { color: var(--ink); background: var(--sunken); }
.theme { appearance: none; display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; background: transparent; color: var(--ink-2); font: 400 13px/1 var(--sans); cursor: pointer; white-space: nowrap; transition: border-color 120ms var(--ease-out), color 120ms var(--ease-out); }
.theme:hover { border-color: var(--line-2); color: var(--ink); }
.theme svg { width: 14px; height: 14px; }

/* Hero */
.hero { padding: 96px 0 80px; border-bottom: 1px solid var(--line); }
.eyebrow { display: flex; align-items: center; gap: 10px; font: 600 13px/1.4 var(--sans); color: var(--ink-3); margin-bottom: 20px; }
.eyebrow::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--ink-3); flex: none; }
.eyebrow--pick { color: var(--accent-text); }
.eyebrow--pick::before { background: var(--accent); }
h1 { font: 600 clamp(48px, 7.2vw, 104px)/0.96 var(--sans); letter-spacing: -0.05em; }
h1 span { display: block; color: var(--ink-3); }
.hero__grid { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 64px; align-items: end; }
.floors { margin: 0; padding: 24px 24px 20px; border: 1px solid var(--line); border-radius: 12px; background: var(--sunken); }
.floors figcaption { display: flex; justify-content: space-between; font: 600 13px/1.4 var(--sans); color: var(--ink); margin-bottom: 18px; }
.floors__gate-label { font-weight: 400; color: var(--ink-3); }
.floors ol { position: relative; display: grid; gap: 14px; }
.floors li { display: grid; grid-template-columns: 112px minmax(0, 1fr) 36px; align-items: center; gap: 14px; }
.floors__who { display: flex; align-items: center; font-size: 14px; line-height: 1.3; color: var(--ink-2); white-space: nowrap; }
.floors li.is-pick .floors__who { color: var(--ink); font-weight: 600; }
.floors__track { position: relative; height: 8px; border-radius: 999px; background: var(--line); }
.floors__track > span { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px; background: var(--ink-3); transform-origin: left; animation: grow 700ms var(--ease-out) both; }
.floors li.is-pick .floors__track > span { background: var(--accent); }
.floors li.is-control .floors__track > span { background: var(--line-2); }
.floors__track::after { content: ""; position: absolute; left: 95%; top: -6px; bottom: -6px; width: 1px; background: var(--ink-2); }
.floors__n { font-size: 15px; text-align: right; color: var(--ink-2); }
.floors li.is-pick .floors__n { color: var(--ink); font-weight: 600; }
.floors__note { margin-top: 18px; font-size: 13px; line-height: 1.5; color: var(--ink-3); }
@keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.hero .lede { margin-top: 28px; font-size: 21px; line-height: 1.5; max-width: 52ch; }
.lede { font-size: 18px; line-height: 1.55; color: var(--ink-2); max-width: 64ch; text-wrap: pretty; }
.how { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; margin-top: 56px; border-top: 1px solid var(--line); }
.how li { padding: 20px 28px 0 0; display: grid; grid-template-columns: auto 1fr; gap: 14px; color: var(--ink-2); font-size: 15px; line-height: 1.5; }
.how li + li { padding-left: 28px; border-left: 1px solid var(--line); }
.how .num { font-size: 13px; line-height: 1.6; color: var(--ink-3); }
.how b { font-weight: 600; color: var(--ink); }
kbd { font: 400 12px/1 var(--mono); padding: 2px 5px; border: 1px solid var(--line-2); border-bottom-width: 2px; border-radius: 4px; color: var(--ink); }

/* Sections */
.section { padding: 104px 0; border-bottom: 1px solid var(--line); }
h2 { font: 600 clamp(32px, 3.6vw, 48px)/1.04 var(--sans); letter-spacing: -0.04em; max-width: 22ch; text-wrap: balance; }
h2 + .lede { margin-top: 18px; }
.sub { font: 600 15px/1.4 var(--sans); letter-spacing: -0.005em; }
h4 { font: 600 13px/1.4 var(--sans); color: var(--ink); margin-bottom: 6px; }

/* Shared bits */
.key { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border: 1px solid var(--line); border-radius: 4px; font: 400 11px/1 var(--mono); color: var(--ink-3); }
.pill { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; border-radius: 999px; border: 1px solid var(--line-2); font: 600 12px/1 var(--sans); color: var(--ink-2); white-space: nowrap; }
.pill--pick { border-color: transparent; background: var(--accent-soft); color: var(--accent-text); }
.cdot { display: inline-block; flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--ink-3); margin-right: 8px; vertical-align: 1px; }
.cdot--pick { background: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.cdot--control { background: transparent; box-shadow: inset 0 0 0 1.5px var(--ink-3); }
.of { color: var(--ink-3); font: 400 14px/1 var(--sans); margin-left: 4px; }

/* Frames */
.shot { appearance: none; display: block; width: 100%; padding: 0; margin: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--floor); cursor: zoom-in; box-shadow: var(--shot-shadow); transition: transform 200ms var(--ease-out), box-shadow 200ms var(--ease-out), border-color 200ms var(--ease-out); }
.shot img { display: block; width: 100%; height: auto; }
.shot:hover { border-color: var(--line-2); box-shadow: var(--shot-shadow-hover); transform: translateY(-2px); }
.shot:active { transform: translateY(0) scale(0.995); transition-duration: 80ms; }
.shot--phone { border-radius: 22px; }
.shot--missing { display: grid; place-items: center; aspect-ratio: 16 / 10; cursor: default; color: var(--ink-3); font-size: 14px; background: var(--sunken); }
.shot--missing.shot--phone { aspect-ratio: 390 / 844; }

/* Directions */
.dirs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: auto; column-gap: 40px; row-gap: 0; margin-top: 56px; }
.dir { display: grid; grid-row: span 7; grid-template-rows: subgrid; align-content: start; min-width: 0; }
.dir > .found { align-self: end; }
.dir__head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
.dir__head h3 { display: flex; align-items: center; font: 600 26px/1.15 var(--sans); letter-spacing: -0.03em; margin-right: 4px; }
.dir__thesis { margin-top: 12px; color: var(--ink-2); font-size: 15px; line-height: 1.55; text-wrap: pretty; }
.dir__metrics { display: grid; grid-template-columns: auto repeat(3, minmax(0, 1fr)); align-items: end; gap: 0 20px; margin: 24px 0 0; padding: 18px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.metric { margin: 0; min-width: 0; }
.metric dt { font: 400 12px/1.35 var(--sans); color: var(--ink-3); margin-bottom: 6px; }
.metric dd { margin: 0; display: flex; align-items: baseline; gap: 2px; }
.metric .num { font: 400 20px/1 var(--mono); letter-spacing: -0.02em; }
.metric .num--xl { font: 600 52px/0.9 var(--sans); letter-spacing: -0.05em; }
.metric--floor { padding-right: 20px; border-right: 1px solid var(--line); }
.dir--pick .metric--floor .num--xl { color: var(--accent-text); }
.dir__lowest { margin-top: 12px; font-size: 13px; color: var(--ink-3); }
.dir__notes { display: grid; gap: 18px; margin-top: 24px; font-size: 14px; line-height: 1.55; color: var(--ink-2); }
.found { padding-top: 24px; }
.found summary { cursor: pointer; list-style: none; display: inline-flex; align-items: center; gap: 8px; font: 600 13px/1.4 var(--sans); color: var(--ink); padding: 8px 0; }
.found summary::-webkit-details-marker { display: none; }
.found summary::before { content: ""; width: 7px; height: 7px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(-45deg); transition: transform 200ms var(--ease-out); }
.found[open] summary::before { transform: rotate(45deg) translate(-2px, -1px); }
.found__body { padding-top: 10px; font-size: 14px; line-height: 1.55; color: var(--ink-2); }
.found__body h4 { margin-top: 14px; }
.found__body li { padding: 10px 0; border-top: 1px solid var(--line); }
.found__seat { display: block; font: 600 12px/1.4 var(--sans); color: var(--ink); margin-bottom: 3px; }
.ctl { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 48px; margin-top: 72px; padding-top: 48px; border-top: 1px dashed var(--line-2); }
.ctl .shot { filter: saturate(0.9); }
.ctl__frame { position: sticky; top: 88px; align-self: start; }
.ctl .eyebrow { margin-bottom: 0; }
.ctl .dir__head { margin-top: 14px; }
.dir__notes--one { grid-template-columns: 1fr 1fr; gap: 24px; }

/* Panel table */
.tablewrap { margin-top: 48px; overflow-x: auto; }
.panel { width: 100%; border-collapse: collapse; }
.panel th, .panel td { padding: 14px 18px; border-bottom: 1px solid var(--line); text-align: right; vertical-align: middle; }
.panel thead th { font: 400 13px/1.3 var(--sans); color: var(--ink-2); vertical-align: bottom; padding-top: 0; }
.panel thead th .key { margin-left: 8px; }
.panel__who { display: inline-flex; align-items: center; color: var(--ink); font-weight: 600; }
.panel .panel__seat { text-align: left; font: 400 15px/1.4 var(--sans); color: var(--ink); padding-left: 0; width: 30%; }
.panel thead .panel__seat { color: var(--ink-3); }
.sc { position: relative; width: 17.5%; }
.sc__n { font: 400 16px/1 var(--mono); }
.sc__bar { display: block; position: relative; height: 2px; margin: 10px 0 0 auto; width: 100%; max-width: 160px; background: var(--line); border-radius: 2px; }
.sc__bar span { display: block; height: 100%; background: var(--ink-3); border-radius: 2px; }
.sc__bar::after { content: ""; position: absolute; left: 95%; top: -3px; width: 1px; height: 8px; background: var(--ink-3); }
.sc--floor { background: var(--sunken); box-shadow: inset 0 0 0 1px var(--line-2); }
.sc--floor .sc__n { font-weight: 600; color: var(--ink); }
.sc--floor .sc__bar span { background: var(--ink); }
.sc__floor { font: 600 11px/1 var(--sans); color: var(--ink-2); margin-left: 8px; vertical-align: 2px; }
.sc--pick { background-image: linear-gradient(color-mix(in srgb, var(--accent) 5%, transparent), color-mix(in srgb, var(--accent) 5%, transparent)); }
.sc--pick .sc__bar span { background: var(--accent); }
.panel tr.is-lens th, .panel tr.is-lens td { border-top: 1px dashed var(--line-2); }
.panel__lens { display: block; margin-top: 2px; font-size: 12px; line-height: 1.35; color: var(--ink-3); }
.panel tfoot th, .panel tfoot td { border-bottom: 0; border-top: 1px solid var(--line-2); padding-top: 16px; padding-bottom: 16px; }
.panel tfoot tr + tr th, .panel tfoot tr + tr td { border-top: 1px solid var(--line); }
.tot { font: 600 22px/1 var(--mono); letter-spacing: -0.02em; }
.panel tfoot .panel__seat { font-weight: 600; }
.legend { display: flex; flex-wrap: wrap; gap: 8px 28px; margin-top: 20px; font-size: 13px; color: var(--ink-3); }
.legend span { display: inline-flex; align-items: center; gap: 8px; }
.legend i { display: inline-block; width: 14px; height: 14px; border-radius: 3px; background: var(--sunken); box-shadow: inset 0 0 0 1px var(--line-2); }
.legend .gate { width: 1px; height: 10px; border-radius: 0; background: var(--ink-3); box-shadow: none; }

/* Surface bands */
.bands { margin-top: 24px; }
.band { padding: 72px 0; border-top: 1px solid var(--line); }
.band:first-child { border-top: 0; padding-top: 40px; }
.band__head { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto; gap: 32px; align-items: start; }
.band__n { font: 600 13px/1.4 var(--sans); color: var(--ink-3); padding-top: 10px; }
.band__title h3 { font: 600 30px/1.1 var(--sans); letter-spacing: -0.035em; }
.band__title p { margin-top: 10px; color: var(--ink-2); font-size: 15px; max-width: 60ch; text-wrap: pretty; }
.band__scores { display: grid; grid-template-columns: repeat(4, auto); gap: 0; margin: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.band__scores div { padding: 10px 16px 12px; min-width: 96px; }
.band__scores div + div { border-left: 1px solid var(--line); }
.band__scores dt { font: 400 12px/1.3 var(--sans); color: var(--ink-3); display: flex; align-items: center; white-space: nowrap; }
.band__scores dt .cdot { width: 6px; height: 6px; margin-right: 6px; }
.band__scores dd { margin: 6px 0 0; font: 400 22px/1 var(--mono); letter-spacing: -0.02em; color: var(--ink-2); }
.band__scores .is-top dd { color: var(--ink); font-weight: 600; }
.band__scores .is-top { background: var(--sunken); }
.band__noscore { font-size: 13px; color: var(--ink-3); padding-top: 8px; max-width: 22ch; }
.tabs { display: flex; flex-wrap: wrap; gap: 2px; width: fit-content; max-width: 100%; margin: 32px 0 0 152px; padding: 3px; background: var(--sunken); border: 1px solid var(--line); border-radius: 9px; }
.tabs button { appearance: none; border: 0; background: transparent; color: var(--ink-2); font: 400 13px/1 var(--sans); padding: 9px 13px; border-radius: 6px; cursor: pointer; transition: color 120ms var(--ease-out), background-color 120ms var(--ease-out), box-shadow 120ms var(--ease-out); }
.tabs button:hover { color: var(--ink); }
.tabs button[aria-selected="true"] { background: var(--surface); color: var(--ink); box-shadow: 0 0 0 1px var(--line-2), 0 1px 2px rgba(0, 0, 0, 0.12); }
.frames { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px 32px; margin-top: 28px; }
.frames[hidden] { display: none; }
.frames--phone { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px; }
.frames--phone .fig { max-width: 300px; justify-self: center; width: 100%; }
.fig { margin: 0; min-width: 0; }
.fig figcaption { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; font: 600 14px/1.3 var(--sans); min-width: 0; }
.fig figcaption .cdot { margin-right: 0; }
.fig__name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fig__score { margin-left: auto; font: 400 14px/1 var(--mono); color: var(--ink-2); }
.fig--control figcaption { color: var(--ink-2); }
.fig--control .shot { border-style: dashed; border-color: var(--line-2); }

/* Recommendation */
.rec h2 { max-width: 20ch; }
.rec__top { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 64px; align-items: end; margin-top: 28px; }
.rec__stats { display: grid; grid-template-columns: repeat(3, auto); gap: 0; margin: 0; }
.rec__stats .metric { display: flex; flex-direction: column; justify-content: flex-end; padding: 0 28px; border-left: 1px solid var(--line); }
.rec__stats .metric:first-child .num--xl { color: var(--accent-text); }
.rec__stats .num--xl { font-size: 64px; }
.rec .sub { margin-top: 72px; }
.grafts { margin-top: 20px; border-top: 1px solid var(--ink); }
.graft { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 32px; padding: 20px 0; border-bottom: 1px solid var(--line); }
.graft h4 { display: flex; gap: 12px; font: 600 16px/1.4 var(--sans); margin: 0; }
.graft h4 .num { font: 400 13px/1.9 var(--mono); color: var(--ink-3); }
.graft li { display: grid; grid-template-columns: 170px minmax(0, 1fr); align-items: start; gap: 20px; font-size: 15px; line-height: 1.55; color: var(--ink-2); }
.graft li + li { margin-top: 12px; }
.from { display: flex; align-items: center; height: 23px; font: 600 13px/1 var(--sans); color: var(--ink); white-space: nowrap; }
.distance { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 32px; margin-top: 56px; }
.distance .sub { margin-top: 0; }
.distance p { color: var(--ink-2); font-size: 16px; line-height: 1.6; max-width: 70ch; }

/* Reactions */
.pick { margin: 40px 0 0; padding: 0; border: 0; min-width: 0; }
.pick legend { font: 600 15px/1.4 var(--sans); padding: 0; margin-bottom: 14px; }
.pick__opts { display: flex; flex-wrap: wrap; gap: 8px; }
.opt { position: relative; cursor: pointer; }
.opt input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.opt > span { display: inline-flex; align-items: center; gap: 4px; height: 40px; padding: 0 16px; border: 1px solid var(--line-2); border-radius: 999px; font-size: 14px; color: var(--ink-2); transition: border-color 120ms var(--ease-out), background-color 120ms var(--ease-out), color 120ms var(--ease-out); }
.opt > span .key { margin-left: 6px; }
.opt:hover > span { color: var(--ink); border-color: var(--ink-3); }
.opt input:checked + span { border-color: var(--ink); color: var(--ink); background: var(--sunken); box-shadow: inset 0 0 0 1px var(--ink); font-weight: 600; }
.opt input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }
.rx { margin-top: 48px; border-top: 1px solid var(--ink); }
.rx__row { display: grid; grid-template-columns: 260px repeat(3, minmax(0, 1fr)); gap: 28px; padding: 22px 0; border-bottom: 1px solid var(--line); }
.rx__row--head { padding: 14px 0; font: 600 13px/1.4 var(--sans); color: var(--ink-2); }
.rx__row--head span { display: inline-flex; align-items: center; }
.rx__row--head .key { margin-left: 8px; }
.rx__zone h3 { display: flex; gap: 10px; font: 600 16px/1.35 var(--sans); }
.rx__zone h3 .num { font: 400 13px/1.7 var(--mono); color: var(--ink-3); }
.rx__zone p { margin-top: 6px; font-size: 13px; line-height: 1.5; color: var(--ink-3); }
.rx__cell { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.rx__who { display: none; align-items: center; font: 600 13px/1.4 var(--sans); }
.seg { display: inline-flex; width: fit-content; padding: 2px; border: 1px solid var(--line-2); border-radius: 8px; }
.seg__b { appearance: none; border: 0; background: transparent; color: var(--ink-2); font: 400 13px/1 var(--sans); height: 30px; padding: 0 14px; border-radius: 6px; cursor: pointer; transition: background-color 120ms var(--ease-out), color 120ms var(--ease-out); }
.seg__b:hover { color: var(--ink); background: var(--sunken); }
.seg__b[aria-pressed="true"] { background: var(--btn); color: var(--on-btn); font-weight: 600; }
textarea { width: 100%; font: 400 14px/1.45 var(--sans); color: var(--ink); background: transparent; border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; resize: vertical; transition: border-color 120ms var(--ease-out); }
textarea::placeholder { color: var(--ink-3); }
textarea:hover { border-color: var(--line-2); }
textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; border-color: transparent; }
.extra { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 28px; padding: 22px 0; border-bottom: 1px solid var(--line); }
.extra span { font: 600 16px/1.35 var(--sans); }
.digest { margin-top: 56px; padding: 28px; background: var(--sunken); border: 1px solid var(--line); border-radius: 12px; }
.digest__bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.digest__actions { display: flex; gap: 8px; }
.btn { appearance: none; display: inline-flex; align-items: center; height: 38px; padding: 0 16px; border: 1px solid var(--btn); border-radius: 6px; background: var(--btn); color: var(--on-btn); font: 600 14px/1 var(--sans); cursor: pointer; transition: background-color 120ms var(--ease-out), border-color 120ms var(--ease-out), transform 120ms var(--ease-out); }
.btn:hover { background: var(--btn-hover); border-color: var(--btn-hover); }
.btn:active { transform: scale(0.97); }
.btn--ghost { background: transparent; color: var(--ink); border-color: var(--line-2); }
.btn--ghost:hover { background: var(--sheet); border-color: var(--ink-3); }
.digest__status { min-height: 22px; margin-top: 10px; font-size: 14px; color: var(--ink-2); }
.digest__text { margin-top: 6px; font: 400 13px/1.6 var(--mono); background: var(--sheet); min-height: 260px; white-space: pre-wrap; }
.hint { margin-top: 10px; font-size: 13px; color: var(--ink-3); }

/* After */
.after { border-bottom: 0; }
.steps { margin-top: 40px; border-top: 1px solid var(--ink); counter-reset: s; }
.steps li { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 32px; padding: 20px 0; border-bottom: 1px solid var(--line); }
.steps .num { font-size: 13px; color: var(--ink-3); line-height: 1.75; }
.steps p { font-size: 17px; line-height: 1.55; max-width: 70ch; color: var(--ink); text-wrap: pretty; }
footer { padding: 32px 0 48px; font-size: 13px; color: var(--ink-3); border-top: 1px solid var(--line); }

/* Lightbox */
.lb { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: var(--floor); color: var(--ink); }
.lb[open] { display: grid; grid-template-rows: auto minmax(0, 1fr); }
.lb::backdrop { background: var(--scrim); }
.lb__bar { display: flex; align-items: center; gap: 16px; padding: 10px 16px 10px 20px; border-bottom: 1px solid var(--line); background: var(--sheet); }
.lb__cap { display: flex; align-items: center; gap: 10px; min-width: 0; font: 600 14px/1.3 var(--sans); }
.lb__cap .lb__what { font-weight: 400; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lb__count { margin-left: auto; font: 400 13px/1 var(--mono); color: var(--ink-3); white-space: nowrap; }
.lb__btns { display: flex; gap: 6px; }
.lb__btn { appearance: none; display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 12px; border: 1px solid var(--line-2); border-radius: 6px; background: transparent; color: var(--ink); font: 400 13px/1 var(--sans); cursor: pointer; transition: background-color 120ms var(--ease-out); }
.lb__btn:hover { background: var(--sunken); }
.lb__btn kbd { border: 0; padding: 0; color: var(--ink-3); }
.lb__stage { overflow: auto; padding: 24px; overscroll-behavior: contain; }
.lb__stage img { display: block; margin: 0 auto; max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 0 0 1px var(--line), var(--shot-shadow-hover); animation: lb-in 200ms var(--ease-out); }
.lb__stage.is-phone img { border-radius: 22px; }
.lb__stage.is-actual img { max-width: none; }
.lb__btn[aria-pressed="true"] { background: var(--sunken); border-color: var(--ink-3); }
@keyframes lb-in { from { opacity: 0; transform: scale(0.985); } to { opacity: 1; transform: none; } }

/* Narrower screens */
@media (max-width: 1180px) {
  .dirs { grid-template-columns: 1fr; gap: 72px; }
  .dir { display: grid; grid-row: auto; grid-template-rows: none; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); column-gap: 40px; }
  .hero__grid { grid-template-columns: minmax(0, 1fr); gap: 48px; }
  .floors { max-width: 560px; }
  .dir > .shot { grid-row: 1 / span 7; align-self: start; }
  .dir > :not(.shot) { grid-column: 2; }
  .dir > .found { align-self: start; }
  .dir__head { margin-top: 0; }
  .band__head { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .band__n { padding: 0; }
  .tabs { margin-left: 0; }
}
@media (max-width: 900px) {
  :root { --pad: 28px; }
  .rx__row { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .rx__row--head { display: none; }
  .rx__who { display: flex; }
  .extra { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .graft, .distance { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .rec__top { grid-template-columns: minmax(0, 1fr); gap: 32px; }
  .rec__stats .metric:first-child { padding-left: 0; border-left: 0; }
  .frames--phone { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  :root { --pad: 18px; }
  html { scroll-padding-top: 104px; }
  .sheet { margin: 6px; border-radius: 12px; }
  .bar__in { flex-wrap: wrap; height: auto; padding-top: 12px; gap: 6px 12px; }
  .mark span { display: none; }
  .theme { margin-left: auto; }
  .nav { order: 3; width: calc(100% + 2 * var(--pad)); margin: 0 calc(-1 * var(--pad)); padding: 0 calc(var(--pad) - 10px) 8px; }
  .hero { padding: 56px 0 48px; }
  .hero .lede { font-size: 18px; margin-top: 20px; }
  .how { grid-template-columns: minmax(0, 1fr); margin-top: 36px; }
  .how li, .how li + li { padding: 16px 0; border-left: 0; border-bottom: 1px solid var(--line); }
  .section { padding: 64px 0; }
  .dirs { margin-top: 36px; gap: 56px; }
  .dir { display: flex; flex-direction: column; }
  .dir__head { margin-top: 20px; }
  .dir__head h3 { font-size: 24px; }
  .dir__metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px 14px; }
  .metric--floor { grid-column: 1 / -1; padding: 0 0 14px; border-right: 0; border-bottom: 1px solid var(--line); }
  .metric .num:not(.num--xl) { font-size: 18px; }
  .dir > .found { align-self: stretch; }
  .ctl__frame { position: static; }
  .ctl { grid-template-columns: minmax(0, 1fr); gap: 24px; margin-top: 56px; padding-top: 36px; }
  .dir__notes--one { grid-template-columns: minmax(0, 1fr); }
  .tablewrap { margin: 32px calc(-1 * var(--pad)) 0; padding: 0 var(--pad); }
  .panel { table-layout: fixed; }
  .panel th, .panel td { padding: 12px 4px; }
  .panel .panel__seat { font-size: 13px; width: 31%; padding-right: 8px; }
  .panel thead th:not(.panel__seat) { width: 17.25%; }
  .panel thead th { font-size: 11px; }
  .panel__who { white-space: normal; text-align: right; line-height: 1.25; }
  .sc--floor { box-shadow: inset 0 0 0 1px var(--line-2); }
  .panel thead th .key, .sc__floor { display: none; }
  .panel__who { flex-direction: column; align-items: flex-end; gap: 6px; }
  .panel__who .cdot { margin: 0; }
  .sc { width: auto; }
  .sc__n { font-size: 13px; }
  .sc__bar { margin-top: 8px; }
  .tot { font-size: 15px; }
  .tot .of { display: block; font-size: 11px; margin-top: 4px; }
  .legend { gap: 8px 18px; }
  .band { padding: 52px 0; }
  .band__title h3 { font-size: 26px; }
  .band__scores { grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
  .band__scores div { min-width: 0; padding: 10px 12px; }
  .band__scores div:nth-child(3) { border-left: 0; }
  .band__scores div:nth-child(n + 3) { border-top: 1px solid var(--line); }
  .tabs { margin-top: 24px; }
  .tabs button { padding: 9px 10px; }
  .frames { grid-template-columns: minmax(0, 1fr); gap: 28px; margin-top: 22px; }
  .frames--phone { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 14px; }
  .frames--phone .fig figcaption { flex-wrap: wrap; row-gap: 4px; font-size: 13px; }
  .frames--phone .fig figcaption .key, .frames--phone .fig figcaption .pill { display: none; }
  .shot--phone { border-radius: 16px; }
  .rec__stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .rec__stats .metric { padding: 0 14px; }
  .rec__stats .num--xl { font-size: 44px; }
  .rec .sub { margin-top: 52px; }
  .graft li { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .digest { padding: 18px; margin-top: 40px; }
  .digest__actions { width: 100%; }
  .digest__actions .btn { flex: 1; justify-content: center; }
  .steps li { grid-template-columns: 40px minmax(0, 1fr); gap: 12px; }
  .steps p { font-size: 16px; }
  .lb__bar { flex-wrap: wrap; padding: 10px 12px; gap: 8px 12px; }
  .lb__cap { width: 100%; }
  .lb__count { margin-left: 0; }
  .lb__btns { margin-left: auto; }
  .lb__btn kbd { display: none; }
  .lb__btn { padding: 0 10px; }
  .floors { padding: 18px 16px 16px; }
  .floors li { grid-template-columns: 96px minmax(0, 1fr) 32px; gap: 10px; }
  .floors__who { font-size: 13px; }
  .lb__stage { padding: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: 0ms !important; animation: none !important; }
  .shot:hover { transform: none; }
}
`;

const JS = String.raw`
(function () {
  var D = JSON.parse(document.getElementById("review-data").textContent);
  var root = document.documentElement;

  /* Theme: follows the system until the toggle is used. */
  var themeBtn = document.getElementById("theme");
  function effective() { return root.dataset.theme || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }
  function syncTheme() {
    var other = effective() === "dark" ? "light" : "dark";
    themeBtn.setAttribute("aria-label", "Switch to the " + other + " theme");
    themeBtn.querySelector("span").textContent = other === "light" ? "Light" : "Dark";
  }
  themeBtn.addEventListener("click", function () { root.dataset.theme = effective() === "dark" ? "light" : "dark"; syncTheme(); });
  if (window.matchMedia) { var mq = matchMedia("(prefers-color-scheme: dark)"); if (mq.addEventListener) mq.addEventListener("change", syncTheme); }
  syncTheme();

  /* Frame tabs in each band: roving tabindex, arrows, Home and End. */
  Array.prototype.forEach.call(document.querySelectorAll('[role="tablist"]'), function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function pick(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { pick(tab, false); });
      tab.addEventListener("keydown", function (e) {
        var n = tabs.length, next = null;
        if (e.key === "ArrowRight") next = tabs[(i + 1) % n];
        else if (e.key === "ArrowLeft") next = tabs[(i - 1 + n) % n];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[n - 1];
        if (next) { e.preventDefault(); pick(next, true); }
      });
    });
  });

  /* Lightbox: a modal dialog; arrows step through the band, Escape closes. */
  var lb = document.getElementById("lb");
  var lbImg = lb.querySelector("img"), lbStage = lb.querySelector(".lb__stage");
  var lbName = lb.querySelector(".lb__name"), lbWhat = lb.querySelector(".lb__what"), lbCount = lb.querySelector(".lb__count");
  var seq = null, at = 0, opener = null;
  function show(i) {
    var list = D.lightbox[seq];
    at = (i + list.length) % list.length;
    var f = list[at];
    lbImg.src = f.src;
    lbImg.width = f.w; lbImg.height = f.h;
    lbImg.alt = f.name + ": " + f.label + ", " + f.size;
    lbStage.classList.toggle("is-phone", !!f.phone);
    lbName.textContent = f.name;
    lbWhat.textContent = f.label + " · " + f.size;
    lbCount.textContent = (at + 1) + " of " + list.length;
    lbStage.scrollTop = 0;
    lbImg.style.animation = "none"; void lbImg.offsetWidth; lbImg.style.animation = "";
    [at - 1, at + 1].forEach(function (j) { var g = list[(j + list.length) % list.length]; var p = new Image(); p.src = g.src; });
  }
  function open(s, i, from) {
    seq = s; opener = from;
    show(i);
    root.classList.add("lb-open");
    if (!lb.open) lb.showModal();
    lb.querySelector("[data-lb=close]").focus();
  }
  function close() { if (lb.open) lb.close(); }
  lb.addEventListener("close", function () { root.classList.remove("lb-open"); lbImg.removeAttribute("src"); if (opener) opener.focus(); });
  Array.prototype.forEach.call(document.querySelectorAll(".shot[data-seq]"), function (b) {
    b.addEventListener("click", function () { open(b.dataset.seq, Number(b.dataset.i), b); });
  });
  lb.querySelector("[data-lb=prev]").addEventListener("click", function () { show(at - 1); });
  lb.querySelector("[data-lb=next]").addEventListener("click", function () { show(at + 1); });
  lb.querySelector("[data-lb=close]").addEventListener("click", close);
  var sizeBtn = lb.querySelector("[data-lb=size]");
  sizeBtn.addEventListener("click", function () {
    var on = !lbStage.classList.contains("is-actual");
    lbStage.classList.toggle("is-actual", on);
    sizeBtn.setAttribute("aria-pressed", on ? "true" : "false");
    sizeBtn.textContent = on ? "Fit to screen" : "Actual size";
  });
  lb.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
  });
  lbStage.addEventListener("click", function (e) { if (e.target === lbStage) close(); });

  /* Reactions and the digest. Held in memory only. */
  var state = {};
  var cells = Array.prototype.slice.call(document.querySelectorAll(".rx__cell"));
  var extra = document.getElementById("rx-extra");
  var digest = document.getElementById("rx-digest");
  var status = document.getElementById("rx-status");
  function entry(z, k) { state[z] = state[z] || {}; state[z][k] = state[z][k] || { v: "", note: "" }; return state[z][k]; }
  function pickValue() { var c = document.querySelector('input[name="pick"]:checked'); return c ? c.value : ""; }
  function nameOf(k) { for (var i = 0; i < D.directions.length; i++) if (D.directions[i].key === k) return D.directions[i].name; return k; }
  function oneLine(s) { return s.replace(/\s+/g, " ").trim(); }
  function render() {
    var out = [D.title + " · my reactions", ""];
    var p = pickValue();
    out.push("Pick: " + (p ? nameOf(p) + " (" + p + ")" : "not decided yet"));
    var any = false;
    D.zones.forEach(function (z) {
      var lines = [];
      D.directions.forEach(function (d) {
        var e = state[z.n] && state[z.n][d.key];
        if (!e) return;
        var note = oneLine(e.note);
        if (!e.v && !note) return;
        lines.push("- " + d.name + ": " + (e.v || "note") + (note ? ". " + note : ""));
      });
      if (lines.length) { any = true; out.push(""); out.push(z.n + " · " + z.name); out = out.concat(lines); }
    });
    var x = oneLine(extra.value);
    if (x) { any = true; out.push(""); out.push("Anything else: " + x); }
    if (!any) { out.push(""); out.push("No reactions yet."); }
    digest.value = out.join("\n");
  }
  cells.forEach(function (cell) {
    var z = cell.dataset.zone, k = cell.dataset.key;
    var buttons = Array.prototype.slice.call(cell.querySelectorAll(".seg__b"));
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        var e = entry(z, k);
        e.v = e.v === b.dataset.v ? "" : b.dataset.v;
        buttons.forEach(function (o) { o.setAttribute("aria-pressed", o.dataset.v === e.v ? "true" : "false"); });
        render();
      });
    });
    cell.querySelector("textarea").addEventListener("input", function (ev) { entry(z, k).note = ev.target.value; render(); });
  });
  extra.addEventListener("input", render);
  Array.prototype.forEach.call(document.querySelectorAll('input[name="pick"]'), function (r) { r.addEventListener("change", render); });
  document.getElementById("rx-clear").addEventListener("click", function () {
    state = {};
    cells.forEach(function (cell) {
      Array.prototype.forEach.call(cell.querySelectorAll(".seg__b"), function (o) { o.setAttribute("aria-pressed", "false"); });
      cell.querySelector("textarea").value = "";
    });
    extra.value = "";
    var none = document.querySelector('input[name="pick"][value=""]'); if (none) none.checked = true;
    render();
    status.textContent = "Cleared.";
  });
  document.getElementById("rx-copy").addEventListener("click", function () {
    var text = digest.value;
    function selected() {
      digest.focus(); digest.select();
      var ok = false;
      try { ok = document.execCommand && document.execCommand("copy"); } catch (err) { ok = false; }
      status.textContent = ok ? "Copied. Paste it into chat." : "Copy is blocked here. The digest is selected: press Ctrl+C, or Cmd+C on a Mac.";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { status.textContent = "Copied. Paste it into chat."; }, selected);
    } else selected();
  });
  render();
})();
`;

const sun = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></svg>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(data.title)}</title>
<script>(function(){try{var t=new URLSearchParams(location.search).get("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}})();</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600&family=Geist+Mono:wght@400;600&display=swap">
<style>${CSS}</style>
</head>
<body>
<div class="sheet">
<header class="bar">
  <div class="wrap bar__in">
    <a class="mark" href="#top">signal studio<i>.</i><span>App front end · Round 1</span></a>
    <nav class="nav" aria-label="On this page">${NAV.map(([id, label]) => `<a href="#${id}">${esc(label)}</a>`).join("")}</nav>
    <button type="button" class="theme" id="theme">${sun}<span>Light</span></button>
  </div>
</header>
<main class="wrap" id="top">
  <section class="hero" aria-labelledby="title">
    <p class="eyebrow">${esc(data.date)} · for the founder's pick</p>
    <div class="hero__grid">
      <div>
        <h1 id="title">${titleHtml}</h1>
        <p class="lede">${esc(data.lede)}</p>
      </div>
      ${floorsChart}
    </div>
    <ol class="how">
      <li><span class="num">01</span><p><b>Look surface by surface.</b> Every band shows the same frame from each candidate in the same order, today's app last. Click a frame to see it full size; <kbd>←</kbd> <kbd>→</kbd> step through and <kbd>Esc</kbd> closes.</p></li>
      <li><span class="num">02</span><p><b>React by zone.</b> Like, dislike, or leave a note for each direction, and mark your pick.</p></li>
      <li><span class="num">03</span><p><b>Copy the digest.</b> It is plain text. Paste it into chat and the pick is recorded in your words.</p></li>
    </ol>
  </section>

  <section class="section" id="directions" aria-labelledby="dirs-h">
    <p class="eyebrow">The candidates</p>
    <h2 id="dirs-h">Three directions, one Home</h2>
    <p class="lede">Each direction designs the whole app over one sample world. The floor is the lowest of the seven craft seats' scores, and the gate is 9.5 from every seat. Fidelity is how faithfully each keeps Master 4 and the Signal tokens.</p>
    <div class="dirs">${directions.map(directionCard).join("")}</div>
    ${control ? controlCard(control) : ""}
  </section>

  <section class="section" id="panel" aria-labelledby="panel-h">
    <p class="eyebrow">The panel</p>
    <h2 id="panel-h">How each seat scored</h2>
    <p class="lede">Seven craft seats and the fidelity lens scored every candidate blind, today's app included. A direction is only as strong as its lowest craft seat, so that floor is marked in every column.</p>
    ${panelTable}
    <p class="legend"><span><i></i>The floor: that candidate's lowest craft seat</span><span><i class="gate"></i>The tick on each bar is the 9.5 gate</span><span><span class="cdot cdot--pick"></span>The recommended base</span></p>
  </section>

  <section class="section" id="surfaces" aria-labelledby="surf-h">
    <p class="eyebrow">Surface by surface</p>
    <h2 id="surf-h">The same frame, side by side</h2>
    <p class="lede">Each band holds one part of the app. Choose a frame above the grid; the score beside each name is that surface's mean across the seats.</p>
    <div class="bands">${BANDS.map(band).join("")}</div>
  </section>

  ${recommendation}
  ${reactions}
  ${after}
</main>
<footer><div class="wrap">Every frame is photographed from the lab's artboards and today's app at the same 24 sizes and states, over one invented sample world. The seats scored blind; the names were attached after scoring.</div></footer>
</div>

<dialog class="lb" id="lb" aria-label="Frame at full size">
  <div class="lb__bar">
    <p class="lb__cap"><span class="lb__name"></span><span class="lb__what"></span></p>
    <span class="lb__count num"></span>
    <div class="lb__btns">
      <button type="button" class="lb__btn" data-lb="prev" aria-label="Previous frame"><kbd>←</kbd>Previous</button>
      <button type="button" class="lb__btn" data-lb="next" aria-label="Next frame">Next<kbd>→</kbd></button>
      <button type="button" class="lb__btn" data-lb="size" aria-pressed="false">Actual size</button>
      <button type="button" class="lb__btn" data-lb="close" aria-label="Close">Close<kbd>Esc</kbd></button>
    </div>
  </div>
  <div class="lb__stage"><img alt=""></div>
</dialog>
<script id="review-data" type="application/json">${safe(client)}</script>
<script>${JS}</script>
</body>
</html>
`;

await writeFile(path.join(HERE, "index.html"), html, "utf8");
const size = (await stat(path.join(HERE, "index.html"))).size;
const used = [...jobs.keys()].filter((f) => !missing.has(jobs.get(f).name));
console.log(`review/index.html written, ${(size / 1024).toFixed(0)} KB, ${used.length} frame files referenced`);
if (missing.size) { console.log(`missing frames (${missing.size}):\n  ` + [...missing].join("\n  ")); process.exitCode = 1; }
