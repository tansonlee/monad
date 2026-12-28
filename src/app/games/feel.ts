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

const sounds = {
  tick: () => note(900, 0, 0.03, 0.04, "triangle"),
  slice: () => note(2400, 0, 0.16, 0.05, "sawtooth", 200),
  /** Climbs as you get more in a row. */
  good: (step: number) => [0, 2].forEach((more, i) => note(up(step + more), i * 0.08, 0.3)),
  great: () => [0, 2, 3, 5, 7].forEach((step, i) => note(up(step), i * 0.07, 0.45)),
  bad: () => note(200, 0, 0.35, 0.12, "triangle", 80),
};
const buzzes = { tick: 4, slice: 15, good: 20, great: [20, 40, 20, 40, 40], bad: [60, 40, 60] };

export function feel(kind: keyof typeof sounds, step = 0) {
  navigator.vibrate?.(buzzes[kind]); // Not on iPhones, which don't allow it.
  if (getSaved().muted) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    sounds[kind](step);
  } catch {} // A game without sound is still a game.
}
