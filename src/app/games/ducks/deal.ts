import { dealFor, dealPractice, type Event, inOrder, timelineEvents, toPlace } from "../events";
import { roadtripEvents } from "../roadtrip/events";

/** Six events from both of the other games, never already in order. */
function deal(events: Event[], seed: string) {
  const hand = dealPractice(events, `ducks ${seed}`).slice(0, toPlace);
  return inOrder(hand).every((event, i) => event === hand[i]) ? hand.toReversed() : hand;
}
const events = [...timelineEvents, ...roadtripEvents];

/** Nothing that's in the other games that day, because they show you its year. */
export function ducksFor(day: string) {
  const seen = new Set([timelineEvents, roadtripEvents].flatMap((some) => dealFor(some, day)).map(({ year }) => year));
  return deal(events.filter(({ year }) => !seen.has(year)), day);
}
export const ducksPractice = (seed: string) => deal(events, seed);
