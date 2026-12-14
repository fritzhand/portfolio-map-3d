#!/usr/bin/env node
/* Composite Flagship Film (16:9 + 9:16) and 3 Social Reels (9:16) from live WebGL clips,
   HTML/CSS editorial overlay cards, Kokoro-82M narration, and sidechain-ducked music (-14 LUFS).

   Usage: node scripts/promo/render.mjs
*/
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const ROOT = resolve(import.meta.dirname, "../..");
const SCRIPT = JSON.parse(readFileSync(join(import.meta.dirname, "script.json"), "utf8"));
const VOICE_MANIFEST = JSON.parse(readFileSync(join(import.meta.dirname, ".cache/voice-manifest.json"), "utf8"));
const VOICE_DIR = join(import.meta.dirname, ".cache/voice");
const CLIPS_DIR = join(import.meta.dirname, ".cache/clips");
const OVERLAY_DIR = join(import.meta.dirname, ".cache/overlays");
const WORK_DIR = join(import.meta.dirname, ".cache/work");
const PROMO_OUT = join(ROOT, "nexus/public/promo");
const REELS_OUT = join(ROOT, "out/reels");
const MUSIC_PATH = join(ROOT, SCRIPT.music);

const FPS = 30;
const VOICE_LEAD = 0.35;
const VOICE_TAIL = 0.55;
const XFADE = 0.35;

mkdirSync(OVERLAY_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });
mkdirSync(PROMO_OUT, { recursive: true });
mkdirSync(REELS_OUT, { recursive: true });

function esc(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function overlayHtml(beat, idx, total, fmtKey) {
  const isVert = fmtKey === "9x16";
  const isClosing = idx === total - 1;
  const w = isVert ? 1080 : 1920;
  const h = isVert ? 1920 : 1080;
  const pct = Math.round(((idx + 1) / total) * 100);
  // Social safe zone on 9:16: keep typography cleanly above bottom 260px and below top 190px
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${w}px; height: ${h}px; overflow: hidden;
    background: transparent;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Helvetica Neue", Arial, sans-serif;
    color: #f4f7fa;
  }
  .scrim-top {
    position: absolute; inset: 0 0 auto 0; height: ${isVert ? 340 : 180}px;
    background: linear-gradient(180deg, rgba(7, 11, 18, 0.72) 0%, rgba(7, 11, 18, 0) 100%);
  }
  .scrim-bottom {
    position: absolute; inset: auto 0 0 0; height: ${isVert ? (isClosing ? 1100 : 760) : (isClosing ? 640 : 440)}px;
    background: linear-gradient(0deg, rgba(7, 11, 18, ${isClosing ? 0.92 : 0.88}) 0%, rgba(7, 11, 18, ${isClosing ? 0.72 : 0.56}) 55%, rgba(7, 11, 18, 0) 100%);
  }
  .top-bar {
    position: absolute;
    top: ${isVert ? 168 : 44}px;
    left: ${isVert ? 68 : 76}px;
    right: ${isVert ? 68 : 76}px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand-pill {
    display: inline-flex; align-items: center; gap: 12px;
    padding: 10px 20px; border-radius: 999px;
    background: rgba(11, 17, 27, 0.72);
    border: 1px solid rgba(114, 214, 232, 0.35);
    backdrop-filter: blur(12px);
    font-size: ${isVert ? 24 : 20}px; font-weight: 700; letter-spacing: 0.08em;
    color: #e6f6fa;
  }
  .brand-dot {
    width: 12px; height: 12px; border-radius: 50%;
    background: #3ee6ff; box-shadow: 0 0 14px #3ee6ff;
  }
  .step-pill {
    padding: 8px 16px; border-radius: 999px;
    background: rgba(11, 17, 27, 0.68);
    border: 1px solid rgba(255, 255, 255, 0.16);
    font-size: ${isVert ? 22 : 18}px; font-weight: 600; color: #b9cad8;
    font-variant-numeric: tabular-nums;
  }
  .card {
    position: absolute;
    left: ${isVert ? 68 : 76}px;
    right: ${isVert ? 128 : 76}px;
    bottom: ${isVert ? 275 : 74}px;
    max-width: ${isVert ? 884 : 1220}px;
  }
  .eyebrow {
    display: inline-block;
    padding: 7px 16px;
    margin-bottom: ${isVert ? 22 : 16}px;
    border-radius: 999px;
    background: rgba(12, 122, 140, 0.28);
    border: 1px solid rgba(62, 230, 255, 0.55);
    color: #7eeeff;
    font-size: ${isVert ? 24 : 18}px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  h1 {
    font-size: ${isVert ? (isClosing ? 76 : 66) : (isClosing ? 74 : 60)}px;
    line-height: 1.08;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #ffffff;
    text-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
  }
  .sub {
    margin-top: ${isVert ? 22 : 14}px;
    font-size: ${isVert ? 31 : 25}px;
    line-height: 1.38;
    font-weight: 500;
    color: #d2e0ec;
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.6);
  }
  .disclosure {
    margin-top: 20px;
    font-size: ${isVert ? 20 : 16}px;
    color: #93a8ba;
    letter-spacing: 0.02em;
  }
  .progress {
    position: absolute;
    left: ${isVert ? 68 : 76}px;
    right: ${isVert ? 68 : 76}px;
    bottom: ${isVert ? 220 : 34}px;
    height: 5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    overflow: hidden;
  }
  .progress > span {
    display: block;
    width: ${pct}%;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #3ee6ff, #ff3a61);
  }
</style>
</head>
<body>
  <div class="scrim-bottom"></div>
  <div class="card">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:${isVert ? 20 : 14}px;"><div class="eyebrow" style="margin-bottom:0;">${esc(beat.eyebrow)}</div><div class="step-pill">${idx + 1} / ${total}</div></div>
    <h1>${esc(beat.headline)}</h1>
    <p class="sub">${esc(beat.sub)}</p>
    ${isClosing ? '<p class="disclosure">AI-generated narration (Kokoro-82M) · MIT open-source framework</p>' : ""}
  </div>
  <div class="progress"><span></span></div>
</body>
</html>`;
}

async function renderOverlays(browser, prodId, prod, fmtKey) {
  const isVert = fmtKey === "9x16";
  const ctx = await browser.newContext({ viewport: { width: isVert ? 1080 : 1920, height: isVert ? 1920 : 1080 } });
  const page = await ctx.newPage();
  const paths = [];
  for (let i = 0; i < prod.beats.length; i++) {
    const beat = prod.beats[i];
    const pngPath = join(OVERLAY_DIR, `${prodId}-${beat.id}-${fmtKey}.png`);
    await page.setContent(overlayHtml(beat, i, prod.beats.length, fmtKey), { waitUntil: "load" });
    await page.screenshot({ path: pngPath, omitBackground: true });
    paths.push(pngPath);
  }
  await ctx.close();
  return paths;
}

function probeDuration(filePath) {
  return Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", filePath], {
      encoding: "utf8",
    }).trim(),
  );
}

function buildAudio(prodId, beats, beatDurations, totalDur) {
  const outAudio = join(WORK_DIR, `${prodId}-mix.m4a`);
  const args = ["-y", "-v", "error", "-stream_loop", "-1", "-i", MUSIC_PATH];
  const cues = [];
  let cursor = 0;
  beats.forEach((beat, idx) => {
    const startAt = idx === 0 ? VOICE_LEAD : cursor - XFADE + VOICE_LEAD;
    cues.push({ beat, at: Math.max(0.2, startAt) });
    args.push("-i", join(VOICE_DIR, `${beat.id}.wav`));
    cursor = idx === 0 ? beatDurations[idx] : cursor - XFADE + beatDurations[idx];
  });

  const D = totalDur.toFixed(3);
  const fadeOutStart = Math.max(0.5, totalDur - 2.2).toFixed(3);
  const fmt = "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo";
  const parts = [
    // Music bed: warm EQ dip at 2.5 kHz so speech pops cleanly, smooth fade in/out
    `[0:a]${fmt},atrim=0:${D},asetpts=PTS-STARTPTS,equalizer=f=2500:t=q:w=1.2:g=-4.5,highshelf=f=7500:g=-2.5,volume=-15dB,afade=t=in:st=0:d=1.0,afade=t=out:st=${fadeOutStart}:d=2.2[m]`,
    ...cues.map((c, i) => `[${i + 1}:a]${fmt},adelay=${Math.round(c.at * 1000)}:all=1[v${i}]`),
    `${cues.map((_, i) => `[v${i}]`).join("")}amix=inputs=${cues.length}:normalize=0,apad=whole_dur=${D},asplit=2[vox_sc][vox_mix]`,
    `[m][vox_sc]sidechaincompress=threshold=0.025:ratio=5:attack=40:release=320:makeup=1[m_duck]`,
    `[m_duck][vox_mix]amix=inputs=2:normalize=0,atrim=0:${D},loudnorm=I=-14:TP=-1.5:LRA=9[out]`,
  ];

  args.push("-filter_complex", parts.join(";"), "-map", "[out]", "-c:a", "aac", "-b:a", "192k", outAudio);
  execFileSync("ffmpeg", args, { stdio: ["ignore", "pipe", "inherit"] });
  return outAudio;
}

function buildVideo(prodId, prod, fmtKey, overlayPaths, outMp4, outCover) {
  const beats = prod.beats;
  const beatDurations = beats.map((b, i) => {
    const vSec = VOICE_MANIFEST.takes[b.id]?.seconds || 4.0;
    const minExtra = i === beats.length - 1 ? 1.1 : VOICE_TAIL;
    return Math.round((VOICE_LEAD + vSec + minExtra) * 100) / 100;
  });

  // 1. Render each beat segment (looping clip if needed, compositing overlay PNG with smooth fade-in)
  const segPaths = [];
  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const dur = beatDurations[i];
    const clipPath = join(CLIPS_DIR, `${beat.clip}-${fmtKey}.mp4`);
    const segPath = join(WORK_DIR, `${prodId}-${fmtKey}-seg-${i}.mp4`);
    const clipDur = probeDuration(clipPath);
    const loopArgs = clipDur < dur ? ["-stream_loop", "-1"] : [];
    const filter = [
      `[0:v]trim=0:${dur.toFixed(3)},setpts=PTS-STARTPTS,fps=${FPS}[bg]`,
      `[1:v]format=rgba,fade=t=in:st=0:d=0.35:alpha=1,fade=t=out:st=${Math.max(0.4, dur - 0.3).toFixed(3)}:d=0.3:alpha=1[ov]`,
      `[bg][ov]overlay=0:0:shortest=1,format=yuv420p[v]`,
    ].join(";");
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-v",
        "error",
        ...loopArgs,
        "-i",
        clipPath,
        "-loop",
        "1",
        "-t",
        dur.toFixed(3),
        "-i",
        overlayPaths[i],
        "-filter_complex",
        filter,
        "-map",
        "[v]",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-r",
        String(FPS),
        segPath,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    segPaths.push(segPath);
  }

  // 2. Chain segments with smooth xfade transitions
  const totalDur = beatDurations.reduce((a, b) => a + b, 0) - XFADE * (beats.length - 1);
  const audioPath = buildAudio(prodId, beats, beatDurations, totalDur);

  const ffArgs = ["-y", "-v", "error"];
  for (const s of segPaths) ffArgs.push("-i", s);
  ffArgs.push("-i", audioPath);

  const xfadeFilters = [];
  let prev = "[0:v]";
  let offset = beatDurations[0] - XFADE;
  for (let i = 1; i < segPaths.length; i++) {
    const outTag = i === segPaths.length - 1 ? "[vout]" : `[vx${i}]`;
    xfadeFilters.push(`${prev}[${i}:v]xfade=transition=fade:duration=${XFADE}:offset=${offset.toFixed(3)}${outTag}`);
    prev = outTag;
    offset += beatDurations[i] - XFADE;
  }

  ffArgs.push(
    "-filter_complex",
    xfadeFilters.join(";"),
    "-map",
    "[vout]",
    "-map",
    `${segPaths.length}:a`,
    "-c:v",
    "libx264",
    "-profile:v",
    "high",
    "-level",
    "4.1",
    "-pix_fmt",
    "yuv420p",
    "-preset",
    "slow",
    "-crf",
    prodId === "flagship" ? "26" : "21",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    "-shortest",
    outMp4,
  );
  execFileSync("ffmpeg", ffArgs, { stdio: ["ignore", "pipe", "inherit"] });

  // 3. Extract crisp cover still ~1.8s in (after overlay fades in cleanly)
  execFileSync(
    "ffmpeg",
    ["-y", "-v", "error", "-ss", "1.8", "-i", outMp4, "-frames:v", "1", "-q:v", "2", outCover],
    { stdio: ["ignore", "pipe", "inherit"] },
  );

  const finalDur = Math.round(probeDuration(outMp4));
  console.log(`  rendered ${outMp4} (${finalDur}s)`);
  return finalDur;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const summary = {};
  try {
    for (const [prodId, prod] of Object.entries(SCRIPT.productions)) {
      for (const fmtKey of prod.formats) {
        console.log(`Rendering ${prodId} (${fmtKey})...`);
        const overlays = await renderOverlays(browser, prodId, prod, fmtKey);
        const outMp4 =
          prodId === "flagship"
            ? join(PROMO_OUT, `nexus-${fmtKey}.mp4`)
            : join(REELS_OUT, `${prodId}.mp4`);
        const outCover =
          prodId === "flagship"
            ? join(PROMO_OUT, `nexus-cover-${fmtKey}.jpg`)
            : join(REELS_OUT, `${prodId}-cover.jpg`);
        const dur = buildVideo(prodId, prod, fmtKey, overlays, outMp4, outCover);
        summary[`${prodId}:${fmtKey}`] = { mp4: outMp4, cover: outCover, seconds: dur };
      }
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(REELS_OUT, "render-summary.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log("Done rendering all productions:", JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
