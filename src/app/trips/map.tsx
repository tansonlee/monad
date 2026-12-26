import { go } from "@/components/go";
import type { Trip } from "@/lib/changes";
import { nameCountry } from "@/lib/countries";
import styles from "./trips.module.css";
import world from "./world.json";

/** Every country, as an outline. The ones too small for that are a dot, which only shows once you've been. */
const { shapes, dots, height }: { shapes: Record<string, string>; dots: Record<string, number[]>; height: number } = world;
export const allCountries = [...Object.keys(shapes), ...Object.keys(dots)];

type Props = { been: Set<string>; trips: Trip[]; picked: string };

/** Tap a country you've been to, and the list below shows only its trips. */
export function WorldMap({ been, trips, picked }: Props) {
  const planned = new Set(trips.flatMap(({ countries }) => countries));
  const look = (code: string) => (code === picked ? "picked" : been.has(code) ? "been" : planned.has(code) ? "planned" : undefined);
  const about = (code: string) => ({ "data-look": look(code), "data-code": code, children: look(code) && <title>{nameCountry(code)}</title> });
  return (
    <svg
      className={styles.map}
      viewBox={`0 0 1000 ${height}`}
      role="img"
      aria-label="Map of where you’ve been. Your trips are listed below."
      onClick={({ target }) => {
        const { code, look } = (target as SVGElement).dataset;
        if (code && look) go(code === picked ? "/trips" : `/trips?country=${code}`);
      }}
    >
      {Object.entries(shapes).map(([code, shape]) => (
        <path key={code} d={shape} {...about(code)} />
      ))}
      {Object.entries(dots).map(([code, [x, y]]) => look(code) && <circle key={code} cx={x} cy={y} r="9" {...about(code)} />)}
    </svg>
  );
}
