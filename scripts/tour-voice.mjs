#!/usr/bin/env node
/* Synthesize spoken narration tracks for site/tour.json using Kokoro-82M (Apache-2.0) + FFmpeg.
   Only lines whose text, voice, or speed changed since the previous run are regenerated.

   Usage:
     npm run tour:voice
     node scripts/tour-voice.mjs --python /path/to/venv/bin/python --voice af_heart --speed 1.0 --force
*/
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const TOUR_PATH = join(ROOT, "site/tour.json");
const MANIFEST_PATH = join(ROOT, "site/tour-manifest.json");
const OUT_DIR = join(ROOT, "public/tour/voice");
const SPEAKER = join(ROOT, "scripts/tour-speak.py");

function parseArgs(argv) {
  const opts = {
    python: process.env.TOUR_VOICE_PYTHON || "python3",
    voice: "af_heart",
    speed: 1.0,
    lang: "a",
    force: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--python" && argv[i + 1]) opts.python = argv[++i];
    else if (a === "--voice" && argv[i + 1]) opts.voice = argv[++i];
    else if (a === "--speed" && argv[i + 1]) opts.speed = Number(argv[++i]);
    else if (a === "--lang" && argv[i + 1]) opts.lang = argv[++i];
    else if (a === "--force") opts.force = true;
  }
  return opts;
}

function hashLine(text, voice, speed, lang) {
  return createHash("sha256").update(`${voice}|${speed}|${lang}|${text}`).digest("hex").slice(0, 16);
}

function probeDuration(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", filePath],
    { encoding: "utf8" },
  ).trim();
  return Math.round(Number(out) * 100) / 100;
}

function main() {
  if (!existsSync(TOUR_PATH)) {
    console.error(`No site/tour.json found at ${TOUR_PATH}.`);
    process.exit(1);
  }
  const opts = parseArgs(process.argv.slice(2));
  const tour = JSON.parse(readFileSync(TOUR_PATH, "utf8"));
  const voiceCfg = typeof tour.voice === "object" && tour.voice ? tour.voice : null;
  const voice = voiceCfg?.voice || (typeof tour.voice === "string" ? tour.voice : opts.voice);
  const speed = Number(voiceCfg?.speed || tour.speed || opts.speed);
  const lang = tour.lang || opts.lang;

  mkdirSync(OUT_DIR, { recursive: true });
  const prev = existsSync(MANIFEST_PATH) ? JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) : { takes: {} };
  const nextTakes = {};
  let generated = 0;

  for (const step of tour.steps || []) {
    const line = (step.say || step.caption || "").trim();
    if (!line) continue;
    const hash = hashLine(line, voice, speed, lang);
    const mp3 = join(OUT_DIR, `${step.id}.mp3`);
    const cached = prev.takes?.[step.id];

    if (!opts.force && cached?.hash === hash && existsSync(mp3)) {
      nextTakes[step.id] = cached;
      continue;
    }

    const tmpWav = join(tmpdir(), `tour-${step.id}-${Date.now()}.wav`);
    try {
      process.stdout.write(`  speaking ${step.id} (${voice})... `);
      execFileSync(
        opts.python,
        [SPEAKER, "--text", line, "--out", tmpWav, "--voice", voice, "--speed", String(speed), "--lang", lang],
        { stdio: ["ignore", "pipe", "inherit"] },
      );
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-v",
          "error",
          "-i",
          tmpWav,
          "-af",
          "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100",
          "-c:a",
          "libmp3lame",
          "-b:a",
          "128k",
          mp3,
        ],
        { stdio: ["ignore", "pipe", "inherit"] },
      );
      const seconds = probeDuration(mp3);
      nextTakes[step.id] = { seconds, hash };
      generated++;
      console.log(`${seconds}s`);
    } finally {
      if (existsSync(tmpWav)) rmSync(tmpWav, { force: true });
    }
  }

  const manifest = {
    engine: "kokoro-82m",
    voice,
    speed,
    takes: nextTakes,
  };
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Tour manifest updated (${Object.keys(nextTakes).length} tracks, ${generated} generated).`);
}

main();
