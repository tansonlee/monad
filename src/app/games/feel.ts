import { getSaved } from "./saved";

// Sounds and buzzes. Made on the spot, so there are no files to load.

let audio: AudioContext | undefined;

function note(pitch: number, after: number, length: number, volume = 0.12, type: OscillatorType = "sine", to = pitch) {
  const [tone, gain, at] = [audio!.createOscillator(), audio!.createGain(), audio!.currentTime + after];
  tone.type = type;
  tone.frequency.setValueAtTime(pitch, at);
  tone.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  tone.connect(gain).connect(audio!.destination);
  tone.start(at);
  tone.stop(at + length);
}

const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const up = (step: number) => 440 * 2 ** (scale[Math.min(step, scale.length - 1)] / 12);

const sounds: Record<keyof typeof buzzes, (step: number) => void> = {
  tick: () => note(900, 0, 0.03, 0.04, "triangle"),
  snip: () => [3400, 2300].forEach((pitch, i) => note(pitch, i * 0.06, 0.05, 0.04, "square", pitch / 2)),
  /** A paper thump in a metal pan. */
  land: (step: number) => {
    note(210 - step * 30, 0, 0.2, 0.16, "triangle", 80);
    note(1250 + step * 180, 0, 0.35, 0.025);
  },
  /** Two short, nasal ones, higher as you get more right. */
  quack: (step: number) => [0, 0.11].forEach((after) => note(560 + step * 45, after, 0.09, 0.05, "sawtooth", 330 + step * 30)),
  plop: () => note(180, 0, 0.18, 0.16, "sine", 620),
  /** Climbs as you get more in a row. */
  good: (step: number) => [0, 2].forEach((more, i) => note(up(step + more), i * 0.08, 0.3)),
  great: () => [0, 2, 3, 5, 7].forEach((step, i) => note(up(step), i * 0.07, 0.45)),
  /** A rumble that climbs away, under a fanfare. */
  launch: () => {
    note(55, 0, 1.6, 0.14, "sawtooth", 420);
    sounds.great(0);
  },
  bad: () => note(200, 0, 0.35, 0.12, "triangle", 80),
};
const buzzes = { tick: 4, snip: 10, land: 25, quack: 15, plop: 40, good: 20, great: [20, 40, 20, 40, 40], launch: [30, 20, 30, 20, 200], bad: [60, 40, 60] };

export function feel(kind: keyof typeof buzzes, step = 0) {
  navigator.vibrate?.(buzzes[kind]); // Not on iPhones, which don't allow it.
  if (getSaved().muted) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    sounds[kind](step);
  } catch {} // A game without sound is still a game.
}
