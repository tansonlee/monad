const plants = ["🌷", "🌻", "🌼", "🌹", "🍄", "🌵", "🌺", "🌸", "🪴", "🌳"];

/** What a finished thing grows into. Always the same one for the same id. */
export const plantFor = (id: number) => plants[Math.abs(id) % plants.length];
