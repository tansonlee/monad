import { randomFrom, shuffle } from "./random";

export type Event = { year: number; icon: string; name: string };

/** No two share a year, so there's always one right order. */
export const timelineEvents = (
  [
    [-776, "🏃", "First recorded Olympic Games"],
    [-490, "🛡️", "Battle of Marathon"],
    [-399, "🍷", "Socrates drinks the hemlock"],
    [-323, "🐎", "Alexander the Great dies"],
    [-221, "🐉", "China’s first emperor takes the throne"],
    [-44, "🗡️", "Julius Caesar is assassinated"],
    [79, "🌋", "Vesuvius buries Pompeii"],
    [330, "🏛️", "Constantinople becomes Rome’s capital"],
    [476, "🏺", "The last emperor in Rome is overthrown"],
    [622, "🕌", "Muhammad moves from Mecca to Medina"],
    [800, "👑", "Charlemagne is crowned emperor"],
    [1066, "🏹", "The Normans conquer England"],
    [1099, "⚔️", "The First Crusade takes Jerusalem"],
    [1206, "🏇", "Genghis Khan unites the Mongols"],
    [1215, "📜", "King John agrees to Magna Carta"],
    [1271, "🐫", "Marco Polo sets off for China"],
    [1325, "🌵", "The Aztecs found Tenochtitlan"],
    [1347, "🐀", "The Black Death reaches Europe"],
    [1431, "🔥", "Joan of Arc is burned at the stake"],
    [1436, "⛪", "Florence’s cathedral gets its dome"],
    [1453, "🏰", "Constantinople falls to the Ottomans"],
    [1492, "⛵", "Columbus reaches the Americas"],
    [1498, "🧭", "Vasco da Gama reaches India by sea"],
    [1503, "🖼️", "Leonardo starts the Mona Lisa"],
    [1512, "🎨", "The Sistine Chapel ceiling is finished"],
    [1517, "📌", "Luther publishes his 95 Theses"],
    [1522, "🌍", "Magellan’s crew completes the first trip around the world"],
    [1533, "⛰️", "The Spanish take the Inca capital, Cusco"],
    [1543, "☀️", "Copernicus puts the Sun at the centre"],
    [1564, "🎭", "Shakespeare is born"],
    [1588, "🚢", "The Spanish Armada is defeated"],
    [1608, "🍁", "Quebec City is founded"],
    [1610, "🔭", "Galileo spots moons around Jupiter"],
    [1620, "🦃", "The Mayflower sails to America"],
    [1666, "🔥", "The Great Fire of London"],
    [1685, "🎹", "Bach is born"],
    [1687, "🍎", "Newton explains gravity"],
    [1703, "❄️", "St Petersburg is founded"],
    [1718, "🏴‍☠️", "Blackbeard is killed"],
    [1755, "🌊", "An earthquake destroys Lisbon"],
    [1762, "👸", "Catherine the Great takes power"],
    [1770, "🎼", "Beethoven is born"],
    [1776, "🗽", "America declares independence"],
    [1783, "🎈", "People first fly in a hot-air balloon"],
    [1789, "🥖", "The French Revolution begins"],
    [1791, "🎻", "Mozart dies"],
    [1796, "💉", "First smallpox vaccine"],
    [1804, "👑", "Napoleon crowns himself emperor"],
    [1815, "🎖️", "Battle of Waterloo"],
    [1818, "🧟", "Frankenstein is published"],
    [1824, "🎶", "Beethoven’s Ninth is first performed"],
    [1833, "⛓️‍💥", "Britain votes to abolish slavery in its empire"],
    [1837, "👸", "Victoria becomes queen"],
    [1843, "🎄", "A Christmas Carol is published"],
    [1845, "🥔", "The Irish potato famine begins"],
    [1848, "⛏️", "Gold is found in California"],
    [1851, "🐋", "Moby-Dick is published"],
    [1859, "🐢", "Darwin publishes On the Origin of Species"],
    [1863, "🚇", "The London Underground opens"],
    [1865, "🎩", "Abraham Lincoln is assassinated"],
    [1867, "🍁", "Canada becomes a country"],
    [1869, "🚢", "The Suez Canal opens"],
    [1872, "🦬", "Yellowstone becomes a national park"],
    [1876, "☎️", "Bell patents the telephone"],
    [1879, "💡", "Edison shows off his light bulb"],
    [1883, "🌋", "Krakatoa erupts"],
    [1886, "🗽", "The Statue of Liberty is unveiled"],
    [1889, "🗼", "The Eiffel Tower opens"],
    [1893, "🗳️", "New Zealand gives women the vote"],
    [1896, "🏅", "First modern Olympic Games"],
    [1898, "🧪", "The Curies discover radium"],
    [1901, "🏆", "First Nobel Prizes"],
    [1903, "✈️", "The Wright brothers fly"],
    [1905, "🧠", "Einstein’s special theory of relativity"],
    [1908, "🚗", "The Ford Model T goes on sale"],
    [1911, "🐧", "Amundsen reaches the South Pole"],
    [1912, "🧊", "The Titanic sinks"],
    [1914, "🪖", "The First World War begins"],
    [1917, "🚩", "The Russian Revolution"],
    [1922, "⚱️", "Tutankhamun’s tomb is found"],
    [1927, "🛩️", "Lindbergh flies the Atlantic alone"],
    [1928, "🦠", "Fleming discovers penicillin"],
    [1930, "⚽", "First football World Cup"],
    [1933, "🍺", "Prohibition ends in the US"],
    [1937, "🌉", "The Golden Gate Bridge opens"],
    [1939, "💣", "The Second World War begins"],
    [1945, "🕊️", "The United Nations is founded"],
    [1947, "🪷", "India becomes independent"],
    [1949, "🇨🇳", "The People’s Republic of China is founded"],
    [1953, "🏔️", "Everest is climbed"],
    [1955, "🏰", "Disneyland opens"],
    [1957, "🛰️", "Sputnik goes into orbit"],
    [1959, "👠", "Barbie goes on sale"],
    [1961, "👨‍🚀", "First person in space"],
    [1964, "🎸", "The Beatles first tour America"],
    [1967, "🫀", "First human heart transplant"],
    [1969, "🌕", "First people on the Moon"],
    [1971, "📧", "First email between computers"],
    [1973, "📱", "First call from a handheld mobile phone"],
    [1975, "🪟", "Microsoft is founded"],
    [1977, "🌌", "The first Star Wars film"],
    [1980, "👻", "Pac-Man comes out"],
    [1984, "🖥️", "The first Macintosh"],
    [1986, "☢️", "The Chernobyl disaster"],
    [1989, "🧱", "The Berlin Wall falls"],
    [1991, "☭", "The Soviet Union ends"],
    [1994, "🇿🇦", "Mandela becomes president"],
    [1996, "🐑", "Dolly the cloned sheep is born"],
    [1997, "⚡", "The first Harry Potter book"],
    [1998, "🔎", "Google is founded"],
    [2001, "📚", "Wikipedia launches"],
    [2004, "👍", "Facebook launches"],
    [2005, "📹", "First YouTube video"],
    [2007, "🍏", "The first iPhone goes on sale"],
    [2010, "🏙️", "The Burj Khalifa opens"],
    [2012, "🤖", "The Curiosity rover lands on Mars"],
    [2016, "🇬🇧", "Britain votes to leave the EU"],
    [2019, "🕳️", "First picture of a black hole"],
    [2022, "💬", "ChatGPT comes out"],
  ] as const
).map(([year, icon, name]): Event => ({ year, icon, name }));

export const toPlace = 6;
export const lives = 3;
const days = 14;

/** Deals two weeks of games without repeating an event, or putting two within three years of each other in one game. */
function dealAll(events: Event[], seed: string) {
  const random = randomFrom(seed);
  for (;;) {
    const hands: Event[][] = Array.from({ length: days }, () => []);
    for (const event of shuffle(events, random)) {
      hands.find((hand) => hand.length <= toPlace && hand.every(({ year }) => Math.abs(year - event.year) >= 3))?.push(event);
    }
    if (hands.every((hand) => hand.length > toPlace)) return hands;
  }
}

/** The event you're given, then the six to place. */
export function dealFor(events: Event[], day: string) {
  const at = Date.parse(day) / 86_400_000;
  return dealAll(events, `timeline ${Math.floor(at / days)}`)[at % days];
}
export const dealPractice = (events: Event[], seed: string) => dealAll(events, seed)[0];

export const nameYear = (year: number) => (year < 0 ? `${-year} BC` : year < 1000 ? `AD ${year}` : String(year));
export const inOrder = (some: Event[]) => some.toSorted((a, b) => a.year - b.year);
