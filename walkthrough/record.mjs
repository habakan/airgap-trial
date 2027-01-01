// Records a walkthrough of the trial: loads the test seed and signs a PSBT over QR codes. It stops before broadcasting.
// usage: CHROME=<chromium binary> node record.mjs pico|bit-hanko|seedsigner|goldfish [base url]
import { chromium } from "playwright-core";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";

const SIGNER = process.argv[2] ?? "pico";
const NAMES = { pico: "a Pico signer", "bit-hanko": "BitHanko on a phone", seedsigner: "SeedSigner on a Pico", goldfish: "a Goldfish signer" };
if (!NAMES[SIGNER]) throw new Error(`unknown signer: ${SIGNER}`);
const BASE = process.argv[3] ?? "http://localhost:8000/";
// The other signers are taller than the Pico or have a bar above them, and have to reach the SeedQR at the top
const SIZE = { width: 1440, height: SIGNER === "pico" ? 1200 : 1300 };
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: "out/raw", size: SIZE } });
const page = await context.newPage();
const videoStart = Date.now();
// CLIPS=1 hides the captions and notes where each step ends up on screen, for the short clips in the page's guide
const CLIPS = process.env.CLIPS === "1";
const signer = page.frameLocator("#signer");
const wait = ms => page.waitForTimeout(ms);

// Headless video has no pointer, so the page draws one, plus a caption bar
await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
  const style = document.createElement("style");
  style.textContent = `#wt-cursor { position:fixed; z-index:99999; left:0; top:0; width:22px; height:22px; margin:-11px 0 0 -11px; border-radius:50%;
      background:#ffcc33cc; border:3px solid #1b1a17; pointer-events:none; transition:transform .12s; }
    #wt-cursor.down { transform:scale(.7); }
    #wt-caption { position:fixed; z-index:99998; left:50%; bottom:28px; transform:translateX(-50%); max-width:1100px; padding:16px 26px; border-radius:12px;
      background:#141310e8; color:#fff; font:600 26px/1.35 system-ui, sans-serif; text-align:center; pointer-events:none; }
    #wt-caption:empty { display:none; }`;
  document.head.append(style);
  document.body.append(Object.assign(document.createElement("div"), { id: "wt-cursor" }), Object.assign(document.createElement("div"), { id: "wt-caption" }));
}));

let pointer = { x: SIZE.width / 2, y: SIZE.height / 2 };
const showPointer = (x, y, down) => page.evaluate(([x, y, down]) => {
  const c = document.getElementById("wt-cursor");
  c.style.left = `${x}px`; c.style.top = `${y}px`; c.classList.toggle("down", down);
}, [x, y, down]);
async function moveTo(x, y, { steps = 25, down = false } = {}) {
  const from = pointer;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    pointer = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e };
    await page.mouse.move(pointer.x, pointer.y);
    await showPointer(pointer.x, pointer.y, down);
  }
}
async function clickAt(x, y) {
  await moveTo(x, y);
  await showPointer(x, y, true); await page.mouse.down(); await wait(120);
  await page.mouse.up(); await showPointer(x, y, false);
}
const caption = text => CLIPS ? null : page.evaluate(t => { document.getElementById("wt-caption").textContent = t; }, text);

const rect = selector => page.evaluate(s => {
  const b = document.querySelector(s).getBoundingClientRect();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}, selector);
const inSigner = selector => page.evaluate(s => {
  const frame = document.getElementById("signer"), f = frame.getBoundingClientRect(), b = frame.contentDocument.querySelector(s).getBoundingClientRect();
  return { x: f.x + b.x, y: f.y + b.y, w: b.width, h: b.height };
}, selector);
const center = r => [r.x + r.w / 2, r.y + r.h / 2];
const click = async r => clickAt(...center(await r));
const key = async (k, pause = 1400) => { await click(inSigner(`.pad button[data-key="${k}"]`)); await wait(pause); };

const clips = [];
let clip = null;
async function grow(...selectors) {
  if (!clip) return;
  for (const s of selectors) {
    const r = await rect(s);
    clip.box = clip.box ? {
      x0: Math.min(clip.box.x0, r.x), y0: Math.min(clip.box.y0, r.y),
      x1: Math.max(clip.box.x1, r.x + r.w), y1: Math.max(clip.box.y1, r.y + r.h),
    } : { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h };
  }
}
async function beginClip(name, ...selectors) {
  clip = { name, start: (Date.now() - videoStart) / 1000 };
  await grow(...selectors);
}
async function endClip(...selectors) {
  await grow(...selectors);
  const { x0, y0, x1, y1 } = clip.box, pad = 12;
  const x = Math.max(0, Math.floor(x0 - pad)), y = Math.max(0, Math.floor(y0 - pad));
  const w = Math.min(SIZE.width, Math.ceil(x1 + pad)) - x, h = Math.min(SIZE.height, Math.ceil(y1 + pad)) - y;
  clips.push({ name: clip.name, start: clip.start, end: (Date.now() - videoStart) / 1000, crop: { x, y, w: w - w % 2, h: h - h % 2 } });
  clip = null;
}

// SeedSigner's joystick press, by far the most used of its keys
const press = async (pause = 2200) => { await click(inSigner('button[data-gp="26"]')); await wait(pause); };
// A point on Goldfish's 240x320 touch screen
const lcdPoint = async (x, y) => { const l = await inSigner("#lcd"); return [l.x + x * l.w / 240, l.y + y * l.h / 320]; };
const tapLcd = async (x, y, pause = 2000) => { await clickAt(...await lcdPoint(x, y)); await wait(pause); };
async function slideToSign() {
  const [x, y] = await lcdPoint(30, 249), [end] = await lcdPoint(225, 249);
  await moveTo(x, y);
  await showPointer(x, y, true); await page.mouse.down();
  await moveTo(end, y, { down: true });
  await wait(200); await page.mouse.up(); await showPointer(end, y, false);
}

// Drags from the Pico's frame, away from its buttons, or from the bar above the others
async function dragSignerBy(dx, dy) {
  const d = SIGNER === "pico" ? await inSigner(".device") : await rect("#phone-bar");
  const x = SIGNER === "pico" ? d.x + d.w * .7 : d.x + d.w / 2, y = SIGNER === "pico" ? d.y + 15 : d.y + d.h / 2;
  await moveTo(x, y);
  await showPointer(x, y, true); await page.mouse.down();
  await moveTo(x + dx, y + dy, { steps: 45, down: true });
  await page.mouse.up(); await showPointer(x + dx, y + dy, false);
}
async function aimSignerAt(selector) {
  const [tx, ty] = center(await rect("#beam-target")), [qx, qy] = center(await rect(selector));
  await dragSignerBy(qx - tx, qy - ty);
}
async function moveSignerTo(x, y) {
  const h = await rect("#hww-window");
  await dragSignerBy(x - h.x, y - h.y);
}
async function tapPhone(locator, pause = 1500) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  await clickAt(b.x + b.width / 2, b.y + b.height / 2);
  await wait(pause);
}

await page.goto(`${BASE}?signer=${SIGNER}`);
await { pico: signer.locator(".device canvas"), "bit-hanko": signer.getByText("Scan your backup QR"), seedsigner: signer.locator("#screen"), goldfish: signer.locator("#lcd") }[SIGNER].waitFor();
if (SIGNER === "seedsigner") await page.waitForFunction(() => document.getElementById("signer").contentWindow.seedsigner?.screen === "MainMenuView", null, { timeout: 30000 });
await page.waitForFunction(() => /[1-9]/.test(document.getElementById("wallet-balance")?.textContent ?? ""), null, { timeout: 30000 });
await caption(`A test-network trial: a watch-only wallet and ${NAMES[SIGNER]}, linked only by QR codes`);
await wait(3500);
await page.evaluate(() => scrollTo({ top: 300, behavior: "smooth" }));
await wait(1500);

await beginClip("seed");
if (SIGNER === "pico") {
  await caption("1. On the signer, choose “Scan SeedQR”");
  await wait(1500);
  await key(4, 800);
} else if (SIGNER === "seedsigner") {
  await caption("1. On SeedSigner, choose “Scan”");
  await wait(1000);
  await press(1200);
} else if (SIGNER === "goldfish") {
  await caption("1. On Goldfish, tap “Scan”");
  await wait(1000);
  await tapLcd(120, 257, 800);
} else {
  await caption("1. In BitHanko, tap “Scan your backup QR”");
  await wait(1000);
  await tapPhone(signer.getByText("Scan your backup QR"), 800);
}
await caption(`Move the ${SIGNER === "bit-hanko" ? "phone" : "signer"} so its camera sees the public test SeedQR`);
await aimSignerAt("#seed-qr");
await wait(2500);
if (SIGNER === "bit-hanko") {
  await caption("Compare the fingerprint, then open the wallet");
  await tapPhone(signer.getByText("Open the wallet"));
} else if (SIGNER === "seedsigner") {
  await caption("Compare the fingerprint, then choose “Done”");
  await press(1500);
}
await caption("The key is loaded on the signer. The wallet only knows the public side");
await wait(SIGNER === "pico" ? 2000 : 1000);
await endClip("#hww-window", "#seed-qr");
if (SIGNER === "bit-hanko") await moveSignerTo(780, 380);
await wait(SIGNER === "pico" ? 1500 : 2500);

await caption("2. In the wallet, create the transaction");
await beginClip("create", "#wallet-laptop");
await click(rect('[data-wallet-section="send"]')); await wait(1500);
await click(rect("#create")); await wait(2500);
const hasChange = await page.locator("#tx-diagram").getByText("Change").count() > 0;
await click(rect("#finalize")); await wait(1000);
await click(rect("#show-qr")); await wait(1500);
await caption("The unsigned transaction (PSBT) becomes an animated QR");
await wait(1500);
await endClip();
await wait(1500);

await beginClip("sign");
if (SIGNER === "pico") {
  await caption("3. Choose “Scan PSBT” and point the signer at the QR");
  await key(4, 800);
  await aimSignerAt("#qr");
  await wait(3500);
  await caption("Check the amount, the fee, the recipient and the change on the signer’s own screen");
  for (let i = 0; i < (hasChange ? 3 : 2); i++) await key(4, 2600);
  await caption("Approve with SIGN");
  await key(3, 1000); await key(4, 2500);
} else if (SIGNER === "seedsigner") {
  await caption("3. Choose “Scan transaction” and point the signer at the QR");
  await press(1000);
  await aimSignerAt("#qr");
  await page.waitForFunction(() => document.getElementById("signer").contentWindow.seedsigner.screen === "PSBTOverviewView", null, { timeout: 20000 });
  await wait(2000);
  await caption("Check the amount, the fee, the recipient and the change on the signer’s own screen");
  for (let i = 0; i < 4; i++) await press(2400);
  await caption("Approve the transaction");
  await press(3000);
} else if (SIGNER === "goldfish") {
  await caption("3. Tap “Scan QR” and point the signer at the QR");
  await tapLcd(120, 262, 800);
  await aimSignerAt("#qr");
  await page.waitForFunction(() => document.getElementById("phone-bar-label").textContent === "Drag here to move", null, { timeout: 20000 });
  await wait(2000);
  await caption("Check the amount, the fee, the recipient and the change on the signer’s own screen");
  for (let i = 0; i < (hasChange ? 3 : 2); i++) await tapLcd(120, 270, 2400);
  await caption("Slide to sign");
  await slideToSign(); await wait(1500);
} else {
  await caption("3. Tap “Sign a transaction” and point the phone at the QR");
  await tapPhone(signer.getByText("Sign a transaction"), 800);
  await aimSignerAt("#qr");
  await wait(3000);
  await moveSignerTo(780, 380); await wait(500);
  await caption("Check the amount, the fee, the recipient and the change on the phone");
  const h = await rect("#hww-window");
  await moveTo(h.x + h.w / 2, h.y + 500);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 120); await wait(350); }
  await caption("Tick each output after checking it, then sign");
  for (const box of await signer.locator(".check input").all()) await tapPhone(box, 600);
  await tapPhone(signer.getByRole("button", { name: "Sign transaction" }), 1200);
  await tapPhone(signer.locator("#confirm-sign"), 2000);
}
await caption("The signer shows the signed transaction as a QR");
await wait(2000);
await endClip("#hww-window", "#qr");
await wait(500);

await caption("4. Scan the signed QR with the wallet camera");
await beginClip("return");
const openScan = async () => { await click(rect("#close-qr")); await wait(800); await click(rect("#open-signed-scan")); };
if (SIGNER !== "bit-hanko") {
  await dragSignerBy(420, 0); await wait(600);
  await openScan(); await wait(1500);
  const [lx, ly] = center(await inSigner({ pico: ".device canvas", seedsigner: "#screen", goldfish: "#lcd" }[SIGNER])), [cx, cy] = center(await rect("#wallet-camera-frame"));
  await dragSignerBy(cx - lx, cy - ly);
} else {
  await wait(1000);
  await openScan();
}
await page.waitForFunction(() => !document.getElementById("signed-result").hidden, null, { timeout: 30000 });
await caption("The wallet received the signed transaction, ready to broadcast");
await wait(2500);
await endClip(...SIGNER === "bit-hanko" ? ["#wallet-laptop"] : ["#hww-window", "#wallet-camera-frame"]);
await wait(500);

await caption("Only QR codes crossed the air gap. Try it yourself on this page");
await wait(4000);

const video = page.video();
await context.close();
await browser.close();
mkdirSync("out", { recursive: true });
renameSync(await video.path(), `out/walkthrough-${SIGNER}${CLIPS ? "-clips" : ""}.webm`);
if (CLIPS) writeFileSync(`out/clips-${SIGNER}.json`, JSON.stringify(clips, null, 1));
