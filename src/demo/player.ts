/* Plays one step: narration audio when available, or a calm reading-pace clock otherwise. */
import { DWELL_S, readingMs, type Take } from "./script";
import type { TourStep } from "./types";

class Clock {
  private id: ReturnType<typeof setTimeout> | undefined;
  private left = 0;
  private at = 0;
  private fn: (() => void) | null = null;
  private running = false;

  start(ms: number, fn: () => void): void {
    this.cancel();
    this.left = ms;
    this.fn = fn;
    this.resume();
  }
  pause(): void {
    if (!this.running) return;
    clearTimeout(this.id);
    this.left -= performance.now() - this.at;
    this.running = false;
  }
  resume(): void {
    if (this.running || !this.fn) return;
    this.running = true;
    this.at = performance.now();
    this.id = setTimeout(() => {
      this.running = false;
      const fn = this.fn;
      this.fn = null;
      fn?.();
    }, Math.max(0, this.left));
  }
  cancel(): void {
    clearTimeout(this.id);
    this.fn = null;
    this.running = false;
  }
}

export interface PlayArgs {
  step: TourStep;
  take: Take | null;
  muted: boolean;
  onEnd: () => void;
  onBlocked: () => void;
  onVoice?: (speaking: boolean) => void;
}

export class StepPlayer {
  private audio: HTMLAudioElement | null = null;
  private warm: HTMLAudioElement | null = null;
  private voiceClock = new Clock();
  private dwell = new Clock();
  private pending = new Set<string>();
  private args: PlayArgs | null = null;
  private mode: "audio" | "clock" = "clock";
  private paused = false;

  unlock(): void {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = "auto";
    }
  }

  play(args: PlayArgs): void {
    this.stop();
    this.args = args;
    this.paused = false;
    this.pending = new Set(["voice"]);
    const a = this.audio;
    if (args.take && a) {
      this.mode = "audio";
      a.onplaying = () => args.onVoice?.(true);
      a.onpause = () => args.onVoice?.(false);
      a.onended = () => {
        args.onVoice?.(false);
        this.settle("voice");
      };
      a.onerror = () => this.readInstead();
      a.muted = args.muted;
      a.src = args.take.url;
      a.play().catch((e: unknown) => {
        if ((e as { name?: string })?.name === "NotAllowedError") args.onBlocked();
        else this.readInstead();
      });
    } else {
      this.readInstead();
    }
  }

  private readInstead(): void {
    if (!this.args || !this.pending.has("voice")) return;
    this.mode = "clock";
    this.voiceClock.start(readingMs(this.args.step.say), () => this.settle("voice"));
    if (this.paused) this.voiceClock.pause();
  }

  settle(token: string): void {
    if (!this.args) return;
    this.pending.delete(token);
    if (this.pending.size > 0) return;
    const done = this.args.onEnd;
    this.dwell.start(DWELL_S * 1000, () => done());
    if (this.paused) this.dwell.pause();
  }

  pause(): void {
    this.paused = true;
    this.audio?.pause();
    this.voiceClock.pause();
    this.dwell.pause();
  }

  resume(): void {
    this.paused = false;
    if (this.mode === "audio" && this.pending.has("voice") && this.audio?.src) {
      this.audio.play().catch((e: unknown) => {
        if ((e as { name?: string })?.name === "NotAllowedError") this.args?.onBlocked();
      });
    }
    this.voiceClock.resume();
    this.dwell.resume();
  }

  setMuted(muted: boolean): void {
    if (this.audio) this.audio.muted = muted;
  }

  preload(take: Take | null): void {
    if (!take) return;
    this.warm = new Audio();
    this.warm.preload = "auto";
    this.warm.src = take.url;
  }

  stop(): void {
    this.args = null;
    this.pending.clear();
    this.voiceClock.cancel();
    this.dwell.cancel();
    if (this.audio) {
      this.audio.onplaying = null;
      this.audio.onpause = null;
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
    }
  }
}
