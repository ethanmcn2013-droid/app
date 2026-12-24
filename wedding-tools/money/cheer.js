/* ===== a handful of paper =====
   For one moment only: something is finished, and it came to less than they planned. It is the same punched paper as at the end of a project in the app, dots and a few rings, indigo in front and another colour behind, but no more than fits in one hand.
     cheer(ring, n, wait)   the ring lets go of n pieces all the way round, so that they frame what is written in it: out, a turn in the air, and down. 18 for one cost, 44 when everything is paid. Gone after about a second
   It lies on a sheet of its own over the page, takes no press and holds nothing up: paper that is in the air stays there when they press something else. The same pieces every time, so that a picture of it can be compared. With reduced motion there is none.
   Move.cheers counts how often it was asked for, with reduced motion too, for the checks */
const cheer = (ring, n = 18, wait = 0) => {
  if (!ring) return; Move.cheers = (Move.cheers || 0) + 1; if (Move.calm.matches) return; if (wait) return void setTimeout(() => ring.isConnected && fly1(ring, n), wait * Move.slow); fly1(ring, n);
};
const fly1 = (ring, n) => {
  const at = ring.getBoundingClientRect(), all = n > 30 ? 1.45 : 1, R = at.width / 2 * .96, W = Math.round(2 * R + 340 * all), H = Math.round(2 * R + 270 * all), mx = W / 2, my = R + 120 * all, dpr = Math.min(2, devicePixelRatio || 1);
  if (!at.width) return; const sheet = document.createElement("canvas"), g = sheet.getContext("2d"); sheet.width = W * dpr; sheet.height = H * dpr; sheet.ariaHidden = "true"; sheet.className = "cheer";
  sheet.style.cssText = `position:fixed;left:${at.left + at.width / 2 - mx}px;top:${at.top + at.height / 2 - my}px;width:${W}px;height:${H}px;pointer-events:none;z-index:60`;
  let a = 7 + n; const any = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const [FRONT, BACK] = ["--cheer", "--cheer-back"].map((k) => getComputedStyle(PAGE).getPropertyValue(k).trim().split(/\s+/)), G = 760;
  /* each one: where on the ring it lets go, how fast, how long it hangs, how it turns over */
  const all1 = Array.from({ length: n }, (_, i) => { const o = i * 2.39996 + .4, v = (110 + any() * 165) * all, hole = i % 5 === 2; return { x: mx + Math.cos(o) * R, y: my + Math.sin(o) * R, vx: Math.cos(o) * v * 1.25, vy: Math.sin(o) * v * .7 - (170 + any() * 130) * all, drag: 2.9 + any() * 1.7, r: (hole ? 6.2 : 4) + any() * 2.2, hole, front: FRONT[i % 3], back: BACK[(i * 3 + 1) % 4], turn: any() * 6.28, spin: (any() - .5) * 3, over: any() * .5, rate: 6 + any() * 5, sway: 5 + any() * 9, late: any() * .06, life: .95 + any() * .4 }; });
  const from = performance.now(), end = 1.45, frame = (now) => {
    const t = Math.max(0, (now - from) / 1000 / Move.slow); if (t >= end) return sheet.remove(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const p of all1) {
      const s = t - p.late; if (s <= 0 || s >= p.life) continue; const k = Math.exp(-p.drag * s), fall = G / p.drag, x = p.x + p.vx / p.drag * (1 - k) + Math.sin(s * 5 + p.turn) * p.sway * Math.min(1, s * 2), y = p.y + (p.vy - fall) / p.drag * (1 - k) + fall * s, c = Math.cos(p.over + Math.max(0, s - .06) * p.rate), grown = Math.min(1, .35 + s / .1);
      g.globalAlpha = Math.min(1, (p.life - s) / .28); g.beginPath(); g.ellipse(x, y, p.r * grown, p.r * grown * Math.max(.14, Math.abs(c)), p.turn + p.spin * s, 0, 6.2832); if (p.hole) { g.lineWidth = 2.2; g.strokeStyle = c > 0 ? p.front : p.back; g.stroke(); } else { g.fillStyle = c > 0 ? p.front : p.back; g.fill(); }
    }
    requestAnimationFrame(frame);
  };
  document.body.append(sheet); requestAnimationFrame(frame);
};
