#!/usr/bin/env node
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const { chromium } = await import("playwright");

const out = "/opt/cursor/artifacts";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const results = [];

async function measure(page) {
  return page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const buttons = [...document.querySelectorAll("button, select")].filter((el) => {
      const s = getComputedStyle(el);
      return s.display !== "none" && s.visibility !== "hidden";
    }).map((el) => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName, text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const small = buttons.filter((b) => b.w > 0 && b.h > 0 && (b.w < 44 || b.h < 44) && !/^Move to /.test(b.text) && !/HP/.test(b.text));
    return {
      overflow,
      screen: window.AB_PREVIEW?.store?.getState?.().screen || null,
      packFocus: document.querySelector("[data-pack-focus]")?.getAttribute("data-pack-focus") || null,
      cue: document.querySelector(".t-pack-focus-readout")?.textContent || null,
      small,
      battle: !!document.querySelector(".t-battle"),
    };
  });
}

try {
  for (const width of [320, 390, 430]) {
    for (const arm of ["A", "B"]) {
      for (const mission of ["intercept", "hold"]) {
        const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: width === 320 ? "reduce" : "no-preference" });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
        await page.goto("http://127.0.0.1:8765/", { waitUntil: "networkidle" });
        if (arm === "B") await page.click("#armB", { force: true });
        if (mission === "hold") await page.selectOption("#mission", "field-relay-hold");
        await page.waitForTimeout(2200);
        await page.waitForFunction(() => !!document.querySelector(".t-battle"), null, { timeout: 8000 }).catch(() => {});
        const snap = await measure(page);
        const shot = `${out}/ab-${arm}-${mission}-${width}.png`;
        await page.screenshot({ path: shot, fullPage: false });
        results.push({ width, arm, mission, errors, ...snap, shot });
        await page.close();
      }
    }
  }

  // Flag-OFF / kill-switch identity: B then disable should hide cue after redeploy A.
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto("http://127.0.0.1:8765/", { waitUntil: "networkidle" });
  await page.click("#armB");
  await page.waitForTimeout(2200);
  const on = await measure(page);
  await page.evaluate(() => window.__AH_TACTICAL_GAMEPLAY_EVO_API__?.disable?.());
  await page.click("#armA");
  await page.waitForTimeout(2200);
  const off = await measure(page);
  results.push({ killSwitch: { onCue: on.cue, offCue: off.cue, offFocus: off.packFocus } });
  await page.close();
} finally {
  await browser.close();
}

writeFileSync(out + "/mobile-qa.json", JSON.stringify(results, null, 2));
const failures = results.filter((r) => r.errors?.length || r.overflow > 0 || (r.small && r.small.length) || (r.arm && !r.battle));
console.log(JSON.stringify({ results: results.map((r) => r.killSwitch ? r : { width: r.width, arm: r.arm, mission: r.mission, battle: r.battle, overflow: r.overflow, errors: r.errors, cue: r.cue, small: r.small?.slice(0, 6), screen: r.screen }), failures: failures.length }, null, 2));
if (failures.length) process.exitCode = 1;
