import { useSyncExternalStore } from "react";
import type { Line } from "./shapes";

// Only in memory, so closing the app forgets it all. Nothing is ever stored.
// Every game is a run: three lives, and it gets harder. A flawless go wins a life back, or a bonus if you have them all.

export const allLives = 3;
export type Game = "cut" | "timeline" | "roadtrip" | "ducks";

/** What you've done this round. `off` is how many years out the last one was. */
type Turn = { line?: Line; placed?: boolean[]; off?: number; order?: string[]; checked?: boolean };
/** `lives` and `score` are from the start of the round, and `best` from the start of the run. */
export type Run = { id: number; round: number; level: number; lives: number; score: number; best: number; turn: Turn };
type State = { muted: boolean; runs: Record<Game, Run> };

const fresh = (best = 0): Run => ({ id: Math.random(), round: 0, level: 0, lives: allLives, score: 0, best, turn: {} });
let state: State | undefined;
const read = () => (state ??= { muted: false, runs: { cut: fresh(), timeline: fresh(), roadtrip: fresh(), ducks: fresh() } });

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  localStorage.removeItem("games"); // Left by an earlier version, which did store it.
  return () => void listeners.delete(listener);
}
function write(news: Partial<State>) {
  state = { ...read(), ...news };
  listeners.forEach((listener) => listener());
}
const writeRun = (game: Game, run: Run) => write({ runs: { ...read().runs, [game]: run } });

/** Nothing until the page is on a device, because runs are random. */
export const useGames = () => useSyncExternalStore(subscribe, read, () => undefined);
export const isMuted = () => read().muted;
export const mute = (muted: boolean) => write({ muted });

export const take = (game: Game, turn: Turn) => writeRun(game, { ...read().runs[game], turn });

/** How the round leaves you. */
export function settle({ lives, score }: Run, lost: number, gained: number, flawless: boolean, bonus: number) {
  const left = lives - lost;
  const wonLife = flawless && left < allLives;
  return { lives: left + (wonLife ? 1 : 0), score: score + gained + (flawless && !wonLife ? bonus : 0), wonLife };
}

/** The next round, or a new run if you're out of lives. */
export function next(game: Game, { lives, score }: { lives: number; score: number }, harder = true) {
  const { id, round, level, best } = read().runs[game];
  writeRun(game, lives > 0 ? { id, round: round + 1, level: level + (harder ? 1 : 0), lives, score, best, turn: {} } : fresh(Math.max(best, score)));
}

export function ending({ best }: Run, score: number, lost: string) {
  if (!best) return lost;
  return score > best ? "New best!" : score === best ? "Level with your best" : `${best - score} short of your best`;
}
