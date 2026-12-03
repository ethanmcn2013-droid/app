// One browser at a time, wherever Chromium actually is.
//
// This machine is shared by several sessions with 16 GB between them, so every
// script in the lab that opens a browser (shoot, drive, gate) goes through
// withBrowser(): it takes a lock (a directory, because making one is atomic),
// waits for free memory, launches, runs, and always releases. A lock older than
// five minutes belongs to a run that died and is taken over.
import { chromium } from "@playwright/test";
import { mkdirSync, existsSync, readdirSync } from "node:fs";
import { rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const LAB = path.dirname(fileURLToPath(import.meta.url));
const LOCK = path.join(LAB, ".browser.lock");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Playwright pins a browser revision; this machine may hold a different one.
   Try the pinned launch, then ELEVATE_CHROMIUM, then any installed headless shell. */
function candidates() {
  const list = [process.env.ELEVATE_CHROMIUM].filter(Boolean);
  const root = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"), "ms-playwright");
  if (existsSync(root)) {
    for (const dir of readdirSync(root).sort().reverse()) {
      const shell = path.join(root, dir, "chrome-headless-shell-win64", "chrome-headless-shell.exe");
      const full = path.join(root, dir, "chrome-win64", "chrome.exe");
      if (dir.startsWith("chromium_headless_shell") && existsSync(shell)) list.push(shell);
      if (dir.startsWith("chromium-") && existsSync(full)) list.push(full);
    }
  }
  return list;
}

export async function launch(opts = {}) {
  try { return await chromium.launch(opts); } catch (error) {
    for (const executablePath of candidates()) {
      try { return await chromium.launch({ ...opts, executablePath }); } catch { /* next */ }
    }
    throw error;
  }
}

async function takeLock(label) {
  const began = Date.now();
  for (;;) {
    try { mkdirSync(LOCK); return; } catch {
      try {
        if (Date.now() - (await stat(LOCK)).mtimeMs > 300000) { await rm(LOCK, { recursive: true, force: true }); continue; }
      } catch { continue; }
      if (Date.now() - began > 1200000) throw new Error(`${label}: gave up waiting 20 minutes for the browser lock`);
      await sleep(2000);
    }
  }
}

/* Wait (up to ten minutes) until at least 700 MB of memory is free. */
async function waitForMemory() {
  for (let i = 0; i < 200 && os.freemem() < 700 * 1024 * 1024; i++) await sleep(3000);
}

export async function withBrowser(label, fn) {
  await takeLock(label);
  let browser;
  try {
    await waitForMemory();
    browser = await launch();
    return await fn(browser);
  } finally {
    try { await browser?.close(); } catch { /* already gone */ }
    await rm(LOCK, { recursive: true, force: true });
  }
}

/* Hold the lock without opening a browser here (for tools that launch their own, like audit.mjs). */
export async function withLock(label, fn) {
  await takeLock(label);
  try { await waitForMemory(); return await fn(); } finally { await rm(LOCK, { recursive: true, force: true }); }
}

export function artboardUrl(key, params = {}) {
  const url = new URL(pathToFileURL(path.join(LAB, `${key}.html`)).href);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, v);
  return url.href;
}
