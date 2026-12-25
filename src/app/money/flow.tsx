import Link from "next/link";
import { moneyFlow } from "@/lib/flow";
import { categories, type Category } from "@/lib/sorting";
import type { Month } from "@/lib/transactions";
import { wholeDollars } from "./dollars";
import styles from "./money.module.css";

type Props = {
  month: Month;
  paidIn: number; // Into a 401k.
  /** The filter that's on, and the link that turns one on or off. */
  picked: string;
  linkTo: (filter: string) => string;
};

/** A Sankey diagram: what came in on the left, where it went on the right. Tapping anything filters the list below. */
export function Flow({ month, paidIn, picked, linkTo }: Props) {
  const flow = moneyFlow(month, paidIn);
  if (!flow) return null;
  const rem = (pixels: number) => `${pixels / 16}rem`;
  const lit = [...flow.into, ...flow.out].some(({ of }) => of && of === picked);

  const labels = (bands: typeof flow.out, title: string) => (
    <ul aria-label={title}>
      {bands.map(({ name, kind, of, cents, room }) => {
        const icon = kind === "spend" || kind === "rent" ? categories[of as Category] : undefined;
        const text = (
          <>
            <span>
              {icon && <i aria-hidden>{icon} </i>}
              {name}
            </span>
            <span>{wholeDollars(cents / 100)}</span>
          </>
        );
        return (
          <li key={name} style={{ height: rem(room) }}>
            {of ? (
              <Link href={linkTo(of)} scroll={false} aria-current={of === picked || undefined}>
                {text}
              </Link>
            ) : (
              <div>{text}</div>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section>
      <h2>Where it went</h2>
      <div className={styles.flow}>
        {labels(flow.into, "Money in")}
        <svg viewBox={`0 0 100 ${flow.height}`} preserveAspectRatio="none" style={{ height: rem(flow.height) }} aria-hidden>
          {[...flow.into, ...flow.out].map(({ name, kind, of, path }, i) => {
            const band = (
              <path d={path} data-kind={kind} vectorEffect="non-scaling-stroke" data-off={(lit && of !== picked) || undefined} />
            );
            return of ? (
              <Link key={`${name}${i}`} href={linkTo(of)} scroll={false} tabIndex={-1}>
                {band}
              </Link>
            ) : (
              <g key={`${name}${i}`}>{band}</g>
            );
          })}
          <rect x="32" y={flow.trunk.y} width="2" height={flow.trunk.height} />
        </svg>
        {labels(flow.out, "Money out")}
      </div>
      <p className={styles.quiet}>
        Left over isn’t your bank balance: card purchases count when you buy, not when you pay the card.
      </p>
    </section>
  );
}
