#!/usr/bin/env node
/* Capture crisp 30fps live WebGL footage from the built Nexus + Example World
   using headless Chromium (Metal GPU on macOS, SwiftShader fallback) piped directly to FFmpeg.

   Usage: node scripts/promo/capture-live.mjs [--format 16x9|9x16|all] [--force]
*/
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const ROOT = resolve(import.meta.dirname, "../..");
const NEXUS_DIST = join(ROOT, "nexus/dist");
const EXAMPLE_DIST = join(ROOT, "dist");
const CLIPS_DIR = join(import.meta.dirname, ".cache/clips");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
};

function startServer() {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let baseDir = NEXUS_DIST;
      let rel = urlPath;
      if (urlPath === "/example" || urlPath.startsWith("/example/")) {
        baseDir = EXAMPLE_DIST;
        rel = urlPath.replace(/^\/example\/?/, "/");
      }
      let filePath = join(baseDir, rel === "/" ? "index.html" : rel);
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = join(baseDir, "index.html");
      }
      const ext = extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(readFileSync(filePath));
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolveServer({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

const FORMATS = {
  "16x9": { width: 1920, height: 1080, vpWidth: 1280, vpHeight: 720, dpr: 1.5, isMobile: false },
  "9x16": { width: 1080, height: 1920, vpWidth: 540, vpHeight: 960, dpr: 2, isMobile: true },
};

const FPS = 30;

async function recordFrames(page, outPath, seconds, width, height, stepFn) {
  const totalFrames = Math.round(seconds * FPS);
  const cdp = await page.context().newCDPSession(page);
  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "image2pipe",
      "-vcodec",
      "mjpeg",
      "-framerate",
      String(FPS),
      "-i",
      "-",
      "-vf",
      `scale=${width}:${height}:flags=lanczos,format=yuv420p`,
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "17",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );

  let ffErr = null;
  ff.on("error", (e) => (ffErr = e));

  for (let i = 0; i < totalFrames; i++) {
    const t = i / FPS;
    if (stepFn) await stepFn(i, t, totalFrames);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
    const buf = Buffer.from(data, "base64");
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once("drain", r));
    }
    // Small yield so rAF animations advance smoothly on every frame
    await page.waitForTimeout(14);
  }
  ff.stdin.end();
  await new Promise((res, rej) => {
    ff.on("close", (code) => (code === 0 && !ffErr ? res() : rej(ffErr || new Error(`ffmpeg exit ${code}`))));
  });
  await cdp.detach();
}

const SCENES = [
  {
    id: "nexus-universe",
    seconds: 10,
    async run(page, baseUrl, fmt) {
      await page.goto(`${baseUrl}/?world`, { waitUntil: "networkidle" });
      await page.waitForTimeout(2200);
      const cx = fmt.vpWidth / 2;
      const cy = fmt.vpHeight / 2;
      return async (i, t) => {
        if (i === 18) {
          await page.mouse.move(cx - 120, cy);
          await page.mouse.down();
        }
        if (i > 18 && i < 120) {
          await page.mouse.move(cx - 120 + (i - 18) * 2.2, cy + Math.sin(t) * 14);
        }
        if (i === 120) {
          await page.mouse.up();
        }
        if (i === 145) {
          // Click Example Collective in list or zoom gently
          const btn = page.locator("button", { hasText: /Example Collective/i }).first();
          if (await btn.count()) await btn.click().catch(() => {});
        }
      };
    },
  },
  {
    id: "dark-globe",
    seconds: 11,
    async run(page, baseUrl, fmt) {
      await page.goto(`${baseUrl}/example/?theme=dark`, { waitUntil: "networkidle" });
      await page.waitForTimeout(2400);
      const cx = fmt.vpWidth / 2;
      const cy = fmt.vpHeight / 2;
      return async (i) => {
        if (i === 25) {
          await page.mouse.move(cx - 80, cy);
          await page.mouse.down();
        }
        if (i > 25 && i < 110) {
          await page.mouse.move(cx - 80 + (i - 25) * 2.0, cy - (i - 25) * 0.25);
        }
        if (i === 110) await page.mouse.up();
        if (i === 130) {
          // Focus Signalforge to showcase glowing teal partnership arcs & detail sheet!
          await page.goto(`${baseUrl}/example/?theme=dark&company=signalforge`, { waitUntil: "domcontentloaded" });
        }
      };
    },
  },
  {
    id: "campus-walk",
    seconds: 11,
    async run(page, baseUrl) {
      await page.goto(`${baseUrl}/example/?view=walk&theme=light`, { waitUntil: "networkidle" });
      await page.waitForTimeout(2800);
      // Dismiss walk intro button if shown
      const startBtn = page.locator("button", { hasText: /Start walking|Explore|Enter/i }).first();
      if (await startBtn.count()) {
        await startBtn.click().catch(() => {});
        await page.waitForTimeout(400);
      }
      return async (i) => {
        if (i === 10) await page.keyboard.down("KeyW");
        if (i === 85) await page.keyboard.down("KeyD");
        if (i === 135) await page.keyboard.up("KeyD");
        if (i === 190) await page.keyboard.down("KeyA");
        if (i === 230) await page.keyboard.up("KeyA");
        if (i === 305) await page.keyboard.up("KeyW");
      };
    },
  },
  {
    id: "directory-menu",
    seconds: 10,
    async run(page, baseUrl) {
      await page.goto(`${baseUrl}/example/?view=list&theme=dark`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1600);
      return async (i) => {
        if (i > 15 && i < 110 && i % 3 === 0) {
          await page.mouse.wheel(0, 26);
        }
        if (i === 130) {
          const menuBtn = page.locator("button.menu-pill").first();
          if (await menuBtn.count()) await menuBtn.click().catch(() => {});
        }
        if (i === 235) {
          const closeBtn = page.locator("button.smenu-close").first();
          if (await closeBtn.count()) await closeBtn.click().catch(() => {});
        }
      };
    },
  },
  {
    id: "provider-finder",
    seconds: 9,
    async run(page, baseUrl) {
      await page.goto(`${baseUrl}/example/?theme=dark`, { waitUntil: "networkidle" });
      await page.waitForTimeout(2000);
      // Open Finder via Menu pill (works on both desktop and mobile)
      const finderTop = page.locator('[data-tour="finder"]:visible').first();
      if (await finderTop.count()) {
        await finderTop.click().catch(() => {});
      } else {
        const menu = page.locator("button.menu-pill").first();
        if (await menu.count()) {
          await menu.click().catch(() => {});
          await page.waitForTimeout(350);
          const f = page.locator('.smenu [data-tour="finder"]').first();
          if (await f.count()) await f.click().catch(() => {});
        }
      }
      await page.waitForTimeout(600);
      return async (i) => {
        if (i === 40) {
          const sel = page.locator(".panel-finder select").first();
          if (await sel.count()) await sel.selectOption("ai-automation").catch(() => {});
        }
        if (i === 145) {
          const sel = page.locator(".panel-finder select").first();
          if (await sel.count()) await sel.selectOption("energy-sustainability").catch(() => {});
        }
      };
    },
  },
  {
    id: "nexus-landing",
    seconds: 10,
    async run(page, baseUrl) {
      await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(2000);
      return async (i) => {
        if (i > 15 && i < 275 && i % 2 === 0) {
          await page.mouse.wheel(0, 22);
        }
      };
    },
  },
];

async function main() {
  const args = process.argv.slice(2);
  let wantFormat = "all";
  let force = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--format" && args[i + 1]) wantFormat = args[++i];
    if (args[i] === "--force") force = true;
  }

  mkdirSync(CLIPS_DIR, { recursive: true });
  const { server, baseUrl } = await startServer();
  const browser = await chromium.launch({
    headless: true,
    args: ["--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=metal", "--enable-webgl"],
  });

  try {
    const fmts = wantFormat === "all" ? Object.entries(FORMATS) : [[wantFormat, FORMATS[wantFormat]]];
    for (const [fmtKey, fmt] of fmts) {
      const ctx = await browser.newContext({
        viewport: { width: fmt.vpWidth, height: fmt.vpHeight },
        deviceScaleFactor: fmt.dpr,
        isMobile: fmt.isMobile,
        hasTouch: fmt.isMobile,
        colorScheme: "dark",
      });
      for (const scene of SCENES) {
        const outPath = join(CLIPS_DIR, `${scene.id}-${fmtKey}.mp4`);
        if (!force && existsSync(outPath)) {
          console.log(`  cached ${scene.id}-${fmtKey}.mp4`);
          continue;
        }
        const page = await ctx.newPage();
        process.stdout.write(`  capturing ${scene.id} (${fmtKey}, ${scene.seconds}s @ ${FPS}fps)... `);
        const t0 = Date.now();
        const stepFn = await scene.run(page, baseUrl, fmt);
        await recordFrames(page, outPath, scene.seconds, fmt.width, fmt.height, stepFn);
        await page.close();
        console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log("All live WebGL clips captured.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
