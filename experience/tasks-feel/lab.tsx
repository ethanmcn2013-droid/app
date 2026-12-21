/**
 * Board feel lab: the real board over the 48-task fixture, plus a switcher
 * for the feel exploration (src/components/tasks/feel.ts). Local only.
 * Alt+0 is the board before, Alt+1 the locked feel. `?feel=` picks one on load.
 */
import "../tasks-views/fixture";
import { FEELS, setFeel, type FeelName } from "../../src/components/tasks/feel";

const names: FeelName[] = ["baseline", "c"];
const label: Record<FeelName, string> = { baseline: "Before", c: "Signal feel" };
const asked = new URLSearchParams(location.search).get("feel");
let current: FeelName = asked && asked in FEELS ? (asked as FeelName) : ((localStorage.getItem("signal.feel") as FeelName) || "c");

const bar = document.createElement("div");
bar.setAttribute("data-feel-lab", "");
bar.style.cssText =
  "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9999;display:flex;gap:2px;padding:3px;border-radius:10px;background:rgba(20,20,20,.86);font:500 12px/1 Geist,system-ui;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.25)";
const paint = () => {
  bar.querySelectorAll("button").forEach((b) => {
    const on = b.dataset.name === current;
    b.style.background = on ? "rgba(255,255,255,.16)" : "transparent";
    b.style.color = on ? "#fff" : "rgba(255,255,255,.62)";
  });
};
names.forEach((name, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.name = name;
  b.textContent = `${i} ${label[name]}`;
  b.style.cssText = "border:0;padding:7px 10px;border-radius:7px;font:inherit;cursor:pointer";
  b.onclick = () => choose(name);
  bar.appendChild(b);
});
function choose(name: FeelName) {
  current = name;
  setFeel(name);
  paint();
}
window.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest("input,textarea,[contenteditable='true']")) return;
  const i = Number(e.key);
  if (e.altKey && i >= 0 && i < names.length) choose(names[i]);
});
document.body.appendChild(bar);
choose(current);
