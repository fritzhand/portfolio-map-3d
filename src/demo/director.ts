/* Imperative runner for the guided tour: steps, audio playback, and optional music ducking. */
import { HAS_MUSIC, bed, useMusic } from "../music";
import { StepPlayer } from "./player";
import { applyScene, restoreTourTheme } from "./scene";
import { CHAPTERS, STEPS, firstIndexOf, takeOf } from "./script";
import { useDemo } from "./state";
import type { ChapterId } from "./types";

export const player = new StepPlayer();
let token = 0;
let ran = false;
let giveBackMusic: (() => void) | null = null;

function takeMusic(): void {
  if (!HAS_MUSIC || giveBackMusic) return;
  const m = useMusic.getState();
  const { on: wasOn, presses } = m;
  if (!wasOn) m.setOn(true);
  bed.setMuted(useDemo.getState().muted);
  giveBackMusic = () => {
    const now = useMusic.getState();
    if (now.presses === presses && now.on !== wasOn) now.setOn(wasOn);
    bed.setDucked(false);
    bed.setMuted(false);
    bed.hold("tour", false);
    giveBackMusic = null;
  };
}

export function begin(chapter: ChapterId = CHAPTERS[0]?.id ?? "overview"): void {
  player.unlock();
  ran = true;
  takeMusic();
  goTo(firstIndexOf(chapter));
}

export function goTo(i: number): void {
  if (i >= STEPS.length) return finish();
  const index = Math.max(0, i);
  const step = STEPS[index];
  const mine = ++token;
  useDemo.setState({ stage: "run", index, paused: false, blocked: false });
  bed.setDucked(false);
  bed.hold("tour", false);
  applyScene(step.scene);
  player.play({
    step,
    take: takeOf(step),
    muted: useDemo.getState().muted,
    onEnd: () => {
      if (token === mine) goTo(index + 1);
    },
    onBlocked: () => {
      if (token !== mine) return;
      player.pause();
      bed.hold("tour", true);
      useDemo.setState({ paused: true, blocked: true });
    },
    onVoice: (speaking) => {
      if (token === mine) bed.setDucked(speaking);
    },
  });
  const nextStep = STEPS[index + 1];
  if (nextStep) player.preload(takeOf(nextStep));
}

export const next = (): void => goTo(useDemo.getState().index + 1);
export const previous = (): void => goTo(useDemo.getState().index - 1);

export function setPaused(paused: boolean): void {
  if (useDemo.getState().stage !== "run") return;
  if (paused) player.pause();
  else player.resume();
  bed.hold("tour", paused);
  useDemo.setState({ paused, blocked: paused ? useDemo.getState().blocked : false });
}

export const togglePause = (): void => setPaused(!useDemo.getState().paused);

export function toggleMute(): void {
  const muted = !useDemo.getState().muted;
  player.setMuted(muted);
  bed.setMuted(muted);
  useDemo.setState({ muted });
}

function finish(): void {
  token++;
  player.stop();
  giveBackMusic?.();
  restoreTourTheme();
  applyScene({});
  useDemo.setState({ stage: "end", paused: false, blocked: false });
}

export function dispose(): void {
  token++;
  player.stop();
  giveBackMusic?.();
  restoreTourTheme();
  if (ran) applyScene({});
  ran = false;
}
