#!/usr/bin/env node
/* Synthesize all Kokoro-82M narration lines for scripts/promo/script.json.
   Usage: node scripts/promo/voice.mjs [--python /path/to/python] [--force]
*/
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const SCRIPT_PATH = join(import.meta.dirname, "script.json");
const OUT_DIR = join(import.meta.dirname, ".cache/voice");
const MANIFEST_PATH = join(import.meta.dirname, ".cache/voice-manifest.json");
const SPEAKER = join(ROOT, "scripts/tour-speak.py");

let py = process.env.TOUR_VOICE_PYTHON || "python3";
let force = false;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === "--python" && process.argv[i + 1]) py = process.argv[++i];
  if (process.argv[i] === "--force") force = true;
}

const script = JSON.parse(readFileSync(SCRIPT_PATH, "utf8"));
const voice = script.voice?.voice || "af_heart";
const speed = Number(script.voice?.speed || 1.04);
mkdirSync(OUT_DIR, { recursive: true });
const prev = existsSync(MANIFEST_PATH) ? JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) : { takes: {} };
const takes = {};
let gen = 0;

for (const [prodId, prod] of Object.entries(script.productions)) {
  for (const beat of prod.beats) {
    const hash = createHash("sha256").update(`${voice}|${speed}|${beat.say}`).digest("hex").slice(0, 16);
    const wav = join(OUT_DIR, `${beat.id}.wav`);
    const cached = prev.takes?.[beat.id];
    if (!force && cached?.hash === hash && existsSync(wav)) {
      takes[beat.id] = cached;
      continue;
    }
    const raw = join(tmpdir(), `promo-${beat.id}-${Date.now()}.wav`);
    try {
      process.stdout.write(`  [${prodId}] speaking ${beat.id}... `);
      execFileSync(py, [SPEAKER, "--text", beat.say, "--out", raw, "--voice", voice, "--speed", String(speed)], {
        stdio: ["ignore", "pipe", "pipe"],
      });
      execFileSync(
        "ffmpeg",
        ["-y", "-v", "error", "-i", raw, "-af", "loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000", "-ac", "2", wav],
        { stdio: ["ignore", "pipe", "inherit"] },
      );
      const sec = Number(
        execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", wav], {
          encoding: "utf8",
        }).trim(),
      );
      takes[beat.id] = { seconds: Math.round(sec * 100) / 100, hash };
      gen++;
      console.log(`${takes[beat.id].seconds}s`);
    } finally {
      if (existsSync(raw)) rmSync(raw, { force: true });
    }
  }
}

writeFileSync(MANIFEST_PATH, JSON.stringify({ engine: "kokoro-82m", voice, speed, takes }, null, 2) + "\n");
console.log(`Promo voice manifest ready (${Object.keys(takes).length} takes, ${gen} synthesized).`);
