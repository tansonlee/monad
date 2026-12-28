import { dealRound, inOrder, timelineEvents, toPlace } from "../events";
import { roadtripEvents } from "../roadtrip/events";

const known = new Set(timelineEvents.map(({ name }) => name));
const events = [...timelineEvents, ...roadtripEvents.filter(({ name }) => !known.has(name))];
const stretches = [Infinity, Infinity, 120, 120, 80, 80, 60];

/** Six events from both of the other games, never already in order. */
export function dealDucks(seed: string, round: number) {
  const { hand, stretch } = dealRound(events, seed, round, toPlace, stretches);
  return { hand: inOrder(hand).every((event, i) => event === hand[i]) ? hand.toReversed() : hand, stretch };
}

/** The most ducks that are already in a row. So with one in the wrong place, only that one is wrong. */
export function inARow(order: string[], answer: string[]) {
  const places = order.map((name) => answer.indexOf(name));
  let [found, most] = [0, 0];
  for (let some = 1; some < 1 << order.length; some++) {
    const picked = places.filter((_, i) => some & (1 << i));
    if (picked.some((place, i) => i > 0 && place < picked[i - 1])) continue;
    const stay = places.filter((place, i) => some & (1 << i) && place === i).length; // If it's a tie, the ones that don't move.
    if (picked.length * 10 + stay > most) [found, most] = [some, picked.length * 10 + stay];
  }
  return places.map((_, i) => (found & (1 << i)) > 0);
}
