const names = new Intl.DisplayNames("en", { type: "region" });
export const nameCountry = (code: string) => names.of(code)!.replace(" SAR China", "");
/** Two letters become a flag when written in the alphabet made for them. */
export const flag = (code: string) => String.fromCodePoint(...[...code].map((letter) => letter.charCodeAt(0) + 0x1f1a5));

/** What else people call them. */
const others: Record<string, string> = {
  AE: "uae", CD: "drc congo", CI: "ivory coast", CV: "cape verde", CZ: "czech republic", GB: "uk england scotland wales",
  MK: "macedonia", MM: "burma", NL: "holland", SZ: "swaziland", TL: "east timor", TR: "turkey", US: "usa america", VA: "holy see",
};

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Countries that match what you've typed so far. Ones that start with it come first. */
export function findCountries(codes: string[], typed: string) {
  const text = plain(typed.trim());
  if (!text) return [];
  const rank = (code: string) => {
    const words = plain(`${nameCountry(code)} ${others[code] ?? ""}`);
    return words.startsWith(text) ? 0 : ` ${words}`.includes(` ${text}`) ? 1 : 2;
  };
  return codes.filter((code) => rank(code) < 2).sort((a, b) => rank(a) - rank(b) || nameCountry(a).localeCompare(nameCountry(b))).slice(0, 5);
}
