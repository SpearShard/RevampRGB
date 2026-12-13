import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const BASE_URL = process.env.RGB_SITE_URL || "https://revamp-rgb.vercel.app";
const OUT_DIR = path.resolve("public/admin/reference");
const PORT = 9223;

function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("No Chrome or Edge executable found.");
}

async function waitForDebugger(port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Timed out waiting for CDP debugger.");
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJS(cdp, expr) {
  const res = await cdp.send("Runtime.evaluate", {
    expression: `(() => { ${expr} })()`,
    returnByValue: true,
    awaitPromise: true,
  });
  return res?.result?.value;
}

async function waitUntil(cdp, expr, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await evalJS(cdp, expr);
    if (val) return val;
    await sleep(250);
  }
  return null;
}

async function saveShot(cdp, filename) {
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
  });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  console.log("Saved", outPath);
}

async function main() {
  const browserPath = findBrowser();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "rgb-cdp-"));
  const proc = spawn(
    browserPath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    const wsUrl = await waitForDebugger(PORT);
    const cdp = new CDP(wsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const metadata = {};

    // 1. Desktop Directory (/project?category=interiors_design)
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await cdp.send("Page.navigate", { url: `${BASE_URL}/project?category=interiors_design` });
    await waitUntil(cdp, `return document.querySelectorAll("button").length > 3`);
    await sleep(1500);

    const hoverTarget = await evalJS(
      cdp,
      `
      const btns = Array.from(document.querySelectorAll("button"));
      const target = btns.find(b => /monks/i.test(b.textContent || "")) || btns.find(b => b.getBoundingClientRect().y > 300 && b.getBoundingClientRect().x < 600);
      if (!target) return null;
      const r = target.getBoundingClientRect();
      return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.5, text: target.textContent.trim() };
      `
    );

    if (hoverTarget) {
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: hoverTarget.x,
        y: hoverTarget.y,
      });
      await sleep(900);
    }

    metadata.desktopDirectory = await evalJS(
      cdp,
      `
      const buttons = Array.from(document.querySelectorAll("button")).filter(b => {
        const r = b.getBoundingClientRect();
        return r.width > 20 && r.height > 10 && r.y > 60 && r.y < 850;
      }).map(b => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent?.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      const imgs = Array.from(document.querySelectorAll("img")).filter(i => i.getBoundingClientRect().width > 80).map(i => {
        const r = i.getBoundingClientRect();
        return { alt: i.alt, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return { buttons: buttons.slice(0, 15), imgs, hovered: ${JSON.stringify(hoverTarget)} };
      `
    );
    await saveShot(cdp, "desktop-directory.png");

    // 2. Desktop Detail Top (/project/interiors_design/monks-of-method)
    await cdp.send("Page.navigate", {
      url: `${BASE_URL}/project/interiors_design/monks-of-method`,
    });
    await waitUntil(cdp, `const h1 = document.querySelector("h1"); return h1 && h1.getBoundingClientRect().height > 10 && !/DesignDesign/i.test(h1.textContent || "");`);
    await sleep(1800);

    metadata.desktopDetailTop = await evalJS(
      cdp,
      `
      const h1 = document.querySelector("h1");
      const h1r = h1 ? h1.getBoundingClientRect() : null;
      const imgs = Array.from(document.querySelectorAll("img")).filter(i => i.getBoundingClientRect().width > 120).slice(0, 3).map(i => {
        const r = i.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      const rightCard = Array.from(document.querySelectorAll("aside, div")).find(d => {
        const r = d.getBoundingClientRect();
        return r.left > 750 && r.width > 250 && r.width < 600 && r.height > 200 && d.textContent && d.textContent.length > 80;
      });
      const cardR = rightCard ? rightCard.getBoundingClientRect() : null;
      return {
        h1: h1 ? { text: h1.textContent?.trim(), x: Math.round(h1r.x), y: Math.round(h1r.y), w: Math.round(h1r.width), h: Math.round(h1r.height) } : null,
        imgs,
        card: cardR ? { x: Math.round(cardR.x), y: Math.round(cardR.y), w: Math.round(cardR.width), h: Math.round(cardR.height) } : null
      };
      `
    );
    await saveShot(cdp, "desktop-detail-top.png");

    // 3. Desktop Detail Video
    await evalJS(
      cdp,
      `
      const iframe = document.querySelector("iframe");
      if (iframe) iframe.scrollIntoView({ behavior: "instant", block: "center" });
      else window.scrollTo(0, document.body.scrollHeight * 0.65);
      `
    );
    await sleep(1000);
    metadata.desktopDetailVideo = await evalJS(
      cdp,
      `
      const iframe = document.querySelector("iframe");
      const ir = iframe ? iframe.getBoundingClientRect() : null;
      const imgs = Array.from(document.querySelectorAll("img")).filter(i => {
        const r = i.getBoundingClientRect();
        return r.width > 120 && r.bottom > 0 && r.top < 900;
      }).slice(0, 3).map(i => {
        const r = i.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      return {
        iframe: ir ? { x: Math.round(ir.x), y: Math.round(ir.y), w: Math.round(ir.width), h: Math.round(ir.height) } : null,
        imgs
      };
      `
    );
    await saveShot(cdp, "desktop-detail-video.png");

    // 4. Mobile Directory
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await cdp.send("Page.navigate", { url: `${BASE_URL}/project?category=interiors_design` });
    await waitUntil(cdp, `return document.querySelectorAll("button").length > 3`);
    await sleep(1200);
    await saveShot(cdp, "mobile-directory.png");

    // 5. Mobile Detail Top
    await cdp.send("Page.navigate", {
      url: `${BASE_URL}/project/interiors_design/monks-of-method`,
    });
    await waitUntil(cdp, `const h1 = document.querySelector("h1"); return h1 && h1.getBoundingClientRect().height > 10 && !/DesignDesign/i.test(h1.textContent || "");`);
    await sleep(1500);
    await saveShot(cdp, "mobile-detail-top.png");

    // 6. Mobile Detail Specs / Video
    await evalJS(
      cdp,
      `
      const iframe = document.querySelector("iframe");
      if (iframe) iframe.scrollIntoView({ behavior: "instant", block: "end" });
      else window.scrollTo(0, 750);
      `
    );
    await sleep(900);
    await saveShot(cdp, "mobile-detail-specs.png");

    fs.writeFileSync(
      path.join(OUT_DIR, "metadata.json"),
      JSON.stringify(metadata, null, 2)
    );
    console.log("Wrote metadata.json");
    cdp.close();
  } finally {
    proc.kill();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup lock
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
