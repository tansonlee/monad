import styles from "./scene.module.css";

/** The little one-eyed creature who looks after Monad. The logo is a portrait. */
export function Mo({ mood = "awake" }: { mood?: "awake" | "happy" | "asleep" }) {
  return (
    <svg className={styles.mo} viewBox="0 0 64 64" data-mood={mood} aria-hidden>
      <g className={styles.sprout}>
        <path d="M32 16V8" fill="none" strokeWidth="3" strokeLinecap="round" />
        <path d="M32 9C24 10 19 7 18 1c8-1 13 2 14 8Zm0 0c0-5 4-8 11-7 0 5-4 8-11 7Z" />
      </g>
      <path className={styles.body} d="M32 14c14 0 23 9 23 24 0 15-7 23-11 23-3 0-4-3-7-3s-3 3-5 3-2-3-5-3-4 3-7 3C16 61 9 53 9 38c0-15 9-24 23-24Z" />
      {mood === "asleep" ? (
        <path className={styles.line} d="M21 35q11 9 22 0m-19 3-2 4m7-2.5-.7 4m6.7-4 .7 4m4.3-5.5 2 4" />
      ) : (
        <g className={styles.eye}>
          <circle cx="32" cy="34" r="13" fill="#fff" />
          <circle cx="32" cy="34" r="6.5" fill="#16181d" />
          <circle cx="34.5" cy="31.5" r="2.2" fill="#fff" />
        </g>
      )}
      {mood === "happy" && <path className={styles.line} d="M26 50q6 6 12 0" />}
    </svg>
  );
}
