/* Optional background music bed, off until the visitor turns it on (or the guided tour starts).
   When site/site.json has no `music` block, HAS_MUSIC is false and the Music button stays hidden.
   The audio file is fetched only when first played. Web Audio controls gain so ducking works on iOS. */
import { create } from "zustand";
import { SITE } from "./site";

export const MUSIC = SITE.music ?? null;
export const HAS_MUSIC = !!MUSIC?.src;

const GAIN = { alone: 0.3, underVoice: 0.11 } as const;
const FADE_OUT_MS = 900;

class Bed {
  private el: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private wanted = false;
  private ducked = false;
  private muted = false;
  private holds = new Set<string>();
  private stopTimer: ReturnType<typeof setTimeout> | undefined;

  private ensure(): HTMLAudioElement | null {
    if (!MUSIC?.src) return null;
    if (this.el) return this.el;
    const el = new Audio();
    el.loop = true;
    el.preload = "auto";
    el.src = MUSIC.src;
    this.el = el;
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0;
        this.ctx.createMediaElementSource(el).connect(this.gain);
        this.gain.connect(this.ctx.destination);
      }
    } catch {
      this.ctx = null;
      this.gain = null;
    }
    return el;
  }

  private level(): number {
    return !this.wanted || this.muted ? 0 : this.ducked ? GAIN.underVoice : GAIN.alone;
  }

  private apply(): void {
    const t = this.level();
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(t, this.ctx.currentTime, 0.35);
    else if (this.el) this.el.volume = t;
  }

  private play(): void {
    if (!this.el || this.holds.size > 0) return;
    void this.ctx?.resume();
    this.el.play().catch(() => {});
  }

  start(): void {
    if (!HAS_MUSIC) return;
    clearTimeout(this.stopTimer);
    this.wanted = true;
    this.ensure();
    this.apply();
    this.play();
  }

  stop(): void {
    this.wanted = false;
    this.apply();
    clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => this.el?.pause(), FADE_OUT_MS);
  }

  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.apply();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.apply();
  }

  hold(reason: string, on: boolean): void {
    if (on) this.holds.add(reason);
    else this.holds.delete(reason);
    if (this.holds.size > 0) this.el?.pause();
    else if (this.wanted) this.play();
  }
}

export const bed = new Bed();

interface MusicState {
  on: boolean;
  presses: number;
  toggle: () => void;
  setOn: (on: boolean) => void;
}

export const useMusic = create<MusicState>((set, get) => ({
  on: false,
  presses: 0,
  toggle: () => {
    if (!HAS_MUSIC) return;
    set({ presses: get().presses + 1 });
    get().setOn(!get().on);
  },
  setOn: (on) => {
    if (!HAS_MUSIC || get().on === on) return;
    set({ on });
    if (on) bed.start();
    else bed.stop();
  },
}));

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => bed.hold("tab", document.hidden));
}
