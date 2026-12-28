import { randomFrom } from "./random";

// The board is a circle around 0, 0. The shape stays well inside it, so a line's ends are never under a finger.
export const boardRadius = 46;
const shapeRadius = 40;

export type Point = [x: number, y: number];
/** A line from edge to edge of the board, as the angle of each end. */
export type Line = [number, number];

const turn = ([x, y]: Point, by: number): Point => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)];
const times = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));

/** A bean: wavy all around, then bent. */
function smooth(random: () => number): Point[] {
  const waves = [2, 3, 4, 5].map((count) => ({ count, size: (random() * 0.8) / count, from: random() * 7 }));
  const [bend, tilt] = [random() - 0.5, random() * 7];
  return times(144, (i) => {
    const angle = (i / 144) * 2 * Math.PI;
    const far = Math.max(0.3, waves.reduce((sum, { count, size, from }) => sum + size * Math.cos(count * angle + from), 1));
    const [x, y] = turn([far, 0], angle);
    return turn([x + bend * y * y, y], tilt);
  });
}

/** A shard: straight sides and sharp corners. */
function jagged(random: () => number): Point[] {
  const corners = 6 + Math.floor(random() * 4);
  return times(corners, (i) => turn([0.4 + random() * 0.7, 0], ((i + random() * 0.7) / corners) * 2 * Math.PI));
}

/** The same shape for the same seed. Never one where a cut through the middle of the board would do. */
export function shapeFor(seed: string): Point[] {
  const random = randomFrom(seed);
  for (;;) {
    const raw = (random() < 0.5 ? smooth : jagged)(random);
    const middle = [0, 1].map((axis) => {
      const all = raw.map((point) => point[axis]);
      return (Math.min(...all) + Math.max(...all)) / 2;
    });
    const centred = raw.map(([x, y]): Point => [x - middle[0], y - middle[1]]);
    const scale = shapeRadius / Math.max(...centred.map(([x, y]) => Math.hypot(x, y)));
    const shape = centred.map(([x, y]): Point => [x * scale, y * scale]);
    if (Math.hypot(...centreOf(shape)) > 3 && areaOf(shape) > 1400) return shape;
  }
}

const pairs = (shape: Point[]) => shape.map((point, i) => [point, shape[(i + 1) % shape.length]]);
const areaOf = (shape: Point[]) => Math.abs(pairs(shape).reduce((sum, [[ax, ay], [bx, by]]) => sum + ax * by - bx * ay, 0)) / 2;

/** Its centre of mass. */
export function centreOf(shape: Point[]): Point {
  let [x, y, total] = [0, 0, 0];
  for (const [[ax, ay], [bx, by]] of pairs(shape)) {
    const cross = ax * by - bx * ay;
    [x, y, total] = [x + (ax + bx) * cross, y + (ay + by) * cross, total + 3 * cross];
  }
  return [x / total, y / total];
}

export const endOf = (angle: number): Point => turn([boardRadius, 0], angle);

/** The direction a line faces, and how far it is from the middle that way. */
export const facing = ([a, b]: Line) => ({ angle: (a + b) / 2, away: boardRadius * Math.cos((a - b) / 2) });

/** Nothing if it would only graze the board. */
export function lineFacing(angle: number, away: number): Line | undefined {
  if (Math.abs(away) > boardRadius * 0.95) return;
  const half = Math.acos(away / boardRadius);
  return [angle - half, angle + half];
}

export function lineThrough([ax, ay]: Point, [bx, by]: Point) {
  const angle = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
  return lineFacing(angle, ax * Math.cos(angle) + ay * Math.sin(angle));
}

/** How far a point is from a line. Negative on one side. */
export function distance([x, y]: Point, line: Line) {
  const { angle, away } = facing(line);
  return x * Math.cos(angle) + y * Math.sin(angle) - away;
}

/** What's on each side of the line. A side can be in several bits, joined along the line. */
export function split(shape: Point[], line: Line) {
  const [front, back] = [1, -1].map((side) =>
    pairs(shape).flatMap(([a, b]) => {
      const [from, to] = [distance(a, line) * side, distance(b, line) * side];
      const kept = from >= 0 ? [a] : [];
      if (from >= 0 === to >= 0) return kept;
      const part = from / (from - to);
      return [...kept, [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part] as Point];
    }),
  );
  const share = areaOf(front) / areaOf(shape);
  /** The front's share, in percent, to one decimal. */
  return { front, back, share: Math.round(share * 1000) / 10 };
}

/** 100 for two equal halves, 0 for missing it. */
export const scoreOf = (share: number) => Math.round(Math.min(share, 100 - share) * 20) / 10;

/** The line facing the same way that would have been exactly half. */
export function fairLine(shape: Point[], line: Line) {
  const { angle } = facing(line);
  let [low, high] = [-shapeRadius, shapeRadius];
  for (let i = 0; i < 30; i++) {
    const away = (low + high) / 2;
    if (areaOf(split(shape, lineFacing(angle, away)!).front) > areaOf(shape) / 2) low = away;
    else high = away;
  }
  return lineFacing(angle, low)!;
}
