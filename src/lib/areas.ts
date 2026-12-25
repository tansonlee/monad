/**
 * Parts of life to rate, and the flower each grows into. Add them freely. Days are saved under the name, so if you rename
 * or remove one, its older ratings stop showing. People also has its own box in the journal.
 */
const areas = { Body: "🌻", Mind: "🌷", Work: "🌹", People: "🌺", Growth: "🌸" };
export type Area = keyof typeof areas;
export const allAreas = Object.keys(areas) as Area[];

/** Things to tick, and the area they belong to. People is a list of names instead. */
export const ticks: [item: string, area: Area][] = [
  ["Slept well", "Body"],
  ["Gym", "Body"],
  ["Read", "Growth"],
  ["LeetCode", "Growth"],
  ["Learned something", "Growth"],
];

/** Ratings are saved from 1 to 5. Each tap grows it: rough, okay, great, then back to nothing. */
export const nextScore = (score?: number) => (!score ? 1 : score > 3 ? null : score > 2 ? 5 : 3);
export const nameScore = (score: number) => (score > 3 ? "Great" : score > 2 ? "Okay" : "Rough");
export const plantScore = (area: Area, score: number) => (score > 3 ? areas[area] : score > 2 ? "🌿" : "🥀");
