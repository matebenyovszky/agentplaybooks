#!/usr/bin/env node
/**
 * Renders the website logo (public/icon.svg) as the Claude plugin icon.
 *
 * Claude's plugin listing takes a square PNG or JPEG, 512–2048 px a side and
 * under 2 MB; it refuses SVG and WebP. An `icon` that points at an SVG leaves
 * the plugin with the generic placeholder on claude.ai. So both Claude plugin
 * manifests point at `.claude-plugin/icon.png`, rendered here from the one
 * logo the site, the Cursor and Codex plugins already use.
 *
 * Uses Playwright's Chromium, so gradients and the glow filter render as they
 * do in a browser. Run after changing public/icon.svg:
 *
 *   node scripts/render-plugin-icon.mjs
 */
import { readFile, copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";

// The repository's dev dependency is @playwright/test; a machine with a global
// Playwright install has `playwright` instead. Either carries `chromium`.
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try {
    return require("@playwright/test");
  } catch {
    return require("playwright");
  }
})();

const SIZE = 512;
const root = resolve(import.meta.dirname, "..");
const svg = await readFile(resolve(root, "public/icon.svg"));
const targets = [
  "plugins/agentplaybooks/.claude-plugin/icon.png",
  "packages/cli/.claude-plugin/icon.png",
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">` +
      `<img src="data:image/svg+xml;base64,${svg.toString("base64")}" width="${SIZE}" height="${SIZE}" style="display:block">` +
      `</body></html>`,
  );
  await page.locator("img").evaluate((img) => img.decode());
  await page.screenshot({
    path: resolve(root, targets[0]),
    omitBackground: true,
    clip: { x: 0, y: 0, width: SIZE, height: SIZE },
  });
} finally {
  await browser.close();
}
for (const target of targets.slice(1)) await copyFile(resolve(root, targets[0]), resolve(root, target));
console.log(`Wrote ${targets.join(", ")} (${SIZE}x${SIZE}).`);
