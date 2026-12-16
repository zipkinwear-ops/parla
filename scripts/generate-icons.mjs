/**
 * Renders the PWA / home-screen icons from Parla's own mascot SVG (no external
 * assets). Run after changing the mascot:  node scripts/generate-icons.mjs
 * Requires Playwright with a Chromium build (dev-only tool, not an app dependency).
 */
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const mascot = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5DD9D0"/><stop offset="0.55" stop-color="#2EC7BD"/><stop offset="1" stop-color="#45D097"/></linearGradient>
    <radialGradient id="h" cx="0.35" cy="0.25" r="0.6"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <path d="M60 16 C60 11 60 8 60 6" stroke="#1F8C3E" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M60 8 C65 1 74 1 76 4 C72 10 65 11 60 8Z" fill="#4BCB6C"/>
  <path d="M60 14 C89 14 107 32 107 58 C107 84 89 101 60 101 C54 101 48 100 43 98 L25 107 L30 90 C19 82 13 71 13 58 C13 32 31 14 60 14Z" fill="url(#b)"/>
  <path d="M60 14 C89 14 107 32 107 58 C107 84 89 101 60 101 C54 101 48 100 43 98 L25 107 L30 90 C19 82 13 71 13 58 C13 32 31 14 60 14Z" fill="url(#h)"/>
  <ellipse cx="35" cy="69" rx="7" ry="4.5" fill="#FF9563" opacity="0.55"/>
  <ellipse cx="85" cy="69" rx="7" ry="4.5" fill="#FF9563" opacity="0.55"/>
  <ellipse cx="46" cy="56" rx="7" ry="8" fill="#0E1530"/><ellipse cx="74" cy="56" rx="7" ry="8" fill="#0E1530"/>
  <circle cx="43.5" cy="53" r="2.4" fill="#fff"/><circle cx="71.5" cy="53" r="2.4" fill="#fff"/>
  <path d="M49 70 q11 15 22 0 z" fill="#0E1530"/><path d="M54 76 q6 5 12 0 q-6 -3 -12 0z" fill="#FF7563"/>
</svg>`;

const variants = [
  // "any" icons: rounded tile, mascot fills most of it.
  { file: "icon-192.png", size: 192, radius: 0.22, scale: 0.8, bg: "#E8FBF8" },
  { file: "icon-512.png", size: 512, radius: 0.22, scale: 0.8, bg: "#E8FBF8" },
  // Maskable: full-bleed background, mascot inside the 80% safe zone.
  { file: "icon-maskable-512.png", size: 512, radius: 0, scale: 0.62, bg: "#E8FBF8" },
  // iOS rounds the corners itself.
  { file: "apple-touch-icon.png", size: 180, radius: 0, scale: 0.78, bg: "#E8FBF8" },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const v of variants) {
  await page.setViewportSize({ width: v.size, height: v.size });
  const inner = Math.round(v.size * v.scale);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">
    <div style="width:${v.size}px;height:${v.size}px;border-radius:${v.radius * v.size}px;background:${v.bg};display:grid;place-items:center">
      <div style="width:${inner}px;height:${inner}px">${mascot.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div>
    </div></body></html>`);
  await page.screenshot({ path: path.join("public/icons", v.file), omitBackground: true, clip: { x: 0, y: 0, width: v.size, height: v.size } });
  console.log("wrote", v.file);
}
await browser.close();
